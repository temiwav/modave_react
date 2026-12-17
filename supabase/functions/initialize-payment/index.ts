// initialize-payment — create a payment attempt for an existing order.
// All amounts, kinds and references are derived server-side from the stored
// order; the client only chooses the provider. Returns what the browser
// needs to launch the provider's hosted flow (ALATPay popup params or a
// Bachs redirect URL) — never secrets.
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
  alatpayFullyConfigured,
  alatpayServerConfigured,
  createAlatpayVirtualAccount,
} from '../_shared/alatpay.ts'
import { bachsConfig, bachsConfigured, createBachsCheckoutSession } from '../_shared/bachs.ts'
import {
  appBaseUrl,
  canActOnOrder,
  loadOrder,
  paymentReference,
  paymentSettings,
  providerEnabled,
  type PaymentProviderId,
} from '../_shared/payments.ts'
import { scheduleOutboundDispatch } from '../_shared/outbound.ts'

interface Body {
  orderId?: unknown
  orderNumber?: unknown
  provider?: unknown
  email?: unknown
  /** ALATPay channel: hosted popup (default) or a generated virtual account. */
  alatpayMode?: unknown
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req)
  if (pre) return pre
  if (req.method !== 'POST') return json(req, { ok: false, reason: 'Method not allowed.' }, 405)
  if (!rateLimit(req, 'initialize-payment', 10, 60_000)) {
    return json(req, { ok: false, reason: 'Too many requests. Try again shortly.' }, 429)
  }

  let body: Body
  try {
    body = (await req.json()) as Body
  } catch {
    return json(req, { ok: false, reason: 'Invalid request body.' }, 400)
  }

  const provider = String(body.provider ?? '') as PaymentProviderId
  if (provider !== 'alatpay' && provider !== 'bachs') {
    return json(req, { ok: false, reason: 'This payment method is not available.' }, 400)
  }
  const orderId = typeof body.orderId === 'string' ? body.orderId : undefined
  const orderNumber = typeof body.orderNumber === 'string' ? body.orderNumber.trim() : undefined
  const email = typeof body.email === 'string' ? body.email.trim() : null
  if (!orderId && !orderNumber) {
    return json(req, { ok: false, reason: 'An order reference is required.' }, 400)
  }

  try {
    const sb = serviceClient()
    const order = await loadOrder(sb, { orderId, orderNumber })
    if (!order) return json(req, { ok: false, reason: 'Order not found.' }, 404)

    const user = await callerUser(req)
    if (!canActOnOrder(order, user, email) && !(await isStaffUser(user))) {
      return json(req, { ok: false, reason: 'Access denied.' }, 403)
    }

    const settings = await paymentSettings(sb)
    if (!providerEnabled(settings, provider)) {
      return json(req, { ok: false, reason: 'This payment method is currently disabled.' }, 400)
    }

    // ---- derive purpose + amount server-side -------------------------------
    const isCod = order.payment_method === 'cash-on-delivery'
    let kind: 'payment' | 'commitment'
    let amount: number
    if (isCod) {
      if (settings.codEnabled === false) {
        return json(req, { ok: false, reason: 'Payment on delivery is disabled.' }, 400)
      }
      if (order.commitment_fee_status === 'paid' || order.commitment_fee_status === 'waived') {
        return json(req, { ok: false, reason: 'The commitment fee is already settled.' }, 400)
      }
      amount = Number(order.cod_commitment_fee ?? 0)
      kind = 'commitment'
      if (!(amount > 0)) {
        return json(req, { ok: false, reason: 'This order has no commitment fee to pay.' }, 400)
      }
    } else {
      if (order.payment_status === 'paid' || order.payment_status === 'part-paid') {
        return json(req, { ok: false, reason: 'This order is already paid.' }, 400)
      }
      kind = 'payment'
      amount = Number(order.total ?? 0)
      if (!(amount > 0)) {
        return json(req, { ok: false, reason: 'Order total is invalid.' }, 400)
      }
    }

    const alatpay = await alatpayConfig(sb)
    const bachs = await bachsConfig(sb)
    if (provider === 'alatpay' && !alatpayServerConfigured(alatpay)) {
      return json(req, { ok: false, reason: 'ALATPay is not configured.' }, 503)
    }
    if (provider === 'bachs' && !bachsConfigured(bachs)) {
      return json(req, { ok: false, reason: 'Bachs is not configured.' }, 503)
    }

    const reference = paymentReference(order.order_number)

    // Persist the attempt BEFORE calling the provider — a crash mid-init
    // still leaves an auditable record instead of a phantom charge.
    const { data: payment, error: insErr } = await sb
      .from('payment_transactions')
      .insert({
        order_id: order.id,
        provider,
        kind,
        reference,
        amount,
        status: 'initialized',
        metadata: { orderNumber: order.order_number },
      })
      .select('id, reference')
      .single()
    if (insErr || !payment) throw new Error(insErr?.message ?? 'Could not create the payment.')

    const markFailed = async (reason: string) => {
      await sb
        .from('payment_transactions')
        .update({ status: 'failed', gateway_response: { init_error: reason } })
        .eq('id', payment.id)
      scheduleOutboundDispatch(sb, 'initialize-payment')
    }

    const customerName = order.customer_name.trim().split(/\s+/)
    const firstName = customerName[0] ?? 'Customer'
    const lastName = customerName.slice(1).join(' ') || firstName

    // ---- ALATPay: hosted popup params or a server-generated virtual account
    if (provider === 'alatpay') {
      const mode = body.alatpayMode === 'bank-transfer' ? 'bank-transfer' : 'popup'
      if (mode === 'bank-transfer') {
        try {
          const va = await createAlatpayVirtualAccount(alatpay, {
            amount,
            orderId: reference,
            description: `Modave order ${order.order_number}${kind === 'commitment' ? ' (commitment fee)' : ''}`,
            customer: {
              email: order.customer_email,
              phone: order.customer_phone ?? undefined,
              firstName,
              lastName,
              metadata: JSON.stringify({ orderNumber: order.order_number, reference }),
            },
          })
          await sb
            .from('payment_transactions')
            .update({
              provider_transaction_id: va.transactionId,
              status: 'processing',
              metadata: {
                orderNumber: order.order_number,
                virtualAccount: va.virtualBankAccountNumber,
                bankCode: va.virtualBankCode,
                expiresAt: va.expiredAt,
              },
            })
            .eq('id', payment.id)
          return json(req, {
            ok: true,
            provider,
            mode: 'bank-transfer',
            reference,
            paymentId: payment.id,
            amount,
            currency: 'NGN',
            virtualAccount: {
              accountNumber: va.virtualBankAccountNumber,
              bankCode: va.virtualBankCode,
              bankName: 'ALAT by Wema',
              expiresAt: va.expiredAt,
            },
          })
        } catch (error) {
          const reason = errReason(error, 'Could not create a virtual account.')
          await markFailed(reason)
          return json(req, { ok: false, reason }, 502)
        }
      }
      if (!alatpayFullyConfigured(alatpay)) {
        await markFailed('ALATPay public key is not configured.')
        return json(req, { ok: false, reason: 'ALATPay is not configured.' }, 503)
      }
      // Popup params are publishable by design (like a Paystack pk_*).
      return json(req, {
        ok: true,
        provider,
        mode: 'popup',
        reference,
        paymentId: payment.id,
        amount,
        currency: 'NGN',
        apiKey: alatpay.publicKey,
        businessId: alatpay.businessId,
        customer: {
          email: order.customer_email,
          phone: order.customer_phone ?? undefined,
          firstName,
          lastName,
        },
      })
    }

    // ---- Bachs: hosted checkout session → redirect
    try {
      const base = appBaseUrl()
      const confirm = `${base}/order-confirmation/${encodeURIComponent(order.order_number)}`
      const session = await createBachsCheckoutSession(bachs, {
        email: order.customer_email,
        customerName: order.customer_name,
        phone: order.customer_phone ?? undefined,
        amountNaira: amount,
        currency: 'NGN',
        reference,
        successUrl: `${confirm}?reference=${encodeURIComponent(reference)}`,
        cancelUrl: `${confirm}?reference=${encodeURIComponent(reference)}&cancelled=1`,
        metadata: { orderNumber: order.order_number, source: 'modave', kind },
        idempotencyKey: payment.id,
      })
      await sb
        .from('payment_transactions')
        .update({
          checkout_id: session.checkoutId,
          status: 'processing',
          metadata: {
            orderNumber: order.order_number,
            checkoutId: session.checkoutId,
            sandbox: bachs.env === 'sandbox',
          },
        })
        .eq('id', payment.id)
      return json(req, {
        ok: true,
        provider,
        mode: 'redirect',
        reference,
        paymentId: payment.id,
        amount,
        currency: 'NGN',
        authorizationUrl: session.checkoutUrl,
      })
    } catch (error) {
      const reason = errReason(error, 'Could not start the checkout session.')
      await markFailed(reason)
      return json(req, { ok: false, reason }, 502)
    }
  } catch (error) {
    return json(req, { ok: false, reason: errReason(error, 'Could not initialize payment.') }, 400)
  }
})
