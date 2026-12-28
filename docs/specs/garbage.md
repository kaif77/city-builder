# Garbage

Status: approved · Phase: 4 · Owner sign-off: ☑ 2026-11-17 · Related: [traffic](traffic.md), [pollution](pollution.md), [land-value](land-value.md)

## 1. Purpose
Every home and job makes trash. Trucks collect it and take it to landfills, recycling centres or incinerators. Missed pickups lower land value and anger residents.

## 2. Core functionality
- **Approved 2026-12-28, not built yet:** its buildings wear out and are repaired or replaced. Rules: `docs/DECISIONS.md`, "Utilities wear out: repair or replace".
- Production: tonnes/day per building (`buildings.json → garbage`).
- Facilities have capacity (t/day) and storage (landfill fills up).
- **Phase 4 collection is coverage-based** (owner decision 2026-11-17): a home or job is served when it is inside a
  facility's circle **and** a road route exists from that facility (a river with no bridge between them means no
  route, so the area is not served). No visible trucks and no truck routing, animation or pooling in Phase 4 —
  those arrive with traffic in Phase 11.
- Garbage layer: homes "buried in garbage", t/day produced vs taken, landfill % and "first to fill: ~N days left".

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Standard placement rules | see [buildings](buildings.md) |
| Landfill on water/slope > 20 % | `msg.garbage.landfillSite` → "Landfills need flat dry ground." |
| Nothing else — garbage, like every utility, never refuses a build | — |

## 4. Edge cases
- Landfill full: stops accepting; pickups route to the next facility or stop. Inspector badge "garbage for N d: landfill full". In the reference, adding a new 3×3 landfill (₵6,000, 90 t/day, radius 6 tiles) restored collection within about one game hour (meter 0 → 125).
- **Changed 2026-12-27 (play-test, `DECISIONS.md`):** reach is 60 tiles for the landfill and recycling centre and 80 for the incinerator, still along a road.
- Unreachable area (no bridge): the area is simply not served, so piles grow there; the feed post names the cause ("Some homes can't be reached by road").
- Emptying a landfill: "Empty" button sends trash to an incinerator over days.

## 5. Controls & UI
Utilities → Garbage tab; inspector shows fill %; Garbage layer.

## 6. Feedback
Bags piling at kerbs; trucks; feed post when a landfill is 90 % full.

## 7. Effects on other systems
Land value, approval, air pollution (incinerator), ground pollution (landfill), traffic (trucks).

## 8. Game balance
Landfill cheap but fills; recycling reduces volume 25 % city-wide; incinerator removes but pollutes air.

## 9. Game modes
Same; Tough: production × 1.25.

## 10. Data & saving
`garbageFacilities[{id, stored}]`, per-building `garbagePile`.

## 11. Undo/redo
Placing facilities undoable until trucks have delivered.

## 12. Performance
Phase 4 is a coverage solve, not a vehicle simulation: served / not-served is computed from the facility circle plus
a road-route check, inside the utility solver's ≤ 1 ms/hour budget. Truck pooling, routing and animation (≤ 200
trucks on a 384 map) are Phase 11.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
Layer colour + icons.

## 15. Stability & errors
Routing failure → truck returns to depot and retries.

## 16. Art & assets
Landfill, recycling centre, incinerator, trucks, kerb bags (3 LODs).

## 17. Testing
- Given production 53 t/day and capacity 94, Then no homes buried.
- Given a full landfill, Then pickups reroute or stop and the post appears.
- Given a district across a river with no bridge, Then piles grow there.
- Given a home inside a facility's circle with a road route, Then it is served (no truck is drawn in Phase 4).
- Given a home inside the circle but with no road route, Then it is not served and piles grow.
- Given a home outside every circle, Then it is not served however good its road is.
- Per variant and lifecycle transition, one test.

## 18. Documentation & sign-off
Status approved. Owner sign-off ☑ 2026-11-17, as written: Phase 4 collection is coverage-based (circle + road route,
no trucks), a full landfill may become a park for **5,000 ◉** (approved as a starting value), and the facility table
is the approved starting balance.

## 19. Variants

| Facility | Cost | t/day | Storage | Pollution | Unlock |
| --- | --- | --- | --- | --- | --- |
| Landfill | 6,000 | 90 | 30,000 t | ground | start |
| Recycling centre | 14,000 | 25 (+city −25 %) | — | low | 2,000 res |
| Incinerator | 30,000 | 100 | — | air | 4,000 res |

Every value in this table is **approved as a starting value** (owner, 2026-11-17) and lives in `garbage.json`.

## 20. Lifecycle
Landfill: Empty → Filling → Full → Emptying → Empty. Others: Running / Overloaded / Off / Ruin.

| From | To | Condition |
| --- | --- | --- |
| Filling | Full | stored = storage |
| Full | Emptying | player presses Empty + incinerator exists |
| Emptying | Empty | stored = 0 |

## 21. Combinations & conversions
Landfill closed when full can be turned into a park (cost 5,000, **approved** 2026-11-17 as a starting value).

## Out of scope
Waste-to-energy power output (backlog).

## Open questions
None open — answered by the owner on 2026-11-17:
1. ~~Turn full landfills into parks?~~ — **Yes**, and the 5,000 ◉ cost is approved as a starting value.

## Moved to a later phase

| Row | Now | Why |
| --- | --- | --- |
| Trucks, truck routing, pooling, animation, kerb-bag animation | Phase 11 | needs the traffic system |
| Truck travel time, traffic congestion delaying pickups | Phase 11 | needs the traffic system |
| Landfill → park conversion tool | Phase 13 | catalogue conversion work |

## Settled 2026-11-17 — a plant needs a street beside it

A utility building works only when a street runs within one tile of any of its cells. A plant built on open
ground finishes normally, then reads **waiting for a road** and serves nothing until a street arrives; it is
never removed, and it starts working by itself the moment the street is there. The game says so twice: a feed
note when a plant finishes with no road, and a line in the Utilities panel counting how many plants are waiting.
Owner decision 2026-11-17 (DECISIONS 2026-11-17 build choices, row 5).
