import { useState, type KeyboardEvent } from 'react'
import type { CarSetup, Compound } from '../types'
import { TYRE_SPECS } from '../engine/constants'
import { PART_INFO, type PartKey } from '../data/presets'
import { PART_ZH, tyreName, useI18n } from '../i18n'

type SelectablePart = PartKey | 'tyres'

export type CarOverlay = 'aero' | 'brake' | null

interface CarViewProps {
  setup: CarSetup
  activePart: SelectablePart
  onSelect: (part: SelectablePart) => void
  accent: string
  number: number
  code: string
  focus?: SelectablePart | null
  overlay?: CarOverlay
  hoverPart?: SelectablePart | null
  onHoverPart?: (part: SelectablePart | null) => void
}

const FOCUS_BOX: Record<SelectablePart, string> = {
  frontWing: '578 44 186 332',
  rearWing: '26 104 196 214',
  powerUnit: '138 108 336 184',
  suspension: '150 66 450 290',
  brakes: '518 62 148 296',
  tyres: '118 58 140 306',
}

const tyreLetter: Record<Compound, string> = {
  soft: 'S',
  medium: 'M',
  hard: 'H',
  inter: 'I',
  wet: 'W',
}

// Layout derived from a 5,600 mm car / 3,600 mm wheelbase, 2,000 mm width.
// 1 drawing unit ≈ 9 mm. Not a real F1 chassis.
export function CarTopView({
  setup,
  activePart,
  onSelect,
  accent,
  number,
  code,
  focus = null,
  overlay = null,
  hoverPart,
  onHoverPart,
}: CarViewProps) {
  const [hover, setHover] = useState<SelectablePart | null>(null)
  const preview = hoverPart !== undefined ? hoverPart : hover
  const setPreview = (part: SelectablePart | null) => {
    setHover(part)
    onHoverPart?.(part)
  }
  const { lang, tr } = useI18n()
  const tyre = TYRE_SPECS[setup.tyreCompound]
  const isHot = (part: SelectablePart) => preview === part || activePart === part
  const cyan = 'rgb(var(--c-cyan))'
  const wheelStroke = isHot('tyres') ? cyan : '#2e3849'
  const armStroke = isHot('suspension') ? cyan : '#3d4a5f'

  const zoneProps = (part: SelectablePart) => ({
    onMouseEnter: () => setPreview(part),
    onMouseLeave: () => setPreview(null),
    onClick: () => onSelect(part),
    style: { cursor: 'pointer' as const },
    role: 'button' as const,
    tabIndex: 0,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        onSelect(part)
      }
    },
    'aria-label': tr(
      `Select ${part === 'tyres' ? 'tyres' : PART_INFO[part].label}`,
      `选择${part === 'tyres' ? '轮胎' : PART_ZH[part].label}`,
    ),
  })

  const wheels = [
    { x: 152, y: 78, h: 88 },
    { x: 152, y: 234, h: 88 },
    { x: 556, y: 84, h: 74 },
    { x: 556, y: 244, h: 74 },
  ]
  const brakes = [
    { cx: 204, cy: 130 },
    { cx: 204, cy: 270 },
    { cx: 550, cy: 130 },
    { cx: 550, cy: 270 },
  ]

  return (
    <svg
      viewBox={focus ? FOCUS_BOX[focus] : '0 0 760 420'}
      className="h-full w-full"
      preserveAspectRatio="xMidYMid meet"
      aria-label={tr(
        'Interactive car top view engineering drawing',
        '可交互的赛车俯视工程图',
      )}
    >
      <defs>
        <linearGradient id="bodyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a364c" />
          <stop offset="0.5" stopColor="#161e2c" />
          <stop offset="1" stopColor="#101722" />
        </linearGradient>
        <linearGradient id="wingGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#222d40" />
          <stop offset="1" stopColor="#141b27" />
        </linearGradient>
        <linearGradient id="tyreGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0a0d12" />
          <stop offset="0.45" stopColor="#161c26" />
          <stop offset="1" stopColor="#090c11" />
        </linearGradient>
        <linearGradient id="noseGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1a2333" />
          <stop offset="1" stopColor="#2c3a51" />
        </linearGradient>
        <radialGradient id="cockpitGrad" cx="0.5" cy="0.5" r="0.6">
          <stop offset="0" stopColor="#101722" />
          <stop offset="1" stopColor="#05080c" />
        </radialGradient>
        <filter id="selectGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="0" stdDeviation="5" floodColor="rgb(var(--c-cyan))" floodOpacity="0.55" />
        </filter>
        <marker id="dimArrow" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
          <path d="M0 0 L6 3 L0 6 Z" fill="#3E4A60" />
        </marker>
        <mask id="partDimMask" maskUnits="userSpaceOnUse" x="0" y="0" width="760" height="420">
          <rect x="0" y="0" width="760" height="420" fill="white" />
          {preview === 'frontWing' && <rect x="598" y="48" width="128" height="302" rx="8" fill="black" />}
          {preview === 'rearWing' && <rect x="58" y="116" width="110" height="168" rx="8" fill="black" />}
          {preview === 'powerUnit' && <rect x="138" y="136" width="310" height="128" rx="10" fill="black" />}
          {preview === 'suspension' && (
            <g stroke="black" strokeWidth="18" strokeLinecap="round">
              <line x1="240" y1="184" x2="200" y2="140" />
              <line x1="242" y1="220" x2="200" y2="262" />
              <line x1="534" y1="184" x2="556" y2="142" />
              <line x1="534" y1="216" x2="556" y2="260" />
              <line x1="240" y1="200" x2="202" y2="176" />
              <line x1="534" y1="200" x2="554" y2="206" />
            </g>
          )}
          {preview === 'brakes' &&
            brakes.map((b, i) => <circle key={i} cx={b.cx} cy={b.cy} r="24" fill="black" />)}
          {preview === 'tyres' &&
            wheels.map((w, i) => (
              <rect key={i} x={w.x - 10} y={w.y - 8} width="76" height={w.h + 16} rx="20" fill="black" />
            ))}
        </mask>
      </defs>

      {!focus && (
        <>
          <g stroke="#323d50" strokeWidth="0.8" fill="none">
            <line x1="70" y1="352" x2="704" y2="352" markerStart="url(#dimArrow)" markerEnd="url(#dimArrow)" />
            <line x1="78" y1="78" x2="78" y2="322" strokeOpacity="0.5" strokeDasharray="2 3" />
            <line x1="696" y1="78" x2="696" y2="322" strokeOpacity="0.5" strokeDasharray="2 3" />
            <line x1="34" y1="78" x2="34" y2="322" markerStart="url(#dimArrow)" markerEnd="url(#dimArrow)" />
            <line x1="78" y1="78" x2="34" y2="78" strokeOpacity="0.5" />
            <line x1="78" y1="322" x2="34" y2="322" strokeOpacity="0.5" />
          </g>
          <g fill="#5b677d" fontFamily="'DM Sans Variable','Noto Sans SC Variable',sans-serif" fontSize="10" letterSpacing="1.4">
            <text x="387" y="347" textAnchor="middle">
              {tr('5,600 MM · WHEELBASE 3,600', '全长 5,600 mm · 轴距 3,600 mm')}
            </text>
            <text x="26" y="200" textAnchor="middle" transform="rotate(-90 26 200)">
              {tr('2,000 MM', '车宽 2,000 mm')}
            </text>
          </g>
        </>
      )}

      {focus && (
        <text
          x="756"
          y="34"
          textAnchor="end"
          fontFamily="'DM Sans Variable','Noto Sans SC Variable',sans-serif"
          fontSize="12"
          letterSpacing="1.6"
          fill={cyan}
        >
          {tr('DETAIL', '细节')} · {focus === 'tyres' ? tr('TYRES', '轮胎') : tr(PART_INFO[focus].label.toUpperCase(), PART_ZH[focus].label)}
        </text>
      )}

      {/* suspension */}
      <g stroke="#1a2230" strokeWidth="7" strokeLinecap="round">
        <line x1="240" y1="184" x2="200" y2="140" />
        <line x1="242" y1="220" x2="200" y2="262" />
        <line x1="240" y1="200" x2="202" y2="176" />
        <line x1="534" y1="184" x2="556" y2="142" />
        <line x1="534" y1="216" x2="556" y2="260" />
        <line x1="534" y1="200" x2="554" y2="206" />
      </g>
      <g stroke={armStroke} strokeWidth="2.4" strokeLinecap="round" {...zoneProps('suspension')}>
        <line x1="240" y1="184" x2="200" y2="140" />
        <line x1="242" y1="220" x2="200" y2="262" />
        <line x1="240" y1="200" x2="202" y2="176" strokeWidth="1.5" opacity="0.8" />
        <line x1="534" y1="184" x2="556" y2="142" />
        <line x1="534" y1="216" x2="556" y2="260" />
        <line x1="534" y1="200" x2="554" y2="206" strokeWidth="1.5" opacity="0.8" />
      </g>

      {/* rear wing */}
      <g>
        <rect x="70" y="130" width="62" height="12" rx="2" fill="#0d1219" stroke="#2b3546" strokeWidth="0.8" />
        <rect x="70" y="258" width="62" height="12" rx="2" fill="#0d1219" stroke="#2b3546" strokeWidth="0.8" />
        <rect
          x="78"
          y="144"
          width="28"
          height="112"
          rx="3"
          fill="url(#wingGrad)"
          stroke={isHot('rearWing') ? cyan : '#3a4659'}
          strokeWidth={isHot('rearWing') ? 1.8 : 1}
        />
        <rect
          x="108"
          y="149"
          width="13"
          height="102"
          rx="2.5"
          fill="#1a2432"
          stroke={isHot('rearWing') ? cyan : '#46546a'}
          strokeWidth="0.9"
        />
        <line x1="106" y1="147" x2="106" y2="253" stroke="#0a0f16" strokeWidth="2.4" />
        <line x1="87" y1="150" x2="87" y2="250" stroke={accent} strokeWidth="1.6" opacity="0.85" />
        <line x1="98" y1="150" x2="98" y2="250" stroke="#334052" strokeWidth="0.8" />
        <rect x="121" y="184" width="20" height="5" rx="1" fill="#2a3444" />
        <rect x="121" y="211" width="20" height="5" rx="1" fill="#2a3444" />
        <rect x="122" y="160" width="8" height="80" rx="2" fill="#141d29" stroke="#384557" strokeWidth="0.7" />
        <g stroke="#47546b" strokeWidth="1">
          <line x1="90" y1="150" x2="90" y2="250" />
          <line x1="103" y1="150" x2="103" y2="250" />
        </g>
        <circle cx="114" cy="200" r="3.4" fill="#0b1018" stroke="#4a586e" strokeWidth="0.8" />
        {activePart === 'rearWing' && (
          <>
            <line x1="107" y1="147" x2="107" y2="253" stroke={cyan} strokeWidth="1.2" strokeDasharray="3 3" />
            <text x="96" y="121" textAnchor="middle" fontFamily="'DM Sans Variable',sans-serif" fontSize="9" letterSpacing="1.6" fill={cyan}>
              DRS
            </text>
          </>
        )}
      </g>
      <rect x="62" y="124" width="90" height="152" fill="transparent" {...zoneProps('rearWing')} />

      {/* body */}
      <g>
        <path
          d="M 132 184 L 172 178 C 218 172 252 168 282 162 C 312 152 346 148 380 150 L 414 156 C 438 150 462 152 476 162 L 500 170 L 552 181 L 630 192 L 682 198 L 690 200 L 690 204 L 630 208 L 552 219 L 500 230 L 476 238 C 462 248 438 250 414 244 L 380 250 C 346 252 312 248 282 238 C 252 232 218 228 172 222 L 132 216 Z"
          fill="url(#bodyGrad)"
          stroke="#33405a"
          strokeWidth="1.1"
        />
        {/* diffuser strakes */}
        <g stroke="#2c384b" strokeWidth="1.2">
          <line x1="136" y1="176" x2="160" y2="182" />
          <line x1="136" y1="190" x2="160" y2="192" />
          <line x1="136" y1="210" x2="160" y2="208" />
          <line x1="136" y1="224" x2="160" y2="218" />
        </g>
        <path d="M 132 184 L 160 182 M 132 216 L 160 218" stroke={accent} strokeWidth="1.4" opacity="0.55" />
        {/* floor edge + stay */}
        <path d="M 300 181 L 470 177" stroke="#0b1017" strokeWidth="1.8" opacity="0.85" />
        <path d="M 300 219 L 470 223" stroke="#0b1017" strokeWidth="1.8" opacity="0.85" />
        <path d="M 318 181 L 334 176 M 366 179 L 380 175" stroke="#3d4a5f" strokeWidth="1" />
        <path d="M 318 219 L 334 224 M 366 221 L 380 225" stroke="#3d4a5f" strokeWidth="1" />
        {/* sidepods */}
        <path d="M 272 165 C 304 155 340 150 372 152 L 416 158 C 404 170 366 178 330 180 L 280 181 Z" fill="#1a2332" stroke="#2d3a4f" strokeWidth="0.9" />
        <path d="M 272 235 C 304 245 340 250 372 248 L 416 242 C 404 230 366 222 330 220 L 280 219 Z" fill="#1a2332" stroke="#2d3a4f" strokeWidth="0.9" />
        <path d="M 286 172 L 332 166" stroke="#40506a" strokeWidth="0.8" />
        <path d="M 286 228 L 332 234" stroke="#40506a" strokeWidth="0.8" />
        {/* sidepod inlets */}
        <ellipse cx="462" cy="172" rx="9" ry="6.5" fill="#05080c" stroke="#4a586e" strokeWidth="0.9" transform="rotate(-12 462 172)" />
        <ellipse cx="462" cy="228" rx="9" ry="6.5" fill="#05080c" stroke="#4a586e" strokeWidth="0.9" transform="rotate(12 462 228)" />
        {/* cooling louvres */}
        <g stroke="#0f1621" strokeWidth="1.2">
          <line x1="308" y1="167" x2="314" y2="173" />
          <line x1="320" y1="165" x2="326" y2="171" />
          <line x1="332" y1="164" x2="338" y2="170" />
          <line x1="308" y1="233" x2="314" y2="227" />
          <line x1="320" y1="235" x2="326" y2="229" />
          <line x1="332" y1="236" x2="338" y2="230" />
        </g>
        {/* engine cover spine + livery */}
        <path d="M 156 200 L 450 200" stroke="#0c121b" strokeWidth="2" opacity="0.75" />
        <path d="M 176 194 L 454 192" stroke={accent} strokeWidth="1.4" opacity="0.8" />
        <path d="M 176 206 L 454 208" stroke={accent} strokeWidth="1.4" opacity="0.8" />
        <path d="M 300 190 L 446 189 M 300 210 L 446 211" stroke="#0e1520" strokeWidth="2.2" opacity="0.6" />
        <text x="212" y="203.5" fontFamily="'DM Sans Variable',sans-serif" fontSize="11" fontWeight="600" letterSpacing="2.4" fill="#cfd8e6" opacity="0.55">
          APEX
        </text>
        {/* fuel filler + antenna */}
        <circle cx="330" cy="200" r="3" fill="#111823" stroke="#4a566b" strokeWidth="0.8" />
        <line x1="452" y1="200" x2="452" y2="194" stroke="#55637a" strokeWidth="1.2" />

        {/* cockpit */}
        <rect x="472" y="180" width="64" height="40" rx="19" fill="#05080c" stroke="#3a4759" strokeWidth="1.2" />
        <rect x="477" y="184" width="54" height="32" rx="15" fill="url(#cockpitGrad)" />
        <rect x="479" y="186" width="50" height="28" rx="13" fill="none" stroke="#1b2534" strokeWidth="0.9" />
        {/* halo + central pillar */}
        <path
          d="M 464 176 C 500 168 534 180 538 200 C 534 220 500 232 464 224"
          fill="none"
          stroke={accent}
          strokeWidth="5.2"
          strokeLinecap="round"
          opacity="0.92"
        />
        <path d="M 464 176 C 470 200 470 200 464 224" fill="none" stroke={accent} strokeWidth="4" opacity="0.85" />
        <path d="M 538 200 L 570 200" stroke={accent} strokeWidth="2.6" opacity="0.95" />
        {/* driver helmet + visor */}
        <circle cx="500" cy="200" r="8.6" fill="#c7d2e2" />
        <path d="M 492 200 L 509 200" stroke="#0c121b" strokeWidth="3" />
        {[0, 1, 2, 3].map((i) => (
          <line key={i} x1={478 + i * 11} y1="190" x2={480 + i * 11} y2="210" stroke="#26313f" strokeWidth="0.8" opacity="0.6" />
        ))}
        {/* mirrors */}
        <rect x="536" y="167" width="15" height="6" rx="2" fill="#2b3648" stroke="#48556b" strokeWidth="0.7" />
        <rect x="536" y="227" width="15" height="6" rx="2" fill="#2b3648" stroke="#48556b" strokeWidth="0.7" />
        <line x1="544" y1="173" x2="548" y2="180" stroke="#48556b" strokeWidth="1" />
        <line x1="544" y1="227" x2="548" y2="220" stroke="#48556b" strokeWidth="1" />
        {/* nose cone */}
        <path
          d="M 662 188 C 684 187 702 191 716 196 L 716 204 C 702 209 684 213 662 212 Z"
          fill="url(#noseGrad)"
          stroke="#3a4759"
          strokeWidth="1"
        />
        <path d="M 664 194 L 710 196 M 664 206 L 710 204" stroke={accent} strokeWidth="1.2" opacity="0.8" />
        <path d="M 552 194 L 660 194 M 552 206 L 660 206" stroke={accent} strokeWidth="1.2" opacity="0.7" />
        <text x="608" y="204.5" textAnchor="middle" fontFamily="'DM Sans Variable',sans-serif" fontSize="13" fontWeight="700" letterSpacing="1" fill={accent}>
          {number}
        </text>
        <text x="648" y="203" textAnchor="middle" fontFamily="'DM Sans Variable',sans-serif" fontSize="8" letterSpacing="1.5" fill="#8a97ad">
          {code}
        </text>
        {/* camera pods */}
        <rect x="560" y="185" width="9" height="4" rx="1" fill="#1c2637" />
        <rect x="560" y="211" width="9" height="4" rx="1" fill="#1c2637" />
      </g>

      <rect x="148" y="146" width="288" height="108" fill="transparent" {...zoneProps('powerUnit')} />

      {/* front wing */}
      <g>
        <rect x="614" y="62" width="80" height="12" rx="2" fill="#0d1219" stroke="#2b3546" strokeWidth="0.8" />
        <rect x="614" y="326" width="80" height="12" rx="2" fill="#0d1219" stroke="#2b3546" strokeWidth="0.8" />
        {[
          { x: 622, w: 17 },
          { x: 645, w: 17 },
          { x: 668, w: 22 },
        ].map((e, i) => (
          <rect
            key={i}
            x={e.x}
            y="80"
            width={e.w}
            height="240"
            rx="6"
            fill={i === 2 ? '#1d2839' : 'url(#wingGrad)'}
            stroke={isHot('frontWing') ? cyan : i === 2 ? '#46546a' : '#334054'}
            strokeWidth={isHot('frontWing') ? 1.6 : 0.9}
          />
        ))}
        <line x1="668" y1="86" x2="668" y2="314" stroke="#090d13" strokeWidth="2.4" opacity="0.9" />
        <line x1="691" y1="88" x2="691" y2="312" stroke={accent} strokeWidth="1.8" opacity="0.9" />
        <line x1="645" y1="88" x2="645" y2="312" stroke="#0c1118" strokeWidth="1.6" opacity="0.8" />
        <g stroke="#43516a" strokeWidth="0.9" opacity="0.9">
          <line x1="622" y1="120" x2="690" y2="120" />
          <line x1="622" y1="160" x2="690" y2="160" />
          <line x1="622" y1="240" x2="690" y2="240" />
          <line x1="622" y1="280" x2="690" y2="280" />
        </g>
        <rect x="606" y="188" width="18" height="5" rx="1" fill="#2a3444" />
        <rect x="606" y="207" width="18" height="5" rx="1" fill="#2a3444" />
        <path d="M 616 70 L 622 78 M 616 330 L 622 322" stroke="#46546a" strokeWidth="1" />
      </g>
      <rect x="604" y="58" width="112" height="284" fill="transparent" {...zoneProps('frontWing')} />

      {/* brake ducts */}
      {[
        { x: 196, y: 92, flip: false },
        { x: 196, y: 236, flip: true },
        { x: 548, y: 96, flip: false },
        { x: 548, y: 242, flip: true },
      ].map((d, i) => (
        <g key={i} opacity="0.95">
          <path
            d={
              d.flip
                ? `M ${d.x + 10} ${d.y + 2} Q ${d.x - 3} ${d.y + 7} ${d.x - 1} ${d.y + 18} L ${d.x + 10} ${d.y + 20} Z`
                : `M ${d.x + 10} ${d.y + 20} Q ${d.x - 3} ${d.y + 15} ${d.x - 1} ${d.y + 4} L ${d.x + 10} ${d.y + 2} Z`
            }
            fill="#0a0e14"
            stroke="#41506a"
            strokeWidth="0.9"
          />
          <line x1={d.x + 3} y1={d.flip ? d.y + 6 : d.y + 6} x2={d.x + 3} y2={d.flip ? d.y + 16 : d.y + 16} stroke="#2b3648" strokeWidth="1" />
        </g>
      ))}

      {/* wheels */}
      {wheels.map((w, i) => {
        const cx = w.x + 23
        const cy = w.y + w.h / 2
        return (
          <g key={i} {...zoneProps('tyres')}>
            <rect
              x={w.x}
              y={w.y}
              width="46"
              height={w.h}
              rx="15"
              fill="url(#tyreGrad)"
              stroke={wheelStroke}
              strokeWidth={isHot('tyres') ? 1.8 : 1.3}
            />
            <rect x={w.x + 4} y={w.y + 5} width="38" height={w.h - 10} rx="11" fill="none" stroke="#232c3b" strokeWidth="0.9" />
            <rect x={w.x + 7} y={w.y + 9} width="3.2" height={w.h - 18} rx="1.6" fill="#0b1017" />
            <rect x={w.x + 36} y={w.y + 9} width="2.4" height={w.h - 18} rx="1.2" fill={tyre.color} opacity="0.95" />
            <g stroke="#1a2230" strokeWidth="1.6">
              <line x1={w.x + 12} y1={w.y + 18} x2={w.x + 34} y2={w.y + 18} />
              <line x1={w.x + 12} y1={cy} x2={w.x + 34} y2={cy} />
              <line x1={w.x + 12} y1={w.y + w.h - 18} x2={w.x + 34} y2={w.y + w.h - 18} />
            </g>
            <g stroke="#2e3a4d" strokeWidth="0.8">
              <line x1={w.x + 12} y1={w.y + 30} x2={w.x + 34} y2={w.y + 30} />
              <line x1={w.x + 12} y1={w.y + w.h - 30} x2={w.x + 34} y2={w.y + w.h - 30} />
            </g>
            <circle cx={cx} cy={cy} r="8" fill="#0b1017" stroke={tyre.color} strokeWidth="1.1" />
            <text
              x={cx}
              y={cy + 3.4}
              textAnchor="middle"
              fontFamily="'DM Sans Variable',sans-serif"
              fontSize="10"
              fontWeight="800"
              fill={tyre.color}
            >
              {tyreLetter[setup.tyreCompound]}
            </text>
          </g>
        )
      })}

      {/* brakes */}
      {brakes.map((b, i) => (
        <g key={i} {...zoneProps('brakes')}>
          <circle cx={b.cx} cy={b.cy} r="13.5" fill="#0a0e14" stroke={isHot('brakes') ? cyan : '#556177'} strokeWidth="1.4" />
          <circle cx={b.cx} cy={b.cy} r="8.6" fill="none" stroke="#334052" strokeWidth="0.8" strokeDasharray="2 2" />
          <circle cx={b.cx} cy={b.cy} r="3.4" fill="#1d2838" stroke="#4b5a72" strokeWidth="0.8" />
          <path
            d={`M ${b.cx - 15} ${b.cy - 6} A 16 16 0 0 1 ${b.cx - 3} ${b.cy - 16}`}
            fill="none"
            stroke={accent}
            strokeWidth="2.2"
            opacity="0.85"
          />
        </g>
      ))}

      {/* dim everything except the hovered part */}
      {!focus && (
        <rect
          x="0"
          y="0"
          width="760"
          height="420"
          fill="rgb(var(--c-base))"
          opacity={preview ? 0.74 : 0}
          mask="url(#partDimMask)"
          pointerEvents="none"
          style={{ transition: 'opacity 200ms ease' }}
        />
      )}

      {/* highlight overlays */}
      <g fill="none" stroke={cyan} strokeWidth="1.4" strokeDasharray="5 4" filter="url(#selectGlow)" pointerEvents="none">
        {isHot('frontWing') && <rect x="606" y="58" width="110" height="284" rx="4" />}
        {isHot('rearWing') && <rect x="66" y="126" width="92" height="148" rx="4" />}
        {isHot('powerUnit') && <rect x="148" y="146" width="290" height="108" rx="4" />}
        {isHot('suspension') &&
          [
            [240, 184, 200, 140],
            [242, 220, 200, 262],
            [534, 184, 556, 142],
            [534, 216, 556, 260],
          ].map((l, i) => (
            <line key={i} x1={l[0]} y1={l[1]} x2={l[2]} y2={l[3]} strokeWidth="7" strokeOpacity="0.35" strokeDasharray="none" />
          ))}
        {isHot('brakes') &&
          brakes.map((b, i) => <circle key={i} cx={b.cx} cy={b.cy} r="18" />)}
        {isHot('tyres') &&
          wheels.map((w, i) => (
            <rect key={i} x={w.x - 4} y={w.y - 4} width="54" height={w.h + 8} rx="16" />
          ))}
      </g>

      {/* callouts */}
      {!focus && (
        <g fontFamily="'DM Sans Variable','Noto Sans SC Variable',sans-serif">
          <Callout
            part="frontWing"
            active={isHot('frontWing')}
            x={756}
            y={26}
            anchor="end"
            label={tr('FRONT WING', '前翼')}
            code={`${PART_INFO.frontWing.code} · ${setup.frontWing}`}
            line={[686, 70, 736, 40]}
            onSelect={onSelect}
            onHover={setPreview}
          />
          <Callout
            part="rearWing"
            active={isHot('rearWing')}
            x={4}
            y={26}
            anchor="start"
            label={tr('REAR WING', '尾翼')}
            code={`${PART_INFO.rearWing.code} · ${setup.rearWing}`}
            line={[98, 136, 58, 42]}
            onSelect={onSelect}
            onHover={setPreview}
          />
          <Callout
            part="powerUnit"
            active={isHot('powerUnit')}
            x={330}
            y={26}
            anchor="middle"
            label={tr('POWER UNIT', '动力单元')}
            code={`${PART_INFO.powerUnit.code} · ${setup.powerUnit}`}
            line={[330, 150, 330, 40]}
            onSelect={onSelect}
            onHover={setPreview}
          />
          <Callout
            part="suspension"
            active={isHot('suspension')}
            x={238}
            y={402}
            anchor="middle"
            label={tr('SUSPENSION', '悬挂')}
            code={`${PART_INFO.suspension.code} · ${setup.suspension}`}
            line={[244, 258, 238, 388]}
            onSelect={onSelect}
            onHover={setPreview}
          />
          <Callout
            part="brakes"
            active={isHot('brakes')}
            x={548}
            y={402}
            anchor="middle"
            label={tr('BRAKES', '制动')}
            code={`${PART_INFO.brakes.code} · ${setup.brakes}`}
            line={[574, 294, 540, 388]}
            onSelect={onSelect}
            onHover={setPreview}
          />
          <Callout
            part="tyres"
            active={isHot('tyres')}
            x={656}
            y={402}
            anchor="middle"
            label={tr('TYRES', '轮胎')}
            code={`${tyreName(setup.tyreCompound, lang)} · ${tyreLetter[setup.tyreCompound]}`}
            line={[602, 306, 644, 388]}
            onSelect={onSelect}
            onHover={setPreview}
          />
        </g>
      )}

      {!focus && <EngineeringOverlay overlay={overlay} setup={setup} />}

      {!focus && (
        <g stroke="#3d4a5f" strokeWidth="0.8" fill="#48546a" fontFamily="'DM Sans Variable',sans-serif" fontSize="9" letterSpacing="1.2">
          <line x1="18" y1="404" x2="78" y2="404" />
          <line x1="18" y1="398" x2="18" y2="410" />
          <line x1="48" y1="401" x2="48" y2="407" />
          <line x1="78" y1="398" x2="78" y2="410" />
          <text x="18" y="394" stroke="none">0</text>
          <text x="70" y="394" stroke="none">2 M</text>
        </g>
      )}
    </svg>
  )
}

function EngineeringOverlay({ overlay, setup }: { overlay: CarOverlay; setup: CarSetup }) {
  const { tr } = useI18n()
  if (!overlay) return null
  const cyan = 'rgb(var(--c-cyan))'
  const amber = 'rgb(var(--c-amber))'

  if (overlay === 'brake') {
    const force = setup.brakes / 100
    const discs = [
      { cx: 204, cy: 130 },
      { cx: 204, cy: 270 },
      { cx: 550, cy: 130 },
      { cx: 550, cy: 270 },
    ]
    return (
      <g pointerEvents="none">
        {discs.map((d) => (
          <g key={`${d.cx}-${d.cy}`}>
            <circle cx={d.cx} cy={d.cy} r={18 + force * 5} fill="none" stroke={amber} strokeOpacity={0.18 + force * 0.4} strokeWidth="1.2" strokeDasharray="3 3" />
            <circle cx={d.cx} cy={d.cy} r={11} fill="none" stroke={amber} strokeOpacity={0.35 + force * 0.55} strokeWidth="2.4" />
            <circle cx={d.cx} cy={d.cy} r={4} fill={amber} fillOpacity={0.35 + force * 0.5} />
            {[0, 90, 180, 270].map((deg) => {
              const rad = (deg * Math.PI) / 180
              const r1 = 13
              const r2 = 17 + force * 4
              return (
                <line
                  key={deg}
                  x1={d.cx + Math.cos(rad) * r1}
                  y1={d.cy + Math.sin(rad) * r1}
                  x2={d.cx + Math.cos(rad) * r2}
                  y2={d.cy + Math.sin(rad) * r2}
                  stroke={amber}
                  strokeOpacity={0.4 + force * 0.5}
                  strokeWidth="1.4"
                />
              )
            })}
          </g>
        ))}
        <g fontFamily="'DM Sans Variable','Noto Sans SC Variable',sans-serif" letterSpacing="1.2">
          <text x="756" y="396" textAnchor="end" fontSize="10" fill={amber}>
            {tr(`BRAKE FORCE ${setup.brakes}/100 · SCHEMATIC`, `制动力 ${setup.brakes}/100 · 原理示意`)}
          </text>
          <text x="756" y="409" textAnchor="end" fontSize="9" fill="#5b677d">
            {tr('No front/rear bias data modelled', '模型不含前后制动力分配')}
          </text>
        </g>
      </g>
    )
  }

  const front = 0.25 + setup.frontWing / 160
  const rear = 0.2 + setup.rearWing / 170
  return (
    <g pointerEvents="none">
      <defs>
        <marker id="flowHead" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto">
          <path d="M0 0 L6 3.5 L0 7 Z" fill={cyan} fillOpacity="0.7" />
        </marker>
      </defs>
      {[104, 168, 252, 316].map((y, i) => {
        const bow = i === 1 ? 16 : i === 2 ? 14 : 6
        return (
          <path
            key={y}
            d={`M742 ${y} C 660 ${y}, 630 ${y - bow}, 520 ${y - bow} S 360 ${y + bow}, 250 ${y + bow} S 130 ${y}, 58 ${y}`}
            fill="none"
            stroke={cyan}
            strokeOpacity={0.14 + front * 0.18}
            strokeWidth="1"
            strokeDasharray="6 7"
            markerEnd="url(#flowHead)"
          />
        )
      })}
      <rect x="612" y="94" width="38" height="232" rx="6" fill={cyan} fillOpacity={0.05 + front * 0.1} stroke={cyan} strokeOpacity={0.25} />
      <rect x="88" y="102" width="34" height="216" rx="6" fill={cyan} fillOpacity={0.04 + rear * 0.08} stroke={cyan} strokeOpacity={0.22} />
      {[126, 210, 294].map((y) => (
        <path key={y} d={`M 686 ${y} l -16 0 m 4 -4 l -4 4 l 4 4`} stroke={cyan} strokeOpacity={0.3 + front * 0.5} strokeWidth="1.3" fill="none" />
      ))}
      {[128, 210, 292].map((y, i) => (
        <path
          key={y}
          d={`M 74 ${y} q -14 ${i % 2 ? -8 : 8} -28 0 q -10 ${i % 2 ? 6 : -6} -20 0`}
          stroke={cyan}
          strokeOpacity={0.12 + rear * 0.35}
          strokeWidth="1"
          fill="none"
        />
      ))}
      <g fontFamily="'DM Sans Variable','Noto Sans SC Variable',sans-serif" letterSpacing="1.2">
        <text x="756" y="396" textAnchor="end" fontSize="10" fill={cyan}>
          {tr('AIRFLOW · SCHEMATIC', '气流 · 原理示意')}
        </text>
        <text x="756" y="409" textAnchor="end" fontSize="9" fill="#5b677d">
          {tr('Not CFD — flow direction only', '非 CFD — 仅表示方向')}
        </text>
      </g>
    </g>
  )
}

function Callout({
  part,
  active,
  x,
  y,
  anchor,
  label,
  code,
  line,
  onSelect,
  onHover,
}: {
  part: SelectablePart
  active: boolean
  x: number
  y: number
  anchor: 'start' | 'middle' | 'end'
  label: string
  code: string
  line: [number, number, number, number]
  onSelect: (part: SelectablePart) => void
  onHover: (part: SelectablePart | null) => void
}) {
  const color = active ? 'rgb(var(--c-cyan))' : '#7c8799'
  return (
    <g
      onMouseEnter={() => onHover(part)}
      onMouseLeave={() => onHover(null)}
      onClick={() => onSelect(part)}
      style={{ cursor: 'pointer' }}
    >
      <polyline points={line.join(',')} fill="none" stroke={active ? 'rgb(var(--c-cyan))' : '#3d4a5f'} strokeWidth="0.9" />
      <circle cx={line[0]} cy={line[1]} r="2.4" fill={active ? 'rgb(var(--c-cyan))' : '#3d4a5f'} />
      <circle cx={line[2]} cy={line[3]} r="2" fill={active ? 'rgb(var(--c-cyan))' : '#3d4a5f'} />
      <text x={x} y={y} textAnchor={anchor} fontSize="10" letterSpacing="1.6" fill={color} fontWeight={active ? 700 : 400}>
        {label}
      </text>
      <text x={x} y={y + 11} textAnchor={anchor} fontSize="9" letterSpacing="1.2" fill={active ? '#7dd3fc' : '#4e5b70'}>
        {code}
      </text>
    </g>
  )
}

export function CarSideView({
  setup,
  accent,
  number,
  code,
}: {
  setup: CarSetup
  accent: string
  number: number
  code: string
}) {
  const { tr } = useI18n()
  const rearAngle = (10 + setup.rearWing * 0.22).toFixed(1)
  const frontAngle = (6 + setup.frontWing * 0.16).toFixed(1)
  const compound = TYRE_SPECS[setup.tyreCompound]

  return (
    <svg viewBox="0 0 760 340" className="h-full w-full" preserveAspectRatio="xMidYMid meet" aria-label={tr('Car side view engineering drawing', '赛车侧视工程图')}>
      <defs>
        <linearGradient id="sideGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#263247" />
          <stop offset="0.55" stopColor="#151d2a" />
          <stop offset="1" stopColor="#0e141e" />
        </linearGradient>
        <linearGradient id="floorGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1a2433" />
          <stop offset="1" stopColor="#0a0e14" />
        </linearGradient>
        <marker id="flowArrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
          <path d="M0 0 L6 3 L0 6 Z" fill="rgb(var(--c-cyan))" opacity="0.7" />
        </marker>
      </defs>

      {/* aero flow */}
      <g fill="none" stroke="rgb(var(--c-cyan))" strokeOpacity="0.24" strokeWidth="1" markerEnd="url(#flowArrow)">
        <path d="M 120 96 C 300 66 500 74 716 108" />
        <path d="M 140 110 C 310 84 500 92 700 120" />
        <path d="M 180 286 C 360 296 540 292 700 274" />
        <path d="M 260 76 C 420 58 560 62 700 88" strokeOpacity="0.16" strokeDasharray="3 4" />
      </g>
      <text x="470" y="62" fontFamily="'DM Sans Variable','Noto Sans SC Variable',sans-serif" fontSize="9" letterSpacing="1.6" fill="#3d7b94">
        {tr('DOWNFORCE', '下压力')}
      </text>

      {/* rear wing (angle reflects setup) */}
      <g transform={`rotate(${-4 - setup.rearWing * 0.14} 110 158)`}>
        <rect x="74" y="143" width="78" height="8" rx="2" fill="#1c2637" stroke={accent} strokeOpacity="0.5" strokeWidth="0.8" />
        <rect x="80" y="158" width="68" height="7" rx="2" fill="#18202e" stroke="#3b4759" strokeWidth="0.8" />
        <path d="M 72 141 C 94 135 122 135 152 141 L 152 149 C 122 143 94 143 72 149 Z" fill="#222d40" stroke="#4a586e" strokeWidth="0.8" />
        <line x1="84" y1="144" x2="144" y2="141" stroke={accent} strokeWidth="1.2" opacity="0.7" />
        <line x1="90" y1="160" x2="142" y2="158" stroke="#556378" strokeWidth="0.8" />
      </g>
      <rect x="72" y="152" width="10" height="58" rx="1" fill="#0e131b" stroke="#3a4659" strokeWidth="0.8" />
      <path d="M 112 168 L 126 198" stroke="#3b4759" strokeWidth="4" />
      <path d="M 132 202 C 140 190 152 178 160 166" fill="none" stroke="#3f4c61" strokeWidth="5" />
      <path d="M 132 202 C 140 190 152 178 160 166" fill="none" stroke={accent} strokeWidth="1.1" opacity="0.6" />
      {/* beam wing */}
      <path d="M 84 206 C 100 202 118 202 132 206 L 132 212 C 118 208 100 208 84 212 Z" fill="#1a2331" stroke="#3b4759" strokeWidth="0.8" />
      <text x="54" y="118" fontFamily="'DM Sans Variable','Noto Sans SC Variable',sans-serif" fontSize="9" letterSpacing="1.2" fill="#7c8799">
        {tr('RW FLAP', '尾翼襟翼')}
      </text>
      <text x="54" y="108" fontFamily="'DM Sans Variable',sans-serif" fontSize="11" letterSpacing="1" fill="#c8d2e2">
        {rearAngle}°
      </text>

      {/* body */}
      <path
        d="M 92 246 L 96 226 C 110 212 138 206 166 202 C 220 196 268 188 310 178 C 350 170 390 158 414 146 L 436 130 C 448 120 464 116 478 120 L 494 126 C 508 132 512 144 510 154 L 506 164 C 540 170 580 176 620 185 L 690 199 L 744 210 L 752 216 L 744 226 C 690 232 620 236 580 238 L 470 234 C 430 242 390 245 350 245 L 196 247 Z"
        fill="url(#sideGrad)"
        stroke="#36435a"
        strokeWidth="1.1"
      />
      {/* floor + diffuser */}
      <path d="M 168 246 L 420 240 L 470 234 L 420 246 L 196 247 Z" fill="url(#floorGrad)" stroke="#2b3648" strokeWidth="0.8" />
      <g stroke="#48566d" strokeWidth="0.9">
        <line x1="104" y1="248" x2="150" y2="246" />
        <line x1="110" y1="252" x2="150" y2="248" />
        <line x1="90" y1="244" x2="110" y2="244" />
      </g>
      <path d="M 96 247 L 196 247 L 420 240" stroke="#48566d" strokeWidth="0.8" strokeDasharray="2 3" />
      {/* sidepod inlet + bodywork */}
      <path d="M 478 170 C 512 178 560 184 612 190 L 672 198 L 672 214 C 620 212 566 208 520 202 L 478 196 Z" fill="#121a26" stroke="#2c384b" strokeWidth="0.8" opacity="0.9" />
      <path d="M 482 178 L 524 182 L 520 197 L 486 193 Z" fill="#070b11" stroke="#3a4659" strokeWidth="0.9" />
      <path d="M 488 181 L 516 184" stroke="#1f2a39" strokeWidth="0.9" />
      <path d="M 528 196 C 560 202 610 208 676 214" stroke="#141c29" strokeWidth="5" opacity="0.8" />
      <path d="M 528 200 C 566 206 616 210 676 216" stroke={accent} strokeWidth="1.1" opacity="0.6" />
      <g stroke="#0e151f" strokeWidth="1.2">
        <line x1="548" y1="190" x2="554" y2="198" />
        <line x1="562" y1="192" x2="568" y2="200" />
        <line x1="576" y1="194" x2="582" y2="202" />
      </g>
      {/* cockpit + driver */}
      <path d="M 462 160 C 472 148 506 144 522 156 L 522 168 C 500 166 474 170 464 176 Z" fill="#070b11" stroke="#39465b" strokeWidth="0.8" />
      <path d="M 470 162 C 480 158 506 158 514 164" fill="none" stroke="#2b3648" strokeWidth="2.4" />
      <circle cx="496" cy="152" r="15" fill="#c8d2e2" />
      <path d="M 484 150 C 492 146 502 146 508 150" stroke="#0c121b" strokeWidth="3" fill="none" />
      <path d="M 486 154 C 492 156 501 156 506 153" stroke="#0c121b" strokeWidth="2.2" fill="none" />
      <path d="M 466 160 C 480 134 514 132 530 152" fill="none" stroke={accent} strokeWidth="4.5" strokeLinecap="round" />
      <path d="M 530 152 L 540 160" stroke={accent} strokeWidth="3" strokeLinecap="round" />
      {/* airbox */}
      <path d="M 414 140 C 420 121 440 112 458 114 C 478 116 490 128 492 145 L 474 151 L 424 149 Z" fill="url(#sideGrad)" stroke="#36435a" strokeWidth="0.9" />
      <path d="M 436 126 C 446 120 462 120 472 127 C 464 134 450 136 436 132 Z" fill="#05080c" stroke="#2b3648" strokeWidth="0.8" />
      <line x1="428" y1="147" x2="486" y2="147" stroke="#2b3648" strokeWidth="0.9" />
      {/* livery + number */}
      <path d="M 176 208 L 486 194" stroke={accent} strokeWidth="1.4" opacity="0.8" />
      <path d="M 532 186 L 700 208" stroke={accent} strokeWidth="1.2" opacity="0.65" />
      <text x="238" y="225" fontFamily="'DM Sans Variable',sans-serif" fontSize="12" fontWeight="700" letterSpacing="1" fill={accent} opacity="0.95">
        {number}
      </text>
      <text x="260" y="224" fontFamily="'DM Sans Variable',sans-serif" fontSize="8" letterSpacing="1.5" fill="#7d8a9e">
        {code}
      </text>

      {/* wheels */}
      {[
        { cx: 180, cy: 220, r: 46, rim: 26 },
        { cx: 580, cy: 224, r: 40, rim: 22 },
      ].map((w, i) => (
        <g key={i}>
          <circle cx={w.cx} cy={w.cy} r={w.r} fill="#0a0d12" stroke="#2b3444" strokeWidth="1.6" />
          <circle cx={w.cx} cy={w.cy} r={w.r - 5} fill="none" stroke={compound.color} strokeWidth="1.6" opacity="0.85" />
          <circle cx={w.cx} cy={w.cy} r={w.r - 9} fill="none" stroke="#202a38" strokeWidth="0.8" strokeDasharray="2 4" />
          <circle cx={w.cx} cy={w.cy} r={w.rim} fill="#141b25" stroke="#4a566b" strokeWidth="1.1" />
          <circle cx={w.cx} cy={w.cy} r={w.rim - 9} fill={compound.color} opacity="0.22" />
          <circle cx={w.cx} cy={w.cy} r="5" fill="#2b3648" />
          {[0, 60, 120, 180, 240, 300].map((deg) => {
            const rad = (deg * Math.PI) / 180
            return (
              <line
                key={deg}
                x1={w.cx + Math.cos(rad) * 6}
                y1={w.cy + Math.sin(rad) * 6}
                x2={w.cx + Math.cos(rad) * (w.rim - 4)}
                y2={w.cy + Math.sin(rad) * (w.rim - 4)}
                stroke="#3d4a5e"
                strokeWidth="2"
              />
            )
          })}
          <path
            d={`M ${w.cx - w.rim - 2} ${w.cy - 8} A ${w.rim + 2} ${w.rim + 2} 0 0 1 ${w.cx - 6} ${w.cy - w.rim - 2}`}
            fill="none"
            stroke="#ff5b5b"
            strokeWidth="3"
            opacity="0.6"
          />
        </g>
      ))}

      {/* brake ducts */}
      <path d="M 150 176 C 142 184 142 202 150 212 L 160 206 L 160 182 Z" fill="#0a0e14" stroke="#41506a" strokeWidth="0.8" />
      <path d="M 600 190 C 592 198 592 216 600 226 L 610 220 L 610 196 Z" fill="#0a0e14" stroke="#41506a" strokeWidth="0.8" />

      {/* suspension */}
      <g stroke="#3d4a5e" strokeWidth="2.4" strokeLinecap="round">
        <line x1="214" y1="212" x2="180" y2="200" />
        <line x1="214" y1="232" x2="180" y2="242" />
        <line x1="540" y1="214" x2="580" y2="206" />
        <line x1="540" y1="226" x2="580" y2="238" />
      </g>
      <g stroke="#55637a" strokeWidth="1.2">
        <line x1="214" y1="220" x2="180" y2="220" />
        <line x1="540" y1="220" x2="580" y2="224" />
      </g>

      {/* front wing */}
      <g transform={`rotate(${setup.frontWing * 0.035} 742 226)`}>
        <rect x="700" y="196" width="8" height="46" rx="1" fill="#0e131b" stroke="#3a4659" strokeWidth="0.8" />
        <rect x="724" y="194" width="10" height="42" rx="1" fill="#0e131b" stroke="#3a4659" strokeWidth="0.8" />
        <path d="M 704 218 C 720 214 734 214 752 218 L 752 224 C 734 220 720 220 704 224 Z" fill="#222d40" stroke="#4a586e" strokeWidth="0.8" />
        <path d="M 712 210 C 725 207 738 207 750 210 L 750 214 C 738 211 725 211 712 214 Z" fill="#1a2331" stroke="#3b4759" strokeWidth="0.7" />
        <path d="M 718 203 C 729 201 739 201 748 203 L 748 206 C 739 204 729 204 718 206 Z" fill="#16202d" stroke="#36435a" strokeWidth="0.6" />
        <line x1="706" y1="221" x2="750" y2="221" stroke={accent} strokeWidth="1" opacity="0.7" />
      </g>
      <text x="646" y="190" textAnchor="end" fontFamily="'DM Sans Variable','Noto Sans SC Variable',sans-serif" fontSize="11" letterSpacing="1" fill="#c8d2e2">
        {frontAngle}°
      </text>
      <text x="646" y="180" textAnchor="end" fontFamily="'DM Sans Variable','Noto Sans SC Variable',sans-serif" fontSize="9" letterSpacing="1.2" fill="#7c8799">
        {tr('FW FLAP', '前翼襟翼')}
      </text>

      {/* ground */}
      <line x1="40" y1="268" x2="740" y2="268" stroke="#3b4759" strokeWidth="1" strokeDasharray="6 5" />
      <text x="40" y="280" fontFamily="'DM Sans Variable','Noto Sans SC Variable',sans-serif" fontSize="9" letterSpacing="1.6" fill="#4d5a6f">
        {tr('GROUND DATUM', '地面基准')}
      </text>

      <g fill="#48546a" fontFamily="'DM Sans Variable','Noto Sans SC Variable',sans-serif" fontSize="9" letterSpacing="1.6">
        <text x="18" y="330">{tr('SIDE ELEVATION · AERO PLATFORM', '侧视图 · 空气动力学平台')}</text>
        <text x="742" y="330" textAnchor="end">
          {tr('SPEC APX-01 / REV C', '规格 APX-01 / REV C')}
        </text>
      </g>
    </svg>
  )
}
