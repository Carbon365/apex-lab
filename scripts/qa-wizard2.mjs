import puppeteer from 'puppeteer-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  defaultViewport: { width: 1440, height: 960 },
  args: ['--hide-scrollbars'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)))
const base = 'http://127.0.0.1:4173/'
const stepState = () =>
  page.evaluate(() => ({
    hash: location.hash,
    steps: [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter((t) => /下一步|开始比赛|上一步/.test(t)),
    stepLabel: (document.body.innerText.match(/第\s*\d\s*\/\s*4|STEP\s*\d\s*\/\s*4/i) || ['?'])[0],
  }))
try {
  await page.goto(`${base}#/setup`, { waitUntil: 'networkidle0' })
  await sleep(900)
  console.log('initial', JSON.stringify(await stepState()))
  for (let i = 0; i < 4; i++) {
    const clicked = await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => /^(下一步|Next)/.test(x.textContent.trim()))
      if (!b) return false
      b.click()
      return true
    })
    await sleep(450)
    console.log('next', i, clicked, JSON.stringify(await stepState()))
    if (!clicked) break
  }
  await page.screenshot({ path: 'shots/prod-setup-step.png' })
  const started = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /^(开始比赛|Start race)$/.test(x.textContent.trim()))
    if (!b) return false
    b.click()
    return true
  })
  await sleep(1200)
  console.log('start-click', started, JSON.stringify(await stepState()))
  await page.screenshot({ path: 'shots/prod-setup-after-start.png' })
  console.log('errors', JSON.stringify(errors))
} catch (e) {
  console.log('FAILED', e.message)
}
await browser.close()
