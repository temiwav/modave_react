-- ============================================================================
-- Phase 3: online payments — ALATPay (primary) + Bachs (backup)
--
-- * payment_transactions gains provider session/verification columns and a
--   wider status vocabulary (one row per payment ATTEMPT — an order may have
--   a failed ALATPay attempt followed by a successful Bachs attempt).
-- * create_order now accepts the real provider methods.
-- * finalize_payment_success / finalize_payment_failure are the only paths
--   that may move an order to paid/part-paid. They run in one transaction:
--   webhook dedupe, amount/currency checks, one-time stock reservation,
--   payment + order + timeline updates. Service role only.
-- ============================================================================

alter table public.orders add column if not exists paid_at timestamptz;

alter table public.payment_transactions
  add column if not exists provider_transaction_id text,
  add column if not exists checkout_id text,
  add column if not exists paid_at timestamptz,
  add column if not exists metadata jsonb,
  add column if not exists updated_at timestamptz not null default now();

alter table public.payment_transactions
  drop constraint if exists payment_transactions_status_check;
alter table public.payment_transactions
  add constraint payment_transactions_status_check
  check (status in (
    'initialized','processing','pending','success','failed','abandoned',
    'cancelled','expired','reversed','refunded','partially_refunded'
  ));

create index if not exists payment_transactions_provider_txn_idx
  on public.payment_transactions (provider, provider_transaction_id);
create index if not exists payment_transactions_checkout_idx
  on public.payment_transactions (checkout_id);

drop trigger if exists trg_updated_at on public.payment_transactions;
create trigger trg_updated_at before update on public.payment_transactions
  for each row execute function public.update_updated_at();

-- Payment configuration now describes the two real providers.
update public.store_settings
   set payments = (payments - 'paystackEnabled' - 'bankTransferEnabled')
       || '{"alatpayEnabled":true,"bachsEnabled":true,"preferredProvider":"alatpay"}'::jsonb
 where id = true;

-- ============================================================================
-- create_order — recreated verbatim from 20261208000000_init_schema.sql with
-- the payment-method allowlist updated to the live providers.
-- ============================================================================
create or replace function public.create_order(
  p_user_id          uuid,
  p_customer         jsonb,   -- {name,email,phone}
  p_lines            jsonb,   -- [{productId,quantity,variation}]
  p_payment_method   text,
  p_delivery_method  text,
  p_shipping_address jsonb,
  p_coupon_code      text,
  p_notes            text,
  p_idempotency_key  text,
  p_client_total     int
)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_settings       public.store_settings%rowtype;
  v_line           jsonb;
  v_product        public.products%rowtype;
  v_order          public.orders%rowtype;
  v_order_number   text;
  v_subtotal       int := 0;
  v_discount       int := 0;
  v_delivery_fee   int := 0;
  v_tax            int := 0;
  v_total          int;
  v_coupon         public.coupons%rowtype;
  v_requested      int;
  v_state          text;
  v_standard_fee   int;
  v_delivery_est   text;
  v_cod_allowed    jsonb;
  v_cod_state_ok   boolean;
  v_pickup         jsonb;
  v_order_id       uuid;
  v_attempt        int;
  alphabet         constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  i                int;
begin
  -- ---- defensive input validation (function mirrors Edge Function checks) ----
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception 'Your cart is empty.' using errcode = 'P0001';
  end if;
  if p_customer ->> 'name' is null or btrim(p_customer ->> 'name') = '' then
    raise exception 'Customer name is required.' using errcode = 'P0001';
  end if;
  if p_customer ->> 'email' is null or position('@' in p_customer ->> 'email') = 0 then
    raise exception 'A valid customer email is required.' using errcode = 'P0001';
  end if;
  if p_payment_method not in ('alatpay','bachs','cash-on-delivery') then
    raise exception 'Select a payment method.' using errcode = 'P0001';
  end if;
  if p_delivery_method not in ('standard','express','pickup') then
    raise exception 'Choose a delivery method.' using errcode = 'P0001';
  end if;

  -- idempotent retry: a duplicate submission returns the original order
  if p_idempotency_key is not null then
    select * into v_order from public.orders where idempotency_key = p_idempotency_key;
    if found then
      return jsonb_build_object('order', to_jsonb(v_order), 'items',
        (select coalesce(jsonb_agg(to_jsonb(oi)), '[]'::jsonb)
         from public.order_items oi where oi.order_id = v_order.id),
        'duplicate', true);
    end if;
  end if;

  select * into v_settings from public.store_settings where id = true;
  if not found then
    raise exception 'Store is not configured.' using errcode = 'P0001';
  end if;

  -- ---- server-side re-pricing ------------------------------------------------
  for v_line in select * from jsonb_array_elements(p_lines) loop
    select * into v_product
      from public.products
      where id = (v_line ->> 'productId')::uuid
      for update;                                -- serialize concurrent buys
    if not found or v_product.active is not true then
      raise exception '"%" is no longer available.', coalesce(v_line ->> 'name', 'An item')
        using errcode = 'P0001';
    end if;
    v_requested := coalesce((v_line ->> 'quantity')::int, 0);
    if v_requested < 1 or v_requested > 10000 then
      raise exception '"%" has an invalid quantity.', v_product.name using errcode = 'P0001';
    end if;
    if v_product.stock < v_requested then
      raise exception 'Only % of "%" left in stock.', v_product.stock, v_product.name
        using errcode = 'P0001';
    end if;
    v_subtotal := v_subtotal + v_product.price * v_requested;
  end loop;

  -- ---- coupon ----------------------------------------------------------------
  if p_coupon_code is not null and btrim(p_coupon_code) <> '' then
    select * into v_coupon from public.coupons where lower(code) = lower(btrim(p_coupon_code));
    if not found or v_coupon.active is not true then
      raise exception 'That coupon code is not valid.' using errcode = 'P0001';
    end if;
    if v_coupon.start_date is not null and v_coupon.start_date > now() then
      raise exception 'That coupon is not active yet.' using errcode = 'P0001';
    end if;
    if v_coupon.end_date is not null and v_coupon.end_date < now() then
      raise exception 'That coupon has expired.' using errcode = 'P0001';
    end if;
    if v_coupon.usage_limit is not null and v_coupon.used_count >= v_coupon.usage_limit then
      raise exception 'That coupon has been fully used.' using errcode = 'P0001';
    end if;
    if v_coupon.minimum_purchase is not null and v_subtotal < v_coupon.minimum_purchase then
      raise exception 'This coupon needs a higher order value.' using errcode = 'P0001';
    end if;
    v_discount := case
      when v_coupon.discount_type = 'percentage'
        then (v_subtotal * v_coupon.discount_value) / 100
      else v_coupon.discount_value
    end;
    if v_coupon.maximum_discount is not null then
      v_discount := least(v_discount, v_coupon.maximum_discount);
    end if;
    v_discount := least(v_discount, v_subtotal);
  end if;

  -- ---- delivery fee (authoritative — client fee is ignored) ------------------
  v_state := p_shipping_address ->> 'state';
  v_standard_fee := coalesce(
    (v_settings.delivery_fees -> 'byState' ->> v_state)::int,
    case when v_state is not null
      then (v_settings.delivery_fees ->> 'otherStatesFee')::int
      else (v_settings.delivery_fees ->> 'defaultFee')::int
    end,
    0
  );
  v_delivery_fee := case
    when p_delivery_method = 'pickup' then 0
    when p_delivery_method = 'express' then v_standard_fee * 2
    when (v_subtotal - v_discount) >= v_settings.free_delivery_threshold then 0
    else v_standard_fee
  end;
  v_delivery_est := case p_delivery_method
    when 'express' then '1–2 working days'
    when 'pickup'  then 'Ready within 24 hours'
    else '3–5 working days'
  end;

  v_tax := greatest(0, round((v_subtotal - v_discount) * v_settings.tax_rate))::int;
  v_total := greatest(0, v_subtotal - v_discount) + v_delivery_fee + v_tax;

  if p_client_total is not null and abs(p_client_total - v_total) > 1 then
    raise exception 'Prices or store charges changed. Refresh checkout before paying.'
      using errcode = 'P0001';
  end if;

  -- ---- COD gating -------------------------------------------------------------
  if p_payment_method = 'cash-on-delivery' then
    if coalesce((v_settings.payments ->> 'codEnabled')::boolean, false) is not true then
      raise exception 'Payment on delivery is disabled.' using errcode = 'P0001';
    end if;
    v_cod_allowed := v_settings.payments -> 'codAllowedStates';
    v_cod_state_ok := p_delivery_method = 'pickup'
      or v_cod_allowed is null
      or jsonb_array_length(v_cod_allowed) = 0
      or exists (select 1 from jsonb_array_elements_text(v_cod_allowed) s
                 where lower(s) = lower(coalesce(v_state, '')));
    if not v_cod_state_ok then
      raise exception 'Payment on delivery is not available for your delivery state.'
        using errcode = 'P0001';
    end if;
  end if;

  -- ---- order number (retry on collision) --------------------------------------
  v_order_number := null;
  for v_attempt in 1..3 loop
    v_order_number := 'MDV-' || to_char(now() at time zone 'utc', 'YYMMDD') || '-';
    for i in 1..5 loop
      v_order_number := v_order_number || substr(alphabet, 1 + floor(random() * 32)::int, 1);
    end loop;
    exit when not exists (select 1 from public.orders where order_number = v_order_number);
  end loop;

  v_pickup := case when p_delivery_method = 'pickup' then v_settings.pickup else null end;

  insert into public.orders (
    order_number, user_id, customer_name, customer_email, customer_phone,
    order_status, payment_status, payment_method,
    delivery_method, delivery_estimate, shipping_address, pickup_details,
    subtotal, discount, delivery_fee, tax, total,
    coupon_id, coupon_code,
    cod_commitment_fee, cod_balance, commitment_fee_status,
    notes, idempotency_key
  ) values (
    v_order_number, p_user_id,
    btrim(p_customer ->> 'name'), lower(btrim(p_customer ->> 'email')), p_customer ->> 'phone',
    'pending',
    'pending',
    p_payment_method,
    p_delivery_method, v_delivery_est,
    case when p_delivery_method = 'pickup' then null else p_shipping_address end,
    v_pickup,
    v_subtotal, v_discount, v_delivery_fee, v_tax, v_total,
    v_coupon.id, nullif(btrim(coalesce(p_coupon_code, '')), ''),
    case when p_payment_method = 'cash-on-delivery'
      then round(v_total * coalesce((v_settings.payments ->> 'codCommitmentPercent')::numeric, 25) / 100)::int
      else null end,
    case when p_payment_method = 'cash-on-delivery' then v_total else null end,
    case when p_payment_method = 'cash-on-delivery' then 'pending' else null end,
    p_notes, p_idempotency_key
  )
  returning * into v_order;
  v_order_id := v_order.id;

  -- ---- items (snapshot pricing) ------------------------------------------------
  for v_line in select * from jsonb_array_elements(p_lines) loop
    select * into v_product from public.products where id = (v_line ->> 'productId')::uuid;
    v_requested := (v_line ->> 'quantity')::int;
    insert into public.order_items
      (order_id, product_id, name, slug, image_url, variation, unit_price, quantity, line_total)
    values (
      v_order_id, v_product.id, v_product.name, v_product.slug, v_product.thumbnail_url,
      nullif(btrim(coalesce(v_line ->> 'variation', '')), ''),
      v_product.price, v_requested, v_product.price * v_requested
    );
  end loop;

  -- ---- timeline ---------------------------------------------------------------
  insert into public.order_events (order_id, event, label, description, actor) values
    (v_order_id, 'order_created', 'Order created', 'Your order was placed successfully.', 'customer'),
    (v_order_id, 'payment_pending', 'Payment pending', 'Waiting for payment confirmation.', 'system');

  -- ---- coupon redemption ------------------------------------------------------
  if v_coupon.id is not null then
    update public.coupons set used_count = used_count + 1 where id = v_coupon.id;
    insert into public.coupon_redemptions (coupon_id, order_id, user_id)
    values (v_coupon.id, v_order_id, p_user_id);
  end if;

  return jsonb_build_object(
    'order', to_jsonb(v_order),
    'items', (select coalesce(jsonb_agg(to_jsonb(oi)), '[]'::jsonb)
              from public.order_items oi where oi.order_id = v_order_id),
    'duplicate', false
  );
end $$;

-- ============================================================================
-- finalize_payment_success — the ONLY path that marks an order paid.
-- One transaction: webhook dedupe → row locks → amount/currency checks →
-- one-time stock reservation → payment + order + timeline updates.
-- Idempotent across webhook redeliveries and manual verifications.
-- ============================================================================
create or replace function public.finalize_payment_success(
  p_payment_id       uuid,
  p_provider         text,
  p_event_id         text,        -- provider event id for dedupe (nullable)
  p_amount           int,         -- verified amount (major units, ₦)
  p_currency         text,
  p_paid_at          timestamptz,
  p_gateway_response jsonb
)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_payment  public.payment_transactions%rowtype;
  v_order    public.orders%rowtype;
  v_expected int;
  v_item     record;
begin
  -- webhook replay protection — the first delivery wins; later copies are
  -- acknowledged as already processed.
  if p_event_id is not null then
    begin
      insert into public.webhook_events (provider, event_id)
      values (p_provider, p_event_id);
    exception when unique_violation then
      return jsonb_build_object('ok', true, 'alreadyProcessed', true);
    end;
  end if;

  select * into v_payment from public.payment_transactions where id = p_payment_id for update;
  if not found then
    raise exception 'Payment record not found.' using errcode = 'P0001';
  end if;
  if v_payment.status = 'success' then
    return jsonb_build_object('ok', true, 'alreadyProcessed', true);
  end if;
  if v_payment.provider <> p_provider then
    raise exception 'Payment provider mismatch.' using errcode = 'P0001';
  end if;

  select * into v_order from public.orders where id = v_payment.order_id for update;
  if not found then
    raise exception 'Order not found.' using errcode = 'P0001';
  end if;

  -- server-side expectation: full total for prepaid, the commitment fee for COD
  v_expected := case when v_payment.kind = 'commitment'
    then coalesce(v_order.cod_commitment_fee, 0)
    else v_order.total end;
  if p_amount <> v_expected or p_amount <= 0 then
    update public.payment_transactions
       set status = 'failed',
           gateway_response = coalesce(v_payment.gateway_response, '{}'::jsonb)
             || jsonb_build_object('amount_mismatch', jsonb_build_object('expected', v_expected, 'received', p_amount))
     where id = v_payment.id;
    raise exception 'Paid amount does not match the expected amount.' using errcode = 'P0001';
  end if;
  if upper(coalesce(p_currency, 'NGN')) <> 'NGN' then
    raise exception 'Unsupported payment currency.' using errcode = 'P0001';
  end if;

  -- reserve stock exactly once (cancel/refund restores it via inventory flag)
  if not v_order.inventory_reserved then
    for v_item in select product_id, quantity from public.order_items
                  where order_id = v_order.id and product_id is not null loop
      update public.products set stock = stock - v_item.quantity where id = v_item.product_id;
      insert into public.inventory_movements (product_id, order_id, delta, reason, actor)
      values (v_item.product_id, v_order.id, -v_item.quantity, 'order_reserved', 'system');
    end loop;
  end if;

  update public.payment_transactions
     set status = 'success',
         amount = p_amount,
         paid_at = coalesce(p_paid_at, now()),
         verified_at = now(),
         gateway_response = coalesce(v_payment.gateway_response, '{}'::jsonb)
           || coalesce(p_gateway_response, '{}'::jsonb)
   where id = v_payment.id;

  if v_payment.kind = 'commitment' then
    -- COD commitment fee: explicitly part-paid, never fully paid — the
    -- balance is still due on delivery.
    update public.orders
       set commitment_fee_status = 'paid',
           payment_status = 'part-paid',
           cod_balance = greatest(0, total - p_amount),
           order_status = 'processing',
           inventory_reserved = true,
           payment_reference = v_payment.reference,
           paid_at = coalesce(p_paid_at, now())
     where id = v_order.id;
    insert into public.order_events (order_id, event, label, description, actor) values
      (v_order.id, 'payment_successful', 'Commitment fee received',
       'Online commitment fee verified.', 'system'),
      (v_order.id, 'order_confirmed', 'Order confirmed',
       'Commitment fee verified — balance due on delivery.', 'system');
  else
    update public.orders
       set payment_status = 'paid',
           order_status = 'processing',
           inventory_reserved = true,
           payment_reference = v_payment.reference,
           paid_at = coalesce(p_paid_at, now())
     where id = v_order.id;
    insert into public.order_events (order_id, event, label, description, actor) values
      (v_order.id, 'payment_successful', 'Payment successful',
       'Payment verified with ' || p_provider || '.', 'system'),
      (v_order.id, 'order_confirmed', 'Order confirmed',
       'Payment confirmed — your order is being prepared.', 'system');
  end if;

  return jsonb_build_object('ok', true, 'alreadyProcessed', false);
end $$;

-- ============================================================================
-- finalize_payment_failure — failed/cancelled/expired/abandoned attempts.
-- Stock is never touched. A COD fee failure does not cancel the order — the
-- fee just remains payable (the order itself stays pending).
-- ============================================================================
create or replace function public.finalize_payment_failure(
  p_payment_id uuid,
  p_provider   text,
  p_event_id   text,
  p_status     text,            -- 'failed' | 'cancelled' | 'expired' | 'abandoned'
  p_reason     text default null
)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_payment public.payment_transactions%rowtype;
  v_order   public.orders%rowtype;
  v_event   text;
begin
  if p_status not in ('failed','cancelled','expired','abandoned') then
    raise exception 'Invalid payment failure status.' using errcode = 'P0001';
  end if;

  if p_event_id is not null then
    begin
      insert into public.webhook_events (provider, event_id)
      values (p_provider, p_event_id);
    exception when unique_violation then
      return jsonb_build_object('ok', true, 'alreadyProcessed', true);
    end;
  end if;

  select * into v_payment from public.payment_transactions where id = p_payment_id for update;
  if not found then
    raise exception 'Payment record not found.' using errcode = 'P0001';
  end if;
  -- a verified success is final — a late failure event must not clobber it
  if v_payment.status = 'success' then
    return jsonb_build_object('ok', true, 'alreadyProcessed', true);
  end if;

  update public.payment_transactions
     set status = p_status,
         gateway_response = coalesce(v_payment.gateway_response, '{}'::jsonb)
           || jsonb_build_object('failure_reason', coalesce(p_reason, ''))
   where id = v_payment.id;

  select * into v_order from public.orders where id = v_payment.order_id for update;
  if not found then
    raise exception 'Order not found.' using errcode = 'P0001';
  end if;

  v_event := case p_status
    when 'cancelled' then 'payment_cancelled'
    when 'expired'   then 'payment_expired'
    else 'payment_failed' end;

  if v_order.payment_status <> 'paid' then
    if v_payment.kind = 'commitment' then
      -- the fee attempt failed — the COD order itself remains payable
      insert into public.order_events (order_id, event, label, description, actor)
      values (v_order.id, v_event, initcap(replace(v_event, 'payment_', 'payment ')),
              coalesce(p_reason, 'The commitment-fee payment was not completed.'), 'system');
    else
      update public.orders
         set payment_status = case p_status when 'abandoned' then 'failed' else p_status end,
             payment_reference = v_payment.reference
       where id = v_order.id;
      insert into public.order_events (order_id, event, label, description, actor)
      values (v_order.id, v_event, initcap(replace(v_event, 'payment_', 'payment ')),
              coalesce(p_reason, 'The payment was not completed.'), 'system');
    end if;
  end if;

  return jsonb_build_object('ok', true, 'alreadyProcessed', false);
end $$;

-- Browsers never call these directly — Edge Functions only (service role).
revoke all on function public.finalize_payment_success(uuid, text, text, int, text, timestamptz, jsonb)
  from public, anon, authenticated;
revoke all on function public.finalize_payment_failure(uuid, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.finalize_payment_success(uuid, text, text, int, text, timestamptz, jsonb)
  to service_role;
grant execute on function public.finalize_payment_failure(uuid, text, text, text, text)
  to service_role;
