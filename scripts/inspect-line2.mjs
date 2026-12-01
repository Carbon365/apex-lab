import puppeteer from 'puppeteer-core'

const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  defaultViewport: { width: 1920, height: 1080, deviceScaleFactor: 2 },
  args: ['--hide-scrollbars'],
})
const page = await browser.newPage()
await page.goto('http://127.0.0.1:5173/#/setup', { waitUntil: 'networkidle2' })
await new Promise((r) => setTimeout(r, 800))
await page.screenshot({ path: 'qa-final/top-crop2.png', clip: { x: 300, y: 55, width: 800, height: 45 } })
const info = await page.evaluate(() => {
  const out = []
  const seen = new Set()
  for (const y of [66, 68, 70, 72, 74, 76]) {
    let el = document.elementFromPoint(950, y)
    while (el && !seen.has(el)) {
      seen.add(el)
      const s = getComputedStyle(el)
      const r = el.getBoundingClientRect()
      out.push({
        y,
        tag: el.tagName,
        cls: String(el.className).slice(0, 110),
        rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
        bg: s.backgroundColor,
        bt: `${s.borderTopWidth} ${s.borderTopColor}`,
        bb: `${s.borderBottomWidth} ${s.borderBottomColor}`,
        shadow: s.boxShadow === 'none' ? '' : s.boxShadow.slice(0, 80),
      })
      el = el.parentElement
    }
  }
  return out
})
console.log(JSON.stringify(info, null, 2))
await browser.close()
