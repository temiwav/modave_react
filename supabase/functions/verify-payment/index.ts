// verify-payment — customer-facing payment reconciliation.
// The confirmation page calls this after the provider flow returns (and on
// refresh). It re-verifies the transaction with the provider's server API —
// a browser redirect or popup response alone NEVER marks an order paid.
import {
  callerUser,
  errReason,
  isStaffUser,
  json,
  preflight,
  rateLimit,
  serviceClient,
} from '../_shared/supabase.ts'
import {
  alatpayConfig,
  alatpayServerConfigured,
  getAlatpayTransaction,
  mapAlatpayStatus,
} from '../_shared/alatpay.ts'
import {
  bachsAmount,
  bachsConfig,
  bachsConfigured,
  getBachsCheckoutSession,
  mapBachsSessionStatus,
} from '../_shared/bachs.ts'
import {
  canActOnOrder,
  finalizeFailure,
  finalizeSuccess,
  loadOrder,
  loadPaymentByReference,
} from '../_shared/payments.ts'
import { scheduleOutboundDispatch } from '../_shared/outbound.ts'
import { schedulePaymentConfirmationEmail } from '../_shared/transactional-email.ts'

interface Body {
  reference?: unknown
  orderNumber?: unknown
  email?: unknown
  /** ALATPay transaction id reported by the popup onTransaction callback. */
  transactionId?: unknown
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req)
  if (pre) return pre
  if (req.method !== 'POST') return json(req, { ok: false, reason: 'Method not allowed.' }, 405)
  if (!rateLimit(req, 'verify-payment', 30, 60_000)) {
    return json(req, { ok: false, reason: 'Too many requests. Try again shortly.' }, 429)
  }

  let body: Body
  try {
    body = (await req.json()) as Body
  } catch {
    return json(req, { ok: false, reason: 'Invalid request body.' }, 400)
  }

  const reference = typeof body.reference === 'string' ? body.reference.trim() : ''
  if (!reference) return json(req, { ok: false, reason: 'A payment reference is required.' }, 400)

  try {
    const sb = serviceClient()
    const payment = await loadPaymentByReference(sb, reference)
    if (!payment) return json(req, { ok: false, reason: 'Unknown payment reference.' }, 404)
    const order = await loadOrder(sb, { orderId: payment.order_id })
    if (!order) return json(req, { ok: false, reason: 'Order not found.' }, 404)

    const user = await callerUser(req)
    const email = typeof body.email === 'string' ? body.email.trim() : null
    if (!canActOnOrder(order, user, email) && !(await isStaffUser(user))) {
      return json(req, { ok: false, reason: 'Access denied.' }, 403)
    }

    // `done` reports the state AFTER the finalize call it may have made —
    // `order` was loaded before finalization, so success/failure statuses
    // map to their known post-finalize values explicitly.
    const done = (status: string) => {
      const success = status === 'success'
      const prepaid = payment.kind !== 'commitment'
      return json(req, {
        ok: true,
        status,
        orderNumber: order.order_number,
        orderStatus: success ? 'processing' : order.order_status,
        paymentStatus: success
          ? (prepaid ? 'paid' : 'part-paid')
          : prepaid && ['failed', 'cancelled', 'expired'].includes(status)
            ? status
            : order.payment_status,
        commitmentFeeStatus: success && !prepaid ? 'paid' : order.commitment_fee_status,
        reference: payment.reference,
      })
    }

    if (payment.status === 'success') return done('success')
    if (payment.status === 'failed' || payment.status === 'cancelled' || payment.status === 'expired') {
      return done(payment.status)
    }

    // ---- re-verify with the provider's server API ---------------------------
    if (payment.provider === 'alatpay') {
      const cfg = await alatpayConfig(sb)
      if (!alatpayServerConfigured(cfg)) {
        return json(req, { ok: false, reason: 'ALATPay is not configured.' }, 503)
      }
      // The client may carry the transaction id from the popup callback —
      // persist it on first sight so webhook + later verifications align.
      let txnId = payment.provider_transaction_id
      const claimed = typeof body.transactionId === 'string' ? body.transactionId.trim() : ''
      if (!txnId && claimed) {
        await sb
          .from('payment_transactions')
          .update({ provider_transaction_id: claimed })
          .eq('id', payment.id)
          .is('provider_transaction_id', null)
        txnId = claimed
      }
      if (!txnId) {
        // The popup closed before reporting a transaction — nothing to verify.
        return done('pending')
      }
      const txn = await getAlatpayTransaction(cfg, txnId)
      if (txn.businessId && cfg.businessId && txn.businessId !== cfg.businessId) {
        return json(req, { ok: false, reason: 'Provider transaction mismatch.' }, 400)
      }
      if (txn.orderId && txn.orderId !== payment.reference) {
        return json(req, { ok: false, reason: 'Provider transaction mismatch.' }, 400)
      }
      const mapped = mapAlatpayStatus(txn)
      const amount = Math.round(Number(txn.amount ?? payment.amount))
      if (mapped === 'success') {
        const res = await finalizeSuccess(sb, {
          paymentId: payment.id,
          provider: 'alatpay',
          amount,
          currency: String(txn.currency ?? 'NGN'),
          paidAt: txn.paidAt ?? txn.completedAt ?? txn.createdAt ?? null,
          gatewayResponse: { verified: txn },
        })
        if (!res.ok) return json(req, { ok: false, reason: res.reason }, 400)
        scheduleOutboundDispatch(sb, 'verify-payment')
        schedulePaymentConfirmationEmail(sb, payment.id, 'verify-payment')
        return done('success')
      }
      if (mapped === 'failed') {
        const res = await finalizeFailure(sb, {
          paymentId: payment.id,
          provider: 'alatpay',
          status: 'failed',
          reason: txn.statusReason ?? 'The payment was not completed.',
        })
        if (res.ok) scheduleOutboundDispatch(sb, 'verify-payment')
        return done('failed')
      }
      return done('processing')
    }

    if (payment.provider === 'bachs') {
      const cfg = await bachsConfig(sb)
      if (!bachsConfigured(cfg)) return json(req, { ok: false, reason: 'Bachs is not configured.' }, 503)
      if (!payment.checkout_id) return done('pending')
      const session = await getBachsCheckoutSession(cfg, payment.checkout_id)
      if (session.reference && session.reference !== payment.reference) {
        return json(req, { ok: false, reason: 'Provider transaction mismatch.' }, 400)
      }
      const mapped = mapBachsSessionStatus(session.status)
      const amount = bachsAmount(session) || payment.amount
      if (mapped === 'success') {
        const res = await finalizeSuccess(sb, {
          paymentId: payment.id,
          provider: 'bachs',
          amount,
          currency: session.pricing?.currency ?? 'NGN',
          paidAt: session.paid_at ?? session.completed_at ?? session.created_at ?? null,
          gatewayResponse: { verified: session },
        })
        if (!res.ok) return json(req, { ok: false, reason: res.reason }, 400)
        scheduleOutboundDispatch(sb, 'verify-payment')
        schedulePaymentConfirmationEmail(sb, payment.id, 'verify-payment')
        return done('success')
      }
      if (mapped === 'failed' || mapped === 'cancelled' || mapped === 'expired') {
        const res = await finalizeFailure(sb, {
          paymentId: payment.id,
          provider: 'bachs',
          status: mapped,
          reason: 'The checkout session ended without payment.',
        })
        if (res.ok) scheduleOutboundDispatch(sb, 'verify-payment')
        return done(mapped)
      }
      return done('processing')
    }

    return json(req, { ok: false, reason: 'This payment cannot be verified.' }, 400)
  } catch (error) {
    return json(req, { ok: false, reason: errReason(error, 'Could not verify the payment.') }, 400)
  }
})
