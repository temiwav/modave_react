// update-order-status — staff order transitions.
// Verified JWT + staff/admin role required; the transition map and stock
// restoration live inside the transactional public.update_order_status
// function so no client can skip steps or grant payment status.
import { callerUser, errReason, isStaffUser, json, preflight, rateLimit, serviceClient } from '../_shared/supabase.ts'
import { scheduleOutboundDispatch } from '../_shared/outbound.ts'
import { scheduleOrderStatusEmail } from '../_shared/transactional-email.ts'

const VALID = new Set(['processing', 'shipped', 'delivered', 'cancelled', 'refunded'])

Deno.serve(async (req: Request) => {
  const pre = preflight(req)
  if (pre) return pre
  if (req.method !== 'POST') return json(req, { ok: false, reason: 'Method not allowed.' }, 405)
  if (!rateLimit(req, 'order-status', 30, 60_000)) {
    return json(req, { ok: false, reason: 'Too many requests.' }, 429)
  }

  const user = await callerUser(req)
  if (!user) return json(req, { ok: false, reason: 'Sign in required.' }, 401)
  if (!(await isStaffUser(user))) {
    return json(req, { ok: false, reason: 'Administrator access required.' }, 403)
  }

  let body: { orderId?: unknown; status?: unknown; detail?: unknown }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return json(req, { ok: false, reason: 'Invalid request body.' }, 400)
  }
  if (typeof body.orderId !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.orderId)) {
    return json(req, { ok: false, reason: 'Invalid order id.' }, 400)
  }
  if (typeof body.status !== 'string' || !VALID.has(body.status)) {
    return json(req, { ok: false, reason: 'Invalid target status.' }, 400)
  }

  try {
    const name = user.user_metadata?.full_name ?? user.user_metadata?.name ?? user.email ?? 'staff'
    const sb = serviceClient()
    const { data, error } = await sb.rpc('update_order_status', {
      p_order_id: body.orderId,
      p_to_status: body.status,
      p_actor_name: String(name),
      p_actor_id: user.id,
      p_detail: typeof body.detail === 'string' && body.detail.trim() ? body.detail.trim() : null,
    })
    if (error) throw new Error(error.message)
    scheduleOutboundDispatch(sb, 'update-order-status')
    if (body.status !== 'refunded') scheduleOrderStatusEmail(sb, body.orderId, body.status, 'update-order-status')
    return json(req, { ok: true, ...data })
  } catch (error) {
    return json(req, { ok: false, reason: errReason(error, 'Could not update the order.') }, 400)
  }
})
