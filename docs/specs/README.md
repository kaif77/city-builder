# Feature Specs — Index

Every feature follows [`/docs/standards/FEATURE_STANDARD.md`](../standards/FEATURE_STANDARD.md) (21 aspects). Specs are approved phase by phase: the Phase 0–7 ones are approved (most of them built and tested), and a spec for a later phase is still a **draft** waiting for owner approval — the per-row Status column is the authority, not this sentence. "Aspects" counts filled headings; all 57 have 21/21. Specs marked † inherit some aspects from a parent spec by link (e.g. Education → Services); those links count as filled.

Status values: draft → approved (owner signed) → built → tested.

Supporting files: [_INVENTORY.md](_INVENTORY.md) · [_GAP_REPORT.md](_GAP_REPORT.md) · phase plans in [`/docs/phases`](../phases/).

| Feature | Spec | Phase | Status | Aspects |
| --- | --- | --- | --- | --- |
| HUD, toolbar & camera | [hud-toolbar.md](hud-toolbar.md) | 0, 1 | tested (Phase 0 + Phase 1 slice: camera, HUD) | 21/21 |
| Bulldoze & undo | [bulldoze-undo.md](bulldoze-undo.md) | 0, 2, 3 | tested (Phase 0 + Phase 2 slice: roads, boxes, refunds, undo; Phase 3 adds placed buildings, the 100-step cap and grown-building refunds) | 21/21 |
| Day/night & clock | [day-night.md](day-night.md) | 0 (English), post-MVP | tested (Phase 0 slice) | 21/21 |
| Saves & versioning | [saves.md](saves.md) | 0, 14 | tested (Phase 0 slice) | 21/21 |
| Languages | [languages.md](languages.md) | 0, 15 | tested (Phase 0 slice, English UI; si/ta kept) | 21/21 |
| City styles | [city-styles.md](city-styles.md) | 0.5, 13 | tested (Phase 0.5 look slice; main look American Hometown (2026-11-14); content/unlocks Phase 13) | 21/21 |
| Terrain & editing | [terrain.md](terrain.md) | 1 | tested (Phase 1 slice) | 21/21 |
| Maps & New City wizard | [maps-new-city.md](maps-new-city.md) | 1 | tested (Phase 1 slice) | 21/21 |
| Roads | [roads.md](roads.md) | 2 | tested (Phase 2 slice) | 21/21 |
| Bridges, viaducts, tunnels | [road-structures.md](road-structures.md) | 2 | tested (Phase 2 slice) | 21/21 |
| Junctions & roundabouts | [junctions.md](junctions.md) | 2 | tested (Phase 2 slice; signals/signs are Phase 11) | 21/21 |
| Zoning | [zoning.md](zoning.md) | 3 | tested (Phase 3 slice, 2026-11-16: every rule, every brush, refusals, lots, 60-day decay, wrong-zone mark; **utilities are Phase 4** behind the data flag, **wrong-zone abandonment is Phase 7**) | 21/21 |
| Buildings (homes, shops, offices, industry) | [buildings.md](buildings.md) | 3, 7 | tested (Phase 3 slice 2026-11-16 and the **levels and decline slice 2026-11-18**: level 1–5 by band, growth and decline counters, the abandoned state and its look, the fire and crime hooks, the 14 → 15 migration; `levels.test.ts` 14 cases) | 21/21 |
| Power | [power.md](power.md) | 4 | approved (2026-11-17; need to operate, never to build) · built & tested 2026-11-17 | 21/21 |
| Water | [water.md](water.md) † | 4 | approved (2026-11-17; need to operate, never to build) · built & tested 2026-11-17 | 21/21 |
| Sewage | [sewage.md](sewage.md) † | 4 | approved (2026-11-17; never blocks, −10 happiness, homes empty after 14 days) · built & tested 2026-11-17 | 21/21 |
| Garbage | [garbage.md](garbage.md) | 4 | approved (2026-11-17; coverage only in Phase 4, trucks Phase 11) · built & tested 2026-11-17 | 21/21 |
| Pollution | [pollution.md](pollution.md) | 4 | approved (2026-11-17; roads + industry noise only, wind fixed east) · built & tested 2026-11-17 | 21/21 |
| Map layers | [map-layers.md](map-layers.md) | 4, 6, 7 | built & tested 2026-11-17 (the six utility layers), **re-tested 2026-11-18 with the Land value layer** (P-7.2: a seventh drawn layer, its value ramp, legend and headline) | 21/21 |
| Budget & taxes | [budget-taxes.md](budget-taxes.md) | 5 | approved (2026-11-17) · built & tested 2026-11-17 (P-5.1 to P-5.8: the ladder, the block and the 50-year test) | 21/21 |
| Loans & credit rating | [loans-credit.md](loans-credit.md) | 5 | approved (2026-11-17) · built & tested 2026-11-17 (P-5.5; P-5.8 adds the ladder's −1 step) | 21/21 |
| Approval & happiness | [approval.md](approval.md) | 5 | approved (2026-11-17) · built & tested 2026-11-17 (P-5.4; P-5.8 adds the −3 warning hit) | 21/21 |
| Policies & decrees | [policies.md](policies.md) | 5 | approved · built & tested (P-5.6, 2026-11-17) | 21/21 |
| Services (shared) | [services.md](services.md) | 6 | approved (2026-11-17, as written) · **built & tested 2026-11-18** (Phase 6 slice: coverage, funding, reach modes, switch, equip, parking, inspector, save; hourly recalculation is Phase 11 and reads fresh on every solve) | 21/21 |
| Education | [education.md](education.md) † | 6 | approved (2026-11-17, as written) · **built & tested 2026-11-18** (levels, terms, library, university lock, Tough/Sandbox, layer, save) | 21/21 |
| Health | [health.md](health.md) † | 6 | approved (2026-11-17, as written) · **built & tested 2026-11-18** (sickness, dirty water, seven-day exodus, approval, layer, save) | 21/21 |
| Police & crime | [police.md](police.md) † | 6 | approved (2026-11-17, as written) · **built & tested 2026-11-18** (grid, coverage, approval, layer, save; signals and patrol routing are Phase 11) | 21/21 |
| Fire | [fire.md](fire.md) | 6, 10 | approved (2026-11-17, as written) · **tested 2026-11-18** (Phase 6 slice: risk, engines, water, ruins, layer, save; **Phase 10 adds the spread**: east 100 % / sides 65 % / west 35 % of the approved rate, at most two ignitions an hour, and the Fire tool that works in Sandbox) | 21/21 |
| Deathcare | [deathcare.md](deathcare.md) † | 6 | approved (2026-11-17, as written) · **built & tested 2026-11-18** (deaths, plots, cremation, three-day complaint, flat ground, memorial park, save v14) | 21/21 |
| Parks & recreation | [parks.md](parks.md) † | 6 | approved (2026-11-17, as written) · **built & tested 2026-11-18** (coverage, crowding, land value and cap, trees/fields, generator, memorial park, layer; no save block needed) | 21/21 |
| Population, jobs & demand | [population-demand.md](population-demand.md) | 7 | **tested** (2026-11-18: P-7.1 people, jobs and the four bars, P-7.2 the wealth band reading the grid, P-7.5 the chronicle in the Townsfolk panel; every §-row covered by `population.test.ts`, `DemandBars.test.tsx`, `chronicle.test.ts` and the Phase 7 browser cases) | 21/21 |
| Land value | [land-value.md](land-value.md) | 7 | **tested** (2026-11-18, P-7.2 and P-7.3: the grid, its bands, the layer, the inspector row, the home ceilings, the abandoned penalty; `landValue.test.ts` 17 cases, `levels.test.ts`, 2 browser cases) | 21/21 |
| Progression & unlocks | [progression.md](progression.md) | 7 | **tested** (2026-11-18, P-7.4 and P-7.5: the seven stages, Tough × 1.25, the unlock list that never re-locks, the celebration, the chronicle lines, the save and its migration; `progression.test.ts` 20 cases, `save.test.ts`, 2 browser cases) | 21/21 |
| City info, advisors & feed | [city-info-feed.md](city-info-feed.md) | 8 | **tested** (2026-11-18, P-8.1 … P-8.5: the twelve personas and 25 templates in data; the feed's dedupe, cooldown, fold, verbosity and priority rules; the five advisors and their moods; the ticker, the unread bell and the left rail; the quests shell; the City panel's three graphs and the full Chronicle screen; save v16. `feed.test.ts` 24 cases, `advisors.test.ts` 8, `graphs.test.ts` 7, `quests.test.ts` 4, `chronicle.test.ts` +4, `budget.test.ts` +1, `save.test.ts` +2, 5 browser cases). Owner answers: approval in the day record with no save change for that field; five advisors; names in `personas.json` | 21/21 |
| Industry, trade & neighbours | [industry-trade.md](industry-trade.md) | 9 | tested (Phase 9 slice, 2026-11-18: all four chains, 2–4 towns, +15 / −5…−13, joint projects; `trade.json`, save 17) | 21/21 |
| Disasters | [disasters.md](disasters.md) | 10 | **tested** (2026-11-18: the five disasters, the wind-weighted spread with its two-an-hour cap, the aftermath prices, the Sandbox one-hour restore, the random schedule, the alert card and the developer panel; `disasters.test.ts` 20 cases, `save.test.ts` v19, 3 browser cases) | 21/21 |
| Traffic & vehicles | [traffic.md](traffic.md) | 11 | draft | 21/21 |
| Public transport | [public-transport.md](public-transport.md) | 11 | draft | 21/21 |
| Rail, harbour, airport, taxi, bikes | [external-transport.md](external-transport.md) † | 11 | draft | 21/21 |
| Game modes & scenarios | [game-modes.md](game-modes.md) | 12, 14 | draft | 21/21 |
| Building catalog & upgrades | [building-catalog.md](building-catalog.md) | 13 | draft (MVP list approved 2026-11-14: 40 buildings, max 5 per category, American Hometown; rest of spec still draft) | 21/21 |
| Districts | [districts.md](districts.md) | 13 | draft | 21/21 |
| Decoration & surfaces | [decoration-surfaces.md](decoration-surfaces.md) | 13 | draft | 21/21 |
| Achievements & profile | [achievements.md](achievements.md) | 14 | draft | 21/21 |
| Map editor | [map-editor.md](map-editor.md) | 14 | draft | 21/21 |
| Walk mode | [walk-mode.md](walk-mode.md) | 15 | draft | 21/21 |
| Drive mode | [drive-mode.md](drive-mode.md) | 15 | draft | 21/21 |
| Outbreak mode | [outbreak-mode.md](outbreak-mode.md) | after v1 | draft (excluded from MVP; reaffirmed 2026-11-17) | 21/21 |
| Seasons & weather | [seasons-weather.md](seasons-weather.md) | 15 | draft | 21/21 |
| Tourism | [tourism.md](tourism.md) | 15 | draft | 21/21 |
| Tutorial / first steps | [tutorial.md](tutorial.md) | 15 | draft | 21/21 |
| Audio | [audio.md](audio.md) | 15 | draft | 21/21 |
| Accessibility | [accessibility.md](accessibility.md) | 15 | draft | 21/21 |
| Graphics settings | [graphics-settings.md](graphics-settings.md) | 15 | draft | 21/21 |
| Photo mode | [photo-mode.md](photo-mode.md) | 15 | draft | 21/21 |
| Performance | [performance.md](performance.md) | all, 16 | tested (Phase 0 slice) | 21/21 |
| PWA & release | [pwa-release.md](pwa-release.md) | 16 | draft | 21/21 |

**Phase numbering** follows the 17-phase plan in *Agent Build Spec — Original City Builder.md* (0, 0.5, 1–16), which supersedes the 14-phase list in the Build Guide. See the gap report for the mapping.

**Phase 7 note (2026-11-18):** the owner approved `population-demand`, `land-value` and `progression` **as written**, which approves every answer they mark PROPOSED: a 60-minute commute limit, the 10 % homes-demand floor kept for the life of a city, unemployment at −10 approval and 0.25 % of people leaving a day with a 1 % home-loss cap, bands 0–39 / 40–69 / 70–85 / 86–100, seven stages at 0 / 100 / 1,000 / 4,000 / 10,000 / 25,000 / 60,000, no land-buying in v1, Tough thresholds × 1.25, a memorial park worth 2.5 once, the park cap +12 and the 32 m decoration radius. Before approving, every spec-vs-code reference in the three specs was checked; **eight were wrong or pointed at nothing yet** and are fixed: `balance.json → demand` and `balance.json → landValue` do not exist yet (today's demand numbers are `buildings.json → demand`), `stats.history[]` never existed (the record is `budget.economy.history[]`), `msg.lock.reward` is not in `en.json`, `progression.json` is a new file, `unlock{population|stage|reward}` is not a field (the real one is `unlockResidents`), the 32 m radius was credited to `parks.md` §2 instead of `balance.json → parks.decorRadiusMeters`, and the memorial-park line cited an unrecorded chat confirmation instead of DECISIONS 2026-11-18 — P-6.9 #4. Details: DECISIONS 2026-11-18 — Phase 7 approved.

**Phase 4 note (2026-11-17):** the owner approved all six Phase 4 specs as written, with three corrections recorded
in the specs and in `docs/DECISIONS.md`: **(1)** power, water and sewage **never block building** — they block
**use**; a finished building with no power or water sits inactive (no residents, jobs or tax) and one HUD counter
covers all three utilities; sewage instead costs −10 happiness and empties homes after 14 days. **(2)** garbage is
**coverage only** in Phase 4 (facility circle + an existing road route, no trucks) and noise comes from **roads by
type and industry only** — trucks, truck routing, traffic exhaust and airport/rail noise move to **Phase 11**, and
weather-driven wind to **Phase 15**. **(3)** open questions closed: no batteries in v1, plant table approved,
drought Tough-only, landfill → park approved at 5,000 ◉. Rows moved out of Phase 4 are listed per spec under
"Moved to a later phase".

**Phase 2 note (2026-11-16):** the four Phase 2 specs are **tested (Phase 2 slice)**. Every rule, variant row and transition the phase owns has a passing unit or browser test. Rows owned by a later phase are listed so nothing is silently missing: road **wear** (decided 2026-11-13: not in v1), **Wrecked** roads and bridges plus the repair tool (Phase 10), toll roads / player-set speed limits / per-lane painting (not in v1), **Replace / Repaint** (owner question, the specs are silent), **traffic control** — signals, stop and give-way signs, no-left-turn (Phase 11), raised crossings on pedestrian arms (Phase 11 look), and grown-building refunds / service-landmark confirms in `bulldoze-undo` (Phase 3 / Phase 6). Junction-on-a-bridge (`msg.junctions.onBridge`) is listed in the junctions spec but **nothing enforces it**; it is marked REVIEW and belongs with Phase 11 traffic. Details: `docs/reviews/f-2.6b-for-claude-review.md` §5.

**Phase 0.5 note (2026-11-14):** `city-styles` is **tested for the look slice only**: the three approved styles exist in `src/data/styles.json` with the spec's data shape, the style test screen shows the same block in each, missing models fall back to neutral and log, and unit/browser tests cover the three variants plus the fallback and message keys. District painting, the unlock ladder, Ctrl+1…9 pens, conversion and the full 14-style content stay for Phase 13.

**Phase 0 note (2026-11-14):** the six Phase 0 specs are marked **tested (Phase 0 slice)**. Their Phase 0 parts are built with passing unit and browser tests. Parts assigned to later phases (camera polish, full bulldoze, IndexedDB album, day/night visuals, final translations, performance pass) are still to come and will be re-checked in those phases. Per the owner's rule of 2026-11-14, only English is offered in the UI until the MVP; the Sinhala and Tamil files stay in the repo and their key-parity test keeps running.
