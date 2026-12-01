import fs from 'node:fs'
import puppeteer from 'puppeteer-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const fixture = fs.readFileSync('shots/result-fixture.json', 'utf8')
const browser = await puppeteer.launch({ executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', headless: 'new', defaultViewport: { width: 1440, height: 960 }, args: ['--hide-scrollbars'] })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
await page.goto('http://127.0.0.1:5173/#/garage', { waitUntil: 'networkidle0' })
await sleep(600)
await page.evaluate(() => {
  window.__apexStore.getState().setLang('en')
  window.__apexStore.getState().setPart('rearWing', 74)
})
await sleep(500)
const garage = await page.evaluate(() => {
  const el = [...document.querySelectorAll('span')].find((n) => n.textContent.includes('vs balanced') && n.children.length === 0)
  if (el) el.scrollIntoView({ block: 'center' })
  return el ? el.textContent.trim() : null
})
await page.mouse.move(20, 300)
await sleep(400)
await page.screenshot({ path: 'qa-hover/note-garage-en.png' })

await page.goto('http://127.0.0.1:5173/#/results', { waitUntil: 'networkidle0' })
await sleep(400)
await page.evaluate((json) => window.__apexStore.getState().setResult(JSON.parse(json)), fixture)
await sleep(900)
const stop = await page.evaluate(() => {
  const el = [...document.querySelectorAll('span')].find((n) => n.textContent.includes('Your first stop'))
  if (el) el.scrollIntoView({ block: 'center' })
  return el ? el.textContent.trim() : null
})
await sleep(300)
await page.screenshot({ path: 'qa-hover/note-results-en.png' })

await page.goto('http://127.0.0.1:5173/#/what-if', { waitUntil: 'networkidle0' })
await sleep(600)
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => /Run dual/.test(x.textContent))
  b && b.click()
})
let verdict = null
for (let i = 0; i < 40; i++) {
  await sleep(500)
  verdict = await page.evaluate(() => {
    const el = [...document.querySelectorAll('p')].find((n) => /P\d+ → P\d+/.test(n.textContent))
    return el ? el.textContent.trim() : null
  })
  if (verdict) break
}
const swing = await page.evaluate(() => {
  const el = [...document.querySelectorAll('p')].find((n) => /Gap/.test(n.textContent))
  return el ? el.textContent.trim() : null
})
await page.evaluate(() => window.__apexStore.getState().setLang('zh'))
console.log(JSON.stringify({ garage, stop, verdict, swing, errors }, null, 2))
await browser.close()
