# Tourism (Phase 15B step 2) — for Claude's review

Built 2026-11-21 by a non-Claude builder (Freebuff hand-off rule). **Unreviewed by Claude.** Walk mode
and drive mode were not touched: they stay Claude-only (owner answer #2, 2026-11-19).

Spec: [`docs/specs/tourism.md`](../specs/tourism.md), approved 2026-11-19; the five numbers the spec
left open were answered "all recommended" on 2026-11-20.

## What is built

- **`src/data/tourism.json`** — the attraction weights, the access formula, the spend (◉12 a visitor),
  the 40 % day-tripper share, the 15 % income cap, the visitor ceiling (400 + 2 % of residents), the
  disaster window (½ for 7 days), the 14-day history, the two hotel rows and the two chronicle
  thresholds.
- **`src/engine/tourism.ts`** — `attractionOf` (rows: landmarks, parks, heritage, beaches, safety,
  cleanliness, then the weather), `accessOf` (road link + highway, capped), `hotelBeds`,
  `visitorsOf`, `tourismIncomeOf`, `advanceTourismDays`, `noteTourismDisaster`, `tourismReport`,
  `tourismToSave` / `applySavedTourism`.
- **Hotels** — the guesthouse and hotel are fixed-size Shops cards in `placedBuildings.json` whose
  capacity is exactly the approved bed count and price; `landmarks.json` gains the spec's `attraction`
  column and the panel prints "Tourism +n".
- **The world** — `world.tourism` (score, visitor days, module switch, disaster window), saved in
  **version 27** (`src/data/saves.json`, `schema.ts`, `worldState.ts`, identity migration in
  `migrations.ts`).
- **The money** — `closeDay` adds the capped tourism income (and records it on the day's chart line);
  the HUD forecast and the budget overview read the last recorded visitor day.
- **UI** — a **Tourism** tab in the Townsfolk panel (`TownsfolkPanel.tsx`), a **Settings → Game**
  section with the module switch (`SettingsModal.tsx`), a tourism row in the budget's money-in list,
  the two chronicle lines (`chronicle.ts`: `recordTourism`, kind `tourism`), and the English keys.

## Decisions worth a second look

1. **Cleanliness is the collected share of the rubbish, and the penalty is capped at 5 of its 10
   points** (owner 2026-11-21, softening the first rule, which took the full 10 and left a young city
   with too few visitors). A city with buildings and no landfill yet loses 5; the panel shows the −5
   and a landfill (unlocked at 0 residents) closes the gap. The rule is pinned by a test: a young
   city with a landmark and a hotel, no landfill, has a penalty of at most
   `cleanlinessPenaltyMax` and still has visitors.
2. **A hotel's capacity is both its beds and its staff.** The people model has one capacity per
   placed building, so a 120-bed hotel also offers 120 shop jobs. Fine for the aggregate model,
   but it is a simplification worth confirming with the owner.
3. **The cap is 15 % of tax income, trade excluded** — otherwise a large contract would silently
   lift the tourism ceiling.
4. **The Tourism tab is inside Townsfolk** (spec §5's own wording) rather than a new panel; no new
   HUD button or hotkey.
5. **The disaster window opens from the alert card**, once per alert, not from the engine's active
   list, because the alert is the one place that already knows a disaster just happened.
6. **`visitorsOf` is computed, not stored** — only the day's line and the last score are saved, so a
   changed city re-scores at once instead of showing a stale number.

## Play-test (2026-11-21)

Two browser cases, `tests/e2e/phase15b-tourism.spec.ts`, both green:

- **1440 px:** sandbox city → two landmarks (monument + theatre) → guesthouse from Shops → six skipped
  days → the Tourism tab shows Landmarks +16, Cleanliness −5, Total 11, Road link ×1, 20 beds, 11
  visitors, all 11 overnight → Settings → Game switch off → the tab says the module is off and 0
  visitors, and the world's own flag is false. (Re-shot 2026-11-21 after the softened penalty; the
  two pictures were regenerated from this run.)
- **375 px:** the tab opens with no sideways scroll in the panel, no console errors.

Pictures: `docs/reviews/img/tourism-1440.png`, `docs/reviews/img/tourism-375.png`.

**Found and fixed in the play-test:** a sandbox city has no treasury, so the cap line read "capped at
15 % of city income: ◉0 a day". The panel now says "Sandbox: visitors come, but the city charges and
earns nothing." (test in `TownsfolkTourism.test.tsx`).

**Also changed by the review pass:** `budgetForecast` runs on every HUD tick, so it reads the last
recorded visitor day instead of calling `attractionOf` (which solves parks, rubbish and crime) each
time; only `closeDay` and the open panel do the full solve.

## Verification

- `npx tsc -b` clean, `npm run lint` clean.
- `npx vitest run`: **2,206 tests in 134 files** passing — 28 new tourism engine cases (every rule,
  both hotel variants, each lifecycle transition, the save round trip, the migration) and 5 new panel
  cases.
- Suites updated for the new cards and the new day field, not weakened:
  `placedBuildings.test.ts` skips the two hotel cards in the "cards mirror a zone's density" and
  "prices fall with density" loops (they come from the tourism table, and `tourism.test.ts` pins
  them); `buildingModels.test.ts` passes because the hotels use two existing approved models
  (`us-ranch-bungalow`, `us-downtown-tower`); `budget.test.ts` now loads a record's `tourism` line
  back; `ladder.test.ts` expects `trade` and `tourism` on the close.
- Browser: the two cases above, no console errors.

## Review pass (2026-11-21, before walk and drive)

Two bugs, both with a test in `tourism.test.ts` (now 30 cases):

- **The off switch left phantom income.** `lastTourismIncome` read the last recorded day whatever
  the switch said, so the Budget tab and the HUD's net kept counting tourism money after Settings →
  Game turned the module off — while `closeDay` correctly earned 0. It now returns 0 while off; the
  saved history stays exactly as it was, and turning the switch back on restores the figure.
- **The day's money was worked out twice.** A day-tick effect (`GameScreen.tsx`) recorded the row
  before growth, and `closeDay` took the money after it, so a growing city's history row, the Tourism
  tab and the books could disagree. `closeDay` is now the one writer: it records the day, then books
  that row's income, so all three carry one number. Sandbox has no close, so its branch records the
  visitors and earns nothing — the tab's income tile now reads ◉0 there, matching its own note.

Cheap cleanups in the same pass: the dead `tourismTotals` export, four unused `en.json` keys
(`tourism.title`, `tourism.subtitle`, `tourism.dayTrippers`, `tourism.incomeValue`), the spend
formula that was written twice (one `rawSpendOf`, one `cappedIncome`), the `days` parameter of
`advanceTourismDays` (it only ever said "> 0"), and `tourismReport`'s four passes over the city.

`tsc -b` and eslint clean; **2,208 unit tests in 134 files**; `tests/e2e/phase15b-tourism.spec.ts` 2
passed again (1440 px and 375 px).

## Open items (not hidden, not built)

1. **Decorative tour buses** (`tourism.md` §6) — not built. They would need extra vehicles in the
   Phase 11 traffic stream, which this piece deliberately leaves alone. To repeat the gap: build a
   hotel and a landmark, look at the streets; no bus ever visits.
2. **Rail, harbour and airport access** — approved to wait for Phase 11B; today only the road link
   and a highway count.
3. **`tourism.income` is not shown in the Budget's day chart tooltip** (the day record carries it, the
   chart does not print it yet).
4. **Not measured:** frame cost of `tourismReport` with the panel open in a 3,000-building city. The
   review pass cut it from four solves of the city's parks, rubbish and crime per render to one
   (the score, the access and the beds are worked out once and handed to the visitor numbers), but
   nobody still timed it. It is opened by hand, so it is likely fine.
5. **Weather leftovers still open** and unchanged by this piece: Tough × 1.25 effect strength, forced
   scenario weather, the season sun-height factor and ploughed roads (`seasons-weather.md` §18).
