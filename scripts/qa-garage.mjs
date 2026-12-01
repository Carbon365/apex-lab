import puppeteer from 'puppeteer-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', headless: 'new', defaultViewport: { width: 1440, height: 960 }, args: ['--hide-scrollbars'] })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
await page.goto('http://127.0.0.1:5173/#/garage', { waitUntil: 'networkidle0' })
await sleep(700)
await page.screenshot({ path: 'qa-hover/garage-before.png' })
const tagged = await page.evaluate(() => {
  const buttons = [...document.querySelectorAll('button')]
  const row = buttons.find((b) => b.textContent.includes('FO-01') || (b.textContent.includes('前翼') && b.textContent.includes('前翼')))
  if (!row) return null
  row.setAttribute('data-qa', 'fw-row')
  const r = row.getBoundingClientRect()
  return { x: r.x + r.width / 2, y: r.y + r.height / 2, text: row.textContent.trim().slice(0, 40) }
})
if (tagged) {
  await page.mouse.move(tagged.x, tagged.y)
  await sleep(500)
  await page.screenshot({ path: 'qa-hover/garage-hover-fw.png' })
}
await page.mouse.move(20, 300)
await sleep(500)
await page.screenshot({ path: 'qa-hover/garage-restored.png' })
console.log(JSON.stringify({ tagged, errors }, null, 2))
await browser.close()
