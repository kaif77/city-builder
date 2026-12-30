# Public Transport: Bus, Tram, Metro

Status: approved (2026-11-19, as written) · Phase: 11 · Owner sign-off: ☑ 2026-11-19 · Related: [traffic](traffic.md), [external-transport](external-transport.md), [budget-taxes](budget-taxes.md)

## 1. Purpose
Transit moves many people with less traffic. Players draw lines, place stops and balance ridership against cost.

## 2. Core functionality

**Changed 2026-12-28 (play-test 20k, owner's answers):** With the Transport panel open, stops have signs and lines are drawn on the roads; stops of a new line carry their number. A stop snaps to a road 1 tile away.
- Lines: ordered stops; vehicles per line; frequency from vehicle count.
- **Bus:** stops on roads, uses normal traffic (bus lanes help).
- **Tram:** tracks on roads or own path, stops; needs power.
- **Metro:** underground tracks between stations; needs power; very high capacity.
- Mode choice per trip: time by car vs transit (walk to stop + wait + ride) vs walk/bike.
- Fares income; operating cost per vehicle per day.
- Control centre: line map, riders/day per line, cost, coverage ("54 % of residents have a stop nearby").
- **Line card** (click a line): colour picker; mode, stop count and whether it is a loop; **vehicles stepper** (−/+); **fare stepper** (−/+); riders a day; load %; **headway** ("every 12 min"); round-trip time ("circle 70 min"); people waiting now; fares a day; daily expenses; warnings such as "A stop is gone: the line passes by" with a fix button ("Take off the line"); buttons Route (edit), Pause line, Delete.
- Headway = round-trip time ÷ vehicles; adding vehicles shortens waits and raises ridership and cost.

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Stop not on a road (bus/tram) | `msg.transit.needsRoad` → "Stops go along a road." |
| Line with < 2 stops | `msg.transit.twoStops` → "A line needs at least 2 stops." |
| Metro station without power | allowed, warning, station closed |
| Tram track on a road too steep (> 8 %) | `msg.transit.tooSteep` → "Too steep for trams." |
| Metro track through another track at same depth | `msg.transit.sameLevel` → "Tracks at the same depth must meet at a station." |
| Locked type | `msg.lock.population` |

## 4. Edge cases
Stop removed: line reroutes or becomes invalid (shown red). Vehicles stuck in jams reduce frequency.

## 5. Controls & UI
Transport (`,`) panel: Bus / Tram / Metro / Lines / Control centre; "+ New line" then click stops; line colours.

## 6. Feedback
Vehicles with line colours; riders at stops; ridership graphs.

## 7. Effects on other systems
Traffic, approval (commute), land value near stations, budget.

## 8. Game balance
Bus cheap/flexible; metro expensive/high capacity.

## 9. Game modes
Same; Sandbox free.

## 10. Data & saving
`lines[{id, mode, stops[], vehicles, color}]`, `tracks[]`.

## 11. Undo/redo
Stop/track placement and line edits are undoable steps.

## 12. Performance
Transit routing combined with traffic worker; ≤ 50 lines.

## 13. Platforms & inputs
Mouse, touch.

## 14. Languages & accessibility
Line colours plus numbers/labels.

## 15. Stability & errors
Invalid line → flagged, vehicles parked.

## 16. Art & assets
Buses, trams, metro trains, stops, stations (original designs); 3 LODs.

## 17. Testing
- Per mode (variants), Given 2 stops and a vehicle, Then riders board and fares are earned.
- Validation rows each tested.
- Given a jam, Then bus frequency drops.
- Given free transit policy, Then ridership +30 %.
- Given a 70-minute loop with 6 buses, Then the line card shows "every 12 min".
- Given the fare raised, Then fares/day change and ridership falls per `transport.fareElasticity`.
- Given a stop bulldozed, Then the card warns "A stop is gone" and "Take off the line" repairs the route.
- Given Pause line, Then its vehicles return to depot and its expenses stop.

## 18. Documentation & sign-off
Status approved (2026-11-19, as written) — every PROPOSED number in it is signed off with the approval. Owner
sign-off ☑ 2026-11-19. The spec is approved in full; which of its modes **Phase 11 builds now** and which wait for
Phase 11B is recorded in `docs/phases/phase-11.md`.

## 19. Variants

| Mode | Capacity/vehicle | Speed | Needs | Stop cost | Vehicle cost/day | Unlock |
| --- | --- | --- | --- | --- | --- | --- |
| Bus | 60 | traffic | road | 350 | 80 | 1,000 res |
| Tram | 180 | 40 km/h | tracks, power | 1,200 | 200 | 4,000 res |
| Metro | 800 | 70 km/h | tunnels, power | 13,000 | 600 | 10,000 res |

## 20. Lifecycle
Line: Draft → Active → Suspended (invalid/unpowered) → Active; Deleted.

| From | To | Condition |
| --- | --- | --- |
| Draft | Active | ≥ 2 stops, vehicle assigned |
| Active | Suspended | stop removed or power lost |

## 21. Combinations & conversions
Transfer stations link lines; bus line can be upgraded to tram along the same route (tracks added).

## Out of scope
Timetables per minute.

## Open questions
1. ~~Include trams in v1?~~ — yes, decided 2026-11-13.
