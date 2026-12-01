# MODEL_DOCUMENTATION — WHAT IF? / APEX LAB

**Version:** 0.3 · **Date:** 2026-11-30 · **Scope:** the simulation model behind the race, analysis and What If pages.

> APEX LAB is an **educational, illustrative motorsport simulator**. The physics and race model below are simplified engineering approximations calibrated to plausible Formula-style performance envelopes; they are not real telemetry and must not be used to predict real races, results or betting outcomes. The circuits are simplified geometries. The 2025 driver and team identities, standings, results and portraits are real third-party data, used factually with attribution; driver ratings are APEX LAB estimates, not official F1 ratings. See §15 and the in-app Sources & Credits page.

---

## 1. Architecture and determinism boundary

The engine is pure TypeScript with no React imports. The UI only calls public methods and renders snapshots/results.

| File | Responsibility |
| --- | --- |
| `src/engine/rng.ts` | Mulberry32 RNG, FNV-style seed hashing, per-driver streams |
| `src/engine/constants.ts` | Physics constants, tyre specs, driving modes |
| `src/engine/carModel.ts` | Setup → aero/power/grip performance, driver attributes |
| `src/engine/physics.ts` | Corner speed, top speed, accel/brake, speed profile |
| `src/engine/tyreModel.ts` | Wet grip curves, wear penalty, temperature, wear rate |
| `src/engine/weather.ts` | Weather scenarios, wetness transitions, forecast |
| `src/engine/trackGeometry.ts` | Catmull-Rom track path, arc-length sampling for UI |
| `src/engine/aiSetup.ts` | Deterministic AI setups + grid prediction |
| `src/engine/strategy.ts` | AI pit-compound and driving-mode rules |
| `src/engine/raceEngine.ts` | Fixed-step race simulation, events, snapshots, result |
| `src/engine/headless.ts` | Deterministic headless race wrapper |

**Determinism:** a race is fully determined by `(circuit, laps, seed, weatherScenario, playerDriverId, playerSetup)`. AI setups, qualifying noise, mistake rolls, overtake rolls and pit-stop time jitter all draw from seeded per-driver streams (`driverRng(seed, driverId, salt)`), never from `Math.random()`.

**Two clocks:**

- Live race: fixed step `1/60 s`, driven by an accumulator capped at 48 steps per animation frame. The engine clock only advances while racing.
- Headless race (`simulateHeadless`): fixed step `1/30 s`, maximum `laps × 240 + 300 s` simulated time.

Both clocks feed the same `tick(dt)`; different step sizes produce very close but not bit-identical results. What If compares two races using the same step size, so the comparison is internally consistent.

---

## 2. Seed and random streams

```ts
hashSeed(...parts) // FNV-1a-like 32-bit hash
driverRng(seed, driverId, salt) // mulberry32 stream
```

Streams include the circuit id in the salt for setups (`setup-<circuitId>`) and qualifying (`quali-<circuitId>`), so changing the circuit does not accidentally reuse the same noise sequence. Same seed + same inputs reproduce the same classification exactly (verified in §11).

---

## 3. Car model: setup → performance

Five setup sliders (12–98, except power unit 40–100 and suspension/brakes 30–100):

| Symbol | Formula | Range |
| --- | --- | --- |
| `wingAvg` | `0.45·FW + 0.55·RW` | 12–98 |
| `clA` | `1.15 + 3.05·(wingAvg/100)` | 1.15–4.20 |
| `cdA` | `0.93 + 0.50·(wingAvg/100)` | 0.93–1.43 |
| `powerKW` | `555 + 0.45·PU` | 555–600 kW |
| `muBase` | `1.55 + 0.0015·SUS` | 1.595–1.697 |
| `brakeDecel` | `43 + 9·(BRK/100)` | 45.7–52.0 m/s² |
| car `wearFactor` | `1.06 − 0.0012·SUS` | 0.942–0.964 |
| mass | `798 kg + fuel` | fuel 0–50 kg |

**Balance modifier** (per circuit `idealBalance`):

```ts
balanceMod = max(0.968, 1 − |FW − RW − idealBalance| × 0.00055)
```

Monaco favors front bias (`idealBalance = +12`), Monza slightly rear-biased (`−4`), Silverstone near neutral (`+4`). A badly balanced setup loses up to 3.2% grip.

Fuel burns linearly: `fuelMassForLap = 50 × lapsRemaining / totalLaps`. The speed profile is rebuilt at every lap crossing and every weather transition, so the car gets lighter and faster.

---

## 4. Tyre model

Each compound has a dry grip level, a wear rate and a wetness grip curve (linear interpolation).

| Compound | Dry grip | Wear rate | Wet curve (wetness → grip factor) |
| --- | --- | --- | --- |
| Soft | 1.000 | 0.030 | 0:1.00 · .30:0.70 · .50:0.45 · .75:0.33 · 1:.30 |
| Medium | 0.966 | 0.020 | 0:1.00 · .30:0.68 · .50:0.44 · .75:0.32 · 1:.29 |
| Hard | 0.932 | 0.0135 | 0:1.00 · .30:0.66 · .50:0.42 · .75:0.31 · 1:.28 |
| Intermediate | 0.845 | 0.030 | 0:0.74 · .35:0.90 · .55:0.95 · .75:0.93 · 1:.87 |
| Full Wet | 0.755 | 0.026 | 0:0.63 · .40:0.80 · .60:0.90 · .80:0.97 · 1:.95 |

**Wear grip penalty:**

```ts
base  = 0.36 × wear^1.35
cliff = wear > 0.86 ? 0.14 × (wear − 0.86)/0.14 : 0
penalty = 1 − (base + cliff)
```

At 100% wear the tyre retains 50% grip. The "cliff" produces the late-stint drop-off.

**Temperature factor:** `max(0.87, 1 − 0.1·((T − 100)/45)²)`; ideal around 100 °C, 0.87 floor at extremes.

**Effective grip:** `compoundCurve(wetness) × wearPenalty × tempFactor`. Driver wet skill adds `(1 + wetGripBonus × wetness)`, where `wetGripBonus = (wetSkill − 70) × 0.0035` (max +9.1%).

**Wear per metre:**

```ts
(tyre.wearRate / 1000)
× circuit.wearFactor        // Monaco 1.18, Monza 0.86, Silverstone 1.00
× driverWearFactor          // 1.12 − tyreManagement×0.0024  → 0.89–0.98
× carWearFactor             // 1.06 − suspension×0.0012    → 0.94–0.96
× modeWearMult              // attack 1.28 / balanced 1.00 / conserve 0.76
× wetMult                   // slicks: 1 + wetness×0.15; wet tyres on dry track: 1.65
× wearScale                 // clamp(16 / totalLaps, 0.4, 1.5)
```

`wearScale` normalizes race distance to a 16-lap baseline: sprints degrade faster per lap, a full-distance race slower, preserving roughly one stop for a 16-lap stint.

**Temperature dynamics:** target `96/88/80 °C` (attack/balanced/conserve) `+ (1 − wetness)×9`; heating coefficient 0.16, cooling 0.07 per second.

---

## 5. Physics

**Corner speed** (aero-assisted):

```ts
aeroK = 0.5·ρ·clA·0.42 / mass
v = sqrt(mu·g / (1/R − mu·aeroK)), capped at 82 m/s (~295 km/h)
```

If `1/R − mu·aeroK ≤ 0.0004`, the corner is flat-out and capped.

**Top speed:** binary search `v ∈ [15, 135] m/s` such that

```ts
powerKW·1000·0.92 / v  =  0.5·ρ·cdA·v² + 0.012·mass·9.81
```

**Acceleration:**

```ts
traction = mu·(g + aeroAccel)·0.85
powerAcc = P·η/(m·v) − ½ρ·cdA·v²/m − rolling·g
a = min(traction, powerAcc, 16 m/s²)
```

**Braking:**

```ts
tyreLimited = mu·(g + aeroDecel)
a = min(brakeDecel, tyreLimited) + 0.6·dragDecel
```

**Speed profile:** the lap is discretized at `ds = 4 m`. Each point gets a corner-speed or top-speed limit; the array is duplicated three times and relaxed with two backward braking passes and two forward acceleration passes. Lap time integrates `2·ds/(v_i + v_{i+1})`. This is a quasi-steady-state solver, not a transient vehicle model.

**Grip in the live race:** target speed = profile speed × `sqrt(clamp(gripRatio, 0.45, 1.15))` × mode multiplier, where `gripRatio = currentGrip / profileGrip`. This applies tyre wear, temperature and weather continuously without rebuilding the profile every tick.

---

## 6. Driver model

Attributes (0–100): pace, consistency, wetSkill, tyreManagement, overtaking, defending, racecraft.

```ts
paceFactor   = 1 + ((pace − 75) × 0.00042)/2.2       // ±0.3% spread
wetGripBonus = (wetSkill − 70) × 0.0035
wearFactor   = 1.12 − tyreManagement × 0.0024
overtakeSkill = overtaking/100; defendSkill = defending/100
racecraft    = racecraft/100
mistakeBase  = 0.0025 + (100 − consistency) × 0.0008
```

Eight fictional drivers cover archetypes: qualifier, strategist, rain master, aggressor, metronome, engineer, plus two more profiles in `src/data/drivers.ts`.

---

## 7. Qualifying and grid

`predictQualifying` ranks all eight cars on a **soft-tyre, zero-fuel, ideal-temperature** run:

```ts
mu = muBase × drySoftGrip × balanceMod
lapTime = buildSpeedProfile(...).lapTime + N(0, 0.22·(1.6 − consistency/100))
```

The noise std is roughly 0.14–0.27 s, reward consistency. The same function feeds the briefing grid and the race grid, so the projected grid matches the simulated start.

---

## 8. Weather

Wetness is 0–1; transitions are triggered by the leader's race distance fraction.

| Scenario | Start | Triggers (fraction → target) |
| --- | --- | --- |
| Dry | 0.00 | — |
| Late Rain | 0.00 | 0.42 → 0.50 light rain; 0.68 → 0.92 heavy rain |
| Damp to Dry | 0.82 | 0.18 → 0.30 drying; 0.52 → 0.03 dry |
| Mixed Showers | 0.00 | 0.28 → 0.45; 0.50 → 0.12; 0.72 → 0.55 |

Wetness moves toward the target at `0.012/s` when raining and `0.0055/s` when drying. State labels: dry `<8%`, light rain, heavy rain `>72%`, drying while falling. The five-lap forecast is deterministic from unfired triggers.

Weather affects grip through the tyre wet curves, affects AI starting tyres (`wetness > 0.6 → wet`, `> 0.25 → inter`) and triggers profile rebuilds when a car's profile is more than 0.06 wetness stale.

---

## 9. Race dynamics

- **Grid:** cars line up behind the line at `s = L − 15 − 13·i`, alternating lateral ±0.65. The first line crossing is the formation crossing (`lapsCompleted: −1 → 0`) and does not record a lap.
- **Movement:** each tick, target speed is derived from profile, grip ratio, mode and traffic; `v` approaches the target with `accelAt`/`brakeAt`. Distance = `v·dt`; lateral offset eases toward its target at 4/s.
- **Laps:** crossing the line records lap time, three sectors (equal thirds), compound, wear, position and fuel fraction. Sector flags are purple (global best) or green (personal best).
- **Traffic:** within 32 m a following car gets a small speed penalty scaled by racecraft; within ~5 m it is forced to hold station. Overtake attempts need a gap <9.5 m, a speed delta >0.6 m/s, no conserve mode and no cooldown. Per-second probability:

```ts
0.2 × segmentFactor × circuitFactor × clamp(skill, .2, 1.8)
    × clamp(delta/3, .35, 1.6) × (attack ? 1.35 : 1), capped at 0.55
```

  Segment factors prefer straights/braking zones; Monaco multiplies by 0.6, Monza by 1.2. A pass succeeds when the attacker is 3 m ahead; it aborts after 5.5 s. Cooldowns prevent repeat spam.

- **Mistakes:** each lap schedules a roll with probability `mistakeBase + wetRisk + modeRisk`; if it fires, the car runs wide at a named segment for 2.0–3.4 s (target speed capped at 13 m/s), gains 1.2% wear and loses time.
- **AI strategy:** decisions every 0.5 s. Wetness and wear thresholds choose a new compound; no stop within the last 2 laps; a stop requires >12% wear and at least one lap since the previous stop. Modes: conserve in the wet or when wear >62%; attack when within 2.5 s of a car with ≤8 laps left; otherwise balanced.
- **Pit lane:** the pit stop is a timer, not a spatial lane. Stop time = circuit `pitLoss` (Monaco 16 s, Monza 21 s, Silverstone 19 s) + 2.2 s + 0–0.8 s jitter. On exit, speed is 11 m/s, wear 0, temperature 72 °C; the car rejoins at the same track position.
- **Finish:** a live race ends when the player crosses the line (`endOnPlayerFinish`); headless races end when all cars finish or 75 s after the first finisher. Classification is finished cars by finish time, then runners by distance.

---

## 10. Results and analytics

- **Gaps:** finished cars use finish-time differences; runners use distance / reference speed; lapped cars show `+N LAPS`.
- **Stint map:** consecutive lap records with the same compound are merged into `fromLap–toLap` stints.
- **Speed map:** the player's speed samples are bucketed every 10 m (max 700 buckets); the best lap's sample array is stored in the result and drawn as a heatmap / speed-vs-distance trace.
- **Tyre wear curve:** `wearEnd` per lap, with pit laps as reference lines.
- **Weather timeline:** wetness sampled every 1.5 simulated seconds.
- **What If:** runs two `simulateHeadless` races with identical circuit, laps, seed, opponents and distance, changing exactly one variable (preset, rear wing, power unit, start tyre, driver or weather). Deltas are computed from the two `RaceResult` objects; the verdict is generated from those numbers, not hand-authored.

---

## 11. Calibration and validation

### Qualifying-style lap estimates (soft, zero fuel, reference driver)

| Circuit | High Downforce | Balanced | Low Drag |
| --- | --- | --- | --- |
| Monaco (3,337 m) | **1:16.505** | 1:17.131 | 1:17.901 |
| Monza (5,793 m) | 1:25.219 | 1:24.491 | **1:24.408** |
| Silverstone (5,891 m) | **1:40.654** | 1:41.850 | 1:43.312 |

The setup-track fit is intentional: high downforce wins Monaco and Silverstone, low drag wins Monza.

### Monaco, 10 laps, dry, seed 2026, balanced player setup

| Pos | Driver | Total | Best | Pit stops | Max km/h |
| --- | --- | --- | --- | --- | --- |
| P1 | SOL | 13:19.167 | 1:17.433 | 0 | 302 |
| P2 | LIN | 13:34.667 | 1:17.733 | 0 | 302 |
| P3 | CRU | 13:37.500 | 1:16.967 | 1 | 302 |
| P4 | DIA | 13:40.300 | 1:17.533 | 1 | 302 |
| P5 | PET | 13:42.233 | 1:18.067 | 0 | 304 |
| P6 | TAK | 13:46.367 | 1:18.067 | 1 | 300 |
| P7 | VAR (player) | 13:53.200 | 1:18.433 | 1 | 312 |
| P8 | WEB | 13:54.733 | 1:18.333 | 1 | 301 |

Headless runtime ≈ 140 ms in Node/tsx. Determinism check: identical total-time string for every car on a rerun → **PASS**.

### Silverstone, 6 laps, late rain, seed 77, rain-master player

Winner DIA 11:10.133, P2 TAK 11:16.633, eight cars within 24.7 s, all on at least one stop. Weather events fired at 0% → light rain and 50% → heavy rain; 16 pit events. The rain-master advantage is visible but not dominant, which is the intended calibration.

### What If Lab smoke test

Rear wing 59 → 20, Monaco 10 laps, seed 2026: player P7 → P8, best lap 1:18.433 → 1:18.900 (+0.467 s), total +3.4 s. The direction is physically sensible: less downforce on a maximum-downforce circuit costs lap time. Both timelines use the same seed and opponents.

---

## 12. Deliberate simplifications

- Circuits are **stylized centerline layouts**, not survey-accurate geometry; segment lengths are scaled to the official lap length.
- No transient vehicle dynamics (no suspension travel, tyre load transfer, slip angles, gear-by-gear acceleration or clutch).
- No DRS, slipstream, dirty air beyond a simple following-distance target cap, safety cars, VSC, flags, penalties, damage or mechanical DNFs.
- No fuel-effect on balance, no ERS deployment strategy, no brake fade, no tyre pressures or blanket temperatures.
- Pit stops are timers; there is no pit-lane path, unsafe release, or stationary time variation beyond seeded jitter.
- AI strategy is rule-based, not optimal; it does not react to the player's pit calls or block deliberately.
- Overtakes are probabilistic and resolved by distance, not by a spatial side-by-side model.
- Weather is a single track-wide wetness scalar; no dry line, puddles, or local variation.
- Qualifying is a single deterministic lap per car, not a session.
- The UI replays at 10× maximum; headless races use a coarser 1/30 s step.
- Results depend on the seed; small changes can flip a position. This is intentional and is the point of the What If Lab.

---

## 13. Parameter reference

| Parameter | Value |
| --- | --- |
| Air density | 1.225 kg/m³ |
| Gravity | 9.81 m/s² |
| Base mass / full fuel | 798 kg / 50 kg |
| Drivetrain efficiency | 0.92 |
| Rolling coefficient | 0.012 |
| Corner speed cap | 82 m/s |
| Traction factor | 0.85 |
| Profile step | 4 m |
| Cornering / braking aero efficiency | 0.42 / 0.80 |
| Max acceleration | 16 m/s² |
| Live step | 1/60 s (max 48 steps/frame) |
| Headless step | 1/30 s |
| Tyre wear baseline | 16 laps (`clamp(16/laps, 0.4, 1.5)`) |
| Modes | attack ×1.008 speed, ×1.28 wear, ×1.35 mistake; balanced ×1/1/1; conserve ×0.992, ×0.76, ×0.65 |
| Pit loss | Monaco 16 s, Monza 21 s, Silverstone 19 s + 2.2 s + 0–0.8 s |
| Race end | player finish (live); all finish or first finish +75 s (headless) |

---

## 14. Reproducing the numbers

```bash
npm install
npm run dev                 # live UI at http://localhost:5173
npm run calibrate           # lap estimates, race simulation, determinism check
npm run build               # typecheck + production build
npx tsx scripts/make-result.ts   # writes shots/result-fixture.json
```

Dev-only hooks (stripped from production): `?laps=N` on `#/race` to run a short test race, and `window.__apexStore` for fixture injection in local test scripts. Neither is part of the player-facing UI.

---

## 15. Real 2025 data and APEX LAB estimated ratings

### 15.1 What is real and what is modelled

| Layer | Status | Notes |
| --- | --- | --- |
| Driver identities, teams, numbers, colours, 2025 calendar and results | Real third-party data (static snapshot, retrieved 2026-11-30) | Jolpica F1 (results, qualifying, standings, constructors, calendar) + OpenF1 session data; no runtime API calls. |
| Driver portraits | Real photographs, per-file licensed | Wikimedia Commons; author, licence and attribution recorded per driver in `imageCredits.json` and shown in Sources & Credits. |
| Driver ratings (6 metrics) | **Estimated by APEX LAB** | Derived from the 2025 session data above; labelled "APEX LAB — Estimated Driver Rating". Not official F1 ratings. |
| Car performance, tyres, weather, race physics, strategy, mistakes | Illustrative | Simplified quasi-steady-state model; see §1–§13. |
| Circuits and their geometry | Simplified 2D recreations | Not surveyed; lap lengths approximate the real venues. |

### 15.2 Data pipeline

- `scripts/f1data/fetch-openf1.mjs` caches raw OpenF1 session payloads under `scripts/f1data/raw/`.
- `scripts/f1data/build-dataset.mjs` merges Jolpica results/qualifying/standings with OpenF1 laps, stints, pit stops and weather into `src/data/season2025.json`, `drivers.json` and `teams.json` (mid-season team spells stored with round ranges).
- `scripts/f1data/build-ratings.mjs` computes the six metrics and writes `src/data/driverRatings.json`, including per-metric basis, confidence and `estimated` flags.
- The built app imports these JSON files directly. There is no fetch/XHR in `src`; ratings and results are frozen at `dataVersion 2025.1`.

### 15.3 Rating metrics

All metrics are computed per driver across the 2025 season, then normalized to 0–100 across the 21 drivers who started a race (higher is better).

- **Qualifying** — per-round best Q1/Q2/Q3 lap; 70% median teammate gap + 30% field gap; lower gap better, robust-normalized (median/MAD).
- **Race pace** — per-round median clean dry-race lap, excluding lap 1, pit laps, SC/VSC, yellow-flag laps and laps >109% of the race median; 72% teammate gap + 28% field gap.
- **Consistency** — within-race median absolute deviation of clean dry laps ÷ race median, averaged over dry races with ≥8 clean laps.
- **Wet skill** — wet-race median clean-lap gap to the field best minus the driver's dry field gap; negative delta means a relative gain in the wet; requires ≥8 wet laps per race.
- **Tyre management** — linear lap-time slope vs tyre age over dry soft/medium/hard stints (≥5 laps); 70% teammate slope delta + 30% field slope; lower degradation better.
- **Overtaking** — counted on-track position gains, excluding lap 1, pit windows, SC laps, multi-position jumps and retirement-related changes; 45% passes per race + 55% passes per car ahead at the driver's average grid position, then shrinkage toward the mean for small samples.

Normalization is a robust z-score (median/MAD) mapped to 82 ± 7.5 per z-unit and clipped to 58–99. Each metric carries a confidence label; wet skill is low confidence because 2025 had only three wet races.

Team performance is a separate, illustrative layer: ratings only move the *driver* share of lap time, so a fast driver in a slow car does not become implausible.

### 15.4 How ratings enter the simulation

`deriveDriver()` converts the six 0–100 ratings into engine multipliers: pace factor, qualifying-pace factor, wet grip bonus, tyre-wear factor, overtake/defend skill, racecraft and mistake base. These multipliers are used by qualifying (`aiSetup.predictQualifying`) and the live/headless race engine, so a rating edge changes grid order, race pace, overtake success and error probability. Setup choice, tyre state, weather and traffic remain comparable or larger effects — this is intentional.

### 15.5 Limitations

- Car performance is controlled only through teammate comparison; upgrades, team orders and car concepts are not modelled.
- Wet sample is small (3 races); wet skill is descriptive.
- Overtaking counts depend on position-feed resolution and cannot capture passes before the first timing update.
- Tyres, fuel loads, engine modes and traffic are not fully controlled; degradation slopes are descriptive.
- Ratings are a frozen 2025 snapshot, not a live rating, and are never presented as official F1 data.

### 15.6 Reproducing

```bash
node scripts/f1data/fetch-openf1.mjs    # optional: refetch raw sessions
node scripts/f1data/build-dataset.mjs
node scripts/f1data/build-ratings.mjs
npm run build
```

Raw OpenF1 payloads are not redistributed in the app; only derived metrics and factual results are shipped.
