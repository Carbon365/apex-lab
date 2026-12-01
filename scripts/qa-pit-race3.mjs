import puppeteer from 'puppeteer-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', headless: 'new', defaultViewport: { width: 1440, height: 960 }, args: ['--hide-scrollbars'] })
const page = await browser.newPage()
page.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 400)))
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 400)) })
page.on('error', (e) => console.log('CRASH', String(e)))
await page.goto('http://127.0.0.1:5173/#/race', { waitUntil: 'networkidle0' })
await sleep(400)
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').includes('启动发车')); b?.click() })
await sleep(4600)
const speedClicked = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').trim() === '10×'); if (b && !b.disabled) { b.click(); return true } return false })
await sleep(300)
const boxCall = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').includes('本圈进站')); if (b && !b.disabled) { b.click(); return true } return false })
console.log('speed', speedClicked, 'box', boxCall)
let entered = false
const start = Date.now()
while (Date.now() - start < 30000) {
  await sleep(150)
  try {
    const s = await page.evaluate(() => ({ pit: document.body.innerText.includes('进站中'), clock: (document.body.innerText.match(/比赛时间\n([\d:]+)/) || [])[1] || null }))
    if (s.pit) { entered = true; break }
    if (Date.now() - start > 2000 && Date.now() % 3 === 0) console.log('waiting', JSON.stringify(s))
  } catch (e) { console.log('poll err', String(e).slice(0, 140)); break }
}
console.log('entered', entered)
if (entered) {
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').trim() === '1×'); b?.click() })
  await sleep(300)
  await page.screenshot({ path: 'qa-pit/race-in-1.png' })
  const state1 = await page.evaluate(() => ({ text: (document.body.innerText.match(/进站中[^\n]*/) || [])[0] ?? null }))
  await sleep(4200)
  await page.screenshot({ path: 'qa-pit/race-in-2.png' })
  await sleep(5500)
  await page.screenshot({ path: 'qa-pit/race-in-3.png' })
  let exited = false
  const exitStart = Date.now()
  while (Date.now() - exitStart < 25000) {
    await sleep(200)
    try { exited = !(await page.evaluate(() => document.body.innerText.includes('进站中'))) } catch (e) { console.log('exit err', String(e).slice(0, 120)); break }
    if (exited) break
  }
  await sleep(1200)
  await page.screenshot({ path: 'qa-pit/race-out.png' })
  console.log('exited', exited, JSON.stringify(state1))
}
await browser.close()
