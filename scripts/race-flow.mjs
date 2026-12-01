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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const hasText = (t) => page.evaluate((needle) => document.body.innerText.includes(needle), t)
const clickText = async (text) => {
  const ok = await page.evaluate((needle) => {
    const els = [...document.querySelectorAll('button')]
    const el = els.find((b) => b.textContent && b.textContent.replace(/\s+/g, ' ').toLowerCase().includes(needle.toLowerCase()))
    if (el) { el.click(); return true }
    return false
  }, text)
  if (!ok) console.log(`WARN missing button: ${text}`)
  return ok
}

try {
  await page.goto('http://127.0.0.1:5173/#/race', { waitUntil: 'networkidle0', timeout: 60000 })
  await page.evaluate(() => document.fonts.ready)
  await sleep(800)
  await clickText('Initiate start')
  await sleep(5200)
  await clickText('10×')
  await sleep(4000)

  // Pause / resume
  await page.evaluate(() => {
    const btn = document.querySelector('button[aria-label="Pause"]')
    if (btn) btn.click()
  })
  await sleep(700)
  console.log('paused overlay visible:', await hasText('Session paused'))
  await page.screenshot({ path: 'shots/race-paused.png' })
  await page.evaluate(() => {
    const btn = document.querySelector('button[aria-label="Resume"]')
    if (btn) btn.click()
  })
  await clickText('10×')
  await sleep(1500)

  // Pit stop on hard tyres
  await page.evaluate(() => {
    const btn = document.querySelector('button[aria-label="Hard"]')
    if (btn) btn.click()
  })
  await clickText('Box this lap')
  await sleep(500)
  console.log('pit confirmed banner:', await hasText('Box on H'))
  await page.screenshot({ path: 'shots/race-pit-call.png' })

  // Wait for pit entry + exit
  let sawPit = false
  for (let i = 0; i < 40; i++) {
    await sleep(1000)
    if (await hasText('rejoins on Hard')) { sawPit = true; break }
  }
  console.log('pit cycle completed:', sawPit)
  await page.screenshot({ path: 'shots/race-post-pit.png' })

  // Wait for finish overlay
  let finished = false
  for (let i = 0; i < 150; i++) {
    await sleep(1000)
    if (await hasText('Chequered flag')) { finished = true; break }
  }
  console.log('finish overlay shown:', finished)
  await page.screenshot({ path: 'shots/race-finish.png' })

  const summary = await page.evaluate(() => {
    const txt = document.body.innerText
    return txt.split('\n').filter((l) => l.trim()).slice(-40)
  })
  console.log(summary.join('\n'))
  console.log('console errors:', errors.length)
  if (errors.length) console.log(errors.slice(0, 10).join('\n'))
} catch (e) {
  console.error('FAILED', e.message)
  console.log(errors.slice(0, 10).join('\n'))
} finally {
  await browser.close()
}
