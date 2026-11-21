# Phase 7 — People and demand

Status: **PHASE APPROVED BY THE OWNER 2026-11-18** ("Approve Phase 7"; all six pieces accepted as built, nothing
committed yet, P-7.1 … P-7.6 still unreviewed by Claude) · **SPECS APPROVED — the owner approved all three Phase 7 specs as written on 2026-11-18** ("treat the specs as
approved") · every spec-vs-code reference checked and corrected the same day (DECISIONS 2026-11-18 — Phase 7
approved) · **the plan below is NOT agreed yet** — it is the agent's proposal and the owner has not signed it off;
what the owner approved is the three *specs*, and so far the owner's "go" covered **P-7.1 only** · **P-7.1 is built
(2026-11-18), P-7.2 is next** · Plan source: *Agent Build Spec — Original City Builder.md* section 11, Phase 7 row · Previous phase:
Phase 6 (Services), built 2026-11-18, waiting for the owner's play and approval.

**Goal:** households, jobs, the education effect, the four demand bars, a real land-value grid, building levels and
decline, the stage/unlock ladder and the chronicle — so the city has people who work, streets that are worth more
than others, and goals that keep arriving.

## Specs used in this phase

AGENTS.md: a feature's spec must be **approved** before it is built and **tested** before the phase is done.
Every spec this phase builds from is approved.

| Spec | Status | What Phase 7 takes from it |
| --- | --- | --- |
| [population-demand](../specs/population-demand.md) | **approved 2026-11-18** | residents, jobs, wealth and education groups, the four bars, the 60-minute commute, the Townsfolk panel |
| [land-value](../specs/land-value.md) | **approved 2026-11-18** | the per-cell 0–100 grid, its pluses and minuses, bands, caps, the Land Value layer |
| [progression](../specs/progression.md) | **approved 2026-11-18** | seven stages, `unlocked[]` that never re-locks, the city card, the celebration, save version 15 |
| [buildings](../specs/buildings.md) | tested (Phase 3 slice; Phase 7 adds levels and decline) | levels 1–5 by land-value band, wealth band per building, decline and the abandoned state |
| [map-layers](../specs/map-layers.md) | built & tested (Phase 4 utilities, Phase 6 services; Phase 7 adds Land value) | the Land Value layer joins the existing 19-layer list |
| [zoning](../specs/zoning.md) | tested (Phase 3 slice; wrong-zone abandonment is Phase 7) | the mark a wrongly zoned lot carries into the abandoned state |

## The approved numbers (no piece re-opens these)

- Commute limit **60 minutes** of road travel, measured with `src/engine/services.ts → roadDistances`; walking and
  transit legs do not count. Unreachable means unemployed.
- Homes demand floor **10 %**, kept for the life of the city (`balance.json → demand.homes.min`).
- Unemployment: approval **−10**, **0.25 %** of people leave a day, and the city never loses more than **1 %** of
  its homes a day.
- Land-value bands **0–39 modest · 40–69 middle · 70–85 upscale · 86–100 elite**, max home level **2 / 3 / 4 / 5**.
  Stack cap **+40**; park sources never add more than **+12** to one cell; decorations **+5**; trees and fields
  **32 m**.
- A memorial park is worth **2.5 once** — never the cemetery's −5, never parks' 2.5 plus deathcare's +5.
- Stages **0 / 100 / 1,000 / 4,000 / 10,000 / 25,000 / 60,000**. Stages are labels and celebrations; the gate on
  every card stays its own `unlockResidents`. **Tough thresholds × 1.25.**
- **No land-buying in v1** (map expansion is out).

## What already exists and must not be rebuilt

- **`demandFor`** (`src/engine/buildings.ts`) is the single seam Phase 3 left for this phase; its numbers are
  `buildings.json → demand`. Phase 7 replaces the formula in place and moves the numbers to `balance.json → demand`;
  no second formula anywhere.
- **Approval stays derived** (P-5.4): land value and commute become components, never stored numbers.
- **The shared coverage solve** (`src/engine/services.ts`): parks, crime, health, education, fire, deathcare and
  the 50-year test keep their rules and layers.
- **The daily record** (`budget.economy.history`, P-5.7) is where population and demand graphs go; there is no
  separate `stats` block.
- **Save version 14** is current; version 15 arrives with the first piece that genuinely stores new state, and later
  pieces add fields inside it (the Phase 6 pattern).

## Pieces

**Plan status (2026-11-18):** this split is the agent's proposal, **not agreed by the owner**. The owner approved the
three specs and said "go" on P-7.1; the shape of the remaining pieces is still open to change, and a different split
takes effect from P-7.2 at the earliest. Nothing in this table is an owner-approved commitment.

One piece per session, in order. The next piece is marked **NEXT**. Every piece is built by Freebuff and marked
"unreviewed by Claude" in `docs/PROGRESS.md` until the week's review.

| Piece | Scope | Where |
| --- | --- | --- |
| P-7.1 **done 2026-11-18, unreviewed by Claude** | **People, jobs and the four bars.** Per-building residents, workers, age group, wealth band and education level; jobs by type and level; workers matched to jobs by education within the 60-minute road commute; the four demand bars (homes, shops, industry, offices) from the §2 formula, replacing `demandFor` in place and reading a new `balance.json → demand` block; offices 0 % without high-school coverage; the HUD bars with tooltips and arrows, and the Townsfolk panel. **No save change** — every counter is derived, so v15 moves to P-7.3 or P-7.4 (decided while building: DECISIONS 2026-11-18 — P-7.1 #1). | `src/engine/population.ts` (new), `src/engine/buildings.ts`, `src/engine/approval.ts`, `src/engine/utilities.ts`, `src/data/balance.json`, `src/ui/DemandBars.tsx` (new), `src/ui/TownsfolkPanel.tsx` (new), `en.json`, `styles.css` |
| P-7.2 **done 2026-11-18, unreviewed by Claude** | **The land-value grid.** `src/engine/landValue.ts` with a new `balance.json → landValue` block: parks through their existing coverage (card value, capped +12 per cell), a memorial park 2.5 once, trees and fields 32 m, water views, service coverage, transit, heritage, decorations +5; minus pollution, garbage, crime, highways within 32 m, abandoned buildings; stack cap +40; daily recompute, previous grid kept on failure. The **Land Value layer** and the band on the inspector. Nothing saved. | `src/engine/landValue.ts`, `src/data/balance.json`, `src/data/layers.json`, `src/engine/layers.ts`, `src/ui/LayersPanel.tsx`, `src/ui/InspectorPanel.tsx` |
| P-7.3 **done 2026-11-18, unreviewed by Claude** | **Levels and decline.** A building's level 1–5 from its cell's band (2 / 3 / 4 / 5 by band), its wealth band from §19, growth up a level and decline down after bad days, the **abandoned** state — which finally switches on `crime.json`'s abandoned weight, `balance.json → fire.abandonedRisk` and the zoning spec's wrong-zone abandonment — plus the look of a taller or a boarded-up building. | `src/engine/buildings.ts`, `src/engine/zones.ts`, `src/engine/crime.ts`, `src/engine/fire.ts`, `src/render/CityScene.tsx`, `src/data/*.json` |
| P-7.4 **done 2026-11-18, unreviewed by Claude** | **Stages, unlocks and the celebration.** New `src/data/progression.json` (seven stages, labels, unlocks), `src/engine/progression.ts`, `progression{stage, unlocked[], rewards[]}` in the save, every panel asking "is it in `unlocked[]`?" instead of comparing `residents < unlockResidents`, the city card with the next threshold and a progress bar, the celebration card and feed post, `msg.lock.reward`, Tough × 1.25. | `src/data/progression.json`, `src/engine/progression.ts`, `src/ui/{GameScreen,ServicesPanel,PlacePanel,BudgetPanel,UtilityPanel,RoadPanel,TerrainPanel}.tsx`, `src/save/**`, `en.json` |
| P-7.5 **done 2026-11-18, unreviewed by Claude** | **Chronicle, approval and the 50-year test.** Chronicle entries for stage changes, big arrivals and big demand swings; land value and commute as approval components (closing the `parks.md` §7 gap and P-5.4's two placeholders, each read once from the one number); population and the four bars added to the daily `budget.economy.history` record; the 50-year sample extended with levels, land value and unlocks. | `src/engine/approval.ts`, `src/engine/budget.ts`, `src/engine/balance.test.ts`, `src/ui/**`, `en.json` |
| P-7.6 **done 2026-11-18, unreviewed by Claude** | **Phase finish.** Every rule, variant row and lifecycle transition matched to a named test; `docs/reviews/phase-7-vs-reference.md` written and every "below" row fixed inside the approved specs; the three specs (plus the `buildings` and `map-layers` slices) marked **tested** in `docs/specs/README.md`; the "Phase 7 done" report in `docs/PROGRESS.md`; the Claude test-queue rows; this file's rows updated; `docs/prompts/NEXT_SESSION_PROMPT.md` rewritten for Phase 8. | docs |

## Save

Version **15** with one migration from 14, whenever the first piece that really stores state needs it. **P-7.1
needed no bump** (every counter is derived), so if P-7.2 also stores nothing the version arrives with levels (P-7.3)
or `progression{}` (P-7.4). The migration seeds `progression.unlocked[]` and `stage` from the loading
city's population, so an existing city keeps everything it can already build, and the per-building counters load as
derived values rather than as junk. A test loads a version 13 and a version 14 city.

## Done when

- Every spec above is marked **tested** in [`/docs/specs/README.md`](../specs/README.md).
- Every validation rule, variant row and lifecycle transition in those specs has a passing test.
- The reference comparison (`docs/reviews/phase-7-vs-reference.md`) has no open "below" row inside the approved specs.
- [x] Owner has played the build and approved the phase (2026-11-18).
