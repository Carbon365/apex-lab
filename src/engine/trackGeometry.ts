import type { Circuit } from '../types'

export interface TrackSample {
  x: number
  y: number
  dist: number
}

export interface TrackGeometry {
  path: string
  samples: TrackSample[]
  totalLength: number
  at: (fraction: number) => { x: number; y: number; angle: number }
}

const cache = new Map<string, TrackGeometry>()

function cr(p0: number[], p1: number[], p2: number[], p3: number[], t: number): [number, number] {
  const t2 = t * t
  const t3 = t2 * t
  return [
    0.5 *
      (2 * p1[0] +
        (-p0[0] + p2[0]) * t +
        (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
        (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 *
      (2 * p1[1] +
        (-p0[1] + p2[1]) * t +
        (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
        (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ]
}

export function getTrackGeometry(circuit: Circuit): TrackGeometry {
  const cached = cache.get(circuit.id)
  if (cached) return cached
  const pts = circuit.outline
  const n = pts.length
  const pt = (i: number) => pts[((i % n) + n) % n]

  let path = `M ${pts[0][0]} ${pts[0][1]} `
  for (let i = 0; i < n; i++) {
    const p0 = pt(i - 1)
    const p1 = pt(i)
    const p2 = pt(i + 1)
    const p3 = pt(i + 2)
    const c1x = p1[0] + (p2[0] - p0[0]) / 6
    const c1y = p1[1] + (p2[1] - p0[1]) / 6
    const c2x = p2[0] - (p3[0] - p1[0]) / 6
    const c2y = p2[1] - (p3[1] - p1[1]) / 6
    path += `C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2[0]} ${p2[1]} `
  }
  path += 'Z'

  const samples: TrackSample[] = []
  const STEPS = 20
  let dist = 0
  let prev: [number, number] | null = null
  for (let i = 0; i < n; i++) {
    const p0 = pt(i - 1)
    const p1 = pt(i)
    const p2 = pt(i + 1)
    const p3 = pt(i + 2)
    for (let s = 0; s < STEPS; s++) {
      const p = cr(p0, p1, p2, p3, s / STEPS)
      if (prev) dist += Math.hypot(p[0] - prev[0], p[1] - prev[1])
      samples.push({ x: p[0], y: p[1], dist })
      prev = p
    }
  }
  const first = samples[0]
  dist += Math.hypot(first.x - (prev as [number, number])[0], first.y - (prev as [number, number])[1])
  samples.push({ x: first.x, y: first.y, dist })
  const totalLength = dist

  const at = (fraction: number) => {
    const f = ((fraction % 1) + 1) % 1
    const target = f * totalLength
    let lo = 0
    let hi = samples.length - 1
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1
      if (samples[mid].dist < target) lo = mid
      else hi = mid
    }
    const a = samples[lo]
    const b = samples[hi]
    const span = b.dist - a.dist || 1
    const t = Math.max(0, Math.min(1, (target - a.dist) / span))
    const x = a.x + (b.x - a.x) * t
    const y = a.y + (b.y - a.y) * t
    const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
    return { x, y, angle }
  }

  const geometry: TrackGeometry = { path, samples, totalLength, at }
  cache.set(circuit.id, geometry)
  return geometry
}
