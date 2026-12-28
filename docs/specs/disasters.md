# Disasters

Status: approved (owner, 2026-11-18, as written) · Phase: 10 · Owner sign-off: ☑ 2026-11-18 · Related: [fire](fire.md), [bulldoze-undo](bulldoze-undo.md), [game-modes](game-modes.md), [buildings](buildings.md)

## 1. Purpose
Rare events that test the city: fire, tornado, earthquake, meteor, flood. Players can trigger them manually (Sandbox/test) or face them randomly (Tough). Recovery tools let players rebuild.

## 2. Core functionality
- Manual tool: More → Disasters; pick a disaster; hover label ("{disaster} goes here"); click to start; drag sets a path (tornado); right-click/Esc cancels.
- Random disasters: Classic off by default (setting), Tough on (rate `disasters.randomPerYear`).
- Alert card with Show and Pause.
- Damage: buildings → ruins; streets → wrecked tiles; earthquakes cause secondary fires.
- Aftermath tools: "Clear the rubble" (all ruins at once, cost per ruin), "Repair the streets" (cost per tile), rebuild single ruin by click; some ruins rebuild by themselves over time.
- **Built 2026-12-29 (unreviewed):** "Rebuild" on a ruin's card puts the same building back, empty, at its old level. See [utility-wear.md](utility-wear.md) §21.

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Disasters disabled in this mode/setting | `msg.disasters.off` → "Disasters are turned off for this city." |
| Fire on a building already burning | `msg.fire.alreadyBurning` → "Already burning: {name}." |
| Start outside the map | `msg.place.outside` |
| Clear rubble with no ruins | button disabled "No ruins" |
| Clear/repair without money | `msg.money.notEnough` |

## 4. Edge cases
Disaster during a scenario timer: timer keeps running. Disaster in a heritage district: ruins can be restored "as before" at 50 % cost. Two disasters at once: allowed.

## 5. Controls & UI
Disasters panel cards with live counts and prices; alert cards; Show/Pause.

## 6. Feedback
Animated effects, screen shake (option to disable), sirens, posts, approval dip.

## 7. Effects on other systems
Population, approval (−10 for 3 days), budget (repairs), traffic (closed roads), utilities.

## 8. Game balance
Random disasters rare (≤ 1 per 2 game years in Tough).

## 9. Game modes

| Mode | Manual | Random |
| --- | --- | --- |
| Sandbox | yes | off |
| Classic | yes | off by default |
| Tough | yes | on |
| Scenarios | per scenario | per scenario |

## 10. Data & saving
`ruins[]`, `wreckedTiles[]`, `activeDisasters[]`.

## 11. Undo/redo
Not undoable (events); Sandbox offers "Restore city to before the disaster" within 1 game hour (PROPOSED).

## 12. Performance
Effects pooled; damage computed in one tick.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
Screen-shake toggle; alerts with text.

## 15. Stability & errors
If a disaster fails mid-way, all damage applied so far stays consistent.

## 16. Art & assets
Original effects; ruin models per size; crater decal.

## 17. Testing
- Per disaster (variants), Given a target, Then the listed damage pattern occurs and the alert shows.
- Given earthquake, Then secondary fires start.
- Given Clear the rubble, Then all ruins cleared, cost = ruins × price, toast shown.
- Given disasters off, Then `msg.disasters.off`.
- Given re-ignite, Then `msg.fire.alreadyBurning`.

## 18. Documentation & sign-off
Status approved 2026-11-18 (owner, as written). Owner sign-off ☑ 2026-11-18. Its two open questions are answered in the Phase 10 question list and recorded in `docs/DECISIONS.md`.

## 19. Variants

| Disaster | Targeting | Damage | Extras |
| --- | --- | --- | --- |
| Fire | one building | spreads without coverage | — |
| Tornado | random or dragged path | ruins along a 32 m path | moving alert arrow |
| Earthquake | radius 300 m | ruins, wrecked streets | secondary fires |
| Meteor | point | crater r 40 m, ruins | shadow warns 10 s before |
| Flood | river/coast | buildings in low cells closed 3 days | needs water nearby |

## 20. Lifecycle

```text
Armed ─click─▶ Active ─▶ Aftermath (ruins, wrecked) ─clear/repair/time─▶ Recovered
```

| From | To | Condition |
| --- | --- | --- |
| Armed | Active | click |
| Active | Aftermath | effect ends |
| Aftermath | Recovered | no ruins and no wrecked tiles |

## 21. Combinations & conversions
Ruin → cleared lot → regrows (zoned) or rebuilt (placed).

## Out of scope
Zombie disaster (see [outbreak-mode](outbreak-mode.md)), volcano.

## Open questions
1. Random disasters off in Classic by default?
2. Include floods in v1?
