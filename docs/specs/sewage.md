# Sewage

Status: approved · Phase: 4 · Owner sign-off: ☑ 2026-11-17 · Related: [water](water.md), [pollution](pollution.md), [health](health.md)

## 1. Purpose
Wastewater has to go somewhere. Cheap outfalls pollute rivers; treatment plants keep water clean but cost more.

## 2. Core functionality
- **Approved 2026-12-28, not built yet:** its buildings wear out and are repaired or replaced. Rules: `docs/DECISIONS.md`, "Utilities wear out: repair or replace".
- Buildings produce sewage (≈ 90 % of water use).
- Outfalls dump into water (pollute downstream); treatment plants clean it.
- **Sewage never blocks building** (owner decision 2026-11-17). A building with no sewage is placed and built
  normally, homes **do** move in (if they have power and water), and then the delayed consequence starts: a red
  "sewage: none" badge on the building, −10 happiness (approved), and homes empty after **14 days** (approved).
  A building is never demolished for it.
- Sewage-affected buildings are counted in the **one HUD counter** shared with power and water (`power.md` §6),
  which must fit at 375 px.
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
Missing sewage shows the red "sewage: none" badge and the −10 happiness, counted in the HUD counter with power and
water. Feed note when a finished building waits for sewage.

## 7. Effects on other systems
Water quality, health, land value, approval.

## 8. Game balance
Outfall cheap (3,000) but pollutes; treatment 16,000. Exploit: outfalls at map edge downstream → neighbours complain (deal penalty — moved to Phase 9, `industry-trade`).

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
- Given no sewage, Then the building finishes, homes move in, it shows the badge, and happiness is −10.
- Given 14 days without sewage, Then the homes empty but the building still stands (never demolished).
- Given sewage is connected before 14 days, Then the badge clears and the homes stay.
- Given outfall off water, Then `msg.sewage.needsWater`.
- Given a city missing power, water and sewage, Then the one HUD counter counts all three kinds of affected building.
- Per variant: capacity and pollution per row. Lifecycle and undo tests.

## 18. Documentation & sign-off
Status approved. Owner sign-off ☑ 2026-11-17, as written: −10 happiness and homes empty after 14 days are both
approved, and sewage never blocks building — it is the delayed-consequence utility.

## 19. Variants

| Facility | Cost | Capacity K m³/day | Upkeep | Water pollution | Unlock |
| --- | --- | --- | --- | --- | --- |
| Sewage outfall | 3,000 | 20 | 20 | high | start |
| Small treatment plant | 6,000 | 20 | 50 | low | 500 res |
| Treatment ponds | 9,000 | 60 | 70 | low | 2,000 res |
| Sewage treatment plant | 16,000 | 90 | 150 | very low | 4,000 res |

Every value in this table is **approved as a starting value** (owner, 2026-11-17) and lives in `sewage.json`.

## 20. Lifecycle
Placed → Constructing → Running → Overloaded (demand > capacity: overflow pollution) → Running; Worn; Ruin; Off.

| From | To | Condition |
| --- | --- | --- |
| Running | Overloaded | demand > capacity | 
| Overloaded | Running | capacity added |

## 21. Combinations & conversions
Outfall can be upgraded to a small treatment plant in place (cost difference; the upgrade itself is Phase 13
catalogue work, not Phase 4).

## Out of scope
Rain overflow modelling.

## Open questions
None open — answered by the owner on 2026-11-17:
1. ~~Sewage missing: −10 happiness and empty after 14 days?~~ — **Yes to both**, as approved above.

## Moved to a later phase

| Row | Now | Why |
| --- | --- | --- |
| Outfall at the map edge angers neighbours (deal penalty) | Phase 9 | needs neighbour deals ([industry-trade](industry-trade.md)) |
| In-place outfall → treatment plant upgrade | Phase 13 | catalogue upgrade work |
| Dirty-water sickness effect on health | Phase 6 | health system owns sickness ([health](health.md)) |

## Settled 2026-11-17 — a plant needs a street beside it

A utility building works only when a street runs within one tile of any of its cells. A plant built on open
ground finishes normally, then reads **waiting for a road** and serves nothing until a street arrives; it is
never removed, and it starts working by itself the moment the street is there. The game says so twice: a feed
note when a plant finishes with no road, and a line in the Utilities panel counting how many plants are waiting.
Owner decision 2026-11-17 (DECISIONS 2026-11-17 build choices, row 5).
