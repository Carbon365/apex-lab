import puppeteer from 'puppeteer-core'

const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  defaultViewport: { width: 1920, height: 1080 },
  args: ['--hide-scrollbars'],
})
const page = await browser.newPage()
await page.goto('http://127.0.0.1:5173/#/', { waitUntil: 'networkidle2' })
await new Promise((r) => setTimeout(r, 800))
await page.screenshot({ path: 'qa-final/home-1920-v2.png' })

await page.goto('http://127.0.0.1:5173/#/setup?step=4', { waitUntil: 'networkidle2' })
await new Promise((r) => setTimeout(r, 700))
await page.screenshot({ path: 'qa-final/setup-4-1920-v2.png' })

await page.setViewport({ width: 1280, height: 800 })
await page.goto('http://127.0.0.1:5173/#/setup', { waitUntil: 'networkidle2' })
await new Promise((r) => setTimeout(r, 700))
await page.screenshot({ path: 'qa-final/setup-1-1280.png' })

await page.setViewport({ width: 1440, height: 900 })
await page.goto('http://127.0.0.1:5173/#/', { waitUntil: 'networkidle2' })
await new Promise((r) => setTimeout(r, 700))
await page.screenshot({ path: 'qa-final/home-1440-v2.png' })
await browser.close()
