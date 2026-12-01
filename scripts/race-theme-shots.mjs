import puppeteer from 'puppeteer-core'

const theme = process.argv[2] || 'dark'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
await page.evaluateOnNewDocument((mode) => {
  try {
    const raw = localStorage.getItem('apex-lab-settings-v1')
    const parsed = raw ? JSON.parse(raw) : { state: {}, version: 3 }
    parsed.state = { ...parsed.state, theme: mode }
    parsed.version = 3
    localStorage.setItem('apex-lab-settings-v1', JSON.stringify(parsed))
  } catch {}
}, theme)
const errors = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push(e.message))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const hasText = (t) => page.evaluate((needle) => document.body.innerText.includes(needle), t)
const clickText = (text) => page.evaluate((needle) => {
  const el = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').replace(/\s+/g, ' ').toLowerCase().includes(needle.toLowerCase()))
  if (el) { el.click(); return true }
  return false
}, text)

try {
  await page.goto('http://127.0.0.1:5174/#/race?laps=2', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForSelector('#root > *', { timeout: 30000 })
  await page.evaluate(() => document.fonts.ready)
  await sleep(900)
  console.log('theme', await page.evaluate(() => document.documentElement.dataset.theme))
  await page.screenshot({ path: `shots/race-${theme}-grid.png` })

  await clickText('Initiate start')
  await sleep(5600)
  await clickText('10×')
  await sleep(1400)
  await page.screenshot({ path: `shots/race-${theme}-live.png` })

  let finished = false
  for (let i = 0; i < 60; i++) {
    await sleep(700)
    if (await hasText('Chequered flag')) { finished = true; break }
  }
  console.log('finished', finished)
  await sleep(500)
  await page.screenshot({ path: `shots/race-${theme}-finish.png` })

  const went = await clickText('View analysis')
  console.log('view analysis clicked', went)
  await sleep(1200)
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 700) {
      window.scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 80))
    }
    window.scrollTo(0, 0)
  })
  await sleep(700)
  await page.screenshot({ path: `shots/results-${theme}.png`, fullPage: true })
  const url = await page.evaluate(() => location.hash)
  console.log('results url', url, 'docW', await page.evaluate(() => document.documentElement.scrollWidth))
} catch (e) {
  console.error('FAILED', e.message)
} finally {
  if (errors.length) console.log(errors.slice(0, 10).join('\n'))
  await browser.close()
}
