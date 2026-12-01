import type { Compound, TyreSpec } from '../types'

/**
 * All values are simplified, illustrative race-engineering parameters.
 * Calibrated to plausible F1 performance envelopes, not real telemetry.
 * See MODEL_DOCUMENTATION.md for derivations and tuning targets.
 */
export const PHYSICS = {
  airDensity: 1.225,
  gravity: 9.81,
  massBase: 798,
  fuelMassFull: 50,
  drivetrainEfficiency: 0.92,
  rollingCoeff: 0.012,
  cornerSpeedCap: 82,
  tractionFactor: 0.85,
  profileStep: 4,
  corneringAeroEfficiency: 0.42,
  brakingAeroEfficiency: 0.8,
} as const

/** Pit lane is a schematic service loop drawn outside the racing surface. */
export const PIT = {
  rejoinFraction: 0.05,
  boxes: 3,
  laneWidth: 16,
  baseOffset: 14,
  bulge: 30,
} as const

export const TYRE_SPECS: Record<Compound, TyreSpec> = {
  soft: {
    compound: 'soft',
    label: 'Soft',
    short: 'S',
    color: '#FF4141',
    grip: 1.0,
    wearRate: 0.03,
    wetCurve: [
      [0, 1.0],
      [0.12, 0.97],
      [0.3, 0.7],
      [0.5, 0.45],
      [0.75, 0.33],
      [1, 0.3],
    ],
  },
  medium: {
    compound: 'medium',
    label: 'Medium',
    short: 'M',
    color: '#FFC53D',
    grip: 0.966,
    wearRate: 0.02,
    wetCurve: [
      [0, 1.0],
      [0.12, 0.96],
      [0.3, 0.68],
      [0.5, 0.44],
      [0.75, 0.32],
      [1, 0.29],
    ],
  },
  hard: {
    compound: 'hard',
    label: 'Hard',
    short: 'H',
    color: '#E8EDF5',
    grip: 0.932,
    wearRate: 0.0135,
    wetCurve: [
      [0, 1.0],
      [0.12, 0.95],
      [0.3, 0.66],
      [0.5, 0.42],
      [0.75, 0.31],
      [1, 0.28],
    ],
  },
  inter: {
    compound: 'inter',
    label: 'Intermediate',
    short: 'I',
    color: '#22C55E',
    grip: 0.845,
    wearRate: 0.03,
    wetCurve: [
      [0, 0.74],
      [0.15, 0.79],
      [0.35, 0.9],
      [0.55, 0.95],
      [0.75, 0.93],
      [1, 0.87],
    ],
  },
  wet: {
    compound: 'wet',
    label: 'Full Wet',
    short: 'W',
    color: '#38BDF8',
    grip: 0.755,
    wearRate: 0.026,
    wetCurve: [
      [0, 0.63],
      [0.2, 0.69],
      [0.4, 0.8],
      [0.6, 0.9],
      [0.8, 0.97],
      [1, 0.95],
    ],
  },
}

export const MODE_PARAMS = {
  attack: { speed: 1.008, wear: 1.28, mistake: 1.35, label: 'ATTACK' },
  balanced: { speed: 1.0, wear: 1.0, mistake: 1.0, label: 'BALANCED' },
  conserve: { speed: 0.992, wear: 0.76, mistake: 0.65, label: 'CONSERVE' },
} as const

export const SEGMENT_META = {
  straight: { color: '#8B93A7', label: 'Straight' },
  braking: { color: '#FF3434', label: 'Braking Zone' },
  slow: { color: '#F59E0B', label: 'Slow Corner' },
  medium: { color: '#38BDF8', label: 'Medium Corner' },
  fast: { color: '#22C55E', label: 'Fast Corner' },
} as const
