// resend-webhook — verified Resend delivery-event receiver.
// API acceptance is `sent`; this webhook is the source for delivered/bounced/etc.
import { json, preflight, providerSecret, rateLimit, serviceClient } from '../_shared/supabase.ts'

const STATUS_BY_EVENT: Record<string, string> = {
  'email.delivered': 'delivered',
  'email.delivery_delayed': 'delivery_delayed',
  'email.bounced': 'bounced',
  'email.complained': 'complained',
  'email.failed': 'failed',
}

function base64Bytes(value: string): Uint8Array {
  const normalized = value.replaceAll('-', '+').replaceAll('_', '/')
  return Uint8Array.from(atob(normalized), (c) => c.charCodeAt(0))
}

function base64Encode(bytes: ArrayBuffer): string {
  let binary = ''
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte)
  return btoa(binary)
}

async function verifySignature(raw: string, headers: Headers, secret: string): Promise<boolean> {
  if (!secret) return false
  const id = headers.get('svix-id') ?? ''
  const timestamp = headers.get('svix-timestamp') ?? ''
  const signatureHeader = headers.get('svix-signature') ?? ''
  if (!id || !timestamp || !signatureHeader) return false
  const age = Math.abs(Date.now() / 1000 - Number(timestamp))
  if (!Number.isFinite(age) || age > 300) return false

  const keyBytes = base64Bytes(secret.replace(/^whsec_/, ''))
  const key = await crypto.subtle.importKey(
    'raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  )
  const signed = `${id}.${timestamp}.${raw}`
  const expected = base64Encode(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(signed)))
  return signatureHeader
    .split(' ')
    .some((part) => part.startsWith('v1,') && part.slice(3) === expected)
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req)
  if (pre) return pre
  if (req.method !== 'POST') return json(req, { ok: false, reason: 'Method not allowed.' }, 405)
  if (!rateLimit(req, 'resend-webhook', 120, 60_000)) {
    return json(req, { ok: false, reason: 'Too many requests.' }, 429)
  }

  const raw = await req.text()
  const sb = serviceClient()
  const secret = await providerSecret(sb, 'resend', 'webhook_secret', 'RESEND_WEBHOOK_SECRET')
  if (!(await verifySignature(raw, req.headers, secret))) {
    return json(req, { ok: false, reason: 'Invalid signature.' }, 401)
  }

  let event: { type?: string; data?: Record<string, unknown> }
  try {
    event = JSON.parse(raw) as typeof event
  } catch {
    return json(req, { ok: false, reason: 'Invalid request body.' }, 400)
  }
  const type = String(event.type ?? '')
  const data = event.data ?? {}
  const messageId = String(data.email_id ?? data.id ?? '')
  if (!messageId) return json(req, { ok: true, ignored: 'no email id' })

  const status = STATUS_BY_EVENT[type]
  const now = new Date().toISOString()
  const update: Record<string, unknown> = {
    provider_event_id: req.headers.get('svix-id'),
    response_summary: raw.slice(0, 500),
    updated_at: now,
    last_attempt_at: now,
  }
  if (status) {
    update.status = status
    if (status !== 'delivered') update.last_error = `Resend event ${type}.`
  }
  const { data: rows, error } = await sb
    .from('transactional_email_deliveries')
    .update(update)
    .eq('resend_message_id', messageId)
    .select('id')
  if (error) return json(req, { ok: false, reason: 'Could not update email delivery.' }, 500)
  return json(req, { ok: true, matched: rows?.length ?? 0 })
})
