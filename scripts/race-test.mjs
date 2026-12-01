import puppeteer from 'puppeteer-core'

const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
const errors = []
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ${m.text()}`)
})
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`))

const clickText = async (text) => {
  const clicked = await page.evaluate((needle) => {
    const els = [...document.querySelectorAll('button')]
    const el = els.find((b) => b.textContent && b.textContent.replace(/\s+/g, ' ').toLowerCase().includes(needle.toLowerCase()))
    if (el) {
      el.click()
      return true
    }
    return false
  }, text)
  if (!clicked) console.log(`WARN could not find button: ${text}`)
  return clicked
}

try {
  await page.goto('http://127.0.0.1:5173/#/race', { waitUntil: 'networkidle0', timeout: 60000 })
  await page.evaluate(() => document.fonts.ready)
  await new Promise((r) => setTimeout(r, 900))
  await clickText('Initiate start')
  await new Promise((r) => setTimeout(r, 5200))
  await page.screenshot({ path: 'shots/race-live-1x.png' })
  console.log('after start overlay gone:', await page.evaluate(() => !document.body.textContent.includes('Initiate start')))
  await clickText('10×')
  await new Promise((r) => setTimeout(r, 9000))
  await page.screenshot({ path: 'shots/race-live-10x.png' })
  const info = await page.evaluate(() => {
    const txt = document.body.innerText
    return {
      lap: (txt.match(/LAP\s+(\d+)\s*\/\s*(\d+)/i) || []).slice(0, 3),
      hasLive: txt.includes('LIVE') || txt.includes('PAUSED'),
      feedLines: txt.split('\n').filter((l) => /passes|enters the pits|Fastest lap|rejoins/i.test(l)).slice(0, 4),
      buttons: [...document.querySelectorAll('button')].map((b) => b.textContent.trim().replace(/\s+/g, ' ')).filter(Boolean).slice(0, 30),
    }
  })
  console.log(JSON.stringify(info, null, 2))
  const st = await page.evaluate(() => document.body.getBoundingClientRect().height)
  console.log('body height', st)
} catch (e) {
  console.error('FAILED', e.message)
} finally {
  if (errors.length) console.log(errors.slice(0, 20).join('\n'))
  await browser.close()
}
