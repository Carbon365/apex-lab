import puppeteer from 'puppeteer-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', headless: 'new', defaultViewport: { width: 1440, height: 960 }, args: ['--hide-scrollbars'] })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
for (const id of ['monaco', 'monza', 'silverstone', 'shanghai', 'suzuka', 'spa']) {
  await page.goto(`http://127.0.0.1:5173/#/circuits/${id}`, { waitUntil: 'networkidle0' })
  await sleep(600)
  await page.screenshot({ path: `qa-pit/detail-${id}.png` })
}
await page.evaluate(() => {
  const raw = localStorage.getItem('apex-lab-settings-v1')
  const data = raw ? JSON.parse(raw) : { state: {}, version: 6 }
  data.state = { ...(data.state || {}), theme: 'light' }
  localStorage.setItem('apex-lab-settings-v1', JSON.stringify(data))
})
await page.goto('http://127.0.0.1:5173/#/circuits/monaco', { waitUntil: 'networkidle0' })
await page.reload({ waitUntil: 'networkidle0' })
await sleep(600)
await page.screenshot({ path: 'qa-pit/detail-monaco-light.png' })
console.log(JSON.stringify({ errors }, null, 2))
await browser.close()
