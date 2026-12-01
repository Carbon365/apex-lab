/** @type {import('tailwindcss').Config} */
const token = (name) => `rgb(var(--c-${name}) / <alpha-value>)`

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        base: token('base'),
        surface: token('surface'),
        panel: token('panel'),
        raised: token('raised'),
        line: token('line'),
        edge: token('edge'),
        red: token('red'),
        cyan: token('cyan'),
        green: token('green'),
        amber: token('amber'),
        violet: token('violet'),
        ink: token('ink'),
        mute: token('mute'),
        dim: token('dim'),
      },
      fontFamily: {
        display: [
          '"DM Sans Variable"',
          '"DM Sans"',
          '"Noto Sans SC Variable"',
          '"Noto Sans SC"',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          '"PingFang SC"',
          '"Microsoft YaHei"',
          'sans-serif',
        ],
        sans: [
          '"DM Sans Variable"',
          '"DM Sans"',
          '"Noto Sans SC Variable"',
          '"Noto Sans SC"',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          '"PingFang SC"',
          '"Microsoft YaHei"',
          'sans-serif',
        ],
        mono: [
          '"DM Sans Variable"',
          '"DM Sans"',
          '"Noto Sans SC Variable"',
          '"Noto Sans SC"',
          'ui-sans-serif',
          'system-ui',
          'sans-serif',
        ],
        brand: [
          '"Permanent Marker"',
          '"Ma Shan Zheng"',
          '"Kaiti SC"',
          '"STKaiti"',
          'cursive',
        ],
        note: [
          '"Caveat"',
          '"LXGW WenKai"',
          '"Kaiti SC"',
          '"STKaiti"',
          'cursive',
        ],
        hand: [
          '"Permanent Marker"',
          '"Ma Shan Zheng"',
          '"Kaiti SC"',
          '"STKaiti"',
          'cursive',
        ],
      },
      letterSpacing: {
        widest2: '0.32em',
      },
      animation: {
        'pulse-soft': 'pulseSoft 2.2s ease-in-out infinite',
        scan: 'scan 7s linear infinite',
        dash: 'dash 3s linear infinite',
        'rain-fall': 'rainFall 0.9s linear infinite',
      },
      keyframes: {
        pulseSoft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.45' },
        },
        scan: {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(100vh)' },
        },
        dash: {
          to: { strokeDashoffset: '-240' },
        },
        rainFall: {
          '0%': { backgroundPosition: '0 0' },
          '100%': { backgroundPosition: '-40px 140px' },
        },
      },
    },
  },
  plugins: [],
}
