import puppeteer from 'puppeteer-core'

const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  defaultViewport: { width: 1440, height: 900 },
  args: ['--hide-scrollbars'],
})
const page = await browser.newPage()

await page.goto('http://127.0.0.1:5173/#/setup?step=4', { waitUntil: 'networkidle2' })
await new Promise((r) => setTimeout(r, 800))
const before = await page.evaluate(() => ({
  step4: document.body.innerText.includes('排位'),
  modifyButtons: [...document.querySelectorAll('button')].filter((b) => (b.textContent || '').trim() === '修改').length,
}))
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === '修改')
  btn?.click()
})
await new Promise((r) => setTimeout(r, 600))
const after = await page.evaluate(() => ({
  driverPanel: document.body.innerText.includes('你的车手'),
  step2Panel: document.body.innerText.includes('调校预设'),
  step4Buttons: [...document.querySelectorAll('button')].filter((b) => (b.textContent || '').trim() === '修改').length,
}))
console.log('modify: before', JSON.stringify(before), 'after', JSON.stringify(after))

await page.goto('http://127.0.0.1:5173/#/garage', { waitUntil: 'networkidle2' })
await new Promise((r) => setTimeout(r, 700))
await page.evaluate(() => {
  const a = [...document.querySelectorAll('header a')].find((n) => (n.textContent || '').trim() === '开始比赛')
  a?.click()
})
await new Promise((r) => setTimeout(r, 700))
const navState = await page.evaluate(() => ({
  hash: location.hash,
  driverPanel: document.body.innerText.includes('你的车手'),
}))
console.log('nav start:', JSON.stringify(navState))
await browser.close()
