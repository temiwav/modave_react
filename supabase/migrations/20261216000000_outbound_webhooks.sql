-- ============================================================================
-- Outbound webhook automation (Make.com)
-- Transactional outbox for business events. This is intentionally separate
-- from webhook_events, which remains the inbound provider replay-dedupe table.
-- ============================================================================

create table public.outbound_webhook_destinations (
  event_type   text primary key check (event_type in (
    'order_confirmation',
    'payment_successful',
    'payment_failed',
    'order_processing',
    'order_shipped',
    'order_delivered',
    'order_cancelled',
    'cod_commitment_paid'
  )),
  url          text,
  enabled      boolean not null default false,
  updated_at   timestamptz not null default now()
);
alter table public.outbound_webhook_destinations enable row level security;

insert into public.outbound_webhook_destinations (event_type)
values
  ('order_confirmation'),
  ('payment_successful'),
  ('payment_failed'),
  ('order_processing'),
  ('order_shipped'),
  ('order_delivered'),
  ('order_cancelled'),
  ('cod_commitment_paid')
on conflict (event_type) do nothing;

create table public.outbound_webhook_events (
  id                     uuid primary key default gen_random_uuid(),
  event_type             text not null references public.outbound_webhook_destinations(event_type),
  dedupe_key             text not null unique,
  order_id               uuid not null references public.orders(id) on delete cascade,
  order_number           text not null,
  payment_transaction_id uuid references public.payment_transactions(id) on delete set null,
  payment_reference      text,
  payload                jsonb not null,
  status                 text not null default 'pending' check (status in
    ('pending','processing','delivered','failed','dead_letter')),
  attempt_count          int not null default 0 check (attempt_count >= 0),
  claimed_by             text,
  claimed_at             timestamptz,
  last_attempt_at        timestamptz,
  next_attempt_at        timestamptz not null default now(),
  delivered_at           timestamptz,
  http_status            int,
  response_summary       text,
  last_error             text,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
create index outbound_events_ready_idx
  on public.outbound_webhook_events (status, next_attempt_at, created_at)
  where status in ('pending', 'failed');
create index outbound_events_type_idx
  on public.outbound_webhook_events (event_type, created_at desc);
create index outbound_events_order_idx
  on public.outbound_webhook_events (order_id, created_at desc);
create index outbound_events_payment_idx
  on public.outbound_webhook_events (payment_transaction_id);
alter table public.outbound_webhook_events enable row level security;

create table public.outbound_webhook_delivery_attempts (
  id               uuid primary key default gen_random_uuid(),
  event_id         uuid not null references public.outbound_webhook_events(id) on delete cascade,
  attempt_number   int not null check (attempt_number > 0),
  outcome          text not null check (outcome in ('success','retryable_failure','permanent_failure')),
  http_status      int,
  response_summary text,
  error            text,
  duration_ms      int check (duration_ms is null or duration_ms >= 0),
  attempted_at     timestamptz not null default now(),
  unique (event_id, attempt_number)
);
create index outbound_attempts_event_idx
  on public.outbound_webhook_delivery_attempts (event_id, attempted_at desc);
alter table public.outbound_webhook_delivery_attempts enable row level security;

-- ---------- safe payload projection ----------------------------------------
-- Explicit fields only: no provider gateway responses, credentials, auth ids,
-- service-role data, notes, or admin internals are copied into payloads.

create or replace function public.outbound_order_data(
  p_order_id uuid,
  p_include_items boolean default true,
  p_include_delivery boolean default true
)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  v_order    public.orders%rowtype;
  v_currency text := 'NGN';
  v_data     jsonb;
  v_items    jsonb;
begin
  select * into v_order from public.orders where id = p_order_id;
  if not found then
    raise exception 'Order not found.' using errcode = 'P0001';
  end if;

  select coalesce(currency, 'NGN') into v_currency
    from public.store_settings where id = true;

  v_data := jsonb_build_object(
    'order', jsonb_build_object(
      'id', v_order.id,
      'orderNumber', v_order.order_number,
      'status', v_order.order_status,
      'paymentStatus', v_order.payment_status,
      'paymentMethod', v_order.payment_method,
      'paymentReference', v_order.payment_reference,
      'deliveryMethod', v_order.delivery_method,
      'subtotal', v_order.subtotal,
      'discount', v_order.discount,
      'deliveryFee', v_order.delivery_fee,
      'tax', v_order.tax,
      'total', v_order.total,
      'currency', coalesce(v_currency, 'NGN'),
      'couponCode', v_order.coupon_code,
      'codCommitmentFee', v_order.cod_commitment_fee,
      'codBalance', v_order.cod_balance,
      'commitmentFeeStatus', v_order.commitment_fee_status,
      'createdAt', v_order.created_at
    ),
    'customer', jsonb_build_object(
      'name', v_order.customer_name,
      'email', v_order.customer_email,
      'phone', v_order.customer_phone
    )
  );

  if p_include_items then
    select coalesce(jsonb_agg(jsonb_build_object(
      'productId', i.product_id,
      'name', i.name,
      'slug', i.slug,
      'imageUrl', i.image_url,
      'variation', i.variation,
      'quantity', i.quantity,
      'unitPrice', i.unit_price,
      'lineTotal', i.line_total
    ) order by i.created_at, i.id), '[]'::jsonb)
      into v_items
      from public.order_items i
     where i.order_id = p_order_id;
    v_data := v_data || jsonb_build_object('items', v_items);
  end if;

  if p_include_delivery then
    v_data := v_data || jsonb_build_object(
      'delivery', jsonb_build_object(
        'method', v_order.delivery_method,
        'estimate', v_order.delivery_estimate,
        'shippingAddress', v_order.shipping_address,
        'pickup', v_order.pickup_details,
        'trackingNumber', v_order.tracking_number,
        'carrierName', v_order.carrier_name,
        'trackingUrl', v_order.tracking_url,
        'shippedAt', v_order.shipped_at,
        'deliveredAt', v_order.delivered_at
      )
    );
  end if;

  return v_data;
end $$;

create or replace function public.outbound_payment_data(p_payment_id uuid)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  v_payment public.payment_transactions%rowtype;
  v_order   public.orders%rowtype;
  v_percent numeric;
  v_currency text := 'NGN';
begin
  select * into v_payment from public.payment_transactions where id = p_payment_id;
  if not found then
    raise exception 'Payment record not found.' using errcode = 'P0001';
  end if;
  select * into v_order from public.orders where id = v_payment.order_id;
  if not found then
    raise exception 'Order not found.' using errcode = 'P0001';
  end if;
  select coalesce(currency, 'NGN'),
         nullif(payments ->> 'codCommitmentPercent', '')::numeric
    into v_currency, v_percent
    from public.store_settings where id = true;

  return jsonb_build_object(
    'payment', jsonb_build_object(
      'id', v_payment.id,
      'reference', v_payment.reference,
      'provider', v_payment.provider,
      'kind', v_payment.kind,
      'paymentType', case when v_payment.kind = 'commitment' then 'cod_commitment' else 'full_payment' end,
      'status', v_payment.status,
      'amount', v_payment.amount,
      'currency', coalesce(v_currency, 'NGN'),
      'paidAt', v_payment.paid_at,
      'verifiedAt', v_payment.verified_at,
      'providerTransactionId', v_payment.provider_transaction_id,
      'checkoutId', v_payment.checkout_id,
      'orderTotal', v_order.total,
      'amountRemaining', case
        when v_payment.kind = 'commitment' then greatest(0, coalesce(v_order.cod_balance, v_order.total - v_payment.amount))
        else 0
      end,
      'failureReason', coalesce(
        nullif(v_payment.gateway_response ->> 'failure_reason', ''),
        nullif(v_payment.gateway_response ->> 'init_error', ''),
        nullif(v_payment.gateway_response ->> 'statusReason', ''),
        nullif(v_payment.gateway_response ->> 'reason', '')
      )
    ),
    'cod', case when v_payment.kind = 'commitment' then jsonb_build_object(
      'commitmentFeeAmount', v_order.cod_commitment_fee,
      'commitmentFeePercent', v_percent,
      'commitmentFeeStatus', v_order.commitment_fee_status,
      'remainingBalance', greatest(0, coalesce(v_order.cod_balance, v_order.total - v_payment.amount))
    ) else null end
  );
end $$;

create or replace function public.enqueue_outbound_webhook_event(
  p_event_type       text,
  p_order_id         uuid,
  p_payment_id       uuid,
  p_dedupe_key       text,
  p_extra            jsonb default '{}'::jsonb,
  p_include_items    boolean default true,
  p_include_delivery boolean default true
)
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  v_event_id uuid := gen_random_uuid();
  v_inserted uuid;
  v_order    public.orders%rowtype;
  v_payment  public.payment_transactions%rowtype;
  v_data     jsonb;
begin
  select * into v_order from public.orders where id = p_order_id;
  if not found then
    raise exception 'Order not found.' using errcode = 'P0001';
  end if;
  if p_payment_id is not null then
    select * into v_payment from public.payment_transactions where id = p_payment_id;
    if not found or v_payment.order_id <> p_order_id then
      raise exception 'Payment record does not belong to the order.' using errcode = 'P0001';
    end if;
  end if;

  v_data := public.outbound_order_data(p_order_id, p_include_items, p_include_delivery)
            || coalesce(p_extra, '{}'::jsonb);

  insert into public.outbound_webhook_events (
    id, event_type, dedupe_key, order_id, order_number,
    payment_transaction_id, payment_reference, payload
  ) values (
    v_event_id,
    p_event_type,
    p_dedupe_key,
    p_order_id,
    v_order.order_number,
    p_payment_id,
    v_payment.reference,
    jsonb_build_object(
      'event_id', v_event_id,
      'event_type', p_event_type,
      'event_version', '1.0',
      'source', 'modave',
      'occurred_at', clock_timestamp(),
      'data', v_data
    )
  )
  on conflict (dedupe_key) do nothing
  returning id into v_inserted;

  return v_inserted;
end $$;

-- ---------- authoritative event triggers -----------------------------------

create or replace function public.enqueue_outbound_order_created()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  perform public.enqueue_outbound_webhook_event(
    'order_confirmation', NEW.id, null,
    'order_confirmation:' || NEW.id::text,
    '{}'::jsonb, true, true
  );
  return NEW;
end $$;

drop trigger if exists outbound_order_created_trg on public.orders;
create constraint trigger outbound_order_created_trg
after insert on public.orders
deferrable initially deferred
for each row execute function public.enqueue_outbound_order_created();

create or replace function public.enqueue_outbound_payment_terminal()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_event_type text;
begin
  if NEW.status is not distinct from OLD.status then
    return NEW;
  end if;

  if NEW.status = 'success' then
    v_event_type := case when NEW.kind = 'commitment'
      then 'cod_commitment_paid'
      else 'payment_successful' end;
    perform public.enqueue_outbound_webhook_event(
      v_event_type, NEW.order_id, NEW.id,
      v_event_type || ':' || NEW.id::text,
      public.outbound_payment_data(NEW.id), false, false
    );
  elsif NEW.status in ('failed', 'cancelled', 'expired', 'abandoned') then
    perform public.enqueue_outbound_webhook_event(
      'payment_failed', NEW.order_id, NEW.id,
      'payment_failed:' || NEW.id::text,
      public.outbound_payment_data(NEW.id), false, false
    );
  end if;
  return NEW;
end $$;

drop trigger if exists outbound_payment_terminal_trg on public.payment_transactions;
create constraint trigger outbound_payment_terminal_trg
after update on public.payment_transactions
deferrable initially deferred
for each row execute function public.enqueue_outbound_payment_terminal();

create or replace function public.enqueue_outbound_order_status()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_event_type text;
  v_reason     text;
begin
  if NEW.order_status is distinct from OLD.order_status then
    v_event_type := case NEW.order_status
      when 'processing' then 'order_processing'
      when 'shipped'    then 'order_shipped'
      when 'delivered'  then 'order_delivered'
      when 'cancelled'  then 'order_cancelled'
      else null end;
    if v_event_type is not null then
      select description into v_reason
        from public.order_events
       where order_id = NEW.id
         and event = 'status_' || NEW.order_status
       order by created_at desc
       limit 1;
      perform public.enqueue_outbound_webhook_event(
        v_event_type, NEW.id, null,
        v_event_type || ':' || NEW.id::text,
        jsonb_build_object(
          'transition', jsonb_build_object(
            'fromStatus', OLD.order_status,
            'toStatus', NEW.order_status,
            'reason', nullif(v_reason, '')
          )
        ),
        v_event_type <> 'order_cancelled',
        v_event_type in ('order_shipped', 'order_delivered')
      );
    end if;
  end if;
  return NEW;
end $$;

drop trigger if exists outbound_order_status_trg on public.orders;
create constraint trigger outbound_order_status_trg
after update on public.orders
deferrable initially deferred
for each row execute function public.enqueue_outbound_order_status();

-- ---------- dispatcher support ---------------------------------------------

create or replace function public.claim_outbound_webhook_events(
  p_limit int default 10,
  p_claim_owner text default 'dispatcher'
)
returns setof public.outbound_webhook_events
language plpgsql security definer
set search_path = public
as $$
begin
  if p_limit < 1 or p_limit > 50 then
    raise exception 'Batch size must be between 1 and 50.' using errcode = 'P0001';
  end if;

  return query
    with eligible as (
      select id
        from public.outbound_webhook_events
       where (
           status in ('pending', 'failed')
         and next_attempt_at is not null
         and next_attempt_at <= now()
       ) or (
           status = 'processing'
         and coalesce(claimed_at, last_attempt_at, updated_at) < now() - interval '10 minutes'
       )
       order by created_at
       limit p_limit
       for update skip locked
    )
    update public.outbound_webhook_events e
       set status = 'processing',
           attempt_count = attempt_count + 1,
           claimed_by = left(coalesce(p_claim_owner, 'dispatcher'), 100),
           claimed_at = now(),
           last_attempt_at = now(),
           updated_at = now()
      from eligible c
     where e.id = c.id
     returning e.*;
end $$;

create or replace function public.retry_outbound_webhook_event(p_event_id uuid)
returns boolean
language plpgsql security definer
set search_path = public
as $$
declare
  v_updated int;
begin
  update public.outbound_webhook_events
     set status = 'pending',
         next_attempt_at = now(),
         claimed_by = null,
         claimed_at = null,
         last_error = null,
         updated_at = now()
   where id = p_event_id
     and status in ('failed', 'dead_letter');
  get diagnostics v_updated = row_count;
  return v_updated > 0;
end $$;

revoke all on function public.outbound_order_data(uuid, boolean, boolean)
  from public, anon, authenticated;
revoke all on function public.outbound_payment_data(uuid)
  from public, anon, authenticated;
revoke all on function public.enqueue_outbound_webhook_event(text, uuid, uuid, text, jsonb, boolean, boolean)
  from public, anon, authenticated;
revoke all on function public.claim_outbound_webhook_events(int, text)
  from public, anon, authenticated;
revoke all on function public.retry_outbound_webhook_event(uuid)
  from public, anon, authenticated;

grant execute on function public.claim_outbound_webhook_events(int, text) to service_role;
grant execute on function public.retry_outbound_webhook_event(uuid) to service_role;

-- Tables are service-role only; no anon/authenticated policies are created.
revoke all on table public.outbound_webhook_destinations from anon, authenticated;
revoke all on table public.outbound_webhook_events from anon, authenticated;
revoke all on table public.outbound_webhook_delivery_attempts from anon, authenticated;
grant select, insert, update, delete on table public.outbound_webhook_destinations to service_role;
grant select, insert, update, delete on table public.outbound_webhook_events to service_role;
grant select, insert, update, delete on table public.outbound_webhook_delivery_attempts to service_role;
