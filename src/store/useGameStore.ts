import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  CarSetup,
  Compound,
  PresetId,
  RaceResult,
  WeatherScenarioId,
} from '../types'
import { PRESETS, type PartKey } from '../data/presets'
import { getCircuit } from '../data/circuits'
import { DRIVERS_BY_ID } from '../data/drivers'

export type LapsMode = 'short' | 'long' | 'full'
export type Lang = 'en' | 'zh'
export type Theme = 'dark' | 'light'

export interface PendingRace {
  circuitId: string
  laps: number
  seed: number
  weatherScenario: WeatherScenarioId
  playerDriverId: string
  playerSetup: CarSetup
  lapsMode: LapsMode
}

interface GameState {
  setup: CarSetup
  presetId: PresetId
  selectedPart: PartKey | 'tyres'
  driverId: string
  circuitId: string
  lapsMode: LapsMode
  weatherScenario: WeatherScenarioId
  seed: number
  lang: Lang
  theme: Theme
  pendingRace: PendingRace | null
  result: RaceResult | null
  setPart: (part: Exclude<PartKey, 'tyres'>, value: number) => void
  setTyre: (compound: Compound) => void
  selectPart: (part: PartKey | 'tyres') => void
  applyPreset: (id: Exclude<PresetId, 'custom'>) => void
  setDriver: (id: string) => void
  setCircuit: (id: string) => void
  setLapsMode: (mode: LapsMode) => void
  setWeather: (scenario: WeatherScenarioId) => void
  setSeed: (seed: number) => void
  setLang: (lang: Lang) => void
  toggleLang: () => void
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
  launchRace: () => void
  setResult: (result: RaceResult | null) => void
}

export function resolveLaps(circuitId: string, mode: LapsMode): number {
  const circuit = getCircuit(circuitId)
  if (mode === 'short') return 10
  if (mode === 'long') return 20
  return circuit.lapsFull
}

const balanced = PRESETS.find((p) => p.id === 'balanced')!.setup

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      setup: { ...balanced },
      presetId: 'balanced',
      selectedPart: 'rearWing',
      driverId: 'norris',
      circuitId: 'monaco',
      lapsMode: 'short',
      weatherScenario: 'dry',
      seed: 2026,
      lang: 'zh',
      theme: 'dark',
      pendingRace: null,
      result: null,
      setPart: (part, value) =>
        set((state) => ({
          setup: { ...state.setup, [part]: Math.round(value) },
          presetId: 'custom',
        })),
      setTyre: (compound) =>
        set((state) => ({
          setup: { ...state.setup, tyreCompound: compound },
          presetId: 'custom',
        })),
      selectPart: (part) => set({ selectedPart: part }),
      applyPreset: (id) => {
        const preset = PRESETS.find((p) => p.id === id)
        if (!preset) return
        set({ setup: { ...preset.setup }, presetId: id })
      },
      setDriver: (id) => set({ driverId: id }),
      setCircuit: (id) => set({ circuitId: id }),
      setLapsMode: (mode) => set({ lapsMode: mode }),
      setWeather: (weatherScenario) => set({ weatherScenario }),
      setSeed: (seed) => set({ seed: Math.abs(Math.round(seed)) || 1 }),
      setLang: (lang) => set({ lang }),
      toggleLang: () => set((state) => ({ lang: state.lang === 'en' ? 'zh' : 'en' })),
      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set((state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' })),
      launchRace: () => {
        const s = get()
        set({
          result: null,
          pendingRace: {
            circuitId: s.circuitId,
            laps: resolveLaps(s.circuitId, s.lapsMode),
            seed: s.seed,
            weatherScenario: s.weatherScenario,
            playerDriverId: s.driverId,
            playerSetup: { ...s.setup },
            lapsMode: s.lapsMode,
          },
        })
      },
      setResult: (result) => set({ result }),
    }),
    {
      name: 'apex-lab-settings-v1',
      version: 6,
      migrate: (persisted) => {
        const state = persisted as Partial<GameState> | undefined
        if (!state) return persisted as GameState
        return {
          ...state,
          driverId: state.driverId && DRIVERS_BY_ID.has(state.driverId) ? state.driverId : 'norris',
          lang: state.lang === 'en' ? 'en' : 'zh',
          theme: state.theme === 'light' ? 'light' : 'dark',
        } as GameState
      },
      partialize: (state) => ({
        setup: state.setup,
        presetId: state.presetId,
        driverId: state.driverId,
        circuitId: state.circuitId,
        lapsMode: state.lapsMode,
        weatherScenario: state.weatherScenario,
        seed: state.seed,
        lang: state.lang,
        theme: state.theme,
      }),
    },
  ),
)
