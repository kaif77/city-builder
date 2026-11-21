# Phase 7 — People and demand: reference comparison and rule coverage

Date: 2026-11-18 · Builder: Freebuff (non-Claude) · Status: **unreviewed by Claude**
Reference: `/screenshots` and *CityRT Analysis and Recreation Guide.md* (F13 feed, F7 services, F12 layers,
the Townsfolk panel description, "City chronicle") · Our checks: the Phase 7 browser cases in
`tests/e2e/phase7.spec.ts` and the engine tests named below.

## 1. Level comparison (quality and completeness)

The reference is read for behaviour and flow only. Every number, name, string and picture below is our own; no
reference art, text or data was copied.

| Feature | Reference does | Ours does | Level | Fix or owner question |
| --- | --- | --- | --- | --- |
| People model | Counts people, employed/unemployed, commute time, work by sector, wealth bands, schooling (F13) | `population.ts` derives residents, workers, ages, schooling, wealth band and the reason for unemployment from the buildings; the Townsfolk panel shows all of it | equal | No individual citizens (the spec keeps counts) |
| Demand | Four bars (Housing, Shops, Industry, Offices) with a "what to build" hint | Four bars with numbers, tooltips and trend arrows, plus the same hint in the Townsfolk panel | equal | — |
| Job matching | People work in the city or commute to neighbours (F13) | Workers are matched to a job of their education tier inside the 60-minute street commute, in passes, with `noJob` / `commute` as the reason | above | Neighbour towns are Phase 9 by spec |
| Land value | A layer and a price per tile (F12) | A 0–100 grid per cell from parks, water, services, trees, pollution, crime, garbage, highways and abandoned buildings; the Land Value layer, the inspector band, the growth level and the wealth band all read it | above | Land buying/selling is not in v1 (approved) |
| Building levels | Taller buildings in better places | Level 1–5 by band, a floor and capacity per level, growth and decline counters, the abandoned state, a boarded-up look | equal | Level-up animation is Phase 13 |
| Decline | Buildings go derelict in bad areas | Seven unmet days → declining, fourteen more → a level lost, 7 + 14 → abandoned with everybody out; wrong zone abandons after seven; abandoned ×3 fire risk and a crime weight | above | No lifetime for an abandoned building (it stands until bulldozed) |
| City stages | Stage names by population | Seven own stages (Hamlet … Megacity), a card with the next threshold and a progress bar, Tough × 1.25 | equal | — |
| Unlocks | Cards unlock by population and never re-lock | `progression.unlocked[]`, written once, read by every panel, seeded from the population on load | equal | — |
| Celebration | A milestone moment | A card with confetti, the stage's examples and up to four newly opened items, plus a feed post and a chronicle line | equal | — |
| Chronicle | A screen: year, era, residents by decade, homes by era, old-timers, history log | The history log as a section of the Townsfolk panel: founding, stages, big arrivals, big demand swings | **below** | The rest of the chronicle (era, decades, eras of homes, old-timers) needs its own piece; recorded as an assumption, not hidden |
| Approval detail | A mood with causes | Weighted building happiness with nine named components, now including land value and commute | above | Coverage bonuses and disasters still add nothing (Phases 6 / 10 by spec) |
| History of the city's numbers | Charts of population, money, approval | Every closed day records income, expenses, net, treasury, **population and the four bars** | equal | The chart drawing for population is not built; the record is |
| Phone layout | A separate mobile build | The same game at 375 px: bars, panel with the chronicle, stage card and celebration all fit (browser cases at both widths) | equal | — |

**Result:** 9 rows equal, 4 above, 1 below (the full chronicle screen, which no approved piece owned). The below
row is recorded for the owner, not fixed here.

## 2. "Rules to test" coverage (phase-7.md)

| Rule row | Test that proves it |
| --- | --- |
| **P-7.1** people, jobs, the four bars, the Townsfolk panel | `population.test.ts` (15 cases), `DemandBars.test.tsx` (2), the two 1440 / 375 browser cases |
| **P-7.2** the land-value grid, its bands, the layer, the inspector row | `landValue.test.ts` (17 cases: base, park, memorial, tree, water, police, decoration, highway, pollution, crime, garbage, clamps, bands, ceilings, +40 cap, per-band counts, refresh keeping the last grid), `layers.test.ts`, `InspectorPanel.test.tsx`, 2 browser cases |
| **P-7.3** levels, decline, abandoned, its look and its hooks | `levels.test.ts` (14 cases), `crime.test.ts` / `fire.test.ts` abandoned hooks, `landValue.test.ts` "costs the ground its value", the 14 → 15 save cases, 1 browser case |
| **P-7.4** stages, the unlock list, no re-lock, celebration, Tough, save | `progression.test.ts` (20 cases), `save.test.ts` (2 cases), `roads` / `terrainTools` / `policies` list cases, 2 browser cases |
| **P-7.5** chronicle, approval's two components, the day record, the 50-year run | `chronicle.test.ts` (8), `approval.test.ts` (+4), `budget.test.ts` (+1 and the junk-record case), `balance.test.ts` (extended), 2 browser cases |
| Nothing breaks | The full suite: **77 files / 1,317 tests**; lint, `tsc -b` and `npm run build` clean; `npx playwright test tests/e2e/phase7.spec.ts --workers=1` **9 passed** |

### The 50-year city with the Phase 7 passes

The sample city now runs the land-value grid, the level and decline pass and the stage / unlock / chronicle pass
every day beside the growth and the books. Fifty game years still end inside every range in
`balance.json → simulation`; the new assertions on top are that land value stays a real number inside 0–100, that at
least one building reached level 2, that the city is past Hamlet, that the chronicle has lines and a snapshot, and
that the last day record carries its people and bars.

## 3. Honest exceptions (recorded, not hidden)

- **The full chronicle screen** — era names, residents by decade, homes by era, old-timers. Not owned by any
  approved piece; the history log is built, the rest is offered to the owner as the next small piece.
- **Travel mode share** (car, lift, walk, transit) and commuters to neighbour towns — Phase 11 and Phase 9 by spec.
- **Signals and hourly traffic** — Phase 11. The commute is measured down the streets in minutes, as the approved
  spec says.
- **Advisors and the news feed** reacting to demand or stages — Phase 8.
- **Land buying and selling** — excluded from v1 by the approved spec.
- **Detailed art** for levels, abandoned buildings and the celebration — Phase 13.
