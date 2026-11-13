# Population, Jobs & Demand

Status: draft · Phase: 7 · Owner sign-off: ☐ · Related: [buildings](buildings.md), [zoning](zoning.md), [education](education.md), [land-value](land-value.md), [industry-trade](industry-trade.md)

## 1. Purpose
The living part of the simulation: how many people live and work in the city, whether they have jobs, and what the city needs next. Demand bars tell the player what to zone.

## 2. Core functionality
- Aggregate model (no individual citizens in v1): per building residents, workers, age groups (child, adult, senior), wealth band (modest, middle, well-off), education level (none, primary, high school, university).
- Jobs per building by type/level; workers matched by education to job tiers; commuters to/from neighbour towns.
- Four demand bars, 0–100 % (`balance.json → demand.*`):
  - Homes: rises with open jobs and land value; falls with unemployment, high tax, pollution.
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
Per building counters; city totals recomputed on load; `stats.history[]` daily for graphs (kept 365 days, then weekly).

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
- Given unemployment 100 %, Then people leave 2 %/day.
- Given zero jobs at start, Then homes demand ≥ 10 %.
- Per wealth band and education level (variants), Given inputs, Then tax multiplier and job eligibility match the table.
- Per lifecycle transition of a resident group, one test.

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐.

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
2. Minimum 10 % homes demand at start?
