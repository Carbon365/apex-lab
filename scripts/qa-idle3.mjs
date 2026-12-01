import puppeteer from 'puppeteer-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  defaultViewport: { width: 1440, height: 960 },
  args: ['--no-sandbox'],
})
browser.on('disconnected', () => console.log('DISCONNECTED'))
const page = await browser.newPage()
await page.goto('http://127.0.0.1:4173/#/sources', { waitUntil: 'networkidle0' })
for (let i = 0; i <= 10; i++) {
  await sleep(4000)
  try {
    console.log('t+' + i * 4, await page.evaluate(() => document.title))
  } catch (e) {
    console.log('fail', i, e.message.slice(0, 60)); break
  }
}
console.log('--- now about:blank ---')
const page2 = await browser.newPage()
try {
  await page2.goto('about:blank')
  for (let i = 0; i <= 6; i++) {
    await sleep(4000)
    console.log('blank t+' + i * 4, await page2.evaluate(() => 1 + 1))
  }
} catch (e) {
  console.log('blank fail', e.message.slice(0, 60))
}
try { await browser.close() } catch {}
