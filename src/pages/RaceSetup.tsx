import { useMemo, useState, type CSSProperties } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Dices,
  Gauge,
  Play,
  SlidersHorizontal,
  Sparkles,
  Timer,
} from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { Bar, Meter, Panel, Segmented, Tag, cx } from '../components/ui'
import { DriverImage } from '../components/DriverImage'
import { TrackMap } from '../components/TrackMap'
import { CarSideView } from '../components/CarViews'
import {
  AeroIcon,
  BalancedIcon,
  CircuitIcon,
  F1CarIcon,
  FrontWingIcon,
  HelmetIcon,
  PART_ICONS,
  SCENARIO_ICONS,
  StartLightsIcon,
  TyreCompoundIcon,
  type IconProps,
} from '../components/icons'
import { DRIVERS, getDriver } from '../data/drivers'
import { CIRCUITS, getCircuit } from '../data/circuits'
import { COMPOUND_ORDER, PART_INFO, PRESETS, type PartKey } from '../data/presets'
import { resolveLaps, useGameStore, type LapsMode } from '../store/useGameStore'
import { balanceModifier, deriveCar } from '../engine/carModel'
import { estimateLapTime, topSpeed } from '../engine/physics'
import { PHYSICS, TYRE_SPECS } from '../engine/constants'
import {
  ARCHETYPE_ZH,
  PART_ZH,
  PRESET_ZH,
  circuitCountry,
  circuitName,
  scenarioName,
  tyreName,
  useI18n,
} from '../i18n'
import type { WeatherScenarioId } from '../types'

const WEATHER_OPTIONS: Array<{ id: WeatherScenarioId; en: string; zh: string; color: string }> = [
  { id: 'dry', color: 'rgb(var(--c-ink))', en: 'No rain', zh: '全程干地' },
  { id: 'lateRain', color: 'rgb(var(--c-cyan))', en: 'Rain mid-race', zh: '中段降雨' },
  { id: 'drying', color: 'rgb(var(--c-green))', en: 'Wet → dry', zh: '湿转干' },
  { id: 'mixed', color: 'rgb(var(--c-amber))', en: 'Showers', zh: '阵雨反复' },
]

const SETUP_ROWS: Array<{ key: PartKey; en: string; zh: string; icon: (p: IconProps) => JSX.Element }> = [
  { key: 'frontWing', en: PART_INFO.frontWing.label, zh: PART_ZH.frontWing.label, icon: PART_ICONS.frontWing },
  { key: 'rearWing', en: PART_INFO.rearWing.label, zh: PART_ZH.rearWing.label, icon: PART_ICONS.rearWing },
  { key: 'powerUnit', en: PART_INFO.powerUnit.label, zh: PART_ZH.powerUnit.label, icon: PART_ICONS.powerUnit },
  { key: 'suspension', en: PART_INFO.suspension.label, zh: PART_ZH.suspension.label, icon: PART_ICONS.suspension },
  { key: 'brakes', en: PART_INFO.brakes.label, zh: PART_ZH.brakes.label, icon: PART_ICONS.brakes },
]

const STEP_META = [
  { en: 'Driver', zh: '车手', icon: HelmetIcon },
  { en: 'Car', zh: '赛车', icon: F1CarIcon },
  { en: 'Circuit', zh: '赛道', icon: CircuitIcon },
  { en: 'Grid', zh: '发车', icon: StartLightsIcon },
]

const PRESET_ICONS: Record<string, (p: IconProps) => JSX.Element> = {
  highDf: FrontWingIcon,
  balanced: BalancedIcon,
  lowDrag: AeroIcon,
}

export default function RaceSetup() {
  const navigate = useNavigate()
  const { lang, tr } = useI18n()
  const [params] = useSearchParams()

  const driverId = useGameStore((s) => s.driverId)
  const setDriver = useGameStore((s) => s.setDriver)
  const setup = useGameStore((s) => s.setup)
  const presetId = useGameStore((s) => s.presetId)
  const applyPreset = useGameStore((s) => s.applyPreset)
  const setPart = useGameStore((s) => s.setPart)
  const setTyre = useGameStore((s) => s.setTyre)
  const circuitId = useGameStore((s) => s.circuitId)
  const setCircuit = useGameStore((s) => s.setCircuit)
  const lapsMode = useGameStore((s) => s.lapsMode)
  const setLapsMode = useGameStore((s) => s.setLapsMode)
  const weatherScenario = useGameStore((s) => s.weatherScenario)
  const setWeather = useGameStore((s) => s.setWeather)
  const seed = useGameStore((s) => s.seed)
  const setSeed = useGameStore((s) => s.setSeed)
  const launchRace = useGameStore((s) => s.launchRace)

  const initialStep = (() => {
    const raw = Number(params.get('step'))
    return Number.isInteger(raw) && raw >= 1 && raw <= 4 ? raw : 1
  })()
  const [step, setStep] = useState(initialStep)
  const [maxStep, setMaxStep] = useState(initialStep)

  const driver = getDriver(driverId)
  const circuit = getCircuit(circuitId)
  const laps = resolveLaps(circuitId, lapsMode)
  const preset = PRESETS.find((p) => p.id === presetId)
  const perf = useMemo(() => deriveCar(setup, 0), [setup])

  const recommendedId = useMemo(() => {
    let best = PRESETS[0].id
    let bestLap = Infinity
    for (const p of PRESETS) {
      const pPerf = deriveCar(p.setup, 0)
      const lap = estimateLapTime(
        circuit,
        pPerf,
        TYRE_SPECS[p.setup.tyreCompound].grip,
        1,
        balanceModifier(circuit, p.setup),
      )
      if (lap < bestLap) {
        bestLap = lap
        best = p.id
      }
    }
    return best
  }, [circuit])

  const metrics = useMemo(() => {
    const v = 250 / 3.6
    const downforceKg = (0.5 * PHYSICS.airDensity * perf.clA * v * v) / PHYSICS.gravity
    const dragKN = (0.5 * PHYSICS.airDensity * perf.cdA * v * v) / 1000
    return {
      top: Math.round(topSpeed(perf) * 3.6),
      downforce: Math.round(downforceKg),
      drag: dragKN.toFixed(2),
      grip: perf.muBase.toFixed(2),
    }
  }, [perf])

  const presetLabel = preset
    ? lang === 'zh'
      ? PRESET_ZH[preset.id].label
      : preset.label
    : tr('Custom', '自定义')

  const goto = (n: number) => {
    if (n < 1 || n > 4 || n > maxStep) return
    setStep(n)
  }
  const next = () => {
    const n = Math.min(4, step + 1)
    setMaxStep((m) => Math.max(m, n))
    setStep(n)
  }
  const start = () => {
    launchRace()
    navigate('/race')
  }

  const weatherMeta = WEATHER_OPTIONS.find((w) => w.id === weatherScenario)!
  const WeatherIcon = SCENARIO_ICONS[weatherScenario]

  return (
    <div className="mx-auto flex min-h-[calc(100vh-68px)] w-full max-w-[1500px] flex-col px-5 pt-4 lg:px-8">
      <ol className="grid grid-cols-4 border border-line bg-surface/30">
        {STEP_META.map((meta, i) => {
          const n = i + 1
          const active = step === n
          const done = n < step
          const unlocked = n <= maxStep
          const Icon = meta.icon
          return (
            <li key={meta.en} className="relative">
              <button
                type="button"
                disabled={!unlocked}
                onClick={() => goto(n)}
                className={cx(
                  'flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition-colors sm:px-4',
                  active ? 'bg-red/[0.07]' : unlocked ? 'hover:bg-raised/40' : 'opacity-45',
                )}
              >
                <span
                  className={cx(
                    'flex h-7 w-7 shrink-0 items-center justify-center border',
                    active
                      ? 'border-red bg-red text-white'
                      : done
                        ? 'border-green/50 text-green'
                        : 'border-line text-mute',
                  )}
                >
                  {done ? <Check size={14} strokeWidth={3} /> : <Icon size={15} />}
                </span>
                <span className="min-w-0">
                  <span
                    className={cx(
                      'block truncate font-display text-[14px] font-semibold tracking-[0.04em]',
                      active ? 'text-ink' : 'text-mute',
                    )}
                  >
                    {tr(meta.en, meta.zh)}
                  </span>
                  <span className="hidden font-mono text-[11px] tracking-[0.2em] text-dim sm:block">
                    0{n}
                  </span>
                </span>
              </button>
              {i < 3 && <span className="absolute right-0 top-1/2 h-6 w-px -translate-y-1/2 bg-line" />}
              {active && <span className="absolute inset-x-0 top-0 h-[2px] bg-red" />}
            </li>
          )
        })}
      </ol>

      <div className="flex-1 py-3">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
          >
            {step === 1 && (
              <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px]">
                <Panel className="p-3">
                  <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5 lg:grid-cols-6 2xl:grid-cols-7">
                    {DRIVERS.map((d) => {
                      const selected = d.id === driverId
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setDriver(d.id)}
                          className={cx(
                            'relative flex items-center gap-2 border p-1.5 text-left transition-colors',
                            selected
                              ? 'border-red/70 bg-red/[0.06]'
                              : 'border-line bg-base/40 hover:border-edge hover:bg-raised/40',
                          )}
                        >
                          <span
                            className="relative h-[60px] w-11 shrink-0 overflow-hidden border border-line"
                            style={{ borderBottom: `2px solid ${d.color}` }}
                          >
                            <DriverImage driver={d} className="h-full w-full" />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-display text-[13px] font-semibold text-ink">
                              {d.lastName}
                            </span>
                            <span className="block font-mono text-[11px] tracking-[0.06em] text-mute">
                              #{d.number}
                            </span>
                          </span>
                          {selected && (
                            <Check size={11} strokeWidth={3} className="absolute right-1 top-1 text-red" />
                          )}
                        </button>
                      )
                    })}
                  </div>
                </Panel>

                <Panel className="overflow-hidden">
                  <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                    <span className="flex items-center gap-2 tech-label">
                      <HelmetIcon size={13} className="text-red" /> {tr('Your driver', '你的车手')}
                    </span>
                    <Tag tone="mute">
                      P{driver.standing.position} · {driver.standing.points} {tr('PTS', '分')}
                    </Tag>
                  </div>
                  <div className="flex gap-4 p-4">
                    <DriverImage
                      driver={driver}
                      className="h-[148px] w-[112px] shrink-0 border border-line"
                      imgClassName="object-cover"
                      eager
                    />
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-2">
                        <span
                          className="font-display text-[42px] font-bold leading-none tracking-[-0.03em]"
                          style={{ color: driver.color }}
                        >
                          {driver.number}
                        </span>
                        <span className="font-mono text-[11px] tracking-[0.16em] text-dim">
                          {driver.code}
                        </span>
                      </div>
                      <h2 className="mt-1 truncate font-display text-[24px] font-semibold leading-tight tracking-[0.02em] text-ink">
                        {driver.lastName}
                      </h2>
                      <div className="font-display text-[14px] tracking-[0.04em] text-mute">
                        {driver.firstName}
                      </div>
                      <div className="mt-2 flex items-center gap-1.5 text-[13px] text-mute">
                        <span className="h-1.5 w-1.5" style={{ backgroundColor: driver.color }} />
                        {driver.team}
                      </div>
                      <div className="mt-1.5 inline-block border border-red/40 bg-red/10 px-2 py-0.5 font-mono text-[11px] tracking-[0.14em] text-red">
                        {lang === 'zh' ? ARCHETYPE_ZH[driver.archetype] ?? driver.archetypeLabel : driver.archetypeLabel}
                      </div>
                    </div>
                  </div>
                  <div className="space-y-2.5 px-4 pb-4">
                    {[
                      { label: tr('Qualifying', '排位'), value: driver.attributes.qualifying },
                      { label: tr('Race pace', '正赛'), value: driver.attributes.racePace },
                      { label: tr('Consistency', '稳定'), value: driver.attributes.consistency },
                    ].map((row) => (
                      <div key={row.label}>
                        <div className="mb-1 flex items-center justify-between font-mono text-[12px] tracking-[0.1em]">
                          <span className="text-mute">{row.label}</span>
                          <span className="tabular-nums text-ink">{row.value}</span>
                        </div>
                        <Bar value={row.value / 100} color={driver.color} height={3} />
                      </div>
                    ))}
                  </div>
                </Panel>
              </div>
            )}

            {step === 2 && (
              <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_380px]">
                <Panel className="overflow-hidden">
                  <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                    <span className="flex items-center gap-2 tech-label">
                      <F1CarIcon size={14} className="text-red" /> APX-01 · {driver.teamShortName}
                    </span>
                    <Tag tone={preset ? 'red' : 'amber'}>{presetLabel}</Tag>
                  </div>
                  <div className="relative flex h-[318px] items-center justify-center bg-base/40 p-2">
                    <div className="pointer-events-none absolute inset-0 grid-bg opacity-30" />
                    <div className="relative h-full w-full">
                      <CarSideView
                        setup={setup}
                        accent={driver.color}
                        number={driver.number}
                        code={driver.code}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-4 divide-x divide-line border-t border-line">
                    {[
                      { k: tr('TOP SPEED', '极速'), v: `${metrics.top}`, u: 'km/h' },
                      { k: tr('DOWNFORCE', '下压力'), v: `${metrics.downforce}`, u: 'kg' },
                      { k: tr('DRAG', '阻力'), v: metrics.drag, u: 'kN' },
                      { k: tr('GRIP', '抓地'), v: metrics.grip, u: 'μ' },
                    ].map((cell) => (
                      <div key={cell.k} className="px-3 py-2">
                        <div className="font-mono text-[11px] tracking-[0.14em] text-mute">{cell.k}</div>
                        <div className="mt-0.5 font-mono text-[15px] tabular-nums text-ink">
                          {cell.v} <span className="text-[11px] text-dim">{cell.u}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </Panel>

                <div className="flex min-w-0 flex-col gap-3">
                  <Panel className="p-3.5">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="tech-label">{tr('Setup preset', '调校预设')}</span>
                      <span className="flex items-center gap-1 font-mono text-[11px] tracking-[0.08em] text-amber">
                        <Sparkles size={10} />
                        {tr('Recommended', '推荐')} ·{' '}
                        {lang === 'zh'
                          ? PRESET_ZH[recommendedId].label
                          : PRESETS.find((p) => p.id === recommendedId)!.label}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {PRESETS.map((p) => {
                        const active = presetId === p.id
                        const Icon = PRESET_ICONS[p.id]
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => applyPreset(p.id)}
                            className={cx(
                              'flex w-full items-center gap-2.5 border px-3 py-2 text-left transition-colors',
                              active
                                ? 'border-red/70 bg-red/[0.06]'
                                : 'border-line bg-base/40 hover:border-edge hover:bg-raised/40',
                            )}
                          >
                            <Icon size={16} className={active ? 'text-red' : 'text-mute'} />
                            <span className="font-display text-[14px] font-semibold tracking-[0.04em] text-ink">
                              {lang === 'zh' ? PRESET_ZH[p.id].label : p.label}
                            </span>
                            <span className="ml-auto font-mono text-[11px] tracking-[0.06em] text-dim">
                              {lang === 'zh' ? PRESET_ZH[p.id].subtitle : p.subtitle}
                            </span>
                            {active && <Check size={13} strokeWidth={3} className="shrink-0 text-red" />}
                          </button>
                        )
                      })}
                    </div>
                  </Panel>

                  <Panel className="p-3.5">
                    <details className="group">
                      <summary className="flex cursor-pointer select-none list-none items-center gap-2 font-mono text-[12px] tracking-[0.12em] text-mute transition-colors hover:text-ink [&::-webkit-details-marker]:hidden">
                        <SlidersHorizontal size={13} />
                        {tr('Advanced tuning', '高级调校')}
                        {presetId === 'custom' && (
                          <span className="border border-amber/40 bg-amber/10 px-1.5 py-[1px] text-[10px] text-amber">
                            {tr('CUSTOM', '自定义')}
                          </span>
                        )}
                        <ChevronDown size={13} className="ml-auto transition-transform group-open:rotate-180" />
                      </summary>
                      <div className="mt-3 space-y-2.5">
                        {SETUP_ROWS.map((row) => {
                          const Icon = row.icon
                          const value = setup[row.key]
                          return (
                            <div
                              key={row.key}
                              className="grid grid-cols-[16px_64px_minmax(0,1fr)_28px] items-center gap-2"
                            >
                              <Icon size={14} />
                              <span className="truncate text-[12px] text-mute">{lang === 'zh' ? row.zh : row.en}</span>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                value={value}
                                onChange={(e) => setPart(row.key, Number(e.target.value))}
                                className="w-full"
                                style={{ '--fill': `${value}%` } as CSSProperties}
                                aria-label={tr(row.en, row.zh)}
                              />
                              <span className="text-right font-mono text-[12px] tabular-nums text-ink">{value}</span>
                            </div>
                          )
                        })}
                        <div className="grid grid-cols-5 gap-1 pt-1">
                          {COMPOUND_ORDER.map((c) => {
                            const active = setup.tyreCompound === c
                            return (
                              <button
                                key={c}
                                type="button"
                                onClick={() => setTyre(c)}
                                className={cx(
                                  'flex flex-col items-center gap-1 border py-1.5 transition-colors',
                                  active ? 'border-red/70 bg-red/[0.06]' : 'border-line bg-base/40 hover:border-edge',
                                )}
                              >
                                <TyreCompoundIcon compound={c} size={20} />
                                <span className={cx('text-[11px]', active ? 'text-ink' : 'text-mute')}>
                                  {tyreName(c, lang)}
                                </span>
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    </details>
                  </Panel>
                </div>
              </div>
            )}

            {step === 3 && (
              <>
                <div className="mb-2 grid grid-cols-3 gap-1.5 md:grid-cols-6">
                  {CIRCUITS.map((c) => {
                    const active = c.id === circuitId
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setCircuit(c.id)}
                        className={cx(
                          'border transition-colors',
                          active
                            ? 'border-red/70 bg-red/[0.06]'
                            : 'border-line bg-base/40 hover:border-edge hover:bg-raised/40',
                        )}
                      >
                        <div className="h-[46px] px-2 pt-1">
                          <TrackMap circuit={c} pad={16} weight={0.5} />
                        </div>
                        <div className="flex items-center justify-between border-t border-line/60 px-2 py-1">
                          <span className={cx('truncate font-display text-[12px] font-semibold', active ? 'text-ink' : 'text-mute')}>
                            {circuitName(c, lang)}
                          </span>
                          <span className="font-mono text-[10px] tabular-nums text-dim">
                            {c.lapsFull}
                            {lang === 'zh' ? ' 圈' : 'L'}
                          </span>
                        </div>
                      </button>
                    )
                  })}
                </div>

                <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_380px]">
                  <Panel className="overflow-hidden">
                    <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                      <span className="flex items-center gap-2 tech-label">
                        <CircuitIcon size={14} className="text-red" /> {circuitCountry(circuit, lang)}
                      </span>
                      <span className="font-mono text-[12px] tracking-[0.08em] text-mute">
                        {circuit.lapLength.toLocaleString()} M · {circuit.lapsFull} {tr('LAPS', '圈')}
                      </span>
                    </div>
                    <div className="relative h-[266px] p-3">
                      <div className="pointer-events-none absolute inset-0 grid-bg opacity-30" />
                      <TrackMap circuit={circuit} className="relative" />
                      <div className="absolute bottom-3 left-4 font-display text-[20px] font-semibold tracking-[0.04em] text-ink">
                        {circuitName(circuit, lang)}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-x-5 gap-y-2 border-t border-line px-4 py-3 sm:grid-cols-4">
                      <Meter label={tr('Downforce', '下压力')} value={circuit.character.downforce} color="rgb(var(--c-red))" />
                      <Meter label={tr('Power', '动力')} value={circuit.character.power} color="rgb(var(--c-cyan))" />
                      <Meter label={tr('Braking', '制动')} value={circuit.character.braking} color="rgb(var(--c-amber))" />
                      <Meter label={tr('Tyre stress', '轮胎压力')} value={circuit.character.tyreStress} color="rgb(var(--c-green))" />
                    </div>
                  </Panel>

                  <Panel className="overflow-hidden">
                    <div className="border-b border-line px-4 py-2.5">
                      <span className="flex items-center gap-2 tech-label">
                        <Gauge size={13} className="text-cyan" /> {tr('Race conditions', '比赛条件')}
                      </span>
                    </div>
                    <div className="space-y-3 p-4">
                      <div>
                        <div className="mb-1.5 flex items-center justify-between">
                          <span className="tech-label">{tr('Distance', '比赛距离')}</span>
                          <span className="font-mono text-[12px] text-mute">
                            {laps} {tr('LAPS', '圈')}
                          </span>
                        </div>
                        <Segmented<LapsMode>
                          options={[
                            { value: 'short', label: tr('Sprint', '冲刺'), hint: '10' },
                            { value: 'long', label: tr('Long', '长距离'), hint: '20' },
                            { value: 'full', label: tr('Full', '全程'), hint: String(circuit.lapsFull) },
                          ]}
                          value={lapsMode}
                          onChange={setLapsMode}
                        />
                      </div>

                      <div>
                        <div className="mb-1.5 flex items-center justify-between">
                          <span className="tech-label">{tr('Weather', '天气')}</span>
                          <span className="font-mono text-[12px] text-mute">{scenarioName(weatherScenario, lang)}</span>
                        </div>
                        <div className="grid grid-cols-4 gap-1">
                          {WEATHER_OPTIONS.map((opt) => {
                            const Icon = SCENARIO_ICONS[opt.id]
                            const active = opt.id === weatherScenario
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setWeather(opt.id)}
                                className={cx(
                                  'flex flex-col items-center gap-1 border py-1.5 transition-colors',
                                  active ? 'border-red/70 bg-red/[0.06]' : 'border-line bg-base/40 hover:border-edge',
                                )}
                              >
                                <Icon size={15} style={{ color: active ? opt.color : 'rgb(var(--c-mute))' }} />
                                <span className={cx('text-[11px]', active ? 'text-ink' : 'text-mute')}>
                                  {lang === 'zh' ? opt.zh : opt.en}
                                </span>
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      <div>
                        <div className="mb-1.5 flex items-center justify-between">
                          <span className="tech-label">{tr('Starting tyre', '起步轮胎')}</span>
                          <span className="font-mono text-[12px] text-mute">{tyreName(setup.tyreCompound, lang)}</span>
                        </div>
                        <div className="grid grid-cols-5 gap-1">
                          {COMPOUND_ORDER.map((c) => {
                            const active = setup.tyreCompound === c
                            return (
                              <button
                                key={c}
                                type="button"
                                onClick={() => setTyre(c)}
                                className={cx(
                                  'flex flex-col items-center gap-1 border py-1.5 transition-colors',
                                  active ? 'border-red/70 bg-red/[0.06]' : 'border-line bg-base/40 hover:border-edge',
                                )}
                              >
                                <TyreCompoundIcon compound={c} size={20} />
                                <span className={cx('text-[11px]', active ? 'text-ink' : 'text-mute')}>
                                  {tyreName(c, lang)}
                                </span>
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      <div className="flex items-center justify-between border border-line bg-base/40 px-3 py-1.5">
                        <span className="flex items-center gap-1.5 tech-label">
                          <Dices size={12} /> {tr('Seed', '种子')}
                        </span>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={1}
                            value={seed}
                            onChange={(e) => setSeed(Number(e.target.value))}
                            className="w-20 bg-transparent text-right font-mono text-[14px] tabular-nums text-ink outline-none"
                            aria-label={tr('Race seed', '比赛种子')}
                          />
                          <button
                            type="button"
                            onClick={() => setSeed(Math.floor(Math.random() * 9000) + 1000)}
                            className="text-dim transition-colors hover:text-ink"
                            aria-label={tr('New seed', '换一个种子')}
                          >
                            <Dices size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </Panel>
                </div>
              </>
            )}

            {step === 4 && (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Panel className="overflow-hidden">
                  <div className="flex items-center justify-between border-b border-line px-3 py-2">
                    <span className="flex items-center gap-1.5 tech-label">
                      <HelmetIcon size={13} className="text-red" /> {tr('Driver', '车手')}
                    </span>
                    <button type="button" onClick={() => goto(1)} className="text-[12px] text-mute hover:text-ink">
                      {tr('Change', '修改')}
                    </button>
                  </div>
                  <div className="flex items-center gap-3 p-3">
                    <DriverImage driver={driver} className="h-[112px] w-[86px] shrink-0 border border-line" eager />
                    <div className="min-w-0">
                      <div className="font-mono text-[12px] tracking-[0.1em] text-dim">#{driver.number}</div>
                      <div className="truncate font-display text-[20px] font-semibold text-ink">{driver.lastName}</div>
                      <div className="mt-0.5 text-[12px] text-mute">{driver.team}</div>
                      <div className="mt-1 font-mono text-[11px] tracking-[0.04em] text-dim">
                        {lang === 'zh'
                          ? `排位 ${driver.attributes.qualifying} · 正赛 ${driver.attributes.racePace}`
                          : `Q ${driver.attributes.qualifying} · R ${driver.attributes.racePace}`}
                      </div>
                    </div>
                  </div>
                </Panel>

                <Panel className="overflow-hidden">
                  <div className="flex items-center justify-between border-b border-line px-3 py-2">
                    <span className="flex items-center gap-1.5 tech-label">
                      <F1CarIcon size={13} className="text-red" /> {tr('Car', '赛车')}
                    </span>
                    <button type="button" onClick={() => goto(2)} className="text-[12px] text-mute hover:text-ink">
                      {tr('Change', '修改')}
                    </button>
                  </div>
                  <div className="h-[112px] px-2 pt-1">
                    <CarSideView setup={setup} accent={driver.color} number={driver.number} code={driver.code} />
                  </div>
                  <div className="flex items-center justify-between border-t border-line/60 px-3 py-1.5">
                    <span className="truncate text-[12px] text-mute">{presetLabel}</span>
                    <span className="flex items-center gap-1.5 font-mono text-[11px] text-dim">
                      <TyreCompoundIcon compound={setup.tyreCompound} size={14} />
                      {tyreName(setup.tyreCompound, lang)}
                    </span>
                  </div>
                </Panel>

                <Panel className="overflow-hidden">
                  <div className="flex items-center justify-between border-b border-line px-3 py-2">
                    <span className="flex items-center gap-1.5 tech-label">
                      <CircuitIcon size={13} className="text-red" /> {tr('Circuit', '赛道')}
                    </span>
                    <button type="button" onClick={() => goto(3)} className="text-[12px] text-mute hover:text-ink">
                      {tr('Change', '修改')}
                    </button>
                  </div>
                  <div className="h-[112px] p-2">
                    <TrackMap circuit={circuit} pad={22} weight={0.7} />
                  </div>
                  <div className="flex items-center justify-between border-t border-line/60 px-3 py-1.5">
                    <span className="truncate text-[12px] text-mute">{circuitName(circuit, lang)}</span>
                    <span className="font-mono text-[11px] text-dim">{circuit.lapLength.toLocaleString()} M</span>
                  </div>
                </Panel>

                <Panel className="overflow-hidden">
                  <div className="flex items-center justify-between border-b border-line px-3 py-2">
                    <span className="flex items-center gap-1.5 tech-label">
                      <Timer size={13} className="text-red" /> {tr('Conditions', '条件')}
                    </span>
                    <button type="button" onClick={() => goto(3)} className="text-[12px] text-mute hover:text-ink">
                      {tr('Change', '修改')}
                    </button>
                  </div>
                  <div className="space-y-2.5 p-3">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-[13px] text-mute">
                        <WeatherIcon size={15} style={{ color: weatherMeta.color }} />
                        {tr('Weather', '天气')}
                      </span>
                      <span className="font-mono text-[12px] text-ink">{scenarioName(weatherScenario, lang)}</span>
                    </div>
                    <div className="flex items-center justify-between border-t border-line/60 pt-2 text-[13px]">
                      <span className="text-mute">{tr('Distance', '距离')}</span>
                      <span className="font-mono text-[12px] text-ink">{laps} {tr('LAPS', '圈')}</span>
                    </div>
                    <div className="flex items-center justify-between border-t border-line/60 pt-2 text-[13px]">
                      <span className="text-mute">{tr('Starting tyre', '起步轮胎')}</span>
                      <span className="flex items-center gap-1.5 font-mono text-[12px] text-ink">
                        <TyreCompoundIcon compound={setup.tyreCompound} size={14} />
                        {tyreName(setup.tyreCompound, lang)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-t border-line/60 pt-2 text-[13px]">
                      <span className="text-mute">{tr('Seed', '种子')}</span>
                      <span className="font-mono text-[12px] text-ink">{seed}</span>
                    </div>
                  </div>
                </Panel>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="sticky bottom-0 z-30 -mx-5 mt-auto border-t border-line bg-base/95 px-5 backdrop-blur-md lg:-mx-8 lg:px-8">
        <div className="flex items-center justify-between gap-4 py-3">
          <button
            type="button"
            onClick={() => goto(step - 1)}
            disabled={step === 1}
            className={cx('btn-ghost btn-sm gap-1.5', step === 1 && 'pointer-events-none opacity-35')}
          >
            <ArrowLeft size={14} />
            {tr('Back', '上一步')}
          </button>

          <div className="hidden min-w-0 items-center gap-4 font-mono text-[12px] tracking-[0.03em] text-mute xl:flex">
            <span className="flex items-center gap-1.5">
              <HelmetIcon size={13} className="text-dim" /> {driver.code} #{driver.number}
            </span>
            <span className="h-3 w-px bg-line" />
            <span className="flex items-center gap-1.5">
              <CircuitIcon size={13} className="text-dim" /> {circuit.shortName} · {laps} {tr('L', '圈')}
            </span>
            <span className="h-3 w-px bg-line" />
            <span className="flex items-center gap-1.5">
              <WeatherIcon size={13} style={{ color: weatherMeta.color }} />
              {scenarioName(weatherScenario, lang)}
            </span>
            <span className="h-3 w-px bg-line" />
            <span className="flex items-center gap-1.5">
              <TyreCompoundIcon compound={setup.tyreCompound} size={13} />
              {tyreName(setup.tyreCompound, lang)}
            </span>
            <span className="h-3 w-px bg-line" />
            <span className="flex items-center gap-1.5">
              <F1CarIcon size={13} className="text-dim" /> {presetLabel}
            </span>
          </div>

          {step < 4 ? (
            <button
              type="button"
              onClick={next}
              className="btn-primary btn-sm gap-2 px-5 py-2.5 text-[15px]"
            >
              {tr('Next', '下一步')}
              <ArrowRight size={14} />
            </button>
          ) : (
            <button type="button" onClick={start} className="btn-primary gap-2 px-7 py-3 text-[16px]">
              <Play size={16} />
              {tr('Start race', '开始比赛')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
