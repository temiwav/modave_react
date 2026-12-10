// E2E: real browser → modave.shop → cart → checkout → Bachs pay click.
// Captures console, failed requests, and the create-order/initialize-payment
// responses verbatim. Stops at the Bachs hosted page (no charge).
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
const require = createRequire(`${process.env.APPDATA ?? homedir() + '/AppData/Roaming'}/npm/node_modules/@playwright/test/node_modules/`)
const { chromium } = require('playwright')

const BASE_URL = process.env.SITE_URL ?? 'https://www.modave.shop'
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage()

const logs = []
page.on('console', (m) => logs.push(`[console:${m.type()}] ${m.text()}`))
page.on('requestfailed', (r) => logs.push(`[reqfail] ${r.url()} :: ${r.failure()?.errorText}`))
page.on('response', async (r) => {
  if (r.url().includes('/functions/v1/')) {
    let body = ''
    try { body = (await r.text()).slice(0, 600) } catch { /* opaque */ }
    logs.push(`[fn ${r.status()}] ${r.url().split('/functions/v1/')[1]} :: ${body}`)
  }
})

try {
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)

  // open the shop, click first product card, add to bag
  await page.goto(`${BASE_URL}/shop`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2000)
  const product = page.locator('a[href^="/product/"]').first()
  logs.push(`[nav] first product: ${await product.getAttribute('href')}`)
  await product.click()
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: /add to (bag|cart)/i }).first().click()
  await page.waitForTimeout(1200)

  await page.goto(`${BASE_URL}/checkout`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1500)

  // fill the form
  const fill = async (label, value) => {
    const input = page.locator(`input[placeholder*="${label}" i], input[aria-label*="${label}" i]`).first()
    await input.fill(value)
  }
  await page.locator('input[autocomplete="name"]').fill('MDV E2E Test')
  await page.locator('input[autocomplete="email"]').fill(`mdv.e2e.${Date.now()}@gmail.com`)
  await page.locator('input[autocomplete="tel"]').fill('+2348012345678')

  // delivery: standard (first option) then address fields if visible
  const std = page.getByRole('button', { name: /standard/i }).first()
  if (await std.count()) await std.click()
  await page.waitForTimeout(400)
  const addr = page.locator('input[autocomplete="address-line1"]')
  if (await addr.count()) {
    await page.locator('input[placeholder*="Receiver" i], input[placeholder*="name" i]').nth(0).fill('MDV E2E Test')
    await page.locator('select').first().selectOption({ label: 'Lagos' })
    await addr.fill('1 Test Lane')
    await page.locator('input[placeholder*="Lekki" i], input[placeholder*="Ikeja" i], input[placeholder*="Wuse" i]').first().fill('Ikeja')
  }

  // payment: Bachs
  await page.getByRole('radio', { name: /bachs/i }).first().click()
  await page.waitForTimeout(400)

  // pay
  await page.getByRole('button', { name: /place order/i }).click()
  logs.push('[act] clicked place order')

  // wait for either redirect to bachs or the confirmation page
  try {
    await page.waitForURL(/bachs\.io|order-confirmation/, { timeout: 30000 })
  } catch {
    logs.push('[act] no navigation within 30s — still on: ' + page.url())
  }
  await page.waitForTimeout(3000)
  logs.push(`[final url] ${page.url()}`)
  const title = await page.locator('h1').first().textContent().catch(() => '')
  logs.push(`[h1] ${title}`)
  // grab any visible error toast/banner
  const banners = await page.locator('[class*="danger"], [class*="error"], [role="alert"]').allTextContents()
  if (banners.length) logs.push(`[banners] ${JSON.stringify(banners.slice(0, 4))}`)
} finally {
  console.log(logs.join('\n'))
  await browser.close()
}
