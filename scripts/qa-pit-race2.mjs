import puppeteer from 'puppeteer-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', headless: 'new', defaultViewport: { width: 1440, height: 960 }, args: ['--hide-scrollbars'] })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)); console.log('PAGEERROR', String(e).slice(0, 300)) })
page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('CONSOLE', m.text().slice(0, 300)) } })
page.on('error', (e) => console.log('CRASH', String(e)))
await page.goto('http://127.0.0.1:5173/#/race', { waitUntil: 'networkidle0' })
await sleep(500)
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').includes('启动发车')); b?.click() })
await sleep(900)
await page.screenshot({ path: 'qa-pit/race-live.png' })
const speedClicked = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').trim() === '10×'); if (b) { b.click(); return true } return false })
await sleep(300)
const boxCall = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').includes('本圈进站')); if (b) { b.click(); return true } return false })
let entered = false
const start = Date.now()
while (Date.now() - start < 30000) {
  await sleep(120)
  try { entered = await page.evaluate(() => document.body.innerText.includes('进站中')) } catch (e) { console.log('poll err', String(e).slice(0,100)); break }
  if (entered) break
}
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').trim() === '1×'); b?.click() })
await sleep(400)
await page.screenshot({ path: 'qa-pit/race-in-1.png' })
const state1 = await page.evaluate(() => ({ text: (document.body.innerText.match(/进站中[^\n]*/) || [])[0] ?? null, url: location.hash }))
await sleep(4200)
await page.screenshot({ path: 'qa-pit/race-in-2.png' })
await sleep(6000)
await page.screenshot({ path: 'qa-pit/race-in-3.png' })
let exited = false
const exitStart = Date.now()
while (Date.now() - exitStart < 25000) {
  await sleep(200)
  try { exited = !(await page.evaluate(() => document.body.innerText.includes('进站中'))) } catch (e) { console.log('exit err', String(e).slice(0,100)); break }
  if (exited) break
}
await sleep(1200)
await page.screenshot({ path: 'qa-pit/race-out.png' })
const final = await page.evaluate(() => ({
  hasPit: document.body.innerText.includes('进站中'),
  events: [...document.querySelectorAll('div')].map(d => d.textContent || '').filter(t => t.includes('出站') || t.includes('换胎')).slice(-6),
}))
console.log(JSON.stringify({ speedClicked, boxCall, entered, state1, exited, final, errors }, null, 2))
await browser.close()
