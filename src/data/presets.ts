import type { CarSetup, PresetId } from '../types'

export interface SetupPreset {
  id: Exclude<PresetId, 'custom'>
  label: string
  subtitle: string
  description: string
  setup: CarSetup
}

export const PRESETS: SetupPreset[] = [
  {
    id: 'highDf',
    label: 'High Downforce',
    subtitle: 'MAX GRIP / HIGH DRAG',
    description:
      'Maximum wing angles for low-speed circuits. Huge cornering grip, but the drag penalty hurts top speed and long straights.',
    setup: { frontWing: 88, rearWing: 92, powerUnit: 69, suspension: 64, brakes: 67, tyreCompound: 'soft' },
  },
  {
    id: 'balanced',
    label: 'Balanced',
    subtitle: 'ALL-ROUND / STABLE',
    description:
      'A neutral aero platform that works everywhere. The safest baseline for unknown conditions and mixed circuits.',
    setup: { frontWing: 56, rearWing: 59, powerUnit: 66, suspension: 60, brakes: 61, tyreCompound: 'medium' },
  },
  {
    id: 'lowDrag',
    label: 'Low Drag',
    subtitle: 'MIN DRAG / TOP SPEED',
    description:
      'Trimmed wings and a performance-biased power unit built for Monza. Blistering straights, but the car will struggle for grip in slow corners.',
    setup: { frontWing: 16, rearWing: 12, powerUnit: 92, suspension: 55, brakes: 60, tyreCompound: 'medium' },
  },
]

export function getPreset(id: PresetId): SetupPreset | null {
  return PRESETS.find((p) => p.id === id) ?? null
}

export const PART_INFO = {
  frontWing: {
    label: 'Front Wing',
    code: 'FW-01',
    description:
      'Sets front-end downforce and turn-in balance. More angle means stronger front grip in low-speed corners, but adds drag and can destabilise the rear at speed.',
    effect: 'Front downforce · Turn-in · Drag',
  },
  rearWing: {
    label: 'Rear Wing',
    code: 'RW-02',
    description:
      'The main downforce generator. A steeper rear wing plants the car in fast corners but costs straight-line speed; trimming it is the classic Monza trade-off.',
    effect: 'Rear stability · Corner grip · Drag',
  },
  powerUnit: {
    label: 'Power Unit',
    code: 'PU-03',
    description:
      'Peak power output and deployment. Higher output lifts acceleration and top speed everywhere, especially on long straights.',
    effect: 'Acceleration · Top speed',
  },
  suspension: {
    label: 'Suspension',
    code: 'SU-04',
    description:
      'Mechanical grip and how the car rides the kerbs. A well-set suspension preserves tyre life and gives the driver confidence in slow, bumpy sections.',
    effect: 'Mechanical grip · Tyre life',
  },
  brakes: {
    label: 'Brakes',
    code: 'BR-05',
    description:
      'Braking force and stability. Strong brakes shorten heavy braking zones like Monza\'s chicanes; fade and balance are simplified into a single rating.',
    effect: 'Braking force · Stability',
  },
} as const

export type PartKey = keyof typeof PART_INFO

export const COMPOUND_ORDER = ['soft', 'medium', 'hard', 'inter', 'wet'] as const
