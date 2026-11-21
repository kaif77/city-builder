# Phase 6 — Services

Status: **built 2026-11-18 · all eight specs approved by the owner 2026-11-17 ("approve phase 6") · P-6.1 to
P-6.10 built, UNREVIEWED by Claude · waiting for the owner's play and approval** · Plan source: *Agent Build Spec — Original City Builder.md* section 11, Phase 6 row · Previous phase: Phase 5
(Economy), approved by the owner 2026-11-17, committed `bd118e9`.

**Goal:** public services with shared rules — education, health, police, fire, deathcare, parks — their coverage
layers, the inspector that explains a building's numbers, and the crime, sickness and fire consequences that give
them teeth. Approval stops being a placeholder: crime, health and land value become real components.

## Specs used in this phase

AGENTS.md: a feature's spec must be **approved** before it is built, and **tested** before the phase is done.
**The owner approved all eight as written on 2026-11-17**, so building may continue.

| Spec | Status | What it covers |
| --- | --- | --- |
| [services](../specs/services.md) | approved | the shared rules: capacity, reach modes (road / foot / radius), farthest-first, load %, funding, equip, switch off, road/power/water to operate |
| [education](../specs/education.md) | approved | kindergarten → university, pupils, terms, library speed, office demand |
| [health](../specs/health.md) | approved | sickness, clinics → hospital, epidemics from dirty water, 10 % leave after 7 uncovered days |
| [police](../specs/police.md) | approved | a crime grid 0–100, coverage, 7-day rise when switched off |
| [fire](../specs/fire.md) | approved | risk rolls, burning, spread, engines by road, 3-hour ruin, hydrants need water (spread proper is Phase 10) |
| [deathcare](../specs/deathcare.md) | approved | plots, hearse collection, −15 happiness after 3 days, closed cemetery → park |
| [parks](../specs/parks.md) | approved | park items, walking reach, land value, crowding, trees and fields |
| [map-layers](../specs/map-layers.md) | approved (2026-11-17) | Phase 6 adds the service layers to the six utility layers Phase 4 built |

## What already exists and must not be rebuilt

- **The utility solver** (`src/engine/utilities.ts`): circles, capacity, farthest-first shortage, road routes,
  funding scaling, the pollution grids and their layers. Phase 6 generalises its coverage idea; it does not copy
  the file.
- **Funding** (P-5.3): seven service rows exist, five of them greyed "Not built yet" with their 0 % penalties
  already in the data. Each piece below switches its row on.
- **Approval** (P-5.4): the tax curve, funding cuts, pollution and sewage are live; **crime, health and land value
  are placeholders that add 0** — Phase 6 gives them numbers from the new services.
- **Placement** (`src/engine/placed.ts`, `src/ui/PlacePanel.tsx`): cards, drag outlines, refusals, undo. Service
  buildings go through the same path with their own data and panel.
- **Map layers** (P-4.5, `src/engine/layers.ts`, `LayersPanel`): six layers today; Phase 6 adds more.
- **The 50-year test** (`src/engine/balance.test.ts`) must stay green through every piece.

## Pieces

Each piece is a session-sized step: data and rules first, panel second, tests alongside. One piece per session, in
order. The piece that is next is marked **NEXT**.

| Piece | Scope | Where |
| --- | --- | --- |
| P-6.1 **built 2026-11-17 (unreviewed by Claude)** | **Service data and the shared coverage engine.** `src/data/services.json`: every service building in the eight specs' §19 tables (id, service, cost, upkeep, capacity, reach metres, reach mode, unlock, size, needs) plus the shared rules (staff, load, equip steps, switch-off, funding scaling, parking). `src/engine/services.ts`: the coverage solve (farthest-first, reach by road route / foot / straight line), load %, funding and staff scaling, `serviceEffects()` for approval and land value, `servicesReport()`. Engine tests only; no UI. | `src/data/services.json`, `src/engine/services.ts`, `src/engine/services.test.ts` |
| P-6.2 **built 2026-11-17 (unreviewed by Claude)** | **Service buildings you can place, and the Services (C) panel.** Cards from the data through the existing placement path, a panel with a tab per service (counts, coverage, cost, upkeep), switch off / switch on, and the five "Not built yet" funding rows lighting up one by one as their service exists. | `src/engine/placed.ts` or a service-specific placement, `src/ui/ServicesPanel.tsx`, `src/ui/GameScreen.tsx`, `en.json`, `styles.css` |
| P-6.3 **built 2026-11-17 (unreviewed by Claude)** | **Equip extensions and the building inspector.** Equip 1–2 per building (reach + capacity, per the data), the third refused with `msg.services.maxEquip`, and an inspector panel that explains one building's numbers: jobs, people served, reach, load, parking, cost, upkeep and its badges. (Phase 3 postponed the inspector to Phase 8; the Phase 6 slice is service numbers only.) Also: the extension price and upkeep live in the data file, parking is applied to reach for the first time, and the panel opens from a building's row or from the inspect tool on the map. | `src/engine/services.ts`, `src/ui/InspectorPanel.tsx`, `src/ui/ServicesPanel.tsx`, `src/ui/GameScreen.tsx`, `src/engine/preview.ts`, `src/data/services.json`, `en.json`, `styles.css` |
| P-6.4 **built 2026-11-17 (unreviewed by Claude)** | **Police and crime.** The coarse crime grid, growth from unemployment / abandoned buildings / low land value, coverage from police buildings, the 7-day rise after a switch-off, crime as an approval component (max −10), its layer. Built in its own `src/engine/crime.ts` and `src/data/crime.json` (the plan guessed `services.ts`); abandoned buildings wait for Phase 7 (the weight is in the data, unbuilt); the layer's **Build police…** opens Services on its police tab; save version **10**. | `src/engine/crime.ts`, `src/data/crime.json`, `src/engine/world.ts`, `src/engine/approval.ts`, `src/engine/layers.ts`, `src/data/layers.json`, `src/ui/LayersPanel.tsx`, `src/save/**` |
| P-6.5 **built 2026-11-18 (unreviewed by Claude)** | **Fire.** Risk rolls per building per day, burning state, neighbour spread per hour, engines by road time, extinguish time and the ruin after 3 hours, hydrants need water, no random fires in Sandbox, Tough × 1.5. Built in its own `src/engine/fire.ts` with the numbers in `balance.json → fire` (where fire.md names them); a ruin clears the plot and leaves a scorched record; the alert is a toast with a **Show** button; flames and smoke are one pooled mesh; save version **11**. | `src/engine/fire.ts`, `src/data/balance.json`, `src/render/fireMesh.ts`, `src/render/CityScene.tsx`, `src/ui/GameScreen.tsx`, `src/ui/LayersPanel.tsx`, `src/save/**` |
| P-6.6 **built 2026-11-18 (unreviewed by Claude)** | **Health.** Sickness per building from pollution, dirty water, age and garbage; clinic → hospital coverage by road; the 10 % leave after 7 uncovered days; epidemics × 3 from dirty water; health as an approval component. Built in its own `src/engine/health.ts` with the numbers in `balance.json → health`; the sick are a per-building list with their uncovered days; the queue line is one alert at 95 % load; save version **12**. | `src/engine/health.ts`, `src/data/balance.json`, `src/engine/approval.ts`, `src/engine/layers.ts`, `src/data/layers.json`, `src/ui/GameScreen.tsx`, `src/save/**` |
| P-6.7 **built 2026-11-18 (unreviewed by Claude)** | **Education.** Kindergarten, primary, high school, library and university; pupils per building, terms, graduation up one level, office demand, library +10 %, university locked below 6,000. Built in its own `src/engine/education.ts` with the numbers in `balance.json → education`; each level runs the shared solve with its pupils as the "people" (a new optional `places` input), so foot/road reach, capacity, funding and farthest-first are untouched; graduates feed office demand and a derived approval lift; terms are **30 game days** (60 for university, owner-approved 2026-11-18, Tough ×1.5); the Education layer's **Build education…** opens its tab; save version **13**. | `src/engine/education.ts`, `src/engine/services.ts`, `src/engine/buildings.ts`, `src/engine/layers.ts`, `src/data/balance.json`, `src/save/**` |
| P-6.8 **built 2026-11-18 (unreviewed by Claude)** | **Deathcare.** Deaths from a yearly share of residents with a fractional carry, cemetery plots (3,000) and crematorium 40 a day, collection by road, −15 happiness after 3 uncollected days, the flat-ground rule (8 %, `msg.deathcare.flat`), a full cemetery stopping, and a closed one becoming a memorial park. Built in its own `src/engine/deathcare.ts` with the numbers in `balance.json → deathcare`; the complaint is a derived approval reason and the land value is a derived sum for Phase 7; save version **14**. | `src/engine/deathcare.ts`, `src/engine/approval.ts`, `src/engine/services.ts`, `src/data/balance.json`, `src/save/**` |
| P-6.9 **built 2026-11-18 (unreviewed by Claude)** | **Parks.** The eleven §19 items behave through the shared solve (walking reach, capacity, farthest-first crowding); the land-value bonus is a derived per-building number capped at 12 until Phase 7's grid; trees and fields add their own small value within 32 m; a drawn area fills with parks (2×2 minimum, `msg.parks.tooSmall`) as one charge and one undo step; a closed cemetery counts as a park with a smaller bonus and keeps its +5; and the **Parks layer** says which homes have no park. Built in `src/engine/parks.ts` with `balance.json → parks`; save stays at version **14**. | `src/engine/parks.ts`, `src/engine/layers.ts`, `src/engine/preview.ts`, `src/render/CityScene.tsx`, `src/ui/ServicesPanel.tsx`, `src/data/{balance,layers}.json` |
| P-6.10 **built 2026-11-18 (unreviewed by Claude)** | **Phase finish.** Every rule row matched to a named test; three gaps closed (foot reach mode, one test for every layer's shape, services in the 50-year sample); `docs/reviews/phase-6-vs-reference.md` written (11 equal, 4 above, 1 below — advisors, Phase 8); every Phase 6 spec marked tested in `docs/specs/README.md`; the “Phase 6 done” report in PROGRESS; prompt rewritten for Phase 7. | docs |

## Save

Save version **14** arrived with P-6.8: the bodies waiting at each home and the fractional deaths
carried between days, with a 13 → 14 migration seeding `null` — a version 13 city has nobody waiting.
The plots and the memorial-park flag ride inside the existing service records. The older 12 → 13
migration seeded `null` too (a version 12 city has nobody enrolled).

Save version **13** arrived with P-6.7: every home's pupils per level, their term progress and their
graduates, with a 12 → 13 migration seeding `null` — a version 12 city has nobody enrolled.

Save version **12** arrived with P-6.6: who is ill in each building and for how many days nobody has treated them,
with an 11 → 12 migration seeding `null` — a version 11 city has nobody ill.

Save version **11** arrived with P-6.5: the fires burning and the ruins, in one block (`fires`, `ruins`), with a
10 → 11 migration that seeds `null` — a version 10 city has nothing burning.

Save version **10** arrived with P-6.4: the crime grid as `{res, cells[]}` of whole numbers, with a 9 → 10
migration that seeds `null` so a version 9 save loads at zero crime and the grid is built on the first day that runs.

Save version **9** arrived with P-6.2 (the first piece that put something new in the file): a `services` block
holding each service building's `equipLevel`, `switchedOff` and its own counters, plus the crime and education
grids when their pieces land. The 8 → 9 migration seeds an empty block, so a Phase 5 save loads with no service
buildings and the funding rows it already knew. Every piece that adds a field gets a load default and a test.

## Rules to test (one test per row, engine level unless noted)

- Services: capacity 1,000 with 1,500 homes in reach leaves the farthest 500 uncovered; funding 50 % halves
  capacity; each reach mode measures the right distance; a building with no road / power / water is closed and
  covers nobody; switch off gives 0 coverage and 0 upkeep, and the last one warns; the third equip refuses.
- Education: pupils served up to capacity per variant; no primary school means high school pupils stay 0; a term
  graduates a pupil up one level; the university is locked below 6,000 residents; the library speeds terms by 10 %.
- Health: capacity and reach per variant; dirty water triples sickness; 7 uncovered sick days send 10 % away.
- Police: capacity and reach per variant; no police for 7 days raises crime and lowers approval; coverage lowers it.
- Fire: full coverage ends a fire 15 minutes after arrival with no spread; no coverage ignites neighbours at the
  spec's rate; 3 hours burning makes a ruin; no water doubles the extinguish time; a burning building is refused
  as a fire target; Sandbox rolls no random fires; Tough raises the risk.
- Deathcare: 3 days uncollected costs 15 happiness; a full cemetery stops accepting; a closed one gives the park
  bonus; a cemetery on a slope over 8 % is refused.
- Parks: capacity, reach and bonus per variant; a 1×1 generator area is refused; crowding uncovers the farthest.
- Layers: every service layer has a headline, a legend and one plain sentence, and colours plus hatching.
- Nothing breaks: Sandbox free and unpoliced, every charge and refund through `world.treasury`, services never
  block building, approval stays derived, Phase 5's panel, charts, loans, policies and ladder keep their rules,
  every number in `src/data/*.json`, the 50-year test stays inside its ranges.

## Done when

- Every spec above is marked **tested** in [`/docs/specs/README.md`](../specs/README.md).
- Every validation rule, variant row and lifecycle transition in those specs has a passing test.
- lint, `tsc -b`, the full unit suite, the Phase 6 browser tests and the build are all green, the console is empty,
  and the game has been played at 1440 px and 375 px.
- `docs/reviews/p-6.N-for-claude-review.md` for every piece, the Claude test-queue rows, the PROGRESS entries
  "unreviewed by Claude" and the reference comparison `docs/reviews/phase-6-vs-reference.md` exist.
- The owner has played the build and approved the phase.
