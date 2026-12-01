import puppeteer from 'puppeteer-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', headless: 'new', defaultViewport: { width: 1440, height: 960 }, args: ['--hide-scrollbars'] })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

const center = (sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s)
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }, sel)
const transformOf = (sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s)
    return el ? getComputedStyle(el).transform : null
  }, sel)

await page.goto('http://127.0.0.1:5173/#/garage', { waitUntil: 'networkidle0' })
await sleep(700)
const minus = await center('button[aria-label="减小数值"]')
await page.mouse.move(minus.x, minus.y)
await sleep(150)
await page.mouse.down()
await sleep(120)
const minusActive = await transformOf('button[aria-label="减小数值"]')
await page.mouse.up()
await sleep(200)
const minusIdle = await transformOf('button[aria-label="减小数值"]')

// nav link press
const nav = await center('nav[aria-label="主导航"] a[href="#/drivers"]')
await page.mouse.move(nav.x, nav.y)
await page.mouse.down()
await sleep(120)
const navActive = await transformOf('nav[aria-label="主导航"] a[href="#/drivers"]')
await page.mouse.up()

// guide card click + lift
await page.goto('http://127.0.0.1:5173/#/guide', { waitUntil: 'networkidle0' })
await sleep(700)
const card = await center('a[href="#/drivers"].lift')
await page.mouse.move(card.x, card.y)
await sleep(400)
const cardHover = await transformOf('a[href="#/drivers"].lift')
await page.mouse.down()
await sleep(140)
const cardActive = await transformOf('a[href="#/drivers"].lift')
await page.screenshot({ path: 'qa-hover/micro-guide-card-press.png' })
await page.mouse.up()
await sleep(600)
const hash = await page.evaluate(() => location.hash)

// start race button press
await page.goto('http://127.0.0.1:5173/#/guide', { waitUntil: 'networkidle0' })
await sleep(500)
const cta = await center('header a[href="#/setup"]')
await page.mouse.move(cta.x, cta.y)
await page.mouse.down()
await sleep(120)
const ctaActive = await transformOf('header a[href="#/setup"]')
await page.mouse.up()

console.log(JSON.stringify({ minusActive, minusIdle, navActive, cardHover, cardActive, hash, ctaActive, errors }, null, 2))
await browser.close()
