import { mkdir, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'

const sessions = JSON.parse(
  await (await import('node:fs/promises')).readFile('scripts/f1data/raw/sessions.json', 'utf8'),
)
const endpoints = ['laps', 'stints', 'pit', 'position', 'weather', 'race_control']
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

for (const s of sessions) {
  const dir = `scripts/f1data/raw/openf1/${s.session_key}`
  await mkdir(dir, { recursive: true })
  for (const ep of endpoints) {
    const file = `${dir}/${ep}.json`
    if (existsSync(file)) continue
    const url = `https://api.openf1.org/v1/${ep}?session_key=${s.session_key}`
    for (let attempt = 0; attempt < 4; attempt++) {
      const res = await fetch(url)
      if (res.ok) {
        const text = await res.text()
        await writeFile(file, text)
        console.log(`${s.session_key} ${ep} ${text.length}`)
        break
      }
      console.warn(`${s.session_key} ${ep} HTTP ${res.status}, retry ${attempt + 1}`)
      await sleep(1200 * (attempt + 1))
    }
    await sleep(380)
  }
}

const drivers = await fetch('https://api.openf1.org/v1/drivers?year=2025')
await writeFile('scripts/f1data/raw/openf1/drivers-2025.json', await drivers.text())
console.log('drivers done')
