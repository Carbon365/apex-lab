import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({ executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
const errors = []
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', e => errors.push(String(e)))
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' })
await new Promise(r => setTimeout(r, 900))
const font = await page.evaluate(async () => {
  await document.fonts.ready
  const el = [...document.querySelectorAll('body *')].find(e => /[\u4e00-\u9fff]/.test(e.textContent || '') && e.children.length === 0)
  const cs = el ? getComputedStyle(el).fontFamily : ''
  const checks = {}
  for (const s of ['中', '比赛', '赛道', '遥测', '策略', '首页']) checks[s] = document.fonts.check('16px "Noto Sans SC Variable"', s)
  const loaded = [...document.fonts].map(f => ({ family: f.family, weight: f.weight, status: f.status }))
  return { sample: el?.textContent?.slice(0, 20), fontFamily: cs, checks, loaded }
})
console.log(JSON.stringify({ font, errors }, null, 2))
await page.screenshot({ path: 'qa-final/font-home-1440.png' })
await page.goto('http://localhost:4173/#/setup', { waitUntil: 'networkidle0' })
await new Promise(r => setTimeout(r, 800))
await page.screenshot({ path: 'qa-final/font-setup-1440.png' })
await page.goto('http://localhost:4173/#/drivers', { waitUntil: 'networkidle0' })
await new Promise(r => setTimeout(r, 900))
await page.screenshot({ path: 'qa-final/font-drivers-1440.png' })
const navFont = await page.evaluate(async () => {
  await document.fonts.ready
  const imgs = [...document.querySelectorAll('img')].map(i => ({ src: i.currentSrc.split('/').pop(), w: i.naturalWidth, h: i.naturalHeight, complete: i.complete })).filter(i => i.src.endsWith('.jpg'))
  return imgs.slice(0, 4)
})
console.log(JSON.stringify({ navFont }))
await browser.close()
