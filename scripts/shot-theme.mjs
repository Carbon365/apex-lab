import puppeteer from 'puppeteer-core'

const [url, out, widthArg, heightArg, theme = 'dark', full = 'full'] = process.argv.slice(2)
const width = Number(widthArg || 1440)
const height = Number(heightArg || 1000)

const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'],
})
const page = await browser.newPage()
await page.setViewport({ width, height, deviceScaleFactor: 1 })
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
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ${m.text()}`)
})
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`))
try {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForSelector('#root > *', { timeout: 30000 })
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 700) {
      window.scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 90))
    }
    window.scrollTo(0, 0)
  })
  await new Promise((r) => setTimeout(r, 1200))
  const info = await page.evaluate(() => ({
    theme: document.documentElement.dataset.theme,
    fonts: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family).slice(0, 8),
    docW: document.documentElement.scrollWidth,
    winW: window.innerWidth,
  }))
  await page.screenshot({ path: out, fullPage: full !== 'viewport' })
  console.log(`saved ${out} [${theme}]`, JSON.stringify(info))
} catch (e) {
  console.error('FAILED', e.message)
} finally {
  if (errors.length) console.log(errors.slice(0, 20).join('\n'))
  await browser.close()
}
