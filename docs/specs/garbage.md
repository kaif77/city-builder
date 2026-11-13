# Garbage

Status: draft · Phase: 4 · Owner sign-off: ☐ · Related: [traffic](traffic.md), [pollution](pollution.md), [land-value](land-value.md)

## 1. Purpose
Every home and job makes trash. Trucks collect it and take it to landfills, recycling centres or incinerators. Missed pickups lower land value and anger residents.

## 2. Core functionality
- Production: tonnes/day per building (`buildings.json → garbage`).
- Facilities have capacity (t/day) and storage (landfill fills up).
- Trucks drive on roads from facilities; they need a route (a river without a bridge blocks them).
- Garbage layer: homes "buried in garbage", t/day produced vs taken, landfill % and "first to fill: ~N days left".

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Standard placement rules | see [buildings](buildings.md) |
| Landfill on water/slope > 20 % | `msg.garbage.landfillSite` → "Landfills need flat dry ground." |

## 4. Edge cases
- Landfill full: stops accepting; pickups route to the next facility or stop. Inspector badge "garbage for N d: landfill full". In the reference, adding a new 3×3 landfill (₵6,000, 90 t/day, radius 6 tiles) restored collection within about one game hour (meter 0 → 125).
- Unreachable area (no bridge): piles grow; feed post points to the cause.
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
Trucks pooled; routing in the traffic worker; ≤ 200 trucks on a 384 map.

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
- Per variant and lifecycle transition, one test.

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐.

## 19. Variants

| Facility | Cost | t/day | Storage | Pollution | Unlock |
| --- | --- | --- | --- | --- | --- |
| Landfill | 6,000 | 90 | 30,000 t | ground | start |
| Recycling centre | 14,000 | 25 (+city −25 %) | — | low | 2,000 res |
| Incinerator | 30,000 | 100 | — | air | 4,000 res |

## 20. Lifecycle
Landfill: Empty → Filling → Full → Emptying → Empty. Others: Running / Overloaded / Off / Ruin.

| From | To | Condition |
| --- | --- | --- |
| Filling | Full | stored = storage |
| Full | Emptying | player presses Empty + incinerator exists |
| Emptying | Empty | stored = 0 |

## 21. Combinations & conversions
Landfill closed when full can be turned into a park (cost 5,000, PROPOSED).

## Out of scope
Waste-to-energy power output (backlog).

## Open questions
1. Turn full landfills into parks?
