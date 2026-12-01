import puppeteer from 'puppeteer-core'

const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  defaultViewport: { width: 1920, height: 1080 },
  args: ['--hide-scrollbars'],
})
const page = await browser.newPage()
await page.goto('http://127.0.0.1:5173/#/setup', { waitUntil: 'networkidle2' })
await new Promise((r) => setTimeout(r, 800))
await page.screenshot({ path: 'qa-final/top-crop.png', clip: { x: 400, y: 0, width: 1000, height: 150 } })
const info = await page.evaluate(() => {
  const hits = []
  for (const el of document.querySelectorAll('*')) {
    const r = el.getBoundingClientRect()
    if (r.top < 60 || r.top > 95 || r.width < 30) continue
    const s = getComputedStyle(el)
    for (const pseudo of [null, '::before', '::after']) {
      const ps = getComputedStyle(el, pseudo)
      const bg = ps.backgroundColor
      if (bg === 'rgb(255, 52, 52)' || ps.borderTopColor === 'rgb(255, 52, 52)' || ps.borderBottomColor === 'rgb(255, 52, 52)') {
        hits.push({
          tag: el.tagName,
          pseudo: pseudo || 'self',
          cls: String(el.className).slice(0, 140),
          rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
          bg,
          bt: ps.borderTopWidth + ' ' + ps.borderTopColor,
          bb: ps.borderBottomWidth + ' ' + ps.borderBottomColor,
        })
      }
    }
  }
  return hits
})
console.log(JSON.stringify(info, null, 2))
await browser.close()
