// Bachs server client — https://docs.bachs.io
// Adapted from Squar2Cart's proven adapter (functions/src/lib/bachs.ts):
// hosted checkout sessions, decimal-string NGN amounts, Bearer sk_ keys,
// Idempotency-Key on creation, and HMAC-SHA256 webhook signatures over
// "{timestamp}.{raw body}". Ported to WebCrypto (no node:crypto) for the
// Supabase Edge Runtime.
//
// The checkout SESSION is the source of truth — never the webhook payload
// or the success redirect.

import { providerSecret } from './supabase.ts'
import { type SupabaseClient } from 'jsr:@supabase/supabase-js@2'

export type BachsEnv = 'sandbox' | 'live'

const BACH_BASES: Record<BachsEnv, string> = {
  sandbox: 'https://sandbox-api.bachs.io',
  live: 'https://api.bachs.io',
}

export interface BachsConfig {
  env: BachsEnv
  apiKey: string
  webhookSecrets: string[]
}

function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** Resolves credentials from Supabase Vault first, function secrets second. */
export async function bachsConfig(sb: SupabaseClient): Promise<BachsConfig> {
  const envRaw =
    (await providerSecret(sb, 'bachs', 'environment')) ||
    clean(Deno.env.get('BACHS_ENV'))
  const env: BachsEnv = envRaw === 'live' ? 'live' : 'sandbox'
  const apiKey =
    (await providerSecret(sb, 'bachs', `${env}_api_key`)) ||
    (await providerSecret(sb, 'bachs', 'api_key', 'BACHS_API_KEY')) ||
    clean(Deno.env.get(`BACHS_${env.toUpperCase()}_API_KEY`))
  const webhookSecrets = [
    await providerSecret(sb, 'bachs', `${env}_webhook_secret`),
    await providerSecret(sb, 'bachs', 'webhook_secret', 'BACHS_WEBHOOK_SECRET'),
    clean(Deno.env.get(`BACHS_${env.toUpperCase()}_WEBHOOK_SECRET`)),
  ].filter(Boolean)
  return { env, apiKey, webhookSecrets }
}

export function bachsConfigured(c: BachsConfig): boolean {
  return Boolean(c.apiKey)
}

async function bachsFetch<T>(
  cfg: BachsConfig,
  path: string,
  init?: RequestInit,
): Promise<T> {
  if (!cfg.apiKey) throw new Error('Bachs is not configured.')
  const res = await fetch(`${BACH_BASES[cfg.env]}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${cfg.apiKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(init?.headers ?? {}),
    },
    signal: AbortSignal.timeout(20_000),
  })
  const body = (await res.json().catch(() => null)) as
    | ({ detail?: string; error_code?: string } & Record<string, unknown>)
    | null
  if (!res.ok || !body) {
    throw new Error(
      typeof body?.detail === 'string' && body.detail
        ? `Bachs: ${body.detail}`
        : 'Bachs could not process this request. Please try again shortly.',
    )
  }
  return body as T
}

export interface BachsCheckoutSession {
  checkout_id: string
  checkout_url: string
  status: 'open' | 'completed' | 'expired' | 'cancelled'
  expires_at?: string
  created_at?: string
  completed_at?: string
  paid_at?: string
  reference?: string | null
  pricing?: { amount?: string; currency?: string }
  total_amount?: string
  amount?: string
  customer_details?: { email?: string; name?: string } | null
}

export async function createBachsCheckoutSession(
  cfg: BachsConfig,
  input: {
    email: string
    customerName?: string
    phone?: string
    amountNaira: number
    currency: string
    reference: string
    successUrl: string
    cancelUrl: string
    metadata: Record<string, unknown>
    idempotencyKey: string
  },
): Promise<{ checkoutId: string; checkoutUrl: string; expiresAt?: string }> {
  if (!Number.isFinite(input.amountNaira) || input.amountNaira <= 0) {
    throw new Error('Order total is invalid.')
  }
  const session = await bachsFetch<BachsCheckoutSession>(cfg, '/v1/checkout-sessions', {
    method: 'POST',
    headers: { 'Idempotency-Key': input.idempotencyKey },
    body: JSON.stringify({
      pricing: {
        currency: input.currency,
        amount: input.amountNaira.toFixed(2),
        price_type: 'fixed',
      },
      customer: {
        email: input.email,
        name: input.customerName || undefined,
        phone_number: input.phone || undefined,
      },
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      reference: input.reference,
      metadata: input.metadata,
    }),
  })
  if (!session.checkout_id || !session.checkout_url) {
    throw new Error('Bachs returned an invalid checkout session.')
  }
  const url = new URL(session.checkout_url)
  if (
    url.protocol !== 'https:' ||
    !(url.hostname === 'bachs.io' || url.hostname.endsWith('.bachs.io'))
  ) {
    throw new Error('Bachs returned an invalid checkout URL.')
  }
  if (session.reference && session.reference !== input.reference) {
    throw new Error('Bachs returned an unexpected reference.')
  }
  return {
    checkoutId: session.checkout_id,
    checkoutUrl: url.toString(),
    expiresAt: session.expires_at,
  }
}

export function getBachsCheckoutSession(
  cfg: BachsConfig,
  checkoutId: string,
): Promise<BachsCheckoutSession> {
  return bachsFetch<BachsCheckoutSession>(
    cfg,
    `/v1/checkout-sessions/${encodeURIComponent(checkoutId)}`,
  )
}

export function mapBachsSessionStatus(
  status: string,
): 'success' | 'failed' | 'cancelled' | 'expired' | 'processing' {
  if (status === 'completed') return 'success'
  if (status === 'expired') return 'expired'
  if (status === 'cancelled') return 'cancelled'
  if (status === 'failed') return 'failed'
  return 'processing'
}

/** Decimal-string money → integer Naira. */
export function bachsAmount(session: BachsCheckoutSession): number {
  const raw = session.pricing?.amount ?? session.total_amount ?? session.amount
  const value = Number(raw)
  return Number.isFinite(value) ? Math.round(value) : 0
}

// ---------- webhook signature verification --------------------------------

async function hmacSha256Hex(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload))
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function hexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

/**
 * Verify a Bachs webhook delivery (raw body required — re-serialized JSON
 * breaks the HMAC).
 *   X-Bachs-Timestamp:    unix seconds (fallback timestamp source)
 *   X-Bachs-Signature:    HMAC-SHA256 hex of "{timestamp}.{raw_body}"
 *   X-Bachs-Signature-V2: "t={ts},v1={sig}" — accept if ANY v1 matches
 * Rejects deliveries older than 300s (replay protection).
 */
export async function verifyBachsWebhookSignature(
  rawBody: string,
  headers: Headers,
  secrets: string[],
  toleranceSeconds = 300,
): Promise<boolean> {
  const validSecrets = secrets.map((s) => s.trim()).filter(Boolean)
  if (!validSecrets.length) return false

  let timestamp = clean(headers.get('x-bachs-timestamp'))
  const signatures: string[] = []
  const v2 = headers.get('x-bachs-signature-v2')
  if (v2) {
    for (const part of v2.split(',')) {
      const [key, value] = part.split('=', 2)
      if (key === 't' && value) timestamp = value.trim()
      if (key === 'v1' && value) signatures.push(value.trim())
    }
  }
  const v1 = headers.get('x-bachs-signature')
  if (v1?.trim()) signatures.push(v1.trim())
  if (!timestamp || !/^\d+$/.test(timestamp) || !signatures.length) return false

  const sentAt = Number(timestamp)
  if (Math.abs(Math.floor(Date.now() / 1000) - sentAt) > toleranceSeconds) return false

  const payload = `${timestamp}.${rawBody}`
  for (const secret of validSecrets) {
    const expected = await hmacSha256Hex(secret, payload)
    for (const signature of signatures) {
      if (!/^[a-f0-9]{64}$/i.test(signature)) continue
      if (hexEqual(expected, signature.toLowerCase())) return true
    }
  }
  return false
}
