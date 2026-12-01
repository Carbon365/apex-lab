import puppeteer from 'puppeteer-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', headless: 'new', args: ['--hide-scrollbars'] })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
const out = {}
for (const [w, h] of [[1920, 1080], [1440, 900], [1280, 800]]) {
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 })
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle0' })
  await sleep(700)
  const home = await page.evaluate(async () => {
    await document.fonts.ready
    const cta = [...document.querySelectorAll('section a')].find(n => (n.textContent || '').includes('开始比赛'))
    const r = cta?.getBoundingClientRect()
    const nav = document.querySelector('header nav')
    return {
      overflowX: document.documentElement.scrollWidth > innerWidth,
      ctaAboveFold: r ? r.top >= 0 && r.bottom <= innerHeight : false,
      navLinks: nav ? [...nav.querySelectorAll('a')].length : 0,
      navIcons: nav ? [...nav.querySelectorAll('a')].filter(a => a.querySelector('svg')).length : 0,
      font: document.fonts.check('16px "Noto Sans SC Variable"', '比赛'),
    }
  })
  await page.screenshot({ path: `qa-final/tier-home-${w}.png` })
  await page.evaluate(() => { const a = [...document.querySelectorAll('section a')].find(n => (n.textContent || '').includes('开始比赛')); a?.click() })
  await sleep(600)
  for (let i = 0; i < 3; i++) { await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').includes('下一步')); b?.click() }); await sleep(400) }
  const step4 = await page.evaluate(() => {
    const bar = [...document.querySelectorAll('button')].find(n => (n.textContent || '').trim() === '开始比赛')
    const r = bar?.getBoundingClientRect()
    return { startVisible: r ? r.top >= 0 && r.bottom <= innerHeight : false, overflowX: document.documentElement.scrollWidth > innerWidth }
  })
  await page.screenshot({ path: `qa-final/tier-step4-${w}.png` })
  out[`${w}x${h}`] = { home, step4 }
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle0' })
}
console.log(JSON.stringify({ out, errors }, null, 2))
await browser.close()
