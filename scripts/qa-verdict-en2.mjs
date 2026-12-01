import puppeteer from 'puppeteer-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  defaultViewport: { width: 1440, height: 960 },
  args: ['--hide-scrollbars'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)))
await page.goto('http://127.0.0.1:5173/#/what-if', { waitUntil: 'networkidle0' })
await sleep(600)
await page.evaluate(() => window.__apexStore.getState().setLang('en'))
await sleep(500)
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => /Run dual simulation|运行双模拟/.test(x.textContent))
  b && b.click()
})
for (let i = 0; i < 50; i++) {
  await sleep(500)
  const ok = await page.evaluate(() => [...document.querySelectorAll('p')].some((n) => /P\d+ → P\d+/.test(n.textContent)))
  if (ok) break
}
await sleep(500)
const out = await page.evaluate(() => {
  const notes = [...document.querySelectorAll('.font-note')].map((n) => n.textContent.trim())
  return { notes, cjk: [...new Set(document.body.innerText.match(/[\u4e00-\u9fff]+/g) || [])].filter((s) => s !== '中文') }
})
await page.evaluate(() => {
  const labels = [...document.querySelectorAll('div')].filter((n) => /^(VERDICT|结论)$/.test(n.textContent.trim()) && n.children.length === 0)
  labels[0]?.scrollIntoView({ block: 'center' })
})
await sleep(400)
await page.screenshot({ path: 'shots/en-whatif-verdict.png' })
console.log(JSON.stringify({ ...out, errors }, null, 1))
await browser.close()
