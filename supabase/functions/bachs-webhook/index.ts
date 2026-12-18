// bachs-webhook — Bachs event receiver.
// Verifies the official HMAC signature over the RAW body, filters to the
// payment events we subscribe to, dedupes deliveries via webhook_events,
// then confirms the outcome against the checkout session (the API is the
// source of truth — never the payload). verify_jwt = false; the signature
// replaces a customer JWT.
import { json, preflight, rateLimit, serviceClient } from '../_shared/supabase.ts'
import {
  bachsAmount,
  bachsConfig,
  getBachsCheckoutSession,
  mapBachsSessionStatus,
  verifyBachsWebhookSignature,
} from '../_shared/bachs.ts'
import {
  finalizeFailure,
  finalizeSuccess,
  loadPaymentByReference,
} from '../_shared/payments.ts'
import { scheduleOutboundDispatch } from '../_shared/outbound.ts'
import { schedulePaymentConfirmationEmail } from '../_shared/transactional-email.ts'

// Account payment events we act on — subscription/other events are ignored.
const SUPPORTED_EVENTS = new Set([
  'collection.succeeded',
  'collection.failed',
  'checkout.completed',
  'checkout.expired',
  'checkout.cancelled',
])

Deno.serve(async (req: Request) => {
  const pre = preflight(req)
  if (pre) return pre
  if (req.method !== 'POST') return json(req, { ok: false, reason: 'Method not allowed.' }, 405)
  if (!rateLimit(req, 'bachs-webhook', 60, 60_000)) {
    return json(req, { ok: false, reason: 'Too many requests.' }, 429)
  }

  const cfg = await bachsConfig(serviceClient())
  const rawBody = await req.text()

  if (!(await verifyBachsWebhookSignature(rawBody, req.headers, cfg.webhookSecrets))) {
    return json(req, { ok: false, reason: 'Invalid signature.' }, 401)
  }

  let payload: { id?: string; type?: string; data?: Record<string, unknown> }
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return json(req, { ok: false, reason: 'Invalid request body.' }, 400)
  }

  const eventType = typeof payload.type === 'string' ? payload.type : ''
  if (!SUPPORTED_EVENTS.has(eventType)) {
    return json(req, { ok: true, ignored: 'event' })
  }

  const data = payload.data ?? {}
  const reference = typeof data.reference === 'string' ? data.reference : ''
  if (!reference) return json(req, { ok: true, ignored: 'no reference' })

  try {
    const sb = serviceClient()
    const payment = await loadPaymentByReference(sb, reference)
    if (!payment) return json(req, { ok: true, ignored: 'unknown reference' })
    if (payment.provider !== 'bachs') {
      return json(req, { ok: false, reason: 'Provider mismatch.' }, 400)
    }

    const eventId = payload.id ?? `${eventType}:${reference}`

    // Server-truth: fetch the checkout session rather than trusting data.
    const checkoutId =
      payment.checkout_id ?? (typeof data.checkout_id === 'string' ? data.checkout_id : '')
    let mapped: ReturnType<typeof mapBachsSessionStatus> =
      eventType === 'collection.succeeded' || eventType === 'checkout.completed'
        ? 'success'
        : eventType === 'collection.failed'
          ? 'failed'
          : eventType === 'checkout.cancelled'
            ? 'cancelled'
            : 'expired'
    let amount = payment.amount
    let currency = 'NGN'
    let paidAt: string | null = null
    let verified: Record<string, unknown> = {}

    if (checkoutId) {
      const session = await getBachsCheckoutSession(cfg, checkoutId)
      if (session.reference && session.reference !== payment.reference) {
        return json(req, { ok: false, reason: 'Reference mismatch.' }, 400)
      }
      mapped = mapBachsSessionStatus(session.status)
      amount = bachsAmount(session) || payment.amount
      currency = session.pricing?.currency ?? 'NGN'
      paidAt = session.paid_at ?? session.completed_at ?? session.created_at ?? null
      verified = session as unknown as Record<string, unknown>
    }

    if (mapped === 'success') {
      if (amount !== payment.amount) {
        return json(req, { ok: false, reason: 'Amount mismatch.' }, 400)
      }
      const res = await finalizeSuccess(sb, {
        paymentId: payment.id,
        provider: 'bachs',
        eventId,
        amount,
        currency,
        paidAt,
        gatewayResponse: { webhook: data, verified },
      })
      if (!res.ok) return json(req, { ok: false, reason: res.reason }, 400)
      scheduleOutboundDispatch(sb, 'bachs-webhook')
      schedulePaymentConfirmationEmail(sb, payment.id, 'bachs-webhook')
      return json(req, { ok: true, status: 'success', alreadyProcessed: res.alreadyProcessed ?? false })
    }

    const res = await finalizeFailure(sb, {
      paymentId: payment.id,
      provider: 'bachs',
      eventId,
      status: mapped === 'processing' ? 'failed' : mapped,
      reason: `Bachs event ${eventType}.`,
    })
    if (!res.ok) return json(req, { ok: false, reason: res.reason }, 400)
    scheduleOutboundDispatch(sb, 'bachs-webhook')
    return json(req, { ok: true, status: mapped, alreadyProcessed: res.alreadyProcessed ?? false })
  } catch {
    return json(req, { ok: false, reason: 'Webhook processing failed.' }, 502)
  }
})
