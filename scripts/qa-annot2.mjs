import puppeteer from 'puppeteer-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', headless: 'new', defaultViewport: { width: 1440, height: 960 }, args: ['--hide-scrollbars'] })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

// Garage: change rear wing to a non-baseline value
await page.goto('http://127.0.0.1:5173/#/garage', { waitUntil: 'networkidle0' })
await sleep(700)
await page.evaluate(() => window.__apexStore.getState().setPart('rearWing', 74))
await sleep(400)
const note = await page.evaluate(() => {
  const el = [...document.querySelectorAll('span')].find((n) => n.textContent.includes('较均衡') && n.children.length === 0)
  if (el) el.scrollIntoView({ block: 'center' })
  return el ? el.textContent.trim() : null
})
await page.mouse.move(20, 300)
await sleep(500)
await page.screenshot({ path: 'qa-hover/note-garage2.png' })

// What If: run and capture verdict in dark then light
await page.goto('http://127.0.0.1:5173/#/what-if', { waitUntil: 'networkidle0' })
await sleep(700)
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('运行双模拟'))
  b && b.click()
})
let verdict = null
for (let i = 0; i < 40; i++) {
  await sleep(500)
  verdict = await page.evaluate(() => {
    const el = [...document.querySelectorAll('p')].find((n) => /P\d+ → P\d+|P\d+ 不变/.test(n.textContent))
    return el ? el.textContent.trim() : null
  })
  if (verdict) break
}
await sleep(500)
const noteText = await page.evaluate(() => {
  const el = [...document.querySelectorAll('div')].find((n) => n.children.length === 1 && /圈速|尾速/.test(n.textContent))
  if (el) el.scrollIntoView({ block: 'center' })
  return el ? el.textContent.trim() : null
})
await sleep(500)
await page.screenshot({ path: 'qa-hover/note-verdict-dark.png' })
await page.evaluate(() => window.__apexStore.getState().setTheme('light'))
await sleep(500)
await page.screenshot({ path: 'qa-hover/note-verdict-light.png' })
await page.evaluate(() => {
  window.__apexStore.getState().setTheme('dark')
  window.__apexStore.getState().applyPreset('balanced')
})
console.log(JSON.stringify({ note, verdict, noteText, errors }, null, 2))
await browser.close()
