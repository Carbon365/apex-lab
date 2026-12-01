import puppeteer from 'puppeteer-core'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  defaultViewport: { width: 1440, height: 960 },
  args: ['--hide-scrollbars'],
})
const page = await browser.newPage()
page.on('framenavigated', (f) => f === page.mainFrame() && console.log('NAV', new Date().toISOString().slice(11, 19), f.url().slice(0, 100)))
page.on('load', () => console.log('LOAD', new Date().toISOString().slice(11, 19)))
page.on('error', (e) => console.log('PAGE CRASH', String(e).slice(0, 200)))
page.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 200)))

await page.goto('http://127.0.0.1:4173/#/race', { waitUntil: 'networkidle0' })
await sleep(900)
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => /启动发车|Initiate start/.test(x.textContent))
  b?.click()
})
for (let i = 0; i < 6; i++) {
  await sleep(1000)
  try {
    const s = await page.evaluate(() => ({ hash: location.hash, live: /直播|LIVE/.test(document.body.innerText) }))
    console.log('t+', i, JSON.stringify(s))
  } catch (e) {
    console.log('EVAL FAIL at', i, e.message.slice(0, 80))
  }
}
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === '10×')
  b?.click()
})
for (let i = 0; i < 110; i++) {
  await sleep(1000)
  try {
    const s = await page.evaluate(() => {
      const t = document.body.innerText
      const lap = t.match(/圈\s*(\d+)\s*\/\s*(\d+)/)
      const done = /已完赛|CLASSIFIED/.test(t)
      const classified = /最终排名|分析结果/.test(t)
      return { lap: lap ? lap[1] + '/' + lap[2] : null, done, classified }
    })
    if (i % 5 === 0 || s.done) console.log('t+' + i, JSON.stringify(s))
    if (s.done) {
      console.log('FINISHED at', i)
      break
    }
  } catch (e) {
    console.log('EVAL FAIL at', i, e.message.slice(0, 120))
    break
  }
}
await page.screenshot({ path: 'shots/prod-race-finish.png' })
await browser.close()
