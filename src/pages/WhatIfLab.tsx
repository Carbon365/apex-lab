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
  ArrowRight,
  Check,
  CircleDot,
  CloudRain,
  Dices,
  Flag,
  FlaskConical,
  Loader2,
  Play,
  SlidersHorizontal,
  Timer,
  UserRound,
  Wind,
  Zap,
} from 'lucide-react'
import { Btn, Disclosure, InfoTip, Panel, SectionHead, Segmented, Tag, cx } from '../components/ui'
import { SketchUnderline } from '../components/Sketch'
import { CIRCUITS, getCircuit } from '../data/circuits'
import { DRIVERS, getDriver } from '../data/drivers'
import { PRESETS } from '../data/presets'
import { useGameStore, resolveLaps, type LapsMode } from '../store/useGameStore'
import { simulateHeadless } from '../engine/headless'
import { predictQualifying } from '../engine/aiSetup'
import { TYRE_SPECS } from '../engine/constants'
import { getTrackGeometry } from '../engine/trackGeometry'
import { formatClock, formatRaceTime } from '../engine/raceEngine'
import { PRESET_ZH, circuitName, scenarioName, tyreName, useI18n } from '../i18n'
import type {
  CarSetup,
  Circuit,
  Compound,
  PresetId,
  RaceResult,
  WeatherScenarioId,
} from '../types'

type VariableId = 'preset' | 'rearWing' | 'powerUnit' | 'tyre' | 'driver' | 'weather'

type Bilingual = { en: string; zh: string }

const VARIABLES: Array<{ id: VariableId; icon: typeof Wind; label: Bilingual; desc: Bilingual }> = [
  {
    id: 'preset',
    icon: SlidersHorizontal,
    label: { en: 'Setup preset', zh: '调校预设' },
    desc: { en: 'High DF, Balanced or Low Drag.', zh: '高下压、均衡或低阻力' },
  },
  {
    id: 'rearWing',
    icon: Wind,
    label: { en: 'Rear wing', zh: '尾翼' },
    desc: { en: 'Downforce vs straight-line speed.', zh: '下压力 vs 极速' },
  },
  {
    id: 'powerUnit',
    icon: Zap,
    label: { en: 'Power unit', zh: '动力单元' },
    desc: { en: 'Peak power and deployment.', zh: '峰值功率与能量释放' },
  },
  {
    id: 'tyre',
    icon: CircleDot,
    label: { en: 'Start tyre', zh: '起步轮胎' },
    desc: { en: 'Five compounds, different grip.', zh: '五种配方，抓地各异' },
  },
  {
    id: 'driver',
    icon: UserRound,
    label: { en: 'Driver', zh: '车手' },
    desc: { en: 'Same car, different driver.', zh: '同样的车，不同的车手' },
  },
  {
    id: 'weather',
    icon: CloudRain,
    label: { en: 'Weather', zh: '天气' },
    desc: { en: 'Dry, rain, drying or mixed.', zh: '干地、降雨、变干或混合' },
  },
]

const COMPOUNDS: Compound[] = ['soft', 'medium', 'hard', 'inter', 'wet']

interface Compare {
  a: RaceResult
  b: RaceResult
  elapsed: number
}

const VARIABLE_HINTS: Record<VariableId, Bilingual> = {
  preset: {
    en: 'Changes wings, suspension and brakes together — test a philosophy, not a part.',
    zh: '同时改变翼片、悬挂与刹车——测试一种理念，而非单个部件。',
  },
  rearWing: {
    en: 'Less angle trims drag and lifts top speed, but cuts rear grip.',
    zh: '减小角度降低阻力、提升极速，但损失后部抓地。',
  },
  powerUnit: {
    en: 'Higher output adds acceleration and top speed everywhere.',
    zh: '更高输出在全程提升加速与极速。',
  },
  tyre: {
    en: 'Softer rubber grips early but wears faster and forces an earlier stop.',
    zh: '软胎抓地更早，但磨损更快、进站更早。',
  },
  driver: {
    en: 'Pace, consistency and wet skill change lap time and mistake risk. The car is unchanged.',
    zh: '速度、稳定性与雨战能力改变圈速与失误概率，赛车不变。',
  },
  weather: {
    en: 'Wetness resets grip for every car; AI drivers also re-pick their start tyre.',
    zh: '湿度改变全场抓地，AI 车手也会重选起步轮胎。',
  },
}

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
  format = (v) => v.toFixed(3),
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
          <span className="ml-auto pl-3 tabular-nums text-ink">{format(Number(entry.value))}</span>
        </div>
      ))}
    </div>
  )
}

function signed(v: number, digits = 3): string {
  return `${v > 0 ? '+' : ''}${v.toFixed(digits)}`
}

const DELTA_STOPS: Array<readonly [number, readonly [number, number, number]]> = [
  [0, [255, 52, 52]],
  [0.5, [71, 83, 103]],
  [1, [34, 197, 94]],
]

function deltaColor(t: number): string {
  const x = Math.max(0, Math.min(1, t))
  let i = 0
  while (i < DELTA_STOPS.length - 2 && x > DELTA_STOPS[i + 1][0]) i++
  const a = DELTA_STOPS[i]
  const b = DELTA_STOPS[i + 1]
  const f = (x - a[0]) / (b[0] - a[0] || 1)
  const c = a[1].map((v, k) => Math.round(v + (b[1][k] - v) * f))
  return `rgb(${c[0]},${c[1]},${c[2]})`
}

function TrackDeltaMap({
  circuit,
  deltas,
  ds,
  maxAbs,
}: {
  circuit: Circuit
  deltas: number[]
  ds: number
  maxAbs: number
}) {
  const { tr } = useI18n()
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

  const segments = useMemo(() => {
    if (deltas.length < 2) return []
    const samples = geometry.samples
    const step = Math.max(1, Math.floor(samples.length / 180))
    const bucket = Math.max(1, ds)
    const out: Array<{ x1: number; y1: number; x2: number; y2: number; color: string }> = []
    for (let i = 0; i + step < samples.length; i += step) {
      const a = samples[i]
      const b = samples[i + step]
      const midDist = (a.dist + b.dist) / 2
      const idx = Math.min(deltas.length - 1, Math.floor(midDist / bucket))
      const n = Math.max(-1, Math.min(1, deltas[idx] / maxAbs))
      const t = 0.5 + Math.sign(n) * Math.sqrt(Math.abs(n)) * 0.5
      out.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, color: deltaColor(t) })
    }
    return out
  }, [geometry, deltas, ds, maxAbs])

  return (
    <div>
      <svg
        viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
        className="h-[248px] w-full"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`${circuit.name} ${tr('speed delta map', '速度差地图')}`}
      >
        <path d={geometry.path} fill="none" stroke="var(--track-bed)" strokeWidth={14} strokeLinecap="round" />
        {segments.map((seg, i) => (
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
        ))}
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
        <span className="tabular-nums">−{maxAbs.toFixed(0)} km/h</span>
        <div
          className="mx-3 h-[3px] flex-1"
          style={{ background: 'linear-gradient(90deg, rgb(255,52,52), rgb(71,83,103), rgb(34,197,94))' }}
        />
        <span className="tabular-nums">+{maxAbs.toFixed(0)} km/h</span>
      </div>
    </div>
  )
}

export default function WhatIfLab() {
  const { lang, tr } = useI18n()
  const storeCircuitId = useGameStore((s) => s.circuitId)
  const storeLapsMode = useGameStore((s) => s.lapsMode)
  const storeSeed = useGameStore((s) => s.seed)
  const storeWeather = useGameStore((s) => s.weatherScenario)
  const storeDriverId = useGameStore((s) => s.driverId)
  const storeSetup = useGameStore((s) => s.setup)
  const storePresetId = useGameStore((s) => s.presetId)

  const [circuitId, setCircuitId] = useState(storeCircuitId)
  const [lapsMode, setLapsMode] = useState<LapsMode>(storeLapsMode === 'full' ? 'long' : storeLapsMode)
  const [seed, setSeed] = useState(storeSeed)

  const [variable, setVariable] = useState<VariableId>('rearWing')
  const [bPreset, setBPreset] = useState<Exclude<PresetId, 'custom'>>(
    storePresetId === 'lowDrag' ? 'highDf' : 'lowDrag',
  )
  const [bRearWing, setBRearWing] = useState(storeSetup.rearWing > 30 ? 20 : 92)
  const [bPower, setBPower] = useState(storeSetup.powerUnit < 80 ? 96 : 55)
  const [bTyre, setBTyre] = useState<Compound>(
    storeSetup.tyreCompound === 'soft' ? 'hard' : 'soft',
  )
  const [bDriver, setBDriver] = useState(
    storeDriverId === 'max_verstappen' ? 'norris' : 'max_verstappen',
  )
  const [bWeather, setBWeather] = useState<WeatherScenarioId>(
    storeWeather === 'lateRain' ? 'dry' : 'lateRain',
  )

  const [compare, setCompare] = useState<Compare | null>(null)
  const [running, setRunning] = useState(false)

  const circuit = getCircuit(circuitId)
  const laps = resolveLaps(circuitId, lapsMode)
  const baselineDriver = getDriver(storeDriverId)

  const scenarioA = useMemo(
    () => ({
      setup: { ...storeSetup } as CarSetup,
      driverId: storeDriverId,
      weather: storeWeather,
    }),
    [storeSetup, storeDriverId, storeWeather],
  )

  const bPresetObj = PRESETS.find((p) => p.id === bPreset) ?? PRESETS[0]

  const scenarioB = useMemo(
    () => ({
      setup:
        variable === 'preset'
          ? ({ ...bPresetObj.setup } as CarSetup)
          : variable === 'rearWing'
            ? ({ ...scenarioA.setup, rearWing: bRearWing } as CarSetup)
            : variable === 'powerUnit'
              ? ({ ...scenarioA.setup, powerUnit: bPower } as CarSetup)
              : variable === 'tyre'
                ? ({ ...scenarioA.setup, tyreCompound: bTyre } as CarSetup)
                : ({ ...scenarioA.setup } as CarSetup),
      driverId: variable === 'driver' ? bDriver : scenarioA.driverId,
      weather: variable === 'weather' ? bWeather : scenarioA.weather,
    }),
    [variable, bPresetObj, scenarioA, bRearWing, bPower, bTyre, bDriver, bWeather],
  )

  const variableSummary = useMemo(() => {
    switch (variable) {
      case 'preset': {
        const presetA = PRESETS.find((p) => p.id === storePresetId)
        return {
          a:
            storePresetId === 'custom' || !presetA
              ? tr('Custom setup', '自定调校')
              : lang === 'zh'
                ? PRESET_ZH[presetA.id].label
                : presetA.label,
          b: lang === 'zh' ? PRESET_ZH[bPresetObj.id].label : bPresetObj.label,
        }
      }
      case 'rearWing':
        return {
          a: `${tr('Wing', '尾翼')} ${scenarioA.setup.rearWing}`,
          b: `${tr('Wing', '尾翼')} ${scenarioB.setup.rearWing}`,
        }
      case 'powerUnit':
        return {
          a: `${tr('PU', '动力')} ${scenarioA.setup.powerUnit}`,
          b: `${tr('PU', '动力')} ${scenarioB.setup.powerUnit}`,
        }
      case 'tyre':
        return {
          a: tyreName(scenarioA.setup.tyreCompound, lang),
          b: tyreName(scenarioB.setup.tyreCompound, lang),
        }
      case 'driver':
        return { a: baselineDriver.name, b: getDriver(scenarioB.driverId).name }
      case 'weather':
        return {
          a: scenarioName(scenarioA.weather, lang),
          b: scenarioName(scenarioB.weather, lang),
        }
    }
  }, [variable, storePresetId, bPresetObj, scenarioA, scenarioB, baselineDriver, lang, tr])

  const signature = useMemo(
    () =>
      [
        circuitId,
        lapsMode,
        seed,
        variable,
        bPreset,
        bRearWing,
        bPower,
        bTyre,
        bDriver,
        bWeather,
        storeDriverId,
        storeWeather,
        JSON.stringify(storeSetup),
      ].join('|'),
    [
      circuitId,
      lapsMode,
      seed,
      variable,
      bPreset,
      bRearWing,
      bPower,
      bTyre,
      bDriver,
      bWeather,
      storeDriverId,
      storeWeather,
      storeSetup,
    ],
  )

  useEffect(() => {
    setCompare(null)
  }, [signature])

  const gridA = useMemo(
    () =>
      predictQualifying({
        circuit,
        seed,
        playerDriverId: scenarioA.driverId,
        playerSetup: scenarioA.setup,
        drivers: DRIVERS,
      }).find((e) => e.driverId === scenarioA.driverId)?.position ?? 8,
    [circuit, seed, scenarioA],
  )

  const gridB = useMemo(
    () =>
      predictQualifying({
        circuit,
        seed,
        playerDriverId: scenarioB.driverId,
        playerSetup: scenarioB.setup,
        drivers: DRIVERS,
      }).find((e) => e.driverId === scenarioB.driverId)?.position ?? 8,
    [circuit, seed, scenarioB],
  )

  const runExperiment = () => {
    if (running) return
    setRunning(true)
    setCompare(null)
    const started = performance.now()
    window.setTimeout(() => {
      try {
        const a = simulateHeadless({
          circuit,
          laps,
          seed,
          weatherScenario: scenarioA.weather,
          playerDriverId: scenarioA.driverId,
          playerSetup: scenarioA.setup,
        })
        const b = simulateHeadless({
          circuit,
          laps,
          seed,
          weatherScenario: scenarioB.weather,
          playerDriverId: scenarioB.driverId,
          playerSetup: scenarioB.setup,
        })
        setCompare({ a, b, elapsed: (performance.now() - started) / 1000 })
      } finally {
        setRunning(false)
      }
    }, 80)
  }

  const playerA = compare?.a.classification.find((c) => c.isPlayer) ?? null
  const playerB = compare?.b.classification.find((c) => c.isPlayer) ?? null

  const lapChart = useMemo(() => {
    if (!compare || !playerA || !playerB) return []
    const byLap = new Map<number, { lap: number; a?: number; b?: number }>()
    playerA.laps.forEach((l) => {
      const row = byLap.get(l.lap) ?? { lap: l.lap }
      row.a = l.lapTime
      byLap.set(l.lap, row)
    })
    playerB.laps.forEach((l) => {
      const row = byLap.get(l.lap) ?? { lap: l.lap }
      row.b = l.lapTime
      byLap.set(l.lap, row)
    })
    return [...byLap.values()].sort((x, y) => x.lap - y.lap)
  }, [compare, playerA, playerB])

  const deltaChart = useMemo(() => {
    if (!compare || !playerA || !playerB) return []
    const aMap = new Map(playerA.laps.map((l) => [l.lap, l.lapTime]))
    const bMap = new Map(playerB.laps.map((l) => [l.lap, l.lapTime]))
    const maxLap = Math.max(
      ...playerA.laps.map((l) => l.lap),
      ...playerB.laps.map((l) => l.lap),
      0,
    )
    let cumA = 0
    let cumB = 0
    const out: Array<{ lap: number; delta: number }> = []
    for (let lap = 1; lap <= maxLap; lap++) {
      cumA += aMap.get(lap) ?? 0
      cumB += bMap.get(lap) ?? 0
      out.push({ lap, delta: Math.round((cumB - cumA) * 1000) / 1000 })
    }
    return out
  }, [compare, playerA, playerB])

  const wearChart = useMemo(() => {
    if (!playerA || !playerB) return []
    const byLap = new Map<number, { lap: number; a?: number; b?: number }>()
    playerA.laps.forEach((l) => {
      const row = byLap.get(l.lap) ?? { lap: l.lap }
      row.a = Math.round(l.wearEnd * 100)
      byLap.set(l.lap, row)
    })
    playerB.laps.forEach((l) => {
      const row = byLap.get(l.lap) ?? { lap: l.lap }
      row.b = Math.round(l.wearEnd * 100)
      byLap.set(l.lap, row)
    })
    return [...byLap.values()].sort((x, y) => x.lap - y.lap)
  }, [playerA, playerB])

  const sectorDeltas = useMemo(() => {
    if (!playerA || !playerB) return []
    const maxAbs = Math.max(
      0.001,
      ...playerA.bestSectors.map((a, i) => {
        const b = playerB.bestSectors[i]
        return a !== null && b !== null ? Math.abs(b - a) : 0
      }),
    )
    return playerA.bestSectors.map((a, i) => {
      const b = playerB.bestSectors[i]
      return { sector: i + 1, a, b, delta: a !== null && b !== null ? b - a : null, maxAbs }
    })
  }, [playerA, playerB])

  const trackDelta = useMemo(() => {
    const sa = compare?.a.speedMap
    const sb = compare?.b.speedMap
    if (!sa || !sb) return null
    const n = Math.min(sa.speeds.length, sb.speeds.length)
    if (n < 2) return null
    const deltas: number[] = []
    let maxGain = 0
    let maxLoss = 0
    let faster = 0
    for (let i = 0; i < n; i++) {
      const d = sb.speeds[i] - sa.speeds[i]
      deltas.push(d)
      if (d > maxGain) maxGain = d
      if (d < maxLoss) maxLoss = d
      if (d > 0.5) faster++
    }
    return {
      deltas,
      ds: sb.ds,
      maxAbs: Math.max(1, maxGain, -maxLoss),
      maxGain,
      maxLoss,
      fasterPct: Math.round((faster / n) * 100),
    }
  }, [compare])

  const verdict = useMemo(() => {
    if (!compare || !playerA || !playerB) return null
    const zh = lang === 'zh'
    const posGain = playerA.position - playerB.position
    const bestDelta =
      playerA.bestLap !== null && playerB.bestLap !== null ? playerB.bestLap - playerA.bestLap : null
    const winnerA = compare.a.classification[0]
    const winnerB = compare.b.classification[0]
    const parts: string[] = []
    parts.push(
      posGain === 0
        ? zh
          ? `P${playerB.position} 不变`
          : `P${playerB.position} unchanged`
        : zh
          ? `P${playerA.position} → P${playerB.position}（${posGain > 0 ? '+' : '−'}${Math.abs(posGain)}）`
          : `P${playerA.position} → P${playerB.position} (${posGain > 0 ? '+' : '−'}${Math.abs(posGain)})`,
    )
    if (bestDelta !== null) {
      parts.push(
        zh
          ? `最佳圈 ${bestDelta <= 0 ? '−' : '+'}${Math.abs(bestDelta).toFixed(3)}s`
          : `best lap ${bestDelta <= 0 ? '−' : '+'}${Math.abs(bestDelta).toFixed(3)}s`,
      )
    }
    if (winnerA && winnerB) {
      parts.push(
        winnerA.driverId === winnerB.driverId
          ? zh
            ? `${winnerB.name} 两条时间线都赢`
            : `${winnerB.name} wins both`
          : zh
            ? `A 归 ${winnerA.name} · B 归 ${winnerB.name}`
            : `${winnerA.name} takes A · ${winnerB.name} takes B`,
      )
    }
    return parts.join(' · ')
  }, [compare, playerA, playerB, lang])

  const delta = (a: number | null, b: number | null): number | null =>
    a !== null && b !== null ? b - a : null

  const posDelta = compare && playerA && playerB ? playerB.position - playerA.position : null
  const bestDelta =
    playerA && playerB && playerA.bestLap !== null && playerB.bestLap !== null
      ? playerB.bestLap - playerA.bestLap
      : null
  const timeDelta =
    playerA && playerB && playerA.totalTime !== null && playerB.totalTime !== null
      ? playerB.totalTime - playerA.totalTime
      : null
  const pitDelta = compare && playerA && playerB ? delta(playerA.pitStops, playerB.pitStops) : null
  const mistakeDelta =
    compare && playerA && playerB ? delta(playerA.mistakes, playerB.mistakes) : null
  const gridDelta = gridB - gridA
  const maxSpeedDelta =
    playerA && playerB ? playerB.maxSpeed - playerA.maxSpeed : null

  const swingNote = useMemo(() => {
    if (!deltaChart.length) return null
    const zh = lang === 'zh'
    const brk = deltaChart.find((d) => Math.abs(d.delta) >= 1)
    if (brk) return zh ? `L${brk.lap} 首次破 1s` : `Gap first >1s at L${brk.lap}`
    const last = Math.abs(deltaChart[deltaChart.length - 1].delta)
    if (last < 0.3) return zh ? '全程胶着 · 差距 < 0.3s' : 'Nose to tail · gap < 0.3s'
    return zh ? '差距始终 < 1s' : 'Gap stays under 1s'
  }, [deltaChart, lang])

  const verdictNote = useMemo(() => {
    if (bestDelta === null || maxSpeedDelta === null) return null
    const zh = lang === 'zh'
    const lapFaster = bestDelta < -0.02
    const lapSlower = bestDelta > 0.02
    const topFaster = maxSpeedDelta > 1
    const topSlower = maxSpeedDelta < -1
    if (lapFaster && topSlower) return zh ? '圈速更快，尾速更低' : 'Faster lap, lower top speed'
    if (lapSlower && topFaster) return zh ? '尾速更高，圈速更慢' : 'Higher top speed, slower lap'
    if (lapFaster && topFaster) return zh ? '圈速与尾速双赢' : 'Faster lap and top speed'
    if (lapSlower && topSlower) return zh ? '圈速与尾速双降' : 'Slower lap and top speed'
    return null
  }, [bestDelta, maxSpeedDelta, lang])

  return (
    <div className="mx-auto w-full max-w-[1500px] px-5 pb-20 pt-10 lg:px-8">
      <SectionHead
        index="07"
        title={tr('What If Laboratory', '假设实验室')}
        right={
          <Tag tone="mute">
            <FlaskConical size={10} /> {tr('SAME SEED · SAME FIELD', '同种子 · 同阵容')}
          </Tag>
        }
      />

      {/* Session */}
      <Panel className="mb-6 p-5">
        <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr_1fr]">
          <div>
            <div className="mb-2 tech-label">{tr('Circuit', '赛道')}</div>
            <div className="grid gap-1.5 sm:grid-cols-3">
              {CIRCUITS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCircuitId(c.id)}
                  className={cx(
                    'border px-3 py-2 text-left transition-colors',
                    c.id === circuitId
                      ? 'border-red/70 bg-red/[0.06]'
                      : 'border-line bg-base/40 hover:border-edge hover:bg-raised/40',
                  )}
                >
                  <div
                    className={cx(
                      'font-display text-[14px] font-semibold tracking-[0.08em]',
                      c.id === circuitId ? 'text-ink' : 'text-mute',
                    )}
                  >
                    {circuitName(c, lang)}
                  </div>
                  <div className="mt-0.5 font-mono text-[12px] tracking-[0.1em] text-dim">
                    {c.lapLength.toLocaleString()} M
                  </div>
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="tech-label">{tr('Distance', '距离')}</span>
              <span className="font-mono text-[13px] text-mute">
                {laps} {tr('LAPS', '圈')}
              </span>
            </div>
            <Segmented<LapsMode>
              options={[
                { value: 'short', label: tr('Sprint', '冲刺'), hint: '10' },
                { value: 'long', label: tr('Long', '长距离'), hint: '20' },
              ]}
              value={lapsMode}
              onChange={setLapsMode}
            />
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="tech-label">{tr('Seed', '种子')}</span>
              <span className="font-mono text-[13px] text-mute">{tr('SHARED BY BOTH', 'A/B 共用')}</span>
            </div>
            <div className="flex border border-line bg-base/60">
              <input
                type="number"
                min={1}
                value={seed}
                onChange={(e) => setSeed(Math.abs(Math.round(Number(e.target.value))) || 1)}
                className="w-full bg-transparent px-3 py-2 font-mono text-[16px] tabular-nums text-ink outline-none"
                aria-label={tr('Experiment seed', '实验种子')}
              />
              <button
                type="button"
                onClick={() => setSeed(Math.floor(Math.random() * 9000) + 1000)}
                className="flex shrink-0 items-center gap-2 whitespace-nowrap border-l border-line px-3 font-mono text-[13px] tracking-[0.14em] text-mute transition-colors hover:bg-raised hover:text-ink"
              >
                <Dices size={13} /> {tr('New', '换一个')}
              </button>
            </div>
          </div>
        </div>
      </Panel>

      {/* Experiment */}
      <Panel className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <span className="flex items-center gap-2 tech-label">
            <FlaskConical size={12} className="text-red" /> {tr('Single-variable experiment', '单变量实验')}
            <InfoTip
              label={tr('Experiment baseline', '实验基线')}
              text={tr(
                'A = your current garage setup, driver and weather. Both timelines share one seed, field and fixed 1/30s solver step.',
                'A = 当前车库调校、车手与天气。两条时间线共用同一种子、同一阵容与固定 1/30 秒求解步长。',
              )}
            />
          </span>
          <Tag tone="red">A → B</Tag>
        </div>
        <div className="p-5">
          <div className="grid gap-1.5 sm:grid-cols-3 xl:grid-cols-6">
            {VARIABLES.map((v) => {
              const Icon = v.icon
              const active = variable === v.id
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setVariable(v.id)}
                  className={cx(
                    'border p-3 text-left transition-colors',
                    active
                      ? 'border-red/70 bg-red/[0.06]'
                      : 'border-line bg-base/40 hover:border-edge hover:bg-raised/40',
                  )}
                >
                  <div className="flex items-center justify-between">
                    <Icon size={14} className={active ? 'text-red' : 'text-mute'} />
                    {active && <span className="h-1.5 w-1.5 bg-red" />}
                  </div>
                  <div
                    className={cx(
                      'mt-2 font-display text-[14px] font-semibold tracking-[0.1em]',
                      active ? 'text-ink' : 'text-mute',
                    )}
                  >
                    {tr(v.label.en, v.label.zh)}
                  </div>
                  <p className="mt-1 text-[13px] leading-relaxed text-dim">{tr(v.desc.en, v.desc.zh)}</p>
                </button>
              )
            })}
          </div>

          <div className="mt-5 grid gap-5 border-t border-line pt-5 lg:grid-cols-[1.35fr_1fr]">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="tech-label">{tr('Variant B control', '方案 B 变量')}</span>
                <span className="font-mono text-[13px] tracking-[0.12em] text-dim">
                  {variableSummary.a} → {variableSummary.b}
                </span>
              </div>

              {variable === 'preset' && (
                <div className="grid gap-1.5 sm:grid-cols-3">
                  {PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setBPreset(p.id)}
                      className={cx(
                        'border p-3 text-left transition-colors',
                        bPreset === p.id
                          ? 'border-red/70 bg-red/[0.06]'
                          : 'border-line bg-base/40 hover:border-edge',
                      )}
                    >
                      <div
                        className={cx(
                          'font-display text-[14px] font-semibold tracking-[0.06em]',
                          bPreset === p.id ? 'text-ink' : 'text-mute',
                        )}
                      >
                        {lang === 'zh' ? PRESET_ZH[p.id].label : p.label}
                      </div>
                      <div className="mt-1 font-mono text-[13px] text-dim">
                        FW {p.setup.frontWing} · RW {p.setup.rearWing}
                      </div>
                      <div className="font-mono text-[13px] text-dim">
                        PU {p.setup.powerUnit} · {TYRE_SPECS[p.setup.tyreCompound].short}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {variable === 'rearWing' && (
                <div className="border border-line bg-base/40 p-4">
                  <div className="flex items-baseline justify-between">
                    <span className="tech-label">{tr('Rear wing angle', '尾翼角度')}</span>
                    <span className="font-display text-2xl font-semibold leading-none tabular-nums text-ink">
                      {bRearWing}
                      <span className="ml-2 font-mono text-[13px] font-normal text-dim">
                        Δ {signed(bRearWing - scenarioA.setup.rearWing, 0)}
                      </span>
                    </span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={98}
                    value={bRearWing}
                    onChange={(e) => setBRearWing(Number(e.target.value))}
                    className="mt-4 w-full"
                    style={{ ['--fill' as string]: `${((bRearWing - 12) / 86) * 100}%` }}
                    aria-label={tr('Variant rear wing angle', '方案 B 尾翼角度')}
                  />
                  <div className="mt-1 flex justify-between font-mono text-[12px] tracking-[0.12em] text-dim">
                    <span>{tr('Trim · low drag', '低阻修剪')}</span>
                    <span>{tr('Max downforce', '最大下压力')}</span>
                  </div>
                </div>
              )}

              {variable === 'powerUnit' && (
                <div className="border border-line bg-base/40 p-4">
                  <div className="flex items-baseline justify-between">
                    <span className="tech-label">{tr('Power unit output', '动力单元输出')}</span>
                    <span className="font-display text-2xl font-semibold leading-none tabular-nums text-ink">
                      {bPower}
                      <span className="ml-2 font-mono text-[13px] font-normal text-dim">
                        Δ {signed(bPower - scenarioA.setup.powerUnit, 0)}
                      </span>
                    </span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={100}
                    value={bPower}
                    onChange={(e) => setBPower(Number(e.target.value))}
                    className="mt-4 w-full"
                    style={{ ['--fill' as string]: `${((bPower - 40) / 60) * 100}%` }}
                    aria-label={tr('Variant power unit output', '方案 B 动力单元输出')}
                  />
                  <div className="mt-1 flex justify-between font-mono text-[12px] tracking-[0.12em] text-dim">
                    <span>{tr('Reliability trim', '可靠性保守')}</span>
                    <span>{tr('Full deployment', '全力释放')}</span>
                  </div>
                </div>
              )}

              {variable === 'tyre' && (
                <div className="grid grid-cols-5 gap-1.5">
                  {COMPOUNDS.map((compound) => {
                    const spec = TYRE_SPECS[compound]
                    const active = bTyre === compound
                    return (
                      <button
                        key={compound}
                        type="button"
                        onClick={() => setBTyre(compound)}
                        className={cx(
                          'flex flex-col items-center gap-2 border px-2 py-3 transition-colors',
                          active ? 'bg-raised' : 'border-line bg-base/40 hover:bg-raised/40',
                        )}
                        style={{
                          borderColor: active ? `${spec.color}88` : undefined,
                        }}
                      >
                        <span
                          className="flex h-8 w-8 items-center justify-center border font-mono text-[14px] font-bold"
                          style={{ color: spec.color, borderColor: `${spec.color}55` }}
                        >
                          {spec.short}
                        </span>
                        <span className="font-mono text-[12px] tracking-[0.06em] text-mute">
                          {tyreName(compound, lang)}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}

              {variable === 'driver' && (
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {DRIVERS.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setBDriver(d.id)}
                      disabled={d.id === storeDriverId}
                      className={cx(
                        'border px-2.5 py-2 text-left transition-colors',
                        bDriver === d.id
                          ? 'border-red/70 bg-red/[0.06]'
                          : 'border-line bg-base/40 hover:border-edge',
                        d.id === storeDriverId && 'opacity-35',
                      )}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="h-2.5 w-[2px]" style={{ backgroundColor: d.color }} />
                        <span className="font-mono text-[13px] font-bold text-ink">{d.code}</span>
                      </div>
                      <div className="mt-0.5 truncate text-[13px] text-mute">{d.name}</div>
                      <div className="font-mono text-[11px] tracking-[0.06em] text-dim">
                        RACE {d.attributes.racePace}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {variable === 'weather' && (
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {(['dry', 'lateRain', 'drying', 'mixed'] as WeatherScenarioId[]).map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setBWeather(w)}
                      className={cx(
                        'flex items-center justify-between border px-3 py-2.5 transition-colors',
                        bWeather === w
                          ? 'border-red/70 bg-red/[0.06]'
                          : 'border-line bg-base/40 hover:border-edge',
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <CloudRain
                          size={12}
                          className={w === 'dry' ? 'text-mute' : w === 'drying' ? 'text-green' : 'text-cyan'}
                        />
                        <span className="font-display text-[14px] font-semibold tracking-[0.08em] text-ink">
                          {scenarioName(w, lang)}
                        </span>
                      </span>
                      {bWeather === w && <Check size={12} className="text-red" />}
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-3 flex items-center gap-2 font-mono text-[13px] tracking-[0.1em] text-dim">
                <Flag size={10} /> A: {variableSummary.a}
                <ArrowRight size={10} />
                <span className="text-cyan">B: {variableSummary.b}</span>
              </div>
              <div className="mt-4 border border-line bg-base/30 p-3">
                <div className="tech-label">{tr('What this changes', '改变内容')}</div>
                <p className="mt-1.5 text-[14px] leading-relaxed text-mute">
                  {tr(VARIABLE_HINTS[variable].en, VARIABLE_HINTS[variable].zh)}
                </p>
              </div>
              {(variable === 'driver' || variable === 'weather') && (
                <Disclosure summary={tr('Model detail', '模型细节')} className="mt-2">
                  <p>
                    {variable === 'driver'
                      ? tr(
                          'Your car goes to the selected driver; the displaced driver takes an AI-prepared car. Grid is re-simulated from the same seed.',
                          '你的赛车交给所选车手，被替换的车手使用 AI 调校赛车，发车顺位同种子重算。',
                        )
                      : tr(
                          'Weather is a race condition, not a part: grip changes for everyone and AI cars switch starting tyres.',
                          '天气是比赛条件而非部件：全场抓地改变，AI 也会更换起步轮胎。',
                        )}
                  </p>
                </Disclosure>
              )}
            </div>

            <div className="flex flex-col border border-line bg-base/40 p-4">
              <div className="tech-label">{tr('Timeline comparison', '时间线对比')}</div>
              <div className="mt-3 space-y-2 font-mono text-[13px]">
                <div className="flex items-center justify-between border-b border-line/60 pb-1.5">
                  <span className="text-dim">{tr('A · Baseline', 'A · 基线')}</span>
                  <span className="text-ink">
                    {baselineDriver.code} · {TYRE_SPECS[scenarioA.setup.tyreCompound].short}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-line/60 pb-1.5">
                  <span className="text-dim">{tr('A · Grid', 'A · 发车')}</span>
                  <span className="text-ink">P{gridA}</span>
                </div>
                <div className="flex items-center justify-between border-b border-line/60 pb-1.5">
                  <span className="text-dim">{tr('B · Variant', 'B · 变体')}</span>
                  <span className="text-cyan">
                    {getDriver(scenarioB.driverId).code} ·{' '}
                    {TYRE_SPECS[scenarioB.setup.tyreCompound].short}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-dim">{tr('B · Grid', 'B · 发车')}</span>
                  <span className="text-ink">P{gridB}</span>
                </div>
              </div>

              <div className="mt-auto pt-4">
                <button
                  type="button"
                  onClick={runExperiment}
                  disabled={running}
                  className={cx(
                    'btn-primary w-full justify-between !px-4',
                    running && 'pointer-events-none opacity-60',
                  )}
                >
                  <span className="flex items-center gap-2">
                    {running ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
                    {running ? tr('Simulating…', '模拟中…') : tr('Run dual simulation', '运行双模拟')}
                  </span>
                  <span className="font-mono text-[12px] font-normal tracking-[0.16em] opacity-70">
                    2 × {laps} {tr('laps', '圈')}
                  </span>
                </button>
                <p className="mt-2 text-center font-mono text-[12px] leading-relaxed tracking-[0.1em] text-dim">
                  {tr('Fixed 1/30s solver · typically a few seconds', '固定 1/30 秒求解 · 通常数秒')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </Panel>

      {/* Results */}
      <div className="mt-6 space-y-6">
        {running && (
          <Panel className="flex flex-col items-center justify-center gap-4 px-6 py-16 text-center">
            <Loader2 size={26} className="animate-spin text-red" />
            <div>
              <div className="font-display text-[20px] font-semibold tracking-[0.08em] text-ink">
                {tr('Running two timelines', '正在运行两条时间线')}
              </div>
              <p className="mt-1 font-mono text-[13px] tracking-[0.14em] text-dim">
                {circuit.name} · {laps} {tr('laps', '圈')} · {tr('seed', '种子')} {seed} ·{' '}
                {tr('20 cars per timeline', '每线 20 辆车')}
              </p>
            </div>
            <div className="flex gap-2 font-mono text-[12px] tracking-[0.12em]">
              <span className="border border-line px-2 py-1 text-mute">{tr('A · baseline', 'A · 基线')}</span>
              <span className="border border-cyan/40 px-2 py-1 text-cyan">{tr('B · variant', 'B · 变体')}</span>
            </div>
          </Panel>
        )}

        {!running && !compare && (
          <Panel className="relative overflow-hidden">
            <div className="absolute inset-0 grid-bg opacity-30" />
            <div className="relative flex flex-col items-center gap-5 px-6 py-14 text-center">
              <div className="flex h-12 w-12 items-center justify-center border border-line bg-raised/50">
                <FlaskConical size={22} className="text-dim" />
              </div>
              <div className="font-display text-[20px] font-semibold tracking-[0.08em] text-ink">
                {tr('No experiment in the log yet', '尚无实验记录')}
              </div>
              <div className="grid w-full max-w-2xl gap-px border border-line bg-line sm:grid-cols-3">
                {[
                  { n: '01', t: tr('Change one thing', '改变一个变量'), d: tr('Wing, power, tyre, driver or weather.', '尾翼、动力、轮胎、车手或天气。') },
                  { n: '02', t: tr('Run both races', '跑两场比赛'), d: tr('Same seed, same field, two timelines.', '同种子、同阵容、两条时间线。') },
                  { n: '03', t: tr('Read the delta', '读取差异'), d: tr('Positions, pace and cumulative time.', '名次、配速与累计时间。') },
                ].map((s) => (
                  <div key={s.n} className="bg-panel/80 px-3 py-3 text-left">
                    <div className="font-mono text-[13px] text-red">{s.n}</div>
                    <div className="mt-1 font-display text-[14px] font-semibold tracking-[0.1em] text-ink">
                      {s.t}
                    </div>
                    <div className="mt-1 text-[13px] leading-relaxed text-dim">{s.d}</div>
                  </div>
                ))}
              </div>
            </div>
          </Panel>
        )}

        {compare && playerA && playerB && (
          <>
            <div className="grid gap-4 xl:grid-cols-[1fr_0.95fr_1fr]">
              {/* A card */}
              <Panel className="p-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[13px] tracking-[0.2em] text-mute">
                    {tr('Timeline A', '时间线 A')}
                  </span>
                  <Tag>{tr('BASELINE', '基线')}</Tag>
                </div>
                <div className="mt-3 flex items-end justify-between">
                  <div>
                    <div className="tech-label">{tr('Your finish', '你的名次')}</div>
                    <div className="mt-1 font-display text-4xl font-semibold leading-none text-ink">
                      P{playerA.position}
                    </div>
                  </div>
                  <div className="text-right font-mono text-[13px] text-mute">
                    <div>{getDriver(compare.a.config.playerDriverId).name}</div>
                    <div className="mt-0.5 text-dim">{tr('GRID', '发车')} P{gridA}</div>
                  </div>
                </div>
                <div className="mt-4 space-y-1.5 border-t border-line pt-3 font-mono text-[13px]">
                  <div className="flex justify-between">
                    <span className="text-dim">{tr('Winner', '冠军')}</span>
                    <span className="text-ink">{compare.a.classification[0]?.code}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-dim">{tr('Best lap', '最佳圈')}</span>
                    <span className="text-ink">{formatRaceTime(playerA.bestLap)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-dim">{tr('Race time', '比赛时间')}</span>
                    <span className="text-ink">
                      {playerA.totalTime ? formatClock(playerA.totalTime) : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-dim">{tr('Tyres', '轮胎')}</span>
                    <span className="text-mute">
                      {[...new Set(playerA.stints.map((s) => s.compound))]
                        .map((c) => TYRE_SPECS[c].short)
                        .join(' → ')}
                    </span>
                  </div>
                </div>
              </Panel>

              {/* Delta table */}
              <Panel className="p-5">
                <div className="flex items-center justify-between">
                  <span className="tech-label">{tr('Measured delta', '实测差异')}</span>
                  <span className="font-mono text-[12px] tracking-[0.12em] text-dim">
                    B − A · {tr('computed in', '耗时')} {compare.elapsed.toFixed(1)}s
                  </span>
                </div>
                <div className="mt-3 space-y-1.5">
                  {[
                    {
                      label: tr('Finish position', '完赛名次'),
                      a: `P${playerA.position}`,
                      b: `P${playerB.position}`,
                      d: posDelta,
                      dText: posDelta === null ? '—' : signed(posDelta, 0),
                      lowerBetter: true,
                    },
                    {
                      label: tr('Race time', '比赛时间'),
                      a: playerA.totalTime ? formatClock(playerA.totalTime) : '—',
                      b: playerB.totalTime ? formatClock(playerB.totalTime) : '—',
                      d: timeDelta,
                      dText: timeDelta === null ? '—' : `${signed(timeDelta, 1)}s`,
                      lowerBetter: true,
                    },
                    {
                      label: tr('Best lap', '最佳圈速'),
                      a: formatRaceTime(playerA.bestLap),
                      b: formatRaceTime(playerB.bestLap),
                      d: bestDelta,
                      dText: bestDelta === null ? '—' : `${signed(bestDelta, 3)}s`,
                      lowerBetter: true,
                    },
                    {
                      label: tr('Grid slot', '发车顺位'),
                      a: `P${gridA}`,
                      b: `P${gridB}`,
                      d: gridDelta,
                      dText: signed(gridDelta, 0),
                      lowerBetter: true,
                    },
                    {
                      label: tr('Pit stops', '进站次数'),
                      a: String(playerA.pitStops),
                      b: String(playerB.pitStops),
                      d: pitDelta,
                      dText: pitDelta === null ? '—' : signed(pitDelta, 0),
                      lowerBetter: true,
                    },
                    {
                      label: tr('Mistakes', '失误'),
                      a: String(playerA.mistakes),
                      b: String(playerB.mistakes),
                      d: mistakeDelta,
                      dText: mistakeDelta === null ? '—' : signed(mistakeDelta, 0),
                      lowerBetter: true,
                    },
                    {
                      label: tr('Max speed', '最高速度'),
                      a: `${playerA.maxSpeed}`,
                      b: `${playerB.maxSpeed}`,
                      d: maxSpeedDelta,
                      dText: maxSpeedDelta === null ? '—' : signed(maxSpeedDelta, 0),
                      lowerBetter: false,
                    },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="grid grid-cols-[1fr_42px_42px_52px] items-center gap-1.5 border-b border-line/50 py-1 last:border-b-0"
                    >
                      <span className="font-mono text-[12px] tracking-[0.08em] text-dim">
                        {row.label}
                      </span>
                      <span className="text-right font-mono text-[13px] tabular-nums text-mute">
                        {row.a}
                      </span>
                      <span className="text-right font-mono text-[13px] tabular-nums text-ink">
                        {row.b}
                      </span>
                      <span
                        className={cx(
                          'text-right font-mono text-[13px] tabular-nums',
                          row.d === null || row.d === 0
                            ? 'text-dim'
                            : (row.d < 0) === row.lowerBetter
                              ? 'text-green'
                              : 'text-red',
                        )}
                      >
                        {row.dText}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex justify-between font-mono text-[11px] tracking-[0.1em] text-dim">
                  <span>{tr('Metric', '指标')}</span>
                  <span className="w-[104px] text-right">A · B · Δ</span>
                </div>
              </Panel>

              {/* B card */}
              <Panel className="border-cyan/30 p-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[13px] tracking-[0.2em] text-cyan">
                    {tr('Timeline B', '时间线 B')}
                  </span>
                  <Tag tone="cyan">{tr('VARIANT', '变体')}</Tag>
                </div>
                <div className="mt-3 flex items-end justify-between">
                  <div>
                    <div className="tech-label">{tr('Your finish', '你的名次')}</div>
                    <div
                      className={cx(
                        'mt-1 font-display text-4xl font-semibold leading-none',
                        playerB.position < playerA.position
                          ? 'text-green'
                          : playerB.position > playerA.position
                            ? 'text-red'
                            : 'text-ink',
                      )}
                    >
                      P{playerB.position}
                    </div>
                  </div>
                  <div className="text-right font-mono text-[13px] text-mute">
                    <div>{getDriver(compare.b.config.playerDriverId).name}</div>
                    <div className="mt-0.5 text-dim">{tr('GRID', '发车')} P{gridB}</div>
                  </div>
                </div>
                <div className="mt-4 space-y-1.5 border-t border-line pt-3 font-mono text-[13px]">
                  <div className="flex justify-between">
                    <span className="text-dim">{tr('Winner', '冠军')}</span>
                    <span className="text-ink">{compare.b.classification[0]?.code}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-dim">{tr('Best lap', '最佳圈')}</span>
                    <span className="text-ink">{formatRaceTime(playerB.bestLap)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-dim">{tr('Race time', '比赛时间')}</span>
                    <span className="text-ink">
                      {playerB.totalTime ? formatClock(playerB.totalTime) : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-dim">{tr('Tyres', '轮胎')}</span>
                    <span className="text-mute">
                      {[...new Set(playerB.stints.map((s) => s.compound))]
                        .map((c) => TYRE_SPECS[c].short)
                        .join(' → ')}
                    </span>
                  </div>
                </div>
              </Panel>
            </div>

            <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
              <Panel className="p-5">
                <div className="mb-3 flex items-start justify-between">
                  <div>
                    <div className="tech-label">{tr('Lap-by-lap comparison', '逐圈对比')}</div>
                    <h3 className="mt-1 font-display text-[20px] font-semibold tracking-[0.05em] text-ink">
                      {tr('Pace Trace', '配速曲线')}
                    </h3>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[12px] tracking-[0.1em]">
                    <span className="flex items-center gap-1.5 text-mute">
                      <span className="h-2 w-2 bg-[rgb(var(--c-mute))]" /> {tr('A · baseline', 'A · 基线')}
                    </span>
                    <span className="flex items-center gap-1.5 text-cyan">
                      <span className="h-2 w-2 bg-cyan" /> {tr('B · variant', 'B · 变体')}
                    </span>
                  </div>
                </div>
                <div className="h-[240px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={lapChart} margin={{ top: 8, right: 10, bottom: 0, left: -14 }}>
                      <CartesianGrid stroke="rgb(var(--c-line))" strokeDasharray="2 4" vertical={false} />
                      <XAxis
                        dataKey="lap"
                        tick={{ fill: 'rgb(var(--c-dim))', fontSize: 11, fontFamily: "'DM Sans Variable', sans-serif" }}
                        axisLine={{ stroke: 'rgb(var(--c-line))' }}
                        tickLine={false}
                        allowDecimals={false}
                      />
                      <YAxis
                        domain={['auto', 'auto']}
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
                      <Line
                        type="monotone"
                        dataKey="a"
                        name={tr('Timeline A', '时间线 A')}
                        stroke="rgb(var(--c-mute))"
                        strokeWidth={1.6}
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="b"
                        name={tr('Timeline B', '时间线 B')}
                        stroke="rgb(var(--c-cyan))"
                        strokeWidth={2}
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Panel>

              <Panel className="p-5">
                <div className="mb-3 flex items-start justify-between">
                  <div>
                    <div className="tech-label">{tr('Cumulative delta · B vs A', '累计差异 · B 对 A')}</div>
                    <h3 className="mt-1 font-display text-[20px] font-semibold tracking-[0.05em] text-ink">
                      {tr('Time Swing', '时间差曲线')}
                    </h3>
                    {swingNote && (
                      <p className="mt-1.5 font-note text-[19px] leading-none text-cyan/90">{swingNote}</p>
                    )}
                  </div>
                  <span className="flex items-center gap-1.5 font-mono text-[13px] text-mute">
                    <Timer size={11} /> {tr('seconds', '秒')}
                  </span>
                </div>
                <div className="h-[190px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={deltaChart} margin={{ top: 6, right: 8, bottom: 0, left: 0 }}>
                      <defs>
                        <linearGradient id="delta-area" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0" stopColor="rgb(var(--c-cyan))" stopOpacity={0.28} />
                          <stop offset="1" stopColor="rgb(var(--c-cyan))" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="rgb(var(--c-line))" strokeDasharray="2 4" vertical={false} />
                      <XAxis
                        dataKey="lap"
                        tick={{ fill: 'rgb(var(--c-dim))', fontSize: 11, fontFamily: "'DM Sans Variable', sans-serif" }}
                        axisLine={{ stroke: 'rgb(var(--c-line))' }}
                        tickLine={false}
                        allowDecimals={false}
                      />
                      <YAxis
                        tick={{ fill: 'rgb(var(--c-dim))', fontSize: 11, fontFamily: "'DM Sans Variable', sans-serif" }}
                        axisLine={false}
                        tickLine={false}
                        width={40}
                        tickFormatter={(v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}`}
                      />
                      <Tooltip
                        content={<ChartTip format={(v) => `${signed(v, 3)}s`} labelPrefix={`${tr('LAP', '圈')} `} />}
                        cursor={{ stroke: 'rgb(var(--c-edge))', strokeDasharray: '3 3' }}
                      />
                      <ReferenceLine y={0} stroke="rgb(var(--c-edge))" strokeDasharray="4 4" />
                      <Area
                        type="monotone"
                        dataKey="delta"
                        name="B − A"
                        stroke="rgb(var(--c-cyan))"
                        strokeWidth={1.6}
                        fill="url(#delta-area)"
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-1 flex justify-between font-mono text-[12px] tracking-[0.1em] text-dim">
                  <span>{tr('Below zero = B ahead', '低于零 = B 领先')}</span>
                  <span>{tr('Above zero = A ahead', '高于零 = A 领先')}</span>
                </div>
              </Panel>
            </div>

            <div className="grid gap-6 xl:grid-cols-[1fr_1.4fr]">
              <Panel className="p-5">
                <div className="mb-3 flex items-start justify-between">
                  <div>
                    <div className="tech-label">{tr('Best-lap sectors · B vs A', '最快圈分段 · B 对 A')}</div>
                    <h3 className="mt-1 font-display text-[20px] font-semibold tracking-[0.05em] text-ink">
                      {tr('Sector Deltas', '分段差')}
                    </h3>
                  </div>
                  <span className="font-mono text-[12px] tracking-[0.1em] text-dim">S1 · S2 · S3</span>
                </div>
                <div className="space-y-3">
                  {sectorDeltas.map((s) => (
                    <div key={s.sector}>
                      <div className="flex items-baseline justify-between font-mono text-[13px]">
                        <span className="tracking-[0.14em] text-mute">S{s.sector}</span>
                        <span className="tabular-nums text-mute">
                          {s.a !== null ? s.a.toFixed(3) : '—'}
                          <span className="mx-1.5 text-dim">/</span>
                          <span className="text-cyan">{s.b !== null ? s.b.toFixed(3) : '—'}</span>
                        </span>
                        <span
                          className={cx(
                            'w-16 text-right tabular-nums',
                            s.delta === null || Math.abs(s.delta) < 0.002
                              ? 'text-dim'
                              : s.delta < 0
                                ? 'text-green'
                                : 'text-red',
                          )}
                        >
                          {s.delta === null ? '—' : `${signed(s.delta, 3)}s`}
                        </span>
                      </div>
                      <div className="relative mt-1.5 h-1.5 bg-line">
                        <span className="absolute left-1/2 top-[-2px] h-2.5 w-px bg-edge" />
                        {s.delta !== null && (
                          <span
                            className="absolute top-0 h-1.5"
                            style={{
                              backgroundColor:
                                s.delta < 0 ? 'rgb(var(--c-green))' : 'rgb(var(--c-red))',
                              left: s.delta < 0 ? `${50 - (Math.abs(s.delta) / s.maxAbs) * 50}%` : '50%',
                              width: `${(Math.abs(s.delta) / s.maxAbs) * 50}%`,
                              minWidth: 2,
                            }}
                          />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex justify-between border-t border-line/60 pt-2 font-mono text-[12px] tracking-[0.1em] text-dim">
                  <span className="text-green">{tr('Left = B faster', '左 = B 更快')}</span>
                  <span className="text-red">{tr('Right = B slower', '右 = B 更慢')}</span>
                </div>
              </Panel>

              <Panel className="p-5">
                <div className="mb-3 flex items-start justify-between">
                  <div>
                    <div className="tech-label">{tr('Tyre wear · end of lap', '轮胎磨损 · 每圈末')}</div>
                    <h3 className="mt-1 font-display text-[20px] font-semibold tracking-[0.05em] text-ink">
                      {tr('Wear Delta', '磨损差')}
                    </h3>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[12px] tracking-[0.1em]">
                    <span className="flex items-center gap-1.5 text-mute">
                      <span className="h-2 w-2 bg-[rgb(var(--c-mute))]" /> A
                    </span>
                    <span className="flex items-center gap-1.5 text-cyan">
                      <span className="h-2 w-2 bg-cyan" /> B
                    </span>
                  </div>
                </div>
                <div className="h-[176px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={wearChart} margin={{ top: 6, right: 8, bottom: 0, left: 0 }}>
                      <CartesianGrid stroke="rgb(var(--c-line))" strokeDasharray="2 4" vertical={false} />
                      <XAxis
                        dataKey="lap"
                        tick={{ fill: 'rgb(var(--c-dim))', fontSize: 11, fontFamily: "'DM Sans Variable', sans-serif" }}
                        axisLine={{ stroke: 'rgb(var(--c-line))' }}
                        tickLine={false}
                        allowDecimals={false}
                      />
                      <YAxis
                        domain={[0, 100]}
                        tick={{ fill: 'rgb(var(--c-dim))', fontSize: 11, fontFamily: "'DM Sans Variable', sans-serif" }}
                        axisLine={false}
                        tickLine={false}
                        width={40}
                        tickFormatter={(v: number) => `${v}%`}
                      />
                      <Tooltip
                        content={<ChartTip format={(v) => `${v}% ${tr('worn', '磨损')}`} labelPrefix={`${tr('LAP', '圈')} `} />}
                        cursor={{ stroke: 'rgb(var(--c-edge))', strokeDasharray: '3 3' }}
                      />
                      <Line
                        type="monotone"
                        dataKey="a"
                        name={tr('Timeline A', '时间线 A')}
                        stroke="rgb(var(--c-mute))"
                        strokeWidth={1.6}
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="b"
                        name={tr('Timeline B', '时间线 B')}
                        stroke="rgb(var(--c-cyan))"
                        strokeWidth={2}
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-1 font-mono text-[12px] tracking-[0.1em] text-dim">
                  {tr('Same driving model; wear differs only by the changed variable.', '同一驾驶模型，磨损差异仅来自所改变量。')}
                </div>
              </Panel>
            </div>

            {trackDelta && (
              <Panel className="p-5">
                <div className="mb-2 flex items-start justify-between">
                  <div>
                    <div className="tech-label">
                      {tr('Same track · best-lap speed delta', '同赛道 · 最快圈速度差')}
                    </div>
                    <h3 className="mt-1 font-display text-[20px] font-semibold tracking-[0.05em] text-ink">
                      {tr('Corner-by-corner Delta', '逐点速度差')}
                    </h3>
                  </div>
                  <span className="flex items-center gap-1.5 font-mono text-[13px] text-mute">
                    <Timer size={11} /> {tr('B − A', 'B − A')} · KM/H
                  </span>
                </div>
                <TrackDeltaMap
                  circuit={circuit}
                  deltas={trackDelta.deltas}
                  ds={trackDelta.ds}
                  maxAbs={trackDelta.maxAbs}
                />
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="border border-line px-3 py-2">
                    <div className="tech-label">{tr('MAX GAIN FOR B', 'B 最大增益')}</div>
                    <div
                      className="mt-1 font-mono text-[20px] font-semibold tabular-nums"
                      style={{ color: 'rgb(var(--c-green))' }}
                    >
                      +{trackDelta.maxGain.toFixed(1)}
                      <span className="ml-1 text-[12px] font-normal text-dim">km/h</span>
                    </div>
                  </div>
                  <div className="border border-line px-3 py-2">
                    <div className="tech-label">{tr('MAX LOSS FOR B', 'B 最大损失')}</div>
                    <div className="mt-1 font-mono text-[20px] font-semibold tabular-nums text-red">
                      {trackDelta.maxLoss.toFixed(1)}
                      <span className="ml-1 text-[12px] font-normal text-dim">km/h</span>
                    </div>
                  </div>
                  <div className="border border-line px-3 py-2">
                    <div className="tech-label">{tr('LAP WHERE B FASTER', 'B 更快的路段占比')}</div>
                    <div className="mt-1 font-mono text-[20px] font-semibold tabular-nums text-ink">
                      {trackDelta.fasterPct}
                      <span className="ml-1 text-[12px] font-normal text-dim">%</span>
                    </div>
                  </div>
                </div>
                <p className="mt-2 font-mono text-[12px] tracking-[0.06em] text-dim">
                  {tr('Green = B faster at that point, red = B slower.', '绿色 = B 更快，红色 = B 更慢。')}
                </p>
              </Panel>
            )}

            <Panel className="p-5">
              <div className="tech-label">{tr('Verdict', '结论')}</div>
              {verdictNote && (
                <div className="mt-3 font-note text-[22px] leading-none text-ink/75">
                  <span className="relative inline-block">
                    {verdictNote}
                    <SketchUnderline className="absolute -bottom-1 left-0 text-red/70" />
                  </span>
                </div>
              )}
              <p className="mt-3 max-w-4xl text-[15px] leading-relaxed text-ink">{verdict}</p>
              <Disclosure summary={tr('Method & limits', '方法与边界')} className="mt-3 border-t border-line pt-3">
                {tr(
                  'Same seed, same field, same distance; only the selected variable differs. Chaos can still cost positions in traffic. Illustrative physics, not prediction.',
                  '同种子、同阵容、同赛程，仅所选变量不同。结果具混沌性，配速优势可能因车流丢失位置。示意物理，非现实预测。',
                )}
              </Disclosure>
              <div className="mt-4 flex flex-wrap gap-2">
                <Btn to="/results" variant="ghost" className="btn-sm">
                  <Flag size={12} /> {tr('Latest race analysis', '最近比赛分析')}
                </Btn>
                <Btn to="/setup?step=4" className="btn-sm">
                  {tr('Race this setup', '用此设置比赛')} <ArrowRight size={12} />
                </Btn>
              </div>
            </Panel>
          </>
        )}
      </div>
    </div>
  )
}
