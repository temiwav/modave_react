// manage-transactional-emails — admin-only recovery for payment confirmations.
import {
  callerRole,
  callerUser,
  errReason,
  json,
  preflight,
  rateLimit,
  serviceClient,
} from '../_shared/supabase.ts'
import {
  sendManualEmailResend,
  sendPaymentConfirmationEmail,
} from '../_shared/transactional-email.ts'

interface PaymentCandidate {
  id: string
  kind: string
  amount: number
  created_at: string
  orders: {
    id: string
    order_number: string
    customer_name: string
    customer_email: string
    total: number
    cod_balance: number | null
    payment_status: string
    created_at: string
  } | null
  transactional_email_deliveries?: { status: string }[] | null
}

const UUID = /^[0-9a-f-]{36}$/i

function candidateView(group: {
  paymentId: string
  amountReceived: number
  emailStatuses: string[]
  row: PaymentCandidate
}) {
  const order = group.row.orders
  const amountRemaining = Math.max(0, Number(order?.total ?? 0) - group.amountReceived)
  return {
    paymentId: group.paymentId,
    orderId: order?.id ?? null,
    orderNumber: order?.order_number ?? '',
    customerName: order?.customer_name ?? '',
    customerEmail: order?.customer_email ?? '',
    orderDate: order?.created_at ?? '',
    orderTotal: order?.total ?? 0,
    paymentKind: group.row.kind,
    paymentStatus: order?.payment_status ?? '',
    amountReceived: group.amountReceived,
    amountRemaining,
    emailStatus: group.emailStatuses[0] ?? 'missing',
    paidAt: group.row.created_at,
  }
}

async function missingPayments(sb: ReturnType<typeof serviceClient>) {
  const { data, error } = await sb
    .from('payment_transactions')
    .select(`id,kind,amount,created_at,
      orders(id,order_number,customer_name,customer_email,total,cod_balance,payment_status,created_at),
      transactional_email_deliveries(status)`)
    .eq('status', 'success')
    .in('kind', ['payment', 'commitment'])
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) throw new Error(error.message)
  const groups = new Map<string, {
    paymentId: string
    amountReceived: number
    emailStatuses: string[]
    row: PaymentCandidate
  }>()
  for (const row of (data ?? []) as PaymentCandidate[]) {
    const orderId = row.orders?.id
    if (!orderId) continue
    const group = groups.get(orderId) ?? {
      paymentId: row.id,
      amountReceived: 0,
      emailStatuses: [],
      row,
    }
    group.paymentId = row.id
    group.amountReceived += Number(row.amount ?? 0)
    group.emailStatuses.push(...(row.transactional_email_deliveries ?? []).map((d) => d.status))
    groups.set(orderId, group)
  }
  return [...groups.values()]
    .filter((group) => !group.emailStatuses.some((status) => status === 'sent' || status === 'delivered'))
    .map(candidateView)
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req)
  if (pre) return pre
  if (req.method !== 'POST') return json(req, { ok: false, reason: 'Method not allowed.' }, 405)
  if (!rateLimit(req, 'manage-transactional-emails', 30, 60_000)) {
    return json(req, { ok: false, reason: 'Too many requests.' }, 429)
  }

  const user = await callerUser(req)
  if (!user) return json(req, { ok: false, reason: 'Sign in required.' }, 401)
  const role = await callerRole(user)
  if (role !== 'admin' && role !== 'super_admin') {
    return json(req, { ok: false, reason: 'Administrator access required.' }, 403)
  }

  let body: {
    action?: unknown
    paymentId?: unknown
    deliveryId?: unknown
    deliveryIds?: unknown
    limit?: unknown
  }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return json(req, { ok: false, reason: 'Invalid request body.' }, 400)
  }
  const action = String(body.action ?? '')
  const sb = serviceClient()

  try {
    if (action === 'list') {
      const [missing, deliveries] = await Promise.all([
        missingPayments(sb),
        sb.from('transactional_email_deliveries')
          .select(`id,order_id,order_number,customer_email,email_type,status,resend_message_id,
            attempt_count,last_error,sent_at,created_at,parent_delivery_id,manual_resend_by_name,
            manual_resend_at,orders(customer_name,created_at)`)
          .order('created_at', { ascending: false })
          .limit(50),
      ])
      if (deliveries.error) throw new Error(deliveries.error.message)
      return json(req, { ok: true, missing, deliveries: deliveries.data ?? [] })
    }

    if (action === 'send_payment') {
      const paymentId = String(body.paymentId ?? '')
      if (!UUID.test(paymentId)) return json(req, { ok: false, reason: 'Invalid payment id.' }, 400)
      const result = await sendPaymentConfirmationEmail(sb, paymentId, `admin:${user.id}`)
      return json(req, { ok: result.action !== 'failed', result })
    }

    if (action === 'retry_delivery') {
      const deliveryId = String(body.deliveryId ?? '')
      if (!UUID.test(deliveryId)) return json(req, { ok: false, reason: 'Invalid delivery id.' }, 400)
      const { data: delivery, error } = await sb
        .from('transactional_email_deliveries')
        .select('payment_transaction_id')
        .eq('id', deliveryId)
        .maybeSingle()
      if (error) throw new Error(error.message)
      if (!delivery?.payment_transaction_id) {
        return json(req, { ok: false, reason: 'Delivery is not linked to a payment.' }, 400)
      }
      const result = await sendPaymentConfirmationEmail(sb, delivery.payment_transaction_id, `admin-retry:${user.id}`)
      return json(req, { ok: result.action !== 'failed', result })
    }

    if (action === 'resend_delivery') {
      const deliveryId = String(body.deliveryId ?? '')
      if (!UUID.test(deliveryId)) return json(req, { ok: false, reason: 'Invalid delivery id.' }, 400)
      const { data: claim, error } = await sb.rpc('create_manual_email_resend', {
        p_delivery_id: deliveryId,
        p_admin_id: user.id,
        p_admin_name: String(user.user_metadata?.full_name ?? user.email ?? 'admin'),
      })
      if (error) throw new Error(error.message)
      const result = claim as { action?: string; deliveryId?: string; reason?: string }
      if (result.action !== 'send' || !result.deliveryId) {
        return json(req, { ok: false, result: { action: 'skipped', deliveryId, reason: result.reason } }, 400)
      }
      const send = await sendManualEmailResend(sb, result.deliveryId, `manual-resend:${user.id}`)
      return json(req, { ok: send.action !== 'failed', result: send })
    }

    if (action === 'resend_deliveries') {
      const deliveryIds = Array.isArray(body.deliveryIds)
        ? body.deliveryIds.map(String).filter((id) => UUID.test(id)).slice(0, 10)
        : []
      if (!deliveryIds.length) return json(req, { ok: false, reason: 'Select at least one valid email.' }, 400)
      const results = []
      for (const deliveryId of deliveryIds) {
        const { data: claim, error } = await sb.rpc('create_manual_email_resend', {
          p_delivery_id: deliveryId,
          p_admin_id: user.id,
          p_admin_name: String(user.user_metadata?.full_name ?? user.email ?? 'admin'),
        })
        const claimed = claim as { action?: string; deliveryId?: string; reason?: string } | null
        if (error || claimed?.action !== 'send' || !claimed.deliveryId) {
          results.push({
            deliveryId,
            result: { action: 'skipped', reason: error?.message ?? claimed?.reason ?? 'Could not create manual resend.' },
          })
          continue
        }
        results.push({
          deliveryId,
          result: await sendManualEmailResend(sb, claimed.deliveryId, `manual-resend:${user.id}`),
        })
      }
      return json(req, {
        ok: true,
        processed: results.length,
        sent: results.filter((r) => r.result.action === 'sent').length,
        skipped: results.filter((r) => r.result.action === 'skipped').length,
        failed: results.filter((r) => r.result.action === 'failed').length,
        results,
      })
    }

    if (action === 'send_missing') {
      const limit = Math.min(25, Math.max(1, Number.isSafeInteger(body.limit) ? Number(body.limit) : 10))
      const candidates = (await missingPayments(sb)).slice(0, limit)
      const results = []
      for (const candidate of candidates) {
        results.push({
          orderNumber: candidate.orderNumber,
          customerEmail: candidate.customerEmail,
          paymentId: candidate.paymentId,
          result: await sendPaymentConfirmationEmail(sb, candidate.paymentId, `admin-bulk:${user.id}`),
        })
      }
      return json(req, {
        ok: true,
        processed: results.length,
        sent: results.filter((r) => r.result.action === 'sent').length,
        skipped: results.filter((r) => r.result.action === 'skipped').length,
        failed: results.filter((r) => r.result.action === 'failed').length,
        results,
      })
    }

    return json(req, { ok: false, reason: 'Unknown action.' }, 400)
  } catch (error) {
    return json(req, { ok: false, reason: errReason(error, 'Could not process transactional emails.') }, 400)
  }
})
