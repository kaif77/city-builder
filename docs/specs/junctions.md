# Junctions, Roundabouts & Traffic Control

Status: tested (Phase 2 slice; traffic control and signals are Phase 11) · Phase: 2 · Owner sign-off: ☑ 2026-11-13 · Related: [roads](roads.md), [road-structures](road-structures.md), [traffic](traffic.md)

> **Built in piece C-2.3 (2026-11-15, Freebuff):** auto junctions (T, Y, cross, up to 6 arms), the 20° angle rule,
the 16 m spacing rule, splitting a road where a new one crosses or ends on its side, and roundabouts in two sizes
with three islands (convert on click, click again to remove). Written up in `docs/reviews/c-2.3-for-claude-review.md`.
**Not built here:** traffic control (signals, signs, no-left-turn — aspect 5, Phase 11), the island and
junction-surface art (F-2.3), and junction-on-a-bridge (C-2.4).
**Crosswalk paint is built** (F-2.3 + C-2.6b): every non-highway arm of a plain junction and of a
roundabout gets a zebra, placed outside the other arms' asphalt and outside a roundabout's ring.
**Not enforced (REVIEW):** `msg.junctions.onBridge` — crossing roads on a bridge deck builds a
junction like any other; the rule is left to Phase 11 traffic.

> **Reference check (2026-11-13):** approved spec unchanged. In the reference the roundabout is a **toggle**: click a junction to make it a roundabout and click it again to turn it back (one size seen, no size picker). Shallow-angle roads were accepted (see [roads](roads.md) REVIEW). Roundabout placement itself could not be completed in the test.
> **Owner decision (2026-11-13): keep our stricter rules.** The reference differences below are kept for information only; the rules in this spec stay as approved.

## 1. Purpose
Where roads meet, the game builds a correct junction automatically: kerbs, crosswalks, markings and right of way. Players can upgrade busy junctions to roundabouts or add signals to keep traffic flowing.

## 2. Core functionality
- Auto junction when a road snaps to another road's side or end (T, cross, Y, up to 6 arms).
- Right of way by road rank (`junctions.rank`): highway > avenue > four-lane > boulevard > street > one-way > pedestrian. Lower rank gets a give-way sign.
- Crosswalks on every arm except highways; pedestrian streets get raised crossings.
- Tight junctions (owner, 2026-12-30): where two roads leave closer together than 75° (PROPOSED, `tightArmAngleDeg`), no street lamp or street tree stands on the asphalt of either. Where a wide road already narrows, its crosswalk and stop line keep inside the kerb. An arm with no room for a crosswalk has none.
- Roundabout tool: click a junction to convert; sizes mini (radius 8 m), medium (16 m), large (28 m). Entry give-way rule.
  - **OWNER DECISION 2026-11-15 (replaces the three sizes):** 2 sizes — small (radius 16 m) and large (28 m), PROPOSED — and 3 centre islands: grass, tree, fountain (our own designs). Clicking an existing roundabout offers "remove roundabout" (back to a plain junction). Cost per size: PROPOSED, re-derive from the line in aspect "Balance". Step 2.3. See DECISIONS 2026-11-15.
- Traffic control tool: signals (fixed 30 s cycle, PROPOSED), stop signs, give-way signs, no-left-turn.
- Junction geometry computed from arm angles; kerb radius per type.

## 3. Validation

> **OWNER DECISION 2026-12-27:** a crossing that breaks one of the first two rows is first bent into **one shared junction**
> (roads.md §17). It is refused only when no bend passes all the rules.

| Blocked case | Message key → English |
| --- | --- |
| Arms meet at < 20°, and no bend can fix it | `msg.roads.angleTooTight` → "Roads meet at too narrow an angle." |
| Junction < 16 m from another, and no bend can fix it | `msg.roads.junctionTooClose` → "Too close to another junction." |
| More than 6 arms | `msg.junctions.tooManyArms` → "Too many roads meet here (6 max)." |
| Roundabout does not fit (buildings or steep ground) | `msg.junctions.roundaboutNoRoom` → "No room for a {size} roundabout here." |
| Roundabout on a highway | `msg.junctions.roundaboutHighway` → "Highways can't have roundabouts." |
| Junction slope > 6 % | `msg.junctions.tooSteep` → "This junction would be too steep. Flatten the ground." |

> **J-03 decided in C-2.3 (2026-11-15, Freebuff under the hand-off rule; Claude review pending):** a **plain**
> junction **inherits its road's grade check** instead of a rule of its own. A street may legally be built on 10 %,
> so a junction on it is allowed; otherwise a legal road could contain a junction the game would refuse, and a
> terrain edit could strand a junction that was fine when it was made. The 6 % rule is applied to **roundabouts**
> only (`roundaboutMaxSlopePercent` in `src/data/junctions.json`), because a roundabout needs a flat engineered
> area; the message there is `msg.junctions.roundaboutSteep`. The `msg.junctions.tooSteep` row above is therefore
> not used in Phase 2 — kept for the traffic-control piece and for bridges.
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

> **Built 2026-12-28:** lights stand at the kerb of each signalled arm and change on the 30 s cycle (green, 2.5 s amber,
> 1.5 s all red, PROPOSED); red is on top, green at the bottom, so shape and colour both tell. Cars stop, queue and take
> turns (`src/engine/laneNet.ts`, `vehicles.ts`). Stop and give-way signs are obeyed but **not drawn yet**.

## 7. Effects on other systems
Traffic capacity and delays ([traffic](traffic.md)); pedestrians cross at crosswalks; noise slightly higher at signals.

## 8. Game balance
Roundabouts: higher capacity than signals for 3–4 arms; signals best for unequal flows. Cost: **small 4,000, large 7,000** (PROPOSED). Unlock: **small 2,000 residents, large 4,000** (PROPOSED).

> **Owner decision 2026-11-15 replaces the three sizes with two.** The old mini / medium / large line (2,000 /
> 4,000 / 7,000) is superseded: our **small** roundabout takes the old medium price and footprint (r 16 m), our
> **large** keeps the old large one (r 28 m). The numbers live in `src/data/junctions.json` under `roundabouts`
> and stay **PROPOSED** until the owner sees them in play. Exploit: none known.

## 9. Game modes
Same in all modes; Sandbox free.

## 10. Data & saving
`junctions[{nodeId, kind:"auto"|"roundabout", size?, controls:{armId: "signal"|"stop"|"giveway"|"noLeft"}}]`.

> **Built shape (C-2.3, 2026-11-15):** `junctions[{nodeId, kind:"roundabout", size:"small"|"large", island:"grass"
> "tree"|"fountain", builtCost, builtDay, controls:{}}]`, stored in the save inside the road network
> (`SavedRoadNetwork.junctions`) and only for **roundabouts** — a plain junction is derived from the graph (a node
> with three or more arms) and is never saved, so it cannot go stale after an undo. Save version 2 → 3, migration
> key 2 adds `roads.junctions: []`. `builtCost` / `builtDay` exist so removal can refund the build price.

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
- Per control type, Given a junction, Then the control is placed and traffic obeys it. **(Phase 11 for the obeying; not in C-2.3.)**

> **C-2.3 testing (2026-11-15):** 14 unit tests in `src/engine/junctions.test.ts` (angle rule, spacing rule, arm cap,
> crossing splits the old road, undo of a crossing restores it, cut pieces keep a level road's heights, roundabout
> convert / charge / undo / redo / removal refund same day and later, need-junction, highway arm, ramp on the small
> size, no room, locked, money, save round trip) and 5 browser tests in `tests/e2e/phase2.spec.ts` (T by dragging
> onto a road side, crossing, too close, shallow angle, roundabout lock + build + undo + redo + removal).
- Lifecycle transitions and undo tested per row.

## 18. Documentation & sign-off
Status **approved** by the owner on 2026-11-13. Not built yet.

## 19. Variants

| Variant | Arms | Footprint | Capacity effect | Cost | Unlock |
| --- | --- | --- | --- | --- | --- |
| Auto T / cross / Y | 3–6 | road widths | base | included | start |
| Small roundabout | 3–6 | r 16 m | +40 % | 4,000 | 2,000 res |
| Large roundabout | 3–6 | r 28 m | +60 % | 7,000 | 4,000 res |
| Signals | 3–6 | — | balances flows | 800 | 1,000 res |
| Stop sign | per arm | — | −10 % on that arm | 50 | start |
| Give-way sign | per arm | — | −5 % | 50 | start |
| No left turn | per arm | — | removes a conflict | 50 | 1,000 res |

> **Table rewritten for the two-size decision (2026-11-15, C-2.3).** The old `mini` (r 8 m, +20 %, 2,000, 500 res)
> and `medium` rows are gone; their capacity effects were carried over to `small` and `large`. **J-07:** in v1 both
> sizes accept **3 to 6 arms** and there is no separate `msg.junctions.armsForSize` — the 6-arm cap
> (`msg.junctions.tooManyArms`) covers it. A **ramp** arm is refused on the small size and allowed on the large one
> (`msg.junctions.rampNeedsLarge`), which is aspect 21's line made concrete. All costs and unlocks are **PROPOSED**.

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
