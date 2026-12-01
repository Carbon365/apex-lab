import puppeteer from 'puppeteer-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', headless: 'new', defaultViewport: { width: 1440, height: 960 }, args: ['--hide-scrollbars'] })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
page.on('framenavigated', (f) => { if (f === page.mainFrame()) console.log('NAV', f.url()) })
await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle0' })
await sleep(600)
await page.evaluate(() => { const a = [...document.querySelectorAll('a,button')].find(n => (n.textContent || '').includes('开始比赛')); a?.click() })
await sleep(800)
for (let i = 0; i < 3; i++) {
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').trim() === '下一步'); b?.click() })
  await sleep(450)
}
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').trim() === '开始比赛'); b?.click() })
await sleep(900)
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').includes('启动发车')); b?.click() })
await sleep(700)
const speeds = await page.evaluate(() => [...document.querySelectorAll('button')].map(b => (b.textContent || '').trim()).filter(t => /×$/.test(t)))
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').trim() === '10×'); b?.click() })
await sleep(300)
const boxCall = await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').includes('本圈进站'))
  if (b) { b.click(); return true }
  return false
})
let entered = false
const pollStart = Date.now()
while (Date.now() - pollStart < 40000) {
  await sleep(120)
  try { entered = await page.evaluate(() => document.body.innerText.includes('进站中')) } catch (e) { console.log('poll-error', String(e).slice(0, 120), page.url()); continue }
  if (entered) break
}
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').trim() === '1×'); b?.click() })
await sleep(300)
await page.screenshot({ path: 'qa-pit/race-in-1.png' })
const first = await page.evaluate(() => ({
  text: (document.body.innerText.match(/进站中[^\n]*/) || [])[0] ?? null,
  hash: location.hash,
  speed: [...document.querySelectorAll('button')].filter(b => b.className.includes('bg-red')).map(b => (b.textContent || '').trim()),
}))
await sleep(4200)
await page.screenshot({ path: 'qa-pit/race-in-2.png' })
await sleep(6000)
await page.screenshot({ path: 'qa-pit/race-in-3.png' })
let exited = false
const exitStart = Date.now()
while (Date.now() - exitStart < 20000) {
  await sleep(200)
  exited = !(await page.evaluate(() => document.body.innerText.includes('进站中')))
  if (exited) break
}
await sleep(900)
await page.screenshot({ path: 'qa-pit/race-out.png' })
const final = await page.evaluate(() => ({
  hasPit: document.body.innerText.includes('进站中'),
  pitStops: (document.body.innerText.match(/进站\s*\d+/g) || []).slice(0, 5),
  events: [...document.querySelectorAll('div')].map(d => d.textContent || '').filter(t => t.includes('rejoins') || t.includes('换胎') || t.includes('出站')).slice(-4),
}))
console.log(JSON.stringify({ speeds, boxCall, entered, first, exited, final, errors }, null, 2))
await browser.close()
