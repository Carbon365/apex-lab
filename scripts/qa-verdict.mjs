import puppeteer from 'puppeteer-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', headless: 'new', defaultViewport: { width: 1440, height: 960 }, args: ['--hide-scrollbars'] })
const page = await browser.newPage()
await page.goto('http://127.0.0.1:5173/#/what-if', { waitUntil: 'networkidle0' })
await sleep(700)
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('运行双模拟'))
  b && b.click()
})
for (let i = 0; i < 40; i++) {
  await sleep(500)
  const ok = await page.evaluate(() => [...document.querySelectorAll('p')].some((n) => /P\d+ → P\d+/.test(n.textContent)))
  if (ok) break
}
await sleep(400)
await page.evaluate(() => {
  const labels = [...document.querySelectorAll('div')].filter((n) => n.textContent.trim() === '结论' && n.children.length === 0)
  const label = labels[0]
  if (label) label.scrollIntoView({ block: 'center' })
})
await sleep(500)
await page.screenshot({ path: 'qa-hover/note-verdict-dark2.png' })
await page.evaluate(() => window.__apexStore.getState().setTheme('light'))
await sleep(600)
await page.screenshot({ path: 'qa-hover/note-verdict-light2.png' })
await page.evaluate(() => window.__apexStore.getState().setTheme('dark'))
await browser.close()
