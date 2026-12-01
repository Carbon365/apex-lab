import puppeteer from 'puppeteer-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  defaultViewport: { width: 1440, height: 960 },
  args: ["--no-sandbox", "--disable-component-update", "--disable-background-networking", "--no-default-browser-check"],
})
browser.on('disconnected', () => console.log('DISCONNECTED'))
const page = await browser.newPage()
await page.goto('http://127.0.0.1:4173/#/', { waitUntil: 'networkidle0' })
for (let i = 0; i <= 12; i++) {
  await sleep(5000)
  try {
    const ok = await page.evaluate(() => document.title)
    console.log('t+' + i * 5, 'title', ok)
  } catch (e) {
    console.log('eval fail', i * 5, e.message.slice(0, 60))
    break
  }
}
try { await browser.close() } catch {}
