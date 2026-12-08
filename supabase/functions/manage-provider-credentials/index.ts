// manage-provider-credentials — admin/super_admin credential management.
// Stores provider secrets in Supabase Vault via set_provider_secret; only
// masked values (last 4) ever leave this function. Requires a verified JWT
// whose profile role is admin or super_admin — verify_jwt stays ON.
import {
  callerRole,
  callerUser,
  errReason,
  json,
  preflight,
  rateLimit,
  serviceClient,
} from '../_shared/supabase.ts'

const PROVIDERS = new Set(['alatpay', 'bachs'])
const KEYS: Record<string, Set<string>> = {
  alatpay: new Set(['secret_key', 'public_key', 'business_id']),
  bachs: new Set(['api_key', 'sandbox_api_key', 'live_api_key', 'webhook_secret', 'sandbox_webhook_secret', 'live_webhook_secret', 'environment']),
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req)
  if (pre) return pre
  if (req.method !== 'POST') return json(req, { ok: false, reason: 'Method not allowed.' }, 405)
  if (!rateLimit(req, 'manage-provider-credentials', 30, 60_000)) {
    return json(req, { ok: false, reason: 'Too many requests.' }, 429)
  }

  const user = await callerUser(req)
  if (!user) return json(req, { ok: false, reason: 'Sign in required.' }, 401)
  const role = await callerRole(user)
  if (role !== 'admin' && role !== 'super_admin') {
    return json(req, { ok: false, reason: 'Administrator access required.' }, 403)
  }

  let body: { action?: unknown; provider?: unknown; key?: unknown; value?: unknown }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return json(req, { ok: false, reason: 'Invalid request body.' }, 400)
  }

  const action = String(body.action ?? '')
  const provider = String(body.provider ?? '')
  const sb = serviceClient()

  try {
    if (action === 'list') {
      const out: Record<string, Array<{ key: string; masked: string; updated_at: string }>> = {}
      for (const p of PROVIDERS) {
        const { data } = await sb.rpc('list_provider_secrets', { p_provider: p })
        out[p] = (data ?? []) as typeof out[string]
      }
      return json(req, { ok: true, secrets: out })
    }

    if (!PROVIDERS.has(provider)) {
      return json(req, { ok: false, reason: 'Unknown provider.' }, 400)
    }
    const key = String(body.key ?? '')
    if (!KEYS[provider].has(key)) {
      return json(req, { ok: false, reason: 'Unknown credential key.' }, 400)
    }

    if (action === 'set') {
      const value = String(body.value ?? '').trim()
      if (!value) return json(req, { ok: false, reason: 'A value is required.' }, 400)
      if (provider === 'bachs' && key === 'environment' && !['sandbox', 'live'].includes(value)) {
        return json(req, { ok: false, reason: "Environment must be 'sandbox' or 'live'." }, 400)
      }
      const { error } = await sb.rpc('set_provider_secret', {
        p_provider: provider,
        p_key: key,
        p_value: value,
      })
      if (error) throw new Error(error.message)
      await sb.from('audit_logs').insert({
        actor_id: user.id,
        actor_name: String(user.user_metadata?.full_name ?? user.email ?? 'admin'),
        actor_role: role,
        action: 'provider_secret_set',
        entity: 'provider_secret',
        entity_id: `${provider}.${key}`,
        detail: `${provider} ${key} updated.`,
      })
      return json(req, { ok: true })
    }

    if (action === 'delete') {
      const { error } = await sb.rpc('delete_provider_secret', {
        p_provider: provider,
        p_key: key,
      })
      if (error) throw new Error(error.message)
      await sb.from('audit_logs').insert({
        actor_id: user.id,
        actor_name: String(user.user_metadata?.full_name ?? user.email ?? 'admin'),
        actor_role: role,
        action: 'provider_secret_deleted',
        entity: 'provider_secret',
        entity_id: `${provider}.${key}`,
        detail: `${provider} ${key} removed.`,
      })
      return json(req, { ok: true })
    }

    return json(req, { ok: false, reason: 'Unknown action.' }, 400)
  } catch (error) {
    return json(req, { ok: false, reason: errReason(error, 'Could not update credentials.') }, 400)
  }
})
