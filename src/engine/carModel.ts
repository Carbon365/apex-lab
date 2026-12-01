import type { CarSetup, Circuit, Compound } from '../types'
import { PHYSICS } from './constants'

export interface CarPerf {
  massKg: number
  powerKW: number
  clA: number
  cdA: number
  muBase: number
  brakeDecel: number
  wearFactor: number
  aeroEfficiency: number
  wingAvg: number
  balance: number
}

export function deriveCar(setup: CarSetup, fuelKg = 0): CarPerf {
  const wingAvg = setup.frontWing * 0.45 + setup.rearWing * 0.55
  const clA = 1.15 + 3.05 * (wingAvg / 100)
  const cdA = 0.93 + 0.5 * (wingAvg / 100)
  const powerKW = 555 + 0.45 * setup.powerUnit
  const muBase = 1.55 + 0.0015 * setup.suspension
  const brakeDecel = 43 + 9 * (setup.brakes / 100)
  const wearFactor = 1.06 - 0.0012 * setup.suspension
  return {
    massKg: PHYSICS.massBase + fuelKg,
    powerKW,
    clA,
    cdA,
    muBase,
    brakeDecel,
    wearFactor,
    aeroEfficiency: clA / cdA,
    wingAvg,
    balance: setup.frontWing - setup.rearWing,
  }
}

export function balanceModifier(circuit: Circuit, setup: CarSetup): number {
  const delta = setup.frontWing - setup.rearWing - circuit.idealBalance
  return Math.max(0.968, 1 - Math.abs(delta) * 0.00055)
}

export interface DriverPerf {
  paceFactor: number
  qualifyingPaceFactor: number
  consistency: number
  wetGripBonus: number
  wearFactor: number
  overtakeSkill: number
  defendSkill: number
  racecraft: number
  mistakeBase: number
}

export interface DriverAttributeSet {
  qualifying: number
  racePace: number
  consistency: number
  wetSkill: number
  tyreManagement: number
  overtaking: number
  defending: number
  racecraft: number
}

export function deriveDriver(attrs: DriverAttributeSet): DriverPerf {
  return {
    paceFactor: 1 + (attrs.racePace - 82) * 0.00055,
    qualifyingPaceFactor: 1 + (attrs.qualifying - 82) * 0.00055,
    consistency: attrs.consistency / 100,
    wetGripBonus: (attrs.wetSkill - 70) * 0.0035,
    wearFactor: 1.12 - attrs.tyreManagement * 0.0024,
    overtakeSkill: attrs.overtaking / 100,
    defendSkill: attrs.defending / 100,
    racecraft: attrs.racecraft / 100,
    mistakeBase: 0.0025 + (100 - attrs.consistency) * 0.0008,
  }
}

export function fuelMassForLap(lapsRemaining: number, totalLaps: number): number {
  return PHYSICS.fuelMassFull * Math.max(0, Math.min(1, lapsRemaining / totalLaps))
}

export function tyreWearMultiplier(compound: Compound, wetness: number): number {
  const slick = compound === 'soft' || compound === 'medium' || compound === 'hard'
  if (slick) return 1 - wetness * 0.12
  return wetness < 0.2 ? 1.6 : 1
}
