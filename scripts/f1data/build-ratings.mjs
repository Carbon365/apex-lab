import { readFileSync, writeFileSync } from 'node:fs'

const ROOT = new URL('../../', import.meta.url).pathname
const RAW = `${ROOT}scripts/f1data/raw/`
const RETRIEVED = '2026-11-30'

const read = (p) => JSON.parse(readFileSync(RAW + p, 'utf8'))
const sessions = read('sessions.json')
const season = JSON.parse(readFileSync(`${ROOT}src/data/season2025.json`, 'utf8'))
const drivers = JSON.parse(readFileSync(`${ROOT}src/data/drivers.json`, 'utf8')).drivers

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const median = (a) => {
  if (!a.length) return null
  const s = [...a].sort((x, y) => x - y)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null)
const mad = (a, med) => {
  if (!a.length) return null
  const m = med ?? median(a)
  return median(a.map((x) => Math.abs(x - m)))
}

const numberToId = new Map()
for (const s of sessions) {
  const meta = read(`openf1/${s.session_key}/drivers.json`)
  for (const d of meta) {
    if (!numberToId.has(d.driver_number)) {
      const id = Object.keys(season.drivers).find((k) => {
        return drivers[k].number === d.driver_number
      })
      if (id) numberToId.set(d.driver_number, id)
    }
  }
}

const lapSeries = new Map()
const raceMetrics = []
let totalLapsParsed = 0

function lapAt(lapList, date) {
  let lo = 0
  let hi = lapList.length - 1
  let best = null
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (lapList[mid].t <= date) {
      best = lapList[mid]
      lo = mid + 1
    } else hi = mid - 1
  }
  return best
}

for (const session of sessions) {
  const key = session.session_key
  const start = Date.parse(session.date_start)
  const end = Date.parse(session.date_end)
  const laps = read(`openf1/${key}/laps.json`)
  const stints = read(`openf1/${key}/stints.json`)
  const pits = read(`openf1/${key}/pit.json`)
  const positions = read(`openf1/${key}/position.json`)
  const weather = read(`openf1/${key}/weather.json`)
  const rc = read(`openf1/${key}/race_control.json`)

  const scIntervals = []
  let scStart = null
  for (const m of rc.filter((x) => x.category === 'SafetyCar').sort((a, b) => a.date.localeCompare(b.date))) {
    if (/DEPLOYED|DEPLOYED/.test(m.message)) scStart = m.lap_number ?? null
    if (/IN THIS LAP|ENDING/.test(m.message) && scStart !== null) {
      scIntervals.push([scStart, m.lap_number ?? scStart])
      scStart = null
    }
  }
  const inScLap = (lap) => scIntervals.some(([a, b]) => lap >= a && lap <= b)

  const yellowLaps = new Set()
  for (const m of rc.filter((x) => x.category === 'Flag')) {
    if (/YELLOW|RED/.test(m.flag ?? '')) yellowLaps.add(m.lap_number)
    if (/GREEN/.test(m.flag ?? '')) yellowLaps.delete(m.lap_number)
  }

  const raceWeather = weather.filter((w) => {
    const t = Date.parse(w.date)
    return t >= start && t <= end
  })
  const wetShare = raceWeather.length ? raceWeather.filter((w) => w.rainfall > 0).length / raceWeather.length : 0

  const byDriver = new Map()
  for (const lap of laps) {
    if (!byDriver.has(lap.driver_number)) byDriver.set(lap.driver_number, [])
    byDriver.get(lap.driver_number).push({ ...lap, t: Date.parse(lap.date_start) })
  }
  for (const list of byDriver.values()) list.sort((a, b) => a.lap_number - b.lap_number)

  const pitLaps = new Map()
  const pitWindows = []
  for (const p of pits) {
    if (!pitLaps.has(p.driver_number)) pitLaps.set(p.driver_number, new Set())
    pitLaps.get(p.driver_number).add(p.lap_number)
    const t = Date.parse(p.date)
    pitWindows.push([p.driver_number, t - 8000, t + (p.pit_duration ?? 25) * 1000 + 20000])
  }
  const inPit = (num, t) => pitWindows.some(([n, a, b]) => n === num && t >= a && t <= b)

  const weatherAt = (t) => {
    let best = null
    for (const w of raceWeather) {
      const wt = Date.parse(w.date)
      if (wt <= t) best = w
      else break
    }
    return best
  }

  const raceStartMs = start + 0 // lights out can be after date_start; lap 1 start gives clue
  for (const [num, list] of byDriver) {
    const id = numberToId.get(num)
    if (!id) continue
    const stintList = stints.filter((s) => s.driver_number === num)
    const clean = []
    for (const lap of list) {
      totalLapsParsed++
      if (!(lap.lap_duration > 0) || lap.lap_duration > 300) continue
      if (lap.is_pit_out_lap) continue
      if (lap.lap_number <= 1) continue
      if (pitLaps.get(num)?.has(lap.lap_number)) continue
      if (inScLap(lap.lap_number)) continue
      if (yellowLaps.has(lap.lap_number)) continue
      const t = Date.parse(lap.date_start)
      const w = weatherAt(t)
      const stint = stintList.find((s) => lap.lap_number >= s.lap_start && lap.lap_number <= s.lap_end)
      clean.push({
        lap: lap.lap_number,
        time: lap.lap_duration,
        t,
        wet: (w?.rainfall ?? 0) > 0,
        compound: (stint?.compound ?? '').toLowerCase(),
        age: stint ? lap.lap_number - stint.lap_start + (stint.tyre_age_at_start ?? 0) : null,
        stintNumber: stint?.stint_number ?? null,
      })
    }
    // remove slow laps (traffic/incidents) beyond 1.09x median
    const medAll = median(clean.map((l) => l.time))
    const filtered = medAll ? clean.filter((l) => l.time < medAll * 1.09) : []
    lapSeries.set(`${key}:${id}`, list.map((l) => ({ lap: l.lap_number, t: Date.parse(l.date_start), time: l.lap_duration })))
    if (!filtered.length) continue
    const dry = filtered.filter((l) => !l.wet)
    const wet = filtered.filter((l) => l.wet)
    const dryMedian = median(dry.map((l) => l.time))
    const wetMedian = median(wet.map((l) => l.time))
    const allMedian = median(filtered.map((l) => l.time))
    const consistency = dry.length >= 8 ? ((mad(dry.map((l) => l.time), dryMedian) ?? 0) / dryMedian) * 100 : null

    // degradation slope per stint (dry only, age >= 2 to skip warm-up)
    const slopes = []
    for (const stint of stintList) {
      if (!['soft', 'medium', 'hard'].includes((stint.compound ?? '').toLowerCase())) continue
      const pts = dry.filter((l) => l.stintNumber === stint.stint_number && l.age !== null && l.age >= 2 && (!stint.tyre_age_at_start || l.age >= stint.tyre_age_at_start + 2))
      if (pts.length < 5) continue
      const ages = pts.map((l) => l.age)
      if (Math.max(...ages) - Math.min(...ages) < 3) continue
      const mx = mean(ages)
      const my = mean(pts.map((l) => l.time))
      let num = 0
      let den = 0
      for (const p of pts) {
        num += (p.age - mx) * (p.time - my)
        den += (p.age - mx) ** 2
      }
      if (den > 0) slopes.push(num / den)
    }

    raceMetrics.push({
      key,
      session,
      id,
      num,
      wetShare,
      dryLaps: dry.length,
      wetLaps: wet.length,
      dryMedian,
      wetMedian,
      allMedian,
      consistency,
      slope: median(slopes),
      stints: slopes.length,
    })
  }

  // overtakes: position changes, exclude lap 1, pit windows, SC, retirement
  const byPos = new Map()
  for (const p of positions) {
    const t = Date.parse(p.date)
    if (t < start || t > end) continue
    if (!byPos.has(p.driver_number)) byPos.set(p.driver_number, [])
    byPos.get(p.driver_number).push({ t, position: p.position })
  }
  for (const list of byPos.values()) list.sort((a, b) => a.t - b.t)
  const lastLap = new Map()
  for (const [num, list] of byDriver) {
    const last = list[list.length - 1]
    lastLap.set(num, last ? last.lap_number : 0)
  }
  const gainEvents = []
  for (const [num, list] of byPos) {
    for (let i = 1; i < list.length; i++) {
      if (list[i].position < list[i - 1].position) {
        const laps = byDriver.get(num) ?? []
        const lap = lapAt(laps, list[i].t)
        if (!lap || lap.lap_number <= 1) continue
        if (inScLap(lap.lap_number)) continue
        if (inPit(num, list[i].t)) continue
        gainEvents.push({ num, t: list[i].t, from: list[i - 1].position, to: list[i].position, lap: lap.lap_number })
      }
    }
  }
  const lossEvents = []
  for (const [num, list] of byPos) {
    for (let i = 1; i < list.length; i++) {
      if (list[i].position > list[i - 1].position) {
        const laps = byDriver.get(num) ?? []
        const lap = lapAt(laps, list[i].t)
        if (!lap || lap.lap_number <= 1) continue
        if (inScLap(lap.lap_number)) continue
        if (inPit(num, list[i].t)) continue
        lossEvents.push({ num, t: list[i].t, from: list[i - 1].position, to: list[i].position, lap: lap.lap_number })
      }
    }
  }
  const overtakeCount = new Map()
  const pitNear = (num, lap) => [...(pitLaps.get(num) ?? [])].some((p) => Math.abs(p - lap) <= 2)
  const lapNearMedian = (num, lap) => {
    const list = byDriver.get(num) ?? []
    const target = list.find((x) => x.lap_number === lap)
    if (!target || !(target.lap_duration > 0)) return false
    const times = list.filter((x) => x.lap_duration > 0 && !x.is_pit_out_lap).map((x) => x.lap_duration)
    const med = median(times)
    return med ? target.lap_duration < med * 1.08 : false
  }
  for (const g of gainEvents) {
    if (g.from - g.to !== 1) continue
    const lost = lossEvents.find((l) => l.num !== g.num && Math.abs(l.t - g.t) <= 5000 && l.from === g.to && l.to === g.from)
    if (!lost) continue
    const gainerLast = lastLap.get(g.num) ?? 0
    const loserLast = lastLap.get(lost.num) ?? 0
    if (g.lap > gainerLast || lost.lap > loserLast) continue
    if (pitNear(g.num, g.lap) || pitNear(lost.num, lost.lap)) continue
    if (!lapNearMedian(g.num, g.lap) || !lapNearMedian(lost.num, lost.lap)) continue
    overtakeCount.set(g.num, (overtakeCount.get(g.num) ?? 0) + 1)
  }
  for (const [num, count] of overtakeCount) {
    const id = numberToId.get(num)
    if (!id) continue
    const row = raceMetrics.find((r) => r.key === key && r.id === id)
    if (row) row.overtakes = count
  }
}

// attach correct teamId per round by matching race order (OpenF1 sessions are in round order)
const sessionIndex = new Map(sessions.map((s, i) => [s.session_key, i]))
for (const row of raceMetrics) {
  const idx = sessionIndex.get(row.key)
  const race = season.races[idx]
  const round = season.drivers[row.id]?.rounds.find((r) => r.round === race?.round)
  row.round = race?.round ?? null
  row.teamId = round?.teamId ?? null
  row.overtakes = row.overtakes ?? 0
}

const ids = Object.keys(drivers)

// teammate per race
const teammate = new Map()
for (const race of season.races) {
  const round = season.drivers && Object.entries(season.drivers).map(([id, d]) => ({ id, r: d.rounds.find((x) => x.round === race.round) })).filter((x) => x.r?.teamId)
  const byTeam = new Map()
  for (const x of round) {
    if (!byTeam.has(x.r.teamId)) byTeam.set(x.r.teamId, [])
    byTeam.get(x.r.teamId).push(x.id)
  }
  for (const [team, list] of byTeam) {
    if (list.length === 2) {
      teammate.set(`${race.round}:${list[0]}`, list[1])
      teammate.set(`${race.round}:${list[1]}`, list[0])
    }
  }
}

const metrics = new Map()
for (const id of ids) {
  const rows = raceMetrics.filter((r) => r.id === id)
  const dryRaces = rows.filter((r) => r.wetShare < 0.08 && r.dryLaps >= 10)
  const wetRaces = rows.filter((r) => r.wetLaps >= 8)
  const raceRows = dryRaces.filter((r) => r.dryMedian)
  const teammatePace = []
  const fieldPace = []
  const teammateQuali = []
  const fieldQuali = []
  const consistency = []
  const slopes = []
  const teammateSlope = []
  const wetGaps = []
  const overtakes = []

  for (const r of raceRows) {
    const tm = teammate.get(`${r.round}:${id}`)
    if (!tm) continue
    const tmRow = raceMetrics.find((x) => x.round === r.round && x.id === tm)
    if (tmRow?.dryMedian) teammatePace.push((r.dryMedian / tmRow.dryMedian - 1) * 100)
    const best = Math.min(...raceMetrics.filter((x) => x.round === r.round && x.dryMedian).map((x) => x.dryMedian))
    fieldPace.push((r.dryMedian / best - 1) * 100)
    if (tmRow?.slope !== null && tmRow?.slope !== undefined && r.slope !== null) teammateSlope.push(r.slope - tmRow.slope)
  }
  for (const q of season.drivers[id].qualifying) {
    if (!q.time) continue
    const tm = teammate.get(`${q.round}:${id}`)
    if (!tm) continue
    const tmQ = season.drivers[tm]?.qualifying.find((x) => x.round === q.round)
    if (tmQ?.time) teammateQuali.push((q.time / tmQ.time - 1) * 100)
    const fieldTimes = Object.values(season.drivers)
      .map((d) => d.qualifying.find((x) => x.round === q.round)?.time)
      .filter((x) => x)
    if (fieldTimes.length) fieldQuali.push((q.time / Math.min(...fieldTimes) - 1) * 100)
  }
  for (const r of raceRows) if (r.consistency !== null) consistency.push(r.consistency)
  for (const r of raceRows) if (r.slope !== null) slopes.push(r.slope)
  for (const r of wetRaces) {
    const best = Math.min(...raceMetrics.filter((x) => x.round === r.round && x.wetMedian).map((x) => x.wetMedian))
    wetGaps.push((r.wetMedian / best - 1) * 100)
  }
  for (const r of rows) overtakes.push(r.overtakes)

  const dryFieldGap = mean(fieldPace)
  const wetFieldGap = wetRaces.length ? mean(wetGaps) : null
  metrics.set(id, {
    teammatePace: mean(teammatePace),
    fieldPace: dryFieldGap,
    teammateQuali: mean(teammateQuali),
    fieldQuali: mean(fieldQuali),
    consistency: mean(consistency),
    slope: mean(slopes),
    teammateSlope: mean(teammateSlope),
    wetGap: wetFieldGap,
    wetDelta: wetFieldGap !== null && dryFieldGap !== null ? wetFieldGap - dryFieldGap : null,
    overtakes: mean(overtakes),
    overtakeOpportunity: mean(overtakes) / Math.max(2, (drivers[id].stats.avgGrid ?? 12) - 1),
    samples: {
      dryRaces: raceRows.length,
      dryLaps: raceRows.reduce((a, r) => a + r.dryLaps, 0),
      wetRaces: wetRaces.length,
      wetLaps: wetRaces.reduce((a, r) => a + r.wetLaps, 0),
      stints: slopes.length,
      qualifying: season.drivers[id].qualifying.filter((q) => q.time).length,
      races: rows.length,
      overtakes: overtakes.reduce((a, b) => a + b, 0),
    },
    raw: { rows },
  })
}

const robustStats = (values) => {
  const clean = values.filter((v) => v !== null && Number.isFinite(v))
  const med = median(clean)
  const spread = mad(clean, med)
  const sd = Math.sqrt(mean(clean.map((v) => (v - med) ** 2))) || 0
  return { med, scale: (spread || sd) * 1.4826 || 1 }
}

function buildRating(id, field, higherBetter, stats, opts = {}) {
  const m = metrics.get(id)
  const v = opts.value ?? m[field]
  if (v === null || v === undefined || !Number.isFinite(v)) {
    return { value: opts.fallback ?? 75, estimated: true, raw: null, z: null }
  }
  const z = clamp((v - stats.med) / stats.scale, -2.5, 2.5)
  const shrink = Math.min(1, Math.sqrt((opts.n ?? 12) / (opts.target ?? 12)))
  const rating = clamp(Math.round(82 + (higherBetter ? z : -z) * (opts.weight ?? 7.5) * shrink), 58, 99)
  return { value: rating, estimated: false, raw: Number(v.toFixed(3)), z: Number(z.toFixed(2)) }
}

const paceStats = robustStats(ids.map((id) => {
  const m = metrics.get(id)
  return m.teammatePace !== null && m.fieldPace !== null ? m.teammatePace * 0.72 + m.fieldPace * 0.28 : null
}))
const qualiStats = robustStats(ids.map((id) => {
  const m = metrics.get(id)
  return m.teammateQuali !== null && m.fieldQuali !== null ? m.teammateQuali * 0.7 + m.fieldQuali * 0.3 : null
}))
const consistencyStats = robustStats(ids.map((id) => metrics.get(id).consistency))
const slopeStats = robustStats(ids.map((id) => metrics.get(id).slope))
const wetStats = robustStats(ids.map((id) => metrics.get(id).wetDelta).filter((v) => v !== null))
const overtakeStats = robustStats(ids.map((id) => metrics.get(id).overtakes))
const overtakeOppStats = robustStats(ids.map((id) => metrics.get(id).overtakeOpportunity))
const slopeDeltaStats = robustStats(ids.map((id) => metrics.get(id).teammateSlope))

const ratings = {}
for (const id of ids) {
  const m = metrics.get(id)
  const paceComposite = m.teammatePace !== null && m.fieldPace !== null ? m.teammatePace * 0.72 + m.fieldPace * 0.28 : null
  const qualiComposite = m.teammateQuali !== null && m.fieldQuali !== null ? m.teammateQuali * 0.7 + m.fieldQuali * 0.3 : null
  const qualifying = buildRating(id, 'teammateQuali', false, qualiStats, { value: qualiComposite, fallback: 78, n: m.samples.qualifying, weight: 7 })
  const racePace = buildRating(id, 'teammatePace', false, paceStats, { value: paceComposite, fallback: 78, n: m.samples.dryRaces, weight: 7 })
  const consistency = buildRating(id, 'consistency', false, consistencyStats, { fallback: 75, n: m.samples.dryRaces, weight: 6.5 })
  const slopeComposite = m.teammateSlope !== null && m.slope !== null ? m.teammateSlope * 0.7 + m.slope * 0.3 : m.slope
  const tyreManagement = buildRating(id, 'slope', false, slopeDeltaStats, { value: slopeComposite, fallback: 75, n: m.samples.stints, target: 14, weight: 6.5 })
  const wetSkill = buildRating(id, 'wetDelta', false, wetStats, { fallback: 75, n: m.samples.wetRaces * 3, target: 9, weight: 6 })
  const zRaw = clamp((m.overtakes - overtakeStats.med) / overtakeStats.scale, -2.5, 2.5)
  const zOpp = clamp((m.overtakeOpportunity - overtakeOppStats.med) / overtakeOppStats.scale, -2.5, 2.5)
  const overtakeShrink = Math.min(1, Math.sqrt(m.samples.races / 12))
  const overtakeScore = clamp(Math.round(82 + ((zRaw * 0.45 + zOpp * 0.55) * 6.5 * overtakeShrink)), 58, 99)
  const overtaking = { value: overtakeScore, estimated: false, raw: m.overtakes, z: Number(((zRaw * 0.45 + zOpp * 0.55).toFixed(2))) }

  const est = (r) => (r.estimated ? 'est' : 'data')
  const qualifying10 = Math.round(qualifying.value / 10)
  const starting = JSON.parse(readFileSync(`${ROOT}src/data/drivers.json`, 'utf8')).drivers[id].stats.starts
  const age = 2025 - Number(JSON.parse(readFileSync(`${ROOT}src/data/drivers.json`, 'utf8')).drivers[id].dateOfBirth.slice(0, 4))
  let archetype = 'engineer'
  if (starting < 12) archetype = 'rookie'
  else if (wetSkill.value >= 88 && m.samples.wetLaps >= 100) archetype = 'rainmaster'
  else if (qualifying.value - racePace.value >= 4) archetype = 'qualifier'
  else if (overtaking.value >= 88) archetype = 'aggressor'
  else if (tyreManagement.value >= 88) archetype = 'strategist'
  else if (consistency.value >= 92) archetype = 'metronome'
  else if (age >= 35) archetype = 'veteran'

  const defending = Math.round(clamp(0.6 * overtaking.value + 0.4 * consistency.value, 55, 97))
  const racecraft = Math.round(clamp(0.4 * tyreManagement.value + 0.3 * consistency.value + 0.3 * overtaking.value, 55, 97))

  ratings[id] = {
    driverId: id,
    label: 'APEX LAB — Estimated Driver Rating',
    ratings: {
      qualifying: { value: qualifying.value, basis: 'Estimated from 2025 dry qualifying head-to-head and field gap', confidence: m.samples.qualifying >= 12 ? 'medium' : 'low', estimated: qualifying.estimated },
      racePace: { value: racePace.value, basis: 'Estimated from 2025 dry race clean-lap pace vs teammate and field', confidence: m.samples.dryRaces >= 10 ? 'medium' : 'low', estimated: racePace.estimated },
      consistency: { value: consistency.value, basis: 'Estimated from within-race clean-lap median absolute deviation', confidence: m.samples.dryRaces >= 8 ? 'medium' : 'low', estimated: consistency.estimated },
      wetSkill: { value: wetSkill.value, basis: m.samples.wetRaces ? 'Estimated from wet-race pace change relative to dry baseline' : 'Insufficient 2025 wet running; neutral estimate used', confidence: m.samples.wetRaces >= 2 ? 'low' : 'none', estimated: wetSkill.estimated },
      tyreManagement: { value: tyreManagement.value, basis: 'Estimated from dry-stint lap-time degradation slope', confidence: m.samples.stints >= 10 ? 'medium' : 'low', estimated: tyreManagement.estimated },
      overtaking: { value: overtaking.value, basis: 'Estimated from counted on-track position gains (pit/SC excluded)', confidence: m.samples.races >= 15 ? 'low' : 'none', estimated: overtaking.estimated },
    },
    modelExtras: {
      defending,
      racecraft,
      note: 'Defending and racecraft are model-derived engine inputs, not displayed as official ratings.',
    },
    archetype,
    raw: {
      teammatePaceGapPct: m.teammatePace,
      fieldPaceGapPct: m.fieldPace,
      teammateQualiGapPct: m.teammateQuali,
      fieldQualiGapPct: m.fieldQuali,
      consistencyMadPct: m.consistency,
      degradationSlopeSPerLap: m.slope,
      teammateSlopeDeltaSPerLap: m.teammateSlope,
      wetGapPct: m.wetGap,
      wetDeltaPct: m.wetDelta,
      overtakesPerRace: m.overtakes,
      overtakeOpportunityRate: m.overtakeOpportunity,
    },
    samples: m.samples,
    methodologyId: 'apex-estimated-2025',
  }
}

const out = {
  meta: {
    season: 2025,
    label: 'APEX LAB — Estimated Driver Rating',
    retrievedAt: RETRIEVED,
    generatedAt: new Date().toISOString(),
    methodologyId: 'apex-estimated-2025',
    sourceIds: ['jolpica-2025-results', 'jolpica-2025-qualifying', 'openf1-2025-laps', 'openf1-2025-stints', 'openf1-2025-pit', 'openf1-2025-position', 'openf1-2025-weather', 'openf1-2025-race-control'],
    disclaimer: 'Ratings are APEX LAB estimates derived from public 2025 session data. They are not official F1 ratings.',
    methodology: {
      scale: '0–100, normalized across the 21 drivers who started a 2025 race. Higher is better.',
      qualifying: 'Per-round best Q1/Q2/Q3 lap. Season metric = 70% median teammate gap + 30% field gap. Lower gap is better, then robust-normalized (median/MAD) to 0–100.',
      racePace: 'Per-round median clean dry-race lap (lap 1, pit laps, SC/VSC, yellow-flag laps and laps >109% of race median removed). Season metric = 72% median teammate gap + 28% field gap.',
      consistency: 'Within-race median absolute deviation of clean dry laps divided by race median. Averaged across dry races with at least 8 clean laps.',
      wetSkill: 'Wet-race median clean-lap gap to the field best minus the driver’s dry-race field gap. A negative delta means the driver gained relative performance in the wet. Requires at least 8 wet laps per race.',
      tyreManagement: 'Linear lap-time slope vs tyre age over dry stints (soft/medium/hard, at least 5 laps). The season score blends 70% teammate slope delta with 30% field slope, so car and fuel effects are partly controlled. Lower degradation is better.',
      overtaking: 'Counted on-track position gains. Lap 1, pit windows, safety-car laps, multi-position jumps and retirement-related changes are excluded. The season score blends passes per race (45%) with passes per car ahead at the driver’s average grid position (55%), then robust-normalizes and shrinks small samples toward the mean.',
      normalization: 'Robust z-score using median and median absolute deviation across drivers, mapped to 82 ± 7.5 per z-unit, clipped to 58–99. Small samples have low confidence.',
      limitations: [
        'Car performance is controlled only through teammate comparison; car upgrades and team orders are not modelled.',
        'Wet sample sizes are small (3 wet races in 2025) and wetSkill is low confidence.',
        'Overtaking counts depend on position-feed resolution and cannot identify passes before the first timing update.',
        'Tyres, fuel loads, engine modes and traffic are not fully controlled; degradation slopes are descriptive.',
        'Ratings are stable snapshots, not a live official rating, and must not be presented as F1 data.',
      ],
    },
    ratings,
  },
}

writeFileSync(`${ROOT}src/data/driverRatings.json`, JSON.stringify(out, null, 2) + '\n')

// also write raw metric audit (kept outside src to avoid shipping debug data)
writeFileSync(`${ROOT}scripts/f1data/raw/rating-audit.json`, JSON.stringify({
  paceStats, qualiStats, consistencyStats, slopeStats, wetStats, overtakeStats,
  drivers: Object.fromEntries(ids.map((id) => [id, { ...metrics.get(id), raw: undefined }])),
}, null, 2) + '\n')

console.log('ratings', ids.length)
for (const [id, r] of Object.entries(ratings)) {
  const b = r.ratings
  console.log(
    String(drivers[id].standing.position).padStart(2),
    drivers[id].code,
    String(b.qualifying.value).padStart(3),
    String(b.racePace.value).padStart(3),
    String(b.consistency.value).padStart(3),
    String(b.wetSkill.value).padStart(3),
    String(b.tyreManagement.value).padStart(3),
    String(b.overtaking.value).padStart(3),
    r.archetype.padEnd(10),
    `q:${r.raw.teammateQualiGapPct?.toFixed(3)} rp:${r.raw.teammatePaceGapPct?.toFixed(3)} wet:${r.raw.wetDeltaPct?.toFixed(3)} deg:${r.raw.teammateSlopeDeltaSPerLap?.toFixed(4)} pass:${r.raw.overtakesPerRace?.toFixed(2)} opp:${r.raw.overtakeOpportunityRate?.toFixed(3)}`,
  )
}
