import puppeteer from 'puppeteer-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', headless: 'new', defaultViewport: { width: 1440, height: 960 }, args: ['--hide-scrollbars'] })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

await page.goto('http://127.0.0.1:5173/#/circuits', { waitUntil: 'networkidle0' })
await sleep(800)
await page.screenshot({ path: 'qa-hover/circuits-default.png' })

const card = await page.evaluate(() => {
  const a = document.querySelector('a[aria-label*="查看赛道详情"]')
  if (!a) return null
  const r = a.getBoundingClientRect()
  return { x: r.x + r.width / 2, y: r.y + r.height / 2, label: a.getAttribute('aria-label') }
})
if (card) {
  await page.mouse.move(card.x, card.y)
  await sleep(450)
  await page.screenshot({ path: 'qa-hover/circuits-hover.png' })
  const overlay = await page.evaluate(() => {
    const panel = [...document.querySelectorAll('div')].find((d) => d.className.includes('group-hover:opacity-100'))
    return panel ? panel.textContent.replace(/\s+/g, ' ').trim() : null
  })
  await page.mouse.click(card.x, card.y)
  await page.waitForFunction(() => location.hash.includes('#/circuits/'), { timeout: 5000 })
  await sleep(1000)
  await page.screenshot({ path: 'qa-hover/circuit-detail-drs.png' })
  // light mode detail
  await page.evaluate(() => window.__apexStore.getState().setTheme('light'))
  await sleep(600)
  await page.screenshot({ path: 'qa-hover/circuit-detail-drs-light.png' })
  await page.evaluate(() => window.__apexStore.getState().setTheme('dark'))
  console.log(JSON.stringify({ card, overlay, hash: await page.evaluate(() => location.hash), errors }, null, 2))
} else {
  console.log(JSON.stringify({ card, errors }, null, 2))
}
await browser.close()
