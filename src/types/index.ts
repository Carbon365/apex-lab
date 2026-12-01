export type Compound = 'soft' | 'medium' | 'hard' | 'inter' | 'wet'
export type DrivingMode = 'attack' | 'balanced' | 'conserve'
export type SegmentType = 'straight' | 'slow' | 'medium' | 'fast' | 'braking'
export type WeatherState = 'dry' | 'lightRain' | 'heavyRain' | 'drying'
export type WeatherScenarioId = 'dry' | 'lateRain' | 'drying' | 'mixed'
export type PresetId = 'highDf' | 'balanced' | 'lowDrag' | 'custom'

export interface CarSetup {
  frontWing: number
  rearWing: number
  powerUnit: number
  suspension: number
  brakes: number
  tyreCompound: Compound
}

export interface CircuitSegment {
  id: string
  name: string
  type: SegmentType
  length: number
  radius: number | null
}

export interface CircuitCharacter {
  downforce: number
  power: number
  braking: number
  traction: number
  tyreStress: number
}

export interface Circuit {
  id: string
  name: string
  nameZh?: string
  shortName: string
  country: string
  countryZh?: string
  flag: string
  type: 'street' | 'permanent'
  lapLength: number
  lapsFull: number
  layoutNote: string
  description: string
  descriptionZh?: string
  character: CircuitCharacter
  idealBalance: number
  wearFactor: number
  pitLoss: number
  segments: CircuitSegment[]
  outline: Array<[number, number]>
  landmarks: Array<{ name: string; segmentId: string }>
}

export interface DriverAttributes {
  qualifying: number
  racePace: number
  consistency: number
  wetSkill: number
  tyreManagement: number
  overtaking: number
  defending: number
  racecraft: number
}

export type Archetype = 'qualifier' | 'strategist' | 'rainmaster' | 'aggressor' | 'metronome' | 'engineer' | 'rookie' | 'veteran'

export interface TeamStint {
  teamId: string
  teamName: string
  color: string
  fromRound: number
  toRound: number
}

export interface DriverStanding {
  season: number
  position: number
  points: number
  wins: number
}

export interface DriverStats {
  starts: number
  wins: number
  podiums: number
  poles: number
  fastestLaps: number
  dnfs: number
  pointsFinishes: number
  bestFinish: number | null
  bestGrid: number | null
  bestQuali: number | null
  avgFinish: number | null
  avgGrid: number | null
  lapsCompleted: number
}

export interface Driver {
  id: string
  name: string
  firstName: string
  lastName: string
  code: string
  number: number
  nationality: string
  countryCode: string
  dateOfBirth: string
  team: string
  teamId: string
  teamShortName: string
  color: string
  accent: string
  portrait: string
  portraitCreditId: string
  teamStints: TeamStint[]
  standing: DriverStanding
  stats: DriverStats
  archetype: Archetype
  archetypeLabel: string
  attributes: DriverAttributes
}

export interface Team {
  id: string
  name: string
  shortName: string
  color: string
  accent: string
  country: string
  season: number
  drivers: string[]
  standing: { position: number; points: number; wins: number }
  dataSourceIds: string[]
}

export interface RatingBasis {
  value: number
  basis: string
  confidence: 'none' | 'low' | 'medium' | 'high'
  estimated: boolean
}

export interface DriverRatingEntry {
  driverId: string
  label: string
  ratings: {
    qualifying: RatingBasis
    racePace: RatingBasis
    consistency: RatingBasis
    wetSkill: RatingBasis
    tyreManagement: RatingBasis
    overtaking: RatingBasis
  }
  modelExtras: { defending: number; racecraft: number; note: string }
  archetype: Archetype
  raw: Record<string, number | null>
  samples: Record<string, number>
  methodologyId: string
}

export interface DriverRound {
  round: number
  race: string
  date: string
  circuitId: string
  circuitName: string
  teamId: string
  teamName: string
  grid: number
  position: number
  positionText: string
  points: number
  status: string
  laps: number
  fastestLapRank: number | null
  qualiPosition: number | null
  qualiTime: number | null
  qualiTimes: { q1?: string; q2?: string; q3?: string }
}

export interface SeasonRace {
  round: number
  name: string
  date: string
  circuitId: string
  circuitName: string
  locality: string
  country: string
  url: string
}

export interface ImageCredit {
  driverId: string
  file: string
  originalSourceUrl: string
  imageUrl: string
  author: string
  copyrightOwner: string
  license: string
  licenseUrl: string
  attribution: string
  retrievedAt: string
  seasonAtCapture?: number
  teamAtCapture?: string
  context?: { en: string; zh: string }
  auditIssues?: Array<'season' | 'team' | 'attire' | 'context'>
  verificationStatus?: 'verified-2025' | 'conditional'
}

export interface PortraitAuditSource {
  id: string
  name: string
  nameZh?: string
  url: string
  owner: string
  ownerZh?: string
  blocker: string
  blockerZh?: string
}

export interface PortraitAudit {
  goal: string
  goalZh: string
  verifiedCount: number
  totalCount: number
  officialSources: PortraitAuditSource[]
  nextSteps: string
  nextStepsZh: string
}

export interface DataSource {
  id: string
  name: string
  nameZh?: string
  url: string
  publisher: string
  license: string
  licenseZh?: string
  usage: string
  usageZh?: string
  retrievedAt: string
}

export interface RaceConfigSummary {
  circuitId: string
  circuitName: string
  lapLength: number
  laps: number
  seed: number
  weatherScenario: WeatherScenarioId
  playerDriverId: string
  playerDriverProfileId: string
  playerSetup: CarSetup
  field: Array<{ driverId: string; isPlayer: boolean }>
}

export interface LapRecord {
  lap: number
  lapTime: number
  sectors: [number, number, number]
  compound: Compound
  wearEnd: number
  position: number
  fuelEnd: number
  speedSamples?: number[]
}

export interface CarResult {
  driverId: string
  name: string
  code: string
  number: number
  team: string
  color: string
  isPlayer: boolean
  position: number
  finished: boolean
  totalTime: number | null
  gap: string
  bestLap: number | null
  bestSectors: [number | null, number | null, number | null]
  laps: LapRecord[]
  pitStops: number
  mistakes: number
  stints: Array<{ compound: Compound; fromLap: number; toLap: number }>
  maxSpeed: number
}

export type RaceEventType =
  | 'start'
  | 'overtake'
  | 'pit'
  | 'weather'
  | 'fastestLap'
  | 'mistake'
  | 'finish'
  | 'info'

export interface RaceEvent {
  t: number
  lap: number
  type: RaceEventType
  message: string
  driverId?: string
  color?: string
}

export interface WeatherBucket {
  t: number
  wetness: number
  state: WeatherState
}

export interface RaceResult {
  config: RaceConfigSummary
  classification: CarResult[]
  events: RaceEvent[]
  fastestLap: { driverId: string; time: number; lap: number } | null
  winnerDriverId: string | null
  playerDriverId: string
  totalLaps: number
  duration: number
  weatherTimeline: WeatherBucket[]
  speedMap: { driverId: string; lap: number; ds: number; speeds: number[] } | null
  seed: number
}

export interface SessionSettings {
  setup: CarSetup
  presetId: PresetId
  driverId: string
  circuitId: string
  laps: 10 | 20 | number
  weatherScenario: WeatherScenarioId
  seed: number
}

export interface TyreSpec {
  compound: Compound
  label: string
  short: string
  color: string
  grip: number
  wearRate: number
  wetCurve: Array<[number, number]>
}
