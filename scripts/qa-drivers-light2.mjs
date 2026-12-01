import puppeteer from 'puppeteer-core'

const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 960, deviceScaleFactor: 1 })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const errors = []
page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)))

await page.goto('http://127.0.0.1:5173/#/drivers', { waitUntil: 'networkidle0' })
await sleep(600)
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => /模式|mode/i.test(b.getAttribute('aria-label') || ''))
  btn?.click()
})
await sleep(500)
await page.evaluate(() => window.scrollTo(0, 999999))
await sleep(900)
await page.evaluate(() => window.scrollTo(0, 0))
await sleep(500)
const imgs = await page.evaluate(() => {
  const all = [...document.querySelectorAll('img')]
  return { total: all.length, loaded: all.filter((i) => i.complete && i.naturalWidth > 0).length }
})
await page.screenshot({ path: 'shots/audit-drivers-light2.png' })
// open detail modal of first card in light mode
await page.evaluate(() => {
  const cards = [...document.querySelectorAll('button, a')]
  const card = cards.find((el) => /McLaren/.test(el.textContent) && /选择/.test(el.textContent) === false)
  card?.click()
})
await sleep(600)
await page.screenshot({ path: 'shots/audit-driver-modal-light.png' })
console.log(JSON.stringify({ imgs, theme: await page.evaluate(() => document.documentElement.dataset.theme), errors }))
await browser.close()
