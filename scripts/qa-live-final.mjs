import puppeteer from 'puppeteer-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', headless: 'new', defaultViewport: { width: 1440, height: 900 }, args: ['--hide-scrollbars'] })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
await page.goto('https://apex-lab-o2vxerxn8kg.qoder.zone/', { waitUntil: 'networkidle0', timeout: 60000 })
await sleep(900)
const home = await page.evaluate(async () => {
  await document.fonts.ready
  return { lang: document.documentElement.lang, font: document.fonts.check('16px "Noto Sans SC Variable"', '比赛'), cta: document.body.innerText.includes('开始比赛') }
})
await page.evaluate(() => { const a = [...document.querySelectorAll('section a')].find(n => (n.textContent || '').includes('开始比赛')); a?.click() })
await sleep(700)
for (let i = 0; i < 3; i++) { await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').includes('下一步')); b?.click() }); await sleep(450) }
const step4 = await page.evaluate(() => {
  const rows = [...document.querySelectorAll('div')]
  const weatherRow = rows.find(d => d.className.includes('justify-between') && d.textContent.includes('天气') && d.textContent.includes('全程干地'))
  return { weatherLabel: weatherRow ? weatherRow.textContent.trim() : null, duplicateRow: rows.some(d => d.textContent.trim() === '全程干地全程干地'), startBtn: [...document.querySelectorAll('button')].some(b => (b.textContent || '').trim() === '开始比赛') }
})
await page.screenshot({ path: 'qa-final/live-final-step4.png' })
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').trim() === '开始比赛'); b?.click() })
await sleep(800)
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').includes('启动发车')); b?.click() })
await sleep(6300)
const race = await page.evaluate(() => {
  const t = document.body.innerText
  return { hash: location.hash, live: t.includes('直播'), lapBadge: (t.match(/\+\d+ LAPS?/) || [])[0] ?? null, clock: t.match(/\d+:\d{2}/)?.[0] ?? null }
})
await page.screenshot({ path: 'qa-final/live-final-race.png' })
console.log(JSON.stringify({ home, step4, race, errors }, null, 2))
await browser.close()
