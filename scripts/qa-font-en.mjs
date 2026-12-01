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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const errors = []
page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)))

const CJK = /[\u4e00-\u9fff]/
const fontOf = (sel, idx = 0) =>
  page.evaluate(
    (s, i) => {
      const el = document.querySelectorAll(s)[i]
      return el ? getComputedStyle(el).fontFamily.split(',')[0].replace(/"/g, '') : null
    },
    sel,
    idx,
  )
const cjkLeftovers = () =>
  page.evaluate(() => {
    const text = document.body.innerText
    const hits = [...new Set(text.match(/[\u4e00-\u9fff]+/g) || [])]
    return hits.slice(0, 12)
  })

try {
  await page.goto('http://127.0.0.1:5173/#/', { waitUntil: 'networkidle0' })
  await page.evaluate(() => window.__apexStore.getState().setLang('en'))
  await sleep(800)

  const fontsLoaded = await page.evaluate(async () => {
    await document.fonts.ready
    return {
      marker: document.fonts.check('16px "Permanent Marker"'),
      caveat: document.fonts.check('16px "Caveat"'),
      lxgw: document.fonts.check('16px "LXGW WenKai"'),
      mashan: document.fonts.check('16px "Ma Shan Zheng"'),
      noto: document.fonts.check('16px "Noto Sans SC Variable"'),
    }
  })
  const home = {
    h1: await fontOf('h1'),
    slogan: await fontOf('.font-brand'),
    nav: await fontOf('header nav a'),
    cta: await fontOf('header a.btn-primary, header .btn-primary'),
    leftover: await cjkLeftovers(),
  }
  await page.screenshot({ path: 'shots/en-home.png' })

  await page.goto('http://127.0.0.1:5173/#/guide', { waitUntil: 'networkidle0' })
  await sleep(500)
  const guide = {
    h1: await fontOf('h1'),
    step: await fontOf('h2'),
    note: await fontOf('.font-note'),
    leftover: await cjkLeftovers(),
  }
  await page.screenshot({ path: 'shots/en-guide.png' })

  await page.goto('http://127.0.0.1:5173/#/garage', { waitUntil: 'networkidle0' })
  await sleep(500)
  await page.evaluate(() => window.__apexStore.getState().setPart('rearWing', 74))
  await sleep(600)
  const garage = {
    note: await fontOf('.font-note'),
    noteText: await page.evaluate(() => document.querySelector('.font-note')?.textContent ?? null),
    button: await fontOf('.btn'),
    leftover: await cjkLeftovers(),
  }
  await page.screenshot({ path: 'shots/en-garage.png' })

  await page.goto('http://127.0.0.1:5173/#/results', { waitUntil: 'networkidle0' })
  await page.evaluate((json) => window.__apexStore.getState().setResult(JSON.parse(json)), fixture)
  await sleep(1200)
  await page.evaluate(() => window.scrollTo(0, 0))
  const results = {
    note: await fontOf('.font-note'),
    noteText: await page.evaluate(() => document.querySelector('.font-note')?.textContent ?? null),
    leftover: await cjkLeftovers(),
  }
  await page.screenshot({ path: 'shots/en-results.png' })

  await page.goto('http://127.0.0.1:5173/#/what-if', { waitUntil: 'networkidle0' })
  await sleep(1500)
  const whatif = {
    leftover: await cjkLeftovers(),
    notes: await page.evaluate(() => [...document.querySelectorAll('.font-note')].map((n) => n.textContent?.trim()).slice(0, 6)),
  }
  await page.screenshot({ path: 'shots/en-whatif.png' })

  console.log(JSON.stringify({ fontsLoaded, home, guide, garage, results, whatif, errors }, null, 1))
} catch (e) {
  console.log('FAILED', e.message)
} finally {
  await browser.close()
}
