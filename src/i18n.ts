import { useCallback } from 'react'
import { useGameStore, type Lang } from './store/useGameStore'
import type {
  Archetype,
  Circuit,
  Compound,
  DrivingMode,
  WeatherScenarioId,
  WeatherState,
} from './types'
import type { PartKey } from './data/presets'

export type { Lang }

export function useI18n() {
  const lang = useGameStore((s) => s.lang)
  const setLang = useGameStore((s) => s.setLang)
  const toggleLang = useGameStore((s) => s.toggleLang)
  const tr = useCallback((en: string, zh: string) => (lang === 'zh' ? zh : en), [lang])
  return { lang, tr, setLang, toggleLang }
}

export function isZh(lang: Lang): boolean {
  return lang === 'zh'
}

export const TYRE_NAME: Record<Compound, { en: string; zh: string }> = {
  soft: { en: 'Soft', zh: '软胎' },
  medium: { en: 'Medium', zh: '中性胎' },
  hard: { en: 'Hard', zh: '硬胎' },
  inter: { en: 'Inter', zh: '半雨胎' },
  wet: { en: 'Wet', zh: '全雨胎' },
}

export const WEATHER_NAME: Record<WeatherState, { en: string; zh: string }> = {
  dry: { en: 'Dry', zh: '干地' },
  lightRain: { en: 'Light rain', zh: '小雨' },
  heavyRain: { en: 'Heavy rain', zh: '大雨' },
  drying: { en: 'Drying', zh: '变干' },
}

export const SCENARIO_NAME: Record<WeatherScenarioId, { en: string; zh: string }> = {
  dry: { en: 'Dry', zh: '全程干地' },
  lateRain: { en: 'Late rain', zh: '后段降雨' },
  drying: { en: 'Drying', zh: '湿转干' },
  mixed: { en: 'Mixed', zh: '混合天气' },
}

export const MODE_NAME: Record<DrivingMode, { en: string; zh: string }> = {
  attack: { en: 'Attack', zh: '进攻' },
  balanced: { en: 'Balanced', zh: '均衡' },
  conserve: { en: 'Conserve', zh: '保胎' },
}

export const ARCHETYPE_ZH: Record<Archetype, string> = {
  qualifier: '排位专家',
  strategist: '策略大师',
  rainmaster: '雨战高手',
  aggressor: '进攻型',
  metronome: '节奏大师',
  engineer: '技术型',
  rookie: '新秀',
  veteran: '老将',
}

export const CONFIDENCE_ZH: Record<'none' | 'low' | 'medium' | 'high', string> = {
  none: '无',
  low: '低',
  medium: '中',
  high: '高',
}

export const PART_ZH: Record<PartKey, { label: string; description: string; effect: string }> = {
  frontWing: {
    label: '前翼',
    description: '决定前部下压力与入弯平衡。角度越大，低速前抓地越强，但阻力增加，高速时车尾可能不稳。',
    effect: '前部下压力 · 入弯 · 阻力',
  },
  rearWing: {
    label: '尾翼',
    description: '主要下压力来源。更陡的尾翼让高速弯更稳，但损失极速；蒙扎的经典取舍就是修平尾翼。',
    effect: '后部稳定 · 弯中抓地 · 阻力',
  },
  powerUnit: {
    label: '动力单元',
    description: '峰值功率与能量部署。输出越高，加速与极速越好，长直道收益最大。',
    effect: '加速 · 极速',
  },
  suspension: {
    label: '悬挂',
    description: '机械抓地与路肩通过性。调校得当能保护轮胎，并让车手在低速颠簸路段更有信心。',
    effect: '机械抓地 · 轮胎寿命',
  },
  brakes: {
    label: '刹车',
    description: '制动力与稳定性。强刹车缩短重刹区，热衰减与平衡被简化为单一评分。',
    effect: '制动力 · 稳定性',
  },
}

export const PRESET_ZH: Record<'highDf' | 'balanced' | 'lowDrag', { label: string; subtitle: string; description: string }> = {
  highDf: {
    label: '高下压力',
    subtitle: '最大抓地 / 高阻力',
    description: '最大翼角，专为低速赛道。弯中抓地极强，但阻力惩罚会拖累极速与长直道。',
  },
  balanced: {
    label: '均衡',
    subtitle: '全能 / 稳定',
    description: '中性空气动力学平台，适配所有赛道，是未知条件下的安全基线。',
  },
  lowDrag: {
    label: '低阻力',
    subtitle: '最小阻力 / 极速',
    description: '削减翼片、偏向性能的动力单元，为蒙扎而生。直道惊人，但慢弯抓地吃力。',
  },
}

export const TYRE_DESC: Record<Compound, { en: string; zh: string }> = {
  soft: {
    en: 'Maximum dry grip and fastest single lap. High wear.',
    zh: '干地抓地最强，单圈最快，磨损也最快。',
  },
  medium: {
    en: 'Baseline race tyre. Grip, life and adaptability.',
    zh: '基准比赛胎，兼顾抓地、寿命与适应性。',
  },
  hard: {
    en: 'Lower peak grip, long life. Late-race attack.',
    zh: '峰值抓地较低但寿命长，适合长距离与后段进攻。',
  },
  inter: {
    en: 'Damp track and light rain. Peaks near half wetness.',
    zh: '湿滑赛道与小雨，约半湿地状态最佳。',
  },
  wet: {
    en: 'Heavy rain and standing water. Limited dry pace.',
    zh: '大雨与积水路面，干地速度有限。',
  },
}

export function tyreName(compound: Compound, lang: Lang): string {
  return TYRE_NAME[compound][lang]
}

export function weatherName(state: WeatherState, lang: Lang): string {
  return WEATHER_NAME[state][lang]
}

export function scenarioName(id: WeatherScenarioId, lang: Lang): string {
  return SCENARIO_NAME[id][lang]
}

export function modeName(mode: DrivingMode, lang: Lang): string {
  return MODE_NAME[mode][lang]
}

export function circuitName(circuit: Pick<Circuit, 'name' | 'nameZh'>, lang: Lang): string {
  return lang === 'zh' ? circuit.nameZh ?? circuit.name : circuit.name
}

export function circuitCountry(circuit: Pick<Circuit, 'country' | 'countryZh'>, lang: Lang): string {
  return lang === 'zh' ? circuit.countryZh ?? circuit.country : circuit.country
}

export function circuitDescription(circuit: Pick<Circuit, 'description' | 'descriptionZh'>, lang: Lang): string {
  return lang === 'zh' ? circuit.descriptionZh ?? circuit.description : circuit.description
}

export function circuitTypeName(type: Circuit['type'], lang: Lang): string {
  if (lang === 'en') return type === 'street' ? 'Street circuit' : 'Permanent circuit'
  return type === 'street' ? '街道赛道' : '永久赛道'
}

const SEGMENT_TERMS: Array<[RegExp, string]> = [
  [/^Start \/ Finish Straight$/, '起终点直道'],
  [/^Main Straight$/, '主直道'],
  [/^Back Straight$/, '后直道'],
  [/^Hangar Straight$/, 'Hangar 直道'],
  [/^Wellington Straight$/, 'Wellington 直道'],
  [/^National Straight$/, 'National 直道'],
  [/^Tarmac Straight$/, 'Tarmac 直道'],
  [/^Harbour Run$/, '海港路段'],
  [/^Curva Sud Run$/, 'Curva Sud 路段'],
  [/^Downhill Run$/, '下坡路段'],
  [/^Final Run$/, '最后路段'],
  [/^Last Curve$/, '最后一弯'],
  [/\bS Curves\b/g, 'S 弯道'],
  [/\bTurn (\d+)[–-](\d+)\b/g, '$1–$2 号弯'],
  [/\bTurn (\d+)\b/g, '$1 号弯'],
  [/\bBraking\b/g, '刹车区'],
  [/\bChicane\b/g, '减速弯'],
  [/\bHairpin\b/g, '发夹弯'],
  [/\bStraight\b/g, '直道'],
  [/\bCurves\b/g, '弯道'],
  [/\bCurve\b/g, '弯道'],
]

export function segmentName(name: string, lang: Lang): string {
  if (lang === 'en') return name
  let out = name
  for (const [re, zh] of SEGMENT_TERMS) out = out.replace(re, zh)
  return out.replace(/\s+/g, ' ').trim()
}

const COMPOUND_TERMS: Array<[RegExp, string]> = [
  [/\bFull Wet\b/g, '全雨胎'],
  [/\bIntermediate\b/g, '半雨胎'],
  [/\bInter\b/g, '半雨胎'],
  [/\bSoft\b/g, '软胎'],
  [/\bMedium\b/g, '中性胎'],
  [/\bHard\b/g, '硬胎'],
  [/\bWet\b/g, '全雨胎'],
]

const WEATHER_TERMS: Array<[RegExp, string]> = [
  [/\bLight Rain\b/g, '小雨'],
  [/\bHeavy Rain\b/g, '大雨'],
  [/\bDrying Line\b/g, '变干'],
  [/\bDry\b/g, '干地'],
]

function localizeTerms(text: string): string {
  let out = text
  for (const [re, zh] of COMPOUND_TERMS) out = out.replace(re, zh)
  for (const [re, zh] of WEATHER_TERMS) out = out.replace(re, zh)
  return out.replace(/\bservice\b/g, '检修')
}

export function translateGap(gap: string, lang: Lang): string {
  if (lang === 'en') return gap
  return gap
    .replace(/\+(\d+) LAPS/g, '+$1 圈')
    .replace(/\+(\d+) LAP\b/g, '+$1 圈')
}

export function translateEvent(message: string, lang: Lang): string {
  if (lang === 'en') return message
  const patterns: Array<[RegExp, string]> = [
    [/^Lights out — the race is underway$/, '灯灭——比赛开始'],
    [/^Pit request cancelled$/, '已取消进站请求'],
    [/^Conditions changing — (.+) \(track (\d+)% wet\)$/, '天气变化——$1（赛道湿度 $2%）'],
    [/^(.+) runs wide at (.+)$/, '$1 在 $2 冲出赛道'],
    [/^(.+) passes (.+) — P(\d+) to P(\d+)$/, '$1 超越 $2——P$3 升至 P$4'],
    [/^Fastest lap — (.+) (.+)$/, '最快圈——$1 $2'],
    [/^(.+) enters the pits — (.+)$/, '$1 进站——$2'],
    [/^(.+) rejoins on (.+) tyres \(~(.+)s stop\)$/, '$1 换上 $2轮胎归来（约 $3 秒）'],
    [/^(.+) takes the flag in P(\d+)$/, '$1 以 P$2 完赛'],
    [/^Box this lap — (.+) fitted at stop$/, '本圈进站——换上 $1'],
  ]
  for (const [re, out] of patterns) {
    if (re.test(message)) {
      return localizeTerms(message.replace(re, out))
    }
  }
  return localizeTerms(message)
}

export function localizeAttribution(text: string): string {
  return text
    .replace(/^Photo:\s*Original:\s*/, '原图：')
    .replace(/^Photo:\s*/, '照片：')
    .replace(/Derivative work:\s*/g, '衍生作品：')
    .replace(/Original:\s*/g, '原图：')
}
