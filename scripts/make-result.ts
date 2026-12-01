import { writeFileSync } from 'node:fs'
import { simulateHeadless } from '../src/engine/headless'
import { getCircuit } from '../src/data/circuits'
import { PRESETS } from '../src/data/presets'
import type { CarSetup } from '../src/types'

const circuit = getCircuit('monaco')
const setup = { ...PRESETS.find((p) => p.id === 'balanced')!.setup } as CarSetup
const result = simulateHeadless({
  circuit,
  laps: 10,
  seed: 2026,
  weatherScenario: 'dry',
  playerDriverId: 'norris',
  playerSetup: setup,
})
writeFileSync('shots/result-fixture.json', JSON.stringify(result))
const p = result.classification.find((c) => c.isPlayer)!
console.log('laps', result.totalLaps, 'player P' + p.position, 'best', p.bestLap, 'pits', p.pitStops, 'events', result.events.length, 'speedMap', result.speedMap?.lap)
