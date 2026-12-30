# Zoning

Status: approved · Phase: 3 · Owner sign-off: ☑ 2026-11-16 · Related: [buildings](buildings.md), [roads](roads.md), [districts](districts.md), [population-demand](population-demand.md), [power](power.md), [water](water.md)

## 1. Purpose
Zoning tells the city what may grow where: homes, shops, offices or industry. The player paints land along roads; buildings then grow by themselves when there is demand and utilities.

## 2. Core functionality

**Changed 2026-12-29 (owner):** Homes painted with another homes density are rebuilt whether or not power, water or sewage is available, with builders of their own. They stop only for homes demand under
20 %, a high-rise ban, growth paused by the player, or a new plot without a road; the card, the Builders panel and a message say which. Tests: `rebuild.test.ts`.

**Changed 2026-12-28 (play-test 20k, owner's answers):** The panel says what empty zoned land will want in power, water and sewage; a locked density shows its lock; a brush over standing buildings says how many stay and that they are left empty after 7 days. A stroke paints every valid tile and says how many it left out. Painting another homes density over lived-in homes marks them; 10 % of a stroke (at least 1) is rebuilt each night, waiting for demand and supply (`zones.json` → `rebuild`).
- Brushes: rectangle drag, fill (fills an enclosed block), paint (freehand along a road), de-zone.
- Zone cells must touch a road frontage within depth `zoning.maxDepthCells` = 4 cells (32 m).
- Zone types and densities in aspect 19. Each cell stores `{zoneType, density, style}`; style comes from the district pen under it.
- Cells group into **lots** automatically along frontage (1×1 to 4×4; variety from a seed).
- A lot is **waiting** until it has road access and, once Phase 4 exists, power and water; then it may start
  construction when demand for its type is above 0. **Owner decision 2026-11-16:** in Phase 3 the utilities
  are behind a data flag (`zoning.requiresUtilities`, off until Phase 4), so a lot waits for **road access and
  demand only**; the flag is turned on in Phase 4 without a rule rewrite.
  **CORRECTED 2026-11-17 (owner):** utilities are needed to **operate**, never to build. A lot therefore never
  waits for power, water or sewage; its building finishes and only then sits inactive until supply arrives
  ([power](../specs/power.md) §20a). Road access and demand are the only conditions on a lot.
- When the conditions hold, lots start a few at a time (owner request 2026-12-28; see [buildings](buildings.md) §2).
- Painting cost: `zoning.costPerCell` = 0 in v1 (PROPOSED: zoning is free; buildings pay for themselves).
- Live counter: "Zone: 12 tiles · Homes · European".

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| No road within 4 cells | `msg.zoning.noRoad` → "Zones need a road next to them." (cells stay unpainted) |
| On water | `msg.zoning.water` → "You can't zone on water." |
| Slope > 35 % | `msg.zoning.tooSteep` → "Too steep to build here." |
| Over existing buildings | **painted, never skipped**: every brush writes a building's cells, which is how the building becomes "wrong zone" (§21; owner decision 2026-11-16) |
| Over roads / structures / tunnel portals | skipped silently |
| Locked density | `msg.lock.population` → "Unlocks at {n} residents." |
| Outside map | clipped |
| Heritage-protected lot | `msg.place.protected` → "{name} is protected." |

## 4. Edge cases
- Re-zoning a cell with a building of another type: the building keeps running until it is abandoned or bulldozed; it is marked "wrong zone" and will not upgrade (PROPOSED). **Painting is how the mark is made**, so every brush (rectangle, fill, paint) writes a building's cells; only roads, scenery and water stop a brush.
- **Approved and built 2026-12-28:** homes painted with another homes density are rebuilt in place, a few a day, and are not abandoned. Rules: `docs/DECISIONS.md`, "Rezoning lived-in homes rebuilds them in place".
- De-zoning a waiting lot: lot removed instantly.
- De-zoning under a building: building becomes "unzoned" and is abandoned after 7 days (PROPOSED) unless re-zoned.
- Road removed later: zone remains but lots lose access → waiting with a warning.
- Painting across two districts: each cell takes its own district's style.

## 5. Controls & UI
Zones button or `Z`; cards for each zone type + De-zone; brush mode buttons (rectangle, fill, paint). LMB drag to paint; RMB/Esc to stop. Touch: drag + "Apply". Hint strip: "Homes, shops, factories and offices grow on their own in your pen's style."

## 6. Feedback
Coloured cell overlay per type (with pattern for colour-blind mode), shown only while the Zones panel is open or a zone brush is held (owner, 2026-12-29), lightning/drop icons on waiting lots, feed posts: "The new lots have no power or water", advisor praise for first zone.

## 7. Effects on other systems
Demand ([population-demand](population-demand.md)), building growth ([buildings](buildings.md)), land value, traffic generation, utilities demand.

## 8. Game balance
Free zoning keeps early game simple. Exploit: zoning huge areas to pin demand — demand uses built buildings, not zoned cells; waiting lots decay to unzoned after 60 days without growth (PROPOSED).

## 9. Game modes
Same in all; Scenarios may lock types.

## 10. Data & saving
`zones: Uint8Array size² (type<<4 | density)`, `lots[{id, cells[], frontageEdgeId, state}]`.

## 11. Undo/redo
Each brush stroke is one undo step. Undo blocked for cells where construction has started.

## 12. Performance
Overlay drawn as one texture; lot splitting in the worker; ≤ 2 ms per stroke frame on 384.

## 13. Platforms & inputs
Mouse, touch; keyboard shortcuts for brush modes (`R` rectangle, `F` fill).

## 14. Languages & accessibility
Colour + pattern per zone type; labels translated.

## 15. Stability & errors
Lot generation failure leaves cells zoned but lotless; next tick retries.

## 16. Art & assets
Overlay patterns; icons per zone type. No 3D assets.

## 17. Testing
- Given a street, When homes are painted 3 cells deep, Then lots form and wait for utilities.
- Given cells 6 deep, Then only 4 deep are zoned.
- Given no road, Then `msg.zoning.noRoad`.
- Given water, Then `msg.zoning.water`; Given 40 % slope, Then `msg.zoning.tooSteep`.
- Per variant (each zone type × density), Given power+water+demand, Then a building of that type and density starts.
- Given a building, When any brush (rectangle, fill, paint) is drawn over its cells, Then those cells are painted and the building is marked "wrong zone"; When its own type and density are painted back, Then the mark goes.
- Given a locked density, Then `msg.lock.population`.
- Lifecycle: test each transition; undo blocked after construction starts.

## 18. Documentation & sign-off
Status approved. Owner sign-off ☑ 2026-11-16, as written: zoning is free in v1, an idle lot decays to
unzoned after 60 days, a building on a re-zoned cell is marked "wrong zone" and abandoned after 7 days,
and the unlock thresholds and the 4-cell depth stay as written. The utility requirement is behind
`zoning.requiresUtilities`, off in Phase 3.

## 19. Variants

| Zone | Densities | Typical buildings | Needs | Noise | Unlock |
| --- | --- | --- | --- | --- | --- |
| Homes | low / medium / high | houses / townhouses & walk-ups / apartment blocks & towers | road, power, water | — | low: start; medium: 500 res; high: 4,000 res |
| Shops | low / medium / high | corner shops / shopping parades / malls & department stores | road, power, water, customers | low | low: start; medium: 1,000 res; high: 4,000 res |
| Offices | low / medium / high | studio offices / office blocks / office towers | road, power, water, educated workers | low | low: 1,000 res; medium: 4,000 res; high: 10,000 res |
| Industry | low / medium / high | workshops / factories / large plants | road, power, water, workers | high | low: start; medium: 1,000 res; high: 4,000 res |
| De-zone | — | — | — | — | start |

**Owner decision (2026-11-13):** every zone type has **3 densities** (low / medium / high). Specialised industry (farming, forestry, ore, oil) is a separate option on industry zones that sit on a matching resource; see [industry-trade](industry-trade.md).

## 20. Lifecycle

```text
Unzoned ─paint─▶ Zoned ─lot formed─▶ Waiting ─utilities+demand─▶ Constructing ─▶ Built (see buildings)
   ▲                                     │
   └──────────── de-zone / 60 days idle ─┘
```

| From | To | Condition | Blocked by |
| --- | --- | --- | --- |
| Unzoned | Zoned | Paint | water, slope, no road |
| Zoned | Waiting | Lot formed | — |
| Waiting | Constructing | Road + power + water + demand > 0 (Phase 3: road + demand, utilities behind the flag) | missing utility (icon) |
| Waiting | Unzoned | De-zone or 60 days idle | — |

## 21. Combinations & conversions
Painting a different zone over a zoned cell replaces it (no building) or marks the building "wrong zone" (with building). **A zone brush paints the cells under a building** — a Fill over a block marks every building standing in that block — and a building stops being "wrong zone" once every one of its cells carries its own type and density again. Shops + homes mixed lots: not in v1 (mixed-use buildings exist as catalogue items).

## Out of scope
Mixed-use zoning, zone height limits per cell (handled by policies).

## Open questions
None open — answered by the owner on 2026-11-16: zoning is **free**, idle lots decay after **60 days**, and a
"wrong zone" building is abandoned after **7 days** unless re-zoned.
