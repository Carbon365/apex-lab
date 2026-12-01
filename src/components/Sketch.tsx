import type { ReactNode } from 'react'
import { cx } from './ui'

export function SketchUnderline({ className = '', color = 'currentColor' }: { className?: string; color?: string }) {
  return (
    <svg
      viewBox="0 0 120 8"
      preserveAspectRatio="none"
      className={cx('block h-[7px] w-full', className)}
      aria-hidden
    >
      <path
        d="M1.5 5.4C23 2.6 55 6.8 118.5 3.2"
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M4 6.8C35 5.4 74 7.6 114 5.6"
        fill="none"
        stroke={color}
        strokeWidth="0.8"
        strokeLinecap="round"
        opacity="0.45"
      />
    </svg>
  )
}

export function SketchArrow({
  className = '',
  direction = 'right',
}: {
  className?: string
  direction?: 'right' | 'left' | 'down'
}) {
  const rotate = direction === 'left' ? 180 : direction === 'down' ? 90 : 0
  return (
    <svg
      viewBox="0 0 92 44"
      className={cx('h-9 w-[86px] text-red', className)}
      style={{ transform: `rotate(${rotate}deg)` }}
      aria-hidden
    >
      <path
        d="M4 10C24 4 46 14 62 24c8 5 14 8 24 9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M74 27c4 2 8 4 12 6-3 3-5 6-6 10"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function SketchCircle({
  children,
  className = '',
  color = 'rgb(var(--c-red))',
}: {
  children: ReactNode
  className?: string
  color?: string
}) {
  return (
    <span className={cx('relative inline-block px-2.5 py-0.5', className)}>
      <svg
        viewBox="0 0 120 44"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden
      >
        <path
          d="M60 3C91 3.5 116 11 116 22.5c0 10.5-24 18-56 17.8C27 40 5 32 4.6 21.6 4.2 11 28 3.4 60 3Z"
          fill="none"
          stroke={color}
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.85"
        />
        <path
          d="M57 5.4C87 6 112 12 113 22.4c.8 9.6-23 17-53 16.6C29 38.6 8.4 32 8 22 7.6 12.4 30.4 5 57 5.4Z"
          fill="none"
          stroke={color}
          strokeWidth="0.8"
          strokeLinecap="round"
          opacity="0.35"
        />
      </svg>
      <span className="relative">{children}</span>
    </span>
  )
}

export function HandNote({
  children,
  className = '',
  underline = false,
  arrow = false,
}: {
  children: ReactNode
  className?: string
  underline?: boolean
  arrow?: boolean
}) {
  return (
    <span className={cx('font-note inline-flex items-end gap-1.5 text-[21px] leading-none text-mute', className)}>
      <span className="relative">
        {children}
        {underline && <SketchUnderline className="absolute -bottom-1 left-0 text-red/70" />}
      </span>
      {arrow && <SketchArrow className="h-7 w-12 text-red/80" />}
    </span>
  )
}
