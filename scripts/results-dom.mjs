import fs from 'node:fs'
import puppeteer from 'puppeteer-core'
const fixture = fs.readFileSync('shots/result-fixture.json', 'utf8')
const browser = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 1000 })
await page.goto('http://127.0.0.1:5173/#/results', { waitUntil: 'networkidle0' })
await new Promise((r) => setTimeout(r, 400))
await page.evaluate((json) => { window.__apexStore.getState().setResult(JSON.parse(json)) }, fixture)
await new Promise((r) => setTimeout(r, 1200))
const out = await page.evaluate(() => {
  const panels = [...document.querySelectorAll('div')]
  const km = panels.find((d) => d.textContent && d.textContent.includes('KEY MOMENTS') && d.querySelector('.max-h-\\[360px\\]'))
  const kmText = document.querySelector('.max-h-\\[360px\\]')?.innerText.slice(0, 700)
  const pace = [...document.querySelectorAll('div')].find((d) => d.textContent?.includes('LAP TIME EVOLUTION') && d.querySelector('svg'))
  const ticks = pace ? [...pace.querySelectorAll('.recharts-xAxis .recharts-cartesian-axis-tick-value')].map((t) => t.textContent) : []
  const lines = pace ? pace.querySelectorAll('.recharts-line path').length : 0
  return { kmText, ticks, lines }
})
console.log(JSON.stringify(out, null, 1))
await browser.close()
