# Rail, Harbour, Airport, Taxis & Bikes

Status: approved (2026-11-19, as written) · Phase: 11 (later part) · Owner sign-off: ☑ 2026-11-19 · Related: [public-transport](public-transport.md), [industry-trade](industry-trade.md), [tourism](tourism.md)

## 1. Purpose
Connect the city to the outside world and add more ways to get around: passenger and cargo trains, ships, planes, taxis and bikes.

## 2. Core functionality
- **Rail:** tracks, stations (passenger, cargo); trains to map-edge connections; cargo replaces trucks for industry.
- **Harbour:** on coast/large river; passenger ferries and cargo ships via map-edge sea lanes.
- **Airport:** large flat area; passengers (tourists) and air cargo; high noise.
- **Taxis:** depot; taxis serve trips without transit.
- **Bikes:** bike lanes (curbside), bike-share docks; trips < 5 km may choose bikes.
- **Footpaths:** paths for walking shortcuts.

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Track grade > 4 % | `msg.rail.tooSteep` → "Too steep for trains." |
| Track curve radius < 150 m | `msg.rail.tooSharp` → "Trains need wider curves." |
| Harbour not on deep water | `msg.harbour.needsWater` → "Harbours need deep water." |
| Airport on slope > 3 % or too small | `msg.airport.site` → "Airports need a large flat area." |
| No edge connection for rail/ship | warning `msg.trade.noConnection` |
| Bridge too low for ships (< 12 m) over a sea lane | `msg.harbour.lowBridge` → "Ships can't pass under this bridge." |

## 4. Edge cases
Level crossing rail/road: allowed with barriers (traffic delay). Airport noise over homes: approval −.

## 5. Controls & UI
Transport panel tabs: Rail, Harbour, Airport, Taxi, Bikes.

## 6. Feedback
Trains, ships, planes animated; noise layer.

## 7. Effects on other systems
Trade, tourism, traffic, noise.

## 8. Game balance
Expensive, unlocked late.

## 9. Game modes
Same.

## 10. Data & saving
Tracks, stations, lines, depots.

## 11. Undo/redo
Per placement.

## 12. Performance
Trains/ships/planes few; pooled.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
Labels translated.

## 15. Stability & errors
Invalid route → vehicles wait at depot.

## 16. Art & assets
Original trains, ships, planes, stations; 3 LODs.

## 17. Testing
One test per validation row and per variant row (spawn, route, deliver).

## 18. Documentation & sign-off
Status approved (2026-11-19, as written) — every PROPOSED number in it is signed off with the approval. Owner
sign-off ☑ 2026-11-19. The spec is approved in full; its build moves to **Phase 11B** unless the owner chooses the
whole phase at once (question 1 of the 2026-11-19 list).

## 19. Variants

| Type | Carries | Needs | Cost | Unlock |
| --- | --- | --- | --- | --- |
| Passenger rail | people | tracks, edge | 20,000 station | 6,000 res |
| Cargo rail | goods | tracks, edge | 25,000 terminal | 6,000 res |
| Harbour | people, goods | deep water, sea lane | 40,000 | 10,000 res |
| Airport | people, cargo | flat 40×20 cells | 120,000 | 25,000 res |
| Taxi depot | people | road | 4,000 | 2,000 res |
| Bike lane / share | people | road | 30/tile, 1,200/dock | 1,000 res |
| Footpath | people | — | 14/m | start |

## 20. Lifecycle
As public transport lines and buildings.

| From | To | Condition |
| --- | --- | --- |
| Built | Operating | connected |

## 21. Combinations & conversions
Rail + metro transfer stations; cargo rail feeds industry.

## Out of scope
High-speed rail, helicopters.

## Open questions
1. ~~Which ship in v1?~~ — decided 2026-11-13: rail, harbour and airport are in v1 (with taxis, bikes, footpaths).
