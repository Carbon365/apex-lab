import puppeteer from 'puppeteer-core'
import { execSync } from 'node:child_process'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  defaultViewport: { width: 1440, height: 960 },
  args: ['--no-sandbox'],
})
browser.on('disconnected', () => console.log('BROWSER DISCONNECTED'))
const proc = browser.process()
console.log('browser pid', proc?.pid)
const rss = () => {
  try {
    return execSync(`ps -o rss= -p ${proc.pid}`).toString().trim()
  } catch {
    try {
      return execSync(`ps -axo pid,rss | grep -i "Microsoft Edge" | head -8`).toString().trim().replace(/\n/g, ' | ')
    } catch {
      return '?'
    }
  }
}
const page = await browser.newPage()
await page.goto('http://127.0.0.1:4173/#/race', { waitUntil: 'networkidle0' })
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
for (let i = 0; i < 40; i++) {
  await sleep(1000)
  if (!browser.isConnected()) {
    console.log('gone at', i)
    break
  }
  try {
    const m = await page.metrics()
    console.log(
      't+' + i,
      'heapMB', (m.JSHeapUsedSize / 1048576).toFixed(1),
      'nodes', m.Nodes,
      'listeners', m.JSEventListeners,
      'rssKB', rss().split('\n')[0],
    )
  } catch (e) {
    console.log('eval fail', i, e.message.slice(0, 80))
    break
  }
}
try { await browser.close() } catch {}
