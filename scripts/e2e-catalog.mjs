// E2E — live catalogue journey: stale mock cart purge → card quick-add →
// cart review → checkout → Bachs sandbox pay → return → verified paid.
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
const require = createRequire(`${process.env.APPDATA ?? homedir() + '/AppData/Roaming'}/npm/node_modules/@playwright/test/node_modules/`)
const { chromium } = require('playwright')

const BASE_URL = process.env.SITE_URL ?? 'https://www.modave.shop'
const CARD = process.env.TEST_CARD ?? '4242424242424242'
const CART_KEY = 'modave:cart'

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage()
const logs = []
const say = (m) => { logs.push(m); console.log(m) }
page.on('console', (m) => { if (m.type() === 'error') say(`[console:error] ${m.text().slice(0, 200)}`) })
page.on('requestfailed', (r) => say(`[reqfail] ${r.url().slice(0, 140)} :: ${r.failure()?.errorText}`))
page.on('response', async (r) => {
  if (r.url().includes('/functions/v1/')) {
    let body = ''
    try { body = (await r.text()).slice(0, 400) } catch { /* */ }
    say(`[fn ${r.status()}] ${r.url().split('/functions/v1/')[1]} :: ${body}`)
  }
})

const getStoredCart = () =>
  page.evaluate((k) => JSON.parse(window.localStorage.getItem(k) ?? '[]'), CART_KEY)

try {
  // 1 — stale mock cart seed + purge check
  await page.goto(`${BASE_URL}/shop`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1500)
  await page.evaluate((k) => {
    window.localStorage.setItem(k, JSON.stringify([
      { productId: 'p-4', quantity: 2 },
      { productId: 'p-11', quantity: 1 },
    ]))
  }, CART_KEY)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  const purged = await getStoredCart()
  say(`[purge] stored cart after reload: ${JSON.stringify(purged)}`)

  // 2 — real products on the list page (no mock names)
  const firstLink = page.locator('a[href^="/product/"]').first()
  await firstLink.waitFor({ timeout: 15000 })
  const cardName = await firstLink.getAttribute('aria-label')
  const cardHref = await firstLink.getAttribute('href')
  say(`[catalog] first card: ${JSON.stringify(cardName)} -> ${cardHref}`)

  // 3 — quick-add straight from the ProductCard (the bug path)
  const addBtn = page.getByRole('button', { name: /^add to cart$/i }).first()
  await addBtn.click()
  await page.waitForTimeout(1200)
  const stored = await getStoredCart()
  say(`[cart] after quick-add: ${JSON.stringify(stored)}`)
  if (stored.some((i) => !/^[0-9a-f-]{36}$/i.test(i.productId))) {
    say('[FAIL] non-UUID productId still present in cart')
  } else if (stored.length !== 1 || stored[0].quantity !== 1) {
    say('[FAIL] unexpected cart contents')
  } else {
    say(`[cart] OK — uuid ${stored[0].productId} x${stored[0].quantity}`)
  }

  // 4 — cart review: the drawer is already open after quick-add
  await page.waitForTimeout(1200)
  const drawerText = await page.locator('body').innerText()
  say(`[drawer] contains name? ${drawerText.includes(cardName ?? '---')} | subtotal line: ${JSON.stringify(drawerText.split('\n').filter((l) => /subtotal|total/i.test(l)).slice(0, 4))}`)
  const plus = page.getByRole('button', { name: /increase quantity/i }).first()
  if (await plus.count()) {
    const before = (await getStoredCart())[0]?.quantity
    const subBefore = drawerText.split('\n').filter((l) => /subtotal/i.test(l)).slice(0, 2)
    await plus.click()
    await page.waitForTimeout(800)
    const after = (await getStoredCart())[0]?.quantity
    const subAfter = (await page.locator('body').innerText()).split('\n').filter((l) => /subtotal/i.test(l)).slice(0, 2)
    say(`[cart] qty ${before} -> ${after} | subtotal ${JSON.stringify(subBefore)} -> ${JSON.stringify(subAfter)}`)
  } else {
    say('[cart] qty stepper not found by name; checking drawer dom')
    say(`[drawer-btns] ${JSON.stringify(await page.locator('button:visible').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? e.textContent.trim()).filter(Boolean).slice(0, 20)))}`)
  }
  // proceed to checkout via the drawer link
  const checkoutLink = page.getByRole('link', { name: /^checkout$/i }).first()
  if (await checkoutLink.count()) {
    await checkoutLink.click()
    await page.waitForTimeout(1500)
  }

  // 5 — checkout
  await page.goto(`${BASE_URL}/checkout`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1500)
  const checkoutText = await page.locator('body').innerText()
  say(`[checkout] name shown? ${checkoutText.includes(cardName ?? '---')}`)
  await page.locator('input[autocomplete="name"]').fill('MDV E2E Catalog')
  await page.locator('input[autocomplete="email"]').fill(`mdv.e2e.cat.${Date.now()}@gmail.com`)
  await page.locator('input[autocomplete="tel"]').fill('+2348012345678')
  const std = page.getByRole('button', { name: /standard/i }).first()
  if (await std.count()) await std.click()
  await page.waitForTimeout(400)
  if (await page.locator('input[autocomplete="address-line1"]').count()) {
    const nameFields = page.locator('input[placeholder*="Receiver" i]')
    if (await nameFields.count()) await nameFields.first().fill('MDV E2E Catalog')
    await page.locator('select').first().selectOption({ label: 'Lagos' })
    await page.locator('input[autocomplete="address-line1"]').fill('1 Test Lane')
    await page.locator('input[placeholder*="Lekki" i], input[placeholder*="Ikeja" i], input[placeholder*="Wuse" i]').first().fill('Ikeja')
  }
  await page.getByRole('radio', { name: /bachs/i }).first().click()
  await page.waitForTimeout(300)

  // 6 — place order, double-click (idempotency probe)
  const placeBtn = page.getByRole('button', { name: /place order/i })
  await placeBtn.click()
  await placeBtn.click().catch(() => {})
  say('[act] place order clicked (double)')
  await page.waitForURL(/bachs\.io/, { timeout: 30000 })
  say(`[redirect] -> ${page.url()}`)

  // 7 — Bachs hosted page
  await page.waitForTimeout(3500)
  const cardTab = page.getByRole('button', { name: /\bcard\b/i }).or(page.locator('[role="tab"]:has-text("Card")')).first()
  if (await cardTab.count()) { await cardTab.click(); await page.waitForTimeout(1500) }
  const fill = async (name, value) => {
    const el = page.locator(`input[name="${name}"]`).first()
    if (await el.count()) { await el.fill(value); say(`[fill] ${name}`) }
    else say(`[fill] MISSING ${name}`)
  }
  await fill('card_number', CARD)
  await fill('expiry', '12/29')
  await fill('cvv', '123')
  await page.getByRole('button', { name: /pay|continue|complete|confirm/i }).last().click()
  say('[act] pay clicked on bachs page')

  // 8 — return + verify
  try { await page.waitForURL(/modave\.shop/, { timeout: 90000 }) }
  catch { say(`[act] no return within 90s — on: ${page.url()}`) }
  await page.waitForTimeout(6000)
  say(`[final url] ${page.url()}`)
  say(`[h1] ${(await page.locator('h1').first().textContent().catch(() => ''))?.trim()}`)
  const visible = await page.locator('body').innerText()
  say(`[page-text] ${JSON.stringify(visible.split('\n').filter((l) => /payment|paid|order|confirm|fail|cancel|pending/i.test(l)).slice(0, 15))}`)
  const cartAfter = await getStoredCart()
  say(`[cart] after order: ${JSON.stringify(cartAfter)}`)
} finally {
  console.log('\n===== LOGS =====\n' + logs.join('\n'))
  await browser.close()
}
