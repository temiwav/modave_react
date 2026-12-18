-- Resend uses the existing Vault-backed provider credential store.
-- Widen the provider allowlist and update the service-role setter; RLS remains
-- unchanged and decrypted values are still readable only by service-role RPCs.

alter table public.provider_secret_refs
  drop constraint if exists provider_secret_refs_provider_check;

alter table public.provider_secret_refs
  add constraint provider_secret_refs_provider_check
  check (provider in ('alatpay', 'bachs', 'resend'));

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
  if p_provider not in ('alatpay', 'bachs', 'resend') then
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

revoke all on function public.set_provider_secret(text, text, text) from public, anon, authenticated;
grant execute on function public.set_provider_secret(text, text, text) to service_role;
