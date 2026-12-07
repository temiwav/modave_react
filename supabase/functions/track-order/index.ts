// track-order — public, restricted order tracking.
// Anyone with an order number gets a minimal customer-safe projection:
// status, timeline, delivery method and city/state only. Full details
// (items, address, contact) require proof of ownership — the order's
// customer email, or a verified JWT matching orders.user_id.
import { callerUser, json, preflight, rateLimit, serviceClient } from '../_shared/supabase.ts'

const ORDER_NUMBER = /^MDV-\d{6}-[A-Z0-9]{4,8}$/

interface OrderRow {
  id: string
  order_number: string
  user_id: string | null
  customer_email: string
  order_status: string
  payment_status: string
  payment_method: string
  delivery_method: string
  delivery_estimate: string | null
  shipping_address: Record<string, unknown> | null
  tracking_number: string | null
  carrier_name: string | null
  tracking_url: string | null
  shipped_at: string | null
  delivered_at: string | null
  created_at: string
  order_items: Array<{ quantity: number }>
  order_events: Array<{ event: string; label: string; description: string | null; created_at: string }>
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req)
  if (pre) return pre
  if (req.method !== 'POST') return json(req, { ok: false, reason: 'Method not allowed.' }, 405)
  if (!rateLimit(req, 'track-order', 15, 60_000)) {
    return json(req, { ok: false, reason: 'Too many requests. Try again shortly.' }, 429)
  }

  let body: { orderNumber?: unknown; email?: unknown }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return json(req, { ok: false, reason: 'Invalid request body.' }, 400)
  }

  const orderNumber =
    typeof body.orderNumber === 'string' ? body.orderNumber.trim().toUpperCase() : ''
  if (!ORDER_NUMBER.test(orderNumber)) {
    return json(req, { ok: false, reason: 'Enter a valid order reference (e.g. MDV-261205-K7QX9).' }, 400)
  }

  const db = serviceClient()
  const { data, error } = await db
    .from('orders')
    .select(`
      id, order_number, user_id, customer_email, order_status, payment_status,
      payment_method, delivery_method, delivery_estimate, shipping_address,
      tracking_number, carrier_name, tracking_url, shipped_at, delivered_at, created_at,
      order_items ( quantity ),
      order_events ( event, label, description, created_at )
    `)
    .eq('order_number', orderNumber)
    .maybeSingle()

  if (error || !data) {
    return json(req, { ok: false, reason: 'We could not find that order.' }, 404)
  }
  const order = data as unknown as OrderRow

  // Ownership: verified JWT matching user_id, or the order's email echoed back.
  let owner = false
  const user = await callerUser(req)
  if (user && order.user_id && user.id === order.user_id) owner = true
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  if (email && email === order.customer_email) owner = true

  const addr = (order.shipping_address ?? {}) as Record<string, unknown>

  // Customer-safe projection — no name, phone, line1, notes or internals.
  const publicView = {
    orderNumber: order.order_number,
    placedAt: order.created_at,
    orderStatus: order.order_status,
    paymentStatus: order.payment_status,
    paymentMethod: order.payment_method,
    itemCount: (order.order_items ?? []).reduce((s, i) => s + (i.quantity ?? 0), 0),
    timeline: (order.order_events ?? [])
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((e) => ({ event: e.event, label: e.label, description: e.description, at: e.created_at })),
    delivery: {
      method: order.delivery_method,
      estimate: order.delivery_estimate,
      city: typeof addr.city === 'string' ? addr.city : null,
      state: typeof addr.state === 'string' ? addr.state : null,
      carrierName: order.carrier_name,
      trackingNumber: order.tracking_number,
      trackingUrl: order.tracking_url,
      shippedAt: order.shipped_at,
      deliveredAt: order.delivered_at,
    },
  }

  if (!owner) return json(req, { ok: true, order: publicView })

  // Owner gets the full customer-facing order (still not admin internals).
  const { data: full } = await db
    .from('orders')
    .select(`
      order_number, customer_name, customer_email, customer_phone, order_status,
      payment_status, payment_method, payment_reference, delivery_method,
      delivery_estimate, shipping_address, pickup_details, subtotal, discount,
      delivery_fee, tax, total, coupon_code, cod_commitment_fee, cod_balance,
      commitment_fee_status, notes, created_at,
      order_items ( name, slug, image_url, variation, unit_price, quantity, line_total ),
      order_events ( event, label, description, created_at )
    `)
    .eq('id', order.id)
    .single()

  return json(req, { ok: true, order: publicView, details: full })
})
