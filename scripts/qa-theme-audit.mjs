import fs from 'node:fs'
import puppeteer from 'puppeteer-core'

const fixture = fs.readFileSync('shots/result-fixture.json', 'utf8')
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

const toggleTheme = async () => {
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => /模式|mode/i.test(b.getAttribute('aria-label') || ''))
    btn?.click()
  })
  await sleep(500)
}
const themeInfo = () =>
  page.evaluate(() => {
    const css = getComputedStyle(document.body)
    const card = document.querySelector('.panel, .panel-raised')
    return {
      theme: document.documentElement.dataset.theme,
      bodyBg: css.backgroundColor,
      bodyColor: css.color,
      cardBg: card ? getComputedStyle(card).backgroundColor : null,
    }
  })
const persisted = () =>
  page.evaluate(() => JSON.parse(localStorage.getItem('apex-lab-settings-v1')).state)

try {
  // 1. Drivers page dark -> light (portraits, numbers)
  await page.goto('http://127.0.0.1:5173/#/drivers', { waitUntil: 'networkidle0' })
  await sleep(700)
  await page.screenshot({ path: 'shots/audit-drivers-dark.png' })
  const dark = await themeInfo()
  const imgsDark = await page.evaluate(() => {
    const imgs = [...document.querySelectorAll('img')]
    return { total: imgs.length, loaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length }
  })
  await toggleTheme()
  await page.screenshot({ path: 'shots/audit-drivers-light.png' })
  const light = await themeInfo()
  const imgsLight = await page.evaluate(() => {
    const imgs = [...document.querySelectorAll('img')]
    return { total: imgs.length, loaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length }
  })
  log('DRIVERS', JSON.stringify({ dark, light, imgsDark, imgsLight }))

  // 2. State preservation: persisted fields identical after reload, theme stays light
  const before = await persisted()
  await page.reload({ waitUntil: 'networkidle0' })
  await sleep(600)
  const after = await persisted()
  const changed = Object.keys({ ...before, ...after }).filter(
    (k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]),
  )
  log('PERSIST', JSON.stringify({ themeAfterReload: (await themeInfo()).theme, changedKeys: changed }))

  // 3. Results fixture dark -> light (charts, standings)
  await page.goto('http://127.0.0.1:5173/#/results', { waitUntil: 'networkidle0' })
  await sleep(400)
  await page.evaluate((json) => window.__apexStore.getState().setResult(JSON.parse(json)), fixture)
  await sleep(1200)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: 'shots/audit-results-light.png' })
  const chartsLight = await page.evaluate(() => document.querySelectorAll('svg.recharts-surface').length)
  await toggleTheme()
  await sleep(600)
  await page.screenshot({ path: 'shots/audit-results-dark.png' })
  const chartsDark = await page.evaluate(() => document.querySelectorAll('svg.recharts-surface').length)
  const resTheme = await themeInfo()
  log('RESULTS', JSON.stringify({ chartsDark, chartsLight, theme: resTheme.theme, bodyBg: resTheme.bodyBg }))

  // 4. Live race: theme switch mid-race must not reset progress
  await page.goto('http://127.0.0.1:5173/#/race?laps=8', { waitUntil: 'networkidle0' })
  await sleep(4500)
  const lapOf = () =>
    page.evaluate(() => {
      const t = document.body.innerText
      const m = t.match(/圈\s*(\d+)\s*\/\s*8|LAP\s*(\d+)\s*\/\s*8/i)
      return m ? Number(m[1] || m[2]) : null
    })
  const lapBefore = await lapOf()
  await toggleTheme()
  const snapAfterToggle = await page.evaluate(() => {
    const t = document.body.innerText
    return { hasPit: /维修区|PIT/i.test(t), hasSpeed: /\d{3}\s*km\/h/i.test(t) || /SPD|速度/i.test(t) }
  })
  await sleep(2600)
  const lapAfter = await lapOf()
  await page.screenshot({ path: 'shots/audit-race-light.png' })
  log('RACE', JSON.stringify({ lapBefore, lapAfter, resumed: lapAfter !== null && lapBefore !== null && lapAfter >= lapBefore, ...snapAfterToggle }))

  log('ERRORS', JSON.stringify(errors))
} catch (e) {
  log('FAILED', e.message)
} finally {
  await browser.close()
}
