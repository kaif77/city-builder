# Road Structures: Bridges, Viaducts, Tunnels

Status: tested (Phase 2 slice; Wrecked spans are Phase 10) · Phase: 2 · Owner sign-off: ☑ 2026-11-13 · Related: [roads](roads.md), [junctions](junctions.md), [terrain](terrain.md)

> **Reference check (2026-11-13, research guide section 3g):** approved spec unchanged. Reference observations: level +1 builds an overpass on pillars and level −1 builds a tunnel **even on flat ground** (matches our level-stepper rule); the reference picks the **bridge look by road type and style** (pedestrian bridge for pedestrian streets, rural bridge for dirt roads), while our approved rule picks it by **span**. No span-limit message appeared for a long water-side stretch.
> **Owner decision (2026-11-13): keep our stricter rules.** The reference differences below are kept for information only; the rules in this spec stay as approved.

## 1. Purpose
Let roads cross water, valleys and hills, and pass over or under other roads. They make interesting terrain usable and enable highway interchanges.

## 2. Core functionality
- **Bridge:** created automatically when a road crosses water. Deck height = water level + clearance (`structures.bridge.clearance` = 6 m; 12 m if a navigable channel crosses).
- **Viaduct:** a road drawn above the ground by the level stepper (+5.4 m steps) or where the ground falls away by more than 4 m. Piers every 24 m (`structures.viaduct.pierSpacing`). Automatic ramps at the ends with the type's max grade.
- **Tunnel:** a road drawn below ground level (−5.4 m steps) or offered when a route would exceed max grade through a hill. Portals at both ends; lights inside.
- Over/under passes: a viaduct over a road or a tunnel under one creates no junction.
- Cost and upkeep multipliers per structure (table in aspect 19).

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Bridge span longer than type max | `msg.roads.spanTooLong` → "Too far to bridge here. Find a narrower crossing." |
| Pier would stand on a building | `msg.structures.pierBlocked` → "A pier would hit {name}." |
| Pier in deep water (> 20 m) | `msg.structures.waterTooDeep` → "The water is too deep for piers here." |
| Viaduct too low over a road (< 5 m clearance) | `msg.structures.clearance` → "Not enough clearance over the road below." |
| Viaduct higher than 40 m | `msg.structures.tooHigh` → "That's too high for a viaduct." |
| Tunnel under water | `msg.structures.tunnelWater` → "Tunnels can't go under water in this version." (PROPOSED) |
| Tunnel deeper than 40 m or longer than 1 km | `msg.structures.tunnelLimit` → "That tunnel is too deep or too long." |
| Tunnel portal on a slope steeper than 35 % | `msg.structures.portalSteep` → "The tunnel entrance needs flatter ground." |
| Two structures crossing at the same level | `msg.structures.sameLevel` → "Roads at the same height must meet at a junction." |
| Two structures crossing under one structure's clearance (0.5 m to 6 m apart, so the decks cut through each other) | `msg.structures.bridgeClearance` → "Two decks need {metres} m between them to cross. Raise one of them, or leave a gap." |
| Ramp would not fit before a junction | `msg.structures.rampTooShort` → "Not enough room to ramp down before the junction." |
| Not enough money / locked | standard money and unlock messages |

These apply per variant row in aspect 19.

## 4. Edge cases
- Draining the lake under a bridge: the bridge stays (becomes a viaduct).
- Raising terrain into a viaduct: blocked (roads hold the ground).
- Tunnel portal where a building later wants to grow: lots touching a portal are not zoneable.
- Disaster on a bridge: Wrecked state closes the whole span.
- Junction on a viaduct: allowed between roads at the same level.
- Bridge over a canal created later: canal requires the bridge first ([terrain](terrain.md)).

## 5. Controls & UI
Same as roads. Level stepper −/+ shows current level ("+2 ↑ viaduct", "−1 ↓ tunnel"). Elevation view (Shift+`\`) helps planning. Touch: stepper buttons.

## 6. Feedback
Ghost shows piers, ramps and portals; clearance label in metres; red highlight on conflicts. Build animation: piers rise, then the deck paints across.

## 7. Effects on other systems
Traffic speed unchanged; noise under viaducts lowers land value within 24 m; tunnels have no noise; garbage and service vehicles use them; water traffic (harbour) needs bridge clearance.

## 8. Game balance
Structures cost much more so players use them deliberately. Exploit: viaducts everywhere to avoid buying land — the cost multiplier and upkeep stop this.

## 9. Game modes
Sandbox free; Classic as listed; Tough × 1.25; Scenarios may forbid tunnels.

## 10. Data & saving
Stored on road edges as `levels[]` per segment and `structure: "bridge"|"viaduct"|"tunnel"`, pier positions derived (not saved).

## 11. Undo/redo
One undo step per drawn road including its structures. Undo of a bridge blocked if a building now depends on the road.

## 12. Performance
Piers instanced; tunnel interiors only rendered when the camera is close; 3 LODs for decks.

## 13. Platforms & inputs
As roads.

## 14. Languages & accessibility
Level indicator uses arrows plus text, not colour alone.

## 15. Stability & errors
Invalid geometry (pier inside terrain) is auto-fixed by moving the pier ±4 m, else the road is rejected with `msg.roads.invalidShape`.

## 16. Art & assets
Bridge styles: beam (short), arch (medium), cable-stayed (long) chosen by span; viaduct pier styles per city style; tunnel portals per style. 3 LODs each.

## 17. Testing
- Given a 50 m river and a street, When dragged across, Then a beam bridge is built at cost × 3 on the water tiles.
- Given a 300 m crossing for a street (max 64 m), Then `msg.roads.spanTooLong`.
- Given a pier on a house, Then `msg.structures.pierBlocked`.
- Given water 25 m deep, Then `msg.structures.waterTooDeep`.
- Given a viaduct 4 m above a road, Then `msg.structures.clearance`.
- Given a viaduct at 45 m, Then `msg.structures.tooHigh`.
- Given a tunnel under a lake, Then `msg.structures.tunnelWater`.
- Given a 1.2 km tunnel, Then `msg.structures.tunnelLimit`.
- Given two roads crossing at the same level with "no junction" intent, Then `msg.structures.sameLevel`.
- Given a ramp needing 60 m but only 40 m before a junction, Then `msg.structures.rampTooShort`.
- One test per variant row and per lifecycle transition (aspect 20), including undo.

## 18. Documentation & sign-off
Status **approved** by the owner on 2026-11-13. Not built yet.

## 19. Variants

| Structure | Created by | Max span / length | Height / depth | Cost × | Upkeep × | Noise below | Unlock |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Beam bridge | water ≤ 64 m | 64 m | water + 6 m | 3 | 2 | low | start |
| Arch bridge | water 64–128 m | 128 m | water + 8 m | 3.5 | 2 | low | 1,000 res |
| Cable bridge | water 128–256 m | 256 m | water + 12 m | 4.5 | 2.5 | low | 10,000 res |
| Viaduct | level ≥ +1 or valley | unlimited (piers 24 m) | 5–40 m | 4 | 2.5 | medium | 1,000 res |
| Tunnel | level ≤ −1 or hill | 1 km | −5 to −40 m | 6 | 3 | none | 4,000 res |
| Highway ramp | highway end | — | to 40 m | 2 | 1.5 | medium | with highway |

PROPOSED values in `structures.json`.

## 20. Lifecycle

```text
Preview ─▶ Built ─▶ Worn ─▶ Built (repaired)
             ├─disaster─▶ Wrecked ─repair─▶ Built
             └─bulldoze─▶ removed
```

| From | To | Condition | Blocked by | Effect |
| --- | --- | --- | --- | --- |
| Preview | Built | Valid | aspect 3 | Cost × multiplier |
| Built | Worn | 30 years | — | Upkeep +20 % |
| Built | Wrecked | Earthquake/tornado/meteor | — | Whole span closed; vehicles rerouted |
| Wrecked | Built | Repair | money | 40 % of build cost |
| Built | removed | Bulldoze | — | Refund per road rule |

## 21. Combinations & conversions
- Bridge whose lake is filled → viaduct.
- Viaduct lowered to 0 → normal road (ground must be raised first).
- Tunnel + junction underground: not in v1.
- Road type upgrade on a structure: allowed if the new type's span/grade limits pass.

## Out of scope
Underwater tunnels, opening (bascule) bridges, multi-deck bridges.

## Open questions
1. ~~Tunnels under water~~ — decided 2026-11-13: not in v1 (validation `msg.structures.tunnelWater` stays).
2. ~~Bridge style~~ — decided 2026-11-13: chosen automatically by span.
3. Clearance values (6/8/12 m) OK?
