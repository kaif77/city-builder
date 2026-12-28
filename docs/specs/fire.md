# Fire & Firefighting

Status: approved (owner, 2026-11-17, as written) · Phase: 6 (service), 10 (spread) · Owner sign-off: ☑ 2026-11-17 · Related: [services](services.md), [disasters](disasters.md)

## 1. Purpose
Buildings can catch fire; fire stations put fires out. Without coverage fires spread to neighbours. Shared rules: [services](services.md).

## 2. Core functionality
- **Approved 2026-12-28, not built yet:** risk rises with building level, and a fire station within about 1 km halves it and stops spread. Rules: `docs/DECISIONS.md`, "Growing cities need more care".
- Fire risk per building per day (`balance.json → fire.baseRisk` 0.0005, × 3 abandoned, × 2 industry).
- Burning: building stops working; each game hour neighbours within 8 m catch fire with chance `fire.spreadChance` = 30 % × (1 − coverage) (PROPOSED).
- Engines dispatched by road; time to arrive = road time; fire out after `fire.extinguishMinutes` = 15 on arrival.
- Burnt building after 3 hours unextinguished → ruin.
- Needs water network for hydrants (no water → extinguish time × 2).

## 3. Validation
Standard placement; disaster Fire tool: "Already burning: {name}" guard (`msg.fire.alreadyBurning`).

## 4. Edge cases
Fire during a storm: spread −50 %. No road to the fire: engines can't reach → spread continues.

## 5. Controls & UI
Services → Fire; Firefighters layer; disaster Fire tool.

## 6. Feedback
Flames, smoke, engines with sirens, feed alert with Show.

## 7. Effects on other systems
Ruins, population, approval, insurance cost (none in v1).

## 8. Game balance
Coverage strongly reduces losses.

## 9. Game modes
Sandbox: no random fires; Tough: risk × 1.5.

## 10. Data & saving
`fires[{buildingId, startedMin}]`.

## 11. Undo/redo
Not applicable for fires (events); placement as services.

## 12. Performance
≤ 50 simultaneous fires simulated; visuals pooled.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
Alerts with text + icon.

## 15. Stability & errors
Fire state cleared if building missing.

## 16. Art & assets
Stations, engines, flame/smoke effects; 3 LODs.

## 17. Testing
- Given coverage 100 %, Then a fire ends within 15 min after arrival, no spread.
- Given coverage 0 %, Then neighbours ignite at 30 %/hour.
- Given 3 hours burning, Then ruin.
- Given no water, Then extinguish × 2.
- Given re-ignite, Then `msg.fire.alreadyBurning`.
- Per variant capacity/reach.

## 18. Documentation & sign-off
Status approved 2026-11-17 (owner, as written). Owner sign-off ☑ 2026-11-17.

## 19. Variants

| Building | Engines | Covers residents | Reach | Cost | Upkeep | Unlock |
| --- | --- | --- | --- | --- | --- | --- |
| Volunteer fire house | 3 | 20,000 | 1 km | 5,000 | 50 | start |
| Fire station | 8 | 80,000 | 2 km | 10,000 | 120 | 1,000 res |
| Fire HQ with tower | 14 | 160,000 | 3 km | 25,000 | 260 | 6,000 res |

## 20. Lifecycle

```text
Normal ─ignite─▶ Burning ─engines arrive + 15 min─▶ Damaged (repairs 1 day) ─▶ Normal
                     └─3 h unextinguished─▶ Ruin
```

| From | To | Condition | People |
| --- | --- | --- | --- |
| Normal | Burning | risk roll or disaster | residents evacuate |
| Burning | Damaged | extinguished | return after 1 day |
| Burning | Ruin | 3 h | residents leave |

## 21. Combinations & conversions
Earthquake causes secondary fires ([disasters](disasters.md)).

## Out of scope
Forest fires.

## Open questions
1. Spread chance 30 %/hour?
