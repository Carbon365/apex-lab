import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Activity, ArrowRight, ArrowUpRight, FlaskConical } from 'lucide-react'
import { Panel, Tag, cx } from '../components/ui'
import { CircuitIcon, F1CarIcon, HelmetIcon, StartLightsIcon } from '../components/icons'
import { SketchArrow, SketchUnderline } from '../components/Sketch'
import { useI18n } from '../i18n'

const steps = [
  {
    to: '/drivers',
    icon: HelmetIcon,
    en: 'Pick a driver',
    zh: '选择车手',
    descEn: '21 drivers, three ability profiles.',
    descZh: '二十一位车手，三种能力画像。',
    accent: 'text-red',
  },
  {
    to: '/garage',
    icon: F1CarIcon,
    en: 'Tune the car',
    zh: '调校赛车',
    descEn: 'Seven parts trade grip for speed.',
    descZh: '七个部件，在抓地与极速之间取舍。',
    accent: 'text-cyan',
  },
  {
    to: '/circuits',
    icon: CircuitIcon,
    en: 'Choose a circuit',
    zh: '选择赛道',
    descEn: 'Six layouts, six different problems.',
    descZh: '六条赛道，六种不同的解法。',
    accent: 'text-amber',
  },
  {
    to: '/setup',
    icon: StartLightsIcon,
    en: 'Run the race',
    zh: '开始比赛',
    descEn: 'Ten, twenty or full distance with live strategy.',
    descZh: '十圈、二十圈或全程，实时策略与进站。',
    accent: 'text-red',
  },
  {
    to: '/results',
    icon: Activity,
    en: 'Read the data',
    zh: '分析结果',
    descEn: 'Lap time, tyres and telemetry show the loss.',
    descZh: '圈速、轮胎与遥测，定位损失时间。',
    accent: 'text-green',
  },
  {
    to: '/what-if',
    icon: FlaskConical,
    en: 'Run the experiment',
    zh: '做一次实验',
    descEn: 'Change one variable, keep the seed.',
    descZh: '只改一个变量，锁定随机种子。',
    accent: 'text-violet',
  },
]

const method = [
  {
    k: '01',
    en: 'BASELINE',
    zh: '基线',
    dEn: 'Run the car as it is.',
    dZh: '按当前设定跑一遍。',
  },
  {
    k: '02',
    en: 'ONE CHANGE',
    zh: '单一变量',
    dEn: 'Move one part, one step.',
    dZh: '只动一个部件、一个档位。',
  },
  {
    k: '03',
    en: 'CONTROL',
    zh: '对照',
    dEn: 'Same circuit, same seed.',
    dZh: '同一条赛道，同一个种子。',
  },
]

export default function Guide() {
  const { tr } = useI18n()

  return (
    <section className="relative flex-1 border-b border-line/60">
      <div className="pointer-events-none absolute inset-0 grid-bg [mask-image:radial-gradient(ellipse_at_top,black_10%,transparent_70%)] opacity-60" />
      <div className="relative mx-auto w-full max-w-[1500px] px-5 py-12 lg:px-8 lg:py-14">
        <div className="flex flex-col gap-6 border-b border-line pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="mb-4 flex items-center gap-3">
              <span className="font-mono text-[14px] tracking-[0.08em] text-red">00</span>
              <span className="h-px w-8 bg-edge" />
              <span className="tech-label">{tr('HOW IT WORKS', '使用指南')}</span>
            </div>
            <h1 className="font-brand text-[clamp(38px,4.4vw,58px)] leading-[1.08] tracking-[0.01em] text-ink">
              {tr('Six steps. One laboratory.', '六步，一间实验室。')}
            </h1>
            <p className="mt-3 max-w-2xl text-[16px] leading-relaxed text-mute">
              {tr(
                'From driver choice to a controlled What If experiment — the same loop every time.',
                '从选择车手到一次受控的 What If 实验，每次都走同一个闭环。',
              )}
            </p>
          </div>
          <div className="flex items-center gap-3 self-start md:self-auto">
            <SketchArrow className="hidden rotate-6 md:block" />
            <span className="font-note relative text-[23px] leading-none text-ink/70">
              {tr('Start at step one.', '从第一步开始。')}
              <SketchUnderline className="absolute -bottom-1.5 left-0 text-red/70" />
            </span>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {steps.map((step, i) => {
            const Icon = step.icon
            return (
              <motion.div
                key={step.to}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.05 + i * 0.05 }}
                className="flex"
              >
                <Link
                  to={step.to}
                  className="lift group panel flex min-h-[230px] w-full flex-col justify-between p-4 hover:border-edge"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[13px] tracking-[0.12em] text-dim">
                        0{i + 1}
                      </span>
                      <ArrowUpRight
                        size={15}
                        className="text-dim transition-all duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-red"
                      />
                    </div>
                    <Icon
                      size={34}
                      className={cx('mt-5 transition-transform duration-300 group-hover:-translate-y-0.5', step.accent)}
                    />
                    <h2 className="mt-4 font-display text-[18px] font-semibold leading-tight text-ink">
                      {tr(step.en, step.zh)}
                    </h2>
                  </div>
                  <p className="mt-2 text-[14px] leading-snug text-mute">
                    {tr(step.descEn, step.descZh)}
                  </p>
                </Link>
              </motion.div>
            )
          })}
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
          <Panel className="p-6 md:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="tech-label">{tr('The method', '实验方法')}</span>
                <Tag tone="red">{tr('ONE VARIABLE', '单一变量')}</Tag>
              </div>
              <Link
                to="/what-if"
                className="group inline-flex items-center gap-1.5 text-[14px] font-medium text-mute transition-colors hover:text-ink"
              >
                {tr('Open What If', '打开假设实验')}
                <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
            <div className="mt-6 grid items-stretch gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr] md:gap-2">
              {method.map((m, i) => (
                <div key={m.k} className="contents">
                  <div className="rounded-[10px] border border-line bg-base/40 p-4">
                    <div className="font-mono text-[12px] tracking-[0.14em] text-red">{m.k}</div>
                    <div className="mt-2 font-display text-[16px] font-semibold text-ink">
                      {tr(m.en, m.zh)}
                    </div>
                    <p className="mt-1 text-[14px] leading-snug text-mute">{tr(m.dEn, m.dZh)}</p>
                  </div>
                  {i < method.length - 1 && (
                    <div className="hidden items-center justify-center px-1 text-dim md:flex">
                      <ArrowRight size={15} />
                    </div>
                  )}
                </div>
              ))}
            </div>
            <p className="mt-5 font-note text-[21px] leading-snug text-mute">
              {tr(
                'Same track, same seed — only the variable moves.',
                '同一条赛道，同一个种子——只让变量移动。',
              )}
            </p>
          </Panel>

          <Panel className="p-6 md:p-7">
            <div className="tech-label">{tr('About the data', '关于数据')}</div>
            <p className="mt-3 text-[15px] leading-relaxed text-mute">
              {tr(
                'Every lap time, gap and classification is generated locally by the APEX LAB model. Numbers are simulated, not official results.',
                '所有圈速、差距与排名均由 APEX LAB 的本地模型生成，是模拟数据，不是官方成绩。',
              )}
            </p>
            <Link
              to="/sources"
              className="mt-5 inline-flex items-center gap-1.5 text-[14px] font-medium text-cyan transition-colors hover:text-ink"
            >
              {tr('Sources & licences', '数据与版权')}
              <ArrowUpRight size={14} />
            </Link>
          </Panel>
        </div>
      </div>
    </section>
  )
}
