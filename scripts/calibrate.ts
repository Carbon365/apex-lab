import { CIRCUITS, getCircuit } from '../src/data/circuits'
import { PRESETS } from '../src/data/presets'
import { DRIVERS, getDriver } from '../src/data/drivers'
import { deriveCar, balanceModifier } from '../src/engine/carModel'
import { buildSpeedProfile } from '../src/engine/physics'
import { simulateHeadless } from '../src/engine/headless'
import { formatRaceTime } from '../src/engine/raceEngine'

console.log('=== QUALIFYING-STYLE LAP ESTIMATES (soft, low fuel, reference driver) ===')
for (const circuit of CIRCUITS) {
  console.log(`\n${circuit.name} (${circuit.lapLength} m)`)
  for (const preset of PRESETS) {
    const perf = deriveCar(preset.setup, 0)
    const mu = perf.muBase * balanceModifier(circuit, preset.setup)
    const profile = buildSpeedProfile(circuit, perf, mu, 1)
    console.log(`  ${preset.label.padEnd(16)} ${formatRaceTime(profile.lapTime)}  top ${Math.round(profile.topSpeed * 3.6)} km/h`)
  }
}

console.log('\n=== RACE SIMULATION: Monaco, 10 laps, dry, seed 2026 ===')
const t0 = Date.now()
const result = simulateHeadless({
  circuit: getCircuit('monaco'),
  laps: 10,
  seed: 2026,
  weatherScenario: 'dry',
  playerDriverId: 'varga',
  playerSetup: PRESETS[1].setup,
})
console.log(`sim time ${Date.now() - t0}ms, duration ${formatRaceTime(result.duration)}`)
for (const car of result.classification) {
  const laps = car.laps.map((l) => l.lapTime)
  const avg = laps.length ? laps.reduce((a, b) => a + b, 0) / laps.length : 0
  console.log(
    `P${car.position} ${car.code} ${car.isPlayer ? '*' : ' '} total=${formatRaceTime(car.totalTime)} best=${formatRaceTime(
      car.bestLap,
    )} avg=${formatRaceTime(avg)} pits=${car.pitStops} mistakes=${car.mistakes} max=${car.maxSpeed}km/h`,
  )
}
console.log('Weather:', result.weatherTimeline.at(-1)?.state, 'events:', result.events.length)
console.log('First events:')
for (const e of result.events.slice(0, 12)) console.log(`  ${formatRaceTime(e.t)} [${e.type}] ${e.message}`)

console.log('\n=== DETERMINISM CHECK ===')
const r2 = simulateHeadless({
  circuit: getCircuit('monaco'),
  laps: 10,
  seed: 2026,
  weatherScenario: 'dry',
  playerDriverId: 'varga',
  playerSetup: PRESETS[1].setup,
})
const a = result.classification.map((c) => `${c.code}:${c.totalTime}`).join('|')
const b = r2.classification.map((c) => `${c.code}:${c.totalTime}`).join('|')
console.log(a === b ? 'PASS — identical results with same seed' : 'FAIL — results differ')

console.log('\n=== SETUP-TRACK FIT CHECK ===')
for (const circuit of CIRCUITS) {
  const rows = PRESETS.map((preset) => {
    const perf = deriveCar(preset.setup, 0)
    const mu = perf.muBase * balanceModifier(circuit, preset.setup)
    const p = buildSpeedProfile(circuit, perf, mu, 1)
    return { label: preset.label, lap: p.lapTime, top: p.topSpeed * 3.6 }
  }).sort((a, b) => a.lap - b.lap)
  console.log(`${circuit.name}: best = ${rows[0].label} ${formatRaceTime(rows[0].lap)} (${rows.map((r) => r.label + ' ' + formatRaceTime(r.lap)).join(' | ')})`)
}

console.log('\n=== DRIVER SPREAD MONACO ===')
for (const driver of DRIVERS.slice(0, 2)) {
  console.log(driver.name, JSON.stringify(driver.attributes))
}
const ra3 = simulateHeadless({
  circuit: getCircuit('silverstone'),
  laps: 6,
  seed: 77,
  weatherScenario: 'lateRain',
  playerDriverId: 'takeda',
  playerSetup: PRESETS[1].setup,
})
console.log('Rain race classification:')
for (const car of ra3.classification) {
  console.log(
    `P${car.position} ${car.code} total=${formatRaceTime(car.totalTime)} best=${formatRaceTime(car.bestLap)} pits=${car.pitStops}`,
  )
}
console.log('Weather events:', ra3.events.filter((e) => e.type === 'weather').map((e) => e.message))
console.log('Pit events:', ra3.events.filter((e) => e.type === 'pit').length)
console.log('Driver used:', getDriver('takeda').archetypeLabel)
