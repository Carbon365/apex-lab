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

await page.goto(base, { waitUntil: 'networkidle0' })
await sleep(700)
const homeIcons = await page.evaluate(() => {
  const navs = [...document.querySelectorAll('header nav')]
  return navs.map((n) => {
    const links = [...n.querySelectorAll('a')]
    return { links: links.length, withIcon: links.filter((a) => a.querySelector('svg')).length }
  })
})
console.log('navs', JSON.stringify(homeIcons))

await page.evaluate(() => {
  const a = [...document.querySelectorAll('section a')].find((n) => (n.textContent || '').includes('开始比赛'))
  a?.click()
})
await sleep(600)
for (let i = 0; i < 3; i++) {
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes('下一步'))
    btn?.click()
  })
  await sleep(450)
}
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === '开始比赛')
  btn?.click()
})
await sleep(800)
console.log('race hash', await page.evaluate(() => location.hash))
await page.evaluate(() => {
  const start = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes('启动发车'))
  start?.click()
})
await sleep(5400)
const live = await page.evaluate(() => document.body.innerText.includes('暂停') || document.body.innerText.includes('直播'))
console.log('live', live)

await page.evaluate(() => document.querySelector('button[aria-label="APEX LAB home"]')?.click())
await sleep(400)
const guard = await page.evaluate(() => document.body.innerText.includes('离开当前比赛？'))
console.log('guard while live', guard)

if (guard) {
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((n) => (n.textContent || '').includes('确认离开'))
    b?.click()
  })
  await sleep(500)
  console.log('left to', await page.evaluate(() => location.hash))
}
console.log('console errors', errors.length, JSON.stringify([...new Set(errors)].slice(0, 5)))
await browser.close()
