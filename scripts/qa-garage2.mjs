import puppeteer from 'puppeteer-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', headless: 'new', defaultViewport: { width: 1440, height: 960 }, args: ['--hide-scrollbars'] })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
await page.goto('http://127.0.0.1:5173/#/garage', { waitUntil: 'networkidle0' })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle0' })
await sleep(700)

const dimOpacity = () =>
  page.evaluate(() => {
    const rect = document.querySelector('rect[mask="url(#partDimMask)"]')
    return rect ? Number(rect.getAttribute('opacity')) : null
  })

// 1) click front wing zone on the car
const fw = await page.$('[aria-label="选择前翼"]')
if (!fw) throw new Error('front wing zone missing')
await fw.click()
await page.mouse.move(20, 300)
await sleep(500)
const afterClick = {
  dim: await dimOpacity(),
  panel: await page.evaluate(() => {
    const el = [...document.querySelectorAll('*')].find(
      (n) => n.children.length === 0 && n.textContent.trim() === '前翼',
    )
    return el ? el.textContent.trim() : null
  }),
}
await page.screenshot({ path: 'qa-hover/garage-clicked-fw.png' })

// 2) hover a row then leave to confirm dim returns to 0
const row = await page.evaluate(() => {
  const buttons = [...document.querySelectorAll('button')]
  const b = buttons.find((x) => x.textContent.includes('前翼') && x.textContent.includes('FW-01'))
  if (!b) return null
  const r = b.getBoundingClientRect()
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
})
await page.mouse.move(row.x, row.y)
await sleep(400)
const dimHover = await dimOpacity()
await page.mouse.move(20, 300)
await sleep(400)
const dimRestore = await dimOpacity()

// 3) light mode hover
await page.evaluate(() => {
  const b = document.querySelector('button[aria-pressed]')
  b && b.click()
})
await sleep(600)
await page.mouse.move(row.x, row.y)
await sleep(450)
await page.screenshot({ path: 'qa-hover/garage-light-hover.png' })
const dimLightHover = await dimOpacity()
await page.mouse.move(20, 300)
await sleep(450)
await page.screenshot({ path: 'qa-hover/garage-light-restored.png' })

const theme = await page.evaluate(() => ({
  attr: document.documentElement.getAttribute('data-theme'),
  stored: Object.entries(localStorage).filter(([k]) => /theme|apex/i.test(k)),
}))

console.log(JSON.stringify({ afterClick, dimHover, dimRestore, dimLightHover, theme, errors }, null, 2))
await browser.close()
