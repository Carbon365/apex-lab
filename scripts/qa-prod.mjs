import puppeteer from 'puppeteer-core'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  defaultViewport: { width: 1440, height: 900 },
  args: ['--hide-scrollbars'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
const base = 'http://127.0.0.1:4173/'
const out = []

await page.goto(base, { waitUntil: 'networkidle0' })
await sleep(800)
const home = await page.evaluate(() => {
  const cta = [...document.querySelectorAll('section a')].find((a) => (a.textContent || '').includes('开始比赛'))
  const r = cta?.getBoundingClientRect()
  return {
    lang: document.documentElement.lang,
    zh: document.body.innerText.includes('开始比赛'),
    cta: r ? r.bottom <= innerHeight : false,
    hash: location.hash,
    overflow: document.documentElement.scrollWidth - innerWidth,
    icons: [...document.querySelectorAll('header nav a')].filter((a) => a.querySelector('svg')).length,
  }
})
out.push(['home zh+cta+icons', home.lang === 'zh-CN' && home.zh && home.cta && home.icons === 5 && home.overflow <= 0, home])

await page.evaluate(() => {
  const a = [...document.querySelectorAll('section a')].find((n) => (n.textContent || '').includes('开始比赛'))
  a?.click()
})
await sleep(700)
await page.evaluate(() => {
  const next = () => [...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes('下一步'))
  next()?.click()
})
await sleep(450)
await page.evaluate(() => {
  const next = () => [...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes('下一步'))
  next()?.click()
})
await sleep(450)
await page.evaluate(() => {
  const next = () => [...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes('下一步'))
  next()?.click()
})
await sleep(600)
const step4 = await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === '开始比赛')
  const r = btn?.getBoundingClientRect()
  return { visible: r ? r.bottom <= innerHeight && r.top >= 0 : false, hash: location.hash }
})
out.push(['wizard reaches step4 with visible start', step4.visible, step4])

await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === '开始比赛')
  btn?.click()
})
await sleep(900)
const race = await page.evaluate(() => location.hash)
out.push(['race starts', race.startsWith('#/race'), race])

await page.evaluate(() => document.querySelector('button[aria-label="APEX LAB home"]')?.click())
await sleep(400)
const guard = await page.evaluate(() => document.body.innerText.includes('离开当前比赛？'))
out.push(['exit guard on grid/race', guard, guard])

await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((n) => (n.textContent || '').includes('继续比赛'))
  b?.click()
})
await sleep(300)

await page.evaluate(() => {
  const start = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes('启动发车'))
  start?.click()
})
await sleep(5000)
await page.evaluate(() => document.querySelector('button[aria-label="APEX LAB home"]')?.click())
await sleep(400)
const guardLive = await page.evaluate(() => document.body.innerText.includes('离开当前比赛？'))
out.push(['exit guard while live', guardLive, guardLive])

for (const [w, h] of [
  [1920, 1080],
  [1280, 800],
]) {
  await page.setViewport({ width: w, height: h })
  await page.goto(`${base}#/`, { waitUntil: 'networkidle0' })
  await sleep(600)
  const fit = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - innerWidth,
    cta: (() => {
      const a = [...document.querySelectorAll('section a')].find((n) => (n.textContent || '').includes('开始比赛'))
      const r = a?.getBoundingClientRect()
      return r ? r.bottom <= innerHeight : false
    })(),
  }))
  out.push([`home ${w}`, fit.overflow <= 0 && fit.cta, fit])
}

for (const [name, ok, detail] of out) console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(detail))
console.log('CONSOLE ERRORS', errors.length, JSON.stringify([...new Set(errors)].slice(0, 6)))
await browser.close()
