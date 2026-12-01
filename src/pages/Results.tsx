import { useEffect, useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CloudRain,
  Flag,
  FlaskConical,
  Gauge,
  Radio,
  Timer,
  Trophy,
  Wrench,
} from 'lucide-react'
import { Btn, KeyValue, Panel, SectionHead, Tag, cx } from '../components/ui'
import { useGameStore } from '../store/useGameStore'
import { getCircuit } from '../data/circuits'
import { getTrackGeometry } from '../engine/trackGeometry'
import { TYRE_SPECS } from '../engine/constants'
import { formatClock, formatRaceTime } from '../engine/raceEngine'
import { scenarioName, translateEvent, translateGap, tyreName, useI18n, weatherName } from '../i18n'
import type { CarResult, Circuit, RaceEvent, RaceResult, WeatherState } from '../types'

function shortLap(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds - m * 60
  return `${m}:${s.toFixed(1).padStart(4, '0')}`
}

type TipEntry = { name?: string; value?: number | string; color?: string }

function ChartTip({
  active,
  payload,
  label,
  format = (v) => v.toFixed(1),
  labelPrefix = '',
}: {
  active?: boolean
  payload?: TipEntry[]
  label?: string | number
  format?: (n: number) => string
  labelPrefix?: string
}) {
  if (!active || !payload || payload.length === 0) return null
  return (
    <div className="border border-edge bg-base/95 px-3 py-2 shadow-xl">
      <div className="mb-1.5 font-mono text-[12px] tracking-[0.16em] text-dim">
        {labelPrefix}
        {label}
      </div>
      {payload.map((entry, i) => (
        <div key={i} className="flex items-center gap-2 font-mono text-[13px]">
          <span className="h-2 w-2" style={{ backgroundColor: entry.color ?? 'rgb(var(--c-mute))' }} />
          <span className="text-mute">{entry.name}</span>
          <span className="ml-auto pl-3 tabular-nums text-ink">
            {format(Number(entry.value))}
          </span>
        </div>
      ))}
    </div>
  )
}

type HeatMode = 'speed' | 'accel' | 'brake' | 'loss'
type RGB = readonly [number, number, number]

const HEAT_MODES: Array<{ id: HeatMode; en: string; zh: string }> = [
  { id: 'speed', en: 'SPEED', zh: '速度' },
  { id: 'accel', en: 'ACCEL', zh: '加速度' },
  { id: 'brake', en: 'BRAKE', zh: '刹车' },
  { id: 'loss', en: 'TIME LOSS', zh: '时间损失' },
]

const HEAT_RAMPS: Record<HeatMode, Array<readonly [number, RGB]>> = {
  speed: [
    [0, [255, 52, 52]],
    [0.5, [245, 158, 11]],
    [1, [56, 189, 248]],
  ],
  accel: [
    [0, [59, 74, 95]],
    [1, [34, 197, 94]],
  ],
  brake: [
    [0, [59, 74, 95]],
    [1, [255, 52, 52]],
  ],
  loss: [
    [0, [56, 189, 248]],
    [0.55, [245, 158, 11]],
    [1, [255, 52, 52]],
  ],
}

const HEAT_LEGENDS: Record<HeatMode, string> = {
  speed: 'linear-gradient(90deg, rgb(255,52,52), rgb(245,158,11), rgb(56,189,248))',
  accel: 'linear-gradient(90deg, rgb(59,74,95), rgb(34,197,94))',
  brake: 'linear-gradient(90deg, rgb(59,74,95), rgb(255,52,52))',
  loss: 'linear-gradient(90deg, rgb(56,189,248), rgb(245,158,11), rgb(255,52,52))',
}

function rampColor(t: number, mode: HeatMode): string {
  const stops = HEAT_RAMPS[mode]
  const x = Math.max(0, Math.min(1, t))
  let i = 0
  while (i < stops.length - 2 && x > stops[i + 1][0]) i++
  const a = stops[i]
  const b = stops[i + 1]
  const f = (x - a[0]) / (b[0] - a[0] || 1)
  const c = a[1].map((v, k) => Math.round(v + (b[1][k] - v) * f))
  return `rgb(${c[0]},${c[1]},${c[2]})`
}

function SpeedHeatmap({
  circuit,
  speeds,
  ds = 10,
}: {
  circuit: Circuit
  speeds: number[] | null
  ds?: number
}) {
  const { tr } = useI18n()
  const [mode, setMode] = useState<HeatMode>('speed')
  const geometry = getTrackGeometry(circuit)
  const vb = useMemo(() => {
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const s of geometry.samples) {
      if (s.x < minX) minX = s.x
      if (s.y < minY) minY = s.y
      if (s.x > maxX) maxX = s.x
      if (s.y > maxY) maxY = s.y
    }
    return { x: minX - 24, y: minY - 24, w: maxX - minX + 48, h: maxY - minY + 48 }
  }, [geometry])

  const maxSpeed = speeds && speeds.length ? Math.max(...speeds) : 300
  const minSpeed = speeds && speeds.length ? Math.min(...speeds) : 0
  const scale = Math.max(1, maxSpeed - minSpeed)

  const derived = useMemo(() => {
    if (!speeds || speeds.length === 0) return null
    const n = speeds.length
    const vms = speeds.map((v) => v / 3.6)
    const vmax = Math.max(...vms)
    const bucket = Math.max(1, ds)
    const accel = new Array<number>(n).fill(0)
    const brake = new Array<number>(n).fill(0)
    const loss = new Array<number>(n).fill(0)
    for (let i = 0; i < n; i++) {
      const prev = vms[Math.max(0, i - 1)]
      const next = vms[Math.min(n - 1, i + 1)]
      const g = (next * next - prev * prev) / (2 * 2 * bucket * 9.81)
      if (g > 0) accel[i] = g
      else brake[i] = -g
      if (vms[i] > 1) loss[i] = 100 / vms[i] - 100 / vmax
    }
    return {
      accel,
      brake,
      loss,
      maxAccel: Math.max(...accel),
      maxBrake: Math.max(...brake),
      maxLoss: Math.max(...loss),
    }
  }, [speeds, ds])

  const segments = useMemo(() => {
    if (!speeds || speeds.length === 0) return []
    const samples = geometry.samples
    const step = Math.max(1, Math.floor(samples.length / 180))
    const bucket = Math.max(1, ds)
    const out: Array<{ x1: number; y1: number; x2: number; y2: number; color: string }> = []
    for (let i = 0; i + step < samples.length; i += step) {
      const a = samples[i]
      const b = samples[i + step]
      const midDist = (a.dist + b.dist) / 2
      const idx = Math.min(speeds.length - 1, Math.floor(midDist / bucket))
      const speed = speeds[idx] ?? 0
      let t = 0
      if (mode === 'speed') {
        t = (speed - minSpeed) / scale
      } else if (derived) {
        if (mode === 'accel') t = derived.maxAccel > 0.001 ? derived.accel[idx] / derived.maxAccel : 0
        if (mode === 'brake') t = derived.maxBrake > 0.001 ? derived.brake[idx] / derived.maxBrake : 0
        if (mode === 'loss') t = derived.maxLoss > 0.001 ? derived.loss[idx] / derived.maxLoss : 0
      }
      out.push({
        x1: a.x,
        y1: a.y,
        x2: b.x,
        y2: b.y,
        color: speed > 0 ? rampColor(t, mode) : 'rgb(var(--c-edge))',
      })
    }
    return out
  }, [geometry, speeds, minSpeed, scale, mode, derived, ds])

  const legend =
    mode === 'speed'
      ? { min: `${Math.round(minSpeed)} km/h`, mid: tr('Speed', '速度'), max: `${Math.round(maxSpeed)} km/h` }
      : mode === 'accel'
        ? { min: '0.00 g', mid: tr('Acceleration', '加速度'), max: `${(derived?.maxAccel ?? 0).toFixed(2)} g` }
        : mode === 'brake'
          ? { min: '0.00 g', mid: tr('Braking', '刹车'), max: `${(derived?.maxBrake ?? 0).toFixed(2)} g` }
          : {
              min: '0.0 s',
              mid: tr('Loss per 100 m', '每 100 米损失'),
              max: `${(derived?.maxLoss ?? 0).toFixed(1)} s`,
            }

  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-1" role="group" aria-label={tr('Heatmap mode', '热力图模式')}>
        {HEAT_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            aria-pressed={mode === m.id}
            className={cx(
              'border px-2 py-1 font-mono text-[12px] tracking-[0.1em] transition-colors',
              mode === m.id
                ? 'border-cyan/50 bg-cyan/10 text-ink'
                : 'border-line text-dim hover:border-edge hover:text-mute',
            )}
          >
            {tr(m.en, m.zh)}
          </button>
        ))}
      </div>
      <svg
        viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
        className="h-[248px] w-full"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`${circuit.name} ${tr('track performance heatmap', '赛道性能热力图')}`}
      >
        <path d={geometry.path} fill="none" stroke="var(--track-bed)" strokeWidth={14} strokeLinecap="round" />
        {segments.length > 0 ? (
          segments.map((seg, i) => (
            <line
              key={i}
              x1={seg.x1}
              y1={seg.y1}
              x2={seg.x2}
              y2={seg.y2}
              stroke={seg.color}
              strokeWidth={5}
              strokeLinecap="round"
            />
          ))
        ) : (
          <path d={geometry.path} fill="none" stroke="rgb(var(--c-cyan))" strokeWidth={4} strokeOpacity={0.4} />
        )}
        <line
          x1={geometry.at(0).x}
          y1={geometry.at(0).y - 12}
          x2={geometry.at(0).x}
          y2={geometry.at(0).y + 12}
          stroke="rgb(var(--c-ink))"
          strokeWidth={2}
        />
      </svg>
      <div className="mt-1 flex items-center justify-between font-mono text-[12px] tracking-[0.12em] text-dim">
        <span className="tabular-nums">{legend.min}</span>
        <div className="mx-3 flex flex-1 flex-col gap-0.5">
          <div className="h-[3px] w-full" style={{ background: HEAT_LEGENDS[mode] }} />
          <span className="text-center text-[11px] tracking-[0.1em]">{legend.mid}</span>
        </div>
        <span className="tabular-nums">{legend.max}</span>
      </div>
    </div>
  )
}

function eventGlyph(type: RaceEvent['type']) {
  const size = 11
  switch (type) {
    case 'start':
    case 'finish':
      return <Flag size={size} />
    case 'overtake':
      return <Gauge size={size} />
    case 'pit':
      return <Wrench size={size} />
    case 'weather':
      return <CloudRain size={size} />
    case 'fastestLap':
      return <Timer size={size} />
    case 'mistake':
      return <AlertTriangle size={size} />
    default:
      return <Radio size={size} />
  }
}

const STATE_COLOR: Record<WeatherState, string> = {
  dry: 'rgb(var(--c-ink))',
  lightRain: 'rgb(var(--c-cyan))',
  heavyRain: '#2563EB',
  drying: 'rgb(var(--c-green))',
}

const STATE_BAND_COLOR: Record<WeatherState, string> = {
  dry: 'rgb(var(--c-edge))',
  lightRain: 'rgb(var(--c-cyan))',
  heavyRain: '#2563EB',
  drying: 'rgb(var(--c-green))',
}

function EmptyState() {
  const { tr } = useI18n()
  return (
    <div className="mx-auto w-full max-w-[1500px] px-5 pb-20 pt-10 lg:px-8">
      <SectionHead
        index="06"
        title={tr('Race Analysis', '比赛分析')}
      />
      <Panel className="flex flex-col items-center justify-center gap-5 px-6 py-24 text-center">
        <div className="flex h-14 w-14 items-center justify-center border border-line bg-raised/50">
          <BarChart3 size={24} className="text-dim" />
        </div>
        <div>
          <div className="font-display text-[22px] font-semibold tracking-[0.06em] text-ink">
            {tr('No classified session yet', '尚无完赛记录')}
          </div>
          <p className="mx-auto mt-2 max-w-md text-[15px] text-mute">
            {tr('Run a race to unlock the charts.', '完成一场比赛即可生成图表。')}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Btn to="/setup">
            <Flag size={13} /> {tr('New race', '开始新比赛')}
          </Btn>
          <Btn to="/what-if" variant="ghost">
            <FlaskConical size={13} /> {tr('Open What If Lab', '打开假设实验室')}
          </Btn>
        </div>
      </Panel>
    </div>
  )
}

export default function Results() {
  const { lang, tr } = useI18n()
  const result = useGameStore((s) => s.result)

  const circuit = useMemo(() => (result ? getCircuit(result.config.circuitId) : null), [result])
  const player = result?.classification.find((c) => c.isPlayer) ?? null
  const winner = result?.classification[0] ?? null

  const [selected, setSelected] = useState<string[]>(() => {
    if (!result) return []
    const ids = [result.playerDriverId]
    if (result.winnerDriverId) ids.unshift(result.winnerDriverId)
    return [...new Set(ids)]
  })

  useEffect(() => {
    if (!result) return
    const ids = [result.playerDriverId]
    if (result.winnerDriverId) ids.unshift(result.winnerDriverId)
    setSelected([...new Set(ids)])
  }, [result])

  const driversById = useMemo(() => {
    const map = new Map<string, CarResult>()
    result?.classification.forEach((c) => map.set(c.driverId, c))
    return map
  }, [result])

  const lapData = useMemo(() => {
    if (!result) return []
    const map = new Map<number, Record<string, number | string>>()
    for (const car of result.classification) {
      for (const lap of car.laps) {
        const row = map.get(lap.lap) ?? { lap: lap.lap }
        row[car.driverId] = lap.lapTime
        map.set(lap.lap, row)
      }
    }
    return [...map.values()].sort((a, b) => Number(a.lap) - Number(b.lap))
  }, [result])

  const lapDomain = useMemo<[number, number]>(() => {
    const values: number[] = []
    for (const row of lapData) {
      for (const id of selected) {
        const v = row[id]
        if (typeof v === 'number') values.push(v)
      }
    }
    if (values.length === 0) return [60, 120]
    const min = Math.min(...values)
    const max = Math.max(...values)
    return [Math.floor((min - 0.4) * 10) / 10, Math.ceil((max + 0.4) * 10) / 10]
  }, [lapData, selected])

  const wearData = useMemo(() => {
    if (!player) return []
    return player.laps.map((lap) => ({
      lap: lap.lap,
      wear: Math.round(lap.wearEnd * 100),
      compound: lap.compound,
    }))
  }, [player])

  const speedData = useMemo(() => {
    if (!result?.speedMap) return []
    const { speeds, ds } = result.speedMap
    const step = Math.max(1, Math.floor(speeds.length / 170))
    const out: Array<{ d: number; speed: number }> = []
    for (let i = 0; i < speeds.length; i += step) out.push({ d: (i * ds) / 1000, speed: speeds[i] })
    return out
  }, [result])

  const weatherData = useMemo(() => {
    if (!result) return []
    const tl = result.weatherTimeline
    if (!tl.length) return []
    const step = Math.max(1, Math.ceil(tl.length / 90))
    return tl
      .filter((_, i) => i % step === 0 || i === tl.length - 1)
      .map((b) => ({ t: Math.round(b.t), wet: Math.round(b.wetness * 100), state: b.state }))
  }, [result])

  const maxWet = useMemo(
    () => (result ? Math.max(0, ...result.weatherTimeline.map((b) => b.wetness)) : 0),
    [result],
  )

  const weatherBands = useMemo(() => {
    if (!result || !player) return []
    const tl = result.weatherTimeline
    if (!tl.length) return []
    const cum: number[] = []
    let clock = 0
    for (const lap of player.laps) {
      clock += lap.lapTime
      cum.push(clock)
    }
    if (!cum.length) {
      const avg = result.duration / Math.max(1, result.totalLaps)
      for (let i = 1; i <= result.totalLaps; i++) cum.push(i * avg)
    }
    const lapMid = (lap: number) => {
      const end = cum[Math.min(cum.length - 1, lap - 1)]
      const start = lap >= 2 ? cum[Math.min(cum.length - 1, lap - 2)] : 0
      return Math.max(0, start + (end - start) / 2)
    }
    const stateAt = (sec: number) => {
      let lo = 0
      let hi = tl.length - 1
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1
        if (tl[mid].t <= sec) lo = mid
        else hi = mid - 1
      }
      return tl[lo]
    }
    const bands: Array<{ fromLap: number; toLap: number; state: WeatherState; wet: number }> = []
    for (let lap = 1; lap <= result.totalLaps; lap++) {
      const bucket = stateAt(lapMid(lap))
      bands.push({ fromLap: lap, toLap: lap, state: bucket.state, wet: bucket.wetness })
    }
    return bands
  }, [result, player])

  const showWeatherStrip = maxWet > 0.03 && weatherBands.some((b) => b.state !== 'dry')

  const bestSectors = useMemo(() => {
    if (!result) return [null, null, null] as Array<number | null>
    const out: Array<number | null> = [null, null, null]
    for (const car of result.classification) {
      car.bestSectors.forEach((s, i) => {
        if (s !== null && (out[i] === null || s < (out[i] as number))) out[i] = s
      })
    }
    return out
  }, [result])

  const story = useMemo(() => {
    if (!result || !winner) return ''
    return lang === 'zh'
      ? `${winner.name} 赢得 ${result.totalLaps} 圈 ${result.config.circuitName} 比赛。`
      : `${winner.name} wins the ${result.totalLaps}-lap ${result.config.circuitName} race.`
  }, [result, winner, lang])

  const playerStints = player?.stints ?? []
  const pitLaps = useMemo(
    () => playerStints.slice(1).map((s) => s.fromLap),
    [playerStints],
  )

  const keyEvents = useMemo(() => {
    if (!result) return []
    return result.events.filter((e) => e.type !== 'info').slice(-90)
  }, [result])

  if (!result || !circuit || !winner) return <EmptyState />

  const peakSpeed = result.speedMap ? Math.max(...result.speedMap.speeds) : 0
  const avgSpeed = result.speedMap
    ? Math.round(result.speedMap.speeds.reduce((a, b) => a + b, 0) / result.speedMap.speeds.length)
    : 0
  const compoundsUsed = player ? [...new Set(player.stints.map((s) => s.compound))] : []
  const stopNote = (() => {
    if (!player || player.stints.length < 2) return null
    const stops = result.classification
      .filter((c) => !c.isPlayer && c.stints.length >= 2)
      .map((c) => c.stints[0].toLap)
      .sort((a, b) => a - b)
    if (!stops.length) return null
    const median = stops[Math.floor(stops.length / 2)]
    const lap = player.stints[0].toLap
    const diff = lap - median
    const zh = lang === 'zh'
    if (Math.abs(diff) < 2) {
      return zh ? `你首停 L${lap} · 进站组中位 L${median}` : `Your first stop L${lap} · pit-group median L${median}`
    }
    return zh
      ? `你首停 L${lap} · ${diff < 0 ? '早于' : '晚于'}进站组 ${Math.abs(diff)} 圈`
      : `Your first stop L${lap} · ${Math.abs(diff)} laps ${diff < 0 ? 'earlier' : 'later'} than the pit group`
  })()

  return (
    <div className="mx-auto w-full max-w-[1500px] px-5 pb-20 pt-10 lg:px-8">
      <SectionHead
        index="06"
        title={tr('Race Analysis', '比赛分析')}
        right={
          <>
            <Btn to="/what-if" variant="ghost" className="btn-sm">
              <FlaskConical size={12} /> {tr('What If', '假设实验室')}
            </Btn>
            <Btn to="/setup" className="btn-sm">
              <Flag size={12} /> {tr('New race', '新比赛')}
            </Btn>
          </>
        }
      />

      <PodiumStrip result={result} />

      {/* Session strip */}
      <div className="mb-6 grid gap-px overflow-hidden border border-line bg-line sm:grid-cols-3 xl:grid-cols-6">
        <div className="bg-panel px-4 py-3">
          <div className="flex items-center gap-1.5 tech-label">
            <Trophy size={11} className="text-amber" /> {tr('Winner', '冠军')}
          </div>
          <div className="mt-1.5 truncate font-display text-[16px] font-semibold tracking-[0.03em] text-ink">
            {winner.name}
          </div>
          <div className="font-mono text-[13px] text-mute">{winner.team}</div>
        </div>
        <div className="bg-panel px-4 py-3">
          <div className="tech-label">{tr('Your finish', '你的名次')}</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={cx(
                'font-display text-2xl font-semibold leading-none',
                player && player.position <= 3 ? 'text-green' : 'text-red',
              )}
            >
              P{player?.position ?? '—'}
            </span>
            <span className="font-mono text-[13px] text-mute">{translateGap(player?.gap ?? '—', lang)}</span>
          </div>
        </div>
        <div className="bg-panel px-4 py-3">
          <div className="tech-label">{tr('Fastest lap', '最快圈')}</div>
          <div className="mt-1.5 font-mono text-[14px] tabular-nums text-violet">
            {result.fastestLap ? formatRaceTime(result.fastestLap.time) : '—'}
          </div>
          <div className="font-mono text-[13px] text-mute">
            {driversById.get(result.fastestLap?.driverId ?? '')?.code ?? '—'} · L
            {result.fastestLap?.lap ?? '—'}
          </div>
        </div>
        <div className="bg-panel px-4 py-3">
          <div className="tech-label">{tr('Conditions', '天气')}</div>
          <div className="mt-1.5 font-display text-[16px] font-semibold tracking-[0.03em] text-ink">
            {scenarioName(result.config.weatherScenario, lang)}
          </div>
          <div className="font-mono text-[13px] text-mute">
            {tr('Peak wetness', '峰值湿度')} {Math.round(maxWet * 100)}%
          </div>
        </div>
        <div className="bg-panel px-4 py-3">
          <div className="tech-label">{tr('Race time', '比赛时间')}</div>
          <div className="mt-1.5 font-mono text-[14px] tabular-nums text-ink">
            {formatClock(result.duration)}
          </div>
          <div className="font-mono text-[13px] text-mute">
            {result.totalLaps} {tr('laps', '圈')} · {circuit.lapLength.toLocaleString()} m
          </div>
        </div>
        <div className="bg-panel px-4 py-3">
          <div className="tech-label">{tr('Seed', '种子')}</div>
          <div className="mt-1.5 font-mono text-[14px] tabular-nums text-ink">{result.seed}</div>
          <div className="font-mono text-[13px] text-mute">{tr('Reproducible', '可复现')}</div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        {/* Left column */}
        <div className="min-w-0 space-y-6">
          {/* Classification */}
          <Panel className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <span className="flex items-center gap-2 tech-label">
                <Flag size={12} className="text-red" /> {tr('Final classification', '最终排名')}
              </span>
              <Tag>{result.classification.length} {tr('CARS · SECTORS & STRATEGY', '辆 · 分段与策略')}</Tag>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line font-mono text-[12px] tracking-[0.14em] text-dim">
                    <th className="w-10 py-2 pl-4 font-normal">{tr('Pos', '位')}</th>
                    <th className="py-2 pl-2 font-normal">{tr('Driver', '车手')}</th>
                    <th className="py-2 text-right font-normal">{tr('Gap', '差距')}</th>
                    <th className="py-2 text-right font-normal">{tr('Best lap', '最佳圈')}</th>
                    <th className="py-2 text-right font-normal">S1</th>
                    <th className="py-2 text-right font-normal">S2</th>
                    <th className="py-2 text-right font-normal">S3</th>
                    <th className="py-2 text-right font-normal">{tr('Pits', '进站')}</th>
                    <th className="py-2 text-right font-normal">{tr('Max', '极速')}</th>
                    <th className="w-14 py-2 pr-4 text-right font-normal">{tr('Tyre', '轮胎')}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.classification.map((car) => {
                    return (
                      <tr
                        key={car.driverId}
                        className={cx(
                          'border-b border-line/50 last:border-b-0',
                          car.isPlayer ? 'bg-red/[0.06]' : 'hover:bg-raised/30',
                        )}
                      >
                        <td className="py-2 pl-4">
                          <span
                            className={cx(
                              'font-mono text-[14px] tabular-nums',
                              car.isPlayer ? 'text-red' : car.position === 1 ? 'text-ink' : 'text-mute',
                            )}
                          >
                            {String(car.position).padStart(2, '0')}
                          </span>
                        </td>
                        <td className="py-2 pl-2">
                          <div className="flex items-center gap-2">
                            <span className="h-3.5 w-[2px]" style={{ backgroundColor: car.color }} />
                            <div className="leading-tight">
                              <div className="text-[14px] text-ink">
                                {car.name}
                                {car.isPlayer && (
                                  <span className="ml-1.5 font-mono text-[11px] tracking-[0.12em] text-red">
                                    {tr('YOU', '你')}
                                  </span>
                                )}
                              </div>
                              <div className="font-mono text-[12px] tracking-[0.1em] text-dim">
                                {car.team}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2 text-right font-mono text-[13px] tabular-nums text-mute">
                          {car.position === 1 ? (
                            <span className="text-green">{tr('WINNER', '冠军')}</span>
                          ) : (
                            translateGap(car.gap, lang)
                          )}
                        </td>
                        <td className="py-2 text-right font-mono text-[13px] tabular-nums text-ink">
                          {formatRaceTime(car.bestLap)}
                        </td>
                        {car.bestSectors.map((sector, i) => (
                          <td
                            key={i}
                            className={cx(
                              'py-2 text-right font-mono text-[13px] tabular-nums',
                              sector !== null && bestSectors[i] !== null && sector <= (bestSectors[i] as number) + 0.001
                                ? 'text-violet'
                                : 'text-mute',
                            )}
                          >
                            {sector !== null ? sector.toFixed(2) : '—'}
                          </td>
                        ))}
                        <td className="py-2 text-right font-mono text-[13px] tabular-nums text-mute">
                          {car.pitStops}
                        </td>
                        <td className="py-2 text-right font-mono text-[13px] tabular-nums text-mute">
                          {car.maxSpeed}
                        </td>
                        <td className="py-2 pr-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {[...new Set(car.stints.map((s) => s.compound))].map((compound) => (
                              <span
                                key={compound}
                                className="inline-block h-4 w-4 border font-mono text-[11px] leading-[14px] text-center font-bold"
                                style={{
                                  color: TYRE_SPECS[compound].color,
                                  borderColor: `${TYRE_SPECS[compound].color}55`,
                                }}
                              >
                                {TYRE_SPECS[compound].short}
                              </span>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className="border-t border-line bg-base/40 px-5 py-2 font-mono text-[12px] tracking-[0.12em] text-dim">
              {tr('Purple = fastest sector · max speed km/h', '紫色 = 最快分段 · 极速 km/h')}
            </div>
          </Panel>

          {/* Lap chart */}
          <Panel className="p-5">
            <div className="mb-2 flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="tech-label">{tr('Lap time evolution', '圈速变化')}</div>
                <h3 className="mt-1 font-display text-[20px] font-semibold tracking-[0.05em] text-ink">
                  {tr('Pace Trace', '配速曲线')}
                </h3>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {result.classification.map((car) => {
                  const active = selected.includes(car.driverId)
                  return (
                    <button
                      key={car.driverId}
                      type="button"
                      onClick={() =>
                        setSelected((prev) =>
                          prev.includes(car.driverId)
                            ? prev.filter((id) => id !== car.driverId)
                            : [...prev, car.driverId],
                        )
                      }
                      className={cx(
                        'border px-1.5 py-0.5 font-mono text-[12px] tracking-[0.08em] transition-colors',
                        active ? 'border-transparent' : 'border-line text-mute hover:text-ink',
                      )}
                      style={active ? { backgroundColor: car.color, color: '#090B10' } : undefined}
                    >
                      {car.code}
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="h-[264px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={lapData} margin={{ top: 8, right: 10, bottom: 0, left: 0 }}>
                  <CartesianGrid stroke="rgb(var(--c-line))" strokeDasharray="2 4" vertical={false} />
                  <XAxis
                    dataKey="lap"
                    tick={{ fill: 'rgb(var(--c-dim))', fontSize: 11, fontFamily: "'DM Sans Variable', sans-serif" }}
                    axisLine={{ stroke: 'rgb(var(--c-line))' }}
                    tickLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    domain={lapDomain}
                    tick={{ fill: 'rgb(var(--c-dim))', fontSize: 11, fontFamily: "'DM Sans Variable', sans-serif" }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                    tickFormatter={(v: number) => shortLap(v)}
                  />
                  <Tooltip
                    content={<ChartTip format={formatRaceTime} labelPrefix={`${tr('LAP', '圈')} `} />}
                    cursor={{ stroke: 'rgb(var(--c-edge))', strokeDasharray: '3 3' }}
                  />
                  {[...selected].reverse().map((driverId) => {
                    const car = driversById.get(driverId)
                    if (!car) return null
                    return (
                      <Line
                        key={driverId}
                        type="monotone"
                        dataKey={driverId}
                        name={car.name}
                        stroke={car.color}
                        strokeWidth={car.isPlayer ? 2.4 : 1.4}
                        strokeOpacity={car.isPlayer ? 1 : 0.8}
                        dot={false}
                        activeDot={{ r: 3, strokeWidth: 0 }}
                        connectNulls
                        isAnimationActive={false}
                      />
                    )
                  })}
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-1 flex items-center justify-between font-mono text-[12px] tracking-[0.12em] text-dim">
              <span>{tr('Toggle drivers to compare', '点击车手对比')}</span>
              <span>{tr('Pit stops show as spikes', '进站显示为尖峰')}</span>
            </div>
          </Panel>

          <PositionTrend result={result} />

          {/* Stint map */}
          <Panel className="p-5">
            <div className="mb-4 flex items-start justify-between">
              <div>
                <div className="tech-label">{tr('Tyre strategy', '轮胎策略')}</div>
                <h3 className="mt-1 font-display text-[20px] font-semibold tracking-[0.05em] text-ink">
                  {tr('Stint Map', '轮胎阶段图')}
                </h3>
              </div>
              <div className="flex items-center gap-3 font-mono text-[12px] tracking-[0.1em] text-dim">
                {(['soft', 'medium', 'hard', 'inter', 'wet'] as const).map((c) => (
                  <span key={c} className="flex items-center gap-1">
                    <span className="h-2 w-2" style={{ backgroundColor: TYRE_SPECS[c].color }} />
                    {TYRE_SPECS[c].short}
                  </span>
                ))}
              </div>
            </div>
            {stopNote && (
              <div className="-mt-1 mb-3 font-note text-[19px] leading-none text-mute">
                <span className="ink-underline">{stopNote}</span>
              </div>
            )}
            {showWeatherStrip && (
              <div className="mb-2 flex items-center gap-3" aria-hidden>
                <span className="w-10 shrink-0 font-mono text-[11px] tracking-[0.1em] text-dim">
                  {tr('WX', '天气')}
                </span>
                <div className="relative h-[10px] flex-1 overflow-hidden border-b border-line/60">
                  {weatherBands.map((band, i) => {
                    const laps = band.toLap - band.fromLap + 1
                    return (
                      <span
                        key={i}
                        className="absolute bottom-0"
                        style={{
                          left: `${((band.fromLap - 1) / result.totalLaps) * 100}%`,
                          width: `${(laps / result.totalLaps) * 100}%`,
                          height: `${Math.max(8, Math.min(1, band.wet) * 100)}%`,
                          backgroundColor: STATE_BAND_COLOR[band.state],
                          opacity: 0.9,
                        }}
                        title={`${weatherName(band.state, lang)} · L${band.fromLap}–${band.toLap} · ${Math.round(band.wet * 100)}%`}
                      />
                    )
                  })}
                </div>
                <span className="w-12 shrink-0" />
              </div>
            )}
            <div className="space-y-1.5">
              {result.classification.map((car) => (
                <div
                  key={car.driverId}
                  className={cx(
                    'flex items-center gap-3 border border-transparent px-1 py-0.5',
                    car.isPlayer && 'border-line bg-red/[0.05]',
                  )}
                >
                  <span
                    className={cx(
                      'w-10 shrink-0 font-mono text-[13px] font-bold',
                      car.isPlayer ? 'text-red' : 'text-mute',
                    )}
                  >
                    {car.code}
                  </span>
                  <div className="relative h-5 flex-1">
                    {car.stints.map((stint, i) => {
                      const laps = stint.toLap - stint.fromLap + 1
                      const wear = car.laps.find((l) => l.lap === stint.toLap)?.wearEnd
                      const alpha =
                        wear === undefined ? 0.2 : 0.16 + Math.min(1, Math.max(0, wear)) * 0.4
                      const alphaHex = Math.round(alpha * 255)
                        .toString(16)
                        .padStart(2, '0')
                      return (
                        <div
                          key={i}
                          className="absolute inset-y-0 flex items-center justify-center overflow-hidden"
                          style={{
                            left: `${((stint.fromLap - 1) / result.totalLaps) * 100}%`,
                            width: `${(laps / result.totalLaps) * 100}%`,
                            backgroundColor: `${TYRE_SPECS[stint.compound].color}${alphaHex}`,
                          }}
                          title={`${tyreName(stint.compound, lang)} · L${stint.fromLap}–${stint.toLap}${
                            wear !== undefined
                              ? ` · ${tr('end wear', '末段磨损')} ${Math.round(wear * 100)}%`
                              : ''
                          }`}
                        >
                          <span
                            className="absolute inset-y-0 left-0 w-[2px]"
                            style={{ backgroundColor: TYRE_SPECS[stint.compound].color }}
                          />
                          <span className="relative font-mono text-[11px] tracking-[0.04em] text-mute">
                            {laps >= 2 ? `${TYRE_SPECS[stint.compound].short} ${laps}L` : ''}
                          </span>
                        </div>
                      )
                    })}
                    {car.stints.slice(0, -1).map((stint, i) => (
                      <span
                        key={`pit-${i}`}
                        className="absolute inset-y-0 z-10 w-[3px] -translate-x-1/2 bg-cyan shadow-[0_0_6px_rgba(56,189,248,0.7)]"
                        style={{ left: `${(stint.toLap / result.totalLaps) * 100}%` }}
                        title={tr('Pit stop', '进站')}
                      />
                    ))}
                  </div>
                  <span className="w-12 shrink-0 text-right font-mono text-[12px] tabular-nums text-dim">
                    {car.pitStops} {tr('stops', '次进站')}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex justify-between border-t border-line/60 pt-2 font-mono text-[12px] tracking-[0.12em] text-dim">
              <span>{tr('LAP', '圈')} 1</span>
              <span>{tr('LAP', '圈')} {Math.floor(result.totalLaps / 2)}</span>
              <span>{tr('LAP', '圈')} {result.totalLaps}</span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] tracking-[0.08em] text-dim">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-[3px] bg-cyan" />
                {tr('Pit stop', '进站')}
              </span>
              <span>{tr('Tint deepens with wear', '颜色越深，轮胎磨损越多')}</span>
              {showWeatherStrip && (
                <span>{tr('Top strip = wetness by lap', '顶部柱高 = 每圈湿度')}</span>
              )}
            </div>
          </Panel>

          {/* Speed trace */}
          <Panel className="p-5">
            <div className="mb-3 flex items-start justify-between">
              <div>
                <div className="tech-label">{tr('Best lap · speed trace', '最佳圈 · 速度曲线')}</div>
                <h3 className="mt-1 font-display text-[20px] font-semibold tracking-[0.05em] text-ink">
                  {tr('Speed vs Distance', '速度 / 距离')}
                </h3>
              </div>
              <div className="flex items-center gap-4 font-mono text-[13px] text-mute">
                <span>
                  {tr('PEAK', '峰值')} <span className="text-cyan">{peakSpeed}</span> KM/H
                </span>
                <span>
                  {tr('AVG', '平均')} <span className="text-ink">{avgSpeed}</span> KM/H
                </span>
              </div>
            </div>
            {speedData.length > 0 ? (
              <div className="h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={speedData} margin={{ top: 6, right: 8, bottom: 0, left: 0 }}>
                    <defs>
                      <linearGradient id="speed-area" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor="rgb(var(--c-cyan))" stopOpacity={0.32} />
                        <stop offset="1" stopColor="rgb(var(--c-cyan))" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgb(var(--c-line))" strokeDasharray="2 4" vertical={false} />
                    <XAxis
                      dataKey="d"
                      type="number"
                      domain={[0, circuit.lapLength / 1000]}
                      tickFormatter={(v: number) => v.toFixed(1)}
                      tick={{ fill: 'rgb(var(--c-dim))', fontSize: 11, fontFamily: "'DM Sans Variable', sans-serif" }}
                      axisLine={{ stroke: 'rgb(var(--c-line))' }}
                      tickLine={false}
                      tickCount={7}
                    />
                    <YAxis
                      domain={[0, 340]}
                      tick={{ fill: 'rgb(var(--c-dim))', fontSize: 11, fontFamily: "'DM Sans Variable', sans-serif" }}
                      axisLine={false}
                      tickLine={false}
                      width={34}
                    />
                    <Tooltip
                      content={<ChartTip format={(v) => `${v} km/h`} labelPrefix={`${tr('DIST', '距离')} `} />}
                      cursor={{ stroke: 'rgb(var(--c-edge))', strokeDasharray: '3 3' }}
                    />
                    <ReferenceLine x={circuit.lapLength / 3000} stroke="rgb(var(--c-line))" strokeDasharray="4 4" />
                    <ReferenceLine x={(circuit.lapLength * 2) / 3000} stroke="rgb(var(--c-line))" strokeDasharray="4 4" />
                    <Area
                      type="monotone"
                      dataKey="speed"
                      name={tr('Speed', '速度')}
                      stroke="rgb(var(--c-cyan))"
                      strokeWidth={1.4}
                      fill="url(#speed-area)"
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex h-[120px] items-center justify-center border border-line/60 font-mono text-[13px] tracking-[0.14em] text-dim">
                {tr('No clean-lap speed trace', '无可用干净圈速度曲线')}
              </div>
            )}
            <div className="mt-1 flex items-center justify-between font-mono text-[12px] tracking-[0.12em] text-dim">
              <span>{tr('Distance km · dashed = sectors', '距离 km · 虚线 = 分段')}</span>
              <span>{result.speedMap ? `${tr('Lap', '圈')} ${result.speedMap.lap} · 10 m` : '—'}</span>
            </div>
          </Panel>
        </div>

        {/* Right column */}
        <div className="min-w-0 space-y-6">
          {/* Story */}
          <Panel className="p-5">
            <div className="flex items-center justify-between">
              <div className="tech-label">{tr('Race story', '比赛速览')}</div>
              <Tag tone="red">{tr('SIM OUTPUT', '模拟输出')}</Tag>
            </div>
            <p className="mt-3 text-[14px] leading-relaxed text-mute">{story}</p>
            <div className="mt-4 grid grid-cols-2 gap-px border border-line bg-line">
              <div className="bg-base/50 px-3 py-2">
                <div className="tech-label">{tr('Overtakes', '超车')}</div>
                <div className="mt-0.5 font-mono text-[14px] text-ink">
                  {result.events.filter((e) => e.type === 'overtake').length}
                </div>
              </div>
              <div className="bg-base/50 px-3 py-2">
                <div className="tech-label">{tr('Mistakes', '失误')}</div>
                <div className="mt-0.5 font-mono text-[14px] text-ink">
                  {result.classification.reduce((acc, c) => acc + c.mistakes, 0)}
                </div>
              </div>
              <div className="bg-base/50 px-3 py-2">
                <div className="tech-label">{tr('Pit stops', '进站')}</div>
                <div className="mt-0.5 font-mono text-[14px] text-ink">
                  {result.classification.reduce((acc, c) => acc + c.pitStops, 0)}
                </div>
              </div>
              <div className="bg-base/50 px-3 py-2">
                <div className="tech-label">{tr('Fastest lap', '最快圈')}</div>
                <div className="mt-0.5 font-mono text-[14px] text-violet">
                  {result.fastestLap ? formatRaceTime(result.fastestLap.time) : '—'}
                </div>
              </div>
            </div>
            <div className="mt-4 space-y-2">
              <KeyValue
                k={tr('Your tyres', '你的轮胎')}
                v={
                  compoundsUsed.length
                    ? compoundsUsed.map((c) => tyreName(c, lang)).join(' → ')
                    : '—'
                }
              />
            </div>
          </Panel>

          {/* Speed heatmap */}
          <Panel className="p-5">
            <div className="mb-2 flex items-center justify-between">
              <div>
                <div className="tech-label">{tr('Track performance map', '赛道性能图')}</div>
                <h3 className="mt-1 font-display text-[20px] font-semibold tracking-[0.05em] text-ink">
                  {tr('Heatmap', '热力图')}
                </h3>
              </div>
              <Gauge size={16} className="text-cyan" />
            </div>
            <SpeedHeatmap
              circuit={circuit}
              speeds={result.speedMap?.speeds ?? null}
              ds={result.speedMap?.ds ?? 10}
            />
            <div className="mt-3 border-t border-line/60 pt-2 font-mono text-[12px] tracking-[0.1em] text-dim">
              {player
                ? `${player.name} · ${tr('fastest lap', '最快圈')} ${formatRaceTime(player.bestLap)}`
                : '—'}
            </div>
          </Panel>

          {/* Tyre wear */}
          <Panel className="p-5">
            <div className="mb-2 flex items-center justify-between">
              <div>
                <div className="tech-label">{tr('Tyre degradation', '轮胎衰减')}</div>
                <h3 className="mt-1 font-display text-[20px] font-semibold tracking-[0.05em] text-ink">
                  {tr('Wear Curve', '磨损曲线')}
                </h3>
              </div>
              <Tag tone="amber">{tr('YOUR CAR', '你的赛车')}</Tag>
            </div>
            <div className="h-[190px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={wearData} margin={{ top: 6, right: 8, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="wear-area" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="rgb(var(--c-amber))" stopOpacity={0.3} />
                      <stop offset="1" stopColor="rgb(var(--c-amber))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgb(var(--c-line))" strokeDasharray="2 4" vertical={false} />
                  <XAxis
                    dataKey="lap"
                    tick={{ fill: 'rgb(var(--c-dim))', fontSize: 11, fontFamily: "'DM Sans Variable', sans-serif" }}
                    axisLine={{ stroke: 'rgb(var(--c-line))' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fill: 'rgb(var(--c-dim))', fontSize: 11, fontFamily: "'DM Sans Variable', sans-serif" }}
                    axisLine={false}
                    tickLine={false}
                    width={36}
                  />
                  <Tooltip
                    content={
                      <ChartTip
                        format={(v) => (lang === 'zh' ? `${v}% 磨损` : `${v}% worn`)}
                        labelPrefix={`${tr('LAP', '圈')} `}
                      />
                    }
                    cursor={{ stroke: 'rgb(var(--c-edge))', strokeDasharray: '3 3' }}
                  />
                  {pitLaps.map((lap) => (
                    <ReferenceLine
                      key={lap}
                      x={lap}
                      stroke="rgb(var(--c-cyan))"
                      strokeDasharray="3 3"
                      strokeOpacity={0.5}
                    />
                  ))}
                  <Area
                    type="monotone"
                    dataKey="wear"
                    name={tr('Wear', '磨损')}
                    stroke="rgb(var(--c-amber))"
                    strokeWidth={1.5}
                    fill="url(#wear-area)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-1 flex justify-between font-mono text-[12px] tracking-[0.12em] text-dim">
              <span>{tr('% of tyre life consumed', '轮胎寿命消耗 %')}</span>
              <span>{tr('Dashed lines = pit stops', '虚线 = 进站')}</span>
            </div>
          </Panel>

          {/* Weather */}
          <Panel className="p-5">
            <div className="mb-2 flex items-center justify-between">
              <div>
                <div className="tech-label">{tr('Conditions timeline', '天气时间线')}</div>
                <h3 className="mt-1 font-display text-[20px] font-semibold tracking-[0.05em] text-ink">
                  {tr('Track Wetness', '赛道湿度')}
                </h3>
              </div>
              <span className="flex items-center gap-1.5 font-mono text-[13px] tracking-[0.12em] text-mute">
                <CloudRain size={11} className="text-cyan" /> {tr('Peak', '峰值')} {Math.round(maxWet * 100)}%
              </span>
            </div>
            {weatherData.length > 1 ? (
              <div className="h-[158px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={weatherData} margin={{ top: 6, right: 8, bottom: 0, left: 0 }}>
                    <defs>
                      <linearGradient id="wet-area" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor="rgb(var(--c-cyan))" stopOpacity={0.35} />
                        <stop offset="1" stopColor="rgb(var(--c-cyan))" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgb(var(--c-line))" strokeDasharray="2 4" vertical={false} />
                    <XAxis
                      dataKey="t"
                      tickFormatter={(v: number) => formatClock(v)}
                      tick={{ fill: 'rgb(var(--c-dim))', fontSize: 11, fontFamily: "'DM Sans Variable', sans-serif" }}
                      axisLine={{ stroke: 'rgb(var(--c-line))' }}
                      tickLine={false}
                      interval="preserveStartEnd"
                      minTickGap={32}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fill: 'rgb(var(--c-dim))', fontSize: 10, fontFamily: "'DM Sans Variable', sans-serif" }}
                      axisLine={false}
                      tickLine={false}
                      width={32}
                    />
                    <Tooltip
                      content={
                        <ChartTip
                          format={(v) => (lang === 'zh' ? `${v}% 湿度` : `${v}% wet`)}
                          labelPrefix={`${tr('RACE', '比赛')} `}
                        />
                      }
                      cursor={{ stroke: 'rgb(var(--c-edge))', strokeDasharray: '3 3' }}
                    />
                    <Area
                      type="monotone"
                      dataKey="wet"
                      name={tr('Wetness', '湿度')}
                      stroke="rgb(var(--c-cyan))"
                      strokeWidth={1.4}
                      fill="url(#wet-area)"
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex h-[80px] items-center justify-center border border-line/60 font-mono text-[13px] tracking-[0.12em] text-dim">
                {tr(
                  `Wetness held at ${Math.round(maxWet * 100)}% all race`,
                  `湿度全程保持在 ${Math.round(maxWet * 100)}%`,
                )}
              </div>
            )}
            <div className="mt-2 flex gap-2">
              {(['dry', 'lightRain', 'heavyRain', 'drying'] as WeatherState[]).map((state) => (
                <span
                  key={state}
                  className="flex items-center gap-1 font-mono text-[11px] tracking-[0.06em] text-dim"
                >
                  <span className="h-1.5 w-1.5" style={{ backgroundColor: STATE_COLOR[state] }} />
                  {weatherName(state, lang)}
                </span>
              ))}
            </div>
          </Panel>

          {/* Events */}
          <Panel className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <span className="flex items-center gap-2 tech-label">
                <Radio size={12} className="text-red" /> {tr('Key moments', '关键时刻')}
              </span>
              <span className="font-mono text-[12px] tracking-[0.12em] text-dim">
                {keyEvents.length} {tr('EVENTS', '条')}
              </span>
            </div>
            <div className="max-h-[360px] overflow-y-auto">
              {keyEvents.length === 0 && (
                <div className="px-5 py-6 font-mono text-[13px] tracking-[0.12em] text-dim">
                  {tr('No major events — a clean race.', '无重大事件——一场干净的比赛。')}
                </div>
              )}
              {[...keyEvents].reverse().map((event, i) => (
                <div
                  key={`${event.t}-${i}`}
                  className="flex items-start gap-2.5 border-b border-line/40 px-4 py-2 last:border-b-0"
                >
                  <span
                    className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border"
                    style={{
                      color: event.color ?? 'rgb(var(--c-mute))',
                      borderColor: `${event.color ?? 'rgb(var(--c-mute))'}44`,
                      backgroundColor: `${event.color ?? 'rgb(var(--c-mute))'}10`,
                    }}
                  >
                    {eventGlyph(event.type)}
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
          </Panel>
        </div>
      </div>

      <div className="mt-8 flex flex-col items-stretch justify-between gap-4 border border-line bg-panel/60 px-5 py-4 md:flex-row md:items-center">
        <div className="flex items-center gap-2 font-mono text-[13px] tracking-[0.14em] text-mute">
          <FlaskConical size={12} className="text-red" />
          {tr('Next: change one variable, same seed', '下一组：改变一个变量，同一种子')}
        </div>
        <div className="flex gap-2">
          <Btn to="/what-if" variant="ghost" className="btn-sm">
            {tr('What If Lab', '假设实验室')}
          </Btn>
          <Btn to="/setup" className="btn-sm">
            {tr('Race again', '再赛一场')} <ArrowRight size={12} />
          </Btn>
        </div>
      </div>
    </div>
  )
}

function PodiumStrip({ result }: { result: RaceResult }) {
  const { lang, tr } = useI18n()
  const top = result.classification.slice(0, 3)
  const player = result.classification.find((c) => c.isPlayer)
  const playerOnPodium = top.some((c) => c.isPlayer)
  return (
    <Panel className="mb-4 overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-5 py-2.5">
        <span className="flex items-center gap-2 tech-label">
          <Trophy size={12} className="text-amber" /> {tr('Podium', '领奖台')}
        </span>
        <span className="font-mono text-[12px] tracking-[0.12em] text-dim">
          {result.totalLaps} {tr('LAPS', '圈')}
        </span>
      </div>
      <div className="grid gap-px bg-line sm:grid-cols-3">
        {top.map((car, i) => (
          <div
            key={car.driverId}
            className={cx('relative bg-panel px-4 py-3', car.isPlayer && 'bg-red/[0.07]')}
          >
            <span className="absolute inset-x-0 top-0 h-[2px]" style={{ backgroundColor: car.color }} />
            <div className="flex items-baseline justify-between gap-3">
              <span
                className={cx(
                  'font-display text-2xl font-semibold leading-none',
                  i === 0 ? 'text-amber' : 'text-mute',
                )}
              >
                P{car.position}
              </span>
              <span className="font-mono text-[12px] tabular-nums text-dim">
                {i === 0 ? tr('WINNER', '冠军') : translateGap(car.gap, lang)}
              </span>
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="truncate font-display text-[16px] font-semibold tracking-[0.02em] text-ink">
                {car.name}
              </span>
              {car.isPlayer && (
                <span className="shrink-0 font-mono text-[11px] tracking-[0.12em] text-red">
                  {tr('YOU', '你')}
                </span>
              )}
            </div>
            <div className="mt-0.5 flex items-center justify-between font-mono text-[12px] text-mute">
              <span className="truncate">{car.team}</span>
              <span className="shrink-0 tabular-nums">{formatRaceTime(car.bestLap)}</span>
            </div>
          </div>
        ))}
      </div>
      {player && !playerOnPodium && (
        <div className="flex items-center justify-between border-t border-line bg-red/[0.05] px-4 py-2 font-mono text-[13px]">
          <span className="text-mute">
            {tr('Your finish', '你的完赛')}{' '}
            <span className="text-red">P{player.position}</span>
          </span>
          <span className="tabular-nums text-mute">
            {player.gap ? translateGap(player.gap, lang) : formatRaceTime(player.bestLap)}
          </span>
        </div>
      )}
    </Panel>
  )
}

function PositionTrend({ result }: { result: RaceResult }) {
  const { tr } = useI18n()
  const cars = useMemo(() => {
    const picked = result.classification.slice(0, 5)
    const player = result.classification.find((c) => c.isPlayer)
    if (player && !picked.includes(player)) picked.push(player)
    return picked
  }, [result])

  const data = useMemo(() => {
    const map = new Map<number, Record<string, number>>()
    for (const car of cars) {
      for (const lap of car.laps) {
        const row = map.get(lap.lap) ?? { lap: lap.lap }
        row[car.driverId] = lap.position
        map.set(lap.lap, row)
      }
    }
    return [...map.values()].sort((a, b) => Number(a.lap) - Number(b.lap))
  }, [cars])

  const mover = useMemo(() => {
    let best: { code: string; gain: number } | null = null
    for (const car of result.classification) {
      const first = car.laps[0]?.position
      if (!first) continue
      const gain = first - car.position
      if (gain > 0 && (!best || gain > best.gain)) best = { code: car.code, gain }
    }
    return best
  }, [result])

  return (
    <Panel className="p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="tech-label">{tr('Track position', '赛道名次')}</div>
          <h3 className="mt-1 font-display text-[20px] font-semibold tracking-[0.05em] text-ink">
            {tr('Position Change', '名次曲线')}
          </h3>
        </div>
        <div className="flex items-center gap-4 font-mono text-[12px] tracking-[0.1em] text-mute">
          {mover && (
            <span>
              {tr('BIGGEST GAIN', '最大提升')}{' '}
              <span className="text-green">
                {mover.code} +{mover.gain}
              </span>
            </span>
          )}
          <span className="text-dim">{tr('TOP 5 + YOU', '前五 + 你')}</span>
        </div>
      </div>
      <div className="h-[200px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 10, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="rgb(var(--c-line))" strokeDasharray="2 4" vertical={false} />
            <XAxis
              dataKey="lap"
              tick={{ fill: 'rgb(var(--c-dim))', fontSize: 11, fontFamily: "'DM Sans Variable', sans-serif" }}
              axisLine={{ stroke: 'rgb(var(--c-line))' }}
              tickLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              reversed
              domain={[1, result.classification.length]}
              tick={{ fill: 'rgb(var(--c-dim))', fontSize: 11, fontFamily: "'DM Sans Variable', sans-serif" }}
              axisLine={false}
              tickLine={false}
              width={36}
              ticks={[1, 5, 10, 15, result.classification.length]}
              tickFormatter={(v: number) => `P${v}`}
            />
            <Tooltip
              content={<ChartTip format={(v) => `P${v}`} labelPrefix={`${tr('LAP', '圈')} `} />}
              cursor={{ stroke: 'rgb(var(--c-edge))', strokeDasharray: '3 3' }}
            />
            {cars.map((car) => (
              <Line
                key={car.driverId}
                type="monotone"
                dataKey={car.driverId}
                name={car.code}
                stroke={car.isPlayer ? 'rgb(var(--c-red))' : car.color}
                strokeWidth={car.isPlayer ? 2.4 : 1.1}
                strokeOpacity={car.isPlayer ? 1 : 0.55}
                dot={false}
                connectNulls
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  )
}
