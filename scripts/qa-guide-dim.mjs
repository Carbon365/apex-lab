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

await page.goto(`${base}#/guide`, { waitUntil: 'networkidle0' })
await sleep(1000)
const candidates = await page.evaluate(() =>
  [...document.querySelectorAll('a')]
    .filter((a) => /选择车手|Pick a driver/.test(a.textContent))
    .map((a) => ({ href: a.getAttribute('href'), text: a.textContent.trim().slice(0, 30), cls: a.className.slice(0, 60) })),
)
console.log('candidates', JSON.stringify(candidates))
await page.evaluate(() => {
  const a = [...document.querySelectorAll('a')].find((x) => /选择车手/.test(x.textContent))
  a?.click()
})
await sleep(900)
console.log('hash after click', await page.evaluate(() => location.hash))
await page.screenshot({ path: 'shots/prod-guide-click.png' })

// garage dim
await page.goto(`${base}#/garage`, { waitUntil: 'networkidle0' })
await sleep(900)
const row = await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => /前翼|Front wing/.test(x.textContent) && x.getBoundingClientRect().height < 140)
  if (!b) return null
  const r = b.getBoundingClientRect()
  return { x: r.x + r.width / 2, y: r.y + r.height / 2, text: b.textContent.trim().slice(0, 20) }
})
console.log('row', JSON.stringify(row))
if (row) {
  await page.mouse.move(row.x, row.y)
  await sleep(500)
  const dim = await page.evaluate(() => {
    const r = [...document.querySelectorAll('svg rect')].find((x) => x.getAttribute('mask')?.includes('partDimMask'))
    return r ? getComputedStyle(r).opacity : null
  })
  console.log('dim opacity', dim)
  await page.screenshot({ path: 'shots/prod-garage-hover.png' })
}
console.log('errors', JSON.stringify(errors))
await browser.close()
