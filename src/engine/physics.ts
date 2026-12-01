import type { Circuit, CircuitSegment } from '../types'
import type { CarPerf } from './carModel'
import { PHYSICS, TYRE_SPECS } from './constants'

interface SegmentRange {
  start: number
  end: number
  radius: number | null
}

const rangeCache = new WeakMap<Circuit, SegmentRange[]>()

export function getSegmentRanges(circuit: Circuit): SegmentRange[] {
  const cached = rangeCache.get(circuit)
  if (cached) return cached
  const totalDefined = circuit.segments.reduce((acc, s) => acc + s.length, 0)
  const scale = circuit.lapLength / totalDefined
  let cursor = 0
  const ranges = circuit.segments.map((seg) => {
    const length = seg.length * scale
    const range = { start: cursor, end: cursor + length, radius: seg.radius }
    cursor += length
    return range
  })
  rangeCache.set(circuit, ranges)
  return ranges
}

export function radiusAt(circuit: Circuit, distance: number): number | null {
  const ranges = getSegmentRanges(circuit)
  const d = ((distance % circuit.lapLength) + circuit.lapLength) % circuit.lapLength
  for (const range of ranges) {
    if (d < range.end) return range.radius
  }
  return ranges[ranges.length - 1]?.radius ?? null
}

export function segmentAt(circuit: Circuit, distance: number): CircuitSegment {
  const ranges = getSegmentRanges(circuit)
  const d = ((distance % circuit.lapLength) + circuit.lapLength) % circuit.lapLength
  for (let i = 0; i < ranges.length; i++) {
    if (d < ranges[i].end) return circuit.segments[i]
  }
  return circuit.segments[circuit.segments.length - 1]
}

export function cornerSpeed(perf: CarPerf, mu: number, radius: number): number {
  const aeroK = (0.5 * PHYSICS.airDensity * perf.clA * PHYSICS.corneringAeroEfficiency) / perf.massKg
  const denom = 1 / radius - mu * aeroK
  if (denom <= 0.0004) return PHYSICS.cornerSpeedCap
  return Math.min(PHYSICS.cornerSpeedCap, Math.sqrt((mu * PHYSICS.gravity) / denom))
}

export function topSpeed(perf: CarPerf): number {
  let lo = 15
  let hi = 135
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    const resist =
      0.5 * PHYSICS.airDensity * perf.cdA * mid * mid +
      PHYSICS.rollingCoeff * perf.massKg * PHYSICS.gravity
    const power = (perf.powerKW * 1000 * PHYSICS.drivetrainEfficiency) / mid
    if (power > resist) lo = mid
    else hi = mid
  }
  return lo
}

export function accelAt(v: number, perf: CarPerf, mu: number): number {
  const vv = Math.max(v, 3)
  const aeroAcc = (0.5 * PHYSICS.airDensity * perf.clA * vv * vv) / perf.massKg
  const traction = mu * (PHYSICS.gravity + aeroAcc) * PHYSICS.tractionFactor
  const powerAcc =
    (perf.powerKW * 1000 * PHYSICS.drivetrainEfficiency) / (perf.massKg * vv) -
    (0.5 * PHYSICS.airDensity * perf.cdA * vv * vv) / perf.massKg -
    PHYSICS.rollingCoeff * PHYSICS.gravity
  return Math.max(0, Math.min(traction, powerAcc, 16))
}

export function brakeAt(v: number, perf: CarPerf, mu: number): number {
  const aeroDec =
    (0.5 * PHYSICS.airDensity * perf.clA * PHYSICS.brakingAeroEfficiency * v * v) / perf.massKg
  const tyreLimited = mu * (PHYSICS.gravity + aeroDec)
  const dragDec = (0.5 * PHYSICS.airDensity * perf.cdA * v * v) / perf.massKg
  return Math.min(perf.brakeDecel, tyreLimited) + dragDec * 0.6
}

export interface SpeedProfile {
  ds: number
  count: number
  v: Float64Array
  lapTime: number
  topSpeed: number
}

export function buildSpeedProfile(
  circuit: Circuit,
  perf: CarPerf,
  mu: number,
  paceFactor = 1,
): SpeedProfile {
  const ds = PHYSICS.profileStep
  const count = Math.ceil(circuit.lapLength / ds)
  const vLimit = new Float64Array(count)
  const vTop = topSpeed(perf)
  for (let i = 0; i < count; i++) {
    const radius = radiusAt(circuit, i * ds)
    vLimit[i] = radius
      ? Math.min(PHYSICS.cornerSpeedCap, cornerSpeed(perf, mu, radius))
      : vTop
  }

  const copies = 3
  const total = count * copies
  const v = new Float64Array(total)
  for (let c = 0; c < copies; c++) v.set(vLimit, c * count)

  for (let pass = 0; pass < 2; pass++) {
    for (let i = total - 2; i >= 0; i--) {
      const brake = brakeAt(v[i + 1], perf, mu)
      const limit = Math.sqrt(v[i + 1] * v[i + 1] + 2 * brake * ds)
      if (v[i] > limit) v[i] = limit
    }
    for (let i = 1; i < total; i++) {
      const accel = accelAt(v[i - 1], perf, mu)
      const limit = Math.sqrt(v[i - 1] * v[i - 1] + 2 * accel * ds)
      if (v[i] > limit) v[i] = limit
    }
  }

  const mid = v.slice(count, 2 * count)
  let lapTime = 0
  for (let i = 0; i < count; i++) {
    const speed = Math.max(3, mid[i] * paceFactor)
    mid[i] = Math.min(speed, vTop * 1.01)
    const next = i + 1 < count ? mid[i + 1] : mid[0]
    lapTime += (2 * ds) / Math.max(3, speed + next)
  }
  return { ds, count, v: mid, lapTime, topSpeed: vTop }
}

export function profileSpeedAt(profile: SpeedProfile, sFraction: number): number {
  const f = ((sFraction % 1) + 1) % 1
  const idx = f * profile.count
  const i0 = Math.floor(idx) % profile.count
  const i1 = (i0 + 1) % profile.count
  const t = idx - Math.floor(idx)
  return profile.v[i0] + (profile.v[i1] - profile.v[i0]) * t
}

export function estimateLapTime(
  circuit: Circuit,
  perf: CarPerf,
  gripFactor: number,
  paceFactor = 1,
  balanceMod = 1,
): number {
  const mu = perf.muBase * gripFactor * balanceMod
  return buildSpeedProfile(circuit, perf, mu, paceFactor).lapTime
}

export function compoundBaseGrip(compound: keyof typeof TYRE_SPECS): number {
  return TYRE_SPECS[compound].grip
}
