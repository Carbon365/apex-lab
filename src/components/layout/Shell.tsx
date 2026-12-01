import { Link, NavLink } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Compass, FlaskConical, Languages, Moon, Scale, Sun } from 'lucide-react'
import { cx } from '../ui'
import { useI18n } from '../../i18n'
import { useGameStore } from '../../store/useGameStore'
import {
  CircuitIcon,
  F1CarIcon,
  HelmetIcon,
  HomeIcon,
  StartLightsIcon,
} from '../icons'

const links = [
  { to: '/', en: 'Home', zh: '首页', icon: HomeIcon, end: true },
  { to: '/garage', en: 'Garage', zh: '车库', icon: F1CarIcon, end: false },
  { to: '/drivers', en: 'Drivers', zh: '车手', icon: HelmetIcon, end: false },
  { to: '/circuits', en: 'Circuits', zh: '赛道', icon: CircuitIcon, end: false },
  { to: '/what-if', en: 'What If', zh: '假设实验', icon: FlaskConical, end: false },
  { to: '/guide', en: 'Guide', zh: '指南', icon: Compass, end: false },
]

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="group flex items-center gap-3">
      <svg width="30" height="30" viewBox="0 0 48 48" fill="none" aria-hidden>
        <path
          d="M4 42 L19.5 7 H28.5 L44 42 H34.6 L31.4 34.5 H16.6 L13.4 42 Z"
          stroke="rgb(var(--c-ink))"
          strokeWidth="2.4"
        />
        <path d="M20.6 26.4 H27.4 L24 18.4 Z" fill="rgb(var(--c-red))" />
      </svg>
      {!compact && (
        <div className="leading-none">
          <div className="font-display text-[16px] font-semibold tracking-[0.22em] text-ink">
            APEX LAB
          </div>
          <div className="mt-1 hidden font-sans text-[13px] font-medium tracking-[0.1em] text-mute sm:block">
            WHAT IF?
          </div>
        </div>
      )}
    </Link>
  )
}

function LangSwitch() {
  const { lang, setLang, tr } = useI18n()
  return (
    <div
      className="flex shrink-0 items-center gap-1 rounded-[9px] border border-line bg-surface/60 p-[2px] pl-2"
      role="group"
      aria-label={tr('Language', '语言')}
    >
      <Languages size={14} className="mr-0.5 text-mute" aria-hidden />
      {(['en', 'zh'] as const).map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => setLang(code)}
          className={cx(
            'pressable whitespace-nowrap rounded-[6px] px-2.5 py-[6px] font-sans text-[14px] font-semibold tracking-[0.02em]',
            lang === code ? 'bg-red text-white' : 'text-mute hover:text-ink',
          )}
          aria-pressed={lang === code}
        >
          {code === 'en' ? 'EN' : '中文'}
        </button>
      ))}
    </div>
  )
}

function ThemeToggle() {
  const theme = useGameStore((s) => s.theme)
  const toggleTheme = useGameStore((s) => s.toggleTheme)
  const { tr } = useI18n()
  const label =
    theme === 'dark'
      ? tr('Switch to light mode', '切换到浅色模式')
      : tr('Switch to dark mode', '切换到深色模式')
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="pressable flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] border border-line bg-surface/60 text-mute hover:border-edge hover:text-ink"
      aria-label={label}
      title={label}
      aria-pressed={theme === 'light'}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          initial={{ opacity: 0, rotate: -45, scale: 0.6 }}
          animate={{ opacity: 1, rotate: 0, scale: 1 }}
          exit={{ opacity: 0, rotate: 45, scale: 0.6 }}
          transition={{ duration: 0.18 }}
          className="flex items-center justify-center"
        >
          {theme === 'dark' ? <Sun size={16} aria-hidden /> : <Moon size={16} aria-hidden />}
        </motion.span>
      </AnimatePresence>
    </button>
  )
}

export function NavBar() {
  const { tr } = useI18n()

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-base/85 backdrop-blur-md">
      <div className="mx-auto flex h-[68px] max-w-[1500px] items-center justify-between gap-3 px-4 sm:px-5 lg:px-8">
        <Logo />
        <nav className="hidden items-center gap-0.5 lg:flex" aria-label={tr('Primary', '主导航')}>
          {links.map((l) => {
            const Icon = l.icon
            return (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                className={({ isActive }) =>
                  cx(
                    'pressable group relative flex items-center gap-2 rounded-[9px] px-3 py-2 text-[15px] font-medium tracking-[0.01em]',
                    isActive ? 'text-red' : 'text-mute hover:bg-ink/[0.045] hover:text-ink',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      size={18}
                      className={cx('shrink-0 transition-colors', isActive ? 'text-red' : 'text-dim group-hover:text-ink')}
                    />
                    {tr(l.en, l.zh)}
                    {isActive && <span className="absolute inset-x-3 -bottom-[23px] h-[2px] bg-red" />}
                  </>
                )}
              </NavLink>
            )
          })}
        </nav>
        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <ThemeToggle />
          <LangSwitch />
          <Link
            to="/setup"
            className="btn-primary btn-sm inline-flex whitespace-nowrap gap-2 text-[15px]"
            aria-label={tr('Start a race', '开始比赛')}
          >
            <StartLightsIcon size={16} />
            {tr('Start Race', '开始比赛')}
          </Link>
        </div>
      </div>
      <nav className="border-t border-line/60 lg:hidden" aria-label={tr('Primary', '主导航')}>
        <div className="mx-auto flex max-w-[1500px] items-stretch overflow-x-auto px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {links.map((l) => {
            const Icon = l.icon
            return (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                className={({ isActive }) =>
                  cx(
                    'relative flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3 py-2.5 text-[14px] font-medium tracking-[0.01em] transition-colors',
                    isActive ? 'text-red' : 'text-mute hover:text-ink',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon size={16} />
                    {tr(l.en, l.zh)}
                    {isActive && <span className="absolute inset-x-3 bottom-0 h-[2px] bg-red" />}
                  </>
                )}
              </NavLink>
            )
          })}
        </div>
      </nav>
    </header>
  )
}

export function Footer() {
  const { tr } = useI18n()
  return (
    <footer className="mt-auto border-t border-line/70">
      <div className="mx-auto flex max-w-[1500px] flex-col gap-3 px-5 py-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <div className="flex items-center gap-4">
          <Logo compact />
          <span className="font-sans text-[14px] tracking-[0.06em] text-mute">
            WHAT IF? — APEX LAB
          </span>
        </div>
        <p className="max-w-2xl text-[13px] leading-relaxed text-dim">
          {tr(
            'Independent educational motorsport simulation. Not affiliated with Formula 1, the FIA or any team. All data and media remain subject to their respective rights.',
            '独立教育类赛车模拟项目。与 Formula 1、FIA 及任何车队无关联。所有数据与媒体权利归各自所有者。',
          )}
        </p>
        <Link
          to="/sources"
          className="flex shrink-0 items-center gap-1.5 text-[14px] text-mute transition-colors hover:text-cyan"
        >
          <Scale size={13} /> {tr('Sources & Credits', '数据与版权')}
        </Link>
      </div>
    </footer>
  )
}
