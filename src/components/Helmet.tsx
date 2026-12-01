export function Helmet({
  color,
  accent,
  number,
  code,
  className = '',
}: {
  color: string
  accent: string
  number: number
  code: string
  className?: string
}) {
  const uid = `helmet-${code}`
  return (
    <svg viewBox="0 0 120 120" className={className} role="img" aria-label={`${code} helmet`}>
      <defs>
        <linearGradient id={uid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.22" />
          <stop offset="0.35" stopColor="#ffffff" stopOpacity="0.04" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.28" />
        </linearGradient>
        <linearGradient id={`${uid}-visor`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1a2230" />
          <stop offset="0.5" stopColor="#070b11" />
          <stop offset="1" stopColor="#141b26" />
        </linearGradient>
      </defs>
      <path
        d="M 18 58 C 18 28 37 13 60 13 C 83 13 102 28 102 58 L 102 68 C 102 84 90 94 66 94 L 54 94 C 30 94 18 84 18 68 Z"
        fill={color}
        stroke="#090b10"
        strokeWidth="1.4"
      />
      <path
        d="M 18 58 C 18 28 37 13 60 13 C 83 13 102 28 102 58 L 102 68 C 102 84 90 94 66 94 L 54 94 C 30 94 18 84 18 68 Z"
        fill={`url(#${uid})`}
      />
      <path
        d="M 60 13 C 53 28 53 41 55 49 L 65 49 C 67 41 67 28 60 13 Z"
        fill={accent}
        opacity="0.9"
      />
      <path d="M 18 60 C 22 72 26 78 34 83 L 34 90 C 24 86 18 78 18 68 Z" fill="#000" opacity="0.18" />
      <path
        d="M 23 48 C 36 42 84 42 97 48 L 97 61 C 84 67 36 67 23 61 Z"
        fill={`url(#${uid}-visor)`}
        stroke="rgb(var(--c-ink))"
        strokeOpacity="0.14"
        strokeWidth="0.8"
      />
      <path d="M 28 45 C 48 40 74 40 92 45" fill="none" stroke={accent} strokeWidth="1.6" opacity="0.85" />
      <path d="M 30 62 C 48 66 74 66 90 62" fill="none" stroke="rgb(var(--c-cyan))" strokeWidth="0.8" opacity="0.35" />
      <path
        d="M 24 76 C 42 82 78 82 96 76 L 96 82 C 80 92 40 92 24 82 Z"
        fill="#0b0f16"
        opacity="0.75"
      />
      <ellipse cx="60" cy="24" rx="13" ry="4" fill="#0b0f16" opacity="0.55" />
      <text
        x="80"
        y="80"
        textAnchor="middle"
        fontFamily="'DM Sans Variable', sans-serif"
        fontSize="13"
        fontWeight="700"
        fill="rgb(var(--c-ink))"
        stroke="rgb(var(--c-base))"
        strokeWidth="2"
        paintOrder="stroke"
        opacity="0.9"
      >
        {number}
      </text>
    </svg>
  )
}
