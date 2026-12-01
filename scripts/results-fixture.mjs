import fs from 'node:fs'
import puppeteer from 'puppeteer-core'

const fixture = fs.readFileSync('shots/result-fixture.json', 'utf8')
const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 })
const log = (...args) => console.log(new Date().toISOString().slice(11, 19), ...args)
page.on('console', (m) => { if (m.type() === 'error') log('[console.error]', m.text().slice(0, 300)) })
page.on('pageerror', (e) => log('[pageerror]', e.message.slice(0, 300)))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

try {
  await page.goto('http://127.0.0.1:5173/#/results', { waitUntil: 'networkidle0', timeout: 60000 })
  await sleep(500)
  const injected = await page.evaluate((json) => {
    const store = window.__apexStore
    if (!store) return false
    store.getState().setResult(JSON.parse(json))
    return true
  }, fixture)
  log('injected:', injected)
  await sleep(1400)
  await page.screenshot({ path: 'shots/results-10lap.png', fullPage: true })
  const r = await page.evaluate(() => {
    const txt = document.body.innerText
    return {
      classification: txt.includes('FINAL CLASSIFICATION'),
      weather: (txt.match(/LATE RAIN|DRY|MIXED SHOWERS/i) || ['?'])[0],
      charts: document.querySelectorAll('svg.recharts-surface').length,
      height: Math.round(document.body.getBoundingClientRect().height),
      playerRow: (txt.match(/Elio Varga[\s\S]{0,80}/) || ['?'])[0].replace(/\s+/g, ' ').slice(0, 100),
    }
  })
  log(JSON.stringify(r, null, 1))
} catch (e) {
  log('FAILED', e.message)
} finally {
  await browser.close()
}
