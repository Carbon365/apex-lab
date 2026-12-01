import type { Compound, DrivingMode } from '../types'
import { isSlick } from './tyreModel'

const WEAR_THRESHOLD: Record<Compound, number> = {
  soft: 0.58,
  medium: 0.64,
  hard: 0.68,
  inter: 0.66,
  wet: 0.68,
}

export function decideAiPitTarget(opts: {
  compound: Compound
  wear: number
  wetness: number
  lapsRemaining: number
}): Compound | null {
  const { compound, wear, wetness, lapsRemaining } = opts
  if (lapsRemaining <= 2) return null

  if (wetness > 0.3) {
    if (isSlick(compound)) return wetness >= 0.68 ? 'wet' : 'inter'
    if (compound === 'inter' && wetness >= 0.82) return 'wet'
  }
  if (wetness < 0.16) {
    if (compound === 'wet' || compound === 'inter') {
      return lapsRemaining <= 7 ? 'soft' : 'medium'
    }
  }

  if (wear > WEAR_THRESHOLD[compound]) {
    if (wetness > 0.3) return wetness >= 0.68 ? 'wet' : 'inter'
    if (lapsRemaining <= 6) return 'soft'
    if (lapsRemaining <= 14) return 'medium'
    return 'hard'
  }
  return null
}

export function decideAiMode(opts: {
  wear: number
  gapAhead: number
  lapsRemaining: number
  wetness: number
}): DrivingMode {
  const { wear, gapAhead, lapsRemaining, wetness } = opts
  if (wetness > 0.25) return 'conserve'
  if (wear > 0.62) return 'conserve'
  if (gapAhead < 2.5 && lapsRemaining <= 8) return 'attack'
  return 'balanced'
}
