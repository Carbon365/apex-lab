import puppeteer from 'puppeteer-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', headless: 'new', defaultViewport: { width: 1440, height: 960 }, args: ['--hide-scrollbars'] })
const page = await browser.newPage()
page.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0,300)))
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0,300)) })
page.on('error', (e) => console.log('CRASH', String(e)))
await page.goto('http://127.0.0.1:5173/#/race', { waitUntil: 'networkidle0' })
await sleep(400)
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').includes('启动发车')); b?.click() })
for (let i = 0; i < 8; i++) {
  await sleep(1000)
  try {
    const s = await page.evaluate(() => ({ hash: location.hash, body: document.body.innerText.slice(0, 40), cars: document.querySelectorAll('svg circle').length }))
    console.log(i, JSON.stringify(s))
  } catch (e) { console.log(i, 'EVAL FAIL', String(e).slice(0, 120)); break }
}
await page.screenshot({ path: 'qa-pit/race-simple.png' }).catch(e => console.log('shot fail', String(e).slice(0,120)))
await browser.close()
