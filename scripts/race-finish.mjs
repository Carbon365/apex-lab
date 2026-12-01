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
  if (m.type() === 'error') log('[console.error]', m.text().slice(0, 300))
})
page.on('pageerror', (e) => log('[pageerror]', e.message.slice(0, 300)))
page.on('error', (e) => log('[page CRASH]', e.message))

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const bodyText = () => page.evaluate(() => document.body.innerText.toUpperCase())
const clickText = async (text) => {
  return page.evaluate((needle) => {
    const els = [...document.querySelectorAll('button')]
    const el = els.find((b) => (b.textContent || '').replace(/\s+/g, ' ').toLowerCase().includes(needle.toLowerCase()))
    if (el) { el.click(); return true }
    return false
  }, text)
}

try {
  // Dev-only 1-lap override keeps the run inside the headless browser lifetime budget.
  await page.goto('http://127.0.0.1:5173/?laps=1#/race', { waitUntil: 'networkidle0', timeout: 60000 })
  await page.evaluate(() => document.fonts.ready)
  await sleep(500)
  await clickText('Initiate start')
  await sleep(4800)
  log('clicking 10x:', await clickText('10×'))
  let finished = false
  for (let i = 0; i < 30; i++) {
    await sleep(500)
    let txt = ''
    try {
      txt = await bodyText()
    } catch (e) {
      log('poll failed at', i, e.message.slice(0, 120))
      break
    }
    if (txt.includes('CHEQUERED FLAG')) { finished = true; log('finished polling at ~', ((i + 1) * 0.5).toFixed(1), 's'); break }
  }
  log('finish overlay:', finished)
  if (finished) {
    await page.screenshot({ path: 'shots/race-finish.png' })
    const clickAnalysis = await clickText('View analysis')
    log('clicked View analysis:', clickAnalysis)
    await sleep(1200)
    await page.screenshot({ path: 'shots/results.png', fullPage: true })
    const r = await page.evaluate(() => {
      const txt = document.body.innerText
      return {
        hasClassification: txt.includes('FINAL CLASSIFICATION'),
        heading: (txt.match(/(POST-RACE ANALYSIS|RACE ANALYSIS)/) || ['?'])[0],
        svgCount: document.querySelectorAll('svg.recharts-surface').length,
        bodyHeight: Math.round(document.body.getBoundingClientRect().height),
      }
    })
    log(JSON.stringify(r))
  }
} catch (e) {
  log('FAILED', e.message)
} finally {
  await browser.close()
}
