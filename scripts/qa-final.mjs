import puppeteer from 'puppeteer-core'
import { mkdirSync, rmSync } from 'node:fs'

const OUT = 'qa-final'
rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const results = []
const log = (name, ok, detail = '') => {
  results.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`)
}

const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  defaultViewport: { width: 1920, height: 1080 },
  args: ['--no-first-run', '--no-default-browser-check', '--hide-scrollbars'],
})

const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})

const base = 'http://localhost:5173/'
const wait = async (ms = 500) => sleep(ms)
const hash = () => page.evaluate(() => location.hash)
const clickText = async (text, selector = 'button, a') => {
  const ok = await page.evaluate(
    (t, sel) => {
      const el = [...document.querySelectorAll(sel)].find((n) => (n.textContent || '').includes(t))
      if (!el) return false
      el.click()
      return true
    },
    text,
    selector,
  )
  if (!ok) throw new Error(`clickText failed: ${text}`)
  return ok
}

const clickButtonExact = async (text) => {
  const ok = await page.evaluate((t) => {
    const el = [...document.querySelectorAll('button')].find((n) => (n.textContent || '').trim() === t)
    if (!el) return false
    el.click()
    return true
  }, text)
  if (!ok) throw new Error(`clickButtonExact failed: ${text}`)
  return ok
}

await page.goto(base, { waitUntil: 'networkidle2', timeout: 30000 })
await wait(900)

// ——— Fresh visit: default language ———
const firstLang = await page.evaluate(() => ({
  html: document.documentElement.lang,
  title: document.title,
  store: JSON.parse(localStorage.getItem('apex-lab-settings-v1') || '{}')?.state?.lang ?? null,
  zhVisible: document.body.innerText.includes('开始比赛'),
}))
log('fresh visit default zh', firstLang.html === 'zh-CN' && firstLang.zhVisible, JSON.stringify(firstLang))

// ——— Home ———
await page.screenshot({ path: `${OUT}/home-1920.png` })
const homeFit = await page.evaluate(() => {
  const cta = [...document.querySelectorAll('section a')].find((a) => (a.textContent || '').includes('开始比赛'))
  if (!cta) return null
  const r = cta.getBoundingClientRect()
  return { bottom: Math.round(r.bottom), vh: innerHeight, visible: r.bottom <= innerHeight && r.top >= 0 }
})
log('home CTA visible without scroll (1920x1080)', !!homeFit?.visible, JSON.stringify(homeFit))

const navInfo = await page.evaluate(() => {
  const nav = document.querySelector('header nav')
  if (!nav) return null
  const links = [...nav.querySelectorAll('a')]
  return {
    count: links.length,
    icons: links.filter((a) => a.querySelector('svg')).length,
    labels: links.map((a) => a.textContent.trim()),
    activeColor: links[0] ? getComputedStyle(links[0]).color : null,
    overflow: document.documentElement.scrollWidth - innerWidth,
  }
})
log('nav: 5 entries each with icon', navInfo?.count === 5 && navInfo?.icons === 5, JSON.stringify(navInfo))
log('no horizontal overflow home', navInfo?.overflow <= 0, `overflow=${navInfo?.overflow}`)

// ——— Wizard 4 steps ———
await clickText('开始比赛', 'section a')
await wait(700)
log('start CTA opens /setup', (await hash()).startsWith('#/setup'), await hash())
await page.screenshot({ path: `${OUT}/setup-1-1920.png` })

const nextVisible = await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes('下一步'))
  if (!btn) return null
  const r = btn.getBoundingClientRect()
  return { bottom: Math.round(r.bottom), vh: innerHeight, visible: r.bottom <= innerHeight }
})
log('step1 sticky Next visible', !!nextVisible?.visible, JSON.stringify(nextVisible))

const picked = await page.evaluate(() => {
  const tile = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes('Leclerc'))
  if (!tile) return false
  tile.click()
  return true
})
log('driver tile clickable', picked)

await clickText('下一步')
await wait(500)
await page.screenshot({ path: `${OUT}/setup-2-1920.png` })
const step2 = await page.evaluate(() => ({
  advancedCollapsed: (() => {
    const d = document.querySelector('details')
    return d ? !d.open : null
  })(),
  presetCount: [...document.querySelectorAll('button')].filter((b) =>
    ['高下压力', '均衡', '低阻力'].some((t) => (b.textContent || '').includes(t)),
  ).length,
}))

await clickText('上一步')
await wait(400)
const backState = await page.evaluate(() => {
  const state = JSON.parse(localStorage.getItem('apex-lab-settings-v1') || '{}')?.state
  return state?.driverId ?? null
})
log('back preserves driver choice', backState === 'leclerc', String(backState))
log('step2 advanced tuning collapsed by default', step2.advancedCollapsed === true, JSON.stringify(step2))

await clickText('下一步')
await wait(400)
await clickText('下一步')
await wait(500)
await page.screenshot({ path: `${OUT}/setup-3-1920.png` })
const step3 = await page.evaluate(() => ({
  weatherTiles: [...document.querySelectorAll('button')].filter((b) =>
    ['全程干地', '中段降雨', '湿转干', '阵雨反复'].some((t) => (b.textContent || '').includes(t)),
  ).length,
  startVisible: (() => {
    const btn = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === '开始比赛')
    if (!btn) return null
    const r = btn.getBoundingClientRect()
    return r.bottom <= innerHeight
  })(),
}))
log('step3 weather options present', step3.weatherTiles === 4, JSON.stringify(step3))

await clickText('下一步')
await wait(500)
await page.screenshot({ path: `${OUT}/setup-4-1920.png` })
const step4 = await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes('开始比赛'))
  const r = btn?.getBoundingClientRect()
  return {
    start: r ? r.bottom <= innerHeight && r.top >= 0 : false,
    hasLeclerc: document.body.innerText.includes('Leclerc'),
    hasSummary: document.body.innerText.includes('车手') && document.body.innerText.includes('赛道'),
  }
})
log('step4 summary + start visible', step4.start && step4.hasLeclerc, JSON.stringify(step4))

// ——— Race + exit guard ———
await clickButtonExact('开始比赛')
await wait(900)
log('race started', (await hash()).startsWith('#/race'), await hash())
await page.screenshot({ path: `${OUT}/race-grid-1920.png` })

await clickText('启动发车')
await wait(5200)
const racing = await page.evaluate(() => document.body.innerText.includes('暂停') || document.body.innerText.includes('直播'))
log('race is live after lights', racing)

await page.evaluate(() => {
  const btn = document.querySelector('button[aria-label="APEX LAB home"]')
  btn?.click()
})
await wait(400)
const guard = await page.evaluate(() => document.body.innerText.includes('离开当前比赛？'))
log('exit guard shown while racing', guard, guard ? '' : 'dialog missing')
await page.screenshot({ path: `${OUT}/exit-guard-1920.png` })

if (guard) {
  await clickText('继续比赛')
  await wait(350)
  const stillRace = (await hash()).startsWith('#/race')
  log('cancel keeps race', stillRace, await hash())

  await page.evaluate(() => {
    const btn = document.querySelector('button[aria-label="APEX LAB home"]')
    btn?.click()
  })
  await wait(300)
  await clickText('确认离开')
  await wait(500)
  log('confirm leaves to home', (await hash()) === '#/' || (await hash()) === '', await hash())
}

// ——— Language persistence ———
await page.goto(`${base}#/`, { waitUntil: 'networkidle2' })
await wait(500)
await clickButtonExact('EN')
await wait(300)
let langNow = await page.evaluate(() => document.documentElement.lang)
await page.reload({ waitUntil: 'networkidle2' })
await wait(600)
const langAfterReload = await page.evaluate(() => ({
  html: document.documentElement.lang,
  enVisible: document.body.innerText.includes('Start Race'),
}))
log('EN choice survives reload', langNow === 'en' && langAfterReload.html === 'en' && langAfterReload.enVisible, JSON.stringify(langAfterReload))
await clickButtonExact('中文')
await wait(300)
await page.reload({ waitUntil: 'networkidle2' })
await wait(600)
const zhAfter = await page.evaluate(() => document.documentElement.lang)
log('zh choice survives reload', zhAfter === 'zh-CN', zhAfter)

// ——— 1440 / 1280 ———
for (const [w, h] of [
  [1440, 900],
  [1280, 800],
]) {
  await page.setViewport({ width: w, height: h })
  await page.goto(`${base}#/`, { waitUntil: 'networkidle2' })
  await wait(800)
  await page.screenshot({ path: `${OUT}/home-${w}.png` })
  const fit = await page.evaluate(() => {
    const cta = [...document.querySelectorAll('section a')].find((a) => (a.textContent || '').includes('开始比赛'))
    const r = cta?.getBoundingClientRect()
    const nav = [...document.querySelectorAll('header nav')].find((n) => n.offsetHeight > 0)
    return {
      ctaVisible: r ? r.bottom <= innerHeight && r.top >= 0 : false,
      overflow: document.documentElement.scrollWidth - innerWidth,
      navLinks: nav ? nav.querySelectorAll('a').length : 0,
      navIcons: nav ? [...nav.querySelectorAll('a')].filter((a) => a.querySelector('svg')).length : 0,
    }
  })
  log(`home first screen ${w}x${h}`, fit.ctaVisible && fit.overflow <= 0, JSON.stringify(fit))

  await page.goto(`${base}#/setup?step=4`, { waitUntil: 'networkidle2' })
  await wait(700)
  await page.screenshot({ path: `${OUT}/setup-4-${w}.png` })
  const s4 = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes('开始比赛'))
    const r = btn?.getBoundingClientRect()
    return {
      startVisible: r ? r.bottom <= innerHeight && r.top >= 0 : false,
      overflow: document.documentElement.scrollWidth - innerWidth,
    }
  })
  log(`setup step4 ${w}x${h}`, s4.startVisible && s4.overflow <= 0, JSON.stringify(s4))
}

// ——— leftover English scan on zh pages ———
for (const path of ['/', '/garage', '/drivers', '/circuits', '/setup', '/what-if', '/results', '/sources']) {
  await page.setViewport({ width: 1440, height: 900 })
  await page.goto(`${base}#${path}`, { waitUntil: 'networkidle2' })
  await wait(600)
  const scan = await page.evaluate(() => {
    const text = document.body.innerText
    return {
      title: document.title,
      // long uninterrupted ASCII sentences are the signal we care about
      asciiRuns: (text.match(/[A-Za-z][A-Za-z ,.'’\-]{28,}/g) || []).slice(0, 6),
    }
  })
  log(`ascii scan ${path}`, scan.asciiRuns.length === 0, JSON.stringify(scan).slice(0, 400))
}

console.log('\nERRORS:', JSON.stringify([...new Set(errors)].slice(0, 10), null, 2))
console.log('\nSUMMARY:', results.filter((r) => !r.ok).length, 'failures /', results.length)
await browser.close()
