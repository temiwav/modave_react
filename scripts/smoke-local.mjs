// Local backend smoke test — auth, RLS, order flow against `supabase start`.
// Usage: node scripts/smoke-local.mjs
const KEY = 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH'
const BASE = 'http://127.0.0.1:54321'

const j = (r) => r.json()
const rest = (path, init = {}, token = KEY) =>
  fetch(`${BASE}/rest/v1${path}`, {
    ...init,
    headers: { apikey: KEY, authorization: `Bearer ${token}`, 'content-type': 'application/json', ...(init.headers ?? {}) },
  })

const out = (label, v) => console.log(`\n=== ${label} ===\n`, typeof v === 'string' ? v : JSON.stringify(v, null, 1).slice(0, 1200))

// --- sign in (or register) test customer ---
const creds = { email: 'customer@test.dev', password: 'TestPass123!' }
let r = await fetch(`${BASE}/auth/v1/token?grant_type=password`, {
  method: 'POST',
  headers: { apikey: KEY, 'content-type': 'application/json' },
  body: JSON.stringify(creds),
})
let signin = await j(r)
if (!signin.access_token) {
  r = await fetch(`${BASE}/auth/v1/signup`, {
    method: 'POST',
    headers: { apikey: KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ ...creds, data: { full_name: 'Test Customer' } }),
  })
  signin = await j(r)
}
const token = signin.access_token
const uid = signin.user?.id
out('sign in', { uid, email: signin.user?.email, hasToken: Boolean(token) })

// --- profile trigger row (RLS owner read) ---
out('profile (owner read)', await j(await rest(`/profiles?select=id,full_name,role,status`, {}, token)))

// --- customer order visibility (guest order must be invisible) ---
out('orders as customer (expect [])', await j(await rest(`/orders?select=order_number,user_id`, {}, token)))

// --- role self-escalation ---
const esc = await rest(`/profiles?id=eq.${uid}`, { method: 'PATCH', body: JSON.stringify({ role: 'admin' }) }, token)
out('role escalation (expect error)', { status: esc.status, body: await esc.text() })
out('role after attempt', await j(await rest(`/profiles?select=role`, {}, token)))

// --- customer creates own order via Edge Function with JWT ---
const prods = await j(await rest(`/products?select=id,price&slug=eq.ribbed-midi-dress`))
const pid = prods[0].id
const order = await j(await fetch(`${BASE}/functions/v1/create-order`, {
  method: 'POST',
  headers: { apikey: KEY, authorization: `Bearer ${token}`, 'content-type': 'application/json' },
  body: JSON.stringify({
    lines: [{ productId: pid, quantity: 2 }],
    customer: { name: 'Test Customer', email: 'customer@test.dev', phone: '+2348111111111' },
    paymentMethod: 'cash-on-delivery',
    deliveryMethod: 'standard',
    shippingAddress: { fullName: 'Test Customer', phone: '+2348111111111', line1: '5 Lane', city: 'Ikeja', state: 'Lagos', country: 'Nigeria' },
    couponCode: 'WELCOME10',
    idempotencyKey: 'test-user-001',
  }),
}))
out('authenticated create-order (COD, WELCOME10)', {
  ok: order.ok, reason: order.reason, num: order.order?.order_number,
  subtotal: order.order?.subtotal, discount: order.order?.discount,
  fee: order.order?.delivery_fee, total: order.order?.total,
  codFee: order.order?.cod_commitment_fee, userId: order.order?.user_id === uid ? 'matches' : order.order?.user_id,
})

// --- customer can now see own order; still not the guest one ---
out('customer orders (expect 1 own)', (await j(await rest(`/orders?select=order_number,user_id`, {}, token))).map((o) => o.order_number))

// --- admin function must reject a customer ---
const upd = await fetch(`${BASE}/functions/v1/update-order-status`, {
  method: 'POST',
  headers: { apikey: KEY, authorization: `Bearer ${token}`, 'content-type': 'application/json' },
  body: JSON.stringify({ orderId: order.order?.id, status: 'processing' }),
})
out('update-order-status as customer (expect 403)', { status: upd.status, body: (await upd.text()).slice(0, 200) })

// --- anonymous guest can NOT insert orders directly (RLS) ---
const direct = await rest('/orders', { method: 'POST', body: JSON.stringify({ order_number: 'MDV-HACK-1', customer_name: 'x', customer_email: 'x@x.x', payment_method: 'x', subtotal: 1, total: 1 }) })
out('direct orders insert as anon (expect denied)', { status: direct.status, body: (await direct.text()).slice(0, 200) })
