import { useMemo, type ReactNode } from 'react'
import type { Circuit } from '../types'
import { getTrackGeometry } from '../engine/trackGeometry'
import { getPitLane } from '../engine/pitLane'
import { PIT } from '../engine/constants'
import { cx } from './ui'

export function TrackMap({
  circuit,
  children,
  className = '',
  pad = 54,
  weight = 1,
  showGrid = false,
  showPit = false,
}: {
  circuit: Circuit
  children?: ReactNode
  className?: string
  pad?: number
  weight?: number
  showGrid?: boolean
  showPit?: boolean
}) {
  const geometry = useMemo(() => getTrackGeometry(circuit), [circuit])
  const pit = useMemo(() => (showPit ? getPitLane(circuit) : null), [showPit, circuit])
  const vb = useMemo(() => {
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    const include = (x: number, y: number) => {
      if (x < minX) minX = x
      if (y < minY) minY = y
      if (x > maxX) maxX = x
      if (y > maxY) maxY = y
    }
    for (const s of geometry.samples) include(s.x, s.y)
    if (pit) {
      for (const p of pit.points) include(p.x, p.y)
      for (const b of pit.boxes) include(b.center.x, b.center.y)
    }
    return {
      x: minX - pad,
      y: minY - pad,
      w: maxX - minX + pad * 2,
      h: maxY - minY + pad * 2,
    }
  }, [geometry, pad, pit])

  const start = geometry.at(0)
  const rad = (start.angle * Math.PI) / 180
  const px = -Math.sin(rad)
  const py = Math.cos(rad)
  const half = 15 * weight

  const uid = circuit.id

  return (
    <svg
      viewBox={`${vb.x.toFixed(1)} ${vb.y.toFixed(1)} ${vb.w.toFixed(1)} ${vb.h.toFixed(1)}`}
      className={cx('h-full w-full', className)}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`${circuit.name} circuit map`}
    >
      <defs>
        <filter id={`glow-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation={6 * weight} result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <pattern id={`grid-${uid}`} width={40} height={40} patternUnits="userSpaceOnUse">
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgb(var(--grid-rgb) / 0.14)" strokeWidth="1" />
        </pattern>
      </defs>
      {showGrid && (
        <rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} fill={`url(#grid-${uid})`} />
      )}

      {pit && (
        <g aria-hidden>
          <path
            d={pit.path}
            fill="none"
            stroke="var(--pit-asphalt)"
            strokeWidth={(PIT.laneWidth + 6) * weight}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.92}
          />
          <path
            d={pit.path}
            fill="none"
            stroke="var(--pit-line)"
            strokeWidth={0.9 * weight}
            strokeDasharray={`${4.5 * weight} ${6 * weight}`}
            strokeLinecap="round"
            opacity={0.7}
          />
          {pit.boxes.map((box) => (
            <g
              key={box.index}
              transform={`translate(${box.center.x.toFixed(2)} ${box.center.y.toFixed(2)}) rotate(${box.center.angle.toFixed(2)})`}
            >
              <rect
                x={-box.width / 2}
                y={-box.depth / 2}
                width={box.width}
                height={box.depth}
                rx={1.6}
                fill="var(--pit-asphalt)"
                stroke="var(--pit-line)"
                strokeWidth={0.9 * weight}
                strokeOpacity={0.9}
              />
              <text
                textAnchor="middle"
                y={box.depth * 0.24}
                fontFamily="'DM Sans Variable', sans-serif"
                fontSize={box.depth * 0.6}
                fontWeight={700}
                fill="var(--pit-line)"
              >
                {box.index + 1}
              </text>
            </g>
          ))}
          {[0.16, 0.84].map((progress) => {
            const p = pit.pointAt(progress)
            return (
              <path
                key={progress}
                transform={`translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) rotate(${p.angle.toFixed(2)})`}
                d="M -2.6 -3 L 2.4 0 L -2.6 3"
                fill="none"
                stroke="rgb(var(--c-cyan))"
                strokeWidth={1.15 * weight}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.8}
              />
            )
          })}
          {[
            { progress: 0.13, label: 'IN' },
            { progress: 0.87, label: 'OUT' },
          ].map((entry) => {
            const p = pit.pointAt(entry.progress)
            const rad = (p.angle * Math.PI) / 180
            const d = PIT.laneWidth / 2 + 7
            const x = p.x - Math.sin(rad) * d * pit.side
            const y = p.y + Math.cos(rad) * d * pit.side
            return (
              <text
                key={entry.label}
                x={x}
                y={y}
                textAnchor="middle"
                fontFamily="'DM Sans Variable', sans-serif"
                fontSize={5.4 * weight}
                fontWeight={600}
                letterSpacing={0.6}
                fill="var(--track-dash)"
                opacity={0.9}
              >
                {entry.label}
              </text>
            )
          })}
          {(() => {
            const p = pit.pointAt(0.5)
            const rad = (p.angle * Math.PI) / 180
            const depth = pit.boxes[0]?.depth ?? 10
            const d = PIT.laneWidth / 2 + depth + 11
            const x = p.x - Math.sin(rad) * d * pit.side
            const y = p.y + Math.cos(rad) * d * pit.side
            return (
              <g transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}>
                <text
                  textAnchor="middle"
                  fontFamily="'DM Sans Variable', sans-serif"
                  fontSize={9 * weight}
                  fontWeight={700}
                  letterSpacing={1.4}
                  fill="var(--track-dash)"
                >
                  PIT
                </text>
                <text
                  textAnchor="middle"
                  y={5.6 * weight}
                  fontFamily="'DM Sans Variable', sans-serif"
                  fontSize={3.8 * weight}
                  letterSpacing={0.5}
                  fill="var(--track-dash)"
                  opacity={0.85}
                >
                  SCHEMATIC
                </text>
              </g>
            )
          })()}
        </g>
      )}

      <path
        d={geometry.path}
        fill="none"
        stroke="var(--track-glow)"
        strokeWidth={44 * weight}
        strokeOpacity={0.05}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d={geometry.path}
        fill="none"
        stroke="var(--track-bed)"
        strokeWidth={30 * weight}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d={geometry.path}
        fill="none"
        stroke="var(--track-inner)"
        strokeWidth={23 * weight}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d={geometry.path}
        fill="none"
        stroke="var(--track-dash)"
        strokeWidth={1.4 * weight}
        strokeDasharray={`${4 * weight} ${9 * weight}`}
        strokeLinecap="round"
      />

      <line
        x1={start.x + px * half}
        y1={start.y + py * half}
        x2={start.x - px * half}
        y2={start.y - py * half}
        stroke="rgb(var(--c-ink))"
        strokeWidth={3.5 * weight}
      />
      {[1 / 3, 2 / 3].map((f, i) => {
        const p = geometry.at(f)
        const r = (p.angle * Math.PI) / 180
        const dx = -Math.sin(r)
        const dy = Math.cos(r)
        return (
          <line
            key={i}
            x1={p.x + dx * 10 * weight}
            y1={p.y + dy * 10 * weight}
            x2={p.x - dx * 10 * weight}
            y2={p.y - dy * 10 * weight}
            stroke="rgb(var(--c-cyan))"
            strokeOpacity={0.5}
            strokeWidth={1.6 * weight}
          />
        )
      })}
      {children}
    </svg>
  )
}

export function CarMarker({
  x,
  y,
  angle,
  color,
  label,
  selected = false,
  radius = 12,
  dimmed = false,
}: {
  x: number
  y: number
  angle: number
  color: string
  label: string
  selected?: boolean
  radius?: number
  dimmed?: boolean
}) {
  return (
    <g transform={`translate(${x} ${y})`} opacity={dimmed ? 0.55 : 1}>
      <g transform={`rotate(${angle})`}>
        <path
          d={`M ${radius + 8} 0 L ${radius + 1} ${-radius * 0.62} L ${radius + 1} ${radius * 0.62} Z`}
          fill={color}
          opacity={0.9}
        />
      </g>
      <circle
        r={radius}
        fill="var(--marker-bg)"
        stroke={selected ? 'rgb(var(--c-ink))' : color}
        strokeWidth={selected ? 2.6 : 1.8}
      />
      <circle r={radius - 4.2} fill={color} opacity={0.16} />
      <text
        y={radius * 0.31}
        textAnchor="middle"
        fontFamily="'DM Sans Variable', sans-serif"
        fontSize={radius * 0.82}
        fontWeight={700}
        fill="var(--marker-label)"
      >
        {label}
      </text>
    </g>
  )
}
