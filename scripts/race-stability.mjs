import puppeteer from 'puppeteer-core'

const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
const log = (...args) => console.log(new Date().toISOString().slice(11, 19), ...args)
page.on('console', (m) => {
  if (m.type() === 'error') log('[console.error]', m.text().slice(0, 200))
})
page.on('pageerror', (e) => log('[pageerror]', e.message.slice(0, 200)))
page.on('error', (e) => log('[PAGE CRASH]', e.message))
browser.on('disconnected', () => log('[BROWSER DISCONNECTED]'))

const speed = process.argv[2] || '10×'
const polls = Number(process.argv[3] || 25)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const clickText = async (text) =>
  page.evaluate((needle) => {
    const els = [...document.querySelectorAll('button')]
    const el = els.find((b) => (b.textContent || '').replace(/\s+/g, ' ').toLowerCase().includes(needle))
    if (el) { el.click(); return true }
    return false
  }, text)

try {
  await page.goto('http://127.0.0.1:5173/#/race', { waitUntil: 'networkidle0', timeout: 60000 })
  await sleep(600)
  await clickText('initiate start')
  await sleep(5100)
  log(`click ${speed}:`, await clickText(speed))
  for (let i = 0; i < polls; i++) {
    await sleep(2000)
    try {
      const m = await page.metrics()
      const s = await page.evaluate(() => {
        const t = document.body.innerText.toUpperCase()
        return {
          lap: (t.match(/LAP\s+(\d+)\s*\/\s*(\d+)/) || [])[0] || '?',
          nodes: document.querySelectorAll('*').length,
          svgs: document.querySelectorAll('svg').length,
          status: t.includes('CHEQUERED FLAG') ? 'finished' : 'racing',
        }
      })
      log(
        `t=${(i + 1) * 2}s heap=${(m.JSHeapUsedSize / 1048576).toFixed(1)}MB nodes=${s.nodes} svgs=${s.svgs} ${s.lap} ${s.status}`,
      )
      if (s.status === 'finished') { log('FINISHED OK'); break }
    } catch (e) {
      log('poll failed at', i, e.message.slice(0, 140))
      break
    }
  }
} catch (e) {
  log('FAILED', e.message)
} finally {
  try { await browser.close() } catch {}
}
