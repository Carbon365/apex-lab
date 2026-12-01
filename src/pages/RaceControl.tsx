import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BarChart3,
  BatteryMedium,
  Check,
  ChevronDown,
  Flag,
  LogOut,
  MoreHorizontal,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Timer,
  Trophy,
  Wind,
  X,
} from 'lucide-react'
import { CarMarker, TrackMap } from '../components/TrackMap'
import { Tag, cx } from '../components/ui'
import {
  FlagIcon,
  MODE_ICONS,
  PitIcon,
  TyreCompoundIcon,
  WEATHER_STATE_ICONS,
} from '../components/icons'
import { getCircuit } from '../data/circuits'
import { useGameStore, resolveLaps } from '../store/useGameStore'
import { RaceEngine, formatClock, formatRaceTime, type RaceSnapshot } from '../engine/raceEngine'
import { TYRE_SPECS } from '../engine/constants'
import { getPitLane } from '../engine/pitLane'
import { circuitCountry, modeName, scenarioName, translateEvent, translateGap, tyreName, useI18n, weatherName } from '../i18n'
import type { Compound, DrivingMode, RaceEvent, RaceResult, WeatherState } from '../types'

const SPEEDS = [1, 2, 5, 10] as const

const smooth = (t: number) => {
  const x = Math.max(0, Math.min(1, t))
  return x * x * (3 - 2 * x)
}

const COMPOUNDS: Compound[] = ['soft', 'medium', 'hard', 'inter', 'wet']

const WEATHER_COLOR: Record<WeatherState, string> = {
  dry: 'rgb(var(--c-ink))',
  lightRain: 'rgb(var(--c-cyan))',
  heavyRain: '#2563EB',
  drying: 'rgb(var(--c-green))',
}

const FORECAST_SHORT: Record<WeatherState, { en: string; zh: string }> = {
  dry: { en: 'DRY', zh: '干' },
  lightRain: { en: 'L.RAIN', zh: '小雨' },
  heavyRain: { en: 'H.RAIN', zh: '大雨' },
  drying: { en: 'DRYING', zh: '变干' },
}

const CONDITION_ZH: Record<string, string> = {
  FRESH: '良好',
  USED: '已用',
  WORN: '磨损',
  CLIFF: '衰退',
}

const MODE_META: Array<{ mode: DrivingMode; icon: (typeof MODE_ICONS)[DrivingMode]; wear: string }> = [
  { mode: 'attack', icon: MODE_ICONS.attack, wear: '×1.28' },
  { mode: 'balanced', icon: MODE_ICONS.balanced, wear: '×1.00' },
  { mode: 'conserve', icon: MODE_ICONS.conserve, wear: '×0.76' },
]

function WeatherGlyph({ state, size = 14 }: { state: WeatherState; size?: number }) {
  const Icon = WEATHER_STATE_ICONS[state]
  return <Icon size={size} />
}

function wearColor(wear: number): string {
  if (wear >= 0.72) return 'rgb(var(--c-red))'
  if (wear >= 0.45) return 'rgb(var(--c-amber))'
  return 'rgb(var(--c-green))'
}

function eventIcon(type: RaceEvent['type']) {
  const size = 11
  switch (type) {
    case 'start':
    case 'finish':
      return <FlagIcon size={size} />
    case 'overtake':
      return <ArrowUp size={size} />
    case 'pit':
      return <PitIcon size={size} />
    case 'weather':
      return <WEATHER_STATE_ICONS.lightRain size={size} />
    case 'fastestLap':
      return <Timer size={size} />
    case 'mistake':
      return <AlertTriangle size={size} />
    default:
      return <Radio size={size} />
  }
}

function SpeedTrace({ history, emptyLabel }: { history: Array<{ speed: number }>; emptyLabel: string }) {
  const w = 220
  const h = 34
  const n = history.length
  if (n < 2) {
    return (
      <div className="flex h-[34px] items-center font-mono text-[13px] tracking-[0.14em] text-dim">
        {emptyLabel}
      </div>
    )
  }
  const line = history
    .map((p, i) => `${((i / (n - 1)) * w).toFixed(1)},${(h - Math.min(1, p.speed / 340) * h).toFixed(1)}`)
    .join(' ')
  const area = `0,${h} ${line} ${w},${h}`
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-[34px] w-full">
      <defs>
        <linearGradient id="speed-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="rgb(var(--c-cyan))" stopOpacity="0.28" />
          <stop offset="1" stopColor="rgb(var(--c-cyan))" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={area} fill="url(#speed-fill)" />
      <polyline points={line} fill="none" stroke="rgb(var(--c-cyan))" strokeWidth="1.1" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export default function RaceControl() {
  const { lang, tr } = useI18n()
  const navigate = useNavigate()
  const pending = useGameStore((s) => s.pendingRace)
  const storeCircuitId = useGameStore((s) => s.circuitId)
  const storeLapsMode = useGameStore((s) => s.lapsMode)
  const storeSeed = useGameStore((s) => s.seed)
  const storeWeather = useGameStore((s) => s.weatherScenario)
  const storeDriverId = useGameStore((s) => s.driverId)
  const storeSetup = useGameStore((s) => s.setup)
  const setResult = useGameStore((s) => s.setResult)

  const config = pending ?? {
    circuitId: storeCircuitId,
    laps: resolveLaps(storeCircuitId, storeLapsMode),
    seed: storeSeed,
    weatherScenario: storeWeather,
    playerDriverId: storeDriverId,
    playerSetup: storeSetup,
  }

  const circuit = useMemo(() => getCircuit(config.circuitId), [config.circuitId])
  const pitLane = useMemo(() => getPitLane(circuit), [circuit])

  const devLaps = (() => {
    if (!import.meta.env.DEV) return null
    const hashQuery = window.location.hash.split('?')[1] ?? ''
    const params = new URLSearchParams(hashQuery || window.location.search)
    const raw = Number(params.get('laps'))
    return Number.isInteger(raw) && raw > 0 ? Math.min(raw, 50) : null
  })()
  const raceLaps = devLaps ?? config.laps

  const [engine] = useState(
    () =>
      new RaceEngine({
        circuit,
        laps: raceLaps,
        seed: config.seed,
        weatherScenario: config.weatherScenario,
        playerDriverId: config.playerDriverId,
        playerSetup: config.playerSetup,
      }),
  )

  const [snap, setSnap] = useState<RaceSnapshot>(() => engine.snapshot())
  const [speed, setSpeedState] = useState(0)
  const [lights, setLights] = useState<number | null>(null)
  const [pitPick, setPitPick] = useState<Compound>('soft')
  const [menuOpen, setMenuOpen] = useState(false)
  const [feedOpen, setFeedOpen] = useState(true)
  const [finishDismissed, setFinishDismissed] = useState(false)
  const [result, setLocalResult] = useState<RaceResult | null>(null)
  const [exitTarget, setExitTarget] = useState<string | null>(null)

  const resumeSpeed = useRef(0)
  const speedRef = useRef(0)
  const finishedRef = useRef(false)
  const lastPaint = useRef(0)
  const lastStatus = useRef<RaceSnapshot['status']>('grid')

  const setSpeed = (value: number) => {
    speedRef.current = value
    setSpeedState(value)
  }

  const requestExit = (to: string) => {
    if (snap.status === 'racing') {
      resumeSpeed.current = speedRef.current
      setSpeed(0)
      setExitTarget(to)
      return
    }
    navigate(to)
  }

  const requestRestart = () => {
    setMenuOpen(false)
    if (snap.status === 'racing') {
      resumeSpeed.current = 0
      setSpeed(0)
      setExitTarget('__reload__')
      return
    }
    window.location.reload()
  }

  const cancelExit = () => {
    setExitTarget(null)
    if (resumeSpeed.current > 0) setSpeed(resumeSpeed.current)
  }

  const confirmExit = () => {
    if (!exitTarget) return
    const to = exitTarget
    setExitTarget(null)
    if (to === '__reload__') window.location.reload()
    else navigate(to)
  }

  useEffect(() => {
    if (snap.status !== 'racing') return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [snap.status])

  useEffect(() => {
    if (lights === null) return
    if (lights < 5) {
      const id = window.setTimeout(() => setLights(lights + 1), lights === 0 ? 500 : 620)
      return () => window.clearTimeout(id)
    }
    if (lights === 5) {
      const id = window.setTimeout(() => {
        engine.start()
        setLights(6)
        setSpeed(1)
      }, 900)
      return () => window.clearTimeout(id)
    }
  }, [lights, engine])

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    let acc = 0
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      const realDt = Math.min(0.12, (now - last) / 1000)
      last = now
      const spd = speedRef.current
      if (engine.status === 'racing' && spd > 0) {
        acc += realDt * spd
        const step = 1 / 60
        let steps = 0
        while (acc >= step && steps < 48) {
          engine.tick(step)
          acc -= step
          steps += 1
        }
        if (steps >= 48) acc = 0
      }
      if (now - lastPaint.current > 32 || engine.status !== lastStatus.current) {
        lastPaint.current = now
        lastStatus.current = engine.status
        setSnap(engine.snapshot())
      }
      if (engine.status === 'finished' && !finishedRef.current) {
        finishedRef.current = true
        speedRef.current = 0
        setSpeedState(0)
        const res = engine.result
        setLocalResult(res)
        if (res) setResult(res)
        lastPaint.current = 0
      }
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [engine, setResult])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault()
        if (engine.status === 'racing') setSpeed(speedRef.current === 0 ? 1 : 0)
        return
      }
      if (engine.status !== 'racing') return
      if (e.key === '1') setSpeed(1)
      if (e.key === '2') setSpeed(2)
      if (e.key === '5') setSpeed(5)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [engine])

  const playerCar = snap.cars.find((c) => c.isPlayer) ?? snap.cars[0]
  const fastestCar = snap.fastestLap
    ? snap.cars.find((c) => c.driverId === snap.fastestLap!.driverId) ?? null
    : null

  const posTrack = useRef<{
    pos: Record<string, number>
    dir: Record<string, number>
    at: Record<string, number>
  }>({ pos: {}, dir: {}, at: {} })
  const moveHints: Record<string, number> = {}
  {
    const now = performance.now()
    for (const car of snap.cars) {
      const prev = posTrack.current.pos[car.driverId]
      if (prev !== undefined && prev !== car.position) {
        posTrack.current.dir[car.driverId] = prev - car.position
        posTrack.current.at[car.driverId] = now
      }
      posTrack.current.pos[car.driverId] = car.position
    }
    for (const car of snap.cars) {
      const at = posTrack.current.at[car.driverId] ?? 0
      if (now - at < 2600) moveHints[car.driverId] = posTrack.current.dir[car.driverId] ?? 0
    }
  }
  const playerIdx = snap.cars.findIndex((c) => c.driverId === playerCar.driverId)
  const aheadCar = playerIdx > 0 ? snap.cars[playerIdx - 1] : null
  const behindCar = playerIdx >= 0 && playerIdx < snap.cars.length - 1 ? snap.cars[playerIdx + 1] : null

  const isFinished = snap.status === 'finished'
  const showStart = snap.status === 'grid' && (lights === null || lights <= 5)
  const wet = snap.weather.wetness
  const recommended: Compound | null = wet > 0.68 ? 'wet' : wet > 0.28 ? 'inter' : null

  const requestSnap = () => setSnap(engine.snapshot())

  const boxThisLap = () => {
    engine.requestPit(pitPick)
    requestSnap()
  }
  const cancelBox = () => {
    engine.cancelPit()
    requestSnap()
  }
  const chooseMode = (mode: DrivingMode) => {
    engine.setPlayerMode(mode)
    requestSnap()
  }

  const fastest = snap.fastestLap
  const fastestName = fastest ? snap.cars.find((c) => c.driverId === fastest.driverId)?.name : null

  const paceDelta = playerCar.bestLap && fastest ? playerCar.bestLap - fastest.time : null

  return (
    <div className="relative flex min-h-screen flex-col bg-base lg:h-screen lg:min-h-0 lg:overflow-hidden">
      {/* Top bar */}
      <header className="flex h-[57px] shrink-0 items-center justify-between gap-4 border-b border-line bg-surface/60 px-4">
        <div className="flex min-w-0 items-center gap-4">
          <button
            type="button"
            onClick={() => requestExit('/')}
            className="flex items-center gap-2.5"
            aria-label="APEX LAB home"
          >
            <svg width="24" height="24" viewBox="0 0 48 48" fill="none" aria-hidden>
              <path
                d="M4 42 L19.5 7 H28.5 L44 42 H34.6 L31.4 34.5 H16.6 L13.4 42 Z"
                stroke="rgb(var(--c-ink))"
                strokeWidth="2.6"
              />
              <path d="M20.6 26.4 H27.4 L24 18.4 Z" fill="rgb(var(--c-red))" />
            </svg>
            <div className="hidden leading-none sm:block">
              <div className="font-display text-[14px] font-semibold tracking-[0.24em] text-ink">
                APEX LAB
              </div>
              <div className="mt-1 font-mono text-[11px] tracking-[0.3em] text-mute">
                {tr('RACE CONTROL', '比赛控制')}
              </div>
            </div>
          </button>
          <span className="hidden h-7 w-px bg-line md:block" />
          <div className="hidden items-center gap-2 md:flex">
            <Tag tone="mute">
              <Flag size={10} className="text-red" /> {circuit.shortName}
            </Tag>
            <Tag tone={snap.weather.state === 'dry' ? 'green' : 'cyan'}>
              <WeatherGlyph state={snap.weather.state} size={10} />
              {weatherName(snap.weather.state, lang)}
            </Tag>
            {snap.fastestLap && fastestCar && (
              <span className="inline-flex items-center gap-1.5 border border-amber/30 bg-amber/10 px-2 py-[3px] font-mono text-[12px] tracking-[0.06em] text-amber">
                <Timer size={10} />
                {tr('FL', '最快圈')} {fastestCar.code}
                <span className="tabular-nums">{formatRaceTime(snap.fastestLap.time)}</span>
              </span>
            )}
            <Tag tone={isFinished ? 'amber' : speedRef.current === 0 && snap.status === 'racing' ? 'amber' : 'green'}>
              <span
                className={cx(
                  'h-1.5 w-1.5 bg-current',
                  snap.status === 'racing' && speedRef.current > 0 && 'animate-pulse-soft',
                )}
              />
              {isFinished
                ? tr('CLASSIFIED', '已完赛')
                : snap.status === 'grid'
                  ? tr('GRID', '发车区')
                  : speedRef.current === 0
                    ? tr('PAUSED', '暂停')
                    : tr('LIVE', '直播')}
            </Tag>
          </div>
        </div>

        <div className="flex items-center gap-5">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-[13px] tracking-[0.2em] text-dim">{tr('LAP', '圈')}</span>
            <span className="font-display text-[26px] font-semibold leading-none tabular-nums text-ink">
              {String(snap.currentLap).padStart(2, '0')}
            </span>
            <span className="font-mono text-[14px] text-mute">/ {snap.totalLaps}</span>
          </div>
          <span className="hidden h-7 w-px bg-line sm:block" />
          <div className="hidden flex-col items-end sm:flex">
            <span className="font-mono text-[12px] tracking-[0.2em] text-dim">{tr('Race time', '比赛时间')}</span>
            <span className="font-mono text-[16px] tabular-nums text-ink">{formatClock(snap.clock)}</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center border border-line bg-base/60">
            <button
              type="button"
              onClick={() => setSpeed(speedRef.current === 0 ? 1 : 0)}
              disabled={snap.status !== 'racing'}
              className={cx(
                'pressable flex h-8 w-8 items-center justify-center border-r border-line',
                speedRef.current === 0 && snap.status === 'racing'
                  ? 'bg-red text-[#fff]'
                  : 'text-mute hover:bg-raised hover:text-ink',
                snap.status !== 'racing' && 'opacity-40',
              )}
              aria-label={speedRef.current === 0 ? tr('Resume', '继续') : tr('Pause', '暂停')}
            >
              {speedRef.current === 0 ? <Play size={13} /> : <Pause size={13} />}
            </button>
            {SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                disabled={snap.status !== 'racing'}
                className={cx(
                  'pressable h-8 w-9 border-r border-line font-mono text-[13px] tabular-nums last:border-r-0',
                  speed === s ? 'bg-red text-[#fff]' : 'text-mute hover:bg-raised hover:text-ink',
                  snap.status !== 'racing' && 'opacity-40',
                )}
              >
                {s}×
              </button>
            ))}
          </div>

          {isFinished && (
            <button
              type="button"
              onClick={() => navigate('/results')}
              className="pressable hidden items-center gap-2 border border-cyan/40 bg-cyan/10 px-3 py-2 font-mono text-[13px] tracking-[0.14em] text-cyan hover:bg-cyan/20 md:flex"
            >
              <BarChart3 size={12} /> {tr('Analysis', '分析')}
            </button>
          )}

          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="pressable flex h-8 w-8 items-center justify-center border border-line text-mute hover:bg-raised hover:text-ink"
              aria-label={tr('Session menu', '会话菜单')}
            >
              <MoreHorizontal size={15} />
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 top-10 z-40 w-52 border border-line bg-panel shadow-2xl">
                  <button
                    type="button"
                    onClick={requestRestart}
                    className="flex w-full items-center gap-2.5 border-b border-line px-3.5 py-2.5 text-left font-mono text-[13px] tracking-[0.14em] text-mute transition-colors hover:bg-raised hover:text-ink"
                  >
                    <RefreshCw size={12} /> {tr('Restart session', '重新开始')}
                  </button>
                  {isFinished && (
                    <button
                      type="button"
                      onClick={() => navigate('/results')}
                      className="flex w-full items-center gap-2.5 border-b border-line px-3.5 py-2.5 text-left font-mono text-[13px] tracking-[0.14em] text-cyan transition-colors hover:bg-raised"
                    >
                      <BarChart3 size={12} /> {tr('Race analysis', '比赛分析')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      requestExit('/setup')
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left font-mono text-[13px] tracking-[0.14em] text-mute transition-colors hover:bg-raised hover:text-ink"
                  >
                    <LogOut size={12} /> {tr('Exit race', '退出比赛')}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex flex-1 flex-col lg:min-h-0 lg:grid lg:grid-cols-[312px_minmax(0,1fr)_318px]">
        {/* Leaderboard */}
        <aside className="flex shrink-0 flex-col border-b border-line bg-surface/30 lg:min-h-0 lg:border-b-0 lg:border-r">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <span className="tech-label">{tr('Live standings', '实时排名')}</span>
            <span className="font-mono text-[13px] tracking-[0.14em] text-dim">
              {snap.cars.length} {tr('CARS', '辆')}
            </span>
          </div>
          <div className="hidden grid-cols-[26px_1fr_50px_52px] gap-2 border-b border-line/60 px-4 py-1.5 font-mono text-[13px] tracking-[0.12em] text-dim lg:grid">
            <span>{tr('Pos', '位')}</span>
            <span>{tr('Driver', '车手')}</span>
            <span className="text-right">{tr('Tyre', '轮胎')}</span>
            <span className="text-right">{tr('Gap', '差距')}</span>
          </div>
          <div className="flex-1 lg:min-h-0 lg:overflow-y-auto">
            {snap.cars.map((car) => {
              const tyre = TYRE_SPECS[car.compound]
              const remaining = Math.max(0, 1 - car.wear)
              return (
                <div
                  key={car.driverId}
                  className={cx(
                    'relative grid grid-cols-[26px_1fr_50px_52px] items-center gap-2 border-b border-line/50 px-4 py-2',
                    car.isPlayer && 'bg-red/[0.07]',
                  )}
                >
                  {car.isPlayer && <span className="absolute inset-y-0 left-0 w-[2px] bg-red" />}
                  <span
                    className={cx(
                      'flex items-center gap-0.5 font-mono text-[14px] tabular-nums',
                      car.isPlayer ? 'text-red' : car.position === 1 ? 'text-ink' : 'text-mute',
                    )}
                  >
                    {String(car.position).padStart(2, '0')}
                    {moveHints[car.driverId] > 0 && <ArrowUp size={9} className="text-green" />}
                    {moveHints[car.driverId] < 0 && <ArrowDown size={9} className="text-red" />}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="h-3 w-[2px] shrink-0" style={{ backgroundColor: car.color }} />
                      <span className="font-mono text-[14px] font-bold tracking-[0.04em] text-ink">
                        {car.code}
                      </span>
                      {car.inPit && (
                        <span className="font-mono text-[11px] tracking-[0.1em] text-amber">
                          {tr('PIT', '进站')}
                        </span>
                      )}
                      {car.finished && <Flag size={9} className="text-mute" />}
                      {car.pitStops > 0 && !car.inPit && (
                        <span className="font-mono text-[11px] tracking-[0.06em] text-dim">
                          ×{car.pitStops}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-[14px] leading-tight text-mute">{car.name}</span>
                    </div>
                    <div className="mt-0.5 h-[2px] w-full bg-raised">
                      <div
                        className="h-full"
                        style={{ width: `${remaining * 100}%`, backgroundColor: wearColor(car.wear) }}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col items-end">
                    <span
                      className="border px-1 font-mono text-[13px] font-bold leading-[18px]"
                      style={{ color: tyre.color, borderColor: `${tyre.color}55` }}
                    >
                      {tyre.short}
                    </span>
                    <span className="mt-0.5 font-mono text-[12px] tabular-nums text-dim">
                      {Math.round(remaining * 100)}%
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-[13px] tabular-nums text-mute">
                      {car.position === 1 ? tr('LEADER', '领先') : car.gapLeader}
                    </div>
                    <div className="font-mono text-[12px] tabular-nums text-dim">
                      {car.lastLap ? formatRaceTime(car.lastLap) : '—'}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
          <div className="hidden border-t border-line bg-base/50 px-4 py-2.5 lg:block">
            <div className="flex items-center justify-between font-mono text-[12px] tracking-[0.12em] text-dim">
              <span className="flex items-center gap-1.5">
                <BatteryMedium size={10} /> ERS {Math.round(snap.player.battery)}%
              </span>
              <span className="flex items-center gap-1.5">
                <Timer size={10} /> {tr('Pit loss', '进站损失')} ~{circuit.pitLoss}s
              </span>
            </div>
          </div>
        </aside>

        {/* Center */}
        <section className="flex min-h-0 flex-col border-b border-line lg:border-b-0 lg:border-r">
          <div className="relative min-h-[340px] flex-1 overflow-hidden bg-base">
            <div className="absolute inset-0 grid-bg-dense opacity-60" />
            <div
              className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-700"
              style={{
                opacity: Math.min(0.32, wet * 0.4),
                background:
                  'radial-gradient(ellipse at 50% 40%, rgba(56,189,248,0.16), transparent 65%)',
              }}
            />
            {snap.weather.wetness > 0.08 && (
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 z-[6] animate-rain-fall"
                style={{
                  opacity: Math.min(0.45, snap.weather.wetness * 0.7),
                  backgroundImage:
                    'repeating-linear-gradient(100deg, rgba(200,230,255,0.22) 0, rgba(200,230,255,0.22) 1px, transparent 1px, transparent 10px)',
                  backgroundSize: '140px 140px',
                }}
              />
            )}
            <TrackMap circuit={circuit} className="relative z-[5] p-5" weight={0.82} showPit>
              {snap.cars.map((car) => {
                let mx = car.x
                let my = car.y
                let angle = car.angle
                if (car.inPit) {
                  const progress =
                    car.pitTotal > 0 ? Math.max(0, Math.min(1, 1 - car.pitTimer / car.pitTotal)) : 0
                  const boxP = pitLane.boxProgress[car.pitBox] ?? 0.5
                  const travel = 0.22
                  const serviceEnd = 0.78
                  const laneP =
                    progress < travel
                      ? smooth(progress / travel) * boxP
                      : progress < serviceEnd
                        ? boxP
                        : boxP + smooth((progress - serviceEnd) / (1 - serviceEnd)) * (1 - boxP)
                  const p = pitLane.pointAt(laneP)
                  mx = p.x
                  my = p.y
                  angle = p.angle
                }
                return (
                  <g key={car.driverId}>
                    <CarMarker
                      x={mx}
                      y={my}
                      angle={angle}
                      color={car.color}
                      label={String(car.number)}
                      selected={car.isPlayer}
                      dimmed={car.finished}
                      radius={car.inPit ? (car.isPlayer ? 6.5 : 5.5) : car.isPlayer ? 12.5 : 9.5}
                    />
                    {car.isPlayer && (
                      <text
                        x={mx}
                        y={my + (car.inPit ? -15 : 25)}
                        textAnchor="middle"
                        fontFamily="'DM Sans Variable', sans-serif"
                        fontSize={car.inPit ? 7.5 : 9}
                        fontWeight={700}
                        fill="rgb(var(--c-ink))"
                        stroke="rgb(var(--c-base))"
                        strokeWidth={3}
                        paintOrder="stroke"
                      >
                        {car.code}
                      </text>
                    )}
                  </g>
                )
              })}
              {playerCar.inPit &&
                (() => {
                  const box = pitLane.boxes[playerCar.pitBox]
                  if (!box) return null
                  return (
                    <g
                      transform={`translate(${box.center.x.toFixed(2)} ${box.center.y.toFixed(2)}) rotate(${box.center.angle.toFixed(2)})`}
                      pointerEvents="none"
                    >
                      <rect
                        x={-box.width / 2 - 1.8}
                        y={-box.depth / 2 - 1.8}
                        width={box.width + 3.6}
                        height={box.depth + 3.6}
                        rx={2.4}
                        fill="none"
                        stroke="rgb(var(--c-amber))"
                        strokeWidth={1.3}
                        strokeDasharray="3 2.2"
                        opacity={0.9}
                      />
                    </g>
                  )
                })()}
            </TrackMap>

            <div className="absolute left-4 top-3 z-20 flex items-center gap-2">
              <div className="flex items-center gap-2 border border-line bg-base/80 px-2.5 py-1.5 backdrop-blur">
                <span style={{ color: WEATHER_COLOR[snap.weather.state] }}>
                  <WeatherGlyph state={snap.weather.state} size={12} />
                </span>
                <span className="font-mono text-[13px] tracking-[0.14em] text-ink">
                  {weatherName(snap.weather.state, lang)}
                </span>
                <span className="h-3 w-px bg-line" />
                <span className="font-mono text-[13px] tabular-nums text-mute">
                  {Math.round(wet * 100)}% {tr('wet', '湿度')}
                </span>
              </div>
              <div className="hidden items-center gap-2 border border-line bg-base/80 px-2.5 py-1.5 font-mono text-[13px] tracking-[0.12em] text-dim backdrop-blur sm:flex">
                <Wind size={11} /> {tr('Sector model · 3 splits', '分段模型 · 3 段')}
              </div>
            </div>

            <div className="absolute right-4 top-3 z-20 hidden items-center gap-3 border border-line bg-base/80 px-3 py-1.5 backdrop-blur md:flex">
              <span className="font-mono text-[12px] tracking-[0.16em] text-dim">{tr('Player', '玩家')}</span>
              <span className="font-display text-[18px] font-semibold leading-none text-red">
                P{playerCar.position}
              </span>
              <span className="font-mono text-[13px] text-mute">{playerCar.code}</span>
            </div>

            <div className="absolute bottom-3 left-4 z-20 flex items-center gap-1.5">
              {playerCar.lastSectors.map((sector, i) => {
                const flag = playerCar.sectorFlags[i]
                return (
                  <span
                    key={i}
                    className={cx(
                      'border px-1.5 py-0.5 font-mono text-[13px] tabular-nums backdrop-blur',
                      flag === 'purple'
                        ? 'border-violet/60 bg-violet/15 text-violet'
                        : flag === 'pb'
                          ? 'border-green/50 bg-green/10 text-green'
                          : 'border-line bg-base/80 text-mute',
                    )}
                  >
                    S{i + 1} {sector ? sector.toFixed(1) : '—'}
                  </span>
                )
              })}
            </div>

            <div className="absolute bottom-3 right-4 z-20 hidden font-mono text-[12px] tracking-[0.14em] text-dim sm:block">
              {tr('SEED', '种子')} {snap.seed} · {snap.totalLaps} {tr('LAPS', '圈')}
            </div>

            {snap.status === 'racing' && speedRef.current === 0 && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-base/40 backdrop-blur-[1px]">
                <div className="flex items-center gap-3 border border-line bg-base/90 px-6 py-3">
                  <Pause size={18} className="text-red" />
                  <div>
                    <div className="font-display text-[20px] font-semibold tracking-[0.2em] text-ink">
                      {tr('Session paused', '会话暂停')}
                    </div>
                    <div className="font-mono text-[13px] tracking-[0.14em] text-dim">
                      {tr('Space or PLAY to resume', '空格或播放键继续')}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Telemetry */}
          <div className="grid shrink-0 grid-cols-2 gap-px border-t border-line bg-line sm:grid-cols-3 xl:grid-cols-[1.25fr_0.95fr_1.15fr_0.85fr_0.85fr]">
            <div className="bg-panel px-4 py-3">
              <div className="flex items-end justify-between">
                <div>
                  <div className="tech-label">{tr('Speed', '速度')}</div>
                  <div className="mt-0.5 flex items-baseline gap-1.5">
                    <span className="font-display text-[30px] font-semibold leading-none tabular-nums text-ink">
                      {snap.player.speedKmh}
                    </span>
                    <span className="font-mono text-[13px] text-dim">KM/H</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="tech-label">{tr('Gear', '挡位')}</div>
                  <div className="font-display text-[30px] font-semibold leading-none tabular-nums text-cyan">
                    {snap.player.gear === 0 ? 'N' : snap.player.gear}
                  </div>
                </div>
              </div>
              <div className="mt-1.5">
                <SpeedTrace history={snap.player.history} emptyLabel={tr('Collecting telemetry…', '正在采集遥测…')} />
              </div>
            </div>

            <div className="bg-panel px-4 py-3">
              <div className="tech-label">{tr('Pedal trace', '踏板曲线')}</div>
              <div className="mt-2 flex items-end gap-4">
                <div className="flex flex-1 items-end gap-2">
                  <div className="relative h-16 w-5 border border-line bg-base/60">
                    <div
                      className="absolute bottom-0 left-0 w-full bg-green/80 transition-all duration-100"
                      style={{ height: `${snap.player.throttle}%` }}
                    />
                  </div>
                  <div className="relative h-16 w-5 border border-line bg-base/60">
                    <div
                      className="absolute bottom-0 left-0 w-full bg-red/80 transition-all duration-100"
                      style={{ height: `${snap.player.brake}%` }}
                    />
                  </div>
                </div>
                <div className="space-y-1 font-mono text-[12px] tracking-[0.1em]">
                  <div className="text-green">THR {snap.player.throttle}%</div>
                  <div className="text-red">BRK {snap.player.brake}%</div>
                </div>
              </div>
            </div>

            <div className="bg-panel px-4 py-3">
              <div className="flex items-center justify-between">
                <span className="tech-label">{tr('Tyre state', '轮胎状态')}</span>
                <span
                  className="flex items-center gap-1.5 border px-1.5 py-0.5"
                  style={{
                    borderColor: `${TYRE_SPECS[playerCar.compound].color}55`,
                  }}
                >
                  <TyreCompoundIcon compound={playerCar.compound} size={18} />
                  <span className="font-mono text-[12px] font-bold" style={{ color: TYRE_SPECS[playerCar.compound].color }}>
                    {TYRE_SPECS[playerCar.compound].short} · {tyreName(playerCar.compound, lang)}
                  </span>
                </span>
              </div>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="font-display text-[22px] font-semibold leading-none tabular-nums text-ink">
                  {Math.round((1 - playerCar.wear) * 100)}
                  <span className="ml-0.5 font-mono text-[13px] text-dim">%</span>
                </span>
                <span className="font-mono text-[13px] text-mute">{playerCar.tyreTemp.toFixed(0)}°C</span>
              </div>
              <div className="mt-1.5 h-[3px] bg-raised">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${(1 - playerCar.wear) * 100}%`,
                    backgroundColor: wearColor(playerCar.wear),
                  }}
                />
              </div>
              <div className="mt-1.5 flex justify-between font-mono text-[12px] tracking-[0.1em] text-dim">
                <span>{tr(snap.player.tyreCondition, CONDITION_ZH[snap.player.tyreCondition] ?? snap.player.tyreCondition)}</span>
                <span>
                  {snap.player.tyreLifeLaps !== null
                    ? `≈${Math.min(snap.player.tyreLifeLaps, Math.max(1, snap.totalLaps - playerCar.lap + 1))} ${tr('LAPS', '圈')}`
                    : '—'}
                </span>
              </div>
            </div>

            <div className="bg-panel px-4 py-3">
              <div className="tech-label">{tr('Gaps', '差距')}</div>
              <div className="mt-2 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-mono text-[13px] text-mute">
                    <ArrowUp size={10} className="text-red" />
                    {aheadCar ? aheadCar.code : '—'}
                  </span>
                  <span className="font-mono text-[14px] tabular-nums text-ink">
                    {snap.player.gapAhead !== null ? `${snap.player.gapAhead.toFixed(1)}s` : tr('LEAD', '领先')}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-mono text-[13px] text-mute">
                    <ArrowDown size={10} className="text-green" />
                    {behindCar ? behindCar.code : '—'}
                  </span>
                  <span className="font-mono text-[14px] tabular-nums text-mute">
                    {snap.player.gapBehind !== null ? `${snap.player.gapBehind.toFixed(1)}s` : tr('LAST', '末位')}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-line/60 pt-1.5">
                  <span className="font-mono text-[12px] tracking-[0.1em] text-dim">{tr('Pace Δ', '配速差')}</span>
                  <span
                    className={cx(
                      'font-mono text-[13px] tabular-nums',
                      paceDelta === null ? 'text-dim' : paceDelta <= 0 ? 'text-violet' : 'text-amber',
                    )}
                  >
                    {paceDelta === null ? '—' : `${paceDelta > 0 ? '+' : ''}${paceDelta.toFixed(3)}`}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-panel px-4 py-3">
              <div className="tech-label">{tr('Energy', '能量')}</div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="font-display text-[22px] font-semibold leading-none tabular-nums text-ink">
                  {Math.round(snap.player.battery)}
                </span>
                <span className="font-mono text-[13px] text-dim">% SOC</span>
              </div>
              <div className="mt-1.5 h-[3px] bg-raised">
                <div
                  className="h-full bg-cyan transition-all duration-300"
                  style={{ width: `${snap.player.battery}%` }}
                />
              </div>
              <div className="mt-2 space-y-1 font-mono text-[12px] tracking-[0.1em] text-dim">
                <div className="flex justify-between">
                  <span>{tr('Pit stops', '进站')}</span>
                  <span className="text-mute">{playerCar.pitStops}</span>
                </div>
                <div className="flex justify-between">
                  <span>{tr('Mistakes', '失误')}</span>
                  <span className={playerCar.mistakes > 0 ? 'text-amber' : 'text-mute'}>
                    {playerCar.mistakes}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="shrink-0 border-t border-line bg-base/70 px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <div className="w-full min-w-0 sm:w-auto">
                <div className="mb-1.5 tech-label">{tr('Driving mode', '驾驶模式')}</div>
                <div className="flex w-full border border-line sm:w-auto">
                  {MODE_META.map(({ mode, icon: Icon, wear }) => {
                    const active = playerCar.mode === mode
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => chooseMode(mode)}
                        disabled={isFinished}
                        className={cx(
                          'pressable flex min-w-0 flex-1 items-center justify-center gap-1.5 border-r border-line px-2 py-1.5 last:border-r-0 sm:min-w-[92px] sm:flex-none sm:justify-start sm:gap-2 sm:px-2.5',
                          active ? 'bg-red text-[#fff]' : 'text-mute hover:bg-raised hover:text-ink',
                          isFinished && 'opacity-40',
                        )}
                      >
                        <Icon size={12} />
                        <span className="font-mono text-[12px] tracking-[0.06em] sm:text-[13px] sm:tracking-[0.12em]">
                          {modeName(mode, lang)}
                        </span>
                        <span
                          className={cx(
                            'font-mono text-[12px] tabular-nums',
                            active ? 'text-white/60' : 'text-dim',
                          )}
                        >
                          {wear}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="hidden h-12 w-px bg-line sm:block" />

              <div>
                <div className="mb-1.5 flex items-center gap-2">
                  <span className="tech-label">{tr('Pit call', '进站指令')}</span>
                  {recommended && (
                    <span className="font-mono text-[12px] tracking-[0.1em] text-cyan">
                      {tr('Conditions favour', '当前适合')} {tyreName(recommended, lang)}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex border border-line">
                    {COMPOUNDS.map((compound) => {
                      const active = pitPick === compound
                      return (
                        <button
                          key={compound}
                          type="button"
                          onClick={() => setPitPick(compound)}
                          disabled={isFinished}
                          className={cx(
                            'pressable flex h-9 w-9 items-center justify-center border-r border-line last:border-r-0',
                            active ? 'bg-raised' : 'bg-base/40 hover:bg-raised/60',
                            compound === recommended && active && 'ring-1 ring-inset ring-cyan',
                            isFinished && 'opacity-40',
                          )}
                          aria-label={tyreName(compound, lang)}
                        >
                          <TyreCompoundIcon compound={compound} size={26} />
                        </button>
                      )
                    })}
                  </div>

                  {playerCar.inPit ? (
                    <div className="flex h-8 items-center gap-2 border border-amber/50 bg-amber/10 px-3 font-mono text-[13px] tracking-[0.1em] text-amber">
                      <PitIcon size={12} /> {tr('In pit', '进站中')} · BOX {playerCar.pitBox + 1} ·{' '}
                      {Math.max(0, playerCar.pitTimer).toFixed(1)}s
                    </div>
                  ) : playerCar.pitRequested ? (
                    <div className="flex h-8 items-center gap-2 border border-cyan/50 bg-cyan/10 pl-3 font-mono text-[13px] tracking-[0.1em] text-cyan">
                      <Check size={11} /> {tr('Box on', '进站换')} {TYRE_SPECS[playerCar.pitRequested].short}
                      <button
                        type="button"
                        onClick={cancelBox}
                        className="pressable flex h-full items-center border-l border-cyan/30 px-2 hover:bg-cyan/20"
                        aria-label={tr('Cancel pit request', '取消进站请求')}
                      >
                        <X size={11} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={boxThisLap}
                      disabled={isFinished || snap.status !== 'racing'}
                      className={cx(
                        'pressable flex h-8 items-center gap-2 border px-3 font-mono text-[13px] tracking-[0.12em]',
                        isFinished || snap.status !== 'racing'
                          ? 'cursor-not-allowed border-line text-dim'
                          : 'border-red/60 bg-red/10 text-red hover:bg-red/20',
                      )}
                    >
                      <PitIcon size={12} /> {tr('Box this lap', '本圈进站')}
                    </button>
                  )}
                </div>
              </div>

              <div className="ml-auto hidden text-right font-mono text-[12px] leading-relaxed tracking-[0.12em] text-dim 2xl:block">
                {tr('Space pause · 1 / 2 / 5 speed', '空格暂停 · 1 / 2 / 5 倍速')}
                <br />
                {tr('Weather evolves with race distance', '天气随比赛推进变化')}
              </div>
            </div>
          </div>
        </section>

        {/* Right column */}
        <aside className="flex shrink-0 flex-col bg-surface/30 lg:min-h-0">
          <div className="border-b border-line px-4 py-3">
            <div className="flex items-center justify-between">
              <span className="tech-label">{tr('Conditions', '比赛条件')}</span>
              <span className="flex items-center gap-1.5 font-mono text-[13px] tracking-[0.12em] text-mute">
                <span style={{ color: WEATHER_COLOR[snap.weather.state] }}>
                  <WeatherGlyph state={snap.weather.state} size={11} />
                </span>
                {weatherName(snap.weather.state, lang)}
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-3">
              <div className="flex-1">
                <div className="flex items-baseline justify-between">
                  <span className="font-mono text-[12px] tracking-[0.12em] text-dim">
                    {tr('Track wetness', '赛道湿度')}
                  </span>
                  <span className="font-mono text-[14px] tabular-nums text-ink">
                    {Math.round(wet * 100)}%
                  </span>
                </div>
                <div className="mt-1 h-[3px] bg-raised">
                  <div
                    className="h-full transition-all duration-700"
                    style={{ width: `${wet * 100}%`, backgroundColor: 'rgb(var(--c-cyan))' }}
                  />
                </div>
              </div>
            </div>
            <div className="mt-3 flex gap-px overflow-hidden border border-line bg-line">
              {snap.weather.forecast.map((item) => (
                <div key={item.lap} className="flex-1 bg-base/70 px-1.5 py-1.5">
                  <div className="font-mono text-[11px] tracking-[0.08em] text-dim">
                    L{item.lap}
                  </div>
                  <div
                    className="mt-1 flex items-center gap-1 font-mono text-[11px] tracking-[0.02em]"
                    style={{ color: WEATHER_COLOR[item.state] }}
                  >
                    <WeatherGlyph state={item.state} size={8} />
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[11px] tracking-[0.02em] text-mute">
                    {tr(FORECAST_SHORT[item.state].en, FORECAST_SHORT[item.state].zh)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <span className="flex items-center gap-1.5 tech-label">
              <Timer size={11} className="text-violet" /> {tr('Fastest lap', '最快圈')}
            </span>
            {fastest ? (
              <span className="flex items-center gap-2">
                <span className="font-mono text-[13px] text-mute">{fastestName}</span>
                <span className="font-mono text-[14px] tabular-nums text-violet">
                  {formatRaceTime(fastest.time)}
                </span>
              </span>
            ) : (
              <span className="font-mono text-[13px] text-dim">—</span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setFeedOpen((v) => !v)}
            className="flex w-full items-center justify-between border-b border-line px-4 py-2 text-left transition-colors hover:bg-surface/60"
            aria-expanded={feedOpen}
          >
            <span className="tech-label">{tr('Race feed', '比赛日志')}</span>
            <span className="flex items-center gap-2 font-mono text-[12px] tracking-[0.12em] text-dim">
              {snap.events.length} {tr('EVENTS', '条')} · {tr('LAP', '圈')} {snap.currentLap}
              <ChevronDown size={11} className={cx('transition-transform', feedOpen && 'rotate-180')} />
            </span>
          </button>
          {feedOpen && (
            <div className="flex-1 lg:min-h-0 lg:overflow-y-auto">
              {snap.events.length === 0 && (
                <div className="px-4 py-6 font-mono text-[13px] leading-relaxed tracking-[0.12em] text-dim">
                  {tr('Awaiting lights out.', '等待灯灭。')}
                </div>
              )}
              {[...snap.events].reverse().map((event, i) => (
                <div
                  key={`${event.t}-${i}-${event.message}`}
                  className="flex items-start gap-2.5 border-b border-line/40 px-4 py-2"
                >
                  <span
                    className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border"
                    style={{
                      color: event.color ?? 'rgb(var(--c-mute))',
                      borderColor: `${event.color ?? 'rgb(var(--c-mute))'}44`,
                      backgroundColor: `${event.color ?? 'rgb(var(--c-mute))'}10`,
                    }}
                  >
                    {eventIcon(event.type)}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-mono text-[12px] tracking-[0.12em] text-dim">
                      <span>L{event.lap}</span>
                      <span>{formatClock(event.t)}</span>
                    </div>
                    <p className="mt-0.5 text-[13px] leading-snug text-mute">
                      {translateEvent(event.message, lang)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-line px-4 py-2.5">
            <div className="flex items-center justify-between font-mono text-[12px] tracking-[0.12em] text-dim">
              <span>{tr('SEED', '种子')} {snap.seed}</span>
              <span className="flex items-center gap-1">
                {scenarioName(config.weatherScenario, lang)} · {snap.totalLaps} {tr('LAPS', '圈')}
              </span>
            </div>
          </div>
        </aside>
      </main>

      {/* Start overlay */}
      <AnimatePresence>
        {showStart && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.35 } }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-base/92 p-5 backdrop-blur-md"
          >
            <div className="relative max-h-[calc(100vh-2.5rem)] w-full max-w-[720px] overflow-y-auto overscroll-contain border border-line bg-panel">
              <span className="absolute left-0 top-0 h-2.5 w-2.5 border-l border-t border-edge" />
              <span className="absolute right-0 top-0 h-2.5 w-2.5 border-r border-t border-edge" />
              <span className="absolute bottom-0 left-0 h-2.5 w-2.5 border-b border-l border-edge" />
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 border-b border-r border-edge" />
              <div className="flex items-center justify-between border-b border-line px-6 py-3">
                <span className="flex items-center gap-2 tech-label">
                  <Radio size={12} className="text-red" /> {tr('Race control · start sequence', '比赛控制 · 发车程序')}
                </span>
                <Tag tone="red" className="shrink-0 whitespace-nowrap">{tr('GRID LOCKED', '发车锁定')}</Tag>
              </div>
              <div className="grid gap-0 md:grid-cols-[1.15fr_0.85fr]">
                <div className="border-b border-line p-6 md:border-b-0 md:border-r">
                  <div className="tech-label">
                    {circuitCountry(circuit, lang)} · {snap.totalLaps} {tr('laps', '圈')}
                  </div>
                  <h1 className="mt-1 font-display text-4xl font-semibold leading-none tracking-[0.02em] text-ink">
                    {circuit.name}
                  </h1>
                  <div className="mt-4 grid grid-cols-3 gap-px border border-line bg-line">
                    <div className="bg-base/60 px-3 py-2">
                      <div className="tech-label">{tr('Grid', '发车位')}</div>
                      <div className="mt-0.5 font-mono text-[14px] text-ink">
                        P{playerCar.position}
                      </div>
                    </div>
                    <div className="bg-base/60 px-3 py-2">
                      <div className="tech-label">{tr('Driver', '车手')}</div>
                      <div className="mt-0.5 font-mono text-[14px] text-ink">{playerCar.code}</div>
                    </div>
                    <div className="bg-base/60 px-3 py-2">
                      <div className="tech-label">{tr('Seed', '种子')}</div>
                      <div className="mt-0.5 font-mono text-[14px] text-ink">{snap.seed}</div>
                    </div>
                  </div>

                  <div className="mt-3 border border-line bg-base/40">
                    <div className="flex items-center justify-between border-b border-line px-3 py-1.5">
                      <span className="tech-label">{tr('Starting grid', '发车顺序')}</span>
                      <span className="font-mono text-[11px] tracking-[0.14em] text-dim">
                        {tr('TOP 10', '前十位')}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-x-5 px-3 py-1.5">
                      {[...snap.cars]
                        .sort((a, b) => a.position - b.position)
                        .slice(0, 10)
                        .map((car) => (
                          <div key={car.driverId} className="flex items-center gap-2 py-[2px]">
                            <span
                              className={cx(
                                'w-4 text-right font-mono text-[11px] tabular-nums',
                                car.isPlayer ? 'text-red' : 'text-dim',
                              )}
                            >
                              {car.position}
                            </span>
                            <span className="h-2.5 w-[2px]" style={{ backgroundColor: car.color }} />
                            <span
                              className={cx(
                                'font-mono text-[12px] tracking-[0.06em]',
                                car.isPlayer ? 'font-bold text-red' : 'text-mute',
                              )}
                            >
                              {car.code}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-center gap-3 border border-line bg-base/80 px-5 py-5">
                    {[0, 1, 2, 3, 4].map((i) => {                      const lit = lights !== null && lights > i
                      return (
                        <span
                          key={i}
                          className={cx(
                            'h-11 w-11 rounded-full border transition-all duration-150',
                            lit
                              ? 'border-red bg-red shadow-[0_0_26px_rgba(199,36,36,0.55)]'
                              : 'border-line bg-raised',
                          )}
                        />
                      )
                    })}
                  </div>
                  <div className="mt-3 min-h-[22px] text-center font-mono text-[13px] leading-relaxed tracking-[0.16em] text-mute">
                    {lights === null
                      ? tr('Start sequence is under your control', '发车程序由你启动')
                      : lights < 5
                        ? tr('Hold — lights are coming on', '等待 — 红灯亮起')
                        : tr('Hold…', '等待…')}
                  </div>

                  {lights === null ? (
                    <button
                      type="button"
                      onClick={() => setLights(0)}
                      className="btn-primary mt-3 w-full justify-between !px-5"
                    >
                      <span className="flex items-center gap-2">
                        <Play size={14} /> {tr('Initiate start', '启动发车')}
                      </span>
                      <span className="font-mono text-[13px] font-normal tracking-[0.18em] opacity-70">
                        {tr('Lights out', '灯灭')}
                      </span>
                    </button>
                  ) : (
                    <div className="mt-3 flex h-[46px] items-center justify-center border border-red/40 bg-red/10 font-display text-[16px] font-semibold tracking-[0.3em] text-red">
                      <span className="animate-pulse-soft">{tr('LIGHTS OUT APPROACHING', '即将灯灭')}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => navigate('/setup')}
                    className="mt-3 w-full font-mono text-[13px] tracking-[0.14em] text-dim transition-colors hover:text-mute"
                  >
                    {tr('Return to race setup', '返回比赛准备')}
                  </button>
                </div>
                <div className="flex flex-col p-6">
                  <div className="flex items-center justify-between">
                    <span className="tech-label">{tr('Your machine', '你的赛车')}</span>
                    <Tag>{tyreName(playerCar.compound, lang)}</Tag>
                  </div>
                  <div className="mt-4 flex items-center gap-3">
                    <div
                      className="flex h-14 w-14 items-center justify-center border font-display text-[22px] font-semibold"
                      style={{
                        color: playerCar.color,
                        borderColor: `${playerCar.color}55`,
                        backgroundColor: `${playerCar.color}12`,
                      }}
                    >
                      {playerCar.number}
                    </div>
                    <div>
                      <div className="font-display text-[20px] font-semibold tracking-[0.04em] text-ink">
                        {playerCar.name}
                      </div>
                      <div className="font-mono text-[13px] tracking-[0.12em] text-mute">
                        {playerCar.team}
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 border border-line">
                    <TrackMap circuit={circuit} className="p-2" weight={0.7} />
                  </div>
                  <div className="mt-4 space-y-1.5 font-mono text-[12px] leading-relaxed tracking-[0.1em] text-dim">
                    <div className="flex justify-between">
                      <span>{tr('Qualifying', '排位')}</span>
                      <span className="text-mute">{tr('Simulated · locked', '已模拟 · 锁定')}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>{tr('Weather', '天气')}</span>
                      <span className="text-mute">{weatherName(snap.weather.state, lang)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>{tr('Cars', '车辆')}</span>
                      <span className="text-mute">{snap.cars.length} · {tr('3 sectors', '3 段')}</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="border-t border-line bg-base/40 px-6 py-2.5 text-center font-mono text-[12px] tracking-[0.16em] text-dim">
                {tr('Space pause · 1 / 2 / 5 / 10× speed · Pit calls live', '空格暂停 · 1 / 2 / 5 / 10 倍速 · 实时进站指令')}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Finish overlay */}
      <AnimatePresence>
        {isFinished && result && !finishDismissed && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-base/90 p-5 backdrop-blur-md"
          >
            <div className="relative max-h-[calc(100vh-2.5rem)] w-full max-w-[660px] overflow-y-auto overscroll-contain border border-line bg-panel">
              <span className="absolute inset-x-0 top-0 h-[2px] bg-green" />
              <div className="flex items-center justify-between border-b border-line px-6 py-3">
                <span className="flex items-center gap-2 tech-label">
                  <Flag size={12} className="text-green" /> {tr('Chequered flag · classified', '方格旗 · 已完赛')}
                </span>
                <button
                  type="button"
                  onClick={() => setFinishDismissed(true)}
                  className="text-mute transition-colors hover:text-ink"
                  aria-label={tr('Close results', '关闭结果')}
                >
                  <X size={15} />
                </button>
              </div>
              <div className="grid gap-0 md:grid-cols-[1fr_270px]">
                <div className="border-b border-line p-6 md:border-b-0 md:border-r">
                  <div className="flex items-center justify-between">
                    <div className="tech-label">{tr('Podium', '领奖台')} · {circuit.name}</div>
                    <Trophy size={14} className="text-amber" />
                  </div>
                  <div className="mt-3 grid grid-cols-3 items-end gap-2">
                    {[1, 0, 2].map((idx) => {
                      const car = result.classification[idx]
                      if (!car) return <div key={idx} />
                      const first = idx === 0
                      return (
                        <div key={car.driverId} className="flex flex-col items-center text-center">
                          <span
                            className="font-display text-[22px] font-bold leading-none tabular-nums"
                            style={{ color: car.color }}
                          >
                            {car.number}
                          </span>
                          <span className="mt-1 font-mono text-[13px] font-semibold tracking-[0.08em] text-ink">
                            {car.code}
                          </span>
                          <div
                            className="mt-1.5 flex w-full items-end justify-center border-t-2 pb-1.5"
                            style={{
                              borderColor: car.color,
                              height: first ? 84 : idx === 1 ? 62 : 48,
                              background: `linear-gradient(180deg, ${car.color}26, transparent 85%)`,
                            }}
                            title={`P${car.position} · ${car.name}`}
                          >
                            <span
                              className={cx(
                                'font-display font-bold tabular-nums',
                                first ? 'text-[26px] text-ink' : 'text-[20px] text-mute',
                              )}
                            >
                              P{car.position}
                            </span>
                          </div>
                          <span className="mt-1 w-full truncate font-mono text-[11px] tracking-[0.06em] text-dim">
                            {car.team}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                  <div className="mt-2 flex items-center gap-2 font-mono text-[12px] tracking-[0.05em] text-dim">
                    <Trophy size={12} className="shrink-0 text-amber" />
                    <span className="truncate">
                      {result.classification[0]?.name}
                      {' · '}
                      {result.classification[0]?.totalTime
                        ? formatRaceTime(result.classification[0].totalTime)
                        : formatClock(result.duration)}
                      {result.fastestLap
                        ? ` · ${tr('FL', '最快圈')} ${formatRaceTime(result.fastestLap.time)}`
                        : ''}
                    </span>
                  </div>

                  <div
                    className={cx(
                      'mt-5 flex items-center justify-between border px-4 py-3',
                      (result.classification.find((c) => c.isPlayer)?.position ?? 8) <= 3
                        ? 'border-green/40 bg-green/[0.07]'
                        : 'border-line bg-base/50',
                    )}
                  >
                    <div>
                      <div className="tech-label">{tr('Your result', '你的成绩')}</div>
                      <div className="mt-0.5 font-display text-[22px] font-semibold text-ink">
                        P{result.classification.find((c) => c.isPlayer)?.position ?? '—'}{' '}
                        <span className="font-mono text-[13px] font-normal text-mute">
                          {playerCar.name}
                        </span>
                      </div>
                    </div>
                    <div className="text-right font-mono text-[13px] text-mute">
                      <div>{tr('BEST', '最佳圈')} {formatRaceTime(result.classification.find((c) => c.isPlayer)?.bestLap)}</div>
                      <div className="mt-0.5 text-dim">
                        {result.classification.find((c) => c.isPlayer)?.pitStops ?? 0} {tr('PITS', '次进站')} ·{' '}
                        {result.classification.find((c) => c.isPlayer)?.mistakes ?? 0} {tr('MISTAKES', '次失误')}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 space-y-1">
                    {result.classification.slice(0, 8).map((car) => (
                      <div
                        key={car.driverId}
                        className={cx(
                          'flex items-center gap-2.5 border-b border-line/50 py-1.5 last:border-b-0',
                          car.isPlayer && 'bg-red/[0.05]',
                        )}
                      >
                        <span className="w-5 font-mono text-[13px] tabular-nums text-dim">
                          {car.position}
                        </span>
                        <span className="h-2.5 w-[2px]" style={{ backgroundColor: car.color }} />
                        <span className="flex-1 truncate font-mono text-[13px] tracking-[0.04em] text-ink">
                          {car.code}
                          <span className="ml-2 font-sans text-[13px] normal-case tracking-normal text-mute">
                            {car.name}
                          </span>
                        </span>
                        <span className="font-mono text-[13px] tabular-nums text-mute">
                          {translateGap(car.gap, lang)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col p-6">
                  <div className="tech-label">{tr('Session summary', '会话摘要')}</div>
                  <div className="mt-3 space-y-2 font-mono text-[13px] tracking-[0.1em]">
                    <div className="flex justify-between border-b border-line/60 pb-1.5">
                      <span className="text-dim">{tr('Distance', '距离')}</span>
                      <span className="text-ink">
                        {result.totalLaps} {tr(result.totalLaps === 1 ? 'lap' : 'laps', '圈')}
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-line/60 pb-1.5">
                      <span className="text-dim">{tr('Race time', '比赛时间')}</span>
                      <span className="text-ink">{formatClock(result.duration)}</span>
                    </div>
                    <div className="flex justify-between border-b border-line/60 pb-1.5">
                      <span className="text-dim">{tr('Fastest lap', '最快圈')}</span>
                      <span className="text-violet">
                        {result.fastestLap ? formatRaceTime(result.fastestLap.time) : '—'}
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-line/60 pb-1.5">
                      <span className="text-dim">{tr('Weather', '天气')}</span>
                      <span className="text-ink">{weatherName(snap.weather.state, lang)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-dim">{tr('Seed', '种子')}</span>
                      <span className="text-ink">{result.seed}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate('/results')}
                    className="btn-primary mt-auto w-full justify-center !py-3"
                  >
                    <BarChart3 size={14} /> {tr('View analysis', '查看分析')}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/setup')}
                    className="btn-ghost mt-2 w-full justify-center !py-2.5"
                  >
                    <LogOut size={12} /> {tr('Back to race setup', '返回比赛准备')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFinishDismissed(true)}
                    className="mt-2 w-full font-mono text-[12px] tracking-[0.14em] text-dim transition-colors hover:text-mute"
                  >
                    {tr('Stay on timing screen', '留在计时画面')}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {exitTarget && (
          <motion.div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
          >
            <motion.div
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 8, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="panel-raised w-full max-w-sm p-6"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center border border-amber/40 bg-amber/10 text-amber">
                  <AlertTriangle size={16} />
                </span>
                <div className="font-display text-[17px] font-semibold text-ink">
                  {exitTarget === '__reload__'
                    ? tr('Restart this race?', '重新开始比赛？')
                    : tr('Leave this race?', '离开当前比赛？')}
                </div>
              </div>
              <p className="mt-3 text-[14px] leading-relaxed text-mute">
                {tr(
                  'Current race progress will be lost and cannot be recovered.',
                  '当前比赛进度将丢失，且无法恢复。',
                )}
              </p>
              <div className="mt-5 grid grid-cols-2 gap-2">
                <button type="button" onClick={cancelExit} className="btn-dark justify-center !py-2.5">
                  <Play size={13} /> {tr('Keep racing', '继续比赛')}
                </button>
                <button type="button" onClick={confirmExit} className="btn-primary justify-center !py-2.5">
                  <LogOut size={13} />
                  {exitTarget === '__reload__' ? tr('Restart', '重新开始') : tr('Leave', '确认离开')}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
