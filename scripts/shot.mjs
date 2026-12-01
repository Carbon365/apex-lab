import puppeteer from 'puppeteer-core'

const url = process.argv[2] || 'http://127.0.0.1:5173/'
const out = process.argv[3] || 'shots/page.png'
const width = Number(process.argv[4] || 1440)
const height = Number(process.argv[5] || 1000)
const fullPage = process.argv[6] !== 'viewport'

const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'],
})
const page = await browser.newPage()
await page.setViewport({ width, height, deviceScaleFactor: 1 })
const errors = []
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') {
    errors.push(`[${m.type()}] ${m.text()}`)
  }
})
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`))
try {
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 })
  await page.evaluate(() => document.fonts.ready)
  await new Promise((r) => setTimeout(r, 1600))
  await page.screenshot({ path: out, fullPage })
  console.log(`saved ${out} (${width}x${height}${fullPage ? ', full' : ''})`)
} catch (e) {
  console.error('FAILED', e.message)
} finally {
  if (errors.length) console.log(errors.slice(0, 20).join('\n'))
  await browser.close()
}
