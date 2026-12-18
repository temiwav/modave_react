// manage-resend-config — admin/super_admin Resend settings.
// Values are stored through the existing Vault-backed provider-secret RPCs.
// Secret values are never returned to the browser; only configured/masked state is.
import {
  callerRole,
  callerUser,
  errReason,
  json,
  preflight,
  providerSecret,
  rateLimit,
  serviceClient,
} from '../_shared/supabase.ts'

const FIELDS = [
  'api_key',
  'webhook_secret',
  'sender_name',
  'sender_email',
  'support_email',
  'website_url',
] as const

const SECRET_FIELDS = new Set(['api_key', 'webhook_secret'])
const DEFAULTS: Record<string, string> = {
  sender_name: 'MODA VE',
  sender_email: 'orders@modave.shop',
  support_email: 'support@modave.shop',
  website_url: 'https://modave.shop',
}

function validField(key: string, value: string): string | null {
  if (!value) return 'A value is required.'
  if (key === 'sender_email' || key === 'support_email') {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? null : 'Enter a valid email address.'
  }
  if (key === 'website_url') {
    try {
      const url = new URL(value)
      return url.protocol === 'https:' || url.protocol === 'http:' ? null : 'Enter a valid website URL.'
    } catch {
      return 'Enter a valid website URL.'
    }
  }
  return null
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req)
  if (pre) return pre
  if (req.method !== 'POST') return json(req, { ok: false, reason: 'Method not allowed.' }, 405)
  if (!rateLimit(req, 'manage-resend-config', 30, 60_000)) {
    return json(req, { ok: false, reason: 'Too many requests.' }, 429)
  }

  const user = await callerUser(req)
  if (!user) return json(req, { ok: false, reason: 'Sign in required.' }, 401)
  const role = await callerRole(user)
  if (role !== 'admin' && role !== 'super_admin') {
    return json(req, { ok: false, reason: 'Administrator access required.' }, 403)
  }

  let body: { action?: unknown; values?: unknown }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return json(req, { ok: false, reason: 'Invalid request body.' }, 400)
  }
  const action = String(body.action ?? '')
  const sb = serviceClient()

  try {
    if (action === 'get') {
      const { data: secrets, error } = await sb.rpc('list_provider_secrets', { p_provider: 'resend' })
      if (error) throw new Error(error.message)
      const configured = Object.fromEntries(
        ((secrets ?? []) as Array<{ key: string; masked: string; updated_at: string }>)
          .map((row) => [row.key, { masked: row.masked, updated_at: row.updated_at }]),
      ) as Record<string, { masked: string; updated_at: string }>

      const settings: Record<string, string> = {}
      for (const key of FIELDS) {
        if (SECRET_FIELDS.has(key)) continue
        const { data } = await sb.rpc('get_provider_secret', { p_provider: 'resend', p_key: key })
        settings[key] = typeof data === 'string' && data.trim() ? data : DEFAULTS[key]
      }
      return json(req, { ok: true, configured, settings, defaults: DEFAULTS })
    }

    if (action === 'save') {
      const values = (body.values ?? {}) as Record<string, unknown>
      const submitted = FIELDS.filter((key) => String(values[key] ?? '').trim())
      if (!submitted.length) return json(req, { ok: false, reason: 'Enter at least one value.' }, 400)
      for (const key of submitted) {
        const value = String(values[key]).trim()
        const invalid = validField(key, value)
        if (invalid) return json(req, { ok: false, reason: `${key}: ${invalid}` }, 400)
        const { error } = await sb.rpc('set_provider_secret', {
          p_provider: 'resend',
          p_key: key,
          p_value: value,
        })
        if (error) throw new Error(error.message)
      }
      await sb.from('audit_logs').insert({
        actor_id: user.id,
        actor_name: String(user.user_metadata?.full_name ?? user.email ?? 'admin'),
        actor_role: role,
        action: 'resend_config_updated',
        entity: 'provider_secret',
        entity_id: 'resend',
        detail: `Resend configuration updated (${submitted.join(', ')}).`,
      })
      return json(req, { ok: true })
    }

    if (action === 'test') {
      const apiKey = await providerSecret(sb, 'resend', 'api_key', 'RESEND_API_KEY')
      if (!apiKey) return json(req, { ok: false, connected: false, reason: 'Resend API key is not configured.' }, 400)
      const res = await fetch('https://api.resend.com/domains', {
        headers: { authorization: `Bearer ${apiKey}` },
      })
      const responseText = await res.text()
      if (!res.ok) {
        let reason = `Resend connection failed (HTTP ${res.status}).`
        try {
          const parsed = JSON.parse(responseText) as { message?: string; name?: string }
          if (parsed.message) reason = `Resend connection failed: ${parsed.message}`
        } catch {
          // Keep the generic HTTP error if the provider response is not JSON.
        }
        return json(req, { ok: true, connected: false, reason })
      }
      return json(req, { ok: true, connected: true, reason: 'Resend credentials are valid and the connection works.' })
    }

    return json(req, { ok: false, reason: 'Unknown action.' }, 400)
  } catch (error) {
    return json(req, { ok: false, reason: errReason(error, 'Resend configuration request failed.') }, 500)
  }
})
