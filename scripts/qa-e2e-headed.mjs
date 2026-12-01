import puppeteer from 'puppeteer-core'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: false,
  defaultViewport: { width: 1440, height: 960 },
  args: ['--no-sandbox', '--window-position=-3200,-3200', '--window-size=1460,1040'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)))
const out = []
const check = (n, ok, d) => out.push([n, !!ok, d])

try {
  await page.goto('http://127.0.0.1:4173/#/race', { waitUntil: 'networkidle0' })
  await sleep(900)
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /启动发车|Initiate start/.test(x.textContent))
    b?.click()
  })
  await sleep(6800)
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === '10×')
    b?.click()
  })
  let finished = false
  let lastLap = null
  for (let i = 0; i < 140; i++) {
    await sleep(1000)
    const s = await page.evaluate(() => {
      const m = document.body.innerText.match(/圈\s*(\d+)\s*\/\s*(\d+)/)
      return { lap: m ? m[1] : null, done: /已完赛|CLASSIFIED/.test(document.body.innerText) }
    })
    lastLap = s.lap
    if (s.done) { finished = true; break }
  }
  check('full race finishes', finished, { lastLap })
  await sleep(600)
  await page.screenshot({ path: 'shots/prod-race-classified.png' })

  // results
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /分析|Analysis/.test(x.textContent))
    if (b) b.click()
    else location.hash = '#/results'
  })
  await sleep(1600)
  const res = await page.evaluate(() => ({
    hash: location.hash,
    table: /最终排名|FINAL/.test(document.body.innerText),
    charts: document.querySelectorAll('svg.recharts-surface').length,
    story: [...document.querySelectorAll('p')].some((p) => /赢得|wins the/.test(p.textContent)),
    note: [...document.querySelectorAll('.font-note')].map((n) => n.textContent.trim()).filter(Boolean).slice(0, 3),
  }))
  check('results table/charts/story/note', res.hash.startsWith('#/results') && res.table && res.charts >= 1 && res.story && res.note.length > 0, res)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: 'shots/prod-results-dark.png' })

  // what if
  await page.evaluate(() => { location.hash = '#/what-if' })
  await sleep(1200)
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /运行双模拟|Run dual simulation/.test(x.textContent))
    b?.click()
  })
  let verdict = false
  for (let i = 0; i < 40; i++) {
    await sleep(500)
    verdict = await page.evaluate(() => [...document.querySelectorAll('p')].some((n) => /P\d+ → P\d+/.test(n.textContent)))
    if (verdict) break
  }
  const wf = await page.evaluate(() => ({
    notes: [...document.querySelectorAll('.font-note')].map((n) => n.textContent.trim()).filter(Boolean).slice(0, 4),
    charts: document.querySelectorAll('svg.recharts-surface').length,
  }))
  check('what-if verdict/charts/notes', verdict && wf.notes.length > 0 && wf.charts >= 1, wf)
  await page.evaluate(() => {
    const t = [...document.querySelectorAll('div')].find((n) => n.textContent.trim() === '结论' && n.children.length === 0)
    t?.scrollIntoView({ block: 'center' })
  })
  await sleep(400)
  await page.screenshot({ path: 'shots/prod-whatif-verdict.png' })
} catch (e) {
  out.push(['SCRIPT ERROR', false, String(e).slice(0, 200)])
}

for (const [n, ok, d] of out) console.log(ok ? 'PASS' : 'FAIL', n, ok ? '' : JSON.stringify(d))
console.log('ERRORS', JSON.stringify([...new Set(errors)].slice(0, 6)))
await browser.close()
