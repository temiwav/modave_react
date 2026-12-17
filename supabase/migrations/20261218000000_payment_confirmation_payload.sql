-- ============================================================================
-- Payment confirmation email payload
-- Keep the existing outbound event contract while adding the Make.com/Gmail
-- field aliases and complete order context needed by payment-success emails.
-- ============================================================================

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
      'productName', i.name,
      'slug', i.slug,
      'imageUrl', i.image_url,
      'image', i.image_url,
      'variation', i.variation,
      'quantity', i.quantity,
      'unitPrice', i.unit_price,
      'lineTotal', i.line_total,
      'subtotal', i.line_total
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
        'recipient', coalesce(v_order.shipping_address ->> 'fullName', v_order.customer_name),
        'phone', coalesce(v_order.shipping_address ->> 'phone', v_order.customer_phone),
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
      'transactionReference', v_payment.reference,
      'provider', v_payment.provider,
      'method', v_order.payment_method,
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
      'event', 'order.' || p_event_type,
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
      public.outbound_payment_data(NEW.id), true, true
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

revoke all on function public.outbound_order_data(uuid, boolean, boolean)
  from public, anon, authenticated;
revoke all on function public.outbound_payment_data(uuid)
  from public, anon, authenticated;
revoke all on function public.enqueue_outbound_webhook_event(text, uuid, uuid, text, jsonb, boolean, boolean)
  from public, anon, authenticated;
