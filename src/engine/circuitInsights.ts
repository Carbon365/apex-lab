import type { Circuit, CircuitSegment, Compound, PresetId } from '../types'
import { PRESETS } from '../data/presets'
import { balanceModifier, deriveCar } from './carModel'
import { estimateLapTime } from './physics'
import { TYRE_SPECS } from './constants'

export function formatLength(m: number) {
  return `${Math.round(m).toLocaleString()} M`
}

export function flagEmoji(code: string) {
  return code
    .toUpperCase()
    .replace(/./g, (ch) => String.fromCodePoint(127397 + ch.charCodeAt(0)))
}

export function cornerCount(circuit: Circuit) {
  return circuit.segments.filter((s) => s.radius !== null).length
}

export function modelLength(circuit: Circuit) {
  return circuit.segments.reduce((acc, s) => acc + s.length, 0)
}

export function fastShare(circuit: Circuit) {
  const total = modelLength(circuit)
  const fast = circuit.segments
    .filter((s) => s.type === 'straight' || s.type === 'fast')
    .reduce((acc, s) => acc + s.length, 0)
  return total > 0 ? fast / total : 0
}

export function segmentFraction(circuit: Circuit, segmentId: string): number | null {
  const total = modelLength(circuit)
  let acc = 0
  for (const s of circuit.segments) {
    if (s.id === segmentId) return (acc + s.length / 2) / total
    acc += s.length
  }
  return null
}

export interface PresetChoice {
  id: PresetId
  label: string
  lap: number
  setup: {
    frontWing: number
    rearWing: number
    powerUnit: number
    suspension: number
    brakes: number
    tyreCompound: Compound
  }
}

export function bestPresetFor(circuit: Circuit): PresetChoice {
  let best: PresetChoice = {
    id: 'balanced',
    label: 'Balanced',
    lap: Infinity,
    setup: PRESETS[1].setup,
  }
  for (const preset of PRESETS) {
    const perf = deriveCar(preset.setup, 0)
    const lap = estimateLapTime(
      circuit,
      perf,
      TYRE_SPECS[preset.setup.tyreCompound].grip,
      1,
      balanceModifier(circuit, preset.setup),
    )
    if (lap < best.lap) best = { id: preset.id, label: preset.label, lap, setup: preset.setup }
  }
  return best
}

export function presetName(id: PresetId, lang: 'en' | 'zh') {
  const names: Record<string, [string, string]> = {
    highDf: ['High downforce', '高下压力'],
    balanced: ['Balanced', '均衡'],
    lowDrag: ['Low drag', '低阻力'],
    custom: ['Custom', '自定义'],
  }
  return names[id]?.[lang === 'zh' ? 1 : 0] ?? id
}

export interface SectorSummary {
  id: 'S1' | 'S2' | 'S3'
  start: number
  end: number
  length: number
  corners: number
  fastShare: number
  segments: CircuitSegment[]
}

// Equal thirds of the modelled lap; official sector lines are not published with this model.
export function sectorSummaries(circuit: Circuit): SectorSummary[] {
  const total = modelLength(circuit)
  const bounds = [0, total / 3, (total * 2) / 3, total]
  return (['S1', 'S2', 'S3'] as const).map((id, idx) => {
    const start = bounds[idx]
    const end = bounds[idx + 1]
    let acc = 0
    const segments: CircuitSegment[] = []
    for (const seg of circuit.segments) {
      const segStart = acc
      const segEnd = acc + seg.length
      acc = segEnd
      if (segEnd > start && segStart < end) segments.push(seg)
    }
    const corners = segments.filter((s) => s.radius !== null).length
    const fast = segments
      .filter((s) => s.type === 'straight' || s.type === 'fast')
      .reduce((a, s) => a + s.length, 0)
    return {
      id,
      start,
      end,
      length: end - start,
      corners,
      fastShare: end > start ? fast / (end - start) : 0,
      segments,
    }
  })
}

// Inferred from long straights in the model; not the official DRS layout.
export function drsZones(circuit: Circuit, minLength = 600): CircuitSegment[] {
  return circuit.segments.filter((s) => s.type === 'straight' && s.length >= minLength)
}

export function topNeeds(circuit: Circuit, count = 2) {
  const entries = Object.entries(circuit.character) as Array<
    [keyof Circuit['character'], number]
  >
  return entries.sort((a, b) => b[1] - a[1]).slice(0, count)
}

export function needLabel(key: keyof Circuit['character'], lang: 'en' | 'zh') {
  const labels: Record<string, [string, string]> = {
    downforce: ['Downforce', '下压力'],
    power: ['Power', '功率'],
    braking: ['Braking', '制动'],
    traction: ['Traction', '牵引'],
    tyreStress: ['Tyre stress', '轮胎负荷'],
  }
  return labels[key]?.[lang === 'zh' ? 1 : 0] ?? key
}
