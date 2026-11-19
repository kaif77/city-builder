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

`npx tsc -b` clean; `npx vitest run src/engine/phase13b.test.ts` 17 passed; the full suite was run and the
three regressions it found (save version, the district-policy refusal, the history round trip) were fixed —
see PROGRESS for the final numbers.

## Not built yet (the player-facing half)

- The `/` catalogue overlay and the swatch strip on the placed cards.
- The Yard panel and its brush, the Surfaces panel and its brush / rectangle / fill tools, and the previews
  for both.
- Landmark cards in a panel and their mesh in the scene.
- The manager section of the Region panel.
- District name sprites and the Layers switch.

The engines are complete and tested; the panels and the input wiring are the next session's work, and until
they exist none of the five pieces is reachable in play.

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
