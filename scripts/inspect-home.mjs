import puppeteer from 'puppeteer-core'

const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  defaultViewport: { width: 1920, height: 1080 },
  args: ['--hide-scrollbars'],
})
const page = await browser.newPage()
await page.goto('http://127.0.0.1:5173/#/', { waitUntil: 'networkidle2' })
await new Promise((r) => setTimeout(r, 700))
const homeInfo = await page.evaluate(() => {
  const tagline = [...document.querySelectorAll('p')].find((p) => p.textContent.includes('工程化制胜'))
  const s = tagline ? getComputedStyle(tagline) : null
  return s ? { font: s.fontFamily, cls: tagline.className, size: s.fontSize } : null
})
await page.goto('http://127.0.0.1:5173/#/setup', { waitUntil: 'networkidle2' })
await new Promise((r) => setTimeout(r, 700))
const info = await page.evaluate(() => {
  const reds = [...document.querySelectorAll('*')]
    .filter((el) => {
      const s = getComputedStyle(el)
      const r = el.getBoundingClientRect()
      return (
        r.height <= 4 &&
        r.width > 40 &&
        r.top >= 55 &&
        r.top <= 90 &&
        (s.backgroundColor.includes('255, 52, 52') || s.backgroundColor === 'rgb(255, 52, 52)')
      )
    })
    .map((el) => ({
      tag: el.tagName,
      cls: el.className?.toString().slice(0, 120),
      rect: (() => {
        const r = el.getBoundingClientRect()
        return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }
      })(),
      parent: el.parentElement?.tagName,
      parentCls: el.parentElement?.className?.toString().slice(0, 160),
    }))
  return { reds }
})
console.log('HOME', JSON.stringify(homeInfo, null, 2))
console.log('SETUP', JSON.stringify(info, null, 2))
await page.screenshot({ path: 'qa-final/inspect-setup.png' })
await browser.close()
