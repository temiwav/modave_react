// E2E phase 2 — complete a sandbox payment on the Bachs hosted page.
// Explores the DOM (inputs/iframes/buttons), pays with a success test card,
// follows the redirect back to Modave, and reports the verified status.
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
const require = createRequire(`${process.env.APPDATA ?? homedir() + '/AppData/Roaming'}/npm/node_modules/@playwright/test/node_modules/`)
const { chromium } = require('playwright')

const BASE_URL = process.env.SITE_URL ?? 'https://www.modave.shop'
const CHECKOUT_URL = process.env.BACHS_CHECKOUT_URL // skip storefront steps when set
const CARD = process.env.TEST_CARD ?? '4242424242424242'

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage()
const logs = []
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`[console:${m.type()}] ${m.text().slice(0, 200)}`) })
page.on('requestfailed', (r) => logs.push(`[reqfail] ${r.url().slice(0, 140)} :: ${r.failure()?.errorText}`))
page.on('response', async (r) => {
  if (r.url().includes('/functions/v1/')) {
    let body = ''
    try { body = (await r.text()).slice(0, 500) } catch { /* */ }
    logs.push(`[fn ${r.status()}] ${r.url().split('/functions/v1/')[1]} :: ${body}`)
  }
})

const dump = async (label) => {
  const inputs = await page.locator('input:visible').evaluateAll((els) =>
    els.map((e) => ({ name: e.name, type: e.type, ph: e.placeholder, ac: e.autocomplete })),
  )
  const buttons = await page.locator('button:visible, a:visible').evaluateAll((els) =>
    els.map((e) => (e.textContent ?? '').trim().slice(0, 60)).filter(Boolean).slice(0, 25),
  )
  const frames = page.frames().map((f) => f.url())
  logs.push(`[dom:${label}] inputs=${JSON.stringify(inputs)} buttons=${JSON.stringify(buttons)} frames=${JSON.stringify(frames)}`)
}

const fillFrame = async (frame, selectors, value) => {
  for (const s of selectors) {
    const el = frame.locator(s).first()
    if (await el.count()) { await el.fill(value); return s }
  }
  return null
}

try {
  if (!CHECKOUT_URL) {
    // storefront → cart → checkout → bachs redirect
    await page.goto(`${BASE_URL}/shop`, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(2000)
    await page.locator('a[href^="/product/"]').first().click()
    await page.waitForTimeout(1500)
    await page.getByRole('button', { name: /add to (bag|cart)/i }).first().click()
    await page.waitForTimeout(1200)
    await page.goto(`${BASE_URL}/checkout`, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(1500)
    await page.locator('input[autocomplete="name"]').fill('MDV E2E Sandbox')
    const email = `mdv.e2e.sandbox.${Date.now()}@gmail.com`
    await page.locator('input[autocomplete="email"]').fill(email)
    await page.locator('input[autocomplete="tel"]').fill('+2348012345678')
    const std = page.getByRole('button', { name: /standard/i }).first()
    if (await std.count()) await std.click()
    await page.waitForTimeout(400)
    if (await page.locator('input[autocomplete="address-line1"]').count()) {
      const nameFields = page.locator('input[placeholder*="Receiver" i]')
      if (await nameFields.count()) await nameFields.first().fill('MDV E2E Sandbox')
      await page.locator('select').first().selectOption({ label: 'Lagos' })
      await page.locator('input[autocomplete="address-line1"]').fill('1 Test Lane')
      await page.locator('input[placeholder*="Lekki" i], input[placeholder*="Ikeja" i], input[placeholder*="Wuse" i]').first().fill('Ikeja')
    }
    await page.getByRole('radio', { name: /bachs/i }).first().click()
    await page.waitForTimeout(300)
    await page.getByRole('button', { name: /place order/i }).click()
    logs.push('[act] place order clicked')
    await page.waitForURL(/bachs\.io/, { timeout: 30000 })
    logs.push(`[redirect] -> ${page.url()}`)
  } else {
    await page.goto(CHECKOUT_URL, { waitUntil: 'domcontentloaded' })
  }

  await page.waitForTimeout(3500)
  await dump('bachs-checkout')

  // choose "Card" if a method picker exists
  const cardTab = page.getByRole('button', { name: /\bcard\b/i }).or(page.locator('[role="tab"]:has-text("Card")')).first()
  if (await cardTab.count()) { await cardTab.click(); await page.waitForTimeout(1500) }
  await dump('after-method')

  // Bachs hosted fields are in the top document: card_number / expiry / cvv
  const fill = async (name, value) => {
    const el = page.locator(`input[name="${name}"]`).first()
    if (await el.count()) { await el.fill(value); logs.push(`[fill] ${name}`) }
    else logs.push(`[fill] MISSING ${name}`)
  }
  await fill('card_number', CARD)
  await fill('expiry', '12/29')
  await fill('cvv', '123')

  await dump('before-pay')
  const payBtn = page.getByRole('button', { name: /pay|continue|complete|confirm/i }).last()
  await payBtn.click()
  logs.push('[act] pay clicked on bachs page')
  await page.waitForTimeout(8000)
  await dump('after-pay')
  const declineText = await page.locator('body').innerText()
  logs.push(`[post-pay text] ${JSON.stringify(declineText.split('\n').filter((l) => /declin|fail|error|insufficient|expired|invalid|try again/i.test(l)).slice(0, 8))}`)

  // ABANDON mode: click "Return to Modave Shop" instead of paying.
  if (process.env.ABANDON === '1') {
    await page.getByRole('button', { name: /return to modave/i }).or(page.locator('a:has-text("Return to Modave")')).first().click()
    logs.push('[act] returned to modave via provider link')
  }

  // wait for return to modave
  try {
    await page.waitForURL(/modave\.shop/, { timeout: 90000 })
  } catch {
    logs.push(`[act] no return within 90s — on: ${page.url()}`)
    await dump('stuck')
  }
  await page.waitForTimeout(6000)
  logs.push(`[final url] ${page.url()}`)
  logs.push(`[h1] ${await page.locator('h1').first().textContent().catch(() => '')}`)
  const visible = await page.locator('body').innerText()
  const interesting = visible.split('\n').filter((l) => /payment|paid|order|confirm|fail|cancel|pending/i.test(l)).slice(0, 15)
  logs.push(`[page-text] ${JSON.stringify(interesting)}`)
} finally {
  console.log(logs.join('\n'))
  await browser.close()
}
