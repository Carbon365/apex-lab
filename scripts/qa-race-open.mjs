import puppeteer from 'puppeteer-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', headless: 'new', defaultViewport: { width: 1440, height: 960 }, args: ['--hide-scrollbars'] })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)); console.log('PAGEERROR', String(e)) })
page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('CONSOLE', m.text()) } })
page.on('error', (e) => console.log('CRASH', String(e)))
await page.goto('http://127.0.0.1:5173/#/race', { waitUntil: 'domcontentloaded' })
await sleep(2500)
console.log('url', page.url(), 'title', await page.title().catch(e => 'ERR ' + String(e).slice(0,80)))
await page.screenshot({ path: 'qa-pit/race-direct.png' }).catch(e => console.log('shot err', String(e).slice(0,100)))
console.log(JSON.stringify({ errors }, null, 2))
await browser.close()
