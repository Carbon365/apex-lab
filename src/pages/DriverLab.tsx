import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight,
  Check,
  ChevronRight,
  CircleDot,
  ExternalLink,
  Info,
  X,
} from 'lucide-react'
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from 'recharts'
import { Bar, Btn, InfoTip, SectionHead, Tag, cx } from '../components/ui'
import { DriverImage } from '../components/DriverImage'
import { RATING_ICONS } from '../components/icons'
import {
  DRIVERS,
  RATINGS_META,
  getDriver,
  getDriverRating,
  getDriverSeason,
  getImageCredit,
} from '../data/drivers'
import { useGameStore } from '../store/useGameStore'
import { ARCHETYPE_ZH, CONFIDENCE_ZH, localizeAttribution, useI18n } from '../i18n'
import type { Driver, RatingBasis } from '../types'

const RATING_KEYS = [
  'qualifying',
  'racePace',
  'consistency',
  'wetSkill',
  'tyreManagement',
  'overtaking',
] as const

const RATING_SHORT: Record<(typeof RATING_KEYS)[number], [string, string]> = {
  qualifying: ['QUAL', '排位'],
  racePace: ['PACE', '正赛'],
  consistency: ['CONS', '稳定'],
  wetSkill: ['WET', '雨战'],
  tyreManagement: ['TYRE', '轮胎'],
  overtaking: ['OVT', '超车'],
}

const RATING_LABEL: Record<(typeof RATING_KEYS)[number], [string, string]> = {
  qualifying: ['Qualifying', '排位'],
  racePace: ['Race pace', '正赛速度'],
  consistency: ['Consistency', '稳定性'],
  wetSkill: ['Wet skill', '雨战'],
  tyreManagement: ['Tyre management', '轮胎管理'],
  overtaking: ['Overtaking', '超车'],
}

const RATING_BASIS_ZH: Record<(typeof RATING_KEYS)[number], string> = {
  qualifying:
    '逐站取 Q1/Q2/Q3 最快圈，赛季指标为 70% 队友差距 + 30% 全场差距，再按中位数/MAD 稳健归一化。',
  racePace:
    '逐站取干地正赛干净圈中位数（剔除首圈、进站圈、安全车、黄旗及超过中位数 109% 的圈），再综合队友与全场差距。',
  consistency:
    '以每场干地干净圈的中位绝对偏差除以该场中位圈速，并在样本足够的场次取平均。',
  wetSkill:
    '雨战干净圈相对全场最快的差距，减去车手干地时的全场差距；负值代表雨战相对表现提升。',
  tyreManagement:
    '干地 stint 中圈速随轮胎年龄的线性斜率，70% 队友对比 + 30% 全场对比，降低赛车与油量影响。',
  overtaking:
    '统计赛道上的位置提升，剔除首圈、进站窗口、安全车、多车连超及退赛因素，并按发车位置归一化。',
}

const RATING_BASIS_ESTIMATED_ZH =
  '雨战样本不足——采用全场中位数假设，并非实测评级。'

function flag(code: string): string {
  return code
    .toUpperCase()
    .replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0)))
}

function confidenceTone(c: RatingBasis['confidence']): 'green' | 'cyan' | 'amber' | 'mute' {
  if (c === 'high') return 'green'
  if (c === 'medium') return 'cyan'
  if (c === 'low') return 'amber'
  return 'mute'
}

type RatingIconComponent = (props: { size?: number; className?: string }) => JSX.Element

function CardBar({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: RatingIconComponent
  label: string
  value: number
  color: string
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="flex items-center gap-1.5 font-mono text-[12px] tracking-[0.14em] text-mute">
          <Icon size={11} className="text-dim" />
          {label}
        </span>
        <span className="font-mono text-[13px] tabular-nums text-ink">{value}</span>
      </div>
      <Bar value={value / 100} color={color} height={2} />
    </div>
  )
}

export default function DriverLab() {
  const driverId = useGameStore((s) => s.driverId)
  const setDriver = useGameStore((s) => s.setDriver)
  const { lang, tr } = useI18n()
  const [detailId, setDetailId] = useState<string | null>(null)
  const detailDriver = detailId ? getDriver(detailId) : null
  const active = getDriver(driverId)

  useEffect(() => {
    if (!detailId) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDetailId(null)
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [detailId])

  const select = (id: string) => {
    setDriver(id)
    setDetailId(null)
  }

  return (
    <div className="mx-auto w-full max-w-[1500px] px-5 pb-20 pt-10 lg:px-8">
      <SectionHead
        index="04"
        title={tr('Choose your driver', '选择你的车手')}
        right={
          <div className="flex flex-col items-start gap-2 md:items-end">
            <Tag tone="cyan">{tr('ESTIMATED RATINGS', '估计评级')}</Tag>
            <Btn to="/setup?step=2" variant="dark" className="btn-sm">
              {tr('Race with', '使用')} {active.lastName} <ArrowRight size={13} />
            </Btn>
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-line bg-surface/30 px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-8 overflow-hidden border border-line" style={{ boxShadow: `inset 0 -3px 0 ${active.color}` }}>
            <DriverImage driver={active} className="h-full w-full" />
          </div>
          <div>
            <div className="font-mono text-[12px] tracking-[0.16em] text-mute">
              {tr('YOUR DRIVER', '当前车手')}
            </div>
            <div className="font-display text-[14px] font-semibold tracking-[0.06em] text-ink">
              {active.name} <span className="ml-1 font-mono text-[13px] text-mute">#{active.number}</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[13px] tracking-[0.12em] text-mute">
          <span>{active.team}</span>
          <span className="text-dim">P{active.standing.position} · {active.standing.points} {tr('PTS', '分')}</span>
          <span className="text-dim">{tr('2025 SEASON', '2025 赛季')}</span>
        </div>
        <div className="flex items-center gap-2">
          <Btn to="/garage" variant="dark" className="btn-sm">
            {tr('Garage', '车库')}
          </Btn>
          <Btn to="/setup?step=2" className="btn-sm">
            {tr('Race setup', '比赛准备')} <ChevronRight size={12} />
          </Btn>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {DRIVERS.map((d) => {
          const selected = d.id === driverId
          return (
            <div
              key={d.id}
              role="button"
              tabIndex={0}
              onClick={() => setDetailId(d.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  setDetailId(d.id)
                }
              }}
              className={cx(
                'group relative cursor-pointer border bg-panel/50 text-left transition-colors duration-200 focus:outline-none focus-visible:border-cyan',
                selected ? 'border-red/70' : 'border-line/80 hover:border-edge',
              )}
            >
              <div className="relative aspect-[4/5] overflow-hidden">
                <DriverImage
                  driver={d}
                  className="absolute inset-0 h-full w-full"
                  imgClassName="transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: `linear-gradient(180deg, ${d.color}10 0%, transparent 30%, rgb(var(--photo-scrim) / 0.10) 55%, rgb(var(--photo-scrim) / 0.94) 100%)`,
                  }}
                />
                <span
                  className="pointer-events-none absolute right-2 top-2 font-display text-[52px] font-bold leading-[0.82] tracking-[-0.05em] text-white md:text-[58px]"
                  style={{ textShadow: '0 2px 18px rgba(0,0,0,0.72)' }}
                  aria-label={tr(`Car number ${d.number}`, `车号 ${d.number}`)}
                >
                  {d.number}
                </span>
                <span className="pointer-events-none absolute right-2.5 top-[60px] font-mono text-[11px] tracking-[0.22em] text-white/70 md:top-[66px]">
                  {d.code}
                </span>
                <div className="absolute left-2 top-2 flex items-center gap-1.5">
                  <span className="border border-white/15 bg-base/70 px-1.5 py-[2px] font-mono text-[13px] tracking-[0.08em] text-ink backdrop-blur-sm">
                    <span className="mr-1">{flag(d.countryCode)}</span>
                    {d.countryCode}
                  </span>
                  {selected && (
                    <span className="border border-red/60 bg-red/90 px-1.5 py-[2px] font-mono text-[12px] tracking-[0.12em] text-white">
                      {tr('SELECTED', '已选')}
                    </span>
                  )}
                </div>
                <div className="absolute inset-x-0 bottom-0 p-3">
                  <h3 className="truncate font-display text-[21px] font-semibold leading-none tracking-[0.02em] text-white md:text-[23px]">
                    {d.lastName}
                  </h3>
                  <div className="mt-1 font-mono text-[12px] tracking-[0.1em] text-white/75">
                    {d.firstName} · {lang === 'zh' ? ARCHETYPE_ZH[d.archetype] ?? d.archetypeLabel : d.archetypeLabel}
                  </div>
                </div>
              </div>
              <div className="space-y-2 border-t border-line/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-1.5 font-mono text-[12px] tracking-[0.12em] text-ink/85">
                    <span className="h-1.5 w-1.5 shrink-0" style={{ backgroundColor: d.color }} />
                    <span className="truncate">{d.teamShortName}</span>
                  </span>
                </div>
                <CardBar icon={RATING_ICONS.qualifying} label={tr('QUAL', '排位')} value={d.attributes.qualifying} color={d.color} />
                <CardBar icon={RATING_ICONS.racePace} label={tr('RACE', '正赛')} value={d.attributes.racePace} color={d.color} />
                <CardBar icon={RATING_ICONS.tyreManagement} label={tr('TYRE', '轮胎')} value={d.attributes.tyreManagement} color={d.color} />
                <div className="grid gap-1.5 pt-1 sm:flex sm:items-center sm:justify-between">
                  <span className="min-w-0 truncate font-mono text-[12px] tracking-[0.1em] text-dim">
                    P{d.standing.position} · {d.standing.points} {tr('PTS', '分')}
                  </span>
                  <div className="flex items-center justify-between gap-2 sm:justify-end">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        select(d.id)
                      }}
                      className={cx(
                        'flex-1 border px-2 py-1.5 font-mono text-[12px] tracking-[0.12em] transition-colors sm:flex-none sm:py-1',
                        selected
                          ? 'border-red/50 bg-red/10 text-red'
                          : 'border-edge text-mute hover:border-cyan hover:text-cyan',
                      )}
                    >
                      {selected ? tr('Selected', '已选择') : tr('Select', '选择')}
                    </button>
                    <ChevronRight
                      size={13}
                      className="hidden text-dim transition-colors group-hover:text-ink sm:block"
                      aria-hidden
                    />
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-line bg-surface/30 px-4 py-3">
        <div className="flex items-center gap-2 font-mono text-[13px] tracking-[0.12em] text-mute">
          <Info size={12} className="shrink-0 text-cyan" />
          {tr('2025 field · 20 cars', '2025 阵容 · 20 辆')}
          <InfoTip
            label={tr('Squad notes', '阵容说明')}
            text={tr(
              'Doohan raced rounds 1–6, Colapinto rounds 7–24. The simulator uses the final-round 20-car grid and swaps the Alpine seat if Doohan is selected.',
              'Doohan 参加第 1–6 站，Colapinto 参加第 7–24 站。模拟采用赛季末 20 辆赛车阵容；若选择 Doohan，则 Alpine 席位由他替代 Colapinto。',
            )}
          />
        </div>
        <Btn to="/sources" variant="ghost" className="btn-sm">
          {tr('Rating methodology', '评级方法')} <ExternalLink size={11} />
        </Btn>
      </div>

      <AnimatePresence>
        {detailDriver && (
          <DriverDetail
            key={detailDriver.id}
            driver={detailDriver}
            active={detailDriver.id === driverId}
            onClose={() => setDetailId(null)}
            onSelect={() => select(detailDriver.id)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

function RatingRow({
  icon: Icon,
  basis,
  label,
  basisZh,
  color,
}: {
  icon: RatingIconComponent
  basis: RatingBasis
  label: string
  basisZh: string
  color: string
}) {
  const { lang, tr } = useI18n()
  const estimated = basis.estimated || basis.confidence === 'none'
  const basisText =
    estimated && basis.confidence === 'none'
      ? tr(
          'Insufficient wet running — field-median assumption, not a measured rating.',
          RATING_BASIS_ESTIMATED_ZH,
        )
      : lang === 'zh'
        ? basisZh
        : basis.basis
  return (
    <div className="border-t border-line/60 py-3 first:border-t-0">
      <div className="flex items-center gap-2">
        <span className="flex w-[116px] shrink-0 items-center gap-1.5 font-mono text-[13px] tracking-[0.1em] text-mute">
          <Icon size={12} className="shrink-0 text-dim" />
          {label}
          <InfoTip label={tr('Rating basis', '评级依据')} text={basisText} />
        </span>
        <div className="h-[3px] flex-1 bg-line">
          <div className="h-[3px]" style={{ width: `${basis.value}%`, backgroundColor: color }} />
        </div>
        <span className="w-7 text-right font-mono text-[14px] tabular-nums text-ink">
          {basis.value}
        </span>
        <Tag tone={estimated ? 'amber' : confidenceTone(basis.confidence)} className="w-[52px] justify-center !px-1 !text-[11px]">
          {estimated ? tr('EST', '估计') : lang === 'zh' ? CONFIDENCE_ZH[basis.confidence] : basis.confidence.toUpperCase()}
        </Tag>
      </div>
    </div>
  )
}

function StatCell({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="border-l border-t border-line/60 px-3 py-2 first:border-l-0">
      <div className="font-mono text-[12px] tracking-[0.14em] text-mute">{label}</div>
      <div className="mt-0.5 font-display text-[20px] font-semibold leading-none text-ink">{value}</div>
    </div>
  )
}

function DriverDetail({
  driver,
  active,
  onClose,
  onSelect,
}: {
  driver: Driver
  active: boolean
  onClose: () => void
  onSelect: () => void
}) {
  const { lang, tr } = useI18n()
  const rating = getDriverRating(driver.id)
  const season = getDriverSeason(driver.id)
  const credit = getImageCredit(driver.portraitCreditId)

  const radarData = useMemo(() => {
    if (!rating) return []
    return RATING_KEYS.map((key) => ({
      axis: tr(...RATING_SHORT[key]),
      value: rating.ratings[key].value,
    }))
  }, [rating, tr])

  const raw = rating?.raw ?? {}
  const metrics = [
    {
      label: tr('Teammate quali gap', '队友排位差距'),
      value: typeof raw.teammateQualiGapPct === 'number' ? `${raw.teammateQualiGapPct > 0 ? '+' : ''}${raw.teammateQualiGapPct.toFixed(3)}%` : '—',
    },
    {
      label: tr('Teammate race gap', '队友正赛差距'),
      value: typeof raw.teammatePaceGapPct === 'number' ? `${raw.teammatePaceGapPct > 0 ? '+' : ''}${raw.teammatePaceGapPct.toFixed(3)}%` : '—',
    },
    {
      label: tr('Overtakes / race', '场均超车'),
      value: typeof raw.overtakesPerRace === 'number' ? raw.overtakesPerRace.toFixed(1) : '—',
    },
    {
      label: tr('Wet delta', '雨战差值'),
      value: typeof raw.wetDeltaPct === 'number' ? `${raw.wetDeltaPct > 0 ? '+' : ''}${raw.wetDeltaPct.toFixed(2)}%` : '—',
    },
  ]
  const showWetNote = rating?.ratings.wetSkill.confidence === 'none'

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-base/80 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={`${driver.name} details`}
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 16 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        className="relative max-h-[92vh] w-full max-w-[1000px] overflow-y-auto border border-line bg-panel shadow-2xl no-scrollbar"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center border border-line bg-base/80 text-mute transition-colors hover:border-red hover:text-ink"
          aria-label={tr('Close', '关闭')}
        >
          <X size={15} />
        </button>

        <div className="grid md:grid-cols-[280px_minmax(0,1fr)]">
          <div className="relative border-b border-line md:border-b-0 md:border-r">
            <div className="relative aspect-[4/5] md:aspect-auto md:h-full md:min-h-[420px]">
              <DriverImage driver={driver} className="absolute inset-0 h-full w-full" eager />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background: `linear-gradient(180deg, transparent 35%, rgb(var(--photo-scrim) / 0.82) 100%)`,
                }}
              />
              <div className="absolute left-4 top-4 flex items-center gap-2">
                <span className="border border-white/15 bg-base/75 px-2 py-1 font-mono text-[13px] tracking-[0.1em] text-ink backdrop-blur-sm">
                  {flag(driver.countryCode)} {driver.countryCode}
                </span>
              </div>
              <div className="pointer-events-none absolute right-4 top-3 text-right">
                <div
                  className="font-display text-[60px] font-bold leading-[0.82] tracking-[-0.05em] text-white"
                  style={{ textShadow: '0 2px 20px rgba(0,0,0,0.75)' }}
                >
                  {driver.number}
                </div>
                <div className="mt-1 font-mono text-[11px] tracking-[0.24em] text-white/70">{driver.code}</div>
              </div>
              <div className="absolute inset-x-0 bottom-0 p-4">
                <div className="font-mono text-[13px] tracking-[0.18em] text-white/75">
                  {driver.team}
                </div>
                <h2 className="mt-1 font-display text-3xl font-semibold leading-none tracking-[0.02em] text-white">
                  {driver.firstName} {driver.lastName}
                </h2>
                <div className="mt-2 flex items-center gap-2 font-mono text-[13px] tracking-[0.12em] text-white/80">
                  <span className="h-1.5 w-1.5" style={{ backgroundColor: driver.color }} />
                  {driver.standing.season} · P{driver.standing.position} · {driver.standing.points}{' '}
                  {tr('PTS', '分')}
                </div>
              </div>
            </div>
            {driver.teamStints.length > 1 && (
              <div className="border-t border-line p-3">
                <div className="font-mono text-[12px] tracking-[0.14em] text-mute">
                  {tr('2025 team stints', '2025 赛季车队')}
                </div>
                <div className="mt-1.5 space-y-1">
                  {driver.teamStints.map((stint) => (
                    <div key={`${stint.teamId}-${stint.fromRound}`} className="flex items-center justify-between font-mono text-[13px] text-ink">
                      <span className="flex items-center gap-1.5">
                        <span className="h-1 w-1" style={{ backgroundColor: stint.color }} />
                        {stint.teamName}
                      </span>
                      <span className="text-mute">
                        R{stint.fromRound}–{stint.toRound}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="min-w-0">
            <div className="border-b border-line p-4 pr-12">
              <div className="flex flex-wrap items-center gap-2">
                <Tag tone="red">{tr(RATINGS_META.label, 'APEX LAB — 车手估计评级')}</Tag>
                <Tag tone="mute">
                  {driver.stats.starts} {tr('STARTS', '场')} · {driver.stats.wins} {tr('WINS', '胜')}
                </Tag>
              </div>
              <div className="mt-3 grid grid-cols-4 gap-px border border-line/60 bg-line/40">
                <StatCell label={tr('Podiums', '领奖台')} value={driver.stats.podiums} />
                <StatCell label={tr('Poles', '杆位')} value={driver.stats.poles} />
                <StatCell label={tr('Fastest laps', '最快圈')} value={driver.stats.fastestLaps} />
                <StatCell label={tr('DNFs', '退赛')} value={driver.stats.dnfs} />
                <StatCell label={tr('Best finish', '最佳完赛')} value={driver.stats.bestFinish ? `P${driver.stats.bestFinish}` : '—'} />
                <StatCell label={tr('Avg finish', '平均完赛')} value={driver.stats.avgFinish?.toFixed(1) ?? '—'} />
                <StatCell label={tr('Avg grid', '平均发车')} value={driver.stats.avgGrid?.toFixed(1) ?? '—'} />
                <StatCell label={tr('Points finishes', '积分区完赛')} value={driver.stats.pointsFinishes} />
              </div>
            </div>

            <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_240px]">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-display text-[14px] font-semibold tracking-[0.12em] text-ink">
                    {tr('Estimated ratings', '估计评级')}
                  </span>
                  <span className="font-mono text-[12px] tracking-[0.12em] text-mute">
                    0–100
                  </span>
                </div>
                <div>
                  {rating
                    ? RATING_KEYS.map((key) => (
                        <RatingRow
                          key={key}
                          icon={RATING_ICONS[key]}
                          basis={rating.ratings[key]}
                          label={tr(...RATING_LABEL[key])}
                          basisZh={RATING_BASIS_ZH[key]}
                          color={driver.color}
                        />
                      ))
                    : null}
                </div>
              </div>

              <div>
                <div className="h-[220px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={radarData} outerRadius="70%">
                      <PolarGrid stroke="rgb(var(--c-line))" />
                      <PolarAngleAxis
                        dataKey="axis"
                        tick={{ fill: 'rgb(var(--c-mute))', fontSize: 11, fontFamily: 'DM Sans Variable' }}
                      />
                      <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                      <Radar
                        dataKey="value"
                        stroke={driver.color}
                        strokeWidth={2}
                        fill={driver.color}
                        fillOpacity={0.22}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  {metrics.map((m) => (
                    <div key={m.label} className="border border-line/60 p-2">
                      <div className="font-mono text-[11px] leading-tight tracking-[0.1em] text-mute">
                        {m.label}
                      </div>
                      <div className="mt-1 font-mono text-[14px] text-ink">{m.value}</div>
                    </div>
                  ))}
                </div>
                {showWetNote && (
                  <div className="mt-2 border border-amber/25 bg-amber/5 p-2 text-[13px] leading-relaxed text-amber">
                    {tr(
                      'Wet rating marked EST: not enough wet laps in 2025.',
                      '雨战评级标注 EST：2025 雨战样本不足。',
                    )}
                  </div>
                )}
              </div>
            </div>

            {season && (
              <div className="border-t border-line px-4 py-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-display text-[14px] font-semibold tracking-[0.12em] text-ink">
                    {tr('2025 results', '2025 战绩')}
                  </span>
                  <span className="font-mono text-[12px] tracking-[0.12em] text-mute">
                    {tr('ROUND · GRID → FINISH', '分站 · 发车 → 完赛')}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {season.rounds.map((r) => {
                    const dnf = r.positionText === 'R' || r.status !== 'Finished'
                    const tone = dnf
                      ? 'border-red/40 bg-red/10 text-red'
                      : r.position === 1
                        ? 'border-green/40 bg-green/10 text-green'
                        : r.position <= 3
                          ? 'border-cyan/40 bg-cyan/10 text-cyan'
                          : r.position <= 10
                            ? 'border-amber/30 bg-amber/5 text-amber'
                            : 'border-line bg-surface/60 text-mute'
                    return (
                      <span
                        key={r.round}
                        title={`R${r.round} ${r.race} · P${r.grid} → ${dnf ? r.positionText : `P${r.position}`}`}
                        className={cx('flex h-7 min-w-[27px] items-center justify-center border px-1 font-mono text-[12px]', tone)}
                      >
                        {dnf ? 'DNF' : r.position}
                      </span>
                    )
                  })}
                </div>
              </div>
            )}

            <div className="border-t border-line px-4 py-3">
              <details className="group">
                <summary className="flex cursor-pointer items-center gap-1.5 font-mono text-[13px] tracking-[0.14em] text-mute hover:text-ink">
                  <CircleDot size={10} /> {tr('Basis, samples & source', '依据、样本与来源')}
                </summary>
                <div className="mt-2 space-y-1.5 text-[13px] leading-relaxed text-mute">
                  {rating &&
                    RATING_KEYS.map((key) => (
                      <p key={key}>
                        <span className="font-mono text-[13px] text-ink">{tr(...RATING_LABEL[key])}:</span>{' '}
                        {rating.ratings[key].basis}.{' '}
                        <span className="text-dim">
                          n={rating.samples[key === 'qualifying' ? 'qualifying' : key === 'wetSkill' ? 'wetLaps' : key === 'overtaking' ? 'overtakes' : key === 'tyreManagement' ? 'stints' : 'dryLaps']}
                        </span>
                      </p>
                    ))}
                  <p className="pt-1 text-dim">
                    {tr(
                      'Sources: Jolpica F1 2025 results & qualifying; OpenF1 2025 session data. Retrieved 2026-11-30.',
                      '来源：Jolpica F1 2025 比赛结果与排位；OpenF1 2025 会话数据。获取于 2026-11-30。',
                    )}{' '}
                    <a href="#/sources" className="text-cyan hover:underline">
                      {tr('Methodology', '方法说明')}
                    </a>
                  </p>
                </div>
              </details>

              {credit && (
                <div className="mt-2 border-t border-line/60 pt-2 text-[13px] leading-relaxed text-dim">
                  <span className="font-mono tracking-[0.12em] text-mute">
                    {tr('Portrait', '肖像')}:
                  </span>{' '}
                  {lang === 'zh' ? localizeAttribution(credit.attribution) : credit.attribution}{' '}
                  <a href={credit.licenseUrl} target="_blank" rel="noreferrer" className="text-cyan hover:underline">
                    {credit.license}
                  </a>{' '}
                  ·{' '}
                  <a href={credit.originalSourceUrl} target="_blank" rel="noreferrer" className="text-cyan hover:underline">
                    {tr('source file', '来源文件')} <ExternalLink size={8} className="inline" />
                  </a>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span
                      className={
                        credit.verificationStatus === 'verified-2025'
                          ? 'border border-green/40 bg-green/10 px-1.5 py-[1px] font-mono text-[11px] tracking-[0.1em] text-green'
                          : 'border border-amber/40 bg-amber/10 px-1.5 py-[1px] font-mono text-[11px] tracking-[0.1em] text-amber'
                      }
                    >
                      {credit.verificationStatus === 'verified-2025'
                        ? tr('VERIFIED 2025', '2025 定妆照')
                        : tr('ARCHIVE PHOTO', '档案照')}
                    </span>
                    <span className="font-mono text-[12px] tracking-[0.06em] text-dim">
                      {credit.seasonAtCapture ?? '—'} · {credit.teamAtCapture ?? '—'}
                    </span>
                    <InfoTip
                      label={tr('Portrait status', '定妆照状态')}
                      text={[
                        tr(credit.context?.en ?? '', credit.context?.zh ?? ''),
                        tr(
                          'Official F1/team portraits are not licensed for redistribution in this project. This licensed photo is used with the deviation labelled.',
                          '本项目未取得 F1 官方或车队定妆照的再分发授权；此处使用授权编辑照片，并标注其与本季定妆标准的差异。',
                        ),
                      ]
                        .filter(Boolean)
                        .join(' — ')}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-line bg-panel/95 p-4 backdrop-blur">
              <div className="font-mono text-[13px] tracking-[0.12em] text-mute">
                {tr('Set as your driver', '设为主赛车手')}
              </div>
              <div className="flex items-center gap-2">
                <Btn to="/sources" variant="ghost" className="btn-sm">
                  {tr('Sources', '来源')}
                </Btn>
                <Btn onClick={onSelect} className="btn-sm" disabled={active}>
                  {active ? tr('Selected', '已选择') : tr('Select driver', '选择车手')}
                  {!active && <Check size={12} />}
                </Btn>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}
