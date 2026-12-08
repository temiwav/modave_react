-- ============================================================================
-- Modave — power-station business rebuild
-- 1. Structured product specifications + featured flag (technical catalogue)
-- 2. Four-tier staff RBAC (customer / manager / content_manager / admin /
--    super_admin) replacing the staff/admin pair
-- 3. Provider credentials via Supabase Vault — never plaintext, never public
-- 4. COD restricted-state enforcement at the row level (any insert path)
-- ============================================================================

-- ---------- 1. catalogue fields ---------------------------------------------

alter table public.products
  add column if not exists specifications jsonb not null default '{}'::jsonb,
  add column if not exists featured boolean not null default false;

comment on column public.products.specifications is
  'Structured technical specs for power stations — capacityWh, outputW, batteryType, ports[], inputs[], weightKg, warrantyText, model, accessories[].';

create index if not exists products_featured_idx on public.products (featured) where featured;

-- ---------- 2. staff roles ---------------------------------------------------

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('customer', 'manager', 'content_manager', 'admin', 'super_admin'));

-- Legacy mapping: the old 'staff' tier becomes 'manager'.
update public.profiles set role = 'manager' where role = 'staff';

-- Admin-area access — any staff-tier role.
create or replace function public.is_staff()
returns boolean language sql security definer stable
set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role in ('manager', 'content_manager', 'admin', 'super_admin')
      and status = 'active'
  )
$$;

-- Full administrators — payments, provider credentials, staff roles.
create or replace function public.is_admin()
returns boolean language sql security definer stable
set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'super_admin') and status = 'active'
  )
$$;

-- Catalogue/content writers — managers, content managers and admins.
create or replace function public.can_manage_catalog()
returns boolean language sql security definer stable
set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role in ('manager', 'content_manager', 'admin', 'super_admin')
      and status = 'active'
  )
$$;

-- Store settings / coupons / COD configuration — managers and admins.
create or replace function public.can_manage_settings()
returns boolean language sql security definer stable
set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role in ('manager', 'admin', 'super_admin') and status = 'active'
  )
$$;

-- Assign a staff role. Callable by admins; only super_admin may grant or
-- revoke super_admin. Service role bypasses the gate (bootstrap + trusted
-- functions). Self-demotion guard: nobody can strip the last super_admin.
create or replace function public.assign_staff_role(p_user_id uuid, p_role text)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_caller_role text;
  v_target_role text;
begin
  if p_role not in ('customer', 'manager', 'content_manager', 'admin', 'super_admin') then
    raise exception 'Invalid role.' using errcode = 'P0001';
  end if;

  select role into v_caller_role from public.profiles where id = auth.uid();
  select role into v_target_role from public.profiles where id = p_user_id;
  if not found then
    raise exception 'User profile not found.' using errcode = 'P0001';
  end if;

  -- Service role (Edge Functions / SQL editor) skips the caller gate.
  if auth.uid() is not null then
    if v_caller_role not in ('admin', 'super_admin') then
      raise exception 'Only administrators can change staff roles.' using errcode = 'P0001';
    end if;
    if (p_role = 'super_admin' or v_target_role = 'super_admin')
       and v_caller_role <> 'super_admin' then
      raise exception 'Only a super admin can manage super admin roles.' using errcode = 'P0001';
    end if;
    if v_target_role = 'super_admin' and p_role <> 'super_admin'
       and (select count(*) from public.profiles where role = 'super_admin') <= 1 then
      raise exception 'The store must keep at least one super admin.' using errcode = 'P0001';
    end if;
  end if;

  update public.profiles set role = p_role where id = p_user_id;

  insert into public.audit_logs (actor_id, actor_name, actor_role, action, entity, entity_id, detail)
  values (
    auth.uid(),
    coalesce((select full_name from public.profiles where id = auth.uid()), 'system'),
    v_caller_role,
    'role_assigned', 'profile', p_user_id::text,
    'Role changed from ' || coalesce(v_target_role, 'none') || ' to ' || p_role || '.'
  );

  return jsonb_build_object('ok', true, 'role', p_role);
end $$;

-- ---------- 3. provider credentials (Supabase Vault) -------------------------
-- Mapping between a logical provider key ('alatpay','secret_key') and the
-- vault secret id that holds the encrypted value. RLS on with NO public
-- policies — only the service role (Edge Functions) can touch it.

create table if not exists public.provider_secret_refs (
  provider   text not null check (provider in ('alatpay', 'bachs')),
  key        text not null,
  secret_id  uuid not null,
  updated_at timestamptz not null default now(),
  primary key (provider, key)
);
alter table public.provider_secret_refs enable row level security;

-- Store (or rotate) a provider secret in the vault. Service-role only.
create or replace function public.set_provider_secret(
  p_provider text, p_key text, p_value text
)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  v_secret_id uuid;
begin
  if p_provider not in ('alatpay', 'bachs') then
    raise exception 'Unknown provider.' using errcode = 'P0001';
  end if;
  if p_value is null or btrim(p_value) = '' then
    raise exception 'A secret value is required.' using errcode = 'P0001';
  end if;

  select secret_id into v_secret_id
    from public.provider_secret_refs
   where provider = p_provider and key = p_key;

  if v_secret_id is null then
    v_secret_id := vault.create_secret(
      p_value,
      format('modave_%s_%s', p_provider, p_key),
      format('Modave %s credential (%s)', p_provider, p_key)
    );
    insert into public.provider_secret_refs (provider, key, secret_id)
    values (p_provider, p_key, v_secret_id);
  else
    perform vault.update_secret(v_secret_id, p_value, null, null);
    update public.provider_secret_refs
       set updated_at = now()
     where provider = p_provider and key = p_key;
  end if;
end $$;

-- Read a decrypted provider secret — Edge Functions only (service role).
create or replace function public.get_provider_secret(p_provider text, p_key text)
returns text
language sql security definer stable
set search_path = public
as $$
  select ds.decrypted_secret
    from public.provider_secret_refs r
    join vault.decrypted_secrets ds on ds.id = r.secret_id
   where r.provider = p_provider and r.key = p_key
$$;

-- Masked view for admin UIs — name + last-4 only, never the secret itself.
create or replace function public.list_provider_secrets(p_provider text)
returns table (key text, masked text, updated_at timestamptz)
language plpgsql security definer stable
set search_path = public
as $$
begin
  return query
    select r.key,
           '••••' || right(ds.decrypted_secret, 4),
           r.updated_at
      from public.provider_secret_refs r
      join vault.decrypted_secrets ds on ds.id = r.secret_id
     where r.provider = p_provider
     order by r.key;
end $$;

-- Remove a provider secret + its vault entry.
create or replace function public.delete_provider_secret(p_provider text, p_key text)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  v_secret_id uuid;
begin
  delete from public.provider_secret_refs
   where provider = p_provider and key = p_key
   returning secret_id into v_secret_id;
  if v_secret_id is not null then
    delete from vault.secrets where id = v_secret_id;
  end if;
end $$;

revoke all on function public.set_provider_secret(text, text, text) from public, anon, authenticated;
revoke all on function public.get_provider_secret(text, text) from public, anon, authenticated;
revoke all on function public.list_provider_secrets(text) from public, anon, authenticated;
revoke all on function public.delete_provider_secret(text, text) from public, anon, authenticated;
grant execute on function public.set_provider_secret(text, text, text) to service_role;
grant execute on function public.get_provider_secret(text, text) to service_role;
grant execute on function public.list_provider_secrets(text) to service_role;
grant execute on function public.delete_provider_secret(text, text) to service_role;

revoke all on function public.assign_staff_role(uuid, text) from public, anon, authenticated;
grant execute on function public.assign_staff_role(uuid, text) to service_role;

-- ---------- 4. COD restricted states -----------------------------------------
-- Row-level enforcement: COD may only be used when the delivery state is on
-- the store_settings.payments.codAllowedStates allowlist (empty/missing =
-- allowed everywhere). Runs for EVERY insert path, not just create_order —
-- a manipulated request cannot bypass it.

create or replace function public.enforce_cod_allowed_states()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_allowed jsonb;
  v_state   text;
begin
  if new.payment_method <> 'cash-on-delivery' then
    return new;
  end if;
  -- Pickup orders have no delivery state — create_order exempts them too.
  if new.delivery_method = 'pickup' then
    return new;
  end if;
  select s.payments -> 'codAllowedStates' into v_allowed
    from public.store_settings s where s.id = true;
  if v_allowed is null or jsonb_typeof(v_allowed) <> 'array'
     or jsonb_array_length(v_allowed) = 0 then
    return new; -- no restriction configured
  end if;
  v_state := lower(btrim(coalesce(new.shipping_address ->> 'state', '')));
  if v_state = '' then
    raise exception 'Pay on delivery is not available for the selected delivery option.'
      using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from jsonb_array_elements_text(v_allowed) s(item)
    where lower(btrim(s.item)) = v_state
  ) then
    raise exception 'Pay on delivery is not available in the selected state.'
      using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists enforce_cod_allowed_states on public.orders;
create trigger enforce_cod_allowed_states
  before insert on public.orders
  for each row execute function public.enforce_cod_allowed_states();

-- Tighten settings/content write policies to the new permission helpers.
drop policy if exists store_settings_admin_write on public.store_settings;
create policy store_settings_write on public.store_settings
  for all using (public.can_manage_settings()) with check (public.can_manage_settings());

drop policy if exists coupons_admin_write on public.coupons;
create policy coupons_write on public.coupons
  for all using (public.can_manage_settings()) with check (public.can_manage_settings());
