# Performance

Status: approved · Phase: all (budgets), 16 (final pass) · Owner sign-off: ☑ 2026-11-13 · Related: [graphics-settings](graphics-settings.md), every feature's aspect 12

## 1. Purpose
The game must stay smooth as cities grow, on laptops and phones.

## 2. Core functionality
- **Built 2026-12-29, unreviewed:** smooth play up to 50,000 residents (25,000 on phones). Targets: `docs/DECISIONS.md`, "Smooth up to 50,000 residents".
  Approved by the owner's prompt of 2026-12-29, numbers to confirm. How: `streetWalk.ts` walks the streets once for every service building;
  `cityCoverage` keeps its answer until something it reads changes; from 2,000 residents midnight is done one piece at a time
  (`useNightSteps.ts`) and the map redraws one part at a time; a save finishes the night first. Measured: `docs/reviews/speed-baseline.md`.
- New work at midnight belongs in one of the pieces of `NIGHT_ORDER`, and must keep `cityBudget.test.ts` passing.
- Targets: 60 FPS on a mid laptop with a 384×384 map and 3,000 buildings; 30 FPS on a mid phone on Low.
- Engine tick ≤ 4 ms (128 map) / ≤ 8 ms (384) in the worker; main thread render ≤ 12 ms.
- Techniques: instancing, LOD (3 levels), chunked terrain, frustum culling, worker simulation, pooled vehicles, lazy-loaded styles, compressed assets (Draco/meshopt, KTX2).
- Budgets in `perf-budgets.json` checked by an automated test city.

## 3. Validation
CI fails if the test city exceeds budgets by > 10 %.

## 4. Edge cases
Tab hidden: simulation slows to 1 tick/s, rendering stops. Low-memory phones: unload unused styles.

## 5. Controls & UI
Show FPS option; dev panel with frame timings.

## 6. Feedback
Auto-drop preset toast (see graphics).

## 7. Effects on other systems
Constrains every feature.

## 8. Game balance
Not applicable.

## 9. Game modes
Same.

## 10. Data & saving
Not applicable - no saved data.

## 11. Undo/redo
Not applicable.

## 12. Performance
This feature.

## 13. Platforms & inputs
Reference devices: mid laptop (integrated GPU), mid Android phone, iPhone (2 years old).

## 14. Languages & accessibility
Not applicable.

## 15. Stability & errors
Memory watchdog logs and reduces detail before a crash.

## 16. Art & assets
Asset size budgets per model (LOD0 ≤ 5k tris for houses).

## 17. Testing
- Per device class (variants), Given the test city, Then FPS ≥ target for 2 minutes.
- Given 3,000 buildings, Then tick ≤ budget.

## 18. Documentation & sign-off
Status **approved** by the owner on 2026-11-13. The Phase 0 budget file and automated budget harness are built and tested on 2026-11-14; the full performance pass is Phase 16.

## 19. Variants

| Device class | Preset | Target FPS | Map/buildings |
| --- | --- | --- | --- |
| Mid laptop | High | 60 | 384 / 3,000 |
| Low laptop | Medium | 45 | 256 / 2,000 |
| Mid phone | Low | 30 | 256 / 1,500 |

## 20. Lifecycle
Not applicable.

## 21. Combinations & conversions
Not applicable.

## Out of scope
Multiplayer networking performance.

## Open questions
1. Reference device models?

## REVIEW notes (2026-11-21, Phase 16 spec pass)

Nothing above was deleted. These are gaps found by checking this approved spec against the engine; the owner's
answers are questions 21–25 in `docs/reviews/phase-16-spec-pass.md`.

- **REVIEW: two different targets.** §2 and §19 ask for 60 FPS at 384×384 with 3,000 buildings; `AGENTS.md`'s quality
  bar asks for 60 FPS at 256×256 with 3,000 and 384×384 "smoothly playable". `AGENTS.md` says this spec wins, so the
  conflict is recorded in `DECISIONS.md` (2026-11-21). PROPOSED: build and report against both, per the §19 table.
- **REVIEW: the budget harness measures a placeholder.** `src/perf/budget.ts → simulateTestCityTick` sums arithmetic
  over 128×128 cells; it builds no city and ticks no system, so its CI pass says nothing about the game. PROPOSED: a
  real deterministic 3,000-building city measured against `perf-budgets.json` (question 22).
- **REVIEW: no simulation worker.** §2 lists "worker simulation". The only `Worker` in the project generates maps
  (`src/engine/mapBuilder.ts`); the day tick runs on the main thread. PROPOSED: measure first, move it only if the
  measurement demands it (question 24).
- **REVIEW: no 3 LOD levels.** §2 and the feature standard's aspect 16 ask for three; the renderer merges buildings
  per chunk and has one `detail` flag that trims road decoration only. PROPOSED: no LODs in the MVP, recorded as a
  gap (question 23).
- **REVIEW: no memory watchdog.** §15 promises one; nothing reads memory today. PROPOSED: a small check that drops
  one preset past a data-file threshold and logs once (question 25).
- **REVIEW: the test city is 128×128.** `perf-budgets.json → testCity.currentMapSize` is 128 while the approved
  `engineTickMs` table is 128/256/384. It moves to 384 (or the chosen target size) when the real harness lands.
