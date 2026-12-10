// Bachs payment-path probe — creates a marked test order, calls
// initialize-payment exactly like the checkout page, prints the raw result.
import { readFileSync } from 'node:fs'

const env = Object.fromEntries(
  readFileSync('.env.local', 'utf8')
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
)
const KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY
const BASE = env.VITE_SUPABASE_URL
const j = (r) => r.json()
const rest = (path, init = {}, token = KEY) =>
  fetch(`${BASE}/rest/v1${path}`, {
    ...init,
    headers: { apikey: KEY, authorization: `Bearer ${token}`, 'content-type': 'application/json', ...(init.headers ?? {}) },
  })
const fn = (name, body) =>
  fetch(`${BASE}/functions/v1/${name}`, {
    method: 'POST',
    headers: { apikey: KEY, authorization: `Bearer ${KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
const out = (label, v) => console.log(`\n=== ${label} ===\n`, JSON.stringify(v, null, 1).slice(0, 1200))

// health — provider config status
out('health', await j(await fn('health')))

// cheapest active product
const prod = (
  await j(await rest('/products?select=id,name,price&active=eq.true&order=price.asc&limit=1'))
)[0]
out('product', prod)

const email = `mdv.bachs.test.${Date.now()}@gmail.com`
const payload = {
  lines: [{ productId: prod.id, quantity: 1 }],
  customer: { name: 'MDV BACHS TEST', email, phone: '+2348000000000' },
  paymentMethod: 'bachs',
  deliveryMethod: 'standard',
  shippingAddress: { fullName: 'MDV BACHS TEST', phone: '+2348000000000', line1: '1 Test Lane', city: 'Ikeja', state: 'Lagos', country: 'Nigeria' },
  idempotencyKey: `bachs-test-${Date.now()}`,
}
const order = await j(await fn('create-order', payload))
out('create-order', {
  ok: order.ok, reason: order.reason, num: order.order?.order_number,
  total: order.order?.total, payment_status: order.order?.payment_status,
  order_status: order.order?.order_status,
})

if (order.ok) {
  const init = await j(
    await fn('initialize-payment', { orderNumber: order.order.order_number, provider: 'bachs', email }),
  )
  out('initialize-payment (bachs)', init)
  if (init.authorizationUrl) {
    const page = await fetch(init.authorizationUrl, { redirect: 'manual' })
    out('checkout URL reachability', { status: page.status, url: init.authorizationUrl.slice(0, 80) })
  }
  console.log('\nTEST_ORDER', JSON.stringify({ orderNumber: order.order.order_number, orderId: order.order.id, email }))
}
