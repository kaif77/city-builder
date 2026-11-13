# Sewage

Status: draft · Phase: 4 · Owner sign-off: ☐ · Related: [water](water.md), [pollution](pollution.md), [health](health.md)

## 1. Purpose
Wastewater has to go somewhere. Cheap outfalls pollute rivers; treatment plants keep water clean but cost more.

## 2. Core functionality
- Buildings produce sewage (≈ 90 % of water use).
- Outfalls dump into water (pollute downstream); treatment plants clean it.
- Missing sewage does **not** block construction, but buildings show a red "sewage: none" badge, −10 happiness (PROPOSED), and homes empty after 14 days.
- Dirty-water layer: "N of M homes in damp and stink".

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Outfall not touching water | `msg.sewage.needsWater` → "Outfalls must drain into a river or lake." (reference wording: "goes on the shore of a river or pond"; outfall radius 6 tiles) |
| Standard placement rules | see [buildings](buildings.md) |

## 4. Edge cases
- Outfall upstream of an intake → water becomes dirty ([water](water.md)).
- Lake with outfall and no flow: pollution accumulates; beach and land value drop.

## 5. Controls & UI
Utilities → Sewage tab; Sewage and Dirty Water layers.

## 6. Feedback
Brown plume in water; smell icon; feed "The river's clean enough to swim in" or the opposite.

## 7. Effects on other systems
Water quality, health, land value, approval.

## 8. Game balance
Outfall cheap (3,000) but pollutes; treatment 16,000. Exploit: outfalls at map edge downstream → neighbours complain (deal penalty, PROPOSED).

## 9. Game modes
Same; Tough: dirty water sickness × 1.5.

## 10. Data & saving
As power/water.

## 11. Undo/redo
As power.

## 12. Performance
Pollution diffusion along water bodies each game hour, ≤ 1 ms.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
Layer uses colour + hatching.

## 15. Stability & errors
As power.

## 16. Art & assets
Outfall, small plant, ponds, large plant (3 LODs).

## 17. Testing
- Given no sewage, Then building completes with a warning and happiness −10.
- Given 14 days without sewage, Then homes empty.
- Given outfall off water, Then `msg.sewage.needsWater`.
- Per variant: capacity and pollution per row. Lifecycle and undo tests.

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐.

## 19. Variants

| Facility | Cost | Capacity K m³/day | Upkeep | Water pollution | Unlock |
| --- | --- | --- | --- | --- | --- |
| Sewage outfall | 3,000 | 20 | 20 | high | start |
| Small treatment plant | 6,000 | 20 | 50 | low | 500 res |
| Treatment ponds | 9,000 | 60 | 70 | low | 2,000 res |
| Sewage treatment plant | 16,000 | 90 | 150 | very low | 4,000 res |

## 20. Lifecycle
Placed → Constructing → Running → Overloaded (demand > capacity: overflow pollution) → Running; Worn; Ruin; Off.

| From | To | Condition |
| --- | --- | --- |
| Running | Overloaded | demand > capacity | 
| Overloaded | Running | capacity added |

## 21. Combinations & conversions
Outfall can be upgraded to a small treatment plant in place (cost difference).

## Out of scope
Rain overflow modelling.

## Open questions
1. Sewage missing: −10 happiness and empty after 14 days?
