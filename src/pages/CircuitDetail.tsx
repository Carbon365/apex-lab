import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ArrowUpRight, Gauge, Layers } from 'lucide-react'
import { Btn, InfoTip, Panel, Tag } from '../components/ui'
import { TrackMap } from '../components/TrackMap'
import {
  CircuitIcon,
  FlagIcon,
  StreetCircuitIcon,
  TyreCompoundIcon,
} from '../components/icons'
import { SketchCircle, SketchUnderline } from '../components/Sketch'
import { CIRCUITS, getCircuit } from '../data/circuits'
import { CIRCUIT_ARCHIVE } from '../data/circuitHistory'
import { useGameStore } from '../store/useGameStore'
import { balanceModifier, deriveCar } from '../engine/carModel'
import { buildSpeedProfile, getSegmentRanges } from '../engine/physics'
import { TYRE_SPECS, SEGMENT_META } from '../engine/constants'
import { getTrackGeometry } from '../engine/trackGeometry'
import { formatRaceTime } from '../engine/raceEngine'
import {
  bestPresetFor,
  cornerCount,
  drsZones,
  flagEmoji,
  formatLength,
  needLabel,
  presetName,
  sectorSummaries,
  segmentFraction,
  topNeeds,
} from '../engine/circuitInsights'
import {
  circuitCountry,
  circuitDescription,
  circuitName,
  tyreName,
  useI18n,
} from '../i18n'
import type { Circuit } from '../types'
import type { SpeedProfile as EngineSpeedProfile } from '../engine/physics'

const CHARACTER_LABELS: Record<string, { en: string; zh: string }> = {
  downforce: { en: 'Downforce demand', zh: '下压力需求' },
  power: { en: 'Power sensitivity', zh: '功率敏感度' },
  braking: { en: 'Braking severity', zh: '刹车强度' },
  traction: { en: 'Traction demand', zh: '牵引需求' },
  tyreStress: { en: 'Tyre stress', zh: '轮胎压力' },
}

const SEGMENT_ZH: Record<string, string> = {
  straight: '直道',
  braking: '刹车区',
  slow: '慢弯',
  medium: '中速弯',
  fast: '高速弯',
}

function SpeedTrace({
  circuit,
  profile,
}: {
  circuit: Circuit
  profile: EngineSpeedProfile
}) {
  const W = 1000
  const H = 240
  const L = 46
  const R = 14
  const T = 20
  const B = 30
  const maxKmh = 360
  const ranges = useMemo(() => getSegmentRanges(circuit), [circuit])

  const pts = useMemo(() => {
    const n = 260
    const out: string[] = []
    for (let i = 0; i <= n; i++) {
      const f = i / n
      const idx = Math.min(profile.count - 1, Math.floor(f * profile.count))
      const kmh = profile.v[idx] * 3.6
      const x = L + f * (W - L - R)
      const y = T + (1 - Math.min(kmh, maxKmh) / maxKmh) * (H - T - B)
      out.push(`${x.toFixed(1)},${y.toFixed(1)}`)
    }
    return out.join(' ')
  }, [profile])

  const braking = useMemo(
    () =>
      circuit.segments
        .map((seg, i) => ({ seg, range: ranges[i] }))
        .filter(({ seg }) => seg.type === 'braking')
        .map(({ range }) => ({
          x: L + (range.start / circuit.lapLength) * (W - L - R),
          w: Math.max(3, ((range.end - range.start) / circuit.lapLength) * (W - L - R)),
        })),
    [circuit, ranges],
  )

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" role="img" aria-label="Modelled speed trace">
      {[100, 200, 300].map((v) => {
        const y = T + (1 - v / maxKmh) * (H - T - B)
        return (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y} y2={y} stroke="rgb(var(--c-line))" strokeDasharray="2 5" />
            <text x={L - 8} y={y + 3} textAnchor="end" fontSize="10" fill="rgb(var(--c-dim))">
              {v}
            </text>
          </g>
        )
      })}
      {braking.map((b, i) => (
        <rect
          key={i}
          x={b.x}
          y={T}
          width={b.w}
          height={H - T - B}
          fill="rgb(var(--c-red))"
          opacity="0.1"
        />
      ))}
      <polyline points={pts} fill="none" stroke="rgb(var(--c-cyan))" strokeWidth="2" strokeLinejoin="round" />
      <line x1={L} x2={W - R} y1={H - B} y2={H - B} stroke="rgb(var(--c-edge))" />
      {[0, 0.25, 0.5, 0.75, 1].map((f) => (
        <text
          key={f}
          x={L + f * (W - L - R)}
          y={H - 10}
          textAnchor={f === 0 ? 'start' : f === 1 ? 'end' : 'middle'}
          fontSize="10"
          fill="rgb(var(--c-dim))"
        >
          {(circuit.lapLength * f / 1000).toFixed(2)} KM
        </text>
      ))}
      <text x={W - R} y={T + 10} textAnchor="end" fontSize="10" fill="rgb(var(--c-red))">
        BRAKING
      </text>
    </svg>
  )
}

export default function CircuitDetail() {
  const { id } = useParams()
  const { lang, tr } = useI18n()
  const setCircuit = useGameStore((s) => s.setCircuit)
  const circuit = getCircuit(id ?? '')
  const exists = CIRCUITS.some((c) => c.id === circuit.id)

  const data = useMemo(() => {
    const geometry = getTrackGeometry(circuit)
    const ranges = getSegmentRanges(circuit)
    const overlays = circuit.segments
      .map((seg, i) => {
        const range = ranges[i]
        const f0 = (range.start / circuit.lapLength) * geometry.totalLength
        const f1 = (range.end / circuit.lapLength) * geometry.totalLength
        const pts = geometry.samples.filter((p) => p.dist >= f0 - 0.5 && p.dist <= f1 + 0.5)
        return {
          id: seg.id,
          color: SEGMENT_META[seg.type].color,
          points: pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '),
        }
      })
      .filter((o) => o.points.split(' ').length > 1)

    const landmarks = circuit.landmarks
      .map((l) => {
        const frac = segmentFraction(circuit, l.segmentId)
        if (frac === null) return null
        return { ...l, ...geometry.at(frac) }
      })
      .filter((l): l is NonNullable<typeof l> => l !== null)

    const zones = drsZones(circuit)
      .map((seg) => {
        const idx = circuit.segments.findIndex((s) => s.id === seg.id)
        const range = ranges[idx]
        const f0 = (range.start / circuit.lapLength) * geometry.totalLength
        const f1 = (range.end / circuit.lapLength) * geometry.totalLength
        const pts = geometry.samples.filter((p) => p.dist >= f0 && p.dist <= f1)
        const mid = geometry.at((range.start + range.end) / 2 / circuit.lapLength)
        return {
          id: seg.id,
          points: pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '),
          mid,
          length: range.end - range.start,
        }
      })
      .filter((z) => z.points.split(' ').length > 3)

    return { overlays, landmarks, zones, geometry }
  }, [circuit])

  const best = useMemo(() => bestPresetFor(circuit), [circuit])
  const needs = topNeeds(circuit, 2)
  const archive = CIRCUIT_ARCHIVE[circuit.id]
  const sectors = useMemo(() => sectorSummaries(circuit), [circuit])
  const profile = useMemo(() => {
    const perf = deriveCar(best.setup, 0)
    const mu = perf.muBase * TYRE_SPECS[best.setup.tyreCompound].grip * balanceModifier(circuit, best.setup)
    return buildSpeedProfile(circuit, perf, mu)
  }, [best, circuit])

  const sectorMarks = [1 / 3, 2 / 3].map((f, i) => ({ f, ...data.geometry.at(f), label: `S${i + 2}` }))
  const topSpeedKmh = Math.round(profile.topSpeed * 3.6)

  if (!exists && id) {
    return (
      <div className="mx-auto max-w-[1500px] px-5 py-20 lg:px-8">
        <p className="text-mute">{tr('Circuit not found.', '未找到该赛道。')}</p>
        <Btn to="/circuits" variant="dark" className="mt-4">
          <ArrowLeft size={14} /> {tr('Back to circuits', '返回赛道实验室')}
        </Btn>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-[1500px] px-5 pb-20 pt-8 lg:px-8">
      <Link
        to="/circuits"
        className="group inline-flex items-center gap-1.5 font-mono text-[12px] tracking-[0.14em] text-mute transition-colors hover:text-ink"
      >
        <ArrowLeft size={12} className="transition-transform group-hover:-translate-x-0.5" />
        {tr('CIRCUIT LIBRARY', '赛道档案')}
      </Link>

      <div className="mt-4 flex flex-col gap-5 border-b border-line pb-7 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[18px] leading-none">{flagEmoji(circuit.flag)}</span>
            <span className="font-mono text-[12px] tracking-[0.14em] text-mute">
              {circuitCountry(circuit, lang)}
            </span>
            <Tag tone="mute">
              {circuit.type === 'street' ? (
                <StreetCircuitIcon size={12} />
              ) : (
                <CircuitIcon size={12} />
              )}
              {tr(circuit.type === 'street' ? 'STREET' : 'PERMANENT', circuit.type === 'street' ? '街道赛道' : '永久赛道')}
            </Tag>
            <Tag tone="red">{tr('TARGET CIRCUIT', '目标赛道')}</Tag>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <h1 className="font-display text-[40px] font-semibold leading-none tracking-[0.01em] text-ink md:text-[48px]">
              {circuitName(circuit, lang)}
            </h1>
            <InfoTip
              label={tr('Circuit profile', '赛道简介')}
              text={circuitDescription(circuit, lang)}
              className="mt-2"
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 font-mono text-[12px] tracking-[0.1em] text-dim">
            <span>{tr('SIMPLIFIED OUTLINE · NOT TO SCALE', '简化轮廓 · 非等比')}</span>
            <span>{circuit.segments.length} {tr('SEGMENTS', '分段')}</span>
            <span>{circuit.landmarks.length} {tr('LANDMARKS', '地标')}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-4">
          <div className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-[12px] border border-line bg-surface/60 px-4 py-3 sm:grid-cols-4">
            {[
              { k: tr('LENGTH', '长度'), v: formatLength(circuit.lapLength) },
              { k: tr('CORNERS', '弯角'), v: String(cornerCount(circuit)) },
              { k: tr('FULL RACE', '正赛'), v: `${circuit.lapsFull} ${tr('LAPS', '圈')}` },
              { k: tr('PIT LOSS', '进站损失'), v: `${circuit.pitLoss} S` },
            ].map((s) => (
              <div key={s.k}>
                <div className="font-mono text-[11px] tracking-[0.14em] text-dim">{s.k}</div>
                <div className="mt-1 font-mono text-[14px] text-ink">{s.v}</div>
              </div>
            ))}
          </div>
          <Btn
            to="/setup?step=4"
            className="btn-sm"
            onClick={() => setCircuit(circuit.id)}
          >
            <FlagIcon size={13} /> {tr('Race here', '在此比赛')}
          </Btn>
        </div>
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <Panel className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
              <div className="flex items-center gap-2">
                <Layers size={13} className="text-red" />
                <span className="font-display text-[14px] font-semibold tracking-[0.12em] text-ink">
                  {tr('Full map', '完整赛道图')}
                </span>
                <span className="font-mono text-[11px] tracking-[0.12em] text-dim">
                  {tr('SECTORS + DRS INFERENCE', '分段 + DRS 推导')}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {(['straight', 'braking', 'slow', 'medium', 'fast'] as const).map((type) => (
                  <span key={type} className="flex items-center gap-1.5 font-mono text-[11px] tracking-[0.08em] text-mute">
                    <span className="h-[2px] w-4" style={{ backgroundColor: SEGMENT_META[type].color }} />
                    {tr(SEGMENT_META[type].label, SEGMENT_ZH[type])}
                  </span>
                ))}
              </div>
            </div>
            <div className="relative h-[420px] grid-bg bg-base/30 sm:h-[500px]">
              <div className="scanlines absolute inset-0 opacity-20" />
              <TrackMap circuit={circuit} pad={44} weight={1} showGrid={false} showPit>
                {data.overlays.map((o) => (
                  <polyline
                    key={o.id}
                    points={o.points}
                    fill="none"
                    stroke={o.color}
                    strokeWidth="5.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.8"
                  />
                ))}
                {data.zones.map((z) => (
                  <g key={z.id}>
                    <polyline
                      points={z.points}
                      fill="none"
                      stroke="rgb(var(--c-cyan))"
                      strokeWidth="3.2"
                      strokeDasharray="7 6"
                      strokeLinecap="round"
                      opacity="0.9"
                    />
                    <g transform={`translate(${z.mid.x} ${z.mid.y})`}>
                      <rect x="-19" y="-9" width="38" height="17" rx="4" fill="var(--marker-bg)" stroke="rgb(var(--c-cyan))" strokeWidth="0.9" />
                      <text y="3.4" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="rgb(var(--c-cyan))" fontFamily="'DM Sans Variable', sans-serif" letterSpacing="0.08em">
                        DRS?
                      </text>
                    </g>
                  </g>
                ))}
                {sectorMarks.map((m) => (
                  <g key={m.label} transform={`translate(${m.x} ${m.y})`}>
                    <circle r="12" fill="rgb(var(--c-base))" stroke="rgb(var(--c-ink))" strokeOpacity="0.55" strokeWidth="1.2" />
                    <text
                      y="3.2"
                      textAnchor="middle"
                      fontFamily="'DM Sans Variable', sans-serif"
                      fontSize="8"
                      fontWeight="600"
                      fill="rgb(var(--c-ink))"
                    >
                      {m.label}
                    </text>
                  </g>
                ))}
                {data.landmarks.map((l, i) => (
                  <g key={l.name} transform={`translate(${l.x} ${l.y})`}>
                    <circle r="10" fill="rgb(var(--c-red))" opacity="0.92" />
                    <text
                      y="3"
                      textAnchor="middle"
                      fontFamily="'DM Sans Variable', sans-serif"
                      fontSize="7.5"
                      fontWeight="600"
                      fill="#fff"
                    >
                      {i + 1}
                    </text>
                  </g>
                ))}
              </TrackMap>

              <div className="pointer-events-none absolute left-4 top-4 rounded-[8px] border border-line bg-base/85 px-2.5 py-1.5 font-mono text-[11px] tracking-[0.12em] text-mute backdrop-blur-sm">
                {tr('SECTORS', '分段')} S1 · S2 · S3
              </div>
              <div className="pointer-events-none absolute bottom-4 left-4 rounded-[8px] border border-line bg-base/85 px-2.5 py-1.5 font-mono text-[11px] tracking-[0.1em] text-dim backdrop-blur-sm">
                <span className="block">
                  {tr('DRS? = straight-length inference, not official', 'DRS? = 直道长度推导，非官方')}
                </span>
                <span className="block text-dim/80">
                  {tr('Pit lane = schematic, not survey data', '维修区 = 示意布局，非实测位置')}
                </span>
              </div>
              <div className="pointer-events-none absolute bottom-4 right-4 text-right font-mono text-[11px] tracking-[0.1em] text-dim">
                {circuit.layoutNote}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line px-4 py-3">
              <span className="font-mono text-[11px] tracking-[0.16em] text-red">{tr('LANDMARKS', '地标')}</span>
              {data.landmarks.map((l, i) => (
                <span key={l.name} className="flex items-center gap-1.5 font-mono text-[11px] tracking-[0.06em] text-mute">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-red/90 text-[10px] font-semibold text-white">
                    {i + 1}
                  </span>
                  {l.name}
                </span>
              ))}
            </div>
          </Panel>

          <Panel className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
              <div className="flex items-center gap-2">
                <Gauge size={13} className="text-cyan" />
                <span className="font-display text-[14px] font-semibold tracking-[0.12em] text-ink">
                  {tr('Speed & braking', '速度与刹车')}
                </span>
                <InfoTip
                  label={tr('Speed trace', '速度剖面')}
                  text={tr(
                    'Modelled with the recommended package and a fresh tyre. Shaded bands are braking segments.',
                    '使用推荐套件与全新轮胎的模型速度剖面。红色阴影为刹车分段。',
                  )}
                />
              </div>
              <span className="font-mono text-[11px] tracking-[0.12em] text-dim">
                {tr('TOP', '极速')} {topSpeedKmh} KM/H · {tr('SIMULATED', '模拟')}
              </span>
            </div>
            <div className="h-[250px] px-2 py-2">
              <SpeedTrace circuit={circuit} profile={profile} />
            </div>
          </Panel>

          <div className="grid gap-4 md:grid-cols-3">
            {sectors.map((s) => (
              <Panel key={s.id} className="p-4">
                <div className="flex items-center justify-between">
                  <span className="font-brand text-[24px] leading-none text-ink">{s.id}</span>
                  <span className="font-mono text-[11px] tracking-[0.1em] text-dim">
                    {formatLength(s.length)}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div>
                    <div className="font-mono text-[10px] tracking-[0.12em] text-dim">{tr('CORNERS', '弯角')}</div>
                    <div className="font-mono text-[14px] text-ink">{s.corners}</div>
                  </div>
                  <div>
                    <div className="font-mono text-[10px] tracking-[0.12em] text-dim">{tr('FAST', '高速段')}</div>
                    <div className="font-mono text-[14px] text-cyan">{Math.round(s.fastShare * 100)}%</div>
                  </div>
                </div>
                <div className="mt-3 h-[3px] overflow-hidden rounded-full bg-line">
                  <div className="h-full bg-cyan/60" style={{ width: `${Math.round(s.fastShare * 100)}%` }} />
                </div>
              </Panel>
            ))}
          </div>
          <p className="font-note text-[19px] leading-snug text-mute">
            {tr(
              'Sector splits are equal thirds of the modelled lap — official timing lines are not modelled.',
              '分段为模型圈长的三等分，并非官方计时线。',
            )}
          </p>
        </div>

        <div className="min-w-0 space-y-4">
          <Panel className="p-5">
            <div className="flex items-center justify-between">
              <span className="tech-label">{tr('Performance needs', '性能需求')}</span>
              <Tag tone="cyan">{tr('MODEL INDEX', '模型指数')}</Tag>
            </div>
            <div className="mt-4 space-y-3">
              {(Object.keys(CHARACTER_LABELS) as Array<keyof Circuit['character']>).map((key) => {
                const value = circuit.character[key]
                return (
                  <div key={key}>
                    <div className="mb-1 flex justify-between font-mono text-[12px] tracking-[0.06em]">
                      <span className="text-mute">{tr(CHARACTER_LABELS[key].en, CHARACTER_LABELS[key].zh)}</span>
                      <span className="tabular-nums text-ink">{value}</span>
                    </div>
                    <div className="h-[3px] overflow-hidden rounded-full bg-line">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${value}%`,
                          backgroundColor:
                            value > 85 ? 'rgb(var(--c-red))' : value > 60 ? 'rgb(var(--c-amber))' : 'rgb(var(--c-cyan))',
                        }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="mt-4 border-t border-line pt-3">
              <p className="font-note text-[21px] leading-none text-ink/75">
                {tr('Priorities:', '优先项：')}{' '}
                <SketchCircle>
                  {needs.map(([key]) => needLabel(key, lang)).join(' / ')}
                </SketchCircle>
              </p>
            </div>
          </Panel>

          <Panel className="p-5">
            <div className="flex items-center justify-between">
              <span className="tech-label">{tr('Circuit archive', '赛道档案')}</span>
              <Tag tone="mute">{tr('PUBLIC RECORDS', '公开档案')}</Tag>
            </div>
            {archive ? (
              <div className="mt-4 space-y-3">
                <div className="flex items-baseline justify-between gap-4 border-b border-line/70 pb-2.5">
                  <span className="font-mono text-[12px] tracking-[0.1em] text-mute">{tr('Opened', '启用')}</span>
                  <span className="font-mono text-[18px] text-ink">{archive.opened}</span>
                </div>
                <div className="flex items-baseline justify-between gap-4 border-b border-line/70 pb-2.5">
                  <span className="font-mono text-[12px] tracking-[0.1em] text-mute">{tr('First F1 round', 'F1 首站')}</span>
                  <span className="font-mono text-[18px] text-ink">{archive.firstF1}</span>
                </div>
                <p className="text-[14px] leading-relaxed text-mute">
                  {tr(archive.landmarkEn, archive.landmarkZh)}
                </p>
              </div>
            ) : null}
            <p className="mt-4 font-note text-[18px] leading-snug text-dim">
              {tr('Dates reference public circuit archives.', '日期参考公开赛道档案。')}
            </p>
          </Panel>

          <Panel className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <span className="tech-label">{tr('Recommended package', '推荐套件')}</span>
              <span className="font-mono text-[11px] tracking-[0.1em] text-green">
                {tr('EST.', '预计')} {formatRaceTime(best.lap)}
              </span>
            </div>
            <div className="p-5">
              <div className="flex items-center gap-3">
                <TyreCompoundIcon compound={best.setup.tyreCompound} size={30} />
                <div>
                  <div className="font-display text-[22px] font-semibold leading-none text-ink">
                    {presetName(best.id, lang)}
                  </div>
                  <div className="mt-1 font-mono text-[11px] tracking-[0.12em] text-mute">
                    {tyreName(best.setup.tyreCompound, lang)} · {tr('FRESH', '全新')}
                  </div>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {[
                  { k: 'FW', v: best.setup.frontWing },
                  { k: 'RW', v: best.setup.rearWing },
                  { k: 'PU', v: best.setup.powerUnit },
                ].map((s) => (
                  <div key={s.k} className="rounded-[8px] border border-line bg-base/40 px-2 py-1.5 text-center">
                    <div className="font-mono text-[10px] tracking-[0.14em] text-dim">{s.k}</div>
                    <div className="font-mono text-[15px] text-ink">{s.v}</div>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-[14px] leading-relaxed text-mute">
                {tr(
                  needs[0][0] === 'downforce'
                    ? 'Downforce is the dominant demand; start with more wing, then trim drag on the longest straight.'
                    : needs[0][0] === 'power'
                      ? 'Straight-line speed dominates; start low-drag and protect the braking entries.'
                      : 'Balance the car across mixed corners; favour traction and stable braking.',
                  needs[0][0] === 'downforce'
                    ? '下压力是主导需求：先加翼片，再为最长直道削减阻力。'
                    : needs[0][0] === 'power'
                      ? '直线速度主导：从低阻力开始，同时守住刹车入弯。'
                      : '均衡通过混合弯道：优先牵引与稳定制动。',
                )}
              </p>
              <div className="mt-3 font-note text-[20px] leading-none text-ink/70">
                <span className="relative">
                  {circuit.idealBalance >= 0
                    ? tr('A touch more front wing.', '前翼再多半档。')
                    : tr('Trim the front, free the straight.', '收一点前翼，放开直道。')}
                  <SketchUnderline className="absolute -bottom-1.5 left-0 text-red/70" />
                </span>
              </div>
              <div className="mt-5 flex gap-2 border-t border-line pt-4">
                <Btn to="/garage" variant="dark" className="btn-sm flex-1">
                  <Gauge size={13} /> {tr('Garage', '车库')}
                </Btn>
                <Btn
                  to="/setup?step=4"
                  className="btn-sm flex-1"
                  onClick={() => setCircuit(circuit.id)}
                >
                  <FlagIcon size={13} /> {tr('Race here', '在此比赛')}
                </Btn>
              </div>
            </div>
          </Panel>

          <Link
            to="/what-if"
            className="group flex items-center justify-between gap-3 rounded-[12px] border border-line bg-surface/40 px-4 py-3 font-mono text-[12px] tracking-[0.1em] text-mute transition-colors hover:border-edge hover:text-ink"
          >
            <span>{tr('Compare this circuit in What If', '在假设实验中对比赛道')}</span>
            <ArrowRight size={12} className="text-cyan transition-transform group-hover:translate-x-0.5" />
          </Link>

          <div className="flex items-center justify-between px-1">
            <span className="font-note text-[18px] text-dim">{tr('Back to the library', '回到赛道档案')}</span>
            <Link
              to="/circuits"
              className="flex items-center gap-1 font-mono text-[11px] tracking-[0.12em] text-mute transition-colors hover:text-ink"
            >
              {tr('ALL CIRCUITS', '全部赛道')} <ArrowUpRight size={12} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
