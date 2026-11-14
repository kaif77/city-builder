# Junctions, Roundabouts & Traffic Control

Status: approved · Phase: 2 · Owner sign-off: ☑ 2026-11-13 · Related: [roads](roads.md), [road-structures](road-structures.md), [traffic](traffic.md)

> **Reference check (2026-11-13):** approved spec unchanged. In the reference the roundabout is a **toggle**: click a junction to make it a roundabout and click it again to turn it back (one size seen, no size picker). Shallow-angle roads were accepted (see [roads](roads.md) REVIEW). Roundabout placement itself could not be completed in the test.
> **Owner decision (2026-11-13): keep our stricter rules.** The reference differences below are kept for information only; the rules in this spec stay as approved.

## 1. Purpose
Where roads meet, the game builds a correct junction automatically: kerbs, crosswalks, markings and right of way. Players can upgrade busy junctions to roundabouts or add signals to keep traffic flowing.

## 2. Core functionality
- Auto junction when a road snaps to another road's side or end (T, cross, Y, up to 6 arms).
- Right of way by road rank (`junctions.rank`): highway > avenue > four-lane > boulevard > street > one-way > pedestrian. Lower rank gets a give-way sign.
- Crosswalks on every arm except highways; pedestrian streets get raised crossings.
- Roundabout tool: click a junction to convert; sizes mini (radius 8 m), medium (16 m), large (28 m). Entry give-way rule.
  - **OWNER DECISION 2026-11-15 (replaces the three sizes):** 2 sizes — small (radius 16 m) and large (28 m), PROPOSED — and 3 centre islands: grass, tree, fountain (our own designs). Clicking an existing roundabout offers "remove roundabout" (back to a plain junction). Cost per size: PROPOSED, re-derive from the line in aspect "Balance". Step 2.3. See DECISIONS 2026-11-15.
- Traffic control tool: signals (fixed 30 s cycle, PROPOSED), stop signs, give-way signs, no-left-turn.
- Junction geometry computed from arm angles; kerb radius per type.

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Arms meet at < 20° | `msg.roads.angleTooTight` → "Roads meet at too narrow an angle." |
| Junction < 16 m from another | `msg.roads.junctionTooClose` → "Too close to another junction." |
| More than 6 arms | `msg.junctions.tooManyArms` → "Too many roads meet here (6 max)." |
| Roundabout does not fit (buildings or steep ground) | `msg.junctions.roundaboutNoRoom` → "No room for a {size} roundabout here." |
| Roundabout on a highway | `msg.junctions.roundaboutHighway` → "Highways can't have roundabouts." |
| Junction slope > 6 % | `msg.junctions.tooSteep` → "This junction would be too steep. Flatten the ground." |
| Signals on a 2-arm bend | `msg.junctions.notJunction` → "Signals need a junction." |
| Junction on a bridge span | allowed only if the span is ≥ 48 m wide deck (PROPOSED), else `msg.junctions.onBridge` → "Junctions can't sit on this bridge." |

## 4. Edge cases
- Deleting one arm of a cross: becomes a T, signals removed if only 2 arms remain.
- Roundabout arms of different types: entries keep each arm's lanes.
- A junction where a pedestrian street meets a street: crosswalk only, cars cannot enter.
- Undo a roundabout: restores the previous junction and its controls.

## 5. Controls & UI
Roundabout button on the road toolbar, then click a junction; size chosen in the bar. Traffic control tab: pick sign/signal, click a junction or arm. Touch: tap junction, choose from a radial menu.

## 6. Feedback
Hover highlights the junction; ghost roundabout shows the footprint; signals show red/green; traffic layer shows queues.

## 7. Effects on other systems
Traffic capacity and delays ([traffic](traffic.md)); pedestrians cross at crosswalks; noise slightly higher at signals.

## 8. Game balance
Roundabouts: higher capacity than signals for 3–4 arms; signals best for unequal flows. Cost: mini 2,000, medium 4,000, large 7,000 (PROPOSED). Exploit: none known.

## 9. Game modes
Same in all modes; Sandbox free.

## 10. Data & saving
`junctions[{nodeId, kind:"auto"|"roundabout", size?, controls:{armId: "signal"|"stop"|"giveway"|"noLeft"}}]`.

## 11. Undo/redo
Conversions and control changes are single undo steps.

## 12. Performance
Junction meshes cached; recomputed only on change. Signal timing runs in the traffic worker.

## 13. Platforms & inputs
Mouse, keyboard, touch radial menu.

## 14. Languages & accessibility
Signal states use shape + colour on the overlay.

## 15. Stability & errors
If geometry fails, fall back to a plain intersection and log.

## 16. Art & assets
Signs, signals, roundabout centre islands per city style (3 LODs).

## 17. Testing
- Given two streets crossing, Then a 4-arm junction with crosswalks and give-way by rank is built.
- Given a 15° meeting, Then `msg.roads.angleTooTight`.
- Given 7 arms, Then `msg.junctions.tooManyArms`.
- Per roundabout size (variants), Given room, Then converted; Given a building in the footprint, Then `msg.junctions.roundaboutNoRoom`.
- Given a highway junction, When roundabout, Then `msg.junctions.roundaboutHighway`.
- Given a 7 % junction slope, Then `msg.junctions.tooSteep`.
- Per control type, Given a junction, Then the control is placed and traffic obeys it.
- Lifecycle transitions and undo tested per row.

## 18. Documentation & sign-off
Status **approved** by the owner on 2026-11-13. Not built yet.

## 19. Variants

| Variant | Arms | Footprint | Capacity effect | Cost | Unlock |
| --- | --- | --- | --- | --- | --- |
| Auto T / cross / Y | 3–6 | road widths | base | included | start |
| Mini roundabout | 3–5 | r 8 m | +20 % | 2,000 | 500 res |
| Medium roundabout | 3–6 | r 16 m | +40 % | 4,000 | 2,000 res |
| Large roundabout | 3–6 | r 28 m | +60 % | 7,000 | 4,000 res |
| Signals | 3–6 | — | balances flows | 800 | 1,000 res |
| Stop sign | per arm | — | −10 % on that arm | 50 | start |
| Give-way sign | per arm | — | −5 % | 50 | start |
| No left turn | per arm | — | removes a conflict | 50 | 1,000 res |

## 20. Lifecycle

```text
Auto junction ─convert─▶ Roundabout ─revert─▶ Auto junction
Auto junction ─add control─▶ Controlled ─remove─▶ Auto junction
any ─arm deleted─▶ re-evaluated (may become plain road)
```

| From | To | Condition | Blocked by |
| --- | --- | --- | --- |
| Auto | Roundabout | Room and slope ok | buildings, slope, highway |
| Roundabout | Auto | Revert / bulldoze island | — |
| Auto | Controlled | Control placed | 2-arm bend |
| any | Plain road | Arms < 3 | — |

## 21. Combinations & conversions
Signals on a roundabout: not allowed. Roundabout with a ramp arm: allowed for large only.

## Out of scope
Custom signal timing editor, turbo roundabouts, interchanges designer (highway ramps cover it).

## Open questions
1. ~~Signal cycle~~ — decided 2026-11-13: fixed 30 s in v1.
2. ~~Roundabout costs~~ — decided 2026-11-13: approved (2,000 / 4,000 / 7,000).
