import puppeteer from 'puppeteer-core'

const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 960, deviceScaleFactor: 1 })
const log = (...a) => console.log(...a)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const errors = []
page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)))

const clickText = async (re) =>
  page.evaluate((src) => {
    const rx = new RegExp(src)
    const btn = [...document.querySelectorAll('button')].find((b) => rx.test((b.textContent || '').trim()))
    if (!btn) return false
    btn.click()
    return true
  }, re.source)

const hud = () =>
  page.evaluate(() => {
    const spans = [...document.querySelectorAll('span')]
    const lapLabel = spans.find((s) => /^(圈|LAP)$/.test(s.textContent.trim()))
    let lap = null
    if (lapLabel?.parentElement) {
      const m = lapLabel.parentElement.textContent.match(/(\d+)\s*\/\s*(\d+)/)
      if (m) lap = Number(m[1])
    }
    const clockLabel = spans.find((s) => /^(比赛时间|Race time)$/.test(s.textContent.trim()))
    const clock = clockLabel?.parentElement?.lastElementChild?.textContent?.trim() ?? null
    const st = document.body.innerText.match(/直播|LIVE|暂停|PAUSED|已完赛|CLASSIFIED/)
    return {
      lap,
      clock,
      status: st ? st[0] : null,
      theme: document.documentElement.dataset.theme,
      bodyBg: getComputedStyle(document.body).backgroundColor,
    }
  })

try {
  await page.goto('http://127.0.0.1:5173/#/race?laps=8', { waitUntil: 'networkidle0' })
  await sleep(800)
  log('start-click:', await clickText(/启动发车|Initiate start/))
  await sleep(7000)
  log('after-lights:', JSON.stringify(await hud()))
  log('speed-10x:', await clickText(/^10×$/))

  let before = await hud()
  for (let i = 0; i < 40; i++) {
    await sleep(1000)
    before = await hud()
    if (before.lap !== null && before.lap >= 2) break
  }
  log('mid-race:', JSON.stringify(before))

  // theme change mid-race via store (nav is hidden in immersive race view)
  const toggled = await page.evaluate(() => {
    window.__apexStore.getState().toggleTheme()
    return true
  })
  await sleep(700)
  const afterToggle = await hud()
  await sleep(3200)
  const resumed = await hud()
  await page.screenshot({ path: 'shots/audit-race-light2.png' })

  log('toggled:', toggled)
  log('afterToggle:', JSON.stringify(afterToggle))
  log('resumed:', JSON.stringify(resumed))
  log(
    'VERDICT',
    JSON.stringify({
      themeSwitched: afterToggle.theme === 'light' && afterToggle.bodyBg === 'rgb(243, 241, 236)',
      lapKept: afterToggle.lap === before.lap,
      clockAdvanced: resumed.clock !== afterToggle.clock,
      stillLive: resumed.status === (afterToggle.status ?? resumed.status),
    }),
  )
  log('ERRORS', JSON.stringify(errors))
} catch (e) {
  log('FAILED', e.message)
} finally {
  await browser.close()
}
