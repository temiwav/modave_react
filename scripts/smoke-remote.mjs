// Remote smoke test — hosted Supabase project (reads .env.local, never prints secrets).
// Creates clearly-marked test data only (test customer + test orders); cleanup
// of the test user/orders is done separately via SQL.
// Usage: node scripts/smoke-remote.mjs
import { readFileSync } from 'node:fs'

const env = Object.fromEntries(
  readFileSync('.env.local', 'utf8')
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
)
const KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY
const BASE = env.VITE_SUPABASE_URL
if (!KEY || !BASE) { console.error('env missing'); process.exit(1) }
console.log('target:', BASE)

const j = (r) => r.json()
const rest = (path, init = {}, token = KEY) =>
  fetch(`${BASE}/rest/v1${path}`, {
    ...init,
    headers: { apikey: KEY, authorization: `Bearer ${token}`, 'content-type': 'application/json', ...(init.headers ?? {}) },
  })
const fn = (name, body, token = KEY) =>
  fetch(`${BASE}/functions/v1/${name}`, {
    method: 'POST',
    headers: { apikey: KEY, authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
const out = (label, v) => console.log(`\n=== ${label} ===\n`, JSON.stringify(v).slice(0, 900))

// 1. health
out('health', await j(await fn('health')))

// 2. signup test customer (fresh email per run)
const email = `mdv.test.${Date.now()}@gmail.com`
const pass = 'TestPass123!'
const su = await j(await fetch(`${BASE}/auth/v1/signup`, {
  method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' },
  body: JSON.stringify({ email, password: pass, data: { full_name: 'MDV TEST Customer' } }),
}))
let token = su.access_token
let uid = su.user?.id
let si = null
if (!token) {
  // confirmation may be required — try sign-in anyway
  si = await j(await fetch(`${BASE}/auth/v1/token?grant_type=password`, {
    method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: pass }),
  }))
  token = si.access_token; uid = si.user?.id
}
out('signup', { uid, hasToken: Boolean(token), err: su.error_description ?? su.msg ?? si?.error_description ?? si?.msg })

// 3. profile auto-created + owner read
await new Promise((r) => setTimeout(r, 1500))
out('profile (owner)', await j(await rest(`/profiles?select=id,full_name,role,status`, {}, token)))

// 4. role self-escalation blocked
const esc = await rest(`/profiles?id=eq.${uid}`, { method: 'PATCH', body: JSON.stringify({ role: 'admin' }) }, token)
out('role escalation (expect blocked)', { status: esc.status, body: (await esc.text()).slice(0, 200) })

// 5. guest order — server pricing + idempotency
const prod = (await j(await rest(`/products?select=id,price&slug=eq.ecoflow-river-2-portable-power-station`)))[0]
const payload = {
  lines: [{ productId: prod.id, quantity: 1 }],
  customer: { name: 'MDV TEST', email, phone: '+2348000000000' },
  paymentMethod: 'cash-on-delivery',
  deliveryMethod: 'standard',
  shippingAddress: { fullName: 'MDV TEST', phone: '+2348000000000', line1: '1 Test Lane', city: 'Ikeja', state: 'Lagos', country: 'Nigeria' },
  idempotencyKey: `remote-test-${Date.now()}`,
}
const o1 = await j(await fn('create-order', payload))
out('create-order (guest, COD, Lagos)', {
  ok: o1.ok, reason: o1.reason, num: o1.order?.order_number,
  subtotal: o1.order?.subtotal, fee: o1.order?.delivery_fee, total: o1.order?.total,
  codFee: o1.order?.cod_commitment_fee, codBalance: o1.order?.cod_balance,
})
const o2 = await j(await fn('create-order', payload))
out('duplicate idempotency (expect same num, dup true)', {
  num: o2.order?.order_number, dup: o2.duplicate, same: o2.order?.order_number === o1.order?.order_number,
})

// 6. tampered clientTotal rejected
const bad = await j(await fn('create-order', { ...payload, idempotencyKey: `t-${Date.now()}`, clientTotal: 100 }))
out('tampered clientTotal (expect reject)', { ok: bad.ok, reason: bad.reason })

// 7. track-order — public vs owner-email
const num = o1.order?.order_number
const pub = await j(await fn('track-order', { orderNumber: num }))
out('track public (no PII keys)', { ok: pub.ok, keys: Object.keys(pub.order ?? {}), hasDetails: 'details' in (pub ?? {}), delivery: pub.order?.delivery })
const own = await j(await fn('track-order', { orderNumber: num, email }))
out('track owner (has details)', { ok: own.ok, hasDetails: Boolean(own.details), total: own.details?.total })
const wrong = await j(await fn('track-order', { orderNumber: num, email: 'nobody@example.com' }))
out('track wrong email (no details)', { hasDetails: Boolean(wrong.details) })
const badref = await j(await fn('track-order', { orderNumber: 'MDV-000000-XXXX' }))
out('track invalid ref', { ok: badref.ok, reason: badref.reason })

// 8. staff endpoints reject a customer
const uos = await fn('update-order-status', { orderId: o1.order?.id, status: 'processing' }, token)
out('update-order-status as customer (expect 403)', { status: uos.status, body: (await uos.text()).slice(0, 150) })

// 9. anon can't write orders/storage directly
const direct = await rest('/orders', { method: 'POST', body: JSON.stringify({ order_number: 'MDV-TEST-X', customer_name: 'x', customer_email: 'x@x.x', payment_method: 'x', subtotal: 1, total: 1 }) })
out('direct order insert (expect denied)', { status: direct.status })
const up = await fetch(`${BASE}/storage/v1/object/media/hack.txt`, {
  method: 'POST', headers: { apikey: KEY, authorization: `Bearer ${KEY}`, 'content-type': 'text/plain' }, body: 'x',
})
out('anon storage upload (expect 4xx)', { status: up.status })

console.log('\nTEST_USER', JSON.stringify({ email, uid, orderNumber: num, orderId: o1.order?.id }))
