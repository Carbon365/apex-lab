import { useMemo, useState, type CSSProperties } from 'react'
import {
  ArrowRight,
  Check,
  ChevronDown,
  CircleDot,
  Minus,
  Plus,
  RotateCcw,
  Wrench,
} from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { Btn, InfoTip, Panel, SectionHead, Tag, cx } from '../components/ui'
import { CarSideView, CarTopView, type CarOverlay } from '../components/CarViews'
import { useGameStore } from '../store/useGameStore'
import { PART_INFO, PRESETS, COMPOUND_ORDER, type PartKey } from '../data/presets'
import { CIRCUITS, getCircuit } from '../data/circuits'
import { getDriver } from '../data/drivers'
import { deriveCar, deriveDriver, balanceModifier } from '../engine/carModel'
import { estimateLapTime, topSpeed } from '../engine/physics'
import { TYRE_SPECS, PHYSICS } from '../engine/constants'
import { formatRaceTime } from '../engine/raceEngine'
import { PART_ZH, PRESET_ZH, TYRE_DESC, circuitName, tyreName, useI18n } from '../i18n'
import {
  BalancedIcon,
  BrakesIcon,
  DiffuserIcon,
  FloorIcon,
  FrontWingIcon,
  PART_ICONS,
  TyreCompoundIcon,
  AeroIcon,
} from '../components/icons'
import type { Compound } from '../types'

type SelectablePart = PartKey | 'tyres'

const PART_ORDER: Array<{ key: SelectablePart; code: string }> = [
  { key: 'frontWing', code: 'FW-01' },
  { key: 'rearWing', code: 'RW-02' },
  { key: 'powerUnit', code: 'PU-03' },
  { key: 'suspension', code: 'SU-04' },
  { key: 'brakes', code: 'BR-05' },
  { key: 'tyres', code: 'TY-06' },
]

const sliderCopy: Record<PartKey, { low: string; high: string; lowZh: string; highZh: string }> = {
  frontWing: { low: 'LOW ANGLE', high: 'MAX FRONT DF', lowZh: '低角度', highZh: '最大前部下压力' },
  rearWing: { low: 'TRIM', high: 'MAX REAR DF', lowZh: '收油修剪', highZh: '最大后部下压力' },
  powerUnit: { low: 'CONSERVATIVE', high: 'MAX DEPLOY', lowZh: '保守', highZh: '最大输出' },
  suspension: { low: 'STIFF', high: 'COMPLIANT', lowZh: '硬调', highZh: '柔顺' },
  brakes: { low: 'STOCK', high: 'MAX FORCE', lowZh: '标准', highZh: '最大制动力' },
}

function wetGripAt(compound: Compound, wetness: number): number {
  const curve = TYRE_SPECS[compound].wetCurve
  for (let i = 1; i < curve.length; i++) {
    if (wetness <= curve[i][0]) {
      const [w0, g0] = curve[i - 1]
      const [w1, g1] = curve[i]
      const t = (wetness - w0) / (w1 - w0 || 1)
      return g0 + (g1 - g0) * t
    }
  }
  return curve[curve.length - 1][1]
}

export default function Garage() {
  const { lang, tr } = useI18n()
  const setup = useGameStore((s) => s.setup)
  const presetId = useGameStore((s) => s.presetId)
  const selectedPart = useGameStore((s) => s.selectedPart)
  const setPart = useGameStore((s) => s.setPart)
  const setTyre = useGameStore((s) => s.setTyre)
  const selectPart = useGameStore((s) => s.selectPart)
  const applyPreset = useGameStore((s) => s.applyPreset)
  const driverId = useGameStore((s) => s.driverId)
  const circuitId = useGameStore((s) => s.circuitId)
  const setCircuit = useGameStore((s) => s.setCircuit)

  const [view, setView] = useState<'plan' | 'side' | 'detail'>('plan')
  const [overlay, setOverlay] = useState<CarOverlay>(null)
  const [hoverPart, setHoverPart] = useState<SelectablePart | null>(null)
  const driver = getDriver(driverId)
  const circuit = getCircuit(circuitId)

  const perf = useMemo(() => deriveCar(setup, 0), [setup])
  const drv = useMemo(() => deriveDriver(driver.attributes), [driver])
  const tyre = TYRE_SPECS[setup.tyreCompound]
  const baseline = useMemo(
    () => deriveCar(PRESETS.find((p) => p.id === 'balanced')!.setup, 0),
    [],
  )

  const metrics = useMemo(() => {
    const v = 250 / 3.6
    const downforceKg = (0.5 * PHYSICS.airDensity * perf.clA * v * v) / PHYSICS.gravity
    const dragKN = (0.5 * PHYSICS.airDensity * perf.cdA * v * v) / 1000
    return {
      powerKW: Math.round(perf.powerKW),
      powerHP: Math.round(perf.powerKW * 1.341),
      topSpeedKmh: Math.round(topSpeed(perf) * 3.6),
      downforceKg: Math.round(downforceKg),
      dragKN: dragKN.toFixed(2),
      aeroEff: perf.aeroEfficiency.toFixed(2),
      grip: perf.muBase.toFixed(2),
      brakeG: (perf.brakeDecel / PHYSICS.gravity).toFixed(1),
      wearIndex: perf.wearFactor.toFixed(3),
    }
  }, [perf])

  const partNote = useMemo(() => {
    const sign = (v: number, digits = 0) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(digits)}`
    const vt = 250 / 3.6
    const matched = tr('matches balanced', '与均衡一致')
    if (selectedPart === 'tyres') {
      const med = TYRE_SPECS.medium
      const grip = Math.round((tyre.grip / med.grip - 1) * 100)
      const wear = Math.round((tyre.wearRate / med.wearRate - 1) * 100)
      return lang === 'zh'
        ? `较中性胎 抓地 ${sign(grip)}% · 磨损 ${sign(wear)}%`
        : `vs medium: grip ${sign(grip)}% · wear ${sign(wear)}%`
    }
    switch (selectedPart) {
      case 'frontWing':
      case 'rearWing': {
        const df = Math.round((0.5 * PHYSICS.airDensity * (perf.clA - baseline.clA) * vt * vt) / PHYSICS.gravity)
        const drag = (0.5 * PHYSICS.airDensity * (perf.cdA - baseline.cdA) * vt * vt) / 1000
        if (Math.abs(df) < 1 && Math.abs(drag) < 0.01) return matched
        return lang === 'zh'
          ? `较均衡 下压力 ${sign(df)} kg · 阻力 ${sign(drag, 2)} kN`
          : `vs balanced: downforce ${sign(df)} kg · drag ${sign(drag, 2)} kN`
      }
      case 'powerUnit': {
        const d = Math.round(perf.powerKW - baseline.powerKW)
        if (d === 0) return matched
        return lang === 'zh' ? `较均衡 输出 ${sign(d)} kW` : `vs balanced: power ${sign(d)} kW`
      }
      case 'suspension': {
        const d = perf.muBase - baseline.muBase
        if (Math.abs(d) < 0.005) return matched
        return lang === 'zh'
          ? `较均衡 机械抓地 ${sign(d, 2)}`
          : `vs balanced: mechanical grip ${sign(d, 2)}`
      }
      case 'brakes': {
        const d = (perf.brakeDecel - baseline.brakeDecel) / PHYSICS.gravity
        if (Math.abs(d) < 0.05) return matched
        return lang === 'zh' ? `较均衡 制动 ${sign(d, 1)} g` : `vs balanced: braking ${sign(d, 1)} g`
      }
      default:
        return ''
    }
  }, [selectedPart, perf, baseline, tyre, lang, tr])

  const trackFit = useMemo(() => {
    return CIRCUITS.map((c) => {
      const balance = balanceModifier(c, setup)
      const lap = estimateLapTime(c, perf, tyre.grip, drv.paceFactor, balance)
      let best = lap
      let bestPresetId: (typeof PRESETS)[number]['id'] | null = null
      for (const p of PRESETS) {
        const pPerf = deriveCar(p.setup, 0)
        const pLap = estimateLapTime(
          c,
          pPerf,
          TYRE_SPECS[p.setup.tyreCompound].grip,
          drv.paceFactor,
          balanceModifier(c, p.setup),
        )
        if (pLap < best) {
          best = pLap
          bestPresetId = p.id
        }
      }
      return { circuit: c, lap, best, delta: lap - best, bestPresetId }
    })
  }, [setup, perf, drv, tyre])

  const balanceDelta = setup.frontWing - setup.rearWing - circuit.idealBalance
  const verdict =
    Math.abs(balanceDelta) <= 4
      ? { label: tr('NEUTRAL BALANCE', '配平均衡'), tone: 'green' as const, text: tr('Balanced for this circuit.', '适配本条赛道。') }
      : balanceDelta > 0
        ? { label: tr('FRONT BIASED', '偏前'), tone: 'amber' as const, text: tr('Sharp turn-in · rear may slide.', '入弯犀利 · 车尾可能活跃。') }
        : { label: tr('REAR BIASED', '偏后'), tone: 'amber' as const, text: tr('Stable rear · slow-corner understeer.', '车尾稳定 · 慢弯推头。') }

  const activeInfo = selectedPart === 'tyres' ? null : PART_INFO[selectedPart]
  const activeDesc =
    selectedPart === 'tyres'
      ? TYRE_DESC[setup.tyreCompound]
      : { en: PART_INFO[selectedPart].description, zh: PART_ZH[selectedPart].description }
  const partLabel = (key: SelectablePart) =>
    key === 'tyres' ? tr('Tyres', '轮胎') : tr(PART_INFO[key].label, PART_ZH[key].label)
  const sliderValue =
    selectedPart === 'tyres' ? 0 : (setup[selectedPart] as number)

  const applySlider = (value: number) => {
    if (selectedPart === 'tyres') return
    setPart(selectedPart, Math.max(0, Math.min(100, value)))
  }

  return (
    <div className="mx-auto w-full max-w-[1500px] px-5 pb-20 pt-10 lg:px-8">
      <SectionHead
        index="02"
        title={tr('Engineering Bay', '工程车间')}
        right={
          <div className="flex flex-col items-end gap-2">
            <Tag tone="red">
              <span className="h-1 w-1 bg-red" /> {tr('LIVE MODEL', '实时模型')}
            </Tag>
            <Btn to="/setup?step=2" variant="dark" className="btn-sm">
              {tr('To race', '进入比赛')} <ArrowRight size={13} />
            </Btn>
          </div>
        }
      />

      <div className="mb-4 grid gap-2 md:grid-cols-3">
        {PRESETS.map((preset, i) => {
          const active = presetId === preset.id
          const PresetIcon =
            preset.id === 'highDf' ? FrontWingIcon : preset.id === 'lowDrag' ? AeroIcon : BalancedIcon
          return (
            <button
              key={preset.id}
              type="button"
              title={tr(preset.description, PRESET_ZH[preset.id].description)}
              onClick={() => applyPreset(preset.id)}
              className={cx(
                'group relative border p-4 text-left transition-all duration-200',
                active
                  ? 'border-red/70 bg-red/[0.06]'
                  : 'border-line bg-surface/40 hover:border-edge hover:bg-surface/80',
              )}
            >
              <span className={cx('absolute left-0 top-0 h-full w-[2px]', active ? 'bg-red' : 'bg-transparent')} />
              <div className="flex items-center justify-between">
                <span className="font-mono text-[13px] tracking-[0.18em] text-mute">
                  {tr('PRESET', '预设')} 0{i + 1}
                </span>
                {active ? (
                  <span className="flex h-4 w-4 items-center justify-center bg-red text-white">
                    <Check size={11} strokeWidth={3} />
                  </span>
                ) : (
                  <span className="font-mono text-[13px] tracking-[0.14em] text-dim group-hover:text-mute">
                    {tr('APPLY', '应用')}
                  </span>
                )}
              </div>
              <div className="mt-2 flex items-center gap-2.5">
                <span
                  className={cx(
                    'flex h-7 w-7 shrink-0 items-center justify-center border',
                    active ? 'border-red/50 bg-red/10 text-red' : 'border-line bg-base/40 text-mute',
                  )}
                >
                  <PresetIcon size={17} />
                </span>
                <div className="font-display text-[20px] font-semibold tracking-[0.04em] text-ink">
                  {tr(preset.label, PRESET_ZH[preset.id].label)}
                </div>
              </div>
              <div className="mt-1 font-mono text-[12px] tracking-[0.16em] text-mute">
                {tr(preset.subtitle, PRESET_ZH[preset.id].subtitle)}
              </div>
            </button>
          )
        })}
      </div>

      {presetId === 'custom' && (
        <div className="mb-4 flex items-center gap-2 font-mono text-[13px] tracking-[0.16em] text-amber">
          <CircleDot size={10} /> {tr('CUSTOM SETUP — no preset active', '自定义调校 — 未启用预设')}
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-4">
          <Panel className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 items-center justify-center border border-edge text-mute">
                  <Wrench size={13} />
                </span>
                <div>
                  <div className="font-display text-[14px] font-semibold tracking-[0.14em] text-ink">
                    APX-01 <span className="text-mute">/</span> {driver.code}
                    <span className="ml-2 text-mute">{driver.name}</span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 font-mono text-[12px] tracking-[0.16em] text-mute">
                    <span className="h-1.5 w-1.5" style={{ backgroundColor: driver.color }} />
                    {driver.team} · {tr('CLICK PARTS', '点击部件')}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex items-center border border-line bg-base/60 p-0.5">
                  {(['plan', 'side', 'detail'] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setView(v)}
                      className={cx(
                        'px-2.5 py-1.5 font-mono text-[13px] tracking-[0.14em] transition-colors',
                        view === v ? 'bg-raised text-ink' : 'text-mute hover:text-ink',
                      )}
                    >
                      {v === 'plan' ? tr('Plan', '俯视') : v === 'side' ? tr('Side', '侧视') : tr('Detail', '细节')}
                    </button>
                  ))}
                </div>
                {view === 'plan' && (
                  <div className="flex items-center border border-line bg-base/60 p-0.5">
                    {(
                      [
                        { id: 'aero' as const, icon: AeroIcon, label: tr('Airflow overlay', '气流示意') },
                        { id: 'brake' as const, icon: BrakesIcon, label: tr('Brake overlay', '制动示意') },
                      ]
                    ).map(({ id, icon: Icon, label }) => (
                      <button
                        key={id}
                        type="button"
                        title={label}
                        aria-label={label}
                        aria-pressed={overlay === id}
                        onClick={() => setOverlay((v) => (v === id ? null : id))}
                        className={cx(
                          'px-2 py-1.5 transition-colors',
                          overlay === id ? 'bg-cyan/15 text-cyan' : 'text-mute hover:text-ink',
                        )}
                      >
                        <Icon size={13} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 font-mono text-[13px] tracking-[0.14em]">
                <TyreCompoundIcon compound={setup.tyreCompound} size={22} />
                <span className="text-ink">{tyreName(setup.tyreCompound, lang)}</span>
              </div>
            </div>

            <div className="relative h-[400px] grid-bg-dense bg-base/40 sm:h-[500px] xl:h-[544px]">
              <div className="scanlines absolute inset-0 opacity-40" />
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={view}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="absolute inset-2"
                >
                  {view === 'side' ? (
                    <CarSideView setup={setup} accent={driver.color} number={driver.number} code={driver.code} />
                  ) : (
                    <CarTopView
                      setup={setup}
                      activePart={selectedPart}
                      onSelect={selectPart}
                      accent={driver.color}
                      number={driver.number}
                      code={driver.code}
                      focus={view === 'detail' ? selectedPart : null}
                      overlay={overlay}
                      hoverPart={hoverPart}
                      onHoverPart={setHoverPart}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
              {view === 'plan' && overlay === 'aero' && (
                <div className="pointer-events-none absolute bottom-2 left-3 flex items-center gap-3 font-mono text-[11px] tracking-[0.16em] text-dim">
                  <span className="flex items-center gap-1">
                    <FloorIcon size={12} className="text-cyan/70" />
                    {tr('FLOOR', '地板')}
                  </span>
                  <span className="flex items-center gap-1">
                    <DiffuserIcon size={12} className="text-cyan/70" />
                    {tr('DIFFUSER', '扩散器')}
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 divide-x divide-line border-t border-line sm:grid-cols-4">
              {[
                { k: tr('DOWNFORCE @250', '下压力 @250'), v: `${metrics.downforceKg} KG`, bar: metrics.downforceKg / 1300, color: 'rgb(var(--c-green))' },
                { k: tr('DRAG @250', '阻力 @250'), v: `${metrics.dragKN} kN`, bar: Number(metrics.dragKN) / 6, color: 'rgb(var(--c-amber))' },
                { k: tr('POWER', '功率'), v: `${metrics.powerKW} KW`, bar: perf.powerKW / 600, color: 'rgb(var(--c-red))' },
                { k: tr(`EST. ${circuit.shortName} LAP`, `预计 ${circuit.shortName} 圈速`), v: formatRaceTime(estimateLapTime(circuit, perf, tyre.grip, drv.paceFactor, balanceModifier(circuit, setup))) },
              ].map((item) => (
                <div key={item.k} className="px-3 py-2.5">
                  <div className="font-mono text-[12px] tracking-[0.16em] text-mute">{item.k}</div>
                  <div className="mt-1 font-mono text-[14px] tabular-nums text-ink">{item.v}</div>
                  <div className="mt-1.5 h-[2px] bg-raised">
                    {item.bar !== undefined && (
                      <div
                        className="h-[2px]"
                        style={{ width: `${Math.max(2, Math.min(100, item.bar * 100))}%`, backgroundColor: item.color }}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel>
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <div className="flex items-center gap-2">
                <div className="font-display text-[14px] font-semibold tracking-[0.14em] text-ink">
                  {tr('Tyre Compound', '轮胎配方')}
                </div>
                <InfoTip
                  label={tr('Wet behaviour', '湿地表现')}
                  text={tr(
                    'Slicks fade above ~0.3 track wetness; intermediates peak around 0.5.',
                    '干胎在赛道湿度约 0.3 后急剧衰退；半雨胎在 0.5 附近最佳。',
                  )}
                />
              </div>
              <Tag tone={setup.tyreCompound === 'inter' || setup.tyreCompound === 'wet' ? 'green' : 'mute'}>
                {tyreName(setup.tyreCompound, lang)}
              </Tag>
            </div>
            <div className="grid grid-cols-2 gap-px bg-line/70 min-[420px]:grid-cols-3 lg:grid-cols-5">
              {COMPOUND_ORDER.map((c) => {
                const spec = TYRE_SPECS[c]
                const active = setup.tyreCompound === c
                const wet = wetGripAt(c, 0.5)
                const life = Math.max(0.08, 1 - (spec.wearRate - 0.0135) / 0.03)
                return (
                  <button
                    key={c}
                    type="button"
                    title={tr(TYRE_DESC[c].en, TYRE_DESC[c].zh)}
                    onMouseEnter={() => setHoverPart('tyres')}
                    onMouseLeave={() => setHoverPart(null)}
                    onFocus={() => setHoverPart('tyres')}
                    onBlur={() => setHoverPart(null)}
                    onClick={() => {
                      setTyre(c)
                      selectPart('tyres')
                    }}
                    className={cx(
                      'group relative px-3 py-4 text-left transition-colors',
                      active ? 'bg-raised' : hoverPart === 'tyres' ? 'bg-cyan/[0.06]' : 'bg-panel hover:bg-surface/60',
                    )}
                  >
                    {active && <span className="absolute inset-x-0 top-0 h-[2px]" style={{ backgroundColor: spec.color }} />}
                    <div className="flex items-center gap-2">
                      <TyreCompoundIcon compound={c} size={26} />
                      <span className={cx('font-display text-[14px] font-semibold tracking-[0.08em]', active ? 'text-ink' : 'text-mute')}>
                        {tyreName(c, lang)}
                      </span>
                    </div>
                    <div className="mt-3 space-y-2">
                      <MicroBar label={tr('DRY', '干地')} value={spec.grip} color={spec.color} />
                      <MicroBar label={tr('WET', '湿地')} value={wet} color="rgb(var(--c-cyan))" />
                      <MicroBar label={tr('LIFE', '寿命')} value={life} color="rgb(var(--c-green))" />
                    </div>
                  </button>
                )
              })}
            </div>
          </Panel>

          <Panel>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
              <div className="flex items-center gap-2">
                <div className="font-display text-[14px] font-semibold tracking-[0.14em] text-ink">
                  {tr('Track Fit / Lap Model', '赛道适配 / 圈速模型')}
                </div>
                <InfoTip
                  label={tr('Lap model', '圈速模型')}
                  text={tr(
                    'Qualifying trim. The race engine adds fuel, traffic and tyre age.',
                    '排位设定。比赛引擎另行计算燃油、交通与轮胎衰减。',
                  )}
                />
              </div>
              <Tag tone="cyan">{tr(`QUALI · ${CIRCUITS.length} CIRCUITS`, `排位 · ${CIRCUITS.length} 条赛道`)}</Tag>
            </div>
            <div className="divide-y divide-line/70">
              {trackFit.map((row) => {
                const active = row.circuit.id === circuitId
                const bestPreset = row.bestPresetId
                  ? PRESETS.find((p) => p.id === row.bestPresetId) ?? null
                  : null
                return (
                  <button
                    key={row.circuit.id}
                    type="button"
                    onClick={() => setCircuit(row.circuit.id)}
                    className={cx(
                      'group grid w-full grid-cols-[auto_1fr_auto] items-center gap-4 px-4 py-3.5 text-left transition-colors',
                      active ? 'bg-raised/70' : 'hover:bg-surface/60',
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span className={cx('h-8 w-[2px]', active ? 'bg-red' : 'bg-line')} />
                      <div>
                        <div className="font-display text-[14px] font-semibold tracking-[0.1em] text-ink">
                          {circuitName(row.circuit, lang)}
                        </div>
                        <div className="mt-0.5 font-mono text-[12px] tracking-[0.14em] text-mute">
                          {row.circuit.lapLength.toLocaleString()} M · {row.circuit.lapsFull} {tr('LAPS', '圈')}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <span className="hidden font-mono text-[13px] tracking-[0.12em] text-mute sm:inline">
                        {tr('BEST PACKAGE', '最佳套件')}
                      </span>
                      <span
                        className={cx(
                          'border px-2 py-[3px] font-mono text-[12px] tracking-[0.12em]',
                          !bestPreset
                            ? 'border-green/40 bg-green/10 text-green'
                            : 'border-edge text-ink',
                        )}
                      >
                        {bestPreset ? tr(bestPreset.label, PRESET_ZH[bestPreset.id].label) : tr('CURRENT', '当前')}
                      </span>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-[14px] tabular-nums text-ink">{formatRaceTime(row.lap)}</div>
                      <div
                        className={cx(
                          'mt-0.5 font-mono text-[13px] tracking-[0.1em]',
                          row.delta <= 0.05 ? 'text-green' : row.delta < 0.6 ? 'text-amber' : 'text-red',
                        )}
                      >
                        {row.delta <= 0.05 ? tr('OPTIMAL', '最优') : `+${row.delta.toFixed(3)} ${tr('TO BEST', '距最佳')}`}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </Panel>
        </div>

        <div className="space-y-4 xl:sticky xl:top-[80px] xl:self-start">
          <Panel>
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <div className="font-display text-[14px] font-semibold tracking-[0.14em] text-ink">
                {tr('Component Control', '部件控制')}
              </div>
              <span className="font-mono text-[13px] tracking-[0.14em] text-mute">
                {selectedPart === 'tyres' ? 'TY-06' : PART_INFO[selectedPart].code}
              </span>
            </div>

            <div className="divide-y divide-line/60">
              {PART_ORDER.map((p) => {
                const active = selectedPart === p.key
                const value = p.key === 'tyres' ? tyre.short : String(setup[p.key])
                return (
                  <button
                    key={p.key}
                    type="button"
                    title={p.key === 'tyres' ? tr(TYRE_DESC[setup.tyreCompound].en, TYRE_DESC[setup.tyreCompound].zh) : tr(PART_INFO[p.key].description, PART_ZH[p.key].description)}
                    onMouseEnter={() => setHoverPart(p.key)}
                    onMouseLeave={() => setHoverPart(null)}
                    onFocus={() => setHoverPart(p.key)}
                    onBlur={() => setHoverPart(null)}
                    onClick={() => selectPart(p.key)}
                    className={cx(
                      'flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors duration-200',
                      active
                        ? 'bg-raised'
                        : hoverPart === p.key
                          ? 'bg-cyan/[0.06]'
                          : 'hover:bg-surface/60',
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      {(() => {
                        const PartIcon = PART_ICONS[p.key]
                        return <PartIcon size={17} className={cx('shrink-0 transition-colors duration-200', active || hoverPart === p.key ? 'text-red' : 'text-dim')} />
                      })()}
                      <span
                        className={cx(
                          'hidden font-mono text-[12px] tracking-[0.14em] sm:inline',
                          active ? 'text-red' : 'text-dim',
                        )}
                      >
                        {p.code}
                      </span>
                      <span
                        className={cx(
                          'truncate font-display text-[14px] font-medium tracking-[0.1em]',
                          active ? 'text-ink' : 'text-mute',
                        )}
                      >
                        {partLabel(p.key)}
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className={cx('font-mono text-[13px] tabular-nums', active ? 'text-ink' : 'text-mute')}>
                        {value}
                      </span>
                      <ChevronDown
                        size={12}
                        className={cx('transition-transform', active ? 'rotate-180 text-red' : 'text-dim')}
                      />
                    </span>
                  </button>
                )
              })}
            </div>

            <div
              className={cx(
                'border-t border-line p-4 transition-colors duration-200',
                hoverPart === selectedPart && 'bg-cyan/[0.04]',
              )}
            >
              {selectedPart !== 'tyres' && activeInfo ? (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="tech-label">{tr(activeInfo.effect, PART_ZH[selectedPart].effect)}</span>
                        <InfoTip label={partLabel(selectedPart)} text={tr(activeDesc.en, activeDesc.zh)} />
                      </div>
                      <div className="mt-1 font-display text-[20px] font-semibold tracking-[0.06em] text-ink">
                        {partLabel(selectedPart)}
                      </div>
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="font-display text-4xl font-semibold leading-none text-ink tabular-nums">
                        {sliderValue}
                      </span>
                      <span className="font-mono text-[13px] text-mute">/100</span>
                    </div>
                  </div>

                  <div className="mt-2.5 font-note text-[19px] leading-none text-mute">
                    <span className="ink-underline">{partNote}</span>
                  </div>

                  <div className="mt-5 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => applySlider(sliderValue - 1)}
                      className="pressable flex h-7 w-7 shrink-0 items-center justify-center border border-line text-mute hover:border-edge hover:text-ink"
                      aria-label={tr('Decrease value', '减小数值')}
                    >
                      <Minus size={12} />
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={sliderValue}
                      onChange={(e) => applySlider(Number(e.target.value))}
                      className="flex-1"
                      style={{ '--fill': `${sliderValue}%` } as CSSProperties}
                      aria-label={partLabel(selectedPart)}
                    />
                    <button
                      type="button"
                      onClick={() => applySlider(sliderValue + 1)}
                      className="pressable flex h-7 w-7 shrink-0 items-center justify-center border border-line text-mute hover:border-edge hover:text-ink"
                      aria-label={tr('Increase value', '增大数值')}
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                  <div className="mt-2 flex justify-between font-mono text-[12px] tracking-[0.14em] text-dim">
                    <span>{tr(sliderCopy[selectedPart].low, sliderCopy[selectedPart].lowZh)}</span>
                    <span>{tr(sliderCopy[selectedPart].high, sliderCopy[selectedPart].highZh)}</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-1.5">
                    <span className="tech-label">{tr('Compound selector', '配方选择')}</span>
                    <InfoTip
                      label={tyreName(setup.tyreCompound, lang)}
                      text={tr(TYRE_DESC[setup.tyreCompound].en, TYRE_DESC[setup.tyreCompound].zh)}
                    />
                  </div>
                  <div className="mt-1 font-display text-[20px] font-semibold tracking-[0.06em] text-ink">
                    {tyreName(setup.tyreCompound, lang)}
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3">
                    <TyMetric label={tr('DRY GRIP', '干地抓地')} value={`${Math.round(tyre.grip * 100)}`} />
                    <TyMetric label={tr('WET @0.5', '湿地 @0.5')} value={`${Math.round(wetGripAt(setup.tyreCompound, 0.5) * 100)}`} />
                    <TyMetric label={tr('WEAR RATE', '磨损率')} value={tyre.wearRate.toFixed(3)} />
                  </div>
                  <div className="mt-3 grid grid-cols-5 gap-1.5">
                    {COMPOUND_ORDER.map((c) => {
                      const active = setup.tyreCompound === c
                      return (
                        <button
                          key={c}
                          type="button"
                          title={tr(TYRE_DESC[c].en, TYRE_DESC[c].zh)}
                          onClick={() => setTyre(c)}
                          className={cx(
                            'pressable flex flex-col items-center gap-1 border py-1.5',
                            active ? 'border-edge bg-raised text-ink' : 'border-line text-mute hover:border-edge hover:text-ink',
                          )}
                          style={active ? { boxShadow: `inset 0 2px 0 ${TYRE_SPECS[c].color}` } : undefined}
                          aria-label={`${tr('Select', '选择')} ${tyreName(c, lang)}`}
                        >
                          <TyreCompoundIcon compound={c} size={22} />
                          <span className="font-sans text-[11px] font-medium leading-none">{tyreName(c, lang)}</span>
                        </button>
                      )
                    })}
                  </div>
                  <div className="mt-2.5 font-note text-[19px] leading-none text-mute">
                    <span className="ink-underline">{partNote}</span>
                  </div>
                </>
              )}
            </div>

            <div className="border-t border-line px-4 py-2.5">
              <button
                type="button"
                onClick={() => applyPreset('balanced')}
                className="flex items-center gap-1.5 font-mono text-[13px] tracking-[0.14em] text-mute transition-colors hover:text-ink"
              >
                <RotateCcw size={10} /> {tr('Reset to balanced', '恢复均衡基线')}
              </button>
            </div>
          </Panel>

          <Panel>
            <div className="border-b border-line px-4 py-3">
              <div className="font-display text-[14px] font-semibold tracking-[0.14em] text-ink">
                {tr('Derived Spec Sheet', '计算规格表')}
              </div>
            </div>
            <div className="space-y-4 p-4">
              <SpecRow label={tr('Peak power', '峰值功率')} value={`${metrics.powerKW} kW`} sub={`${metrics.powerHP} HP`} bar={perf.powerKW / 600} color="rgb(var(--c-red))" />
              <SpecRow label={tr('Top speed', '极速')} value={`${metrics.topSpeedKmh} km/h`} bar={metrics.topSpeedKmh / 360} color="rgb(var(--c-cyan))" />
              <SpecRow label={tr('Downforce @250', '下压力 @250')} value={`${metrics.downforceKg} kg`} bar={metrics.downforceKg / 1300} color="rgb(var(--c-green))" />
              <SpecRow label={tr('Drag @250', '阻力 @250')} value={`${metrics.dragKN} kN`} bar={Number(metrics.dragKN) / 6} color="rgb(var(--c-amber))" />
              <div className="grid grid-cols-3 gap-2 border-t border-line pt-3">
                <TyMetric label={tr('MECH GRIP', '机械抓地')} value={`${metrics.grip} μ`} />
                <TyMetric label={tr('BRAKE G', '刹车 G')} value={`${metrics.brakeG} g`} />
                <TyMetric label={tr('AERO EFF', '气动效率')} value={metrics.aeroEff} />
              </div>
              <div className="border-t border-line pt-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="tech-label">{tr('Aero balance', '气动平衡')}</span>
                  <span className="font-mono text-[13px] text-ink">
                    {setup.frontWing - setup.rearWing > 0 ? tr('FRONT', '前') : setup.frontWing - setup.rearWing < 0 ? tr('REAR', '后') : tr('NEUTRAL', '中性')}
                    {' '}
                    {Math.abs(setup.frontWing - setup.rearWing)}
                  </span>
                </div>
                <div className="relative h-1.5 bg-line">
                  <span className="absolute left-1/2 top-[-3px] h-3 w-px bg-edge" />
                  <span
                    className="absolute top-[-2px] h-2.5 w-2.5 -translate-x-1/2 bg-cyan"
                    style={{ left: `${50 + (setup.frontWing - setup.rearWing) * 0.45}%` }}
                  />
                </div>
                <div className="mt-1.5 flex justify-between font-mono text-[12px] tracking-[0.14em] text-dim">
                  <span>{tr('FRONT', '前')}</span>
                  <span>{tr('REAR', '后')}</span>
                </div>
              </div>
            </div>
          </Panel>

          <Panel className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="tech-label">{tr('SETUP VERDICT', '调校判断')} / {circuit.shortName}</div>
                <div className="mt-1 font-display text-[16px] font-semibold tracking-[0.06em] text-ink">
                  {verdict.label}
                </div>
                <p className="mt-1.5 text-[14px] leading-relaxed text-mute">{verdict.text}</p>
              </div>
              <Tag tone={verdict.tone}>{Math.abs(balanceDelta)} Δ</Tag>
            </div>
            <div className="mt-3 flex items-center gap-2 border-t border-line pt-3 font-mono text-[12px] tracking-[0.14em] text-mute">
              <span>{tr('IDEAL', '理想')}</span>
              <span className="text-ink">{circuit.idealBalance > 0 ? '+' : ''}{circuit.idealBalance}</span>
              <span className="text-dim">/</span>
              <span>{tr('CURRENT', '当前')}</span>
              <span className="text-ink">
                {setup.frontWing - setup.rearWing > 0 ? '+' : ''}
                {setup.frontWing - setup.rearWing}
              </span>
            </div>
          </Panel>

          <Btn to="/setup?step=4" className="w-full justify-between py-4">
            {tr('Lock setup · Grid', '锁定调校 · 发车')} <ArrowRight size={14} />
          </Btn>
        </div>
      </div>
    </div>
  )
}

function MicroBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <div className="mb-1 flex justify-between font-mono text-[12px] tracking-[0.12em] text-dim">
        <span>{label}</span>
        <span>{Math.round(value * 100)}</span>
      </div>
      <div className="h-[2px] bg-line">
        <div className="h-[2px]" style={{ width: `${Math.max(2, Math.min(100, value * 100))}%`, backgroundColor: color }} />
      </div>
    </div>
  )
}

function TyMetric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="font-mono text-[12px] tracking-[0.12em] text-mute">{label}</div>
      <div className="mt-1 font-mono text-[14px] tabular-nums text-ink">{value}</div>
    </div>
  )
}

function SpecRow({
  label,
  value,
  sub,
  bar,
  color,
}: {
  label: string
  value: string
  sub?: string
  bar: number
  color: string
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="tech-label">{label}</span>
        <span className="font-mono text-[14px] tabular-nums text-ink">
          {value}
          {sub && <span className="ml-1 text-[12px] text-mute">{sub}</span>}
        </span>
      </div>
      <div className="h-[3px] bg-line">
        <div
          className="h-[3px] transition-[width] duration-300"
          style={{ width: `${Math.max(2, Math.min(100, bar * 100))}%`, backgroundColor: color }}
        />
      </div>
    </div>
  )
}
