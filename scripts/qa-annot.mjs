import fs from 'node:fs'
import puppeteer from 'puppeteer-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const fixture = fs.readFileSync('shots/result-fixture.json', 'utf8')
const browser = await puppeteer.launch({ executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', headless: 'new', defaultViewport: { width: 1440, height: 960 }, args: ['--hide-scrollbars'] })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
page.on('dialog', (d) => d.accept().catch(() => {}))

const findText = (needle) =>
  page.evaluate((n) => {
    const els = [...document.querySelectorAll('div, p, span')].filter(
      (el) => el.children.length === 0 && el.textContent.trim().includes(n),
    )
    const el = els[0]
    if (!el) return null
    el.scrollIntoView({ block: 'center' })
    return el.textContent.trim()
  }, needle)

// 1) Results: stop note
await page.goto('http://127.0.0.1:5173/#/results', { waitUntil: 'networkidle0' })
await sleep(400)
await page.evaluate((json) => window.__apexStore.getState().setResult(JSON.parse(json)), fixture)
await sleep(1000)
const stopText = await findText('首停')
await sleep(500)
await page.screenshot({ path: 'qa-hover/note-results-stop.png' })

// 2) What If: run experiment, verdict + swing notes
await page.goto('http://127.0.0.1:5173/#/what-if', { waitUntil: 'networkidle0' })
await sleep(800)
const clicked = await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('运行双模拟'))
  if (b) { b.click(); return true }
  return false
})
let verdictText = null
for (let i = 0; i < 40; i++) {
  await sleep(500)
  verdictText = await page.evaluate(() => {
    const el = [...document.querySelectorAll('p')].find((n) => /P\d+ → P\d+|P\d+ 不变/.test(n.textContent))
    return el ? el.textContent.trim() : null
  })
  if (verdictText) break
}
await sleep(600)
await page.screenshot({ path: 'qa-hover/note-whatif-verdict.png', fullPage: false })
const swingText = await findText('差距')
await sleep(400)
await page.screenshot({ path: 'qa-hover/note-whatif-swing.png' })

// 3) Garage: part note
await page.goto('http://127.0.0.1:5173/#/garage', { waitUntil: 'networkidle0' })
await sleep(800)
const garageNote = await findText('较均衡')
await page.mouse.move(20, 300)
await sleep(300)
await page.screenshot({ path: 'qa-hover/note-garage.png' })

console.log(JSON.stringify({ stopText, clicked, verdictText, swingText, garageNote, errors }, null, 2))
await browser.close()
