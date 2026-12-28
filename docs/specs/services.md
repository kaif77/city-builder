# Services (shared rules)

Status: approved (owner, 2026-11-17, as written) · Phase: 6 · Owner sign-off: ☑ 2026-11-17 · Related: [education](education.md), [health](health.md), [police](police.md), [fire](fire.md), [deathcare](deathcare.md), [parks](parks.md), [budget-taxes](budget-taxes.md)

## 1. Purpose
Shared rules for all public service buildings: how they cover the city, how capacity and staff work, how they are funded, extended or switched off. Each service's own spec adds its specifics.

## 2. Core functionality

**Changed 2026-12-28 (play-test 20k, owner's answers):** services count residents only, never workers. Each home takes one place per service, in the nearest building with room, so covered + not covered is the population. A cemetery covers 10,000 people and a crematorium 30,000 (`covers`); plots and cremations a day are separate numbers.
- **Approved 2026-12-28, not built yet:** a City needs list; a missing necessary building slowly lowers approval. Rules: `docs/DECISIONS.md`, "City needs: people ask for the necessary buildings".
- Each service building: `peopleServed` (capacity), `reachMeters`, `reachMode` (`road` = drive time, `foot` = walking distance, `radius` = straight line), `staff`, `upkeep`, `vehicles`.
- Coverage: a home is covered if within reach of a building with free capacity; when capacity runs out, the **farthest homes lose coverage first**.
- Load % = served ÷ capacity; staff shortage reduces capacity proportionally.
- Funding (0–100 %) from the budget scales upkeep and effective capacity.
- **Equip extensions** (1–2 per building): +reach %, +capacity, +upkeep.
- **Switch off**: saves upkeep, removes coverage.
- **Parking**: staff and visitor cars need spaces; shortage shown ("N spaces short") and reduces reach by 10 % (PROPOSED).
- Needs road access, power, water to operate.
- Coverage layers per service with "Build …" shortcut.

**Who it would cover (approved by the owner's prompt of 2026-12-29, unreviewed).** While a service building is held over the map, the label
says how many people (schools: pupils of its level) it would serve who have no service now, and how many it would only take over. Their homes
light up: strong yellow for new, pale for already served. When it would serve nobody, or could not open, the label gives the main reason and at
most one more. A building that stands gives the same reasons in its Services row and its card, with a button that opens the place to fix it
(road, power, water, funding). The game never guesses a cause. It is worked out only when the pointer enters a new tile.

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| No road access | allowed, `msg.place.noAccess` → "No road yet. Construction will wait until you build a street to it." |
| Equip beyond 2 | `msg.services.maxEquip` → "This building is fully equipped." |
| Equip without money | `msg.money.notEnough` |
| Standard placement | see [buildings](buildings.md) |

## 4. Edge cases
Switching off the only service of a type: warning `msg.services.lastOne` → "This is your only {service}. Switch it off anyway?" Road cut isolating a station: reach recalculated hourly.

## 5. Controls & UI
Services (`C`) panel with tabs per service; inspector: jobs, serves, reach, parking, cost, upkeep, Switch off, Equip, badges; coverage layers.

## 6. Feedback
Vehicles leave on calls; coverage shading; advisor lines with live numbers.

## 7. Effects on other systems
Approval, land value, building levels, health, crime, fire risk, education levels.

## 8. Game balance
Exploit: one huge station at the centre → road-time reach and capacity force spreading out.

## 9. Game modes
Sandbox free; Tough: upkeep × 1.25.

## 10. Data & saving
`services[{buildingId, equipLevel, switchedOff, funding}]`.

## 11. Undo/redo
Placement undoable until it has served residents for a day; Equip undoable the same hour.

## 12. Performance
Coverage computed with road-time Dijkstra per service type every game hour, cached; ≤ 4 ms total on 384.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
Coverage layers colour + hatching.

## 15. Stability & errors
If routing fails, use straight-line radius fallback and log.

## 16. Art & assets
Each service building recognisable at a glance (cross on clinics, garage doors on fire stations); 3 LODs.

## 17. Testing
- Given capacity 1,000 and 1,500 homes in reach, Then the 500 farthest are uncovered.
- Given funding 50 %, Then capacity × 0.5.
- Given Equip 1, Then reach +9 % and capacity per table.
- Given third Equip, Then `msg.services.maxEquip`.
- Given switch off, Then coverage 0 and upkeep 0; last-one warning shows.
- Per reach mode (variants), coverage uses the right distance.

## 18. Documentation & sign-off
Status approved 2026-11-17 (owner, as written). Owner sign-off ☑ 2026-11-17.

## 19. Variants

| Reach mode | Used by | Distance measure |
| --- | --- | --- |
| road | police, fire, health, deathcare | drive time on roads |
| foot | education, parks | walking distance on roads/paths |
| radius | town hall, post office | straight line |

## 20. Lifecycle

```text
Placed ─▶ Constructing ─▶ Operating ⇄ Overloaded
                            ├─switch off─▶ Off ─switch on─▶ Operating
                            ├─no power/water─▶ Closed ─restored─▶ Operating
                            └─disaster─▶ Ruin
```

| From | To | Condition | People / vehicles |
| --- | --- | --- | --- |
| Operating | Overloaded | load > 100 % | farthest homes uncovered |
| Operating | Off | player | staff idle (still paid 0) |
| Operating | Closed | utilities lost | vehicles return |

## 21. Combinations & conversions
Equip levels convert a building into its larger form; demolition refunds per [bulldoze-undo](bulldoze-undo.md).

## Out of scope
Private services.

## Open questions
1. Parking shortage −10 % reach?
