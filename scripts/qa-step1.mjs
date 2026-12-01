import puppeteer from 'puppeteer-core'

const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  defaultViewport: { width: 1280, height: 800 },
  args: ['--hide-scrollbars'],
})
const page = await browser.newPage()
for (const [w, h] of [
  [1280, 800],
  [1440, 900],
]) {
  await page.setViewport({ width: w, height: h })
  await page.goto('http://127.0.0.1:5173/#/', { waitUntil: 'networkidle2' })
  await new Promise((r) => setTimeout(r, 700))
  await page.evaluate(() => {
    const a = [...document.querySelectorAll('section a')].find((n) => (n.textContent || '').includes('开始比赛'))
    a?.click()
  })
  await new Promise((r) => setTimeout(r, 800))
  await page.screenshot({ path: `qa-final/setup-1-${w}-fresh.png` })
}
await browser.close()
