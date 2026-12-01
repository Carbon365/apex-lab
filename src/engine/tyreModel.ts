import type { Compound } from '../types'
import { TYRE_SPECS } from './constants'

function lerpCurve(points: Array<[number, number]>, x: number): number {
  if (x <= points[0][0]) return points[0][1]
  for (let i = 1; i < points.length; i++) {
    if (x <= points[i][0]) {
      const [x0, y0] = points[i - 1]
      const [x1, y1] = points[i]
      const t = (x - x0) / (x1 - x0)
      return y0 + (y1 - y0) * t
    }
  }
  return points[points.length - 1][1]
}

export function isSlick(compound: Compound): boolean {
  return compound === 'soft' || compound === 'medium' || compound === 'hard'
}

export function compoundGripFactor(compound: Compound, wetness: number): number {
  return lerpCurve(TYRE_SPECS[compound].wetCurve, Math.max(0, Math.min(1, wetness)))
}

export function wearGripPenalty(wear: number): number {
  const w = Math.max(0, Math.min(1, wear))
  const base = 0.36 * Math.pow(w, 1.35)
  const cliff = w > 0.86 ? 0.14 * ((w - 0.86) / 0.14) : 0
  return 1 - (base + cliff)
}

export function tempGripFactor(tempC: number): number {
  const d = (tempC - 100) / 45
  return Math.max(0.87, 1 - 0.1 * d * d)
}

export function effectiveGrip(
  compound: Compound,
  wetness: number,
  wear: number,
  tempC: number,
): number {
  return compoundGripFactor(compound, wetness) * wearGripPenalty(wear) * tempGripFactor(tempC)
}

export function wearPerMeter(
  compound: Compound,
  wetness: number,
  driverWearFactor: number,
  suspensionWearFactor: number,
  modeWearMult: number,
  circuitWearFactor: number,
  raceWearScale = 1,
): number {
  const spec = TYRE_SPECS[compound]
  const slick = isSlick(compound)
  const wetMult = slick ? 1 + wetness * 0.15 : wetness < 0.2 ? 1.65 : 1
  return (
    (spec.wearRate / 1000) *
    circuitWearFactor *
    driverWearFactor *
    suspensionWearFactor *
    modeWearMult *
    wetMult *
    raceWearScale
  )
}

export function tyreTempTarget(mode: 'attack' | 'balanced' | 'conserve', wetness: number): number {
  const base = mode === 'attack' ? 96 : mode === 'balanced' ? 88 : 80
  return base + (1 - wetness) * 9
}

export function updateTyreTemp(tempC: number, targetC: number, dt: number): number {
  const k = tempC < targetC ? 0.16 : 0.07
  return tempC + (targetC - tempC) * Math.min(1, k * dt)
}

export function tyreLifeLabel(wear: number): string {
  if (wear < 0.35) return 'FRESH'
  if (wear < 0.7) return 'USED'
  if (wear < 0.88) return 'WORN'
  return 'CLIFF'
}
