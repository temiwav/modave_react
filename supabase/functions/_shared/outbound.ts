// Shared outbound Make.com webhook delivery helpers.
// Payloads are built transactionally in PostgreSQL; this module performs the
// post-commit HTTP delivery, retry classification, signing and audit writes.
import { type SupabaseClient } from 'jsr:@supabase/supabase-js@2'

export const OUTBOUND_EVENT_TYPES = [
  'order_confirmation',
  'payment_successful',
  'payment_failed',
  'order_processing',
  'order_shipped',
  'order_delivered',
  'order_cancelled',
  'cod_commitment_paid',
] as const

export type OutboundEventType = (typeof OUTBOUND_EVENT_TYPES)[number]

export interface OutboundEventRow {
  id: string
  event_type: OutboundEventType
  dedupe_key: string
  order_id: string
  order_number: string
  payment_transaction_id: string | null
  payment_reference: string | null
  payload: Record<string, unknown>
  status: 'pending' | 'processing' | 'delivered' | 'failed' | 'dead_letter'
  attempt_count: number
  last_attempt_at: string | null
  next_attempt_at: string | null
  delivered_at: string | null
  http_status: number | null
  response_summary: string | null
  last_error: string | null
  created_at: string
  updated_at: string
}

export interface DispatchSummary {
  claimed: number
  delivered: number
  failed: number
  deadLetter: number
}

const MAKE_HOST = /^hook(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)?\.make\.com$/i

/** Make custom-webhook URLs are HTTPS on hook.make.com or hook.<region>.make.com. */
export function validateMakeWebhookUrl(raw: unknown): { ok: true; url: string } | { ok: false; reason: string } {
  const value = typeof raw === 'string' ? raw.trim() : ''
  if (!value) return { ok: false, reason: 'Enter a Make.com webhook URL.' }
  if (value.length > 2048) return { ok: false, reason: 'Webhook URL is too long.' }
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return { ok: false, reason: 'Webhook URL is invalid.' }
  }
  if (url.protocol !== 'https:') return { ok: false, reason: 'Webhook URL must use HTTPS.' }
  if (url.username || url.password || url.port) {
    return { ok: false, reason: 'Webhook URL must not contain credentials or a port.' }
  }
  if (!MAKE_HOST.test(url.hostname)) {
    return { ok: false, reason: 'Use a Make.com webhook URL such as https://hook.us1.make.com/…' }
  }
  if (url.pathname.length <= 1) {
    return { ok: false, reason: 'The Make.com webhook path is incomplete.' }
  }
  return { ok: true, url: url.toString() }
}

/** Safe to render in admin screens/logs — host and last path characters only. */
export function maskWebhookUrl(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url)
    const marker = parsed.pathname.split('/').filter(Boolean).pop() ?? ''
    const tail = marker.length > 4 ? marker.slice(-4) : marker
    return `${parsed.origin}/…${tail}`
  } catch {
    return 'Configured'
  }
}

function sanitize(value: unknown, max = 500): string | null {
  if (value == null) return null
  const text = typeof value === 'string' ? value : String(value)
  const safe = text
    .replace(/https?:\/\/\S+/gi, '[redacted-url]')
    .replace(/[A-Za-z0-9_-]{40,}/g, '[redacted-token]')
    .slice(0, max)
  return safe || null
}

async function signature(secret: string, body: string): Promise<string> {
  const encoded = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    encoded.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const digest = await crypto.subtle.sign('HMAC', key, encoded.encode(body))
  return `sha256=${[...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')}`
}

interface HttpResult {
  ok: boolean
  retryable: boolean
  httpStatus: number | null
  responseSummary: string | null
  error: string | null
  durationMs: number
}

export async function postOutboundPayload(
  url: string,
  payload: unknown,
  eventId: string,
  eventType: string,
  attempt: number,
  timeoutMs = 8000,
): Promise<HttpResult> {
  const body = JSON.stringify(payload)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort('Request timed out.'), timeoutMs)
  const started = performance.now()
  try {
    const signingSecret = Deno.env.get('OUTBOUND_WEBHOOK_SIGNING_SECRET')?.trim()
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      'user-agent': 'modave-outbound-webhooks/1.0',
      'x-modave-event-id': eventId,
      'x-modave-event-type': eventType,
      'x-modave-delivery-attempt': String(attempt),
    }
    if (signingSecret) headers['x-modave-signature'] = await signature(signingSecret, body)

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body,
      signal: controller.signal,
      redirect: 'error',
    })
    const responseSummary = sanitize(await res.text().catch(() => ''), 500)
    const retryable = res.status === 408 || res.status === 429 || res.status >= 500
    return {
      ok: res.ok,
      retryable,
      httpStatus: res.status,
      responseSummary,
      error: res.ok ? null : `HTTP ${res.status}`,
      durationMs: Math.round(performance.now() - started),
    }
  } catch (error) {
    return {
      ok: false,
      retryable: true,
      httpStatus: null,
      responseSummary: null,
      error: sanitize(error instanceof Error ? error.message : String(error), 300),
      durationMs: Math.round(performance.now() - started),
    }
  } finally {
    clearTimeout(timer)
  }
}

function nextRetryAt(attempt: number): string {
  const seconds = Math.min(3600, 30 * 2 ** Math.max(0, attempt - 1))
  return new Date(Date.now() + seconds * 1000).toISOString()
}

async function recordAttempt(
  sb: SupabaseClient,
  event: OutboundEventRow,
  result: HttpResult,
  outcome: 'success' | 'retryable_failure' | 'permanent_failure',
): Promise<void> {
  const { error } = await sb.from('outbound_webhook_delivery_attempts').insert({
    event_id: event.id,
    attempt_number: event.attempt_count,
    outcome,
    http_status: result.httpStatus,
    response_summary: result.responseSummary,
    error: result.error,
    duration_ms: result.durationMs,
  })
  if (error) console.warn('[outbound-webhooks] attempt audit failed:', sanitize(error.message, 200))
}

/** Claim and POST pending events. Any destination outage never mutates the source order. */
export async function dispatchOutboundWebhooks(
  sb: SupabaseClient,
  options: { limit?: number; claimOwner?: string; maxAttempts?: number } = {},
): Promise<DispatchSummary> {
  const limit = options.limit ?? 10
  const maxAttempts = options.maxAttempts ?? 6
  const summary: DispatchSummary = { claimed: 0, delivered: 0, failed: 0, deadLetter: 0 }
  const { data: events, error } = await sb.rpc('claim_outbound_webhook_events', {
    p_limit: limit,
    p_claim_owner: options.claimOwner ?? 'dispatch-outbound-webhooks',
  })
  if (error) throw new Error(error.message)
  const claimed = ((events ?? []) as OutboundEventRow[])
  summary.claimed = claimed.length

  for (const event of claimed) {
    const { data: destination } = await sb
      .from('outbound_webhook_destinations')
      .select('url, enabled')
      .eq('event_type', event.event_type)
      .maybeSingle()

    const validation = validateMakeWebhookUrl(destination?.url)
    if (!destination?.enabled || !destination.url || !validation.ok) {
      const result: HttpResult = {
        ok: false,
        retryable: false,
        httpStatus: null,
        responseSummary: null,
        error: !destination?.enabled || !destination.url
          ? 'Webhook URL is not configured or is disabled.'
          : validation.reason,
        durationMs: 0,
      }
      await recordAttempt(sb, event, result, 'permanent_failure')
      const { error: updateError } = await sb.from('outbound_webhook_events').update({
        status: 'failed',
        http_status: null,
        response_summary: null,
        last_error: result.error,
        next_attempt_at: null,
        claimed_by: null,
        claimed_at: null,
        updated_at: new Date().toISOString(),
      }).eq('id', event.id)
      if (updateError) throw new Error(updateError.message)
      summary.failed += 1
      continue
    }

    const result = await postOutboundPayload(
      validation.url,
      event.payload,
      event.id,
      event.event_type,
      event.attempt_count,
    )
    const exhausted = !result.ok && (!result.retryable || event.attempt_count >= maxAttempts)
    const outcome = result.ok ? 'success' : exhausted ? 'permanent_failure' : 'retryable_failure'
    await recordAttempt(sb, event, result, outcome)

    const update = result.ok
      ? {
          status: 'delivered',
          delivered_at: new Date().toISOString(),
          http_status: result.httpStatus,
          response_summary: result.responseSummary,
          last_error: null,
          next_attempt_at: null,
          claimed_by: null,
          claimed_at: null,
          updated_at: new Date().toISOString(),
        }
      : {
          status: exhausted ? 'dead_letter' : 'failed',
          http_status: result.httpStatus,
          response_summary: result.responseSummary,
          last_error: result.error,
          next_attempt_at: exhausted ? null : nextRetryAt(event.attempt_count),
          claimed_by: null,
          claimed_at: null,
          updated_at: new Date().toISOString(),
        }
    const { error: updateError } = await sb.from('outbound_webhook_events').update(update).eq('id', event.id)
    if (updateError) throw new Error(updateError.message)
    if (result.ok) summary.delivered += 1
    else if (exhausted) summary.deadLetter += 1
    else summary.failed += 1
  }

  return summary
}

/** Best-effort immediate dispatch after an Edge Function's DB commit returns. */
export function scheduleOutboundDispatch(sb: SupabaseClient, claimOwner: string): void {
  const run = dispatchOutboundWebhooks(sb, { limit: 10, claimOwner })
    .catch((error) => {
      console.warn('[outbound-webhooks] immediate dispatch failed:', sanitize(error, 200))
    })
  const runtime = (globalThis as { EdgeRuntime?: { waitUntil?: (promise: Promise<unknown>) => void } }).EdgeRuntime
  if (runtime?.waitUntil) runtime.waitUntil(run)
  else void run
}

export { sanitize as sanitizeOutboundText }
