import puppeteer from 'puppeteer-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', headless: 'new', defaultViewport: { width: 1440, height: 900 }, args: ['--hide-scrollbars'] })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
const base = 'https://apex-lab-o2vxerxn8kg.qoder.zone/'
const t0 = Date.now()
await page.goto(base, { waitUntil: 'networkidle0', timeout: 60000 })
await sleep(900)
const home = await page.evaluate(async () => {
  await document.fonts.ready
  const cta = [...document.querySelectorAll('a,button')].find(n => (n.textContent || '').includes('开始比赛'))
  const r = cta?.getBoundingClientRect()
  const img = document.querySelector('img[src*="drivers/"]')
  return {
    lang: document.documentElement.lang,
    title: document.title,
    cta: cta?.textContent?.trim(),
    ctaAboveFold: r ? r.top < innerHeight && r.bottom > 0 : false,
    fontCheck: document.fonts.check('16px "Noto Sans SC Variable"', '比赛赛道'),
    fontStatus: [...document.fonts].filter(f => f.family.includes('Noto')).map(f => f.status),
    photo: img ? { src: img.currentSrc.split('/').pop(), w: img.naturalWidth, h: img.naturalHeight } : null,
    stored: localStorage.getItem('apex-lab-settings-v1'),
  }
})
console.log('home', JSON.stringify(home))
await page.screenshot({ path: 'qa-final/live-home-1440.png' })
await page.evaluate(() => { const a = [...document.querySelectorAll('section a')].find(n => (n.textContent || '').includes('开始比赛')); a?.click() })
await sleep(700)
console.log('setup hash', await page.evaluate(() => location.hash), 'step1', await page.evaluate(() => document.body.innerText.includes('选择你的车手')))
for (let i = 0; i < 3; i++) {
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').includes('下一步')); b?.click() })
  await sleep(500)
}
console.log('step4', await page.evaluate(() => document.body.innerText.includes('发车') && document.body.innerText.includes('开始比赛')))
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').trim() === '开始比赛'); b?.click() })
await sleep(900)
console.log('race hash', await page.evaluate(() => location.hash))
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').includes('启动发车')); b?.click() })
await sleep(5600)
const racing = await page.evaluate(() => ({
  live: document.body.innerText.includes('暂停') || document.body.innerText.includes('直播'),
  kmh: (document.body.innerText.match(/(\d{2,3})\s*km\/h/) || [])[1] || null,
}))
console.log('racing', JSON.stringify(racing))
await page.screenshot({ path: 'qa-final/live-race-1440.png' })
await page.evaluate(() => document.querySelector('button[aria-label="APEX LAB home"]')?.click())
await sleep(450)
const guard = await page.evaluate(() => document.body.innerText.includes('离开当前比赛？'))
console.log('guard', guard)
if (guard) {
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(n => (n.textContent || '').trim() === '继续比赛'); b?.click() })
  await sleep(500)
  console.log('resumed', await page.evaluate(() => { const t = document.body.innerText; return (t.includes('暂停') || t.includes('直播')) && !t.includes('离开当前比赛？') }))
}
console.log('errors', JSON.stringify(errors))
console.log('elapsed_s', ((Date.now() - t0) / 1000).toFixed(1))
await browser.close()
