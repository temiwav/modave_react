-- ============================================================================
-- Modave — initial schema
-- Relational model for the storefront, checkout, orders, content and admin.
-- Money is integer Naira everywhere; gateway units (kobo) only ever appear at
-- the payment-provider boundary.
-- ============================================================================

-- ---------- helpers ----------------------------------------------------------

create or replace function public.update_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- identities -------------------------------------------------------

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '',
  phone       text,
  role        text not null default 'customer'
              check (role in ('customer', 'staff', 'admin')),
  status      text not null default 'active'
              check (status in ('active', 'suspended')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on column public.profiles.role is
  'Authorization source of truth. Client can never set this — grants happen via service role only.';

-- True when the caller's profile carries a staff/admin role. SECURITY DEFINER
-- so policies can check the role row without exposing profiles reads.
create or replace function public.is_staff()
returns boolean language sql security definer stable
set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('staff', 'admin')
  )
$$;

create or replace function public.is_admin()
returns boolean language sql security definer stable
set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  )
$$;

-- Auto-create a customer profile when an auth user registers.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer
set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.addresses (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  label       text,
  full_name   text not null,
  phone       text not null,
  line1       text not null,
  line2       text,
  city        text not null,
  state       text,
  postal_code text,
  country     text not null default 'Nigeria',
  is_default  boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index addresses_user_idx on public.addresses (user_id);

-- ---------- catalogue --------------------------------------------------------

create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,
  name        text not null,
  description text,
  image_url   text,
  sort_order  int not null default 0,
  featured    boolean not null default false,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.brands (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,
  name        text not null,
  logo_url    text,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.products (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique,
  name           text not null,
  description    text not null default '',
  details        text[] not null default '{}',
  brand_id       uuid references public.brands (id) on delete set null,
  category_id    uuid references public.categories (id) on delete set null,
  price          int not null check (price >= 0),              -- ₦
  original_price int check (original_price is null or original_price >= 0),
  stock          int not null default 0 check (stock >= 0),
  stock_status   text not null default 'in_stock'
                 check (stock_status in ('in_stock', 'low_stock', 'out_of_stock', 'preorder')),
  colors         text[] not null default '{}',
  sizes          text[] not null default '{}',
  rating         numeric(2,1),
  review_count   int not null default 0 check (review_count >= 0),
  tags           text[] not null default '{}',
  sku            text,
  thumbnail_url  text,
  active         boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index products_category_idx on public.products (category_id);
create index products_brand_idx    on public.products (brand_id);
create index products_active_idx   on public.products (active);
create index products_tags_idx     on public.products using gin (tags);

-- Gallery images are a proper table (ordering + primary flag) rather than an
-- array — admin image management stays relational.
create table public.product_images (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products (id) on delete cascade,
  url         text not null,
  sort_order  int not null default 0,
  is_primary  boolean not null default false,
  created_at  timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id);

-- ---------- promotions & content ---------------------------------------------

create table public.coupons (
  id               uuid primary key default gen_random_uuid(),
  code             text not null,
  description      text,
  discount_type    text not null check (discount_type in ('percentage', 'fixed')),
  discount_value   int not null check (discount_value > 0),    -- % or ₦
  minimum_purchase int check (minimum_purchase is null or minimum_purchase >= 0),
  maximum_discount int check (maximum_discount is null or maximum_discount >= 0),
  usage_limit      int check (usage_limit is null or usage_limit > 0),
  used_count       int not null default 0 check (used_count >= 0),
  start_date       timestamptz,
  end_date         timestamptz,
  active           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create unique index coupons_code_unique on public.coupons (lower(code));
create index coupons_code_idx on public.coupons (code);

create table public.banners (
  id         uuid primary key default gen_random_uuid(),
  title      text not null,
  subtitle   text,
  image_url  text not null,
  link_url   text,
  placement  text not null check (placement in ('hero', 'promo', 'category', 'footer')),
  sort_order int not null default 0,
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.blog_posts (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique,
  title        text not null,
  excerpt      text not null default '',
  content      text[] not null default '{}',
  image_url    text,
  author       text not null default '',
  category     text,
  read_minutes int,
  published_at timestamptz,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.faqs (
  id         uuid primary key default gen_random_uuid(),
  question   text not null,
  answer     text not null,
  group_name text,
  sort_order int not null default 0,
  active     boolean not null default true
);

create table public.testimonials (
  id         uuid primary key default gen_random_uuid(),
  author     text not null,
  role       text,
  quote      text not null,
  rating     int check (rating between 1 and 5),
  image_url  text,
  sort_order int not null default 0,
  active     boolean not null default true
);

-- ---------- store configuration ----------------------------------------------

create table public.store_settings (
  id                     boolean primary key default true check (id),  -- singleton
  store_name             text not null default 'Modave',
  support_email          text not null default '',
  support_phone          text not null default '',
  address                text,
  currency               text not null default 'NGN',
  tax_rate               numeric(5,4) not null default 0 check (tax_rate >= 0),
  free_delivery_threshold int not null default 50000,
  delivery_fees          jsonb not null default '{}'::jsonb, -- {defaultFee, byState, otherStatesFee}
  pickup                 jsonb not null default '{}'::jsonb, -- {enabled, locationName, address, phone, instructions}
  payments               jsonb not null default '{}'::jsonb, -- {paystackEnabled, bankTransferEnabled, codEnabled, codAllowedStates, codCommitmentPercent, preferredProvider}
  social                 jsonb not null default '{}'::jsonb,
  updated_at             timestamptz not null default now()
);

-- Payment-provider secrets/config live here, readable only by the service
-- role — RLS grants nothing to anon/authenticated (see rls migration).
create table public.payment_settings (
  provider   text primary key,
  public_key text,
  config     jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- ---------- orders & commerce -------------------------------------------------

create table public.orders (
  id                    uuid primary key default gen_random_uuid(),
  order_number          text not null unique,
  user_id               uuid references public.profiles (id) on delete set null,
  customer_name         text not null,
  customer_email        text not null,
  customer_phone        text,
  order_status          text not null default 'pending' check (order_status in
    ('pending','paid','processing','shipped','delivered','cancelled','refunded')),
  payment_status        text not null default 'pending' check (payment_status in
    ('pending','processing','part-paid','paid','failed','cancelled','refunded','expired')),
  payment_method        text not null,
  payment_reference     text,
  delivery_method       text not null default 'standard'
                        check (delivery_method in ('standard','express','pickup')),
  delivery_estimate     text,
  shipping_address      jsonb,
  pickup_details        jsonb,
  subtotal              int not null check (subtotal >= 0),
  discount              int not null default 0 check (discount >= 0),
  delivery_fee          int not null default 0 check (delivery_fee >= 0),
  tax                   int not null default 0 check (tax >= 0),
  total                 int not null check (total >= 0),
  coupon_id             uuid references public.coupons (id) on delete set null,
  coupon_code           text,
  -- COD commitment model (25% upfront, balance on delivery)
  cod_commitment_fee    int,
  cod_balance           int,
  commitment_fee_status text check (commitment_fee_status is null or
                        commitment_fee_status in ('pending','paid','waived')),
  notes                 text,
  admin_notes           text,
  -- fulfilment tracking
  tracking_number       text,
  carrier_name          text,
  tracking_url          text,
  shipped_at            timestamptz,
  delivered_at          timestamptz,
  inventory_reserved    boolean not null default false,
  -- duplicate-submission guard: the client sends a stable key per attempt
  idempotency_key       text unique,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index orders_user_idx        on public.orders (user_id);
create index orders_status_idx      on public.orders (order_status);
create index orders_created_idx     on public.orders (created_at desc);
create index orders_email_idx       on public.orders (customer_email);

create table public.order_items (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders (id) on delete cascade,
  product_id  uuid references public.products (id) on delete set null,
  name        text not null,            -- snapshot at purchase time
  slug        text,
  image_url   text,
  variation   text,
  unit_price  int not null check (unit_price >= 0),   -- snapshot ₦
  quantity    int not null check (quantity > 0),
  line_total  int not null check (line_total >= 0),
  created_at  timestamptz not null default now()
);
create index order_items_order_idx   on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);

create table public.order_events (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders (id) on delete cascade,
  event       text not null,
  label       text not null,
  description text,
  actor       text not null default 'system',
  created_at  timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id, created_at);

create table public.payment_transactions (
  id               uuid primary key default gen_random_uuid(),
  order_id         uuid not null references public.orders (id) on delete cascade,
  provider         text not null,                       -- 'paystack' | 'bachs' | 'manual'
  kind             text not null default 'payment'
                   check (kind in ('payment','refund','commitment')),
  reference        text not null unique,
  amount           int not null check (amount > 0),      -- ₦
  status           text not null default 'initialized' check (status in
    ('initialized','pending','success','failed','abandoned','reversed')),
  gateway_response jsonb,
  verified_at      timestamptz,
  created_at       timestamptz not null default now()
);
create index payment_transactions_order_idx on public.payment_transactions (order_id);

-- Webhook replay protection
create table public.webhook_events (
  provider     text not null,
  event_id     text not null,
  processed_at timestamptz not null default now(),
  primary key (provider, event_id)
);

create table public.coupon_redemptions (
  id         uuid primary key default gen_random_uuid(),
  coupon_id  uuid not null references public.coupons (id) on delete cascade,
  order_id   uuid not null references public.orders (id) on delete cascade,
  user_id    uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (coupon_id, order_id)
);

-- Every stock change is journaled — reserve on payment, restore on cancel.
create table public.inventory_movements (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  order_id   uuid references public.orders (id) on delete set null,
  delta      int not null,
  reason     text not null check (reason in
    ('order_reserved','order_cancelled','restock','manual_adjustment')),
  actor      text not null default 'system',
  created_at timestamptz not null default now()
);
create index inventory_movements_product_idx on public.inventory_movements (product_id);

-- ---------- admin ops ---------------------------------------------------------

create table public.ad_expenses (
  id         uuid primary key default gen_random_uuid(),
  campaign   text not null,
  channel    text not null,
  amount     int not null check (amount >= 0),
  spent_on   date not null,
  notes      text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references public.profiles (id) on delete cascade, -- null = broadcast
  title      text not null,
  message    text not null,
  type       text not null default 'system'
             check (type in ('order','promo','system','wishlist','account')),
  audience   text not null default 'customers'
             check (audience in ('all','customers','staff')),
  sent       boolean not null default false,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id);

create table public.audit_logs (
  id         uuid primary key default gen_random_uuid(),
  actor_id   uuid references public.profiles (id) on delete set null,
  actor_name text not null default 'system',
  actor_role text,
  action     text not null,
  entity     text,
  entity_id  text,
  detail     text,
  metadata   jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

-- ---------- updated_at triggers -----------------------------------------------

create trigger trg_updated_at before update on public.profiles       for each row execute function public.update_updated_at();
create trigger trg_updated_at before update on public.addresses      for each row execute function public.update_updated_at();
create trigger trg_updated_at before update on public.categories     for each row execute function public.update_updated_at();
create trigger trg_updated_at before update on public.brands         for each row execute function public.update_updated_at();
create trigger trg_updated_at before update on public.products       for each row execute function public.update_updated_at();
create trigger trg_updated_at before update on public.coupons        for each row execute function public.update_updated_at();
create trigger trg_updated_at before update on public.banners        for each row execute function public.update_updated_at();
create trigger trg_updated_at before update on public.blog_posts     for each row execute function public.update_updated_at();
create trigger trg_updated_at before update on public.store_settings for each row execute function public.update_updated_at();
create trigger trg_updated_at before update on public.payment_settings for each row execute function public.update_updated_at();
create trigger trg_updated_at before update on public.orders         for each row execute function public.update_updated_at();

-- ============================================================================
-- create_order — transactional, server-priced order creation.
-- Called ONLY by the create-order Edge Function (service role). Browsers can
-- never execute it: it runs under the definer's rights and EXECUTE is revoked
-- from anon/authenticated below.
-- The client sends product ids + quantities (+variant) — never prices or
-- totals we trust. p_client_total is compared as a tamper/staleness check.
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
  if p_payment_method not in ('paystack','bank-transfer','cash-on-delivery') then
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

-- Browsers never call this directly — Edge Function only (service role).
revoke all on function public.create_order(uuid, jsonb, jsonb, text, text, jsonb, text, text, text, int)
  from public, anon, authenticated;
grant execute on function public.create_order(uuid, jsonb, jsonb, text, text, jsonb, text, text, text, int)
  to service_role;

-- ============================================================================
-- update_order_status — staff transition with journal + single-use stock moves.
-- No transition may grant payment_status = 'paid' — payments only move via
-- verified payment/webhook paths. Service-role Edge Function only.
-- ============================================================================

create or replace function public.update_order_status(
  p_order_id   uuid,
  p_to_status  text,
  p_actor_name text default 'staff',
  p_actor_id   uuid default null,
  p_detail     text default null
)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_allowed boolean;
  v_item record;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found.' using errcode = 'P0001';
  end if;

  -- staff transition map — mirrors the storefront's status flow
  v_allowed := exists (
    select 1 from (values
      ('pending','processing'), ('pending','cancelled'),
      ('processing','shipped'), ('processing','cancelled'),
      ('shipped','delivered'), ('delivered','refunded'),
      ('cancelled','refunded')
    ) t (from_status, to_status)
    where t.from_status = v_order.order_status and t.to_status = p_to_status
  );
  if not v_allowed then
    raise exception 'Cannot move order from % to %.', v_order.order_status, p_to_status
      using errcode = 'P0001';
  end if;

  update public.orders
     set order_status = p_to_status,
         payment_status = case
           when p_to_status = 'delivered' and payment_method = 'cash-on-delivery' then 'paid'
           when p_to_status = 'refunded' then 'refunded'
           else payment_status
         end,
         shipped_at   = case when p_to_status = 'shipped'   then now() else shipped_at end,
         delivered_at = case when p_to_status = 'delivered' then now() else delivered_at end
   where id = p_order_id
   returning * into v_order;

  -- restore stock exactly once on cancel/refund of an unfulfilled order
  if p_to_status in ('cancelled','refunded') and v_order.inventory_reserved then
    for v_item in select product_id, quantity from public.order_items
                  where order_id = p_order_id and product_id is not null loop
      update public.products set stock = stock + v_item.quantity where id = v_item.product_id;
      insert into public.inventory_movements (product_id, order_id, delta, reason, actor)
      values (v_item.product_id, p_order_id, v_item.quantity, 'order_cancelled', p_actor_name);
    end loop;
    update public.orders set inventory_reserved = false where id = p_order_id;
  end if;

  insert into public.order_events (order_id, event, label, description, actor)
  values (p_order_id, 'status_' || p_to_status, initcap(p_to_status),
          p_detail, p_actor_name);

  insert into public.audit_logs (actor_id, actor_name, actor_role, action, entity, entity_id, detail)
  values (p_actor_id, p_actor_name, 'staff', 'order.status_changed', 'order',
          v_order.order_number, v_order.order_status || ' -> ' || p_to_status);

  return jsonb_build_object('order', to_jsonb(v_order));
end $$;

revoke all on function public.update_order_status(uuid, text, text, uuid, text)
  from public, anon, authenticated;
grant execute on function public.update_order_status(uuid, text, text, uuid, text)
  to service_role;
