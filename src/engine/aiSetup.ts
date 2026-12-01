import type { CarSetup, Circuit, Compound, Driver, DriverAttributes } from '../types'
import { driverRng } from './rng'
import { balanceModifier, deriveCar, deriveDriver } from './carModel'
import { compoundGripFactor, tempGripFactor, wearGripPenalty } from './tyreModel'
import { buildSpeedProfile } from './physics'

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

export function generateAiSetup(seed: number, circuit: Circuit, driver: Driver, wetness = 0): CarSetup {
  const rng = driverRng(seed, driver.id, `setup-${circuit.id}`)
  const baseWing = 15 + circuit.character.downforce * 0.75 + rng.range(-5, 6)
  const front = clamp(
    Math.round(baseWing + rng.range(-8, 8) + (driver.archetype === 'qualifier' ? 2 : 0)),
    12,
    98,
  )
  const rear = clamp(
    Math.round(baseWing + rng.range(-6, 8) + (driver.archetype === 'rainmaster' ? 2 : 0)),
    12,
    98,
  )
  const powerUnit = clamp(
    Math.round(rng.range(56, 90) + (driver.archetype === 'aggressor' ? 3 : 0)),
    40,
    100,
  )
  const suspension = clamp(
    Math.round(rng.range(46, 82) + (driver.archetype === 'strategist' ? 4 : 0)),
    30,
    100,
  )
  const brakes = clamp(Math.round(rng.range(50, 84)), 30, 100)

  let tyre: Compound
  if (wetness > 0.6) tyre = 'wet'
  else if (wetness > 0.25) tyre = 'inter'
  else if (driver.archetype === 'aggressor' || driver.archetype === 'qualifier') tyre = 'soft'
  else if (driver.archetype === 'strategist' || driver.archetype === 'metronome') {
    tyre = circuit.wearFactor > 1.05 || rng.chance(0.45) ? 'hard' : 'medium'
  } else tyre = rng.chance(0.68) ? 'medium' : rng.chance(0.5) ? 'soft' : 'hard'

  return { frontWing: front, rearWing: rear, powerUnit, suspension, brakes, tyreCompound: tyre }
}

export interface GridEntry {
  driverId: string
  lapTime: number
  position: number
}

export function predictQualifying(opts: {
  circuit: Circuit
  seed: number
  playerDriverId: string
  playerSetup: CarSetup
  playerProfile?: DriverAttributes
  drivers: Driver[]
}): GridEntry[] {
  const { circuit, seed, playerDriverId, playerSetup, playerProfile, drivers } = opts
  const entries = drivers.map((driver) => {
    const isPlayer = driver.id === playerDriverId
    const setup = isPlayer ? playerSetup : generateAiSetup(seed, circuit, driver, 0)
    const perf = deriveCar(setup, 0)
    const attrs = isPlayer && playerProfile ? playerProfile : driver.attributes
    const driverPerf = deriveDriver(attrs)
    const grip = compoundGripFactor('soft', 0) * wearGripPenalty(0) * tempGripFactor(100)
    const mu = perf.muBase * grip * balanceModifier(circuit, setup)
    const profile = buildSpeedProfile(circuit, perf, mu, driverPerf.qualifyingPaceFactor)
    const rng = driverRng(seed, driver.id, `quali-${circuit.id}`)
    const noise = rng.normal(0, 0.22 * (1.6 - attrs.consistency / 100))
    return { driverId: driver.id, lapTime: profile.lapTime + noise, position: 0 }
  })
  entries.sort((a, b) => a.lapTime - b.lapTime)
  entries.forEach((e, i) => (e.position = i + 1))
  return entries
}
