import puppeteer from 'puppeteer-core'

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
const clickText = (text) => page.evaluate((needle) => {
  const el = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').replace(/\s+/g, ' ').toLowerCase().includes(needle.toLowerCase()))
  if (el) { el.click(); return true }
  return false
}, text)

try {
  await page.goto('http://127.0.0.1:5173/#/what-if', { waitUntil: 'networkidle0', timeout: 60000 })
  await page.evaluate(() => document.fonts.ready)
  await sleep(900)
  await page.screenshot({ path: 'shots/whatif.png' })
  log('clicked run:', await clickText('Run dual simulation'))
  let done = false
  for (let i = 0; i < 40; i++) {
    await sleep(300)
    const txt = await page.evaluate(() => document.body.innerText.toUpperCase())
    if (txt.includes('MEASURED, NOT MODELLED BY HAND')) { done = true; log('results at ~', ((i + 1) * 0.3).toFixed(1), 's'); break }
  }
  log('dual results:', done)
  await page.screenshot({ path: 'shots/whatif-results.png', fullPage: true })
  const r = await page.evaluate(() => {
    const txt = document.body.innerText
    const verdict = txt.match(/Timeline B changes[\s\S]{0,400}/)
    return {
      verdict: verdict ? verdict[0].replace(/\s+/g, ' ').slice(0, 320) : null,
      charts: document.querySelectorAll('svg.recharts-surface').length,
      height: Math.round(document.body.getBoundingClientRect().height),
      hasBaseline: txt.includes('TIMELINE A'),
      hasVariant: txt.includes('TIMELINE B'),
    }
  })
  log(JSON.stringify(r, null, 1))
} catch (e) {
  log('FAILED', e.message)
} finally {
  await browser.close()
}
