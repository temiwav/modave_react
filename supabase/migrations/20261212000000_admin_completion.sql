-- ============================================================================
-- Modave — admin completion
-- 1. profiles.email — denormalized from auth.users so ops staff can list and
--    search customers without privileged auth.admin reads
-- 2. Ops-data RLS tightened: orders/customers/finance move from is_staff()
--    to can_manage_settings() (manager/admin/super_admin — content_manager
--    keeps catalogue/content writes but loses customer & financial PII)
-- 3. order_status joins the protected field set — transitions must go
--    through update_order_status (transition map + stock restore + audit)
-- 4. contact + branding jsonb on store_settings (WhatsApp, support hours,
--    tagline, logo) — all public-read, admin-managed
-- 5. Audit triggers — every staff write on managed tables lands in
--    audit_logs with the acting user, action and changed columns
-- ============================================================================

-- ---------- 1. profiles.email ------------------------------------------------

alter table public.profiles
  add column if not exists email text not null default '';

-- Backfill existing rows from auth.users.
update public.profiles p
   set email = coalesce(u.email, '')
  from auth.users u
 where u.id = p.id and p.email = '';

create index if not exists profiles_role_idx on public.profiles (role);

-- Keep the registration trigger writing email + name going forward.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer
set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.email, '')
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = case when public.profiles.full_name = '' then excluded.full_name else public.profiles.full_name end;
  return new;
end $$;

-- ---------- 2. ops-data policy tightening ------------------------------------
-- Catalogue/content tables (categories, brands, products, product_images,
-- banners, blog_posts, faqs, testimonials) intentionally stay on is_staff() —
-- content_manager owns them. Everything touching customer/financial data
-- moves to can_manage_settings() = manager + admin + super_admin.

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select using (auth.uid() = id or public.can_manage_settings());

drop policy if exists addresses_staff_read on public.addresses;
create policy addresses_staff_read on public.addresses
  for select using (public.can_manage_settings());

drop policy if exists orders_staff_read on public.orders;
create policy orders_staff_read on public.orders
  for select using (public.can_manage_settings());

drop policy if exists orders_staff_update on public.orders;
create policy orders_staff_update on public.orders
  for update using (public.can_manage_settings())
  with check (public.can_manage_settings());

drop policy if exists order_items_owner_read on public.order_items;
create policy order_items_owner_read on public.order_items
  for select using (
    exists (select 1 from public.orders o
            where o.id = order_id
              and (o.user_id = auth.uid() or public.can_manage_settings()))
  );

drop policy if exists order_events_owner_read on public.order_events;
create policy order_events_owner_read on public.order_events
  for select using (
    exists (select 1 from public.orders o
            where o.id = order_id
              and (o.user_id = auth.uid() or public.can_manage_settings()))
  );

drop policy if exists payment_transactions_staff_read on public.payment_transactions;
create policy payment_transactions_staff_read on public.payment_transactions
  for select using (public.can_manage_settings());

drop policy if exists coupon_redemptions_owner_read on public.coupon_redemptions;
create policy coupon_redemptions_owner_read on public.coupon_redemptions
  for select using (auth.uid() = user_id or public.can_manage_settings());

drop policy if exists inventory_movements_staff_read on public.inventory_movements;
create policy inventory_movements_staff_read on public.inventory_movements
  for select using (public.can_manage_settings());

drop policy if exists webhook_events_staff_read on public.webhook_events;
create policy webhook_events_staff_read on public.webhook_events
  for select using (public.can_manage_settings());

drop policy if exists ad_expenses_staff on public.ad_expenses;
create policy ad_expenses_staff on public.ad_expenses
  for all using (public.can_manage_settings()) with check (public.can_manage_settings());

drop policy if exists notifications_staff_manage on public.notifications;
create policy notifications_staff_manage on public.notifications
  for all using (public.can_manage_settings()) with check (public.can_manage_settings());

-- ---------- 3. order_status is server-managed ---------------------------------
-- Staff updates via the Data API may still touch fulfilment fields (tracking,
-- carrier, delivery estimate, notes, shipping address) — but order_status now
-- requires the update_order_status RPC so the transition map, stock restore
-- and audit trail always run.

create or replace function public.protect_order_fields()
returns trigger language plpgsql as $$
declare
  v_claims text := coalesce(current_setting('request.jwt.claims', true), '');
begin
  if v_claims = '' or (v_claims::jsonb ->> 'role') = 'service_role' then
    return new;
  end if;
  if new.subtotal is distinct from old.subtotal
     or new.discount is distinct from old.discount
     or new.delivery_fee is distinct from old.delivery_fee
     or new.tax is distinct from old.tax
     or new.total is distinct from old.total
     or new.payment_status is distinct from old.payment_status
     or new.order_status is distinct from old.order_status
     or new.payment_method is distinct from old.payment_method
     or new.payment_reference is distinct from old.payment_reference
     or new.cod_commitment_fee is distinct from old.cod_commitment_fee
     or new.cod_balance is distinct from old.cod_balance
     or new.commitment_fee_status is distinct from old.commitment_fee_status
     or new.inventory_reserved is distinct from old.inventory_reserved
     or new.shipped_at is distinct from old.shipped_at
     or new.delivered_at is distinct from old.delivered_at
     or new.user_id is distinct from old.user_id
     or new.customer_email is distinct from old.customer_email then
    raise exception 'Order financial, state and identity fields are server-managed.';
  end if;
  return new;
end $$;

-- ---------- 4. contact & branding settings ------------------------------------

alter table public.store_settings
  add column if not exists contact  jsonb not null default '{}'::jsonb,
  add column if not exists branding jsonb not null default '{}'::jsonb;

comment on column public.store_settings.contact is
  'whatsapp, businessEmail, supportHours — rendered on the storefront only when set.';
comment on column public.store_settings.branding is
  'tagline, description, logoUrl, faviconUrl — storefront identity managed from admin.';

-- ---------- 4b. contact form submissions -------------------------------------

create table if not exists public.contact_messages (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  email      text not null,
  subject    text not null,
  message    text not null,
  handled    boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.contact_messages enable row level security;

-- Anyone (including guests) may submit; only ops staff can read/manage.
drop policy if exists contact_messages_insert on public.contact_messages;
create policy contact_messages_insert on public.contact_messages
  for insert with check (true);

drop policy if exists contact_messages_staff on public.contact_messages;
create policy contact_messages_staff on public.contact_messages
  for all using (public.can_manage_settings()) with check (public.can_manage_settings());

-- ---------- 5. audit triggers ------------------------------------------------
-- Every direct staff write lands in audit_logs. Service-role contexts
-- (Edge Functions) have no JWT uid — those paths write their own richer
-- audit rows (assign_staff_role, update_order_status, credential mgmt), so
-- the trigger no-ops when auth.uid() is null.

create or replace function public.audit_admin_change()
returns trigger language plpgsql security definer
set search_path = public as $$
declare
  v_actor  uuid := auth.uid();
  v_name   text;
  v_role   text;
  v_id     text;
  v_keys   text;
begin
  if v_actor is null then
    return coalesce(new, old);
  end if;
  select full_name, role into v_name, v_role
    from public.profiles where id = v_actor;
  v_id := coalesce(new.id::text, old.id::text);
  if tg_op = 'UPDATE' then
    select string_agg(k, ', ') into v_keys
      from jsonb_each(to_jsonb(new)) e(k)
     where e.value is distinct from (to_jsonb(old) -> e.k);
  end if;
  insert into public.audit_logs (actor_id, actor_name, actor_role, action, entity, entity_id, detail)
  values (
    v_actor,
    coalesce(nullif(v_name, ''), 'staff'),
    v_role,
    tg_table_name || '.' || lower(tg_op),
    tg_table_name,
    v_id,
    case tg_op
      when 'INSERT' then 'Created.'
      when 'DELETE' then 'Deleted.'
      else 'Changed: ' || coalesce(v_keys, '(no visible columns)')
    end
  );
  return coalesce(new, old);
end $$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'products', 'product_images', 'categories', 'brands',
    'coupons', 'banners', 'blog_posts', 'faqs', 'testimonials',
    'ad_expenses', 'notifications', 'store_settings', 'orders', 'contact_messages'
  ] loop
    execute format('drop trigger if exists audit_admin_change on public.%I', t);
    execute format(
      'create trigger audit_admin_change after insert or update or delete on public.%I
         for each row execute function public.audit_admin_change()', t);
  end loop;
end $$;
