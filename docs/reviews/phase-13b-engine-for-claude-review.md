# Phase 13B — the engine half, for Claude's review

Owner answers: every question 1a–19a (DECISIONS 2026-11-19 — Phase 13B). Nothing is committed.

## What is built

| Piece | File | What it does |
| --- | --- | --- |
| Decor data | `src/data/decor.json` | 7 tabs, 32 items, +0.5 / 32 m / +5 rules, 25 % slope limit. |
| Decor engine | `src/engine/decor.ts` | One prop per tile, snapping, refusals (water, road, occupant, second prop), price, one undo step, the derived land-value field, save block. |
| Surface data | `src/data/surfaces.json` | 8 materials, 3 colours each, price per tile. |
| Surface engine | `src/engine/surfaces.ts` | One saved material per cell, rectangle, flood fill (stops at roads, water and buildings, 4,096-cell cap), one charge and undo, save block as `index, material` pairs. |
| Landmark data | `src/data/landmarks.json` | Five cards: monument 3,000 / courthouse 10,000 / depot 12,000 / theatre 9,000 / stadium 20,000, with their approval, land-value and shop-income bonuses. |
| Landmark engine | `src/engine/landmarks.ts` | One of each per city, footprint checks, price, one undo step, `landmarkApproval`, `landmarkShopFactor`, `landmarkLandValueField`, save block. |
| Manager | `src/engine/manager.ts` | 6,000-resident gate, one district, 2 % fee every 30 days with a 200 ◉ minimum, power/water shortfall bought per unserved building at the trade base prices, take-back, save block, report. |
| Catalogue | `src/engine/catalogue.ts` | One index over placed, service, landmark, decor and surface cards; language-aware search through a `nameOf` function; saved seen list and the New badge. |
| Policy hooks | `policies.json`, `landValue.ts`, `crime.ts`, `budget.ts` | `highRiseBan` +5 land value in its district; `neighbourhoodWatch` −15 % crime target in its district; `nightShopHours` +10 % shop tax and +10 noise cost in its district. All three rows are `built: true`. |
| Save | `schema.ts`, `migrations.ts`, `saves.json` | Version 23 with `decor`, `surfaces`, `landmarks`, `manager`, `catalogueSeen`; 22 → 23 migration. |

## Verified

`npx tsc -b --force` clean; `npm run lint` clean; `npx vitest run` **1,764 passed in 103 files**;
`npm run build` clean; `npx playwright test tests/e2e/phase13.spec.ts tests/e2e/phase13b.spec.ts` **4 passed**
at 1440 x 900 and 375 x 740 with an empty console.

## Player-facing half (built after this note, then played at 1440 and 375)

The `/` catalogue overlay (search, the New badge, the count on the left rail), the Landmarks (N), Yard (V) and
Surfaces panels with their previews, the landmark / decor / surface meshes, the manager section of Region, the
district name sprites and the Layers switch now exist and were played. `docs/reviews/phase-13b-playtest.md` has
the frames and the findings; this note keeps the engine review.

## Fresh-eyes pass over this code (2026-11-19)

| File | Found | Done |
| --- | --- | --- |
| `landmarks.ts` | `moneyDelta` said `-plan.price` while the step charges `price − refund` when a prop is displaced | `-charge`, with a test on the undo record |
| `surfaces.ts` | A fill starting on a road returned `[]`, losing the named reason | Returns the pressed cell alone; the plan reports `msg.surface.onRoad` |
| `decor.ts` | A hand-edited save could stack two props on one tile | The loader skips an occupied tile |
| `manager.ts` | Sandbox hire answered with `msg.policies.sandbox` ("No policies in Sandbox") | `msg.manager.sandbox` |
| `decor.ts` / `landmarks.ts` fields | One `Float32Array(size²)` allocation per call | Left as is: both are read only by `computeLandValue`, itself a full-grid pass |
| `surfaces.ts` fill cap | A fill stops at 4,096 cells (`surfaces.json`) and said nothing about it | The Fill hint names the cap, read from the data file |

## Judgement calls worth a second look

1. **Landmarks are not zoned buildings.** They have their own records and occupy cells, so they pay no tax
   and cannot be stretched or moved. The alternative — reusing `BuildingRecord` — would have taxed a
   monument as a shop.
2. **The manager buys one market lot per unserved building**, because `UtilityReport.byBuilding` reports
   booleans, not units. A per-unit purchase needs the utility report to expose units first.
3. **`nightShopHours`' noise is a land-value cost** (`+10 × noiseWeight` per cell in the district), not a
   second pollution grid. It is the visible, testable reading of the approved noise.
4. **The high-rise ban's growth refusal is not wired into lot growth yet** — the land-value bonus and the
   `built` flag are; the refusal belongs with the growth pass and the panel wiring.
