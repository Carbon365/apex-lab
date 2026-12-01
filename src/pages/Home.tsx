import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Compass, Radio } from 'lucide-react'
import { motion } from 'framer-motion'
import { Btn, Panel, Tag, cx } from '../components/ui'
import { TrackMap, CarMarker } from '../components/TrackMap'
import { StartLightsIcon } from '../components/icons'
import { getCircuit } from '../data/circuits'
import { getTrackGeometry } from '../engine/trackGeometry'
import { getDriver } from '../data/drivers'
import { tyreName, useI18n } from '../i18n'

function HeroTelemetry() {
  const { lang, tr } = useI18n()
  const circuit = useMemo(() => getCircuit('monza'), [])
  const geometry = useMemo(() => getTrackGeometry(circuit), [circuit])
  const [t, setT] = useState(0)
  const norris = getDriver('norris')
  const max = getDriver('max_verstappen')

  useEffect(() => {
    let raf = 0
    let last = 0
    const start = performance.now()
    const loop = (now: number) => {
      if (now - last > 32) {
        setT((now - start) / 1000)
        last = now
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  const lapDuration = 8
  const total = t / lapDuration
  const lap = Math.floor(total) + 12
  const p = total % 1

  const wave = (x: number) => 0.5 + 0.5 * Math.sin(x * Math.PI * 2 * 2.05 + 0.9)
  const speedAt = (x: number) =>
    178 +
    138 * wave(x) -
    58 * Math.pow(Math.max(0, Math.sin(x * Math.PI * 2 * 5.2 + 0.4)), 2)
  const rawV = Math.min(342, Math.max(86, speedAt(p)))
  const v = Math.round(rawV)
  const gear = Math.max(2, Math.min(8, Math.round(1 + (v - 80) / 34)))
  const rising = Math.cos(p * Math.PI * 2 * 2.05 + 0.9)
  const throttle = Math.round(Math.max(0, Math.min(1, 0.42 + rising * 0.62)) * 100)
  const brake = Math.round(Math.max(0, Math.min(1, -rising * 0.85 - 0.22)) * 100)

  const lapSeconds = 83.832 + (wave(p) - 0.5) * 3.4
  const lapMin = Math.floor(lapSeconds / 60)
  const lapSec = (lapSeconds % 60).toFixed(3).padStart(6, '0')

  const player = geometry.at(p)
  const rival1 = geometry.at(p + 0.031)
  const rival2 = geometry.at(p + 0.064)
  const scale = 1.1

  return (
    <Panel className="overflow-hidden bg-base/90">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5 font-mono text-[12px] tracking-[0.12em] text-mute sm:text-[13px] sm:tracking-[0.18em]">
          <span className="relative flex h-1.5 w-1.5 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping bg-red opacity-60" />
            <span className="relative inline-flex h-1.5 w-1.5 bg-red" />
          </span>
          <span className="truncate text-ink">{tr('Demo telemetry', '遥测演示')}</span>
          <span className="hidden text-dim sm:inline">/</span>
          <span className="hidden sm:inline">APX-01 · {tr('CAR', '车辆')} 04</span>
        </div>
        <div className="flex shrink-0 items-center gap-2 font-mono text-[12px] tracking-[0.12em] text-mute sm:text-[13px] sm:tracking-[0.16em]">
          <Radio size={11} className="text-cyan" /> {tr('SIM', '模拟')} {seedLabel(t)}
        </div>
      </div>

      <div className="relative">
        <div className="absolute inset-x-0 top-0 z-10 flex items-start justify-between p-4">
          <div>
            <div className="font-display text-[14px] font-semibold tracking-[0.2em] text-ink">
              {circuit.name} <span className="text-mute">GP</span>
            </div>
            <div className="mt-1 font-mono text-[13px] tracking-[0.16em] text-mute">
              {tr('LAP', '圈')} {lap} / 53 · {circuit.lapLength.toLocaleString()} M
            </div>
          </div>
          <Tag tone="red">{tr('DRY · 24°C', '干地 · 24°C')}</Tag>
        </div>

        <div className="aspect-[16/10] w-full">
          <TrackMap circuit={circuit} pad={34} weight={1.05} className="scanlines">
            <CarMarker
              x={rival2.x}
              y={rival2.y}
              angle={rival2.angle}
              color={max.color}
              label={String(max.number)}
              radius={10 * scale}
              dimmed
            />
            <CarMarker
              x={rival1.x}
              y={rival1.y}
              angle={rival1.angle}
              color={norris.color}
              label={String(norris.number)}
              radius={10 * scale}
            />
            <CarMarker
              x={player.x}
              y={player.y}
              angle={player.angle}
              color="rgb(var(--c-red))"
              label={tr('YOU', '你')}
              radius={13 * scale}
              selected
            />
          </TrackMap>
        </div>

        <div className="absolute bottom-0 left-0 right-0 flex items-end justify-between bg-gradient-to-t from-base via-base/80 to-transparent p-4 pt-10">
          <div className="flex items-baseline gap-1.5">
            <span className="font-display text-6xl font-semibold leading-none tracking-tight text-ink tabular-nums">
              {v}
            </span>
            <span className="font-mono text-[13px] tracking-[0.16em] text-mute">km/h</span>
          </div>
          <div className="flex items-center gap-5">
            <div className="text-right">
              <div className="tech-label">{tr('Gear', '挡位')}</div>
              <div className="font-display text-3xl font-semibold leading-none text-ink">{gear}</div>
            </div>
            <div className="w-24">
              <div className="mb-1 flex justify-between font-mono text-[12px] tracking-[0.14em] text-mute">
                <span>{tr('THR', '油门')}</span>
                <span className="text-green">{throttle}%</span>
              </div>
              <div className="h-1 bg-line">
                <div className="h-1 bg-green transition-[width] duration-150" style={{ width: `${throttle}%` }} />
              </div>
              <div className="mb-1 mt-2 flex justify-between font-mono text-[12px] tracking-[0.14em] text-mute">
                <span>{tr('BRK', '刹车')}</span>
                <span className="text-red">{brake}%</span>
              </div>
              <div className="h-1 bg-line">
                <div className="h-1 bg-red transition-[width] duration-150" style={{ width: `${brake}%` }} />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-4 divide-x divide-line border-t border-line">
        {[
          { k: tr('LAP TIME', '圈速'), v: `${lapMin}:${lapSec}`, c: 'text-ink' },
          { k: tr('LAST LAP', '上一圈'), v: '1:24.408', c: 'text-green' },
          { k: tr('TYRE', '轮胎'), v: `${tyreName('soft', lang).toUpperCase()} · 84%`, c: 'text-ink' },
          { k: tr('FUEL', '燃油'), v: '32.4 KG', c: 'text-ink' },
        ].map((cell) => (
          <div key={cell.k} className="px-3 py-2.5">
            <div className="font-mono text-[12px] tracking-[0.16em] text-mute">{cell.k}</div>
            <div className={cx('mt-1 font-mono text-[14px] tabular-nums', cell.c)}>{cell.v}</div>
          </div>
        ))}
      </div>
    </Panel>
  )
}

function seedLabel(t: number) {
  const n = 4200 + Math.floor(t * 7) % 89
  return String(n).padStart(4, '0')
}

export default function Home() {
  const { tr } = useI18n()

  return (
    <section className="relative flex flex-1 flex-col overflow-hidden border-b border-line/60">
      <div className="pointer-events-none absolute inset-0 grid-bg [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)] opacity-70" />
      <div className="pointer-events-none absolute -right-20 top-0 h-[560px] w-[560px] rounded-full bg-[radial-gradient(circle,rgb(var(--glow-red)/0.10),transparent_65%)]" />
      <div className="relative mx-auto flex w-full max-w-[1500px] flex-1 items-center px-5 py-10 lg:px-8 lg:py-12">
        <div className="grid w-full items-center gap-12 lg:grid-cols-[1.02fr_0.98fr] xl:gap-16">
          <div>
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="font-display font-semibold leading-[0.82] tracking-[0.01em]"
            >
              <span className="block text-[clamp(56px,7.6vw,104px)]">
                <span className="text-outline">WHAT</span> <span className="text-ink">IF?</span>
              </span>
              <span className="mt-2 block text-[clamp(42px,5.6vw,78px)] tracking-[0.06em]">
                <span className="text-ink">APEX</span> <span className="text-red">LAB</span>
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.18 }}
              className="mt-6 font-brand text-[34px] leading-none tracking-[0.02em] text-ink/75"
            >
              {tr('Engineer the win.', '工程化制胜。')}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.28 }}
              className="mt-7 flex flex-wrap items-center gap-5"
            >
              <Btn to="/setup" className="group px-8 py-4 text-[16px]">
                <StartLightsIcon size={18} />
                {tr('Start Race', '开始比赛')}
                <ArrowRight size={15} className="transition-transform duration-200 group-hover:translate-x-0.5" />
              </Btn>
              <Link
                to="/guide"
                className="group inline-flex items-center gap-2 text-[15px] font-medium text-mute transition-colors hover:text-ink"
              >
                <Compass size={16} className="text-dim transition-colors group-hover:text-red" />
                {tr('6-step guide', '六步使用指南')}
                <span className="h-px w-6 bg-edge transition-all duration-200 group-hover:w-9 group-hover:bg-red" />
              </Link>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.12 }}
            className="relative"
          >
            <div className="pointer-events-none absolute -inset-4 bg-[radial-gradient(ellipse_at_center,rgb(var(--glow-red)/0.07),transparent_70%)]" />
            <HeroTelemetry />
          </motion.div>
        </div>
      </div>
    </section>
  )
}
