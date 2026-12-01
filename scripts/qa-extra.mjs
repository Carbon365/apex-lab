import puppeteer from 'puppeteer-core'

const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  defaultViewport: { width: 1440, height: 900 },
  args: ['--hide-scrollbars'],
})
const page = await browser.newPage()

await page.goto('http://127.0.0.1:5173/#/setup?step=4', { waitUntil: 'networkidle2' })
await new Promise((r) => setTimeout(r, 700))
const step4Modify = await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === '修改')
  btn?.click()
  return !!btn
})
await new Promise((r) => setTimeout(r, 500))
const activeStep = await page.evaluate(() => {
  const active = document.querySelector('ol li .bg-red\\/\\[0\\.07\\]')
  const labels = [...document.querySelectorAll('ol li')].map((li) => li.textContent.trim().slice(0, 6))
  return { labels, firstActive: labels[0]?.includes('车手'), body: document.body.innerText.includes('选择你的车手') ? 'drivers' : 'other' }
})
console.log('step4 modify ->', step4Modify, JSON.stringify(activeStep))

await page.goto('http://127.0.0.1:5173/#/garage', { waitUntil: 'networkidle2' })
await new Promise((r) => setTimeout(r, 700))
const navStart = await page.evaluate(() => {
  const a = [...document.querySelectorAll('header a')].find((n) => (n.textContent || '').trim() === '开始比赛')
  a?.click()
  return !!a
})
await new Promise((r) => setTimeout(r, 700))
const navState = await page.evaluate(() => ({
  hash: location.hash,
  driverStep: document.body.innerText.includes('选择你的车手'),
}))
console.log('garage nav start ->', navStart, JSON.stringify(navState))

// EN visual spot-check
await page.evaluate(() => localStorage.setItem('apex-lab-settings-v1', JSON.stringify({ state: { lang: 'en' }, version: 5 })))
await page.goto('http://127.0.0.1:5173/#/', { waitUntil: 'networkidle2' })
await new Promise((r) => setTimeout(r, 700))
await page.screenshot({ path: 'qa-final/home-en-1440.png' })
const en = await page.evaluate(() => ({
  html: document.documentElement.lang,
  nav: [...document.querySelectorAll('header nav a')].map((a) => a.textContent.trim()),
  tagline: [...document.querySelectorAll('p')].map((p) => p.textContent).find((t) => t.includes('Engineer')),
}))
console.log('EN home', JSON.stringify(en))
await browser.close()
