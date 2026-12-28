# Water Supply

Status: approved · Phase: 4 · Owner sign-off: ☑ 2026-11-17 · Related: [power](power.md), [sewage](sewage.md), [pollution](pollution.md)

## 1. Purpose
Clean water is needed for buildings to **operate** and to be lived in — never to be built. A building with no
water is placed, built and paid for normally, then sits **inactive** (same rule as `power.md` §20a) until supply
reaches it. Players must find water sources and keep them clean.

## 2. Core functionality
- **Approved 2026-12-28, not built yet:** its buildings wear out and are repaired or replaced. Rules: `docs/DECISIONS.md`, "Utilities wear out: repair or replace".
- Sources produce K m³/day; buildings consume (`buildings.json → waterUse`).
- Pipes follow roads automatically; each source also serves a radius in tiles.
- Intakes need a river/lake; wells need groundwater (`terrain` wetness; approved 2026-11-17: any cell that is not rock); towers need nothing.
- Polluted intake water (from sewage outfalls upstream) makes residents sick ([health](health.md)).
- Solver like power; shortage cuts the farthest buildings first. **Changed 2026-12-28 (owner: "Fair supply first"):** it cuts the newest first, as in `power.md` §2.
- **Never blocks building** (owner decision 2026-11-17): a building with no water finishes normally and sits
  **inactive** — no residents move in, no jobs, no tax. A half-built site never pauses; a completed building is
  never deleted.
- A building without water is counted in the **one HUD counter** shared with power and sewage (`power.md` §6).

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Intake not on water | `msg.water.needsWater` → "Water intakes must touch a river or lake." |
| Well on rock | `msg.water.noGroundwater` → "No groundwater under rock." |
| Intake within 200 m downstream of an outfall | allowed with warning `msg.water.dirtySource` → "This water is dirty: people may get sick." |
| standard placement rules | see [buildings](buildings.md) |

## 4. Edge cases
- Lake filled by terrain tool: intake becomes inactive, warning.
- Drought weather: −30 % output of intakes and wells — **Tough only** (approved 2026-11-17).
- Deal sells water capacity to neighbours (reserved).

## 5. Controls & UI
Utilities → Water tab; Water layer ("114 (73K m³/day) — enough for everyone").

## 6. Feedback
Drop badge on every building with no water; feed note when a finished building waits for water; counted in the one
HUD counter shared with power and sewage (`power.md` §6), which must fit at 375 px.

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
- Given a building placed with no water source, Then it is built normally and sits inactive: population, jobs and tax stay 0.
- Given supply reaches it, Then it turns active by itself and its badge and the HUD count clear.
- Given a half-built site whose water is cut, Then construction still finishes and it waits inactive.
- Given intake downstream of an outfall, Then warning and sickness rises.
- Given a well on rock, Then `msg.water.noGroundwater`; given an intake away from water, Then `msg.water.needsWater`.
- Per variant and lifecycle transition, one test; undo test.

## 18. Documentation & sign-off
Status approved. Owner sign-off ☑ 2026-11-17, as written: the source table is the approved starting balance,
drought is Tough-only, and water is needed to **operate**, never to build (§1, §20a).

## 19. Variants

| Source | Cost | Output K m³/day | Upkeep/day | Radius tiles | Needs | Unlock |
| --- | --- | --- | --- | --- | --- | --- |
| Water tower | 3,500 | 12 | 20 (was 30; changed 2026-12-28) | 16 | — | start |
| Artesian well | 7,000 | 20 | 50 | 12 | groundwater | 1,000 res |
| Water intake | 6,500 | 40 | 60 | 20 | river/lake | 1,000 res |
| Waterworks | 26,000 | 200 (was 100; changed 2026-12-28) | 240 (was 200) | 24 | river/lake | 6,000 res |

Every value in this table is **approved as a starting value** (owner, 2026-11-17) and lives in `water.json`.
Groundwater for a well means **any cell that is not rock** (approved 2026-11-17).

## 20. Lifecycle
Same states as [power](power.md) sources: Placed → Constructing → Running → (Reduced by drought / Dirty) → Worn → Ruin/Off.

| From | To | Condition |
| --- | --- | --- |
| Running | Dirty | outfall upstream within 200 m |
| Dirty | Running | outfall removed or treatment plant used |
| Running | Off | switched off |

### 20a. Building supply state

A building follows the same Active / Inactive rule as `power.md` §20a: no water means the building works not at all
(no residents, no jobs, no tax), it shows a badge, it is counted in the one HUD counter, and it turns active by
itself when supply arrives. A missing water supply never blocks a build, pauses a site or deletes a building.

## 21. Combinations & conversions
Intake + upstream treatment plant = clean. Tower can be upgraded to a larger tower (+50 %, approved 2026-11-17;
the upgrade itself is Phase 13 catalogue work, not Phase 4).

## Out of scope
Desalination.

## Open questions
None open — answered by the owner on 2026-11-17:
1. ~~Drought in Tough only?~~ — **Yes.** Drought hits Tough only; Classic and Sandbox see no drought output loss.

## Settled 2026-11-17 — a plant needs a street beside it

A utility building works only when a street runs within one tile of any of its cells. A plant built on open
ground finishes normally, then reads **waiting for a road** and serves nothing until a street arrives; it is
never removed, and it starts working by itself the moment the street is there. The game says so twice: a feed
note when a plant finishes with no road, and a line in the Utilities panel counting how many plants are waiting.
Owner decision 2026-11-17 (DECISIONS 2026-11-17 build choices, row 5).
