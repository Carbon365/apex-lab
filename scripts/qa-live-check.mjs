import puppeteer from 'puppeteer-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: false,
  defaultViewport: { width: 1440, height: 960 },
  args: ['--no-sandbox', '--window-position=-3200,-3200', '--window-size=1460,1040'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e).slice(0, 150)))
const url = 'https://apex-lab-o2vxerxn8kg.qoder.zone/'
await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 })
await sleep(1200)
const home = await page.evaluate(async () => {
  await document.fonts.ready
  return {
    title: document.title,
    lang: document.documentElement.lang,
    nav: document.querySelectorAll('header nav a').length,
    marker: document.fonts.check('16px "Permanent Marker"'),
    overflow: document.documentElement.scrollWidth - innerWidth,
  }
})
await page.screenshot({ path: 'shots/live-home.png' })
await page.goto(url + '#/drivers', { waitUntil: 'networkidle0' })
await sleep(1000)
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => /模式|mode/i.test(x.getAttribute('aria-label') || ''))
  b?.click()
})
await sleep(600)
await page.screenshot({ path: 'shots/live-drivers-light.png' })
console.log(JSON.stringify({ home, errors }))
await browser.close()
