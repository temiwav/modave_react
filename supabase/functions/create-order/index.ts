// create-order — secure server-side order creation.
// Validates input, derives identity from the JWT (never from the body),
// and delegates all pricing/stock/coupon math to the transactional
// public.create_order PL/pgSQL function — client-supplied prices or totals
// are never trusted.
import { callerUser, errReason, json, preflight, rateLimit, serviceClient } from '../_shared/supabase.ts'
import { scheduleOutboundDispatch } from '../_shared/outbound.ts'

interface LineInput {
  productId?: unknown
  quantity?: unknown
  variation?: unknown
  name?: unknown
}

interface Body {
  lines?: LineInput[]
  customer?: { name?: unknown; email?: unknown; phone?: unknown }
  paymentMethod?: unknown
  deliveryMethod?: unknown
  shippingAddress?: unknown
  couponCode?: unknown
  notes?: unknown
  idempotencyKey?: unknown
  clientTotal?: unknown
}

function validate(body: Body): string | null {
  if (!Array.isArray(body.lines) || body.lines.length === 0 || body.lines.length > 50) {
    return 'Your cart is empty.'
  }
  for (const line of body.lines) {
    if (typeof line.productId !== 'string' || !/^[0-9a-f-]{36}$/i.test(line.productId)) {
      return 'Your cart contains an invalid product.'
    }
    const qty = Number(line.quantity)
    if (!Number.isSafeInteger(qty) || qty < 1 || qty > 10000) {
      return 'An item has an invalid quantity.'
    }
  }
  const c = body.customer ?? {}
  if (typeof c.name !== 'string' || !c.name.trim()) return 'Customer name is required.'
  if (typeof c.email !== 'string' || !c.email.includes('@')) return 'A valid customer email is required.'
  if (typeof body.paymentMethod !== 'string') return 'Select a payment method.'
  if (typeof body.deliveryMethod !== 'string') return 'Choose a delivery method.'
  if (body.deliveryMethod !== 'pickup') {
    const a = body.shippingAddress as Record<string, unknown> | undefined
    if (
      typeof a?.fullName !== 'string' || !a.fullName.trim() ||
      typeof a?.line1 !== 'string' || !a.line1.trim() ||
      typeof a?.city !== 'string' || !a.city.trim()
    ) return 'Complete your shipping address.'
  }
  return null
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req)
  if (pre) return pre
  if (req.method !== 'POST') return json(req, { ok: false, reason: 'Method not allowed.' }, 405)
  if (!rateLimit(req, 'create-order', 10, 60_000)) {
    return json(req, { ok: false, reason: 'Too many requests. Try again shortly.' }, 429)
  }

  let body: Body
  try {
    body = (await req.json()) as Body
  } catch {
    return json(req, { ok: false, reason: 'Invalid request body.' }, 400)
  }

  const invalid = validate(body)
  if (invalid) return json(req, { ok: false, reason: invalid }, 400)

  try {
    // Identity is derived from the verified JWT — a guest has no user id and
    // client-supplied user ids are discarded entirely.
    const user = await callerUser(req)

    const sb = serviceClient()
    const { data, error } = await sb.rpc('create_order', {
      p_user_id: user?.id ?? null,
      p_customer: {
        name: String(body.customer!.name).trim(),
        email: String(body.customer!.email).trim(),
        phone: typeof body.customer!.phone === 'string' ? body.customer!.phone.trim() : null,
      },
      p_lines: body.lines!.map((l) => ({
        productId: l.productId,
        quantity: Number(l.quantity),
        variation: typeof l.variation === 'string' ? l.variation : null,
      })),
      p_payment_method: String(body.paymentMethod),
      p_delivery_method: String(body.deliveryMethod),
      p_shipping_address:
        body.deliveryMethod === 'pickup' ? null : (body.shippingAddress ?? null),
      p_coupon_code: typeof body.couponCode === 'string' ? body.couponCode : null,
      p_notes: typeof body.notes === 'string' && body.notes.trim() ? body.notes.trim() : null,
      p_idempotency_key:
        typeof body.idempotencyKey === 'string' && body.idempotencyKey.length <= 80
          ? body.idempotencyKey
          : null,
      p_client_total: Number.isInteger(body.clientTotal) ? body.clientTotal : null,
    })

    if (error) throw new Error(error.message)
    scheduleOutboundDispatch(sb, 'create-order')
    return json(req, { ok: true, ...data })
  } catch (error) {
    return json(req, { ok: false, reason: errReason(error, 'Could not place your order.') }, 400)
  }
})
