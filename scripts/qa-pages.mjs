import puppeteer from 'puppeteer-core'

const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  defaultViewport: { width: 1440, height: 900 },
  args: ['--hide-scrollbars'],
})
const page = await browser.newPage()
for (const [name, path] of [
  ['garage', '/garage'],
  ['drivers', '/drivers'],
  ['circuits', '/circuits'],
  ['whatif', '/what-if'],
  ['results', '/results'],
  ['sources', '/sources'],
]) {
  await page.goto(`http://127.0.0.1:5173/#${path}`, { waitUntil: 'networkidle2' })
  await new Promise((r) => setTimeout(r, 900))
  await page.screenshot({ path: `qa-final/page-${name}.png` })
}
await browser.close()
