# Phase 4 — Utilities and pollution

Status: **approved by the owner 2026-11-17**, committed as `1ee456a` · built 2026-11-17 by Freebuff (Claude review still due) · Plan source: *Agent Build Spec — Original City Builder.md* section 11

**Goal:** Power, water, sewage, garbage, pollution, the utility solver, warnings, the first map layers.

## Specs used in this phase

Every spec below must be **approved** before building starts and **tested** before this phase is done.

| Spec | Status |
| --- | --- |
| [power](../specs/power.md) | approved 2026-11-17 |
| [water](../specs/water.md) | approved 2026-11-17 |
| [sewage](../specs/sewage.md) | approved 2026-11-17 |
| [garbage](../specs/garbage.md) | approved 2026-11-17 |
| [pollution](../specs/pollution.md) | approved 2026-11-17 |
| [map-layers](../specs/map-layers.md) | approved 2026-11-17 (Phase 4 owns six layers) |

## Owner rules for this phase (2026-11-17, recorded in DECISIONS)

1. **Power, water and sewage never block building — they block use.** A building is placed, built and paid for
   with or without a utility. A half-built site never pauses. A finished building with no power or water sits
   **inactive**: no residents move in, no jobs, no tax, no production; it activates by itself when supply reaches
   it and is never deleted. Show a red badge on each affected building **and one HUD counter** counting affected
   buildings for all three utilities, refreshed on every network solve, fitting at 375 px. Add a feed note when a
   finished building waits for a utility.
2. **Sewage is the delayed one.** It never blocks; homes move in normally (with power and water), then take
   −10 happiness and empty after 14 days.
3. **Road, power, water and sewage are all warnings now** — Phase 3's "no road is a warning, not a refusal" rule
   now covers all four.
4. **Garbage is coverage only.** Served = inside a facility's circle **and** a road route exists from it. No
   visible trucks, truck routing, animation or pooling (Phase 11).
5. **Noise comes from roads by road type and from industry only.** No traffic counts; airport and rail noise wait
   for Phase 11. Traffic exhaust waits for Phase 11. Wind is fixed east per map; weather wind waits for Phase 15.

## What is built (2026-11-17, Freebuff, unreviewed by Claude)

| Piece | State | Where |
| --- | --- | --- |
| P-4.1 data + solver + tests | built | `src/data/{power,water,sewage,garbage,pollution,layers}.json`, `src/engine/utilities.ts`, `src/engine/utilities.test.ts` (30 tests) |
| P-4.2 power: plants, lines, substation, badge, HUD counter | built | `src/engine/utilities.ts`, `src/render/utilityMesh.ts`, `src/ui/UtilityPanel.tsx`, `src/ui/GameScreen.tsx` |
| P-4.3 water and sewage, inactive rule, delayed emptying, save bump 6 → 7 | built | `src/engine/utilities.ts`, `src/engine/buildings.ts` (`isActive`, `noSewageDays`), `src/save/migrations.ts` |
| P-4.4 garbage coverage, pollution grids (air, ground/water, noise) | built | `src/engine/utilities.ts` (`pollutionGrids`) |
| P-4.5 Utility panel tabs + six layers with legend and sentence + phone width | built | `src/ui/UtilityPanel.tsx`, `src/ui/LayersPanel.tsx`, `src/engine/layers.ts`, `src/render/layerMesh.ts` |
| P-4.6 play-test, browser tests, pictures | built | `tests/e2e/phase4.spec.ts` (5 cases), `tests/e2e/review-shots.spec.ts` (P-4 pictures), `docs/reviews/p-4-phase-for-claude-review.md` |

**Open for the owner / Claude:** water towers need a road within one tile to serve (spec silent — see DECISIONS);
no eviction on losing power (Phase 7 owns decline); trucks, traffic noise and exhaust are Phase 11.

## Rows moved out of Phase 4

| Row | Spec | Now |
| --- | --- | --- |
| Trucks, routing, pooling, animation | garbage | Phase 11 |
| Traffic exhaust (air pollution) | pollution | Phase 11 |
| Noise from airports and rail | pollution | Phase 11 |
| Noise from traffic counts | pollution | Phase 11 |
| Wind turning with the weather | pollution | Phase 15 |
| Outfall at the map edge angers neighbours (deal penalty) | sewage | Phase 9 |
| In-place outfall → treatment upgrade | sewage | Phase 13 |
| Landfill → park conversion tool | garbage | Phase 13 |
| Dirty-water sickness (health effect) | sewage / water | Phase 6 |
| Pollution damage to health and land value | pollution | Phases 6, 7 |

## Pieces

| Piece | Scope |
| --- | --- |
| P-4.1 | Data files, the utility solver (networks, capacity, distances-first shortage) and unit tests |
| P-4.2 | Power: plants, lines, substation, layer, badges, HUD counter |
| P-4.3 | Water and sewage: sources, outfalls/plants, inactive rule, delayed sewage effect, save bump |
| P-4.4 | Garbage coverage and the pollution grids (air, ground/water, noise) |
| P-4.5 | Utility and Services panel tabs, all six layers with legend and sentence, phone width |
| P-4.6 | Phase finish: bug hunt, reference comparison, docs, test queue, report |

## Done when

- Every spec above is marked **tested** in [`/docs/specs/README.md`](../specs/README.md).
- Every validation rule, variant row and lifecycle transition in those specs has a passing test.
- Owner has played the build and approved the phase.
