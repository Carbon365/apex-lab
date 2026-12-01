# DEVELOPMENT_LOG — WHAT IF? / APEX LAB

**Project:** WHAT IF? — APEX LAB · Motorsport Science & Strategy Simulator
**Type:** Independent, pure-frontend competition project (2026 Qoder university creativity competition)
**Workspace:** `/Users/fenghuozhuhou/Documents/Qoder/2026-11-30/f8570fdd`
**Date:** 2026-11-30
**Status:** Phase 1 + 2 complete; Phase 3 (UI refinement + real 2025 driver data) implemented, verified and documented.

> This project was started as a **new independent workspace folder**. No files from the earlier WHAT IF? 3D world project were modified here.

---

## 0. Product intent and constraints

Build a professional racing-engineering game, not a dashboard mockup:

- Pure frontend: React 18 + TypeScript + Vite + Tailwind + Zustand + Framer Motion + Lucide + SVG/Canvas 2D + Recharts + LocalStorage.
- Strict separation: simulation engine (`src/engine`) never imports UI; UI reads snapshots/results.
- Identity: background `#090B10`, surface `#141821`, racing red `#FF3434`, ink `#F5F5F5`, secondary `#8B93A7`, telemetry cyan `#38BDF8`, success green `#22C55E`.
- No crude 3D, no cheap neon, no generic glassmorphism panels. Engineering-drawing precision instead.
- Documented illustrative physics; seeded reproducibility; no pretense of real F1 prediction.
- Priorities: runnable Phase 1+2 first → visual UI → precise 2D car → professional 2D tracks → truly simulated multi-car races → setup affects performance → one complete race flow.

---

## 1. Phase log

### Phase 0 — Scaffold and design system

**Completed**

- Vite 5 + React 18.3 + TypeScript strict (`noUnusedLocals`, `noUnusedParameters`).
- Tailwind 3.4 with custom tokens: `base`, `panel`, `raised`, `line`, `edge`, `ink`, `mute`, `dim`, `red`, `cyan`, `green`, plus Chakra Petch / Inter / JetBrains Mono fonts.
- HashRouter (`#/garage`, `#/circuits`, `#/drivers`, `#/briefing`, `#/race`, `#/results`, `#/what-if`) so static hosting works without rewrites.
- Shared UI primitives: `Panel`, `Tag`, `Btn`, `SectionHead`, `Segmented`, `Meter`, `KeyValue`, `cx`, race table styling.
- State: Zustand with `persist` (`apex-lab-settings-v1`). Only settings persist; pending race and last result are intentionally session-only.
- Layout shell: sticky top nav with live session strip (`MON · 10 LAPS · SIM READY`) and red Start Race action.

**Decisions**

- HashRouter over BrowserRouter for Qoder Sites / static hosting reliability.
- LocalStorage partialize only `setup`, `presetId`, `driverId`, `circuitId`, `lapsMode`, `weatherScenario`, `seed` to avoid persisting large results or stale race state.
- Results are recomputed from a stored `RaceResult`; charts never fabricate data.

### Phase 1 — Simulation engine

**Completed**

- `rng.ts`: mulberry32 + FNV-style hash + per-driver streams. No `Math.random()` in simulation paths.
- `constants.ts`: illustrative physics constants, five tyre specs with wet curves, three driving modes.
- `carModel.ts`: setup → downforce/drag/power/mechanical grip/brakes; driver attributes → pace, consistency, wet skill, tyre management, overtaking, defending, racecraft, mistake base.
- `physics.ts`: aero-assisted corner speed, binary-search top speed, traction-limited acceleration, brake model, 4 m speed profile with 2 backward braking + 2 forward acceleration passes, lap-time integration.
- `tyreModel.ts`: compound wet-grip interpolation, wear grip penalty with cliff, temperature factor, per-metre wear, tyre temperature dynamics.
- `weather.ts`: four scenarios (dry, late rain, damp→dry, mixed showers), leader-fraction triggers, wetness rates, forecasts, state labels.
- `trackGeometry.ts`: Catmull-Rom closed centerline, arc-length samples, position/angle lookup for SVG car markers.
- `aiSetup.ts`: deterministic AI setups using circuit character, driver archetype and seeded noise; `predictQualifying` with consistency-scaled lap noise.
- `strategy.ts`: rule-based AI compound choice and driving mode.
- `raceEngine.ts`: grid, start, fixed-step tick, traffic, probabilistic overtakes, mistakes, sectors, fuel burn, pit entry/exit timers, AI decisions, events, snapshots, finish rules, full `RaceResult` builder.
- `headless.ts`: deterministic 1/30 s headless wrapper for What If and calibration.

**Verification**

- `npx tsx scripts/calibrate.ts` produced plausible lap-time envelopes; Monaco high-DF fastest, Monza low-drag fastest, Silverstone high-DF fastest.
- Determinism check: identical classification strings for the same seed → **PASS**.
- Headless runtime for a Monaco 10-lap race ≈ **140 ms** in Node.

### Phase 2 — Data and car/circuit/driver pages

**Completed**

- Three stylized circuits (Monaco 3,337 m / Monza 5,793 m / Silverstone 5,891 m) with named segments, radii, landmarks, SVG outlines, character ratings, ideal balance, wear factor, pit loss.
- Eight original fictional drivers with teams, colors, archetypes and attribute sets.
- Three setup presets: High Downforce, Balanced, Low Drag.
- **Home**: hero, philosophy, feature grid, spec strip, CTA.
- **Garage**: detailed original top-view and side-view SVG engineering drawings, clickable parts (front wing, rear wing, power unit, suspension, brakes, tyres), live derived stats, 3 presets, setup warnings.
- **Circuit Lab**: circuit selector, SVG map with segment coloring, segment table, landmarks, character meters, setup-fit guidance.
- **Driver Lab**: driver selector, helmet art, attribute radar/bars, archetype profile, comparison context.
- **Briefing**: weekend flow strip, circuit panel with map and distances, Sprint 10 / Long 20 / Full distance, seed field + randomize, four weather cards, projected grid from the same qualifying model used by the race, entry summary, forecast chips, start lock-in.

**Visual checks**

- Captured `shots/home.png`, `shots/garage*.png`, `shots/circuits.png`, `shots/drivers.png`, `shots/briefing.png` at 1440 px. No layout overflow; typography and palette consistent.

### Phase 3 — Race Control

**Completed**

- One unified `RaceEngine` instance per session, created in a `useState` initializer from `pendingRace` or current store settings.
- Start-light sequence: five lights, then green; engine starts only after the sequence. Session clock and lap counter are engine-truth.
- rAF loop with accumulator at 1/60 s, speed multipliers 0/1/2/5/10, 48-step frame cap. Snapshot state throttled to ~30 fps and forced on status changes to avoid post-finish render loops.
- 2D track map: all eight cars as rotating SVG markers, player ring + code label, sector chips, weather chip, wetness tint, player position badge.
- Leaderboard: positions, team color, gaps/intervals, tyre compound and remaining %, wear bar color thresholds, pit/finish icons.
- Telemetry: speed + gear, throttle/brake bars, speed trace, tyre card (compound, wear, temperature, condition, remaining laps capped to race distance), gaps ahead/behind, pace delta, energy/pit/mistake card.
- Controls: driving modes with real wear multipliers, pit compound selection, Box this lap / cancel, in-pit timer, recommended wet/inter compound hint.
- Right rail: conditions + 5-lap forecast, fastest lap, live race feed from engine events, seed.
- Session menu: restart (reload), analysis, exit to briefing. Pause overlay, start overlay, finish overlay with winner, player result, classification, session summary and analysis CTA.
- Keyboard: Space pause/resume, 1/2/5 speed presets.

**Verification**

- `scripts/race-test.mjs`: start → 10× → screenshot. Confirmed grid, lights, live timing and telemetry update from real engine data.
- `scripts/race-flow.mjs`: confirmed pause overlay and pit request → pit entry → rejoin on Hard (~18.2 s stop) in the feed and leaderboard. Its final long-run assertion failed because the headless browser died (see Known Issues); the app itself continued to render correctly in the captured screenshots.
- `shots/race-grid.png`, `shots/race-live-10x.png`, `shots/race-paused.png`, `shots/race-post-pit.png` reviewed.

### Phase 4 — Results and analysis

**Completed**

- Real `RaceResult` driven page, with an empty state if no race exists.
- Session strip: winner, player finish, fastest lap, conditions, race time, seed.
- Final classification: position, gap, best lap, purple best sectors, pit stops, max speed, tyre compounds.
- Pace Trace: multi-driver lap-time line chart with toggle chips, pit-spike visibility, source data from `CarResult.laps`.
- Stint Map: compound-colored segments with lap ranges, pit stop counts, player highlight.
- Speed vs Distance: player fastest-lap 10 m speed trace with sector reference lines.
- Track speed Heatmap: custom SVG drawn from real `speedMap.speeds`, red→amber→cyan interpolation, min/max legend.
- Tyre Wear Curve: wearEnd per lap with pit reference lines.
- Track Wetness: downsampled weather timeline with state legend.
- Race story: generated from classification, weather, pit stops and fastest lap.
- Key moments: engine event log (finish, pit, overtake, mistake, weather, fastest lap), newest first.
- CTAs to What If Lab and race again.

**Fixes during verification**

- Selected drivers were initialized only on mount; if the page transitioned from empty state to a result, the Pace Trace stayed empty. Added an effect to resync winner + player selection when `result` changes.
- Increased Speed vs Distance chart height from 210 to 280 px to use the left-column space and improve readability.

**Verification**

- `scripts/race-finish.mjs` (dev-only `?laps=1` short race to fit the headless browser lifetime): finish overlay appeared **true** at ~8.5 s after 10×, "View analysis" click worked, Results contained `FINAL CLASSIFICATION`, **4** Recharts SVG surfaces, body height **2569 px**.
- `shots/race-finish.png`, `shots/results.png` reviewed.
- `scripts/make-result.ts` generated a realistic 10-lap late-rain fixture (player P6, 2 stops, 55 events, speed map available); `scripts/results-fixture.mjs` injected it via a dev-only store handle. Results rendered with correct classification, late-rain weather, 4 charts and 2569 px height.
- `shots/results-10lap.png` reviewed: Pace Trace now draws real lines, stint map shows Medium→Intermediate→Full Wet, wetness timeline steps to 92%, heatmap and speed trace render.

### Phase 5 — What If Lab

**Completed**

- Dual headless timelines with the **same seed, same opponents, same distance**; only one variable changes.
- Variables: setup preset, rear wing angle, power unit output, starting tyre, driver, weather.
- Variant controls per variable (preset cards, range sliders with delta, five compounds, eight drivers, four weather scenarios).
- Timeline comparison rail: baseline/variant driver+tyre and projected grid, computed by `predictQualifying`.
- Run button executes both `simulateHeadless` races (typically **0.2–0.5 s** for 10 laps) and produces:
  - Baseline A and variant B cards with finish, winner, best lap, race time, tyre sequence.
  - Measured delta table (position, race time, best lap, grid, pit stops, mistakes, max speed) with direction-aware colors.
  - Lap-by-lap Pace Trace chart (A gray, B cyan).
  - Cumulative time-swing chart (B − A) with zero reference.
  - Written verdict generated from the two results.
- Explanatory "What this changes" panel per variable; honest caveats for driver swaps and weather.

**Verification**

- `scripts/whatif-test.mjs` clicked Run; results appeared at **0.3 s**. Verdict: "Timeline B changes the rear wing from 59 to 20. The result is a loss of 1 place: P8 instead of P7. Pure pace is 0.467s per lap slower on the best lap. Mira Solberg wins both timelines." Two Recharts surfaces; both timeline cards present; page height 2046 px.
- `shots/whatif.png`, `shots/whatif-results.png` reviewed.
- Typecheck clean; production build clean.

---

## 2. Test log (summary)

| Check | Command / script | Result |
| --- | --- | --- |
| TypeScript strict | `npx tsc --noEmit` | PASS (0 errors) |
| Production build | `npm run build` | PASS — 2,577 modules; JS 1,003.30 kB (279.72 kB gzip); CSS 40.13 kB (7.93 kB gzip); chunk-size warning only |
| Calibration lap times | `npx tsx scripts/calibrate.ts` | PASS — see table in MODEL_DOCUMENTATION §11 |
| Determinism | same seed, two headless races | PASS — identical total times |
| Live race UI | `scripts/race-test.mjs` | PASS — start lights, 10×, telemetry, leaderboard, track map |
| Pause + pit cycle | `scripts/race-flow.mjs` | Pause and pit verified in screenshots; final assertion blocked by browser lifetime |
| Finish overlay | `scripts/race-finish.mjs` (1-lap dev race) | PASS — overlay true, analysis navigation true |
| Results with real 10-lap data | `scripts/results-fixture.mjs` | PASS — classification, late rain, 4 charts |
| What If dual run | `scripts/whatif-test.mjs` | PASS — results at 0.3 s, correct verdict, 2 charts |

Artifacts: `shots/` (home, garage, circuits, drivers, briefing, race grid/live/paused/pit, race finish, results, results-10lap, whatif, whatif-results).

---

## 3. Known issues and limitations

1. **Headless test environment kills Edge after ~30 s.** A blank `about:blank` page in headless Microsoft Edge also disconnects after ~30 s on this machine, with a tiny JS heap (13–36 MB). This is an environment/browser limitation, not an app leak. It previously looked like a race crash because long 10× runs hit the limit. Workaround for verification: a DEV-only `?laps=1` race for the finish overlay, and a Node-generated `RaceResult` injected into the already-running Results page for realistic 10-lap charts. Long races are verified through the deterministic headless engine and calibration, not by watching a full 10-lap browser session.
2. **Bundle size.** Recharts pushes the main chunk to ~1.0 MB (280 kB gzip). No route-level code splitting yet. Acceptable for a local/Sites demo; lazy-loading Results/What If is the obvious next step.
3. **Result persistence.** `result` is intentionally not persisted. Reloading `/results` (or opening it in a new tab) shows the empty state. The session result survives in-app navigation to Results and What If.
4. **Live vs headless step size.** Live races use 1/60 s, headless uses 1/30 s. A What If result is internally consistent (both timelines use 1/30 s) but may differ slightly from the same race driven live.
5. **Pit lane is a timer.** No spatial pit lane, unsafe release, or stationary animation. The feed and telemetry show entry/exit and stop time.
6. **Weather changes are track-wide.** No dry line, puddles, or local grip. In the What If weather experiment, AI cars also re-pick their starting tyre, so "weather" is a condition variable and the grid reaction is part of the scenario (documented in the UI).
7. **Driver swap in What If.** The player's car is handed to the selected driver; the displaced driver takes an AI-prepared car. Grid is re-simulated from the same seed. This is explained in the page.
8. **Mobile/tablet layout.** Desktop 1440 px is fully verified; responsive classes exist, but phones below ~900 px were not screenshot-tested. Race Control is information-dense and best on desktop.
9. **No audio, no save/resume mid-race, no multiplayer, no Strategy Optimizer/Challenges yet.**
10. **Fictional content.** All drivers, teams and layouts are original/simplified; lap times are illustrative, not real F1 data.
11. **DEV-only test hooks.** `?laps=N` on the race route and `window.__apexStore` are guarded by `import.meta.env.DEV` and do not exist in the production bundle.

---

## 4. Deployment notes

- Build output: `dist/` (Vite, root base).
- HashRouter means no server rewrites are required for `/garage`, `/race`, etc.
- Fonts load from Google Fonts; no API keys, no backend, no network calls at runtime.
- Ready for Qoder Sites static deployment (`npm run build`, publish `dist/`).
- Production preview verified locally on port 4173.

---

## 5. Next plan

1. **Strategy Optimizer / Challenges** — preset scenarios ("win from P8 at Monaco in the rain", "one stop or two?") with scored outcomes, using the same engine.
2. **Route-level code splitting** — lazy-load Recharts-heavy pages to cut initial JS.
3. **Persist last result** (or export JSON) so analysis survives reloads.
4. **Mobile layout pass** for Race Control: collapse telemetry into tabs, larger touch targets.
5. **More circuits and conditions** — Spa-like high-speed layout, night race, safety car / VSC as a new variable.
6. **Deeper race model** — spatial pit lane, tyre warm-up, DRS/dirty air, reliability/DNFs, penalties.
7. **Accessibility and reduced motion** — focus states, chart summaries, `prefers-reduced-motion` for Framer Motion and chart animations.
8. **Deploy and capture final walkthrough** — Home → Garage → Briefing → Race → Results → What If, at desktop and tablet widths.

---

## 6. Phase 3 — UI refinement & real 2025 data (2026-11-30)

**Goal:** keep the engine, race flow and working features intact while (a) cutting explanatory copy roughly in half, (b) replacing the fictional six-driver field with the real 2025 grid, and (c) adding licensed portraits, estimated ratings and a Sources & Credits surface.

### 6.1 Real 2025 season data (static JSON, no runtime API)

- Imports live in `src/data/`: `season2025.json` (calendar, rounds, circuit mapping), `drivers.json` (21 drivers; IDs, names, numbers, nationality, team spells with round ranges), `teams.json` (10 teams, colour primitives), `driverRatings.json`, `imageCredits.json`, `sources.json` (`dataVersion: 2025.1`, retrieved 2026-11-30).
- Fields: full name, permanent number, nationality, team + team colour, season standings/points/wins/podiums/poles, per-round race and qualifying results, license/source metadata, retrieval date. Mid-season moves are date/round-ranged: Lawson RBR R1–2 → Racing Bulls R3+, Tsunoda the inverse, Doohan Alpine R1–6 → Colapinto R7–24. The player selects any of the 21 drivers; the grid is 20 cars.
- Final 2025 standings encoded (Norris 423, Verstappen 421, Piastri 410, Russell 319, Leclerc 242, Hamilton 156, Antonelli 150, Albon 73, Sainz 64, Alonso 56, Hülkenberg 51, Hadjar 51, Bearman 41, Lawson 38, Ocon 38, Stroll 33, Tsunoda 33, Gasly 22, Bortoleto 19, Colapinto 0, Doohan 0).
- Sources actually used, listed in-app: Jolpica F1 results / qualifying / standings / constructors / calendar (Apache-2.0 software, factual data used non-commercially), OpenF1 race session data (CC BY-NC-SA 4.0, derived metrics only, raw data not redistributed), Wikimedia Commons portraits (per-file licences). No Formula 1, FIA or team logos are bundled; team identity is text, colour and number only.
- Verified: no `fetch`/XHR in `src`; app runs fully offline after build.

### 6.2 Estimated driver rating (detail in MODEL_DOCUMENTATION.md §15)

- Six metrics — qualifying, race pace, consistency, wet skill, tyre management, overtaking — computed from OpenF1/Jolpica session data, 0–100, robust-normalized, each labelled "APEX LAB — Estimated Driver Rating" with basis, confidence and `estimated` flag. Ratings feed `deriveDriver()` (pace, qualifying pace, wet grip, wear, overtake/defend, racecraft, mistakes) just like the earlier hand-tuned attributes, so faster drivers genuinely qualify and race better.
- Confidence is surfaced in the driver modal; wet skill is flagged low confidence (only 3 wet races in 2025). Small samples shrink toward the mean. Known limitation: setup choice still carries meaningful lap-time weight, so a poor setup can outweigh a rating edge in qualifying.

### 6.3 Portraits and licensing

- 21 portraits downloaded from Wikimedia Commons under CC BY / CC BY-SA / CC0 / OGL, resized and uniformly cropped (top-centre, 4:5). Every card records driver ID, original file URL, author, copyright holder, licence and attribution in `imageCredits.json`, rendered in Sources & Credits.
- No AI-generated imagery is used for real drivers. If an image fails to load, a numbered placeholder renders instead (initials/number tile), never a fabricated photo.

### 6.4 UI refinement and bilingual pass

- Copy reduced ~40–60% page-wide: duplicate titles/subtitles and marketing paragraphs removed; explanations moved into collapsible "Science behind" panels; engineering-formula blocks behind disclosure controls; long race events collapsed into the Event Log; description text for setup parts into tooltips with Lucide icons.
- Page focus: Home = brand/hero/CTAs plus demo telemetry; Garage = engineering drawing + controls; Circuit Lab = 2D outline + sector/lap facts; Driver Lab = portrait card grid + ability bars/radar + details modal; Briefing = 20-car projected grid; Race Control = dynamic 2D scene and telemetry; Results = classification, lap chart, stint map, speed trace, degradation, weather, key moments; What If = dual simulation with measured delta.
- i18n: one language per page at a time, global EN/中文 toggle retained (`useI18n`). Every label, tooltip, chart axis, modal and event message is translated, including engine events via `translateEvent`. Persisted language choice survives reload; store migration normalizes old values.
- Driver selection: large portrait cards with number, name, nationality, team + colour, concise ability bars and Select; details modal with season stats, six-metric radar, rating basis/confidence and source links.
- Sources & Credits page (`#/sources`, footer link): data sources, methodology (real data vs estimated ratings vs illustrative sim), 21 portrait credits, and the verbatim disclaimer plus a Chinese translation.
- Fixed along the way: stale fictional driver IDs in What If defaults (→ Norris/Verstappen), duplicate tyre label in Garage, "Live telemetry" implying the current session (→ "Demo telemetry"), `?laps=N` dev hook not reading the hash query, "Chequered flag" zh wording.

### 6.5 Verification (this phase)

- `npx tsc --noEmit` clean; `npm run build` clean (2586 modules; JS ≈1.27 MB / 325 kB gzip; only the >500 kB chunk-size warning).
- Headless Edge screenshots, EN and ZH: Home (desktop + 390 px mobile emulation), Garage, Circuit Lab, Driver Lab (21 cards + modal), Briefing (20-car grid + lock-in), Sources (sources, credits, disclaimer), What If (dual sim produces a measured delta), Race Control (finish overlay), Results (live result with charts). Mobile emulation reports `innerWidth = scrollWidth = 390`; the only wide element is a decorative glow inside `overflow-hidden`.
- Interactive race test: 1-lap race at 10× via `#/race?laps=1` produced classification, lap chart, stint map, speed trace and key moments on Results; no console errors.
- Known limits: qualifying setup randomness can dominate small rating gaps; some engineering-drawing labels inside the car SVG remain English; headless Edge caps sessions at ~30 s; bundle exceeds Vite's default chunk warning threshold.

### 6.6 Next

1. Lazy-load Recharts-heavy routes to cut initial JS.
2. Persist/export last result; add shareable result summary.
3. Optional Spa-like high-speed layout, night race, safety car/VSC as a variable.
4. Mobile-specific Race Control layout (telemetry tabs, larger touch targets).
5. Accessibility pass: focus states, chart text summaries, `prefers-reduced-motion`.

---

## 7. Final UI polish — typography and readability (2026-11-30)

Scope: fonts, type scale, colour tokens and container fit only. No page structure, simulation logic or data changed. A follow-up request removed the light theme and the serif/mono faces; the final build is dark-only with DM Sans + Noto Sans SC.

### 7.1 Typefaces (self-hosted, OFL)

| Role | Family | Package |
| --- | --- | --- |
| UI / body / titles / numbers | DM Sans Variable | `@fontsource-variable/dm-sans` (OFL-1.1) |
| Chinese | Noto Sans SC Variable | `@fontsource-variable/noto-sans-sc` (OFL-1.1) |

- Styrene B is commercial (Commercial Type) and could not be licensed for redistribution here, so DM Sans is the single Latin face, with Noto Sans SC for Chinese. The `font-mono` utility now maps to the same DM Sans stack and keeps tabular figures (`font-variant-numeric: tabular-nums`, `font-feature-settings: 'tnum' 1`), so lap times, gaps and live numbers stay stable without a third family.
- All inline SVG and Recharts `fontFamily` references were switched from JetBrains Mono to DM Sans; Source Serif 4 and JetBrains Mono packages were removed from `package.json`.
- Fonts are bundled from `node_modules` at build time (no CDN, no runtime fetch); licence files ship inside each package. Production preview verified both families load from `dist/assets`.

### 7.2 Readability scale

- Body 16 px / 1.6; nav and buttons 15–16 px (`.btn-sm` 14 px); module titles 20–24 px; page titles 28–36 px; auxiliary labels 12–13 px; race leaderboard names 14 px, positions 13 px.
- Removed thin display weights below 500 and replaced all low-contrast `text-edge` text with `text-dim`; `text-edge` remains for borders only.
- Reduced aggressive all-caps usage where it hurt scanning; technical labels keep their uppercase treatment as an intentional brand element.
- Container fixes for the larger type: `min-w-0` on grid children that host tables/URLs (Briefing, Sources, Results), wrapped long source URLs with `break-all`, responsive tyre grid in Garage (2 → 3 → 5 columns), stacked/nowrap header on ≤390 px, mobile race telemetry and driving-mode control reflow, responsive driver-card names (20 px mobile / 22 px desktop), and radar-axis short labels so the modal chart no longer clips.

### 7.3 Dark-only theme

- CSS custom-property RGB tokens in `src/index.css` are the single source of truth; Tailwind consumes them via `rgb(var(--c-x) / <alpha-value>)`. The light palette, theme menu, `ThemeMode` state and pre-paint theme script were removed; `:root` always declares `color-scheme: dark`.
- Zustand persist was bumped to v4 and its migration drops the legacy `theme` field from existing `apex-lab-settings-v1` payloads, so returning visitors with a saved light preference land on the dark UI.
- SVG circuits, Recharts axes/grids, heatmaps, driver cards, the driver modal and Race Control all read the same tokens.

### 7.4 Verification (this phase)

- `npm run build` clean (TS + Vite; only the pre-existing >500 kB chunk warning); production preview loads DM Sans / Noto Sans SC from bundled assets with no console errors.
- Dark UI re-checked after the removal: Home, Garage, Circuit Lab, Driver Lab (cards + modal), Briefing, What If, Sources and a full 2-lap race → Results in the browser.
- Width audit (`documentElement.scrollWidth === innerWidth`) passes for all routes at 1440, 1280, 1024, 960 and 390 px; Briefing and Results data tables scroll inside their panels rather than widening the page.
- Charts: Y-axis labels no longer clipped (left margins zeroed, widths kept), wetness X-axis gets `minTickGap`, pace/wear/wetness axes at 11 px.

---

## 8. Final visual refinement and quality pass (2026-11-30)

Scope: visual polish, icon language, car/driver presentation, full zh-CN audit, scientific visuals and race immersion. Dark theme, page structure, simulation model and race logic unchanged. No new runtime dependencies or network calls.

### 8.1 Type, icons and options

- Body 16 px, nav/buttons 15–16 px, module titles 20–24 px, aux labels 12–14 px; live numbers use tabular figures. Low-brightness grey text replaced with `text-dim`; all-caps kept only as a technical-label brand device.
- Original SVG icon set (`components/icons.tsx`): car parts (front/rear wing, aero, PU, suspension, brake disc, tyre profile), F1-style compound icons (S/M/H/I/W in tyre outline), weather states (clear/overcast/light rain/heavy rain/drying), circuit type (street/permanent), strategy modes (attack/balanced/conserve), plus scenario icons shared by Briefing and What If.
- Two-view car model (`components/CarViews.tsx`): top and side engineering-style SVGs with multi-element wings, halo, sidepods, floor, diffuser, DRS; team colour, selectable/hoverable parts wired two-way to the setup panel, detail callout view (no 3D).
- Driver cards keep portrait → large race number (48–64 px, tabular) → name → team/colour → three core ratings; number never used as background watermark.
- Circuits: Shanghai, Suzuka and Spa-Francorchamps added alongside Monaco, Monza and Silverstone, each with modelled geometry, segments, landmarks, zh name/country and legal notes.

### 8.2 Localization (zh-CN) audit

- All page copy, chart labels, race events (`translateEvent`) and weather/tyre/scenario names go through the shared i18n layer; language switch preserves race state, setup and seed (persisted settings only).
- Zh audit across Home, Garage, Circuit Lab, Driver Lab, Briefing, What If, Sources fixed residual English: garage track-fit circuit names, circuit card `LAYOUT /` label, Briefing preset tag and driver archetype, What If preset options and variable summary, race sidebar weather scenario, Home build label, and the English-only branding note on Sources (zh translation added; English original retained).
- Fixed narrow-control wrapping (`换一个` seed button) in Briefing and What If.

### 8.3 Scientific visuals (real simulation data only)

- Results heatmap now has four modes — speed, longitudinal acceleration, braking and time loss — derived from the same recorded speed trace, with mode tabs and per-mode legends.
- Tyre strategy timeline: per-lap wetness bars above stints, wear-tinted stint fills, pit-stop ticks, localized legends.
- What If: same-track speed-delta map for A vs B best laps (green = B faster, red = slower, sqrt contrast), with max gain/loss and % of lap where B is faster.
- No synthetic values: all visuals read `RaceResult.speedMap`, `laps[].wearEnd`, stint ranges and `weatherTimeline`.

### 8.4 Race immersion

- Start overlay: locked grid summary plus TOP 10 starting grid; five-light sequence unchanged.
- Live: fastest-lap chip in the header, position-change arrows in the timing tower, animated rain overlay tied to `weather.wetness`.
- Finish overlay: top-three podium blocks in team colours, winner, total time and fastest lap; reduced-motion respected via Framer defaults.
- Overlays are scrollable with `max-h-[calc(100vh-2.5rem)]` so short viewports no longer clip them.

### 8.5 Mobile and layout fixes

- Mobile/tablet (<lg) nav row added under the header; Start Race CTA now visible at all widths.
- 390 px audit: no page-level horizontal overflow on Home, Garage, Circuits, Drivers, Briefing or Race; wide tables scroll inside their panels.
- Fixed "1 laps" pluralization, garage track-fit zh names, Briefing archetype/preset zh labels, What If preset zh labels, race sidebar scenario label, Sources branding note.

### 8.6 Verification

- `npx tsc --noEmit` clean; `npm run build` passes (only the known >500 kB single-chunk warning).
- Browser checks in headless Edge: zh/en audits of all routes, seeded Shanghai 14-lap mixed-weather result render (heatmap modes, stint map, What If delta), race start overlay with `#/race?laps=1`, finish overlay, 390 px route audit.
- Limitation: this environment's headless browser is terminated after ~25–30 s (reproduced on an idle page), so no full-length live race was completed in-browser; the full race path was exercised via the deterministic engine, seeded result fixtures and the dev `laps` override.

---

## 9. Visual-first refinement and final experience pass (2026-11-30)

Scope guard: no model or race-logic rework; desktop-only 1920×1080 / 1440×900 / 1280×800; dark theme only.

### 9.1 Text and layout

- Further trimmed visible copy on Home, Garage, Driver Lab, Briefing and What If; moved method depth into `InfoTip` / `Disclosure` / Sources panels. Type scale unchanged.
- Driver cards rebuilt around portrait → large tabular race number → name → team colour → three core rating bars; secondary ratings stay in the detail dialog.
- Added structural SVG icons (floor, diffuser, ERS, six rating glyphs, part icons) and bound them to Garage, Briefing and Driver Lab.

### 9.2 Car model and engineering overlays

- Garage plan/side/detail views keep multi-element wings, halo, sidepods, floor, diffuser, hubs, team colours; part hover/selection stays two-way.
- Optional overlays: brake (amber rings/ticks scaled by `setup.brakes`) and airflow schematic (dashed streamlines scaled by front/rear wing). Both labelled 「原理示意」; airflow explicitly 「非 CFD — 仅表示方向」. No ERS / brake-bias overlays because the setup model has no such variables.

### 9.3 Portrait licensing and audit

- All 21 portraits are licensed Wikimedia Commons editorial photos, not official F1/team portraits. Per-image audit fields (`seasonAtCapture`, `teamAtCapture`, `context`, `auditIssues`, `verificationStatus`) live in `imageCredits.json`.
- Only Bearman meets full 2025 same-season race-suit criteria (1/21 verified). The rest carry visible archive labels and issue tags; Sources shows an amber audit banner, official source candidates and blockers, and no silent fallback to unlicensed images.
- No AI-generated likeness, no F1/FIA/team logos.

### 9.4 Scientific visualisation fixes

- What If: A/B lap-time and cumulative-delta charts, sector deltas, wear delta, corner-by-corner speed-delta map; all read real `simulateHeadless` output. Verified end-to-end in headless Edge (Monza 10 laps, run 0.7 s, gap +0.233 s).
- **Engine fix:** `recordLap` treated the cumulative 2/3-lap timestamp as sector-2 duration, collapsing S3 to 0.1 s (and inflating S2). Sector durations now derive from cumulative crossings; typical Shanghai output is S1 32.0 / S2 31.2 / S3 39.1. This affects sector flags and all sector visualisations, not race outcomes.
- Chart axes: removed negative left margins that clipped `%` labels (wear chart) and signed delta ticks in What If.
- Results: position-change curve, lap-time curve, strategy timeline, podium and key-decision feed verified at 1440/1920.

### 9.5 Localization completion

- Home: 「2025 GRID」→「2025 阵容」; 「CAR 04」→「车辆 04」.
- Results / Race Control: lapped-car gaps now use `translateGap` (「+1 LAP」→「+1 圈」).
- Sources: dataset names, usage, licence summaries, full rating methodology, limitation notes, official-portrait blockers and attribution prefixes (`Photo:`/`Original:`/`Derivative work:`) localized; English licence identifiers, author names, URLs and brands retained as proper nouns.
- Full zh scan across all routes now returns only driver/team/circuit proper nouns, units, compounds, driver codes, brands and URLs.

### 9.6 Verification

- `npx tsc --noEmit` clean; `npm run build` passes (existing >500 kB chunk warning only).
- Headless Edge: 1920/1440/1280 sweep — no horizontal overflow on Home, Garage, Drivers, Circuits, Briefing, Results, What If, Sources; console clean.
- Race Control zh: five-light start, live timing tower (差距 localised), race feed, fastest-lap chip, finish overlay; no overflow at 1440×900.
- Limitation: headless Edge sessions die after ~25–30 s, so the live race was sampled at start/mid-race only; full-race outputs were verified through the deterministic engine and seeded Results.

---

## 10. File map (key)

```
src/
  engine/        raceEngine, physics, carModel, tyreModel, weather,
                 aiSetup, strategy, rng, trackGeometry, headless, constants
  data/          circuits.ts, drivers.ts, presets.ts,
                 drivers.json, teams.json, season2025.json,
                 driverRatings.json, imageCredits.json, sources.json
  i18n.ts        language hook, EN/ZH dictionaries, name/event helpers
  store/         useGameStore.ts
  components/    ui.tsx, icons.tsx, TrackMap.tsx, CarViews.tsx, Helmet.tsx, DriverPortrait.tsx, layout/
  pages/         Home, Garage, CircuitLab, DriverLab, Briefing,
                 RaceControl, Results, WhatIfLab, Sources
scripts/         import drivers/ratings/credits, shot.mjs, race tests,
                 calibrate.ts, make-result.ts
public/          driver portraits (resized/cropped), apex-mark.svg
shots/           verification screenshots + result fixture
```

Docs: `DEVELOPMENT_LOG.md` (this file), `MODEL_DOCUMENTATION.md`.
