# Population, Jobs & Demand

Status: approved (owner, 2026-11-18, as written) · Phase: 7 · Owner sign-off: ☑ 2026-11-18 · Related: [buildings](buildings.md), [zoning](zoning.md), [education](education.md), [land-value](land-value.md), [industry-trade](industry-trade.md)

**Approved 2026-11-18:** the owner approved this spec as written, which also approves every answer below marked PROPOSED. Every cross-reference was checked against the code and docs on 2026-11-18 and the wrong ones were corrected (DECISIONS 2026-11-18 — Phase 7 approved).

## 1. Purpose
The living part of the simulation: how many people live and work in the city, whether they have jobs, and what the city needs next. Demand bars tell the player what to zone.

## 2. Core functionality

**Changed 2026-12-29 (unreviewed):** from 2,000 residents a 3-day average of approval sets how fast people move in; the demand formula did not change. Rules: [city-needs.md](city-needs.md).

**Changed 2026-12-28 (play-test 20k, owner's answers):** 8 % of new adults arrive with schooling, so offices have a small demand (at most 25 %) before a high school works. The big demand still needs pupils in a high school. The zone button and an empty plot say what is missing or how many days are left. The bars walk towards the formula at 3 points a game hour, never while paused, and a click on a bar lists its reasons.
- **Approved 2026-12-28, not built yet:** approval changes how fast people move in. Rules: `docs/DECISIONS.md`, "Low approval slows growth".
- Aggregate model (no individual citizens in v1): per building residents, workers, age groups (child, adult, senior), wealth band (modest, middle, well-off), education level (none, primary, high school, university).
- Jobs per building by type/level; workers matched by education to job tiers; commuters to/from neighbour towns.
- Four demand bars, 0–100 %. The numbers live in `balance.json → demand`, added by P-7.1 on 2026-11-18; the Phase 3 stand-in that used to sit in `buildings.json → demand` has been removed, not copied:
  - Shops, offices, industry (2026-12-28): tax above the default takes 3 points a percent.
  - Homes: rises with open jobs and land value; falls with unemployment, high tax, pollution.
    **Changed 2026-12-27 (play-test, `DECISIONS.md`):** only open jobs beyond the number of people out of work count, and unemployment weighs 40.
  - Shops: rises with residents per shop job; falls with oversupply.
  - Industry: rises with unemployed low-education workers and trade demand.
  - Offices: rises with educated unemployed workers; zero without high school coverage.
- Travel mode share (car, lift, walk, transit, bike) from distances and transit coverage.
- Townsfolk panel: population, employed, out of work, commute, where they work, mobility, jobs filled/total, wealth, schooling, "What to build" hint.
- Births/deaths/ageing yearly; seniors need health/deathcare.

## 3. Validation
Not applicable for player actions - this is a read-only simulation. Internal guards: population never negative; demand clamped 0–100; commuters ≤ neighbour population.

## 4. Edge cases
- Zero jobs: homes demand drops to 10 % minimum so a new city can start (PROPOSED).
- All residents unemployed: approval −15, people leave 2 % per day.
- No schools: office demand 0; post explains why.
- Neighbour town disappears (scenario): commuters return as unemployed.

## 5. Controls & UI
HUD demand bars (H, S, I, O) with tooltips; Townsfolk panel (click population); Chronicle button.

## 6. Feedback
Bars animate; arrows for trend; feed posts for big changes ("Plenty of jobs, but nowhere to live").

## 7. Effects on other systems
Everything: growth, taxes, traffic, services load, approval, stages.

## 8. Game balance
Target a 3-day early loop from first road to first residents. Exploit: zoning only homes and exporting workers → commuter cap at 30 % of neighbours' jobs.

## 9. Game modes
Sandbox: same simulation; Tough: demand −10 points baseline.

## 10. Data & saving
Per building counters; city totals recomputed on load; the daily graph record is `budget.economy.history[]` (`src/engine/budget.ts`, one record per close, kept `budget.json → history.days` = 365 days — P-5.7), extended with population and the four bars. REVIEW: "then weekly" is not built and would change that record's shape; the 365-day cap stays as P-5.7 set it until the owner asks for thinning.

## 11. Undo/redo
Not applicable - simulation state is never undone directly; undoing player actions changes inputs only.

## 12. Performance
Per-hour pass over buildings ≤ 2 ms at 3,000 buildings; history arrays capped.

## 13. Platforms & inputs
Read-only panels; all platforms.

## 14. Languages & accessibility
Numbers formatted per locale; bars with numeric labels.

## 15. Stability & errors
NaN guard; if stats corrupt on load, rebuild from buildings.

## 16. Art & assets
Icons only.

## 17. Testing
- Given 100 open jobs and 0 unemployed, Then homes demand rises.
- Given no high school coverage, Then office demand = 0 and the explanation shows.
- Given unemployment 100 %, Then people leave 0.25 %/day and the city loses no more than 1 % of its homes per day (PROPOSED).
- Given a home 59 minutes from its job by street, Then the resident is employed; Given the same home 61 minutes away, Then the resident stays unemployed and the reason says the commute is too long (PROPOSED 60-minute limit).
- Given a home with no street connection to any job, Then the commute limit counts as unreachable and the resident is unemployed.
- Given zero jobs at start, Then homes demand ≥ 10 %.
- Per wealth band and education level (variants), Given inputs, Then tax multiplier and job eligibility match the table.
- Per lifecycle transition of a resident group, one test.

## 18. Documentation & sign-off
Status approved 2026-11-18 (owner, as written). Owner sign-off ☑ 2026-11-18.

## 19. Variants

| Group | Tax multiplier | Job tiers allowed | Notes |
| --- | --- | --- | --- |
| Modest | 1.0 | industry, shops | default |
| Middle | 1.1 | + offices L1–2 | land value ≥ upscale |
| Well-off | 1.2 | + offices L3 | land value elite |
| No education | — | industry L1, shops L1 | |
| Primary | — | + shops L2, industry L2 | |
| High school | — | + offices L1–2 | |
| University | — | + offices L3, high-tech | |

**Approved and built 2026-12-28, unreviewed:** the tax multiplier for homes becomes a smooth rise with land value (1.0 at 40 to 1.2 at 86) instead of these steps. Rules: `docs/DECISIONS.md`, "Homes on better land pay more tax".

## 20. Lifecycle

```text
Arriving ─▶ Resident ─▶ Employed ⇄ Unemployed ─▶ Leaving
             child ─▶ adult ─▶ senior ─▶ deceased (deathcare)
```

| From | To | Condition |
| --- | --- | --- |
| Arriving | Resident | free home + demand |
| Resident | Employed | job matching education within commute limit (60 min) |
| Employed | Unemployed | job lost (building declines) |
| any | Leaving | unhappy 14 days or homeless |
| adult | senior | age 65 |
| senior | deceased | yearly rate; needs deathcare |

## 21. Combinations & conversions
Commuters convert to residents when homes appear near their jobs.

## Out of scope
Individual citizen agents with names and schedules (only visual walkers).

## Open questions
1. Commute limit 60 min?
   - **Recommended (PROPOSED, 2026-11-18): yes, 60 minutes of road travel.** Measured with the same street walk the services use (`src/engine/services.ts → roadDistances`), capped at 60 minutes; walking and transit legs are not counted against it. Without a cap a long thin city would match a worker to a job right across the map. New number in the new block: `balance.json → demand.commuteMinutes`.
2. Minimum 10 % homes demand at start?
   - **Recommended (PROPOSED, 2026-11-18): yes, and it stays for the life of the city.** The same 10 already in `buildings.json → demand.classic.homes.min`, so the 3-day first loop of §8 keeps working and a city with no open jobs still grows slowly. New home (the 10 moves, it is not copied): `balance.json → demand.homes.min`.

## Conflicts with the Phase 6 build and their recommended answers (PROPOSED, 2026-11-18)

- **The Phase 3 demand formula is replaced, not duplicated.** `src/engine/buildings.ts → demandFor` (open jobs + residents, with a graduate boost) becomes the new §2 formula in the same place, reading the new `balance.json → demand` block; its numbers move rather than being copied, so no two formulas can disagree. Test: a new city still grows a first house within 3 game days.
- **Offices stay 0 % without high-school coverage, as written.** The graduate boost of P-6.7 becomes one input to that rule instead of a second one. Since a high school unlocks at 2,000 residents, a city under 2,000 gets homes, shops and industry only — offices are a later tier, not a lost one.
- **Unemployment numbers are too harsh as written.** §4 has approval −15 and 2 % of people leaving per day; at 2 %/day a 10,000-person city empties in under a year, so one bad month could erase a save. Recommended (PROPOSED): approval **−10** and **0.25 %/day**, and the city never loses more than 1 % of its homes per day.
- **The Townsfolk panel does not exist yet.** Nothing in Phases 3–6 shows the words of §5 (`employed`, `out of work`, `commute`, `wealth`, `schooling`); every number it needs is already computed by the services solve, so this is display work, not new rules.
