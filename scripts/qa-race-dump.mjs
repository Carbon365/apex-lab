import puppeteer from 'puppeteer-core'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  defaultViewport: { width: 1440, height: 960 },
  args: ["--no-sandbox"], dumpio: true,
})
browser.on('disconnected', () => console.log('BROWSER DISCONNECTED', new Date().toISOString().slice(11, 19)))
const page = await browser.newPage()
page.on('error', (e) => console.log('PAGE CRASH', String(e).slice(0, 300)))
page.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 200)))
page.on('close', () => console.log('PAGE CLOSED'))

await page.goto('http://127.0.0.1:5173/#/race', { waitUntil: 'networkidle0' })
await sleep(900)
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => /启动发车|Initiate start/.test(x.textContent))
  b?.click()
})
await sleep(6500)
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === '10×')
  b?.click()
})
for (let i = 0; i < 100; i++) {
  await sleep(1000)
  if (browser.isConnected() === false) {
    console.log('browser gone at t+' + i)
    break
  }
  try {
    const s = await page.evaluate(() => {
      const t = document.body.innerText
      const lap = t.match(/圈\s*(\d+)\s*\/\s*(\d+)/)
      return { lap: lap ? lap[1] : null, done: /已完赛|CLASSIFIED/.test(t), nodes: document.getElementsByTagName('*').length }
    })
    if (i % 5 === 0 || s.done) console.log('t+' + i, JSON.stringify(s))
    if (s.done) break
  } catch (e) {
    console.log('EVAL FAIL at', i, e.message.slice(0, 100))
    break
  }
}
console.log('ALIVE?', browser.isConnected())
try { await browser.close() } catch {}
