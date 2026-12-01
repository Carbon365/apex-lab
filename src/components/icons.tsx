import type { ReactNode, SVGProps } from 'react'
import type { Compound, DrivingMode, WeatherScenarioId, WeatherState } from '../types'
import type { PartKey } from '../data/presets'
import { TYRE_SPECS } from '../engine/constants'

export type IconProps = Omit<SVGProps<SVGSVGElement>, 'children'> & {
  size?: number
  strokeWidth?: number
  children?: ReactNode
}

function Glyph({ size = 18, strokeWidth = 1.6, children, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  )
}

export function FrontWingIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M2.5 15.6c3.9-3.1 15.1-3.1 19 0" />
      <path d="M4.6 12.6c2.9-2.2 11.9-2.2 14.8 0" />
      <path d="M7.2 10c2.2-1.3 7.4-1.3 9.6 0" />
      <path d="M2.9 11.7 2.3 18M21.1 11.7l.6 6.3" />
      <path d="M12 9.3V6.2" />
    </Glyph>
  )
}

export function RearWingIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M3 13.6h18" />
      <path d="M4.6 9.2c2.9-1.8 11.9-1.8 14.8 0" />
      <path d="M3.4 13.6v4.6M20.6 13.6v4.6" />
      <path d="M8 18.2h8" />
      <circle cx="12" cy="6.4" r="1.1" />
      <path d="M11 7.4 9.2 9.2M13 7.4l1.8 1.8" />
    </Glyph>
  )
}

export function AeroIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M3 7.4h9.4a2.6 2.6 0 1 0-2.6-2.6" />
      <path d="M3 12h13a2.6 2.6 0 1 1-2.6 2.6" />
      <path d="M3 16.6h6.2" />
    </Glyph>
  )
}

export function PowerUnitIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <rect x="5.5" y="7" width="11" height="10" rx="1.8" />
      <path d="M8.6 10.2v3.6M11.5 10.2v3.6M14.4 10.2v3.6" />
      <path d="M5.5 10.4H3.4v3.2h2.1" />
      <path d="M9.4 17v2.2M14.2 17v2.2" />
      <circle cx="19.2" cy="9.6" r="1.9" />
      <path d="M16.5 8.6h.9" />
    </Glyph>
  )
}

export function SuspensionIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <circle cx="17.4" cy="12" r="3.4" />
      <path d="M11.8 12h2.2" />
      <path d="M12 8.4v7.2" />
      <path d="M3.2 7.4l8.8 4.6M3.2 16.6l8.8-4.6" />
      <path d="M3.2 12h4.2" />
    </Glyph>
  )
}

export function BrakesIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4.6" />
      <circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none" />
      <path d="M12 4.2v1.9M12 17.9v1.9M4.2 12h1.9M17.9 12h1.9" />
      <path d="M16.6 8.3a5.6 5.6 0 0 1 0 7.4" strokeWidth={2.6} />
    </Glyph>
  )
}

export function TyreIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <circle cx="12" cy="12" r="9" strokeWidth={2.2} />
      <circle cx="12" cy="12" r="5.6" strokeWidth={1.1} opacity={0.65} />
      <path d="M12 3.4v1.7M20.6 12h-1.7M12 20.6v-1.7M3.4 12h1.7" strokeWidth={1.4} />
      <path d="M17.8 6.2l-1.2 1.2M17.8 17.8l-1.2-1.2M6.2 17.8l1.2-1.2M6.2 6.2l1.2 1.2" opacity={0.6} strokeWidth={1.2} />
    </Glyph>
  )
}

export function EnergyIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <rect x="3.6" y="7" width="14.4" height="10" rx="2" />
      <path d="M18 10h1.6v4H18" />
      <path d="M10.7 9.2 8.4 12.5h3l-1.6 3.3 4.3-4.6h-2.9z" />
    </Glyph>
  )
}

export function DRSIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M3 14.2h18" />
      <path d="M5 10.2c2.9-1.6 11.1-1.6 14 0" />
      <path d="M5.5 6.6 8 10M18.5 6.6 16 10" />
      <path d="M12 3.6v3.2" />
      <path d="M4.4 14.2v3.4M19.6 14.2v3.4" />
    </Glyph>
  )
}

export function AttackingIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M4 6.5 10 12l-6 5.5" />
      <path d="M11 6.5 17 12l-6 5.5" />
      <path d="M18.4 6.5h1.8v11h-1.8" />
    </Glyph>
  )
}

export function BalancedIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M12 4v15.2" />
      <path d="M7.6 19.2h8.8" />
      <path d="M4.4 7.2h15.2" />
      <path d="M4.4 7.2 2 12.4h4.8z" />
      <path d="M19.6 7.2 17.2 12.4H22z" />
    </Glyph>
  )
}

export function ConserveIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M12 3.2 19 6v5.2c0 4.3-2.8 7.4-7 8.8-4.2-1.4-7-4.5-7-8.8V6z" />
      <path d="M9 11.8l2.1 2.1 3.9-4.2" />
    </Glyph>
  )
}

export function PitIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M9.4 8v8" />
      <path d="M9.4 8h3.4a2.6 2.6 0 0 1 0 5.2H9.4" />
    </Glyph>
  )
}

export function TyreChangeIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <circle cx="12" cy="12" r="4.4" />
      <circle cx="12" cy="12" r="1.4" />
      <path d="M4.9 9.2a7.8 7.8 0 0 1 13.4-1.6" />
      <path d="M18.6 4.6v3.2h-3.2" />
      <path d="M19.1 14.8a7.8 7.8 0 0 1-13.4 1.6" />
      <path d="M5.4 19.4v-3.2h3.2" />
    </Glyph>
  )
}

export function OvertakeIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M7 20V6" />
      <path d="M4.2 8.8 7 6l2.8 2.8" />
      <path d="M17 4v14" />
      <path d="M14.2 15.2 17 18l2.8-2.8" />
    </Glyph>
  )
}

export function CircuitIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M6.4 18.2c-3-1.6-2.4-6.4 1.2-8.6 3.9-2.4 8.6-1.4 10.7 1.8 1.7 2.6.7 5.6-2.2 6.4-2.6.7-4.9-.9-4.4-2.9.4-1.6 2.5-2.1 3.6-1" />
      <path d="M17.8 5.2h3v3" />
    </Glyph>
  )
}

export function StreetCircuitIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M3 20h18" />
      <path d="M5.2 20V9.4h3.9V20M14.9 20V5.2h3.9V20" />
      <path d="M11.2 20v-6.2h1.8V20" />
      <path d="M6.6 12.2h1.1M6.6 15h1.1M16.3 8.2H18M16.3 11h1.8M16.3 13.8h1.8" />
    </Glyph>
  )
}

export function FlagIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M5 21V3.6" />
      <path d="M5 4h10.4l1.8 2.8h3.2v8.4h-5.6l-1.8-2.8H5" />
      <path d="M8.4 7.6h2.6M12.6 11.4h2.8" opacity={0.7} />
    </Glyph>
  )
}

export function HomeIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M3.4 10.9 12 3.7l8.6 7.2" />
      <path d="M5.4 9.5v10.4h13.2V9.5" />
      <path d="M9.7 19.9v-6.1h4.6v6.1" />
    </Glyph>
  )
}

export function F1CarIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M2.6 16.8h18.8" />
      <path d="M4.6 14.6 6.4 11.4h4.2l2.2-2.1h5l.3 2.2 2.7 1.5" />
      <path d="M19.4 8.2h2.2v3.3h-2.2z" opacity={0.8} />
      <circle cx="7.4" cy="16.9" r="2" />
      <circle cx="16.4" cy="16.9" r="2" />
      <path d="M9.4 16.9h5M11.9 11.4h2.2" />
    </Glyph>
  )
}

export function HelmetIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M4.6 15.1v-2a7.4 7.4 0 0 1 14.8 0v2.1a4.6 4.6 0 0 1-4.6 4.6H9.1a4.5 4.5 0 0 1-4.5-4.7z" />
      <path d="M4.9 13.3h8.5a5.3 5.3 0 0 1 5.3 5.4" />
      <path d="M12 5.7v3.5" opacity={0.6} />
    </Glyph>
  )
}

export function StartLightsIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M4.2 20V4.8M19.8 20V4.8M4.2 6.4h15.6" />
      <rect x="6.6" y="9" width="10.8" height="5.2" rx="1" />
      <circle cx="9.1" cy="11.6" r="1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="11.6" r="1" fill="currentColor" stroke="none" />
      <circle cx="14.9" cy="11.6" r="1" fill="currentColor" stroke="none" />
      <path d="M9.4 17.4h5.2" opacity={0.6} />
    </Glyph>
  )
}

export function TelemetryIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M3.2 4.6v14.8h17.6" />
      <path d="M6.4 15.2l3.1-4.6 2.9 2.4 4.9-6.4" />
      <path d="M14.6 6.6h2.7v2.7" />
    </Glyph>
  )
}

function SunCore({ size = 18, ...p }: IconProps) {
  return (
    <Glyph size={size} {...p}>
      <circle cx="12" cy="12" r="4.1" />
      <path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.6 1.6M17 17l1.6 1.6M18.6 5.4 17 7M7 17l-1.6 1.6" />
    </Glyph>
  )
}

export function WeatherClearIcon(p: IconProps) {
  return <SunCore {...p} />
}

export function WeatherOvercastIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M6.4 15.4h10.9a3.2 3.2 0 0 0 .4-6.37A4.8 4.8 0 0 0 8.2 7.7a3.9 3.9 0 0 0-1.8 7.7z" />
      <path d="M4.6 19.4h10.2" opacity={0.55} />
    </Glyph>
  )
}

export function WeatherLightRainIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M7 14.6h9.4a3.2 3.2 0 0 0 .4-6.37A4.9 4.9 0 0 0 7.6 7.9 3.8 3.8 0 0 0 7 14.6z" />
      <path d="M8.6 17.4 7.8 19.6M12.6 17.4l-.8 2.2M16.4 17.4l-.8 2.2" strokeWidth={1.4} />
    </Glyph>
  )
}

export function WeatherHeavyRainIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M7 13.8h9.4a3.2 3.2 0 0 0 .4-6.37A4.9 4.9 0 0 0 7.6 7.1 3.8 3.8 0 0 0 7 13.8z" />
      <path d="M6.8 16.6 5.9 19.4M10.4 16.6l-.9 2.8M14 16.6l-.9 2.8M17.6 16.6l-.9 2.8" strokeWidth={1.4} />
    </Glyph>
  )
}

export function WeatherDryingIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <circle cx="6.6" cy="6.6" r="2.6" />
      <path d="M6.6 1.8v1.4M6.6 10v1.4M1.8 6.6h1.4M10 6.6h1.4M3.2 3.2l1 1M10 3.2l-1 1" strokeWidth={1.2} />
      <path d="M9.4 15.8h8.1a3.1 3.1 0 0 0 .3-6.2 4.6 4.6 0 0 0-8.7-.5 3.6 3.6 0 0 0 .3 6.7z" />
      <path d="M9.2 18.4 8.5 20.2M14.8 18.4l-.7 1.8" strokeWidth={1.4} />
    </Glyph>
  )
}

export function TyreCompoundIcon({
  compound,
  size = 26,
  className,
}: {
  compound: Compound
  size?: number
  className?: string
}) {
  const spec = TYRE_SPECS[compound]
  const ticks = [0, 45, 90, 135, 180, 225, 270, 315]
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9.2" fill="none" stroke="#2a3444" strokeWidth="3.4" />
      <circle cx="12" cy="12" r="9.2" fill="none" stroke={spec.color} strokeWidth="1.2" opacity="0.95" />
      <circle cx="12" cy="12" r="6.3" fill="rgb(var(--c-base) / 0.55)" stroke="#39465a" strokeWidth="0.9" />
      {ticks.map((deg) => {
        const rad = (deg * Math.PI) / 180
        return (
          <line
            key={deg}
            x1={12 + Math.cos(rad) * 7.5}
            y1={12 + Math.sin(rad) * 7.5}
            x2={12 + Math.cos(rad) * 8.9}
            y2={12 + Math.sin(rad) * 8.9}
            stroke="#3d4a5f"
            strokeWidth="1"
          />
        )
      })}
      <text
        x="12"
        y="15.1"
        textAnchor="middle"
        fontFamily="'DM Sans Variable', sans-serif"
        fontSize="8.6"
        fontWeight="800"
        fill={spec.color}
      >
        {spec.short}
      </text>
    </svg>
  )
}

export function FloorIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M3.4 15.8 12 4.4l8.6 11.4" />
      <path d="M3.4 15.8h17.2" />
      <path d="M5.4 19.6h13.2" />
      <path d="M6.6 19.6v-3.8M17.4 19.6v-3.8" opacity={0.6} />
      <path d="M8.4 13.4h7.2" opacity={0.5} />
    </Glyph>
  )
}

export function DiffuserIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M3.2 8.6h8.4c4.4 0 6.6 2.2 7.6 5.2l1.6 4.6" />
      <path d="M3.2 12.2h9.2c3 0 4.6 1.6 5.4 3.8l1.2 3.2" />
      <path d="M3.2 15.8h10.4c1.6 0 2.4.9 2.9 2.2l.8 2.2" opacity={0.6} />
      <path d="M6 6.2v2.4M11 6.2v2.4M16 6.6v2" opacity={0.5} />
    </Glyph>
  )
}

export function ERSIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M13.2 3.4 6.8 12h4.4l-1.9 8.6 7.2-9.2h-4.4z" />
      <path d="M3.2 7.2h2.4M3.2 12h2M3.2 16.8h2.4" opacity={0.45} />
      <path d="M18.4 5.4c1.4 1.6 1.4 11.6 0 13.2" opacity={0.45} />
    </Glyph>
  )
}

export function RacePaceIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M4.2 17.4a8.4 8.4 0 1 1 15.6 0" />
      <path d="M12 13.6l4.2-4.6" />
      <circle cx="12" cy="14.2" r="1.4" fill="currentColor" stroke="none" />
      <path d="M5.6 14.6l1 .7M10 10.2l.4 1.2M14.6 9.8l-.4 1.2M18.2 13.2l-1 .6" opacity={0.55} />
    </Glyph>
  )
}

export function QualifyingIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <circle cx="12" cy="13.6" r="7.2" />
      <path d="M12 13.6V9.2" />
      <path d="M12 13.6l2.6 1.6" opacity={0.7} />
      <path d="M9.6 2.8h4.8M12 2.8v3.6" />
      <path d="M18.9 6.7l1.2-1.2" opacity={0.6} />
    </Glyph>
  )
}

export function ConsistencyIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M2.8 15.6c1.6 0 2.1-2.2 3.4-2.2s1.8 1.5 3 1.5 2.2-1.5 3.3-1.5 1.9 1.1 3 1.1 2-1.3 2.9-1.3 1.6.5 2.8.5" />
      <path d="M2.8 19.4h18.4" opacity={0.4} />
      <path d="M2.8 9.6h18.4" opacity={0.25} strokeDasharray="2 3" />
      <path d="M12 2.8v3.4M10.4 4.6 12 6.2l1.6-1.6" opacity={0.55} />
    </Glyph>
  )
}

export function WetSkillIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M12 3.2c3.2 4 5.4 6.8 5.4 9.6a5.4 5.4 0 0 1-10.8 0c0-2.8 2.2-5.6 5.4-9.6z" />
      <path d="M9.6 13.2a2.6 2.6 0 0 0 2 2.5" opacity={0.6} />
      <path d="M4 20.4h3.2M16.8 20.4H20" opacity={0.4} />
    </Glyph>
  )
}

export function TyreManagementIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <circle cx="10.6" cy="12" r="7" strokeWidth={1.9} />
      <circle cx="10.6" cy="12" r="4.2" opacity={0.55} strokeWidth={1.1} />
      <path d="M10.6 5v1.6M17.6 12H16M10.6 19v-1.6M3.6 12H5.2" opacity={0.7} />
      <path d="M18.4 7.2c1.2 1.2 1.8 2.8 1.8 4.6" opacity={0.5} />
      <path d="M19.6 4.4l.6 2.2-2.2.4" opacity={0.5} />
    </Glyph>
  )
}

export function OvertakeLineIcon(p: IconProps) {
  return (
    <Glyph {...p}>
      <path d="M3.2 18.6c3.4 0 4.2-4.4 7.2-4.4 2.4 0 2.8 2 5 2 2 0 3-1.4 5.4-6.2" />
      <circle cx="7.6" cy="18.2" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="14.6" cy="10" r="1.5" opacity={0.5} />
      <path d="M17.6 4.4h3.4v3.4" />
    </Glyph>
  )
}

export const RATING_ICONS = {
  qualifying: QualifyingIcon,
  racePace: RacePaceIcon,
  consistency: ConsistencyIcon,
  wetSkill: WetSkillIcon,
  tyreManagement: TyreManagementIcon,
  overtaking: OvertakeLineIcon,
}

export const PART_ICONS: Record<PartKey | 'tyres', (p: IconProps) => JSX.Element> = {
  frontWing: FrontWingIcon,
  rearWing: RearWingIcon,
  powerUnit: PowerUnitIcon,
  suspension: SuspensionIcon,
  brakes: BrakesIcon,
  tyres: TyreIcon,
}

export const SCOPE_ICONS = {
  aero: AeroIcon,
  energy: EnergyIcon,
  drs: DRSIcon,
  circuit: CircuitIcon,
  street: StreetCircuitIcon,
}

export const MODE_ICONS: Record<DrivingMode, (p: IconProps) => JSX.Element> = {
  attack: AttackingIcon,
  balanced: BalancedIcon,
  conserve: ConserveIcon,
}

export const STRATEGY_ICONS = {
  pit: PitIcon,
  tyreChange: TyreChangeIcon,
  overtake: OvertakeIcon,
  flag: FlagIcon,
}

export const SCENARIO_ICONS: Record<WeatherScenarioId, (p: IconProps) => JSX.Element> = {
  dry: WeatherClearIcon,
  lateRain: WeatherLightRainIcon,
  drying: WeatherDryingIcon,
  mixed: WeatherOvercastIcon,
}

export const WEATHER_STATE_ICONS: Record<WeatherState, (p: IconProps) => JSX.Element> = {
  dry: WeatherClearIcon,
  lightRain: WeatherLightRainIcon,
  heavyRain: WeatherHeavyRainIcon,
  drying: WeatherDryingIcon,
}
