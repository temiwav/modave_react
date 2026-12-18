-- Expand transactional email tracking for Resend delivery events and
-- order-level idempotency. `sent` means Resend accepted the API request;
-- `delivered` is reserved for a verified Resend webhook event.

alter table public.transactional_email_deliveries
  drop constraint if exists transactional_email_deliveries_status_check;

alter table public.transactional_email_deliveries
  add constraint transactional_email_deliveries_status_check
  check (status in (
    'pending', 'queued', 'sending', 'sent', 'delivered',
    'delivery_delayed', 'bounced', 'complained', 'failed', 'skipped'
  ));

alter table public.transactional_email_deliveries
  add column if not exists provider text not null default 'resend',
  add column if not exists provider_event_id text,
  add column if not exists last_attempt_at timestamptz;

create index if not exists transactional_email_deliveries_resend_idx
  on public.transactional_email_deliveries (resend_message_id);
create index if not exists transactional_email_deliveries_type_idx
  on public.transactional_email_deliveries (email_type, status, created_at desc);

create or replace function public.claim_transactional_email_delivery(
  p_payment_id uuid,
  p_email_type text,
  p_claim_owner text default 'system'
)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_payment public.payment_transactions%rowtype;
  v_order public.orders%rowtype;
  v_delivery public.transactional_email_deliveries%rowtype;
  v_dedupe text;
  v_delivery_id uuid;
begin
  select * into v_payment from public.payment_transactions where id = p_payment_id;
  if not found or v_payment.status <> 'success' or v_payment.kind not in ('payment', 'commitment') then
    return jsonb_build_object('action', 'skip', 'reason', 'Payment is not a verified successful payment.');
  end if;

  select * into v_order from public.orders where id = v_payment.order_id;
  if not found then
    return jsonb_build_object('action', 'skip', 'reason', 'Order not found.');
  end if;
  if nullif(btrim(v_order.customer_email), '') is null then
    return jsonb_build_object('action', 'skip', 'reason', 'Order has no customer email.');
  end if;

  -- One payment-confirmation email per order; the render step aggregates all
  -- successful payment transactions so partial payments show cumulative totals.
  v_dedupe := p_email_type || ':' || v_order.id::text;

  insert into public.transactional_email_deliveries (
    dedupe_key, email_type, order_id, order_number,
    payment_transaction_id, customer_email, provider, status,
    attempt_count, claimed_by, claimed_at, last_attempt_at
  ) values (
    v_dedupe, p_email_type, v_order.id, v_order.order_number,
    v_payment.id, v_order.customer_email, 'resend', 'sending',
    1, p_claim_owner, now(), now()
  )
  on conflict (dedupe_key) do nothing
  returning id into v_delivery_id;

  if v_delivery_id is not null then
    return jsonb_build_object('action', 'send', 'deliveryId', v_delivery_id, 'attemptCount', 1);
  end if;

  select * into v_delivery
    from public.transactional_email_deliveries
   where dedupe_key = v_dedupe
   for update;

  if v_delivery.status in ('sent', 'delivered') then
    return jsonb_build_object('action', 'skip', 'reason', 'Confirmation email was already accepted by Resend.', 'deliveryId', v_delivery.id);
  end if;
  if v_delivery.status = 'sending' and v_delivery.claimed_at > now() - interval '10 minutes' then
    return jsonb_build_object('action', 'skip', 'reason', 'Confirmation email is already being sent.', 'deliveryId', v_delivery.id);
  end if;

  update public.transactional_email_deliveries
     set status = 'sending',
         payment_transaction_id = v_payment.id,
         attempt_count = attempt_count + 1,
         claimed_by = p_claim_owner,
         claimed_at = now(),
         last_attempt_at = now(),
         updated_at = now()
   where id = v_delivery.id;

  return jsonb_build_object('action', 'send', 'deliveryId', v_delivery.id, 'attemptCount', v_delivery.attempt_count + 1);
end $$;

create or replace function public.claim_order_status_email_delivery(
  p_order_id uuid,
  p_email_type text,
  p_claim_owner text default 'system'
)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_delivery public.transactional_email_deliveries%rowtype;
  v_dedupe text;
  v_delivery_id uuid;
begin
  select * into v_order from public.orders where id = p_order_id;
  if not found then
    return jsonb_build_object('action', 'skip', 'reason', 'Order not found.');
  end if;
  if nullif(btrim(v_order.customer_email), '') is null then
    return jsonb_build_object('action', 'skip', 'reason', 'Order has no customer email.');
  end if;

  v_dedupe := p_email_type || ':' || v_order.id::text;

  insert into public.transactional_email_deliveries (
    dedupe_key, email_type, order_id, order_number,
    customer_email, provider, status, attempt_count,
    claimed_by, claimed_at, last_attempt_at
  ) values (
    v_dedupe, p_email_type, v_order.id, v_order.order_number,
    v_order.customer_email, 'resend', 'sending', 1,
    p_claim_owner, now(), now()
  )
  on conflict (dedupe_key) do nothing
  returning id into v_delivery_id;

  if v_delivery_id is not null then
    return jsonb_build_object('action', 'send', 'deliveryId', v_delivery_id, 'attemptCount', 1);
  end if;

  select * into v_delivery
    from public.transactional_email_deliveries
   where dedupe_key = v_dedupe
   for update;

  if v_delivery.status in ('sent', 'delivered') then
    return jsonb_build_object('action', 'skip', 'reason', 'Email was already accepted by Resend.', 'deliveryId', v_delivery.id);
  end if;
  if v_delivery.status = 'sending' and v_delivery.claimed_at > now() - interval '10 minutes' then
    return jsonb_build_object('action', 'skip', 'reason', 'Email is already being sent.', 'deliveryId', v_delivery.id);
  end if;

  update public.transactional_email_deliveries
     set status = 'sending', attempt_count = attempt_count + 1,
         claimed_by = p_claim_owner, claimed_at = now(),
         last_attempt_at = now(), updated_at = now()
   where id = v_delivery.id;

  return jsonb_build_object('action', 'send', 'deliveryId', v_delivery.id, 'attemptCount', v_delivery.attempt_count + 1);
end $$;

revoke all on function public.claim_transactional_email_delivery(uuid, text, text)
  from public, anon, authenticated;
revoke all on function public.claim_order_status_email_delivery(uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.claim_transactional_email_delivery(uuid, text, text) to service_role;
grant execute on function public.claim_order_status_email_delivery(uuid, text, text) to service_role;
