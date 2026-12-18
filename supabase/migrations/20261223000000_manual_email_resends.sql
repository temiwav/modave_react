-- Manual admin resends are separate delivery attempts linked to the original
-- record. Automatic order/type idempotency remains unchanged.

alter table public.transactional_email_deliveries
  add column if not exists parent_delivery_id uuid references public.transactional_email_deliveries(id) on delete set null,
  add column if not exists manual_resend_by uuid,
  add column if not exists manual_resend_by_name text,
  add column if not exists manual_resend_at timestamptz;

create index if not exists transactional_email_deliveries_parent_idx
  on public.transactional_email_deliveries (parent_delivery_id, created_at desc);

create unique index if not exists transactional_email_deliveries_active_manual_idx
  on public.transactional_email_deliveries (parent_delivery_id)
  where parent_delivery_id is not null and status = 'sending';

create or replace function public.create_manual_email_resend(
  p_delivery_id uuid,
  p_admin_id uuid,
  p_admin_name text
)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_delivery public.transactional_email_deliveries%rowtype;
  v_new_id uuid;
begin
  select * into v_delivery
    from public.transactional_email_deliveries
   where id = p_delivery_id
   for update;

  if not found then
    return jsonb_build_object('action', 'skip', 'reason', 'Original email delivery was not found.');
  end if;
  if v_delivery.email_type <> 'payment_confirmation'
     and v_delivery.email_type not in ('order_processing', 'order_shipped', 'order_delivered', 'order_cancelled') then
    return jsonb_build_object('action', 'skip', 'reason', 'This email type cannot be resent.');
  end if;

  insert into public.transactional_email_deliveries (
    dedupe_key, email_type, order_id, order_number, payment_transaction_id,
    customer_email, provider, status, attempt_count, claimed_by, claimed_at,
    last_attempt_at, parent_delivery_id, manual_resend_by,
    manual_resend_by_name, manual_resend_at
  ) values (
    'manual:' || p_delivery_id::text || ':' || gen_random_uuid()::text,
    v_delivery.email_type,
    v_delivery.order_id,
    v_delivery.order_number,
    v_delivery.payment_transaction_id,
    v_delivery.customer_email,
    v_delivery.provider,
    'sending',
    1,
    'manual-resend:' || p_admin_id::text,
    now(),
    now(),
    p_delivery_id,
    p_admin_id,
    nullif(btrim(p_admin_name), ''),
    now()
  )
  returning id into v_new_id;

  return jsonb_build_object('action', 'send', 'deliveryId', v_new_id, 'attemptCount', 1);
exception
  when unique_violation then
    return jsonb_build_object('action', 'skip', 'reason', 'A manual resend is already being sent for this email.');
end $$;

revoke all on function public.create_manual_email_resend(uuid, uuid, text)
  from public, anon, authenticated;
grant execute on function public.create_manual_email_resend(uuid, uuid, text) to service_role;
