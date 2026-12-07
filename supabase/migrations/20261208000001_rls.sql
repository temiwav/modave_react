-- ============================================================================
-- Modave — Row Level Security
-- RLS is mandatory on every table reachable through the Data API.
-- Service-role access (Edge Functions) bypasses RLS — browser code uses only
-- anon/authenticated and gets exactly the rows below.
-- ============================================================================

alter table public.profiles              enable row level security;
alter table public.addresses             enable row level security;
alter table public.categories            enable row level security;
alter table public.brands                enable row level security;
alter table public.products              enable row level security;
alter table public.product_images        enable row level security;
alter table public.coupons               enable row level security;
alter table public.banners               enable row level security;
alter table public.blog_posts            enable row level security;
alter table public.faqs                  enable row level security;
alter table public.testimonials          enable row level security;
alter table public.store_settings        enable row level security;
alter table public.payment_settings      enable row level security;
alter table public.orders                enable row level security;
alter table public.order_items           enable row level security;
alter table public.order_events          enable row level security;
alter table public.payment_transactions  enable row level security;
alter table public.webhook_events        enable row level security;
alter table public.coupon_redemptions    enable row level security;
alter table public.inventory_movements   enable row level security;
alter table public.ad_expenses           enable row level security;
alter table public.notifications         enable row level security;
alter table public.audit_logs            enable row level security;

-- ---------- profiles ----------------------------------------------------------
-- Owners read + update their own non-privileged fields. Role/status changes go
-- through service role only — enforced by a trigger below, not just RLS.

create policy profiles_select_own on public.profiles
  for select using (auth.uid() = id or public.is_staff());
create policy profiles_update_own on public.profiles
  for update using (auth.uid() = id)
  with check (auth.uid() = id);
create policy profiles_admin_all on public.profiles
  for all using (public.is_admin())
  with check (public.is_admin());

-- Belt-and-braces: even if a policy is widened later, role/status can't move
-- through the Data API for anyone but the service role. Direct SQL (dashboard,
-- migrations, psql) is unaffected — JWT claims only exist on API requests.
create or replace function public.protect_profile_role()
returns trigger language plpgsql as $$
declare
  v_claims text := coalesce(current_setting('request.jwt.claims', true), '');
begin
  if v_claims = '' or (v_claims::jsonb ->> 'role') = 'service_role' then
    return new;
  end if;
  if new.role is distinct from old.role or new.status is distinct from old.status then
    raise exception 'Profile role/status can only change via a trusted server operation.';
  end if;
  return new;
end $$;
create trigger trg_protect_profile_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

-- ---------- addresses ---------------------------------------------------------
create policy addresses_owner on public.addresses
  for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
create policy addresses_staff_read on public.addresses
  for select using (public.is_staff());

-- ---------- public catalogue --------------------------------------------------
-- Anonymous visitors browse only published rows; staff see everything.
create policy categories_public_read on public.categories
  for select using (active or public.is_staff());
create policy categories_admin_write on public.categories
  for all using (public.is_staff()) with check (public.is_staff());

create policy brands_public_read on public.brands
  for select using (active or public.is_staff());
create policy brands_admin_write on public.brands
  for all using (public.is_staff()) with check (public.is_staff());

create policy products_public_read on public.products
  for select using (active or public.is_staff());
create policy products_admin_write on public.products
  for all using (public.is_staff()) with check (public.is_staff());

create policy product_images_public_read on public.product_images
  for select using (
    exists (select 1 from public.products p
            where p.id = product_id and (p.active or public.is_staff()))
  );
create policy product_images_admin_write on public.product_images
  for all using (public.is_staff()) with check (public.is_staff());

-- ---------- promotions & content -----------------------------------------------
-- Coupons are validated server-side inside create_order; clients may confirm a
-- code exists (active only) but usage data stays staff-only. To harden further,
-- revoke anon read entirely and rely on the Edge Function — kept readable here
-- so checkout UX can pre-validate codes.
create policy coupons_public_read on public.coupons
  for select using (active or public.is_staff());
create policy coupons_admin_write on public.coupons
  for all using (public.is_staff()) with check (public.is_staff());

create policy banners_public_read on public.banners
  for select using (active or public.is_staff());
create policy banners_admin_write on public.banners
  for all using (public.is_staff()) with check (public.is_staff());

create policy blog_posts_public_read on public.blog_posts
  for select using (active or public.is_staff());
create policy blog_posts_admin_write on public.blog_posts
  for all using (public.is_staff()) with check (public.is_staff());

create policy faqs_public_read on public.faqs
  for select using (active or public.is_staff());
create policy faqs_admin_write on public.faqs
  for all using (public.is_staff()) with check (public.is_staff());

create policy testimonials_public_read on public.testimonials
  for select using (active or public.is_staff());
create policy testimonials_admin_write on public.testimonials
  for all using (public.is_staff()) with check (public.is_staff());

-- ---------- store configuration -------------------------------------------------
create policy store_settings_public_read on public.store_settings
  for select using (true);
create policy store_settings_admin_write on public.store_settings
  for all using (public.is_admin()) with check (public.is_admin());

-- Provider configuration is server-side only — no client grants at all.
revoke all on public.payment_settings from anon, authenticated;

-- ---------- orders ---------------------------------------------------------------
-- Customers read only their own orders. Inserts/updates come exclusively from
-- trusted server paths (create_order / payment webhooks / staff functions), so
-- no client write policies exist at all.
create policy orders_owner_read on public.orders
  for select using (auth.uid() = user_id);
create policy orders_staff_read on public.orders
  for select using (public.is_staff());
-- Staff may update operational fields (tracking, notes); financial columns are
-- protected by the trg_protect_order_fields trigger below.
create policy orders_staff_update on public.orders
  for update using (public.is_staff())
  with check (public.is_staff());

-- Staff can adjust fulfilment fields but never payment/financial columns.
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
     or new.user_id is distinct from old.user_id
     or new.customer_email is distinct from old.customer_email then
    raise exception 'Order financial and identity fields are server-managed.';
  end if;
  return new;
end $$;
create trigger trg_protect_order_fields
  before update on public.orders
  for each row execute function public.protect_order_fields();

create policy order_items_owner_read on public.order_items
  for select using (
    exists (select 1 from public.orders o
            where o.id = order_id and (o.user_id = auth.uid() or public.is_staff()))
  );

create policy order_events_owner_read on public.order_events
  for select using (
    exists (select 1 from public.orders o
            where o.id = order_id and (o.user_id = auth.uid() or public.is_staff()))
  );

create policy payment_transactions_owner_read on public.payment_transactions
  for select using (
    exists (select 1 from public.orders o
            where o.id = order_id and o.user_id = auth.uid())
  );
create policy payment_transactions_staff_read on public.payment_transactions
  for select using (public.is_staff());

create policy coupon_redemptions_owner_read on public.coupon_redemptions
  for select using (auth.uid() = user_id or public.is_staff());

-- Internal/audit surfaces — no public policies → deny-by-default for
-- anon + authenticated. Staff/admin get targeted reads.
create policy inventory_movements_staff_read on public.inventory_movements
  for select using (public.is_staff());
create policy webhook_events_staff_read on public.webhook_events
  for select using (public.is_admin());
create policy ad_expenses_staff on public.ad_expenses
  for all using (public.is_staff()) with check (public.is_staff());
create policy audit_logs_admin_read on public.audit_logs
  for select using (public.is_admin());

-- ---------- notifications -------------------------------------------------------
create policy notifications_recipient_read on public.notifications
  for select using (user_id = auth.uid() or (user_id is null and audience in ('all','customers')));
create policy notifications_recipient_update on public.notifications
  for update using (user_id = auth.uid())
  with check (user_id = auth.uid());
create policy notifications_staff_manage on public.notifications
  for all using (public.is_staff()) with check (public.is_staff());
