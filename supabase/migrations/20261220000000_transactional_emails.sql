-- Transactional email delivery tracking and atomic send claims.
-- Resend API acceptance is recorded as `sent`; this does not prove inbox delivery.

create table if not exists public.transactional_email_deliveries (
  id uuid primary key default gen_random_uuid(),
  dedupe_key text not null unique,
  email_type text not null,
  order_id uuid not null references public.orders(id) on delete cascade,
  order_number text not null,
  payment_transaction_id uuid references public.payment_transactions(id) on delete set null,
  customer_email text not null,
  status text not null default 'pending'
    check (status in ('pending', 'sending', 'sent', 'failed', 'skipped')),
  resend_message_id text,
  attempt_count int not null default 0,
  last_error text,
  response_summary text,
  claimed_by text,
  claimed_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists transactional_email_deliveries_order_idx
  on public.transactional_email_deliveries (order_id, created_at desc);
create index if not exists transactional_email_deliveries_payment_idx
  on public.transactional_email_deliveries (payment_transaction_id);
create index if not exists transactional_email_deliveries_status_idx
  on public.transactional_email_deliveries (status, created_at desc);

alter table public.transactional_email_deliveries enable row level security;
revoke all on table public.transactional_email_deliveries from public, anon, authenticated;
grant select, insert, update, delete on table public.transactional_email_deliveries to service_role;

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

  v_dedupe := p_email_type || ':' || v_payment.id::text;

  insert into public.transactional_email_deliveries (
    dedupe_key, email_type, order_id, order_number,
    payment_transaction_id, customer_email, status,
    attempt_count, claimed_by, claimed_at
  ) values (
    v_dedupe, p_email_type, v_order.id, v_order.order_number,
    v_payment.id, v_order.customer_email, 'sending',
    1, p_claim_owner, now()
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

  if v_delivery.status = 'sent' then
    return jsonb_build_object('action', 'skip', 'reason', 'Confirmation email was already accepted by Resend.', 'deliveryId', v_delivery.id);
  end if;
  if v_delivery.status = 'sending' and v_delivery.claimed_at > now() - interval '10 minutes' then
    return jsonb_build_object('action', 'skip', 'reason', 'Confirmation email is already being sent.', 'deliveryId', v_delivery.id);
  end if;

  update public.transactional_email_deliveries
     set status = 'sending',
         attempt_count = attempt_count + 1,
         claimed_by = p_claim_owner,
         claimed_at = now(),
         updated_at = now()
   where id = v_delivery.id;

  return jsonb_build_object('action', 'send', 'deliveryId', v_delivery.id, 'attemptCount', v_delivery.attempt_count + 1);
end $$;

revoke all on function public.claim_transactional_email_delivery(uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.claim_transactional_email_delivery(uuid, text, text)
  to service_role;
