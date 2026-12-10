// E2E — COD regression: card quick-add → checkout → COD → commitment fee
// paid via Bachs sandbox → return → correct COD confirmation.
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
const require = createRequire(`${process.env.APPDATA ?? homedir() + '/AppData/Roaming'}/npm/node_modules/@playwright/test/node_modules/`)
const { chromium } = require('playwright')

const BASE_URL = process.env.SITE_URL ?? 'https://www.modave.shop'
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage()
const logs = []
const say = (m) => { logs.push(m); console.log(m) }
page.on('response', async (r) => {
  if (r.url().includes('/functions/v1/')) {
    let body = ''
    try { body = (await r.text()).slice(0, 350) } catch { /* */ }
    say(`[fn ${r.status()}] ${r.url().split('/functions/v1/')[1]} :: ${body}`)
  }
})

try {
  await page.goto(`${BASE_URL}/shop`, { waitUntil: 'domcontentloaded' })
  await page.locator('a[href^="/product/"]').first().waitFor({ timeout: 15000 })
  await page.getByRole('button', { name: /^add to cart$/i }).first().click()
  await page.waitForTimeout(1200)
  await page.goto(`${BASE_URL}/checkout`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1500)
  await page.locator('input[autocomplete="name"]').fill('MDV E2E COD')
  await page.locator('input[autocomplete="email"]').fill(`mdv.e2e.cod.${Date.now()}@gmail.com`)
  await page.locator('input[autocomplete="tel"]').fill('+2348012345678')
  const std = page.getByRole('button', { name: /standard/i }).first()
  if (await std.count()) await std.click()
  await page.waitForTimeout(400)
  if (await page.locator('input[autocomplete="address-line1"]').count()) {
    const nameFields = page.locator('input[placeholder*="Receiver" i]')
    if (await nameFields.count()) await nameFields.first().fill('MDV E2E COD')
    await page.locator('select').first().selectOption({ label: 'Lagos' })
    await page.locator('input[autocomplete="address-line1"]').fill('1 Test Lane')
    await page.locator('input[placeholder*="Lekki" i], input[placeholder*="Ikeja" i], input[placeholder*="Wuse" i]').first().fill('Ikeja')
  }
  const cod = page.getByRole('radio', { name: /pay on delivery|cash on delivery|cod/i }).first()
  if (!(await cod.count())) { say('[FAIL] no COD radio found'); throw new Error('no cod') }
  await cod.click()
  await page.waitForTimeout(500)
  const codInfo = (await page.locator('body').innerText()).split('\n').filter((l) => /commitment|balance|delivery|deposit/i.test(l)).slice(0, 6)
  say(`[cod-info] ${JSON.stringify(codInfo)}`)
  await page.getByRole('button', { name: /place order/i }).click()
  say('[act] place order (COD)')
  // COD with online commitment fee -> expect Bachs redirect for the fee
  try { await page.waitForURL(/bachs\.io/, { timeout: 30000 }); say(`[redirect] fee -> ${page.url()}`) }
  catch { say(`[redirect] no bachs redirect — on ${page.url()}`) }

  await page.waitForTimeout(3500)
  const cardTab = page.getByRole('button', { name: /\bcard\b/i }).or(page.locator('[role="tab"]:has-text("Card")')).first()
  if (await cardTab.count()) { await cardTab.click(); await page.waitForTimeout(1500) }
  const fill = async (name, value) => {
    const el = page.locator(`input[name="${name}"]`).first()
    if (await el.count()) await el.fill(value)
  }
  await fill('card_number', '4242424242424242')
  await fill('expiry', '12/29')
  await fill('cvv', '123')
  await page.getByRole('button', { name: /pay|continue|complete|confirm/i }).last().click()
  say('[act] paid commitment fee')
  try { await page.waitForURL(/modave\.shop/, { timeout: 90000 }) } catch { say(`[act] no return — ${page.url()}`) }
  await page.waitForTimeout(6000)
  say(`[final url] ${page.url()}`)
  const t = await page.locator('body').innerText()
  say(`[page-text] ${JSON.stringify(t.split('\n').filter((l) => /payment|paid|order|cod|cash|delivery|balance|confirm/i.test(l)).slice(0, 15))}`)
} finally {
  console.log('\n===== LOGS =====\n' + logs.join('\n'))
  await browser.close()
}
