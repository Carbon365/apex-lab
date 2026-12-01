import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { SectionHead, Tag, cx } from '../components/ui'
import { TrackMap } from '../components/TrackMap'
import { CircuitIcon, StreetCircuitIcon } from '../components/icons'
import { SketchArrow } from '../components/Sketch'
import { CIRCUITS } from '../data/circuits'
import { useGameStore } from '../store/useGameStore'
import {
  bestPresetFor,
  cornerCount,
  fastShare,
  flagEmoji,
  formatLength,
  modelLength,
  topNeeds,
  needLabel,
} from '../engine/circuitInsights'
import { formatRaceTime } from '../engine/raceEngine'
import { circuitCountry, circuitName, useI18n } from '../i18n'

export default function CircuitLab() {
  const { lang, tr } = useI18n()
  const circuitId = useGameStore((s) => s.circuitId)
  const setCircuit = useGameStore((s) => s.setCircuit)

  return (
    <div className="mx-auto w-full max-w-[1500px] px-5 pb-20 pt-10 lg:px-8">
      <SectionHead
        index="03"
        eyebrow={tr('CIRCUIT LIBRARY', '赛道档案')}
        title={tr('Circuit Laboratory', '赛道实验室')}
        description={tr(
          'Hover for the model summary; open a circuit for sectors, DRS inference and setup.',
          '悬停读取模型摘要，点击进入赛道详情：分段、DRS 推导与调校建议。',
        )}
        right={
          <div className="flex flex-col items-end gap-3">
            <Tag tone="cyan">
              {CIRCUITS.length} {tr('TRACKS', '条赛道')}
            </Tag>
            <div className="flex items-center gap-2">
              <SketchArrow className="h-7 w-16 rotate-[18deg]" />
              <span className="font-note text-[20px] leading-none text-mute">
                {tr('Hover, then open.', '先悬停，再打开。')}
              </span>
            </div>
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {CIRCUITS.map((c, i) => {
          const best = bestPresetFor(c)
          const needs = topNeeds(c, 2)
          const active = c.id === circuitId
          return (
            <motion.div
              key={c.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: i * 0.045 }}
            >
              <Link
                to={`/circuits/${c.id}`}
                onClick={() => setCircuit(c.id)}
                className={cx(
                  'lift group relative block overflow-hidden rounded-[16px] border bg-surface/50 hover:bg-surface/80',
                  active ? 'border-red/50' : 'border-line hover:border-edge',
                )}
                aria-label={`${circuitName(c, lang)} — ${tr('open circuit detail', '查看赛道详情')}`}
              >
                <div className="relative h-[228px] overflow-hidden border-b border-line/70">
                  <div className="absolute inset-0 grid-bg opacity-60" />
                  <div className="absolute inset-0 scanlines opacity-20" />
                  <div className="absolute inset-3">
                    <TrackMap circuit={c} pad={30} weight={0.78} showGrid={false} />
                  </div>

                  <div className="absolute left-4 top-4 flex items-center gap-2">
                    <span className="flex h-8 items-center gap-2 rounded-[8px] border border-line bg-base/80 px-2.5 font-mono text-[13px] tracking-[0.1em] text-ink backdrop-blur-sm">
                      <span className="text-[15px] leading-none">{flagEmoji(c.flag)}</span>
                      {c.flag}
                    </span>
                    {active && <Tag tone="red">{tr('TARGET', '当前')}</Tag>}
                  </div>

                  <span className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-[8px] border border-line bg-base/80 px-2.5 py-1.5 font-mono text-[12px] tracking-[0.12em] text-mute backdrop-blur-sm">
                    {c.type === 'street' ? <StreetCircuitIcon size={13} /> : <CircuitIcon size={13} />}
                    {tr(c.type === 'street' ? 'STREET' : 'PERMANENT', c.type === 'street' ? '街道' : '永久')}
                  </span>

                  <span className="absolute bottom-3 right-4 font-mono text-[44px] font-semibold leading-none tracking-tight text-ink/[0.07]">
                    0{i + 1}
                  </span>

                  <div className="pointer-events-none absolute inset-x-3 bottom-3 translate-y-2 rounded-[12px] border border-line bg-base/95 p-3 opacity-0 shadow-[0_14px_30px_rgb(var(--shadow-rgb)/0.28)] backdrop-blur-md transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                      <div>
                        <div className="font-mono text-[11px] tracking-[0.14em] text-dim">
                          {tr('LENGTH', '长度')}
                        </div>
                        <div className="mt-0.5 font-mono text-[13px] text-ink">
                          {formatLength(c.lapLength)}
                        </div>
                      </div>
                      <div>
                        <div className="font-mono text-[11px] tracking-[0.14em] text-dim">
                          {tr('CORNERS', '弯角')}
                        </div>
                        <div className="mt-0.5 font-mono text-[13px] text-ink">{cornerCount(c)}</div>
                      </div>
                      <div>
                        <div className="font-mono text-[11px] tracking-[0.14em] text-dim">
                          {tr('FAST SHARE', '高速段')}
                        </div>
                        <div className="mt-0.5 font-mono text-[13px] text-cyan">
                          {Math.round(fastShare(c) * 100)}%
                        </div>
                      </div>
                      <div>
                        <div className="font-mono text-[11px] tracking-[0.14em] text-dim">
                          {tr('MODEL BEST', '模型最佳')}
                        </div>
                        <div className="mt-0.5 font-mono text-[13px] text-green">
                          {formatRaceTime(best.lap)}
                        </div>
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between gap-3 border-t border-line/70 pt-2">
                      <span className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] tracking-[0.08em] text-mute">
                        {needs.map(([key, value]) => (
                          <span key={key} className="rounded-[5px] border border-edge/70 px-1.5 py-[2px]">
                            {needLabel(key, lang)} {value}
                          </span>
                        ))}
                      </span>
                      <span className="flex shrink-0 items-center gap-1 text-[12px] font-medium text-red">
                        {tr('Details', '查看详情')}
                        <ArrowUpRight size={12} />
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-end justify-between gap-3 px-5 py-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="truncate font-display text-[22px] font-semibold leading-tight tracking-[0.02em] text-ink">
                        {circuitName(c, lang)}
                      </h2>
                      <span className="font-mono text-[12px] tracking-[0.14em] text-dim">{c.shortName}</span>
                    </div>
                    <div className="mt-1 truncate font-mono text-[12px] tracking-[0.1em] text-mute">
                      {circuitCountry(c, lang)}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono text-[11px] tracking-[0.14em] text-dim">
                      {tr('MODEL LAP', '模型圈长')}
                    </div>
                    <div className="mt-0.5 font-mono text-[13px] text-mute">
                      {formatLength(modelLength(c))}
                    </div>
                  </div>
                </div>
                <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] origin-left scale-x-0 bg-red transition-transform duration-300 group-hover:scale-x-100" />
              </Link>
            </motion.div>
          )
        })}
      </div>

      <p className="mt-6 font-note text-[20px] leading-snug text-mute">
        {tr(
          'Outlines are simplified from public corner sequences — not survey data. All lap times are simulated.',
          '轮廓依据公开弯角顺序简化，非测绘数据；所有圈速均为模型模拟。',
        )}
      </p>
    </div>
  )
}
