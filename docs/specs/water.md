# Water Supply

Status: draft · Phase: 4 · Owner sign-off: ☐ · Related: [power](power.md), [sewage](sewage.md), [pollution](pollution.md)

## 1. Purpose
Clean water is required for buildings to be built and stay lived in. Players must find water sources and keep them clean.

## 2. Core functionality
- Sources produce K m³/day; buildings consume (`buildings.json → waterUse`).
- Pipes follow roads automatically; each source also serves a radius in tiles.
- Intakes need a river/lake; wells need groundwater (`terrain` wetness, PROPOSED: any non-rock cell); towers need nothing.
- Polluted intake water (from sewage outfalls upstream) makes residents sick ([health](health.md)).
- Solver like power; shortage cuts the farthest buildings first.

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Intake not on water | `msg.water.needsWater` → "Water intakes must touch a river or lake." |
| Well on rock | `msg.water.noGroundwater` → "No groundwater under rock." |
| Intake within 200 m downstream of an outfall | allowed with warning `msg.water.dirtySource` → "This water is dirty: people may get sick." |
| standard placement rules | see [buildings](buildings.md) |

## 4. Edge cases
- Lake filled by terrain tool: intake becomes inactive, warning.
- Drought weather: −30 % output of intakes and wells (Tough only, PROPOSED).
- Deal sells water capacity to neighbours (reserved).

## 5. Controls & UI
Utilities → Water tab; Water layer ("114 (73K m³/day) — enough for everyone").

## 6. Feedback
Drop icon on dry buildings; feed "No new homes going up: the lots have no water."

## 7. Effects on other systems
Construction, homes emptying, health, fire fighting (hydrants need water), land value.

## 8. Game balance
Cheap towers early, intakes/waterworks later. Exploit: none known.

## 9. Game modes
Sandbox free; Tough: drought events.

## 10. Data & saving
`waterSources[{buildingId, base}]`; networks recomputed.

## 11. Undo/redo
As power.

## 12. Performance
Shares the utility solver budget (≤ 1 ms/hour).

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
Layer uses colour + dashes.

## 15. Stability & errors
As power.

## 16. Art & assets
Tower, intake, well, waterworks (3 LODs).

## 17. Testing
- Given a water tower (12K) and demand 8K, Then all supplied.
- Given an intake off water, Then `msg.water.needsWater`; well on rock, Then `msg.water.noGroundwater`.
- Given intake downstream of an outfall, Then warning and sickness rises.
- Per variant and lifecycle transition, one test; undo test.

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐.

## 19. Variants

| Source | Cost | Output K m³/day | Upkeep/day | Radius tiles | Needs | Unlock |
| --- | --- | --- | --- | --- | --- | --- |
| Water tower | 3,500 | 12 | 30 | 16 | — | start |
| Artesian well | 7,000 | 20 | 50 | 12 | groundwater | 1,000 res |
| Water intake | 6,500 | 40 | 60 | 20 | river/lake | 1,000 res |
| Waterworks | 26,000 | 100 | 200 | 24 | river/lake | 6,000 res |

## 20. Lifecycle
Same states as [power](power.md) sources: Placed → Constructing → Running → (Reduced by drought / Dirty) → Worn → Ruin/Off.

| From | To | Condition |
| --- | --- | --- |
| Running | Dirty | outfall upstream within 200 m |
| Dirty | Running | outfall removed or treatment plant used |
| Running | Off | switched off |

## 21. Combinations & conversions
Intake + upstream treatment plant = clean. Tower can be upgraded to a larger tower (+50 %, PROPOSED).

## Out of scope
Desalination.

## Open questions
1. Drought in Tough only?
