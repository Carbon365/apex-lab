import puppeteer from 'puppeteer-core'
import { mkdirSync, rmSync } from 'node:fs'

const OUT = 'qa-refine'
rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  defaultViewport: { width: 1920, height: 1080 },
  args: ['--no-first-run', '--no-default-browser-check', '--hide-scrollbars'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
const base = 'http://localhost:5173/'
const go = async (hash) => {
  await page.goto(`${base}#${hash}`, { waitUntil: 'networkidle2', timeout: 30000 })
  await sleep(900)
}
const theme = () => page.evaluate(() => document.documentElement.dataset.theme)
const setTheme = async (t) => {
  await page.evaluate((t) => {
    const raw = JSON.parse(localStorage.getItem('apex-lab-settings-v1') || '{"state":{},"version":6}')
    raw.state.theme = t
    raw.version = 6
    localStorage.setItem('apex-lab-settings-v1', JSON.stringify(raw))
  }, t)
  await page.reload({ waitUntil: 'networkidle2' })
  await sleep(700)
}
const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)

await go('/')
await page.screenshot({ path: `${OUT}/home-dark.png` })
console.log('theme initial', await theme())
await go('/guide')
await page.screenshot({ path: `${OUT}/guide-dark.png`, fullPage: true })
await go('/circuits')
await page.screenshot({ path: `${OUT}/circuits-dark.png`, fullPage: true })
const card = await page.$('a[aria-label*="Monaco"]')
if (card) { await card.hover(); await sleep(450); await page.screenshot({ path: `${OUT}/circuits-hover-dark.png` }) }
await go('/circuits/monaco')
await page.screenshot({ path: `${OUT}/circuit-detail-dark.png`, fullPage: true })
await setTheme('light')
await page.screenshot({ path: `${OUT}/circuit-detail-light.png`, fullPage: true })
await go('/')
await page.screenshot({ path: `${OUT}/home-light.png` })
await go('/guide')
await page.screenshot({ path: `${OUT}/guide-light.png`, fullPage: true })
await go('/circuits')
await page.screenshot({ path: `${OUT}/circuits-light.png`, fullPage: true })
const card2 = await page.$('a[aria-label*="Monaco"]')
if (card2) { await card2.hover(); await sleep(450); await page.screenshot({ path: `${OUT}/circuits-hover-light.png` }) }
console.log('theme now', await theme())
console.log('overflow light circuits', await overflow())
const fonts = await page.evaluate(async () => {
  await document.fonts.ready
  const brand = [...document.querySelectorAll('.font-brand')][0]
  const note = [...document.querySelectorAll('.font-note')][0]
  return {
    brand: brand ? getComputedStyle(brand).fontFamily : null,
    note: note ? getComputedStyle(note).fontFamily : null,
    loaded: [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family),
  }
})
console.log('fonts', JSON.stringify(fonts))
console.log('errors', JSON.stringify(errors))
await browser.close()
