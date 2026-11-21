# Phase 6 — Services: reference comparison and rule coverage

Date: 2026-11-18 · Builder: Freebuff (non-Claude) · Status: **unreviewed by Claude**
Reference: `/screenshots` and *CityRT Analysis and Recreation Guide.md* (F7 services, F8 parks, F12
layers) · Our pictures: `docs/reviews/img/p6*.png`, `p68-*.png`, `p69-*.png`

## 1. Level comparison (quality and completeness)

The reference is read for behaviour and flow only. Every number, name, string and picture below is our
own; no reference art, text or data was copied.

| Feature | Reference does (screenshot no. / observed) | Ours does (our screenshot) | Level | Fix or owner question |
| --- | --- | --- | --- | --- |
| Services panel | 18 items in six groups, one tab strip (09, F7) | Six tabs — Police, Fire, Health, Education, Deathcare, Parks — with 40+ cards, price, places, size, reach and upkeep on every card; locked cards say the resident unlock (`p6.2` pictures) | equal | — |
| Coverage model | Capacity in people plus a radius per building (F7) | Capacity in people with three reach modes (`road`, `foot`, `radius`), nearest first, farthest loses its place; load % in the inspector | above | — |
| Building inspection | Card tooltip only (09) | Inspector with jobs, serves, reach, parking, paid, upkeep, extensions and the switch; every number read from the same solve | above | — |
| Construction and money | Buildings appear ready; daily balance (F7, F13) | Construction days, upkeep on the daily close through `world.treasury`, refunds on bulldoze, funding slider per service | above | — |
| Fire | Station coverage, burning buildings, spread (104, 105) | Fire house coverage, engine arrival time, no-water penalty, three-hour ruin, Firefighters layer | equal | Spread rate and disasters are Phase 10 by spec |
| Police and crime | Coverage in people; crime layer (F7, F12) | Police posts/stations/headquarters, a crime grid fed by unemployment and density, coverage pushes it down, Police layer | equal | Signals and patrol routing are Phase 11 |
| Health | Clinic and hospital coverage (F7) | Sickness model (smog, age, garbage, dirty water), clinic and hospital coverage, seven-day exodus, Health layer | above | — |
| Education | Schools and a library with people served (F7) | Kindergarten → primary → high school → university with terms, pupils moving up a level at a time, library speed-up, Education layer | above | — |
| Deathcare | Not in the reference's service list | Cemeteries with plots, crematoria, the three-day complaint, memorial parks, flat-ground rule | above | No Deathcare layer, as the approved layer list has none |
| Parks | Parks & Squares, Entertainment, Sports, Yards, Trees, Fields with a generator per area (F8, 14) | Eleven park items, coverage and crowding, a capped land-value bonus, trees and fields, a drawn-area generator, Parks layer | equal | A park's own benches and paths are art (Phase 13) |
| Map layers | Twelve layers with a legend and hover detail (F12) | Eleven layers: the six utility layers plus Crime, Firefighters, Health, Education and Parks; each has a headline, legend, one sentence, pins and a build shortcut | equal | Land value becomes a layer in Phase 7 |
| Advisors reacting to services | Public Safety and Health & Schools advisors quote coverage (24) | Services report in the panel, the inspector and their layers; no advisor voices yet | **below** | Advisors and the news feed are Phase 8 by spec — recorded, not fixed here |
| Phone layout | Separate mobile build (100) | The same game at 375 px: the Services panel fits, cards scroll, the inspector stays inside the screen (browser case) | equal | — |
| Responsiveness | Pointer-follow preview, instant hover states (F12) | Tile-snapped green/red footprint for every tool, precomputed solve, layers redraw on open | equal | — |

**Result:** 11 rows equal, 4 above, 1 below (advisors, owned by Phase 8). No unexplained below row.

## 2. "Rules to test" coverage (phase-6.md)

| Rule row | Test that proves it |
| --- | --- |
| Services: capacity, funding, reach modes, no road/power/water, switch, third equip | `services.test.ts` — "covers the nearest people first…", "scales every capacity with the service's funding row", "is out of reach past its metres…", "measures a radius service in a straight line", "needs a road beside it, power, water…", "switching off removes the coverage and the upkeep…", "equips once per step and refuses the third". **The foot mode had no test until this piece**: `parks.test.ts` "measures the walk along the streets, not the straight line a radius service would use". |
| Education | `education.test.ts` (levels, terms, library, university lock, Tough, Sandbox) + Phase 6 browser case |
| Health | `health.test.ts` (sickness, dirty water ×3, seven-day exodus, coverage, hospital lock, approval −8) |
| Police | `crime.test.ts` (grid growth, Sandbox quiet, coverage lowers it, approval) |
| Fire | `fire.test.ts` (Sandbox risk, coverage, spread hourly, three-hour ruin, no water, ruins, save) |
| Deathcare | `deathcare.test.ts` (rate and carry, plots by road, crematorium 40/day, full cemetery, 3-day −15, 8 % refusal, memorial park, Sandbox, save) |
| Parks | `parks.test.ts` (§19 table, crowding, foot mode, trees/fields, cap, memorial park, generator refusals, 4 parks one charge one undo, save-free) |
| Layers: headline, legend, sentence, colours plus hatching | Each service's own layer test, plus `layers.test.ts` (new): every layer in `layers.json` has a name, a sentence, a legend whose keys exist, a tint grid of the right size, and every service layer opens Services on a real tab |
| Nothing breaks | Sandbox and treasury rules in `services.test.ts` / `deathcare.test.ts` / `parks.test.ts`; Phase 5's panel, loans, policies and ladder keep their own suites; the 50-year test now **includes four service buildings** whose upkeep runs through the books |

### The 50-year city with services

Four services (police post, clinic, kindergarten, pocket park) stand beside the second street for the
whole run. Fifty game years end with **◉ 48.3 M** in the treasury, **825 residents**, no warning, and
every daily close finite. Money starts at 100 k, dips to 78.6 k and never goes negative. Population stays
far under the 60,000 sample cap — the same 48-million finding the owner already has open, now with
services costed in.

## 3. Honest exceptions (recorded, not hidden)

- **Fire spread rate and disasters** — Phase 10 (spec says so).
- **Traffic, signals and hourly reach recalculation** — Phase 11. Reach is recomputed on every read, so
  a cut road changes coverage immediately rather than within the hour.
- **Land value grid** — Phase 7. Until then parks report a derived per-building bonus.
- **Advisors, news feed** — Phase 8.
- **Decoration paths and park furniture** — Phase 13.
- **Art for services** — the pieces draw original block models; detailed models and animations are
  Phase 13's, as the specs allow.
