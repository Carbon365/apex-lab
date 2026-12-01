import type {
  CarResult,
  CarSetup,
  Circuit,
  Compound,
  DrivingMode,
  Driver,
  DriverAttributes,
  LapRecord,
  RaceConfigSummary,
  RaceEvent,
  RaceEventType,
  RaceResult,
  WeatherBucket,
  WeatherScenarioId,
  WeatherState,
} from '../types'
import { getDriver, getRaceDrivers } from '../data/drivers'
import { Rng, driverRng } from './rng'
import {
  balanceModifier,
  deriveCar,
  deriveDriver,
  fuelMassForLap,
  type CarPerf,
  type DriverPerf,
} from './carModel'
import {
  effectiveGrip,
  updateTyreTemp,
  wearPerMeter,
  tyreTempTarget,
  tyreLifeLabel,
} from './tyreModel'
import {
  accelAt,
  brakeAt,
  buildSpeedProfile,
  profileSpeedAt,
  segmentAt,
  type SpeedProfile,
} from './physics'
import { MODE_PARAMS, PIT, TYRE_SPECS, PHYSICS } from './constants'
import { WeatherSystem, weatherLabel, type WeatherForecastItem } from './weather'
import { generateAiSetup, predictQualifying } from './aiSetup'
import { decideAiMode, decideAiPitTarget } from './strategy'
import { getTrackGeometry } from './trackGeometry'

export type RaceStatus = 'grid' | 'racing' | 'finished'
type SectorFlag = 'purple' | 'pb' | 'none'

interface PassState {
  targetId: string
  side: number
  timer: number
  fromPosition: number
}

interface RaceCar {
  driver: Driver
  isPlayer: boolean
  setup: CarSetup
  perf: CarPerf
  driverPerf: DriverPerf
  profile: SpeedProfile
  profileGrip: number
  profileWeather: number
  s: number
  lapsCompleted: number
  totalDist: number
  v: number
  lateral: number
  lateralTarget: number
  compound: Compound
  wear: number
  tyreTemp: number
  mode: DrivingMode
  lapStart: number
  lastLap: number | null
  bestLap: number | null
  lapRecords: LapRecord[]
  sector1: number | null
  sector2: number | null
  lastSectors: [number | null, number | null, number | null]
  bestSectors: [number | null, number | null, number | null]
  lastSectorFlags: [SectorFlag, SectorFlag, SectorFlag]
  mistakes: number
  pendingMistakeAt: number | null
  mistakeUntil: number
  pitRequested: Compound | null
  pitTarget: Compound | null
  inPit: boolean
  pitTimer: number
  pitTotal: number
  pitBox: number
  pitStops: number
  lastPitLap: number
  finished: boolean
  finishTime: number | null
  speedSamples: number[]
  bestLapSamples: number[] | null
  maxSpeed: number
  passing: PassState | null
  passCooldown: number
  position: number
  rng: Rng
}

export interface RaceEngineOptions {
  circuit: Circuit
  laps: number
  seed: number
  weatherScenario: WeatherScenarioId
  playerDriverId: string
  playerDriverProfileId?: string
  playerSetup: CarSetup
  headless?: boolean
  aiDrivenPlayer?: boolean
}

export interface RaceCarSnapshot {
  driverId: string
  name: string
  code: string
  number: number
  team: string
  color: string
  isPlayer: boolean
  position: number
  lap: number
  completedLaps: number
  s: number
  x: number
  y: number
  angle: number
  lateral: number
  speedKmh: number
  v: number
  compound: Compound
  wear: number
  tyreTemp: number
  mode: DrivingMode
  lastLap: number | null
  bestLap: number | null
  gapLeader: string
  interval: string
  inPit: boolean
  pitTimer: number
  pitTotal: number
  pitBox: number
  pitRequested: Compound | null
  finished: boolean
  pitStops: number
  mistakes: number
  lastSectors: [number | null, number | null, number | null]
  sectorFlags: [SectorFlag, SectorFlag, SectorFlag]
  passing: boolean
}

export interface TelemetryPoint {
  t: number
  speed: number
  throttle: number
  brake: number
}

export interface PlayerTelemetry {
  speedKmh: number
  gear: number
  throttle: number
  brake: number
  history: TelemetryPoint[]
  tyreLifeLaps: number | null
  tyreCondition: string
  gapAhead: number | null
  gapBehind: number | null
  pitLoss: number
  battery: number
}

export interface RaceSnapshot {
  status: RaceStatus
  clock: number
  currentLap: number
  totalLaps: number
  weather: { state: WeatherState; wetness: number; forecast: WeatherForecastItem[] }
  cars: RaceCarSnapshot[]
  events: RaceEvent[]
  fastestLap: { driverId: string; time: number; lap: number } | null
  playerDriverId: string
  player: PlayerTelemetry
  seed: number
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

export function formatRaceTime(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '—'
  const m = Math.floor(seconds / 60)
  const s = seconds - m * 60
  return `${m}:${s.toFixed(3).padStart(6, '0')}`
}

export function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

function formatGapSeconds(gap: number): string {
  if (gap <= 0.001) return '—'
  if (gap >= 60) return `+${(gap / 60).toFixed(1)}m`
  return `+${gap.toFixed(1)}`
}

const SEGMENT_PASS_FACTOR: Record<string, number> = {
  straight: 1.9,
  braking: 0.7,
  fast: 1.0,
  medium: 0.6,
  slow: 0.22,
}

export class RaceEngine {
  readonly circuit: Circuit
  readonly totalLaps: number
  readonly seed: number
  readonly weatherScenario: WeatherScenarioId
  readonly playerDriverId: string
  readonly playerProfileId: string
  readonly playerSetup: CarSetup
  readonly aiDrivenPlayer: boolean
  readonly endOnPlayerFinish: boolean
  readonly weather: WeatherSystem
  private readonly wearScale: number
  cars: RaceCar[] = []
  clock = 0
  status: RaceStatus = 'grid'
  events: RaceEvent[] = []
  fastestLap: { driverId: string; time: number; lap: number } | null = null
  result: RaceResult | null = null
  weatherTimeline: WeatherBucket[] = []
  private globalBestSectors: [number | null, number | null, number | null] = [null, null, null]
  private playerHistory: TelemetryPoint[] = []
  private historyTimer = 0
  private timelineTimer = 0
  private decisionTimer = 0
  private firstFinishTime: number | null = null

  constructor(opts: RaceEngineOptions) {
    this.circuit = opts.circuit
    this.totalLaps = Math.max(1, Math.round(opts.laps))
    this.seed = opts.seed >>> 0
    this.weatherScenario = opts.weatherScenario
    this.playerDriverId = opts.playerDriverId
    this.playerProfileId = opts.playerDriverProfileId ?? opts.playerDriverId
    this.playerSetup = { ...opts.playerSetup }
    this.aiDrivenPlayer = Boolean(opts.headless || opts.aiDrivenPlayer)
    this.endOnPlayerFinish = !opts.headless
    this.weather = new WeatherSystem(opts.weatherScenario, this.totalLaps)
    this.wearScale = clamp(16 / this.totalLaps, 0.4, 1.5)

    const grid = predictQualifying({
      circuit: this.circuit,
      seed: this.seed,
      playerDriverId: this.playerDriverId,
      playerSetup: this.playerSetup,
      drivers: getRaceDrivers(this.playerDriverId),
    })
    const playerProfileAttrs: DriverAttributes | undefined =
      this.playerProfileId !== this.playerDriverId
        ? getDriver(this.playerProfileId).attributes
        : undefined

    this.cars = grid.map((entry, index) => {
      const driver = getDriver(entry.driverId)
      const isPlayer = driver.id === this.playerDriverId
      const setup = isPlayer
        ? { ...this.playerSetup }
        : generateAiSetup(this.seed, this.circuit, driver, this.weather.wetness)
      const attrs = isPlayer && playerProfileAttrs ? playerProfileAttrs : driver.attributes
      const driverPerf = deriveDriver(attrs)
      const perf = deriveCar(setup, PHYSICS.fuelMassFull)
      const compound = setup.tyreCompound
      const grip =
        effectiveGrip(compound, this.weather.wetness, 0, 80) *
        (1 + driverPerf.wetGripBonus * this.weather.wetness)
      const mu = perf.muBase * grip * balanceModifier(this.circuit, setup)
      const profile = buildSpeedProfile(this.circuit, perf, mu, driverPerf.paceFactor)
      const car: RaceCar = {
        driver,
        isPlayer,
        setup,
        perf,
        driverPerf,
        profile,
        profileGrip: grip,
        profileWeather: this.weather.wetness,
        s: this.circuit.lapLength - 15 - index * 13,
        lapsCompleted: -1,
        totalDist: 0,
        v: 0,
        lateral: index % 2 === 0 ? -0.65 : 0.65,
        lateralTarget: index % 2 === 0 ? -0.65 : 0.65,
        compound,
        wear: 0,
        tyreTemp: 80,
        mode: 'balanced',
        lapStart: 0,
        lastLap: null,
        bestLap: null,
        lapRecords: [],
        sector1: null,
        sector2: null,
        lastSectors: [null, null, null],
        bestSectors: [null, null, null],
        lastSectorFlags: ['none', 'none', 'none'],
        mistakes: 0,
        pendingMistakeAt: null,
        mistakeUntil: 0,
        pitRequested: null,
        pitTarget: null,
        inPit: false,
        pitTimer: 0,
        pitTotal: 0,
        pitBox: 0,
        pitStops: 0,
        lastPitLap: -99,
        finished: false,
        finishTime: null,
        speedSamples: [],
        bestLapSamples: null,
        maxSpeed: 0,
        passing: null,
        passCooldown: 0,
        position: index + 1,
        rng: driverRng(this.seed, driver.id, 'race'),
      }
      car.totalDist = car.lapsCompleted * this.circuit.lapLength + car.s
      return car
    })
    this.playerHistory = []
  }

  get playerCar(): RaceCar {
    const car = this.cars.find((c) => c.isPlayer)
    if (!car) throw new Error('Player car missing')
    return car
  }

  start(): void {
    if (this.status !== 'grid') return
    this.status = 'racing'
    this.clock = 0
    for (const car of this.cars) {
      car.lapStart = 0
      this.scheduleMistakeRoll(car)
    }
    this.addEvent('start', 'Lights out — the race is underway', undefined, '#22C55E')
  }

  requestPit(compound: Compound): void {
    const car = this.playerCar
    if (this.status !== 'racing' || car.finished || car.inPit) return
    car.pitRequested = compound
    this.addEvent('info', `Box this lap — ${TYRE_SPECS[compound].label} fitted at stop`, car)
  }

  cancelPit(): void {
    const car = this.playerCar
    if (!car.pitRequested) return
    car.pitRequested = null
    this.addEvent('info', 'Pit request cancelled', car)
  }

  setPlayerMode(mode: DrivingMode): void {
    const car = this.playerCar
    if (car.finished) return
    car.mode = mode
  }

  tick(dt: number): void {
    if (this.status !== 'racing') return
    this.clock += dt
    const leader = this.classificationOrder()[0]
    const leaderFraction = leader
      ? clamp((leader.lapsCompleted + leader.s / this.circuit.lapLength) / this.totalLaps, 0, 1)
      : 0
    const currentLap = leader ? clamp(leader.lapsCompleted + 1, 1, this.totalLaps) : 1
    const transition = this.weather.update(dt, leaderFraction, currentLap)
    if (transition) {
      this.addEvent(
        'weather',
        `Conditions changing — ${weatherLabel(transition.state)} (track ${Math.round(this.weather.wetness * 100)}% wet)`,
        undefined,
        '#38BDF8',
      )
    }

    for (const car of this.cars) {
      if (car.finished || car.inPit) continue
      if (Math.abs(this.weather.wetness - car.profileWeather) > 0.06) this.rebuildProfile(car)
    }

    this.decisionTimer += dt
    if (this.decisionTimer >= 0.5) {
      this.decisionTimer -= 0.5
      this.runAiDecisions()
    }

    const order = this.racingOrder()
    for (const car of order) this.moveCar(car, dt)
    this.updatePositions()

    this.historyTimer += dt
    if (this.historyTimer >= 0.25) {
      this.historyTimer = 0
      const car = this.playerCar
      const target = this.freeTargetSpeed(car)
      const throttle = car.inPit || car.finished ? 0 : clamp(Math.round(((target - car.v) / 6) * 100), 0, 100)
      const brake = car.inPit || car.finished ? 0 : clamp(Math.round(((car.v - target) / 8) * 100), 0, 100)
      this.playerHistory.push({
        t: this.clock,
        speed: car.v * 3.6,
        throttle: car.v > 0 ? throttle : 0,
        brake,
      })
      if (this.playerHistory.length > 160) this.playerHistory.shift()
    }

    this.timelineTimer += dt
    if (this.timelineTimer >= 1.5) {
      this.timelineTimer = 0
      this.weatherTimeline.push({
        t: this.clock,
        wetness: this.weather.wetness,
        state: this.weather.state,
      })
    }

    if (this.cars.every((c) => c.finished)) this.finishSession()
    else if (this.firstFinishTime !== null && this.clock > this.firstFinishTime + 75) this.finishSession()
  }

  finishSession(): void {
    if (this.status === 'finished') return
    this.status = 'finished'
    this.updatePositions()
    this.result = this.buildResult()
  }

  snapshot(): RaceSnapshot {
    this.updatePositions()
    const geometry = getTrackGeometry(this.circuit)
    const leader = this.classificationOrder()[0]
    const order = this.classificationOrder()
    const leaderLap = leader ? Math.max(1, leader.lapsCompleted + 1) : 1
    const cars: RaceCarSnapshot[] = order.map((car, idx) => {
      const fraction = ((car.s / this.circuit.lapLength) % 1 + 1) % 1
      const point = geometry.at(fraction)
      const rad = (point.angle * Math.PI) / 180
      const nx = -Math.sin(rad)
      const ny = Math.cos(rad)
      const x = point.x + nx * car.lateral * 14
      const y = point.y + ny * car.lateral * 14
      const ahead = idx > 0 ? order[idx - 1] : null
      const gapLeader = leader ? this.gapTo(car, leader) : '—'
      let interval = '—'
      if (ahead) interval = this.gapTo(car, ahead)
      return {
        driverId: car.driver.id,
        name: car.driver.name,
        code: car.driver.code,
        number: car.driver.number,
        team: car.driver.team,
        color: car.driver.color,
        isPlayer: car.isPlayer,
        position: car.position,
        lap: clamp(car.lapsCompleted + 1, 1, this.totalLaps),
        completedLaps: Math.max(0, car.lapsCompleted),
        s: car.s,
        x,
        y,
        angle: point.angle,
        lateral: car.lateral,
        speedKmh: Math.round(car.v * 3.6),
        v: car.v,
        compound: car.compound,
        wear: car.wear,
        tyreTemp: car.tyreTemp,
        mode: car.mode,
        lastLap: car.lastLap,
        bestLap: car.bestLap,
        gapLeader,
        interval,
        inPit: car.inPit,
        pitTimer: car.pitTimer,
        pitTotal: car.pitTotal,
        pitBox: car.pitBox,
        pitRequested: car.pitRequested,
        finished: car.finished,
        pitStops: car.pitStops,
        mistakes: car.mistakes,
        lastSectors: car.lastSectors,
        sectorFlags: car.lastSectorFlags,
        passing: Boolean(car.passing),
      }
    })

    const p = this.playerCar
    const playerIdx = order.findIndex((c) => c.isPlayer)
    const ahead = playerIdx > 0 ? order[playerIdx - 1] : null
    const behind = playerIdx >= 0 && playerIdx < order.length - 1 ? order[playerIdx + 1] : null
    const gapAhead = ahead ? (ahead.totalDist - p.totalDist) / Math.max(25, p.v) : null
    const gapBehind = behind ? (p.totalDist - behind.totalDist) / Math.max(25, behind.v) : null
    const lapsOnStint =
      p.lastPitLap >= 0 ? Math.max(1, p.lapsCompleted - p.lastPitLap) : Math.max(1, p.lapsCompleted + 1)
    const wearPerLap = p.wear / lapsOnStint
    const tyreLifeLaps =
      wearPerLap > 0.0005 && p.wear < 0.97 ? Math.max(0, Math.round((0.97 - p.wear) / wearPerLap)) : null
    const freeTarget = this.freeTargetSpeed(p)
    const throttle = p.inPit || p.finished ? 0 : clamp(Math.round(((freeTarget - p.v) / 6) * 100), 0, 100)
    const brake = p.inPit || p.finished ? 0 : clamp(Math.round(((p.v - freeTarget) / 8) * 100), 0, 100)
    const gear = p.inPit || p.finished ? 0 : clamp(1 + Math.floor(p.v / 9.5), 1, 8)

    return {
      status: this.status,
      clock: this.clock,
      currentLap: clamp(leaderLap, 1, this.totalLaps),
      totalLaps: this.totalLaps,
      weather: {
        state: this.weather.state,
        wetness: this.weather.wetness,
        forecast: this.weather.forecast(clamp(leaderLap, 1, this.totalLaps), 5),
      },
      cars,
      events: this.events.slice(-14),
      fastestLap: this.fastestLap,
      playerDriverId: this.playerDriverId,
      player: {
        speedKmh: Math.round(p.v * 3.6),
        gear,
        throttle,
        brake,
        history: this.playerHistory.slice(-120),
        tyreLifeLaps,
        tyreCondition: tyreLifeLabel(p.wear),
        gapAhead,
        gapBehind,
        pitLoss: this.circuit.pitLoss,
        battery: clamp(100 - p.wear * 20 - (p.mode === 'attack' ? 15 : 0), 0, 100),
      },
      seed: this.seed,
    }
  }

  private addEvent(type: RaceEventType, message: string, car?: RaceCar, color?: string): void {
    this.events.push({
      t: this.clock,
      lap: car ? clamp(car.lapsCompleted + 1, 1, this.totalLaps) : this.snapshotLap(),
      type,
      message,
      driverId: car?.driver.id,
      color: color ?? car?.driver.color,
    })
    if (this.events.length > 240) this.events.shift()
  }

  private snapshotLap(): number {
    const leader = this.classificationOrder()[0]
    return leader ? clamp(leader.lapsCompleted + 1, 1, this.totalLaps) : 1
  }

  private currentGrip(car: RaceCar): number {
    return (
      effectiveGrip(car.compound, this.weather.wetness, car.wear, car.tyreTemp) *
      (1 + car.driverPerf.wetGripBonus * this.weather.wetness)
    )
  }

  private rebuildProfile(car: RaceCar): void {
    const remaining = Math.max(0, this.totalLaps - Math.max(0, car.lapsCompleted))
    const fuel = fuelMassForLap(remaining, this.totalLaps)
    car.perf = deriveCar(car.setup, fuel)
    const grip = this.currentGrip(car)
    const mu = car.perf.muBase * grip * balanceModifier(this.circuit, car.setup)
    car.profile = buildSpeedProfile(this.circuit, car.perf, mu, car.driverPerf.paceFactor)
    car.profileGrip = grip
    car.profileWeather = this.weather.wetness
  }

  private freeTargetSpeed(car: RaceCar): number {
    const base = profileSpeedAt(car.profile, car.s / this.circuit.lapLength)
    const gripRatio = car.profileGrip > 0 ? this.currentGrip(car) / car.profileGrip : 1
    let target = base * Math.sqrt(clamp(gripRatio, 0.45, 1.15))
    target *= MODE_PARAMS[car.mode].speed
    if (this.clock < car.mistakeUntil) target = Math.min(target, 13)
    return target
  }

  private racingOrder(): RaceCar[] {
    return this.cars.filter((c) => !c.finished).sort((a, b) => b.totalDist - a.totalDist)
  }

  private classificationOrder(): RaceCar[] {
    const finished = this.cars
      .filter((c) => c.finished)
      .sort((a, b) => (a.finishTime ?? 0) - (b.finishTime ?? 0))
    const racing = this.cars.filter((c) => !c.finished).sort((a, b) => b.totalDist - a.totalDist)
    return [...finished, ...racing]
  }

  private updatePositions(): void {
    this.classificationOrder().forEach((car, idx) => (car.position = idx + 1))
  }

  private physicalAhead(car: RaceCar): RaceCar | null {
    const L = this.circuit.lapLength
    let best: RaceCar | null = null
    let bestGap = Infinity
    for (const other of this.cars) {
      if (other === car || other.finished || other.inPit) continue
      const gap = (other.s - car.s + L) % L
      if (gap > 0.4 && gap < 45 && gap < bestGap) {
        best = other
        bestGap = gap
      }
    }
    return best
  }

  private moveCar(car: RaceCar, dt: number): void {
    if (car.finished) return
    if (car.inPit) {
      car.pitTimer -= dt
      if (car.pitTimer <= 0) this.exitPit(car)
      return
    }
    const L = this.circuit.lapLength
    car.passCooldown = Math.max(0, car.passCooldown - dt)
    const freeTarget = this.freeTargetSpeed(car)
    let target = freeTarget
    let ahead: RaceCar | null = this.physicalAhead(car)
    let gap = ahead ? (ahead.s - car.s + L) % L : Infinity

    if (car.passing) {
      const victim = this.cars.find((c) => c.driver.id === car.passing?.targetId) ?? null
      if (!victim || victim.finished || victim.inPit) {
        this.abortPass(car)
      } else {
        car.passing.timer += dt
        car.lateralTarget = car.passing.side * 1.5
        if (!victim.passing) victim.lateralTarget = -car.passing.side * 0.7
        target = Math.min(freeTarget, victim.v + 2.7)
        ahead = null
        if (car.totalDist - victim.totalDist > 3) {
          const fromPos = car.passing.fromPosition
          car.passing = null
          car.lateralTarget = 0
          victim.lateralTarget = 0
          car.passCooldown = 4
          victim.passCooldown = 3
          this.updatePositions()
          const newPos = car.position
          if (newPos < fromPos) {
            this.addEvent(
              'overtake',
              `${car.driver.name} passes ${victim.driver.name} — P${fromPos} to P${newPos}`,
              car,
            )
          }
        } else if (car.passing.timer > 5.5) {
          car.passCooldown = 3
          this.abortPass(car)
        }
      }
    } else if (ahead && gap < 32) {
      target *= 1 - 0.006 * (1 - car.driverPerf.racecraft) * ((32 - gap) / 32)
      this.maybeStartPass(car, ahead, gap, freeTarget, dt)
      if (!car.passing) {
        const safeGap = 5 + car.v * 0.09
        if (gap < safeGap) target = Math.min(target, ahead.v + Math.max(0, gap - 2.6) * 0.7)
        if (gap < 2.4) target = Math.min(target, ahead.v * 0.965)
      }
    }

    if (car.pendingMistakeAt !== null && car.s / L >= car.pendingMistakeAt) {
      car.pendingMistakeAt = null
      car.mistakeUntil = this.clock + 2.0 + car.rng.range(0, 1.4)
      car.mistakes += 1
      car.wear = Math.min(1, car.wear + 0.012)
      car.lateralTarget = 1.25
      const segment = segmentAt(this.circuit, car.s)
      this.addEvent('mistake', `${car.driver.name} runs wide at ${segment.name}`, car, '#F59E0B')
    }
    if (car.mistakeUntil > 0 && this.clock >= car.mistakeUntil) {
      car.mistakeUntil = 0
      car.lateralTarget = 0
    }

    const mu = car.perf.muBase * this.currentGrip(car) * balanceModifier(this.circuit, car.setup)
    if (car.v < target) {
      const a = accelAt(car.v, car.perf, mu)
      car.v = Math.min(target, car.v + a * dt)
    } else {
      const b = brakeAt(car.v, car.perf, mu)
      car.v = Math.max(target, car.v - b * dt)
    }
    car.v = Math.max(0, car.v)

    const prevS = car.s
    const distance = car.v * dt
    car.s += distance
    car.wear = Math.min(
      1,
      car.wear +
        wearPerMeter(
          car.compound,
          this.weather.wetness,
          car.driverPerf.wearFactor,
          car.perf.wearFactor,
          MODE_PARAMS[car.mode].wear,
          this.circuit.wearFactor,
          this.wearScale,
        ) *
          distance,
    )
    car.tyreTemp = updateTyreTemp(
      car.tyreTemp,
      tyreTempTarget(car.mode, this.weather.wetness),
      dt,
    )
    car.maxSpeed = Math.max(car.maxSpeed, car.v)
    const bucket = Math.min(Math.floor((car.s % L) / 10), 700)
    if (car.v > (car.speedSamples[bucket] ?? 0)) car.speedSamples[bucket] = car.v
    car.lateral += (car.lateralTarget - car.lateral) * Math.min(1, dt * 4)
    if (Math.abs(car.lateralTarget - car.lateral) < 0.01) car.lateral = car.lateralTarget

    if (car.lapsCompleted >= 0 && car.s >= prevS) {
      const s1 = L / 3
      const s2 = (2 * L) / 3
      if (car.sector1 === null && prevS < s1 && car.s >= s1) {
        car.sector1 = this.clock - car.lapStart
      }
      if (car.sector2 === null && car.sector1 !== null && prevS < s2 && car.s >= s2) {
        car.sector2 = this.clock - car.lapStart
      }
    }

    if (car.s >= L) {
      car.s -= L
      this.onLineCrossed(car)
      if (car.finished) return
    }
    car.totalDist = car.lapsCompleted * L + car.s
  }

  private maybeStartPass(
    car: RaceCar,
    ahead: RaceCar,
    gap: number,
    freeTarget: number,
    dt: number,
  ): void {
    if (gap >= 9.5 || car.mode === 'conserve' || car.passCooldown > 0) return
    const delta = freeTarget - ahead.v
    if (delta < 0.6) return
    const segment = segmentAt(this.circuit, car.s)
    const segFactor = SEGMENT_PASS_FACTOR[segment.type] ?? 0.5
    const circuitFactor = this.circuit.id === 'monaco' ? 0.6 : this.circuit.id === 'monza' ? 1.2 : 1
    const skill = 0.5 + (car.driverPerf.overtakeSkill - ahead.driverPerf.defendSkill) * 0.9
    const modeFactor = car.mode === 'attack' ? 1.35 : 1
    const pPerSecond =
      0.2 * segFactor * circuitFactor * clamp(skill, 0.2, 1.8) * clamp(delta / 3, 0.35, 1.6) * modeFactor
    if (!car.rng.chance(Math.min(0.55, pPerSecond) * dt)) return
    car.passing = {
      targetId: ahead.driver.id,
      side: car.rng.chance(0.5) ? 1 : -1,
      timer: 0,
      fromPosition: car.position,
    }
    ahead.lateralTarget = 0
  }

  private abortPass(car: RaceCar): void {
    const victim = car.passing
      ? this.cars.find((c) => c.driver.id === car.passing?.targetId)
      : null
    car.passing = null
    car.lateralTarget = 0
    if (victim) victim.lateralTarget = 0
  }

  private onLineCrossed(car: RaceCar): void {
    const formationCrossing = car.lapsCompleted < 0
    car.lapsCompleted += 1
    if (car.lapsCompleted >= 1) this.recordLap(car)
    if (!formationCrossing) car.lapStart = this.clock
    car.sector1 = null
    car.sector2 = null
    car.speedSamples = []

    if (car.lapsCompleted >= this.totalLaps) {
      this.finishCar(car)
      return
    }
    if (car.pitRequested) {
      this.enterPit(car)
      return
    }
    this.rebuildProfile(car)
    this.scheduleMistakeRoll(car)
  }

  private recordLap(car: RaceCar): void {
    const lapTime = Math.max(1, this.clock - car.lapStart)
    const s1 = car.sector1 ?? lapTime / 3
    const s2End = car.sector2 ?? (2 * lapTime) / 3
    const s2 = Math.max(0.1, s2End - s1)
    const s3 = Math.max(0.1, lapTime - s1 - s2)
    const sectors: [number, number, number] = [s1, s2, s3]
    const flags: [SectorFlag, SectorFlag, SectorFlag] = ['none', 'none', 'none']
    for (let i = 0; i < 3; i++) {
      const global = this.globalBestSectors[i]
      const personal = car.bestSectors[i]
      if (global !== null && sectors[i] <= global + 0.0005) flags[i] = 'purple'
      else if (personal !== null && sectors[i] <= personal + 0.0005) flags[i] = 'pb'
    }
    car.lastSectorFlags = flags
    car.lastSectors = sectors
    for (let i = 0; i < 3; i++) {
      if (car.bestSectors[i] === null || sectors[i] < (car.bestSectors[i] as number)) {
        car.bestSectors[i] = sectors[i]
      }
      if (this.globalBestSectors[i] === null || sectors[i] < (this.globalBestSectors[i] as number)) {
        this.globalBestSectors[i] = sectors[i]
      }
    }
    const isBest = car.bestLap === null || lapTime < car.bestLap
    car.lastLap = lapTime
    if (isBest) {
      car.bestLap = lapTime
      car.bestLapSamples = car.speedSamples.length ? [...car.speedSamples] : null
    }
    const fuelEnd = clamp((this.totalLaps - Math.max(0, car.lapsCompleted)) / this.totalLaps, 0, 1)
    car.lapRecords.push({
      lap: car.lapsCompleted,
      lapTime,
      sectors,
      compound: car.compound,
      wearEnd: car.wear,
      position: car.position,
      fuelEnd,
    })
    if (!this.fastestLap || lapTime < this.fastestLap.time - 0.0005) {
      this.fastestLap = { driverId: car.driver.id, time: lapTime, lap: car.lapsCompleted }
      this.addEvent(
        'fastestLap',
        `Fastest lap — ${car.driver.name} ${formatRaceTime(lapTime)}`,
        car,
        '#A855F7',
      )
    }
  }

  private enterPit(car: RaceCar): void {
    car.pitTarget = car.pitRequested
    car.pitRequested = null
    car.inPit = true
    car.v = 0
    car.s = 0
    car.lateralTarget = 1.55
    car.pitTimer = this.circuit.pitLoss + 2.2 + car.rng.range(0, 0.8)
    car.pitTotal = car.pitTimer
    const used = new Set(
      this.cars.filter((other) => other !== car && other.inPit).map((other) => other.pitBox),
    )
    let box = car.driver.number % PIT.boxes
    for (let i = 0; i < PIT.boxes; i++) {
      const candidate = (car.driver.number + i) % PIT.boxes
      if (!used.has(candidate)) {
        box = candidate
        break
      }
    }
    car.pitBox = box
    car.totalDist = car.lapsCompleted * this.circuit.lapLength
    this.addEvent(
      'pit',
      `${car.driver.name} enters the pits — ${car.pitTarget ? TYRE_SPECS[car.pitTarget].label : 'service'}`,
      car,
      '#F59E0B',
    )
  }

  private exitPit(car: RaceCar): void {
    const target = car.pitTarget ?? car.compound
    const stopTime = this.circuit.pitLoss + 2.2
    car.inPit = false
    car.compound = target
    car.wear = 0
    car.tyreTemp = 72
    car.pitStops += 1
    car.lastPitLap = car.lapsCompleted
    car.mistakeUntil = 0
    car.lateralTarget = 0
    car.v = 11
    car.pitTarget = null
    car.pitTimer = 0
    car.pitTotal = 0
    car.s = this.circuit.lapLength * PIT.rejoinFraction
    car.totalDist = car.lapsCompleted * this.circuit.lapLength + car.s
    this.addEvent(
      'pit',
      `${car.driver.name} rejoins on ${TYRE_SPECS[target].label} tyres (~${stopTime.toFixed(1)}s stop)`,
      car,
      '#22C55E',
    )
    this.rebuildProfile(car)
    this.scheduleMistakeRoll(car)
  }

  private scheduleMistakeRoll(car: RaceCar): void {
    const wet = this.weather.wetness
    const wetRisk = wet * 0.012 * (1.4 - car.driver.attributes.wetSkill / 100)
    const modeRisk = car.mode === 'attack' ? 0.006 : car.mode === 'conserve' ? -0.001 : 0
    const chance = Math.max(0, car.driverPerf.mistakeBase + wetRisk + modeRisk)
    car.pendingMistakeAt = car.rng.chance(chance) ? car.rng.range(0.08, 0.92) : null
  }

  private finishCar(car: RaceCar): void {
    car.finished = true
    car.finishTime = this.clock
    car.v = 0
    car.totalDist = this.totalLaps * this.circuit.lapLength
    car.passing = null
    car.inPit = false
    if (this.firstFinishTime === null) this.firstFinishTime = this.clock
    this.updatePositions()
    this.addEvent(
      'finish',
      `${car.driver.name} takes the flag in P${car.position}`,
      car,
      car.isPlayer ? '#22C55E' : undefined,
    )
    if (this.endOnPlayerFinish && car.isPlayer) this.finishSession()
    else if (this.cars.every((c) => c.finished)) this.finishSession()
  }

  private runAiDecisions(): void {
    for (const car of this.cars) {
      if (car.finished || car.inPit) continue
      const aiDriven = !car.isPlayer || this.aiDrivenPlayer
      if (!aiDriven) continue
      const lapsRemaining = this.totalLaps - Math.max(0, car.lapsCompleted)
      const ahead = this.physicalAhead(car)
      const gapAhead = ahead ? ((ahead.s - car.s + this.circuit.lapLength) % this.circuit.lapLength) / Math.max(10, car.v) : 99
      if (car.lapsCompleted >= 0) {
        car.mode = decideAiMode({
          wear: car.wear,
          gapAhead,
          lapsRemaining,
          wetness: this.weather.wetness,
        })
      }
      if (car.pitRequested || lapsRemaining <= 2 || car.lapsCompleted < 0) continue
      const target = decideAiPitTarget({
        compound: car.compound,
        wear: car.wear,
        wetness: this.weather.wetness,
        lapsRemaining,
      })
      if (target && target !== car.compound && car.wear > 0.12) {
        const lapsSincePit = car.lapsCompleted - car.lastPitLap
        if (lapsSincePit >= 1) car.pitRequested = target
      }
    }
  }

  private gapTo(car: RaceCar, reference: RaceCar): string {
    if (car === reference) return '—'
    if (car.finished && reference.finished && car.finishTime !== null && reference.finishTime !== null) {
      return formatGapSeconds(car.finishTime - reference.finishTime)
    }
    const lapDiff = reference.lapsCompleted - car.lapsCompleted
    if (reference.lapsCompleted >= 1 && lapDiff >= 1) return `+${lapDiff} LAP${lapDiff > 1 ? 'S' : ''}`
    const distGap = reference.totalDist - car.totalDist
    const refSpeed = Math.max(25, reference.v)
    return formatGapSeconds(distGap / refSpeed)
  }

  private buildResult(): RaceResult {
    this.updatePositions()
    const order = this.classificationOrder()
    const winner = order[0]?.finished ? order[0] : null
    const winnerTime = winner?.finishTime ?? this.clock
    const player = this.playerCar
    const classification: CarResult[] = order.map((car, idx) => {
      let gap = '—'
      if (idx > 0) {
        if (car.finished && winner) {
          const diff = (car.finishTime ?? winnerTime) - winnerTime
          gap = formatGapSeconds(diff)
        } else if (order[0].lapsCompleted >= 1 && car.lapsCompleted < order[0].lapsCompleted) {
          gap = `+${order[0].lapsCompleted - car.lapsCompleted} LAP`
        } else {
          const avg = Math.max(25, winner?.bestLap ? this.circuit.lapLength / winner.bestLap : 45)
          gap = formatGapSeconds(Math.max(0, order[0].totalDist - car.totalDist) / avg)
        }
      }
      const stints: CarResult['stints'] = []
      for (const lap of car.lapRecords) {
        const last = stints[stints.length - 1]
        if (last && last.compound === lap.compound) last.toLap = lap.lap
        else stints.push({ compound: lap.compound, fromLap: lap.lap, toLap: lap.lap })
      }
      return {
        driverId: car.driver.id,
        name: car.driver.name,
        code: car.driver.code,
        number: car.driver.number,
        team: car.driver.team,
        color: car.driver.color,
        isPlayer: car.isPlayer,
        position: idx + 1,
        finished: car.finished,
        totalTime: car.finishTime,
        gap,
        bestLap: car.bestLap,
        bestSectors: [...car.bestSectors] as [number | null, number | null, number | null],
        laps: car.lapRecords.map((l) => ({ ...l, speedSamples: undefined })),
        pitStops: car.pitStops,
        mistakes: car.mistakes,
        stints,
        maxSpeed: Math.round(car.maxSpeed * 3.6),
      }
    })

    const config: RaceConfigSummary = {
      circuitId: this.circuit.id,
      circuitName: this.circuit.name,
      lapLength: this.circuit.lapLength,
      laps: this.totalLaps,
      seed: this.seed,
      weatherScenario: this.weatherScenario,
      playerDriverId: this.playerDriverId,
      playerDriverProfileId: this.playerProfileId,
      playerSetup: { ...this.playerSetup },
      field: this.cars.map((c) => ({ driverId: c.driver.id, isPlayer: c.isPlayer })),
    }

    const bestLapRecord =
      player.lapRecords.reduce<LapRecord | null>(
        (best, l) => (!best || l.lapTime < best.lapTime ? l : best),
        null,
      )
    return {
      config,
      classification,
      events: [...this.events],
      fastestLap: this.fastestLap,
      winnerDriverId: winner?.driver.id ?? null,
      playerDriverId: this.playerDriverId,
      totalLaps: this.totalLaps,
      duration: this.clock,
      weatherTimeline: [...this.weatherTimeline],
      speedMap:
        player.bestLapSamples && player.bestLap
          ? {
              driverId: player.driver.id,
              lap: bestLapRecord?.lap ?? 0,
              ds: 10,
              speeds: player.bestLapSamples.map((v) => Math.round(v * 3.6)),
            }
          : null,
      seed: this.seed,
    }
  }
}
