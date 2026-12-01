import driversJson from './drivers.json'
import teamsJson from './teams.json'
import ratingsJson from './driverRatings.json'
import creditsJson from './imageCredits.json'
import seasonJson from './season2025.json'
import sourcesJson from './sources.json'
import type {
  Archetype,
  DataSource,
  Driver,
  DriverAttributes,
  DriverRatingEntry,
  DriverRound,
  DriverStanding,
  DriverStats,
  ImageCredit,
  PortraitAudit,
  SeasonRace,
  Team,
  TeamStint,
} from '../types'

interface RawDriver {
  id: string
  name: string
  firstName: string
  lastName: string
  code: string
  number: number
  nationality: string
  countryCode: string
  dateOfBirth: string
  teamId: string
  teamName: string
  teamShortName: string
  teamColor: string
  teamAccent: string
  teamStints: TeamStint[]
  portrait: string
  portraitCredit: string
  standing: DriverStanding
  stats: DriverStats
  dataSourceIds: string[]
}

export interface SeasonDriverRecord {
  rounds: DriverRound[]
  qualifying: Array<{ round: number; position: number | null; time: number | null; teamId: string }>
}

export interface SeasonFile {
  meta: {
    season: number
    label: string
    retrievedAt: string
    dataVersion: string
    sourceIds: string[]
    notes: string[]
  }
  races: SeasonRace[]
  drivers: Record<string, SeasonDriverRecord>
}

export interface RatingsMeta {
  season: number
  label: string
  retrievedAt: string
  generatedAt: string
  methodologyId: string
  sourceIds: string[]
  disclaimer: string
  methodology: {
    scale: string
    qualifying: string
    racePace: string
    consistency: string
    wetSkill: string
    tyreManagement: string
    overtaking: string
    normalization: string
    limitations: string[]
  }
}

const ARCHETYPE_LABEL: Record<Archetype, string> = {
  qualifier: 'Qualifier',
  strategist: 'Strategist',
  rainmaster: 'Rain Master',
  aggressor: 'Aggressor',
  metronome: 'Metronome',
  engineer: 'Engineer',
  rookie: 'Rookie',
  veteran: 'Veteran',
}

const rawDrivers = driversJson.drivers as unknown as Record<string, RawDriver>
const rawTeams = teamsJson.teams as unknown as Record<string, Team>
const ratingMap = (ratingsJson.meta as unknown as { ratings: Record<string, DriverRatingEntry> }).ratings
const creditMap = creditsJson.credits as unknown as Record<string, ImageCredit>
const season = seasonJson as unknown as SeasonFile

export const RATINGS_META = ratingsJson.meta as unknown as RatingsMeta
export const DRIVER_RATINGS = ratingMap
export const IMAGE_CREDITS = creditMap
export const SEASON = season
export const SEASON_RACES = season.races
export const DATA_SOURCES = sourcesJson.sources as unknown as DataSource[]
export const PORTRAIT_AUDIT = (sourcesJson as unknown as { portraitAudit: PortraitAudit }).portraitAudit
export const SOURCES_META = sourcesJson.meta as {
  season: number
  dataVersion: string
  retrievedAt: string
  brandingNote: string
  disclaimer: string
}

function attributesFor(id: string): DriverAttributes {
  const rating = ratingMap[id]
  if (rating) {
    return {
      qualifying: rating.ratings.qualifying.value,
      racePace: rating.ratings.racePace.value,
      consistency: rating.ratings.consistency.value,
      wetSkill: rating.ratings.wetSkill.value,
      tyreManagement: rating.ratings.tyreManagement.value,
      overtaking: rating.ratings.overtaking.value,
      defending: rating.modelExtras.defending,
      racecraft: rating.modelExtras.racecraft,
    }
  }
  // Ratings file and drivers file are generated together; this keeps the UI alive if one is stale.
  return {
    qualifying: 75,
    racePace: 75,
    consistency: 75,
    wetSkill: 75,
    tyreManagement: 75,
    overtaking: 75,
    defending: 75,
    racecraft: 75,
  }
}

export const DRIVERS: Driver[] = Object.values(rawDrivers)
  .map((d) => {
    const archetype = (ratingMap[d.id]?.archetype ?? 'engineer') as Archetype
    return {
      id: d.id,
      name: d.name,
      firstName: d.firstName,
      lastName: d.lastName,
      code: d.code,
      number: d.number,
      nationality: d.nationality,
      countryCode: d.countryCode,
      dateOfBirth: d.dateOfBirth,
      team: d.teamName,
      teamId: d.teamId,
      teamShortName: d.teamShortName,
      color: d.teamColor,
      accent: d.teamAccent,
      portrait: d.portrait,
      portraitCreditId: d.portraitCredit,
      teamStints: d.teamStints,
      standing: d.standing,
      stats: d.stats,
      archetype,
      archetypeLabel: ARCHETYPE_LABEL[archetype],
      attributes: attributesFor(d.id),
    }
  })
  .sort((a, b) => a.standing.position - b.standing.position)

export const DRIVERS_BY_ID = new Map(DRIVERS.map((d) => [d.id, d]))

export const TEAMS: Team[] = Object.values(rawTeams).sort(
  (a, b) => a.standing.position - b.standing.position,
)

const TEAMS_BY_ID = new Map(TEAMS.map((t) => [t.id, t]))

export function getDriver(id: string): Driver {
  return DRIVERS_BY_ID.get(id) ?? DRIVERS[0]
}

export function getTeam(id: string): Team {
  return TEAMS_BY_ID.get(id) ?? TEAMS[0]
}

export function getTeamDrivers(teamId: string): Driver[] {
  return DRIVERS.filter((d) => d.teamId === teamId)
}

export function getDriverRating(id: string): DriverRatingEntry | undefined {
  return ratingMap[id]
}

export function getImageCredit(id: string): ImageCredit | undefined {
  return creditMap[id]
}

export function getDriverSeason(id: string): SeasonDriverRecord | undefined {
  return season.drivers[id]
}

export function getSeasonRace(round: number): SeasonRace | undefined {
  return season.races.find((r) => r.round === round)
}

// 2025 ran a 20-car grid: Doohan (Alpine) opened the season, Colapinto replaced him from round 7.
// The simulator uses the final-round field, swapping the Alpine seat when Doohan is selected.
export function getRaceDrivers(playerDriverId?: string): Driver[] {
  const excluded = playerDriverId === 'doohan' ? 'colapinto' : 'doohan'
  return DRIVERS.filter((d) => d.id !== excluded).slice(0, 20)
}

export const FIELD_SIZE = 20
