import type { WeatherScenarioId, WeatherState } from '../types'

interface WeatherTrigger {
  fraction: number
  state: WeatherState
  target: number
}

export interface WeatherForecastItem {
  lap: number
  state: WeatherState
  label: string
}

const SCENARIOS: Record<WeatherScenarioId, { initialWetness: number; triggers: WeatherTrigger[] }> = {
  dry: { initialWetness: 0, triggers: [] },
  lateRain: {
    initialWetness: 0,
    triggers: [
      { fraction: 0.42, state: 'lightRain', target: 0.5 },
      { fraction: 0.68, state: 'heavyRain', target: 0.92 },
    ],
  },
  drying: {
    initialWetness: 0.82,
    triggers: [
      { fraction: 0.18, state: 'drying', target: 0.3 },
      { fraction: 0.52, state: 'dry', target: 0.03 },
    ],
  },
  mixed: {
    initialWetness: 0,
    triggers: [
      { fraction: 0.28, state: 'lightRain', target: 0.45 },
      { fraction: 0.5, state: 'drying', target: 0.12 },
      { fraction: 0.72, state: 'lightRain', target: 0.55 },
    ],
  },
}

export class WeatherSystem {
  scenario: WeatherScenarioId
  wetness: number
  state: WeatherState
  target: number
  private triggers: WeatherTrigger[]
  private fired: boolean[]
  private totalLaps: number
  lastTransitionLap = 0

  constructor(scenario: WeatherScenarioId, totalLaps: number) {
    const config = SCENARIOS[scenario]
    this.scenario = scenario
    this.wetness = config.initialWetness
    this.target = config.initialWetness > 0.5 ? 0.82 : 0
    this.triggers = config.triggers
    this.fired = config.triggers.map(() => false)
    this.totalLaps = totalLaps
    this.state = config.initialWetness > 0.5 ? 'heavyRain' : 'dry'
  }

  update(dt: number, leaderFraction: number, leaderLap: number): WeatherTrigger | null {
    let transition: WeatherTrigger | null = null
    for (let i = 0; i < this.triggers.length; i++) {
      const trigger = this.triggers[i]
      if (!this.fired[i] && leaderFraction >= trigger.fraction) {
        this.fired[i] = true
        this.target = trigger.target
        this.lastTransitionLap = leaderLap
        transition = trigger
      }
    }
    if (this.wetness !== this.target) {
      const rate = this.target > this.wetness ? 0.012 : 0.0055
      const step = rate * dt
      if (Math.abs(this.target - this.wetness) <= step) this.wetness = this.target
      else this.wetness += Math.sign(this.target - this.wetness) * step
    }
    if (this.target > this.wetness + 0.03) {
      this.state = this.target > 0.72 ? 'heavyRain' : 'lightRain'
    } else if (this.target < this.wetness - 0.03) {
      this.state = 'drying'
    } else {
      this.state = this.wetness < 0.08 ? 'dry' : this.wetness > 0.72 ? 'heavyRain' : 'lightRain'
    }
    return transition
  }

  forecast(currentLap: number, count = 5): WeatherForecastItem[] {
    const items: WeatherForecastItem[] = []
    for (let i = 0; i < count; i++) {
      const lap = currentLap + i
      if (lap > this.totalLaps) break
      const fraction = lap / this.totalLaps
      const upcoming = this.triggers.find((t, idx) => !this.fired[idx] && t.fraction <= fraction)
      const state = upcoming ? upcoming.state : this.state
      items.push({ lap, state, label: weatherLabel(state) })
    }
    return items
  }

  get rainIntensity(): number {
    return this.wetness
  }
}

export function weatherLabel(state: WeatherState): string {
  switch (state) {
    case 'dry':
      return 'Dry'
    case 'lightRain':
      return 'Light Rain'
    case 'heavyRain':
      return 'Heavy Rain'
    case 'drying':
      return 'Drying Line'
  }
}

export function weatherScenarioLabel(id: WeatherScenarioId): string {
  switch (id) {
    case 'dry':
      return 'Dry'
    case 'lateRain':
      return 'Late Rain'
    case 'drying':
      return 'Damp to Dry'
    case 'mixed':
      return 'Mixed Showers'
  }
}
