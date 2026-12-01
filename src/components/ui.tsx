import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ChevronDown, Info } from 'lucide-react'

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

export function CornerTicks({ className = '' }: { className?: string }) {
  return (
    <div className={cx('pointer-events-none absolute inset-0', className)} aria-hidden>
      <span className="absolute left-1.5 top-1.5 h-2 w-2 border-l border-t border-edge/80" />
      <span className="absolute right-1.5 top-1.5 h-2 w-2 border-r border-t border-edge/80" />
      <span className="absolute bottom-1.5 left-1.5 h-2 w-2 border-b border-l border-edge/80" />
      <span className="absolute bottom-1.5 right-1.5 h-2 w-2 border-b border-r border-edge/80" />
    </div>
  )
}

export function Panel({
  children,
  className = '',
  ticks = true,
}: {
  children: ReactNode
  className?: string
  ticks?: boolean
}) {
  return (
    <div className={cx('panel', className)}>
      {ticks && <CornerTicks />}
      {children}
    </div>
  )
}

export function Tag({
  children,
  tone = 'mute',
  className = '',
}: {
  children: ReactNode
  tone?: 'mute' | 'red' | 'cyan' | 'green' | 'amber'
  className?: string
}) {
  const tones: Record<string, string> = {
    mute: 'border-edge text-mute',
    red: 'border-red/40 text-red bg-red/10',
    cyan: 'border-cyan/40 text-cyan bg-cyan/10',
    green: 'border-green/40 text-green bg-green/10',
    amber: 'border-amber/40 text-amber bg-amber/10',
  }
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-[6px] border px-2 py-[3px] font-sans text-[14px] font-medium tracking-[0.03em]',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

type BtnProps = {
  children: ReactNode
  to?: string
  onClick?: () => void
  variant?: 'primary' | 'ghost' | 'dark'
  className?: string
  disabled?: boolean
  type?: 'button' | 'submit'
}

export function Btn({
  children,
  to,
  onClick,
  variant = 'primary',
  className = '',
  disabled,
  type = 'button',
}: BtnProps) {
  const cls = cx(
    variant === 'primary' ? 'btn-primary' : variant === 'ghost' ? 'btn-ghost' : 'btn-dark',
    disabled && 'pointer-events-none opacity-40',
    className,
  )
  if (to && !disabled) {
    return (
      <Link to={to} className={cls}>
        {children}
      </Link>
    )
  }
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={cls}>
      {children}
    </button>
  )
}

export function Bar({
  value,
  color = 'rgb(var(--c-red))',
  height = 4,
  className = '',
  track = 'rgb(var(--c-line))',
}: {
  value: number
  color?: string
  height?: number
  className?: string
  track?: string
}) {
  const v = Math.max(0, Math.min(1, value))
  return (
    <div
      className={cx('w-full overflow-hidden', className)}
      style={{ height, backgroundColor: track }}
    >
      <motion.div
        initial={false}
        animate={{ width: `${v * 100}%` }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        style={{ height, backgroundColor: color }}
      />
    </div>
  )
}

export function Meter({
  label,
  value,
  display,
  color = 'rgb(var(--c-ink))',
  max = 100,
  className = '',
}: {
  label: string
  value: number
  display?: string
  color?: string
  max?: number
  className?: string
}) {
  return (
    <div className={className}>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="tech-label">{label}</span>
        <span className="font-mono text-[15px] tabular-nums text-ink">
          {display ?? Math.round(value)}
        </span>
      </div>
      <Bar value={value / max} color={color} height={3} />
    </div>
  )
}

export function SectionHead({
  index,
  eyebrow,
  title,
  description,
  right,
}: {
  index: string
  eyebrow?: string
  title: string
  description?: string
  right?: ReactNode
}) {
  return (
    <div className="relative mb-8 flex flex-col gap-6 border-b border-line pb-8 md:flex-row md:items-end md:justify-between">
      <div>
        <div className="mb-3 flex items-center gap-3">
          <span className="font-mono text-[14px] tracking-[0.08em] text-red">{index}</span>
          {eyebrow && (
            <>
              <span className="h-px w-8 bg-edge" />
              <span className="tech-label">{eyebrow}</span>
            </>
          )}
        </div>
        <h1 className="font-display text-[30px] font-semibold leading-[1.1] tracking-[0.01em] text-ink md:text-[36px]">
          {title}
        </h1>
        {description && (
          <p className="mt-3 max-w-2xl text-[16px] leading-relaxed text-mute">{description}</p>
        )}
      </div>
      {right && <div className="flex shrink-0 items-center gap-3">{right}</div>}
    </div>
  )
}

export function InfoTip({
  text,
  label,
  className = '',
}: {
  text: string
  label?: string
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const anchorRef = useRef<HTMLButtonElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number; above: boolean } | null>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const update = () => {
      const el = anchorRef.current
      if (!el) return
      const r = el.getBoundingClientRect()
      const width = 288
      const left = Math.min(Math.max(8, r.left + r.width / 2 - width / 2), window.innerWidth - width - 8)
      const above = r.top > 150
      setPos({ left, top: above ? r.top - 8 : r.bottom + 8, above })
    }
    update()
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
    }
  }, [open])

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        aria-label={label ?? 'Info'}
        aria-describedby={open ? id : undefined}
        onClick={() => setOpen((v) => !v)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        className={cx(
          'inline-flex h-4 w-4 shrink-0 items-center justify-center text-dim transition-colors hover:text-cyan focus-visible:text-cyan',
          className,
        )}
      >
        <Info size={12} />
      </button>
      {open &&
        pos &&
        createPortal(
          <div
            id={id}
            role="tooltip"
            className="pointer-events-none fixed z-[90] w-72 rounded-[10px] border border-edge bg-panel px-3 py-2.5 text-[13px] leading-relaxed text-mute shadow-[0_10px_34px_rgb(var(--shadow-rgb)/0.3)]"
            style={{
              left: pos.left,
              top: pos.top,
              transform: pos.above ? 'translateY(-100%)' : undefined,
            }}
          >
            {text}
          </div>,
          document.body,
        )}
    </>
  )
}

export function Disclosure({
  summary,
  children,
  defaultOpen = false,
  className = '',
}: {
  summary: ReactNode
  children: ReactNode
  defaultOpen?: boolean
  className?: string
}) {
  return (
    <details open={defaultOpen} className={cx('group', className)}>
      <summary className="flex cursor-pointer select-none list-none items-center gap-1.5 font-mono text-[12px] tracking-[0.12em] text-dim transition-colors hover:text-mute [&::-webkit-details-marker]:hidden">
        <ChevronDown size={12} className="shrink-0 transition-transform group-open:rotate-180" />
        {summary}
      </summary>
      <div className="mt-2 text-[13px] leading-relaxed text-dim">{children}</div>
    </details>
  )
}

export function KeyValue({
  k,
  v,
  mono = true,
  className = '',
}: {
  k: string
  v: ReactNode
  mono?: boolean
  className?: string
}) {
  return (
    <div className={cx('flex items-baseline justify-between gap-4', className)}>
      <span className="tech-label">{k}</span>
      <span className={cx('text-[16px] text-ink', mono && 'font-mono tabular-nums')}>{v}</span>
    </div>
  )
}

export interface Option<T extends string> {
  value: T
  label: string
  hint?: string
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className = '',
}: {
  options: Array<Option<T>>
  value: T
  onChange: (value: T) => void
  className?: string
}) {
  return (
    <div className={cx('flex rounded-[10px] border border-line bg-base/60 p-1', className)}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={cx(
            'flex-1 rounded-[7px] px-3 py-2 font-sans text-[15px] font-medium tracking-[0.01em] transition-colors',
            value === opt.value
              ? 'bg-red text-white'
              : 'text-mute hover:bg-raised hover:text-ink',
          )}
        >
          {opt.label}
          {opt.hint && <span className="ml-1 opacity-60">{opt.hint}</span>}
        </button>
      ))}
    </div>
  )
}
