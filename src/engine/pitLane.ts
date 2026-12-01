import type { Circuit } from '../types'
import { PIT } from './constants'
import { getTrackGeometry } from './trackGeometry'

export interface PitPoint {
  x: number
  y: number
  angle: number
}

export interface PitBox {
  index: number
  center: PitPoint
  width: number
  depth: number
  progress: number
}

export interface PitLane {
  points: PitPoint[]
  path: string
  length: number
  side: 1 | -1
  boxes: PitBox[]
  /** Arc-length progress (0..1) of each box centre. */
  boxProgress: number[]
  pointAt: (progress: number) => PitPoint
}

const cache = new Map<string, PitLane>()

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

export function getPitLane(circuit: Circuit): PitLane {
  const cached = cache.get(circuit.id)
  if (cached) return cached

  const geometry = getTrackGeometry(circuit)
  const centroid = circuit.outline.reduce(
    (acc, [x, y]) => ({ x: acc.x + x / circuit.outline.length, y: acc.y + y / circuit.outline.length }),
    { x: 0, y: 0 },
  )
  const mid = geometry.at(PIT.rejoinFraction / 2)
  const midRad = (mid.angle * Math.PI) / 180
  const nx = -Math.sin(midRad)
  const ny = Math.cos(midRad)
  const side: 1 | -1 =
    (mid.x + nx * 40 - centroid.x) ** 2 + (mid.y + ny * 40 - centroid.y) ** 2 >
    (mid.x - nx * 40 - centroid.x) ** 2 + (mid.y - ny * 40 - centroid.y) ** 2
      ? 1
      : -1

  const STEPS = 64
  const raw: { x: number; y: number }[] = []
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS
    const p = geometry.at(t * PIT.rejoinFraction)
    const rad = (p.angle * Math.PI) / 180
    // Zero offset at both ends keeps entry and rejoin continuous with the racing line;
    // the plateau holds the lane parallel to the straight for the service bays.
    const window = smoothstep(0, 0.28, t) * smoothstep(1, 0.72, t)
    const offset = (PIT.baseOffset + PIT.bulge) * window
    raw.push({
      x: p.x - Math.sin(rad) * offset * side,
      y: p.y + Math.cos(rad) * offset * side,
    })
  }

  const points: PitPoint[] = raw.map((p, i) => {
    const a = raw[Math.max(0, i - 1)]
    const b = raw[Math.min(raw.length - 1, i + 1)]
    return { x: p.x, y: p.y, angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI }
  })

  const cum: number[] = [0]
  for (let i = 1; i < points.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y))
  }
  const length = cum[cum.length - 1]

  const pointAt = (progress: number): PitPoint => {
    const clamped = Math.max(0, Math.min(1, progress))
    const target = clamped * length
    let lo = 0
    let hi = cum.length - 1
    while (lo < hi - 1) {
      const m = (lo + hi) >> 1
      if (cum[m] < target) lo = m
      else hi = m
    }
    const span = cum[hi] - cum[lo] || 1
    const t = Math.max(0, Math.min(1, (target - cum[lo]) / span))
    const a = points[lo]
    const b = points[hi]
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
    }
  }

  const width = Math.min(24, Math.max(11, length * 0.13))
  const depth = Math.min(15, Math.max(8, width * 0.62))
  const gap = width * 0.42
  const spacing = width + gap
  const boxes: PitBox[] = Array.from({ length: PIT.boxes }, (_, index) => {
    const progress = Math.max(0.24, Math.min(0.76, 0.5 + ((index - (PIT.boxes - 1) / 2) * spacing) / length))
    const at = pointAt(progress)
    const rad = (at.angle * Math.PI) / 180
    const outward = PIT.laneWidth / 2 + depth / 2 + 1.5
    return {
      index,
      progress,
      width,
      depth,
      center: {
        x: at.x - Math.sin(rad) * outward * side,
        y: at.y + Math.cos(rad) * outward * side,
        angle: at.angle,
      },
    }
  })

  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' ')

  const lane: PitLane = {
    points,
    path,
    length,
    side,
    boxes,
    boxProgress: boxes.map((b) => b.progress),
    pointAt,
  }
  cache.set(circuit.id, lane)
  return lane
}
