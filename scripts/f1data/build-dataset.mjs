import { readFileSync, writeFileSync } from 'node:fs'

const ROOT = new URL('../../', import.meta.url).pathname
const RAW = `${ROOT}scripts/f1data/raw/`
const OUT = `${ROOT}src/data/`
const RETRIEVED = '2026-11-30'

const read = (p) => JSON.parse(readFileSync(RAW + p, 'utf8'))

function mergeRacePages(prefix) {
  const byRound = new Map()
  for (const offset of [0, 100, 200, 300, 400]) {
    let page
    try {
      page = read(`${prefix}-${offset}.json`)
    } catch {
      continue
    }
    for (const race of page.MRData.RaceTable.Races) {
      const rows = race.Results ?? race.QualifyingResults ?? []
      const entry = byRound.get(race.round) ?? { ...race, Results: [], QualifyingResults: [] }
      for (const row of rows) {
        const key = row.Driver.driverId
        const list = row.Q1 !== undefined ? entry.QualifyingResults : entry.Results
        if (!list.some((x) => x.Driver.driverId === key)) list.push(row)
      }
      byRound.set(race.round, entry)
    }
  }
  return [...byRound.values()].sort((a, b) => Number(a.round) - Number(b.round))
}

const results = mergeRacePages('results')
const quali = mergeRacePages('qualifying')
const standingsList = JSON.parse(readFileSync('/tmp/jolpica-standings.json', 'utf8')).MRData.StandingsTable.StandingsLists[0]
const standings = standingsList.DriverStandings
const constructors = read('constructorstandings.json').MRData.StandingsTable.StandingsLists[0].ConstructorStandings
const calendar = read('races.json').MRData.RaceTable.Races

const TEAM_META = {
  mclaren: { id: 'mclaren', name: 'McLaren', shortName: 'McLaren', color: '#FF8000', accent: '#FFB25C', country: 'GB' },
  mercedes: { id: 'mercedes', name: 'Mercedes', shortName: 'Mercedes', color: '#27F4D2', accent: '#7CFBE7', country: 'DE' },
  red_bull: { id: 'red_bull', name: 'Red Bull Racing', shortName: 'Red Bull', color: '#3671C6', accent: '#7FA8EE', country: 'AT' },
  ferrari: { id: 'ferrari', name: 'Ferrari', shortName: 'Ferrari', color: '#E80020', accent: '#FF6B7D', country: 'IT' },
  williams: { id: 'williams', name: 'Williams', shortName: 'Williams', color: '#64C4FF', accent: '#A9E0FF', country: 'GB' },
  rb: { id: 'rb', name: 'Racing Bulls', shortName: 'Racing Bulls', color: '#6692FF', accent: '#A8C0FF', country: 'IT' },
  aston_martin: { id: 'aston_martin', name: 'Aston Martin', shortName: 'Aston Martin', color: '#229971', accent: '#5AD9B0', country: 'GB' },
  haas: { id: 'haas', name: 'Haas', shortName: 'Haas', color: '#B6BABD', accent: '#DDE0E2', country: 'US' },
  sauber: { id: 'sauber', name: 'Kick Sauber', shortName: 'Sauber', color: '#52E252', accent: '#9BFF9B', country: 'CH' },
  alpine: { id: 'alpine', name: 'Alpine', shortName: 'Alpine', color: '#0093CC', accent: '#5FD0FF', country: 'FR' },
}

const COUNTRY = {
  British: 'GB', Dutch: 'NL', Australian: 'AU', Monegasque: 'MC', Spanish: 'ES', Mexican: 'MX',
  Thai: 'TH', French: 'FR', German: 'DE', Brazilian: 'BR', Argentine: 'AR', Canadian: 'CA',
  Japanese: 'JP', 'New Zealander': 'NZ', Italian: 'IT', Danish: 'DK', Finnish: 'FI', Chinese: 'CN',
}

const NUMBER_OVERRIDE = { norris: 4, max_verstappen: 1 }
const NAME_OVERRIDE = {
  max_verstappen: { firstName: 'Max', lastName: 'Verstappen' },
  antonelli: { firstName: 'Kimi', lastName: 'Antonelli' },
  hulkenberg: { firstName: 'Nico', lastName: 'Hülkenberg' },
  sainz: { firstName: 'Carlos', lastName: 'Sainz' },
  albon: { firstName: 'Alex', lastName: 'Albon' },
}

const roundMeta = new Map(calendar.map((r) => [String(r.round), r]))
const qualiByRound = new Map(quali.map((r) => [String(r.round), r]))

function parseLapTime(str) {
  if (!str) return null
  const m = /^(\d+):(\d+\.\d+)$/.exec(str)
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

const driverSeeds = new Map()
for (const row of results.flatMap((r) => r.Results)) {
  const d = row.Driver
  const prev = driverSeeds.get(d.driverId) ?? d
  driverSeeds.set(d.driverId, prev)
}
for (const row of quali.flatMap((r) => r.QualifyingResults)) {
  const d = row.Driver
  if (!driverSeeds.has(d.driverId)) driverSeeds.set(d.driverId, d)
}

const roundsByDriver = new Map([...driverSeeds.keys()].map((id) => [id, []]))
const qByDriver = new Map([...driverSeeds.keys()].map((id) => [id, []]))

for (const race of results) {
  const round = String(race.round)
  const qRace = qualiByRound.get(round)
  const qMap = new Map((qRace?.QualifyingResults ?? []).map((q) => [q.Driver.driverId, q]))
  for (const row of race.Results) {
    const id = row.Driver.driverId
    const q = qMap.get(id)
    const qTimes = [q?.Q1, q?.Q2, q?.Q3].map(parseLapTime).filter((v) => v !== null)
    roundsByDriver.get(id)?.push({
      round: Number(round),
      race: race.raceName,
      date: race.date,
      circuitId: race.Circuit.circuitId,
      circuitName: race.Circuit.circuitName,
      teamId: row.Constructor.constructorId,
      teamName: TEAM_META[row.Constructor.constructorId]?.name ?? row.Constructor.name,
      grid: row.grid === '0' ? null : Number(row.grid),
      position: Number.isNaN(Number(row.position)) ? null : Number(row.position),
      positionText: row.positionText,
      points: Number(row.points),
      status: row.status,
      laps: Number(row.laps),
      fastestLapRank: row.FastestLap?.rank ? Number(row.FastestLap.rank) : null,
      qualiPosition: q?.position ? Number(q.position) : null,
      qualiTime: qTimes.length ? Math.min(...qTimes) : null,
      qualiTimes: { q1: q?.Q1 ?? null, q2: q?.Q2 ?? null, q3: q?.Q3 ?? null },
    })
    if (q) {
      qByDriver.get(id)?.push({
        round: Number(round),
        position: Number(q.position),
        time: qTimes.length ? Math.min(...qTimes) : null,
        teamId: q.Constructor.constructorId,
      })
    }
  }
}

const teamStints = (rounds) => {
  const stints = []
  for (const r of [...rounds].sort((a, b) => a.round - b.round)) {
    const last = stints[stints.length - 1]
    if (last && last.teamId === r.teamId) last.toRound = r.round
    else stints.push({ teamId: r.teamId, fromRound: r.round, toRound: r.round })
  }
  return stints.map((s) => ({
    ...s,
    teamName: TEAM_META[s.teamId]?.name ?? s.teamId,
    color: TEAM_META[s.teamId]?.color ?? '#8892A4',
  }))
}

const standingsMap = new Map(standings.map((s) => [s.Driver.driverId, s]))
const driverList = [...driverSeeds.keys()].sort((a, b) => {
  const pa = Number(standingsMap.get(a)?.position ?? 99)
  const pb = Number(standingsMap.get(b)?.position ?? 99)
  return pa - pb
})

const drivers = {}
for (const id of driverList) {
  const seed = driverSeeds.get(id)
  const st = standingsMap.get(id)
  const rounds = (roundsByDriver.get(id) ?? []).sort((a, b) => a.round - b.round)
  const stints = teamStints(rounds)
  const finalStint = stints[stints.length - 1]
  const team = TEAM_META[finalStint.teamId]
  const nameOverride = NAME_OVERRIDE[id]
  const firstName = nameOverride?.firstName ?? seed.givenName
  const lastName = nameOverride?.lastName ?? seed.familyName
  const number = NUMBER_OVERRIDE[id] ?? Number(seed.permanentNumber)
  const starts = rounds.filter((r) => !['Did not start', 'Did not qualify', 'Withdrawn'].includes(r.status)).length
  const wins = rounds.filter((r) => r.position === 1).length
  const podiums = rounds.filter((r) => r.position !== null && r.position <= 3).length
  const poles = (qByDriver.get(id) ?? []).filter((q) => q.position === 1).length
  const fastestLaps = rounds.filter((r) => r.fastestLapRank === 1).length
  const dnfs = rounds.filter((r) => r.position === null).length
  const finishes = rounds.filter((r) => r.position !== null)
  const pointsFinishes = rounds.filter((r) => r.points > 0).length
  const avgFinish = finishes.length ? finishes.reduce((a, r) => a + r.position, 0) / finishes.length : null
  const grids = rounds.filter((r) => r.grid !== null)
  const avgGrid = grids.length ? grids.reduce((a, r) => a + r.grid, 0) / grids.length : null
  const bestFinish = finishes.length ? Math.min(...finishes.map((r) => r.position)) : null
  const bestGrid = grids.length ? Math.min(...grids.map((r) => r.grid)) : null
  const bestQuali = (qByDriver.get(id) ?? []).reduce((a, q) => (a === null ? q.position : Math.min(a, q.position)), null)

  drivers[id] = {
    id,
    name: `${firstName} ${lastName}`,
    firstName,
    lastName,
    code: seed.code,
    number,
    nationality: seed.nationality,
    countryCode: COUNTRY[seed.nationality] ?? '',
    dateOfBirth: seed.dateOfBirth,
    teamId: team.id,
    teamName: team.name,
    teamShortName: team.shortName,
    teamColor: team.color,
    teamAccent: team.accent,
    teamStints: stints,
    portrait: `/drivers/${id}.jpg`,
    portraitCredit: id,
    standing: {
      season: 2025,
      position: Number(st?.position ?? 99),
      points: Number(st?.points ?? 0),
      wins: Number(st?.wins ?? wins),
    },
    stats: {
      starts,
      wins,
      podiums,
      poles,
      fastestLaps,
      dnfs,
      pointsFinishes,
      bestFinish,
      bestGrid,
      bestQuali,
      avgFinish: avgFinish === null ? null : Number(avgFinish.toFixed(2)),
      avgGrid: avgGrid === null ? null : Number(avgGrid.toFixed(2)),
      lapsCompleted: rounds.reduce((a, r) => a + r.laps, 0),
    },
    dataSourceIds: ['jolpica-2025-results', 'jolpica-2025-qualifying', 'jolpica-2025-standings'],
  }
}

const teamDriverMap = new Map()
for (const d of Object.values(drivers)) {
  teamDriverMap.set(d.teamId, [...(teamDriverMap.get(d.teamId) ?? []), d.id])
}
const teamStandings = new Map(constructors.map((c) => [c.Constructor.constructorId, c]))
const teams = {}
for (const meta of Object.values(TEAM_META)) {
  const st = teamStandings.get(meta.id)
  teams[meta.id] = {
    ...meta,
    season: 2025,
    drivers: teamDriverMap.get(meta.id) ?? [],
    standing: {
      position: Number(st?.position ?? 99),
      points: Number(st?.points ?? 0),
      wins: Number(st?.wins ?? 0),
    },
    dataSourceIds: ['jolpica-2025-constructors', 'openf1-2025-colours'],
  }
}

const season = {
  meta: {
    season: 2025,
    label: '2025 FIA Formula One World Championship',
    retrievedAt: RETRIEVED,
    dataVersion: '2025.1',
    sourceIds: ['jolpica-2025-results', 'jolpica-2025-qualifying', 'jolpica-2025-standings', 'jolpica-2025-constructors'],
    notes: [
      'Final 2025 classification. Round-by-round rows are deduplicated by driver and round.',
      'Mid-season driver changes are preserved in teamStints and in each round teamId.',
    ],
  },
  races: calendar.map((r) => {
    const meta = roundMeta.get(String(r.round))
    return {
      round: Number(r.round),
      name: r.raceName,
      date: r.date,
      circuitId: r.Circuit.circuitId,
      circuitName: r.Circuit.circuitName,
      locality: r.Circuit.Location.locality,
      country: r.Circuit.Location.country,
      url: meta?.url ?? null,
    }
  }),
  drivers: Object.fromEntries(
    Object.entries(drivers).map(([id, d]) => [id, { rounds: roundsByDriver.get(id) ?? [], qualifying: qByDriver.get(id) ?? [] }]),
  ),
}

writeFileSync(OUT + 'teams.json', JSON.stringify({ meta: { season: 2025, retrievedAt: RETRIEVED }, teams }, null, 2) + '\n')
writeFileSync(OUT + 'drivers.json', JSON.stringify({ meta: { season: 2025, retrievedAt: RETRIEVED, count: Object.keys(drivers).length }, drivers }, null, 2) + '\n')
writeFileSync(OUT + 'season2025.json', JSON.stringify(season, null, 2) + '\n')
console.log('drivers', Object.keys(drivers).length, 'teams', Object.keys(teams).length, 'races', season.races.length)
for (const d of Object.values(drivers)) {
  console.log(d.standing.position, d.code, d.name, d.teamShortName, d.standing.points, 'W' + d.stats.wins, 'P' + d.stats.podiums, 'Pole' + d.stats.poles, d.teamStints.map((s) => `${s.teamId}:${s.fromRound}-${s.toRound}`).join(','))
}
