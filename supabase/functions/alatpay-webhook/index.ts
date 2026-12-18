// alatpay-webhook — merchant callback receiver for ALATPay.
//
// ALATPay documents NO cryptographic signature for merchant callbacks, so
// this handler treats the payload purely as a hint: every delivery is
// re-verified server-to-server via the Transaction Monitoring API and the
// result is matched against businessId, our payment reference, amount and
// currency before any state changes. Publicly reachable by design
// (verify_jwt = false); rate-limited.
import { json, preflight, rateLimit, serviceClient } from '../_shared/supabase.ts'
import {
  alatpayConfig,
  alatpayServerConfigured,
  getAlatpayTransaction,
  mapAlatpayStatus,
} from '../_shared/alatpay.ts'
import {
  finalizeFailure,
  finalizeSuccess,
  loadPaymentByProviderTxn,
  loadPaymentByReference,
  type PaymentRow,
} from '../_shared/payments.ts'
import { scheduleOutboundDispatch } from '../_shared/outbound.ts'
import { schedulePaymentConfirmationEmail } from '../_shared/transactional-email.ts'

Deno.serve(async (req: Request) => {
  const pre = preflight(req)
  if (pre) return pre
  if (req.method !== 'POST') return json(req, { ok: false, reason: 'Method not allowed.' }, 405)
  if (!rateLimit(req, 'alatpay-webhook', 60, 60_000)) {
    return json(req, { ok: false, reason: 'Too many requests.' }, 429)
  }

  const cfg = await alatpayConfig(serviceClient())
  if (!alatpayServerConfigured(cfg)) {
    return json(req, { ok: false, reason: 'ALATPay is not configured.' }, 503)
  }

  let payload: Record<string, unknown>
  try {
    payload = (await req.json()) as Record<string, unknown>
  } catch {
    return json(req, { ok: false, reason: 'Invalid request body.' }, 400)
  }

  // Tolerate the payload being wrapped in `data` or delivered flat.
  const d = (payload.data && typeof payload.data === 'object'
    ? payload.data
    : payload) as Record<string, unknown>
  const transactionId =
    (typeof d.transactionId === 'string' && d.transactionId) ||
    (typeof d.id === 'string' && d.id) ||
    (typeof payload.transactionId === 'string' ? payload.transactionId : '')
  if (!transactionId) {
    return json(req, { ok: false, reason: 'Missing transaction id.' }, 400)
  }

  try {
    const sb = serviceClient()

    // Independent verification — the callback body is never trusted.
    const txn = await getAlatpayTransaction(cfg, transactionId)
    if (cfg.businessId && txn.businessId && txn.businessId !== cfg.businessId) {
      return json(req, { ok: false, reason: 'Business mismatch.' }, 400)
    }

    const hintedOrderId =
      (typeof txn.orderId === 'string' && txn.orderId) ||
      (typeof d.orderId === 'string' ? d.orderId : '')
    let payment: PaymentRow | null = await loadPaymentByProviderTxn(sb, 'alatpay', transactionId)
    payment ??= hintedOrderId ? await loadPaymentByReference(sb, hintedOrderId) : null
    if (!payment) {
      // Not one of our attempts — acknowledge so ALATPay stops retrying.
      return json(req, { ok: true, ignored: 'unknown transaction' })
    }
    if (!payment.provider_transaction_id) {
      await sb
        .from('payment_transactions')
        .update({ provider_transaction_id: transactionId })
        .eq('id', payment.id)
        .is('provider_transaction_id', null)
    }

    const mapped = mapAlatpayStatus(txn)
    const amount = Math.round(Number(txn.amount ?? 0))
    const eventId = `${transactionId}:${mapped}`

    if (mapped === 'success') {
      if (amount !== payment.amount) {
        return json(req, { ok: false, reason: 'Amount mismatch.' }, 400)
      }
      const res = await finalizeSuccess(sb, {
        paymentId: payment.id,
        provider: 'alatpay',
        eventId,
        amount,
        currency: String(txn.currency ?? 'NGN'),
        paidAt: txn.paidAt ?? txn.completedAt ?? txn.createdAt ?? null,
        gatewayResponse: { webhook: d, verified: txn },
      })
      if (!res.ok) return json(req, { ok: false, reason: res.reason }, 400)
      scheduleOutboundDispatch(sb, 'alatpay-webhook')
      schedulePaymentConfirmationEmail(sb, payment.id, 'alatpay-webhook')
      return json(req, { ok: true, status: 'success', alreadyProcessed: res.alreadyProcessed ?? false })
    }

    if (mapped === 'failed') {
      const res = await finalizeFailure(sb, {
        paymentId: payment.id,
        provider: 'alatpay',
        eventId,
        status: 'failed',
        reason: txn.statusReason ?? 'The payment was not completed.',
      })
      if (!res.ok) return json(req, { ok: false, reason: res.reason }, 400)
      scheduleOutboundDispatch(sb, 'alatpay-webhook')
      return json(req, { ok: true, status: 'failed', alreadyProcessed: res.alreadyProcessed ?? false })
    }

    await sb
      .from('payment_transactions')
      .update({ status: 'processing' })
      .eq('id', payment.id)
      .in('status', ['initialized', 'pending'])
    return json(req, { ok: true, status: 'processing' })
  } catch (error) {
    // Verification path failure — a 5xx lets ALATPay retry the delivery.
    return json(req, { ok: false, reason: 'Webhook verification failed.' }, 502)
  }
})
