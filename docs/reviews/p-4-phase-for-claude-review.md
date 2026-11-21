# Phase 4 (P-4.1 … P-4.6) — for Claude review

Builder: Freebuff · Date: 2026-11-17 · Status: **built, unreviewed by Claude, not committed**

Phase 4 adds power, water, sewage, garbage, air / dirty-water pollution and the first six map layers, under the
six specs the owner approved on 2026-11-17 and the owner's three rules (utilities block **use**, not building;
garbage and noise are coverage only; one HUD counter for all three utilities).

## What to read first

1. `docs/specs/power.md`, `water.md`, `sewage.md`, `garbage.md`, `pollution.md`, `map-layers.md` (approved).
2. `docs/DECISIONS.md` — the 2026-11-17 "Phase 4 build choices" table (9 rows).
3. `src/engine/utilities.ts` (about 1,340 lines) — the whole solver, placement, lines, sewage clock, pollution.
4. `src/engine/buildings.ts` — `isActive` in `GrowthOptions`, `noSewageDays` on `BuildingRecord`.
5. `src/engine/layers.ts`, `src/render/utilityMesh.ts`, `src/render/layerMesh.ts`, `src/ui/UtilityPanel.tsx`,
   `src/ui/LayersPanel.tsx` and the Phase 4 parts of `src/ui/GameScreen.tsx` / `src/render/CityScene.tsx`.
6. `src/engine/utilities.test.ts` (30 tests) and `tests/e2e/phase4.spec.ts` (5 cases).

## Files touched

- Data: `src/data/power.json`, `water.json`, `sewage.json`, `garbage.json`, `pollution.json`, `layers.json` (new);
  `src/data/buildings.json` (`requiresUtilities: true`, `utilityUse`); `src/data/saves.json` (7).
- Engine: `src/engine/utilities.ts` (new), `src/engine/layers.ts` (new), `src/engine/world.ts` (utility arrays,
  `nextUtilityId`, `nextLineId`, `utilityRevision`, `touchUtilities`), `src/engine/buildings.ts`,
  `src/engine/placed.ts`, `src/engine/preview.ts`.
- Save: `src/save/schema.ts`, `src/save/migrations.ts` (6 → 7).
- Render / UI: `src/render/utilityMesh.ts`, `src/render/layerMesh.ts`, `src/render/CityScene.tsx`,
  `src/ui/UtilityPanel.tsx`, `src/ui/LayersPanel.tsx`, `src/ui/GameScreen.tsx`, `src/styles.css`,
  `src/i18n/locales/en.json`.
- Tests: `src/engine/utilities.test.ts`, `src/engine/buildings.test.ts`, save tests, `tests/e2e/phase4.spec.ts`,
  `tests/e2e/review-shots.spec.ts` (P-4 picture case).

## Checks run in this session

| Check | Result |
| --- | --- |
| `npx tsc -b` | clean |
| `npm run lint` | 0 errors, 0 warnings |
| `npx vitest run` | 964 passed / 52 files (30 new in `utilities.test.ts`) |
| `npm run build` | built (same chunk-size warning as before) |
| `E2E_PORT=4391 npx playwright test tests/e2e/phase4.spec.ts` | 5 passed |
| `REVIEW_SHOTS=1 … review-shots "utilities panel and the power layer"` | passed, 5 pictures |

## Bugs found and fixed while building

1. **The solver read no supply at all.** The disjoint-set was sized `n` while source nodes live at `n + index`,
   so every network came back with zero capacity. Found by the first solver test.
2. **Every pollution reading was 0.** The wind drift was given in metres but used as grid cells, so plumes were
   pushed thousands of cells off the map.
3. **Sewage never emptied a home.** The clock test used `supply.sewage` as if it were "sewage missing"; it is the
   "has sewage" flag, so the condition was inverted.
4. **A placed building had no `noSewageDays`.** `placed.ts` builds its own record, so the field was missing and
   `tsc` caught it.
5. **The road loop in the coverage pass walked `[key, edge]` pairs** instead of the edges themselves.

## Doubts for Claude (decide or pass to the owner)

1. **A water tower / waterworks / treatment plant must have a road within one tile to run** (`waitingRoad`).
   Nothing in `water.md` or `sewage.md` says this. It is in DECISIONS row 5. If you think the spec means "no road
   rule", it is a small change in `advanceUtilityDays` and `solveUtilities`.
2. **No eviction.** A district that loses power keeps its residents forever (only move-in is blocked). Phase 7
   owns decline, but a city can now sit permanently at zero power with a full population. Worth a Phase 7 note.
3. **The browser test proves the "stands empty" half only.** "Fills once supply arrives" is covered by engine
   tests (`growCity` with `isActive`); the map path in Playwright kept failing on the plant's own road rule, so it
   was left out rather than faked.
4. **The utility panel is a centred card.** On the map it covers the middle of the screen, so a click under it is
   a UI click (right, but it means a player must pan to build behind it). Same as the other centred panels.
5. **`utilityUse` numbers** (0.06 MW and 0.02 m³ per resident, 0.05 and 0.015 per job) come from the spec and are
   untuned.

## Not built on purpose

Trucks, pooling and routing (Phase 11); traffic-derived noise and exhaust (Phase 11); airport and rail noise
(Phase 11); weather-driven wind (Phase 15); outfall deal penalty (Phase 9); landfill → park tool (Phase 13);
dirty-water sickness (Phase 6); pollution damage to health and land value (Phases 6 and 7). Every row is in
`docs/phases/phase-4.md`.
