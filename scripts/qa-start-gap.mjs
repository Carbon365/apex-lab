import puppeteer from 'puppeteer-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', headless: 'new', defaultViewport: { width: 1440, height: 900 }, args: ['--hide-scrollbars'] })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
await page.goto('http://127.0.0.1:4173/#/setup', { waitUntil: 'networkidle0' })
await sleep(700)
for (let i = 0; i < 3; i++) { await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').includes('下一步')); b?.click() }); await sleep(450) }
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').trim() === '开始比赛'); b?.click() })
await sleep(800)
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').includes('启动发车')); b?.click() })
await sleep(6200)
const state = await page.evaluate(() => {
  const rows = [...document.querySelectorAll('table tr, [class*="grid"] > div')]
  const t = document.body.innerText
  const lap = t.match(/\+\d+ LAPS?/)
  const clock = t.match(/(\d+):(\d{2})/)
  return { lap: lap?.[0] ?? null, clock: clock?.[0] ?? null, sample: t.split('\n').slice(0, 40).join(' | ') }
})
console.log(JSON.stringify({ state, errors }, null, 2))
await page.screenshot({ path: 'qa-final/fix-race-start.png' })
await sleep(5000)
const later = await page.evaluate(() => (document.body.innerText.match(/\+\d+ LAPS?/) || [])[0] ?? null)
console.log('lap-gap after +5s', later)
await browser.close()
