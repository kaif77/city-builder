# Traffic & Vehicles

Status: approved (2026-11-19, as written) · Phase: 11 · Owner sign-off: ☑ 2026-11-19 · Related: [roads](roads.md), [junctions](junctions.md), [public-transport](public-transport.md), [approval](approval.md)

## 1. Purpose
Vehicles bring the city to life and turn road layouts into a puzzle: bad layouts cause jams that hurt commutes and approval.

## 2. Core functionality

**Changed 2026-12-28 (play-test 20k, owner's answers):** A road at 90 % of its cars an hour is warned about before it jams.
- Trips generated hourly from homes to jobs, shops, services (aggregate demand), assigned to modes (car, transit, bike, walk).
- Pathfinding A* on the road graph in a Web Worker with link capacity and a congestion factor (BPR-style: time × (1 + 0.15 (flow/cap)^4), PROPOSED).
- Visual vehicles sample the flows (not every trip): sedans, sports cars, vans, trucks, buses, police, fire, ambulance, garbage.
- Parking: cars need spaces at destinations (curbside lanes, parking lots); shortage adds walking time and reduces approval slightly.
- **Forecast (2026-12-28, play-test 131):** "This avenue will be full in about 3 days", from the busiest road at each midnight (`traffic.json → warning.forecast`).
- Traffic layer: commute minutes, % busy streets, colour clear → jammed, with advice text.

## 3. Validation
Not applicable for direct input; road validation lives in [roads](roads.md).

## 4. Edge cases
Disconnected neighbourhood: trips fail → "can't get to work" post and unemployment there. Road removed under a moving car: car rerouted or despawned.

## 5. Controls & UI
Traffic jams layer; vehicle click shows route (optional).

## 6. Feedback
Queues, brake lights, horns (subtle), advisor commute lines.

> **Built 2026-12-28:** real queues with gaps, every lane used, brake lights. Horns are not built.

## 7. Effects on other systems
Commute → approval, service response times, garbage pickup, noise pollution.

## 8. Game balance
Target average commute 10–20 min for a well-planned city.

## 9. Game modes
Same; Tough: trips × 1.2.

## 10. Data & saving
Flows not saved (recomputed in 1 game hour); parked counts saved.

## 11. Undo/redo
Not applicable - simulation.

## 12. Performance
≤ 1,000 visible vehicles at 60 FPS; fewer when zoomed out; pathfinding budget 5 ms/hour.

## 13. Platforms & inputs
Read-only.

## 14. Languages & accessibility
Layer ramp colour-blind safe.

## 15. Stability & errors
Pathfinding timeout → straight-line estimate for that hour.

## 16. Art & assets
Vehicle models meet the detail bar (curved bodies, wheels, glass, lights); 3 LODs; colours vary.

**Build note (2026-12-29):** built by Claude Opus 5.6, unreviewed: one body for each kind, 3 levels of detail (`vehicleMesh.ts`, `vehicleFleet.ts`, numbers in `traffic.json` → `vehicles.look`).

## 17. Testing
- Given a single-lane road above capacity, Then travel time rises per formula and the layer shows jammed.
- Given a disconnected area, Then trips fail and the post appears.
- Per vehicle kind (variants), Given its trigger, Then it spawns and follows roads.
- Given parking shortage, Then walking time added.

## 18. Documentation & sign-off
Status approved (2026-11-19, as written) — every PROPOSED number in it is signed off with the approval. Owner
sign-off ☑ 2026-11-19. The spec is approved in full; which of its rows **Phase 11 builds now** and which wait for
Phase 11B is recorded in the phase plan, `docs/phases/phase-11.md`, not here.

## 19. Variants

| Vehicle | Source | Purpose |
| --- | --- | --- |
| Car (sedan, hatchback, SUV, sports) | homes | commuting, shopping |
| Van | shops/industry | deliveries |
| Truck | industry, trade | freight |
| Bus | transit | passengers |
| Police car | police | patrols, calls |
| Fire engine | fire | fires |
| Ambulance | health | calls |
| Garbage truck | garbage | pickups |
| Hearse | deathcare | collections |
| Taxi | taxi depot | trips |

## 20. Lifecycle
Vehicle: Spawned → Driving → Parked/Arrived → Despawned.

| From | To | Condition |
| --- | --- | --- |
| Spawned | Driving | route found |
| Driving | Arrived | destination |
| Driving | Despawned | route lost (the car stops and shrinks away) |
| Arrived | Despawned | parked about a second, then shrinks; at once if the camera cannot see it |

Nothing pops: a new car grows in over half a second, and cars are born and removed out of the camera's sight when the view already shows traffic. Spawning (60/s) and trimming (80/s) are rate-limited, so a zoom change never swaps hundreds at once. Numbers live in `traffic.json` under `vehicles`.

## 21. Combinations & conversions
Bus lanes (curbside) let buses skip queues.

## Out of scope
Accidents, emergency lane rules.

## Open questions
1. Visual vehicle cap 1,000?
