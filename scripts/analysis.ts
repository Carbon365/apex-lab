import { getCircuit } from '../src/data/circuits'
import { PRESETS } from '../src/data/presets'
import { deriveCar, balanceModifier } from '../src/engine/carModel'
import { buildSpeedProfile, getSegmentRanges } from '../src/engine/physics'
import { formatRaceTime } from '../src/engine/raceEngine'

const circuit = getCircuit('monza')
const ranges = getSegmentRanges(circuit)

for (const preset of PRESETS) {
  const perf = deriveCar(preset.setup, 0)
  const mu = perf.muBase * balanceModifier(circuit, preset.setup)
  const profile = buildSpeedProfile(circuit, perf, mu, 1)
  const times: Record<string, number> = {}
  let total = 0
  for (let i = 0; i < profile.count; i++) {
    const d = i * profile.ds
    const segIndex = ranges.findIndex((r) => d < r.end)
    const seg = circuit.segments[Math.max(0, segIndex)]
    const time = profile.ds / Math.max(3, profile.v[i])
    times[seg.name] = (times[seg.name] ?? 0) + time
    total += time
  }
  console.log(`\n${preset.label}: ${formatRaceTime(profile.lapTime)} top ${Math.round(profile.topSpeed * 3.6)}`)
  for (const seg of circuit.segments) {
    console.log(`  ${seg.name.padEnd(22)} ${(times[seg.name] ?? 0).toFixed(2)}s`)
  }
  console.log('  sum', total.toFixed(2))
}

const low = deriveCar(PRESETS[2].setup, 0)
const high = deriveCar(PRESETS[0].setup, 0)
console.log('\nlow drag clA/cdA', low.clA.toFixed(2), low.cdA.toFixed(2), 'high', high.clA.toFixed(2), high.cdA.toFixed(2))
console.log('low drag power', low.powerKW, 'high', high.powerKW)
