-- Align the outgoing Make.com event name with the email template contract.
-- The database event_type remains canonical for routing; the JSON contract exposes
-- order.<event_type> as event_type and retains the canonical value separately.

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
      'event_type', 'order.' || p_event_type,
      'modave_event_type', p_event_type,
      'event_id', v_event_id,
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

revoke all on function public.enqueue_outbound_webhook_event(text, uuid, uuid, text, jsonb, boolean, boolean)
  from public, anon, authenticated;

grant execute on function public.outbound_order_data(uuid, boolean, boolean) to service_role;
grant execute on function public.outbound_payment_data(uuid) to service_role;
