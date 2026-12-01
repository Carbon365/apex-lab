import type { RaceResult } from '../types'
import { RaceEngine, type RaceEngineOptions } from './raceEngine'

export function simulateHeadless(opts: RaceEngineOptions & { maxSeconds?: number }): RaceResult {
  const engine = new RaceEngine({ ...opts, headless: true })
  engine.start()
  const dt = 1 / 30
  const limit = opts.maxSeconds ?? opts.laps * 240 + 300
  const maxSteps = Math.ceil(limit / dt)
  let steps = 0
  while (engine.status === 'racing' && steps < maxSteps) {
    engine.tick(dt)
    steps += 1
  }
  if (engine.status !== 'finished') engine.finishSession()
  return engine.result as RaceResult
}
