import puppeteer from 'puppeteer-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  defaultViewport: { width: 1440, height: 960, deviceScaleFactor: 2 },
  args: ['--hide-scrollbars'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)))
await page.goto('http://127.0.0.1:5173/#/garage', { waitUntil: 'networkidle0' })
await sleep(600)
await page.evaluate(() => window.__apexStore.getState().setPart('rearWing', 74))
await sleep(700)
const note = await page.evaluate(() => {
  const n = document.querySelector('.font-note')
  if (!n) return null
  n.scrollIntoView({ block: 'center' })
  return { text: n.textContent.trim(), font: getComputedStyle(n).fontFamily.split(',')[0] }
})
await sleep(400)
const el = await page.evaluateHandle(() => document.querySelector('.font-note'))
await el.asElement().screenshot({ path: 'shots/zh-note-font.png' })
await page.goto('http://127.0.0.1:5173/#/results', { waitUntil: 'networkidle0' })
await sleep(300)
const fs = await import('node:fs')
await page.evaluate((json) => window.__apexStore.getState().setResult(JSON.parse(json)), fs.readFileSync('shots/result-fixture.json', 'utf8'))
await sleep(1200)
const stop = await page.evaluate(() => {
  const n = [...document.querySelectorAll('.font-note')].map((x) => x.textContent.trim())
  return n
})
console.log(JSON.stringify({ note, stop, errors }, null, 1))
await browser.close()
