import puppeteer from 'puppeteer-core'

const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  defaultViewport: { width: 1440, height: 960 },
  args: ['--hide-scrollbars'],
})
const page = await browser.newPage()
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const errors = []
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)))
const base = 'http://127.0.0.1:4173/'
const results = []
const check = (name, ok, detail) => results.push([name, !!ok, detail])
const goto = async (hashRoute) => {
  await page.goto(`${base}?t=${Date.now()}#${hashRoute}`, { waitUntil: 'networkidle0' })
  await sleep(800)
}
const waitFor = async (fn, timeout = 8000, interval = 300) => {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (await fn()) return true
    await sleep(interval)
  }
  return false
}

try {
  // A. Home three desktop widths
  for (const [w, h] of [[1920, 1080], [1440, 960], [1280, 800]]) {
    await page.setViewport({ width: w, height: h })
    await goto('/')
    const fit = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      nav: document.querySelectorAll('header nav a').length,
      guide: [...document.querySelectorAll('a')].some((a) => (a.getAttribute('href') || '').includes('/guide')),
      cta: !!document.querySelector('.btn-primary'),
      lang: document.documentElement.lang,
    }))
    check(`home ${w}`, fit.overflow <= 0 && fit.nav >= 5 && fit.guide && fit.cta && fit.lang === 'zh-CN', fit)
    if (w !== 1440) await page.screenshot({ path: `shots/prod-home-${w}.png` })
  }

  // B. Guide six steps + first-card navigation
  await page.setViewport({ width: 1440, height: 960 })
  await goto('/guide')
  const guide = await page.evaluate(() => ({
    cards: document.querySelectorAll('a.lift').length,
    font: getComputedStyle(document.querySelector('h1')).fontFamily.split(',')[0],
  }))
  check('guide six steps', guide.cards === 6 && /Permanent Marker/.test(guide.font), guide)
  await page.evaluate(() => {
    const a = [...document.querySelectorAll('a.lift')].find((x) => /Pick a driver|选择车手/.test(x.textContent))
    a?.click()
  })
  check('guide step1 -> drivers', await waitFor(async () => (await page.evaluate(() => location.hash)) === '#/drivers'))

  // C. Circuits hover + detail
  await goto('/circuits')
  const hasCard = await page.evaluate(() => !!document.querySelector('a[href*="/circuits/"]'))
  check('circuit cards', hasCard)
  const box = await page.evaluate(() => {
    const r = document.querySelector('a[href*="/circuits/"]').getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  })
  await page.mouse.move(box.x, box.y)
  await sleep(500)
  const hover = await page.evaluate(() => /高速段|弯角|Length/.test(document.body.innerText))
  check('circuit hover details', hover)
  await page.screenshot({ path: 'shots/prod-circuits-hover.png' })
  await page.evaluate(() => document.querySelector('a[href*="/circuits/"]').click())
  await waitFor(async () => (await page.evaluate(() => location.hash)).startsWith('#/circuits/'))
  await sleep(700)
  const detail = await page.evaluate(() => ({
    drs: document.body.innerText.includes('DRS'),
    sectors: /S1|第一段/.test(document.body.innerText),
  }))
  check('circuit detail', detail.drs && detail.sectors, detail)

  // D. Garage part focus
  await goto('/garage')
  const row = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /前翼|Front wing/.test(x.textContent) && x.getBoundingClientRect().height < 140)
    if (!b) return null
    const r = b.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  })
  await page.mouse.move(row.x, row.y)
  await sleep(500)
  const dim = await page.evaluate(() => {
    const r = [...document.querySelectorAll('svg rect')].find((x) => x.getAttribute('mask')?.includes('partDimMask'))
    return r ? getComputedStyle(r).opacity : null
  })
  await page.mouse.move(5, 5)
  await sleep(500)
  const dimOff = await page.evaluate(() => {
    const r = [...document.querySelectorAll('svg rect')].find((x) => x.getAttribute('mask')?.includes('partDimMask'))
    return r ? getComputedStyle(r).opacity : null
  })
  check('garage focus dim/restore', Number(dim) === 0.74 && Number(dimOff) === 0, { dim, dimOff })

  // E. Wizard -> race -> finish -> results
  await goto('/setup')
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => /^(下一步|Next)$/.test(x.textContent.trim()))
      b?.click()
    })
    await sleep(450)
  }
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /^(开始比赛|Start race)$/.test(x.textContent.trim()))
    b?.click()
  })
  check('race page opens', await waitFor(async () => (await page.evaluate(() => location.hash)).startsWith('#/race')))
  await sleep(800)
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /启动发车|Initiate start/.test(x.textContent))
    b?.click()
  })
  check('race goes live', await waitFor(async () => page.evaluate(() => /直播|LIVE/.test(document.body.innerText)), 12000))
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === '10×')
    b?.click()
  })
  const finished = await waitFor(async () => page.evaluate(() => /已完赛|CLASSIFIED/.test(document.body.innerText)), 120000, 1000)
  check('race finishes', finished)
  await sleep(800)
  const toResults = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /分析|Analysis/.test(x.textContent))
    if (b) {
      b.click()
      return 'button'
    }
    location.hash = '#/results'
    return 'hash'
  })
  await waitFor(async () => (await page.evaluate(() => location.hash)).startsWith('#/results'))
  await sleep(1200)
  const res = await page.evaluate(() => ({
    table: /最终排名|FINAL/.test(document.body.innerText),
    charts: document.querySelectorAll('svg.recharts-surface').length,
    story: [...document.querySelectorAll('p')].some((p) => /赢得|wins the/.test(p.textContent)),
  }))
  check('results data + charts + story', res.table && res.charts >= 1 && res.story, { ...res, toResults })

  // F. What If dual sim
  await goto('/what-if')
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /运行双模拟|Run dual simulation/.test(x.textContent))
    b?.click()
  })
  const verdict = await waitFor(async () => page.evaluate(() => [...document.querySelectorAll('p')].some((n) => /P\d+ → P\d+/.test(n.textContent))), 30000, 500)
  const wf = await page.evaluate(() => ({
    notes: [...document.querySelectorAll('.font-note')].map((n) => n.textContent.trim()).filter(Boolean).slice(0, 4),
    charts: document.querySelectorAll('svg.recharts-surface').length,
  }))
  check('what-if verdict + notes + charts', verdict && wf.notes.length > 0 && wf.charts >= 1, wf)
  await page.screenshot({ path: 'shots/prod-whatif.png' })

  // G. Theme toggle keeps setup, persists
  await goto('/garage')
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('apex-lab-settings-v1')).state)
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /模式|mode/i.test(x.getAttribute('aria-label') || ''))
    b?.click()
  })
  await sleep(600)
  const theme = await page.evaluate(() => document.documentElement.dataset.theme)
  const diff = await page.evaluate((prev) => {
    const cur = JSON.parse(localStorage.getItem('apex-lab-settings-v1')).state
    return Object.keys({ ...prev, ...cur }).filter((k) => k !== 'theme' && JSON.stringify(prev[k]) !== JSON.stringify(cur[k]))
  }, before)
  check('theme switch keeps setup', theme === 'light' && diff.length === 0, { theme, diff })
  await page.reload({ waitUntil: 'networkidle0' })
  await sleep(700)
  check('theme persists', (await page.evaluate(() => document.documentElement.dataset.theme)) === 'light')
} catch (e) {
  results.push(['SCRIPT ERROR', false, String(e).slice(0, 300)])
}

for (const [name, ok, detail] of results) console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(detail))
console.log('CONSOLE ERRORS', JSON.stringify([...new Set(errors)].slice(0, 8)))
await browser.close()
