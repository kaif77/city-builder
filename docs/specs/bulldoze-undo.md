# Bulldoze & Undo

Status: tested (Phase 2 slice: roads, drag boxes, roundabout refunds, undo) · Phase: 0 (undo bus), 2 (roads), 3 (buildings) · Owner sign-off: ☑ 2026-11-13 · Related: [roads](roads.md), [buildings](buildings.md), [hud-toolbar](hud-toolbar.md)

## 1. Purpose
Remove things and take back mistakes safely, with clear refund rules.

## 2. Core functionality

**Changed 2026-12-28 (play-test 20k, owner's answers):** A box takes every building it touches after one question with the count, the people and the refund. Roads in it stay unless ticked. A road click straight after a building asks once. One undo step.
- **Command log:** every player action is a command with `do`/`undo` and recorded money; undo stack 100 steps (`undo.maxSteps`), cleared on load.
- **Bulldoze (B):** click or drag-box; hover label names the target and refund ("Refund {n}" or "No refund: you didn't build it; the lot stays empty until tomorrow").
- Refund rules (`bulldoze.json`): placed by player same game day 100 %; later 50 %; grown buildings 0 %; roads per [roads](roads.md).
- No confirm for single items; confirm for drag-box over > 10 items or any service/landmark.

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Heritage-protected | `msg.place.protected` → "{name} is protected." |
| Ruin/active disaster area | allowed (clears ruin) |
| Undo after something depends on it | `msg.undo.blockedByLater` → "Can't undo: something was built here since." |
| Undo with nothing to undo | button disabled |

## 4. Edge cases
Bulldozing a power plant: dependants lose power (warning icons). Bulldozing a building with people: they leave over 1 day. Undo of bulldoze restores the building and its residents if within 1 game hour (PROPOSED).

## 5. Controls & UI
Bulldoze button/B; drag-box; Ctrl+Z / Ctrl+Y; undo/redo buttons.

## 6. Feedback
Crumble animation and dust (never instant disappear); refund toast.

## 7. Effects on other systems
Everything that depends on the removed thing.

## 8. Game balance
Refund rules stop build/demolish money farming.

## 9. Game modes
Sandbox: always 100 % (money ∞ anyway).

## 10. Data & saving
Undo stack not saved.

## 11. Undo/redo
This feature.

## 12. Performance
Drag-box over 500 items ≤ 100 ms.

## 13. Platforms & inputs
Touch: tap to select, Bulldoze button to confirm.

## 14. Languages & accessibility
Labels translated.

## 15. Stability & errors
Failed undo leaves state unchanged and shows a message.

## 16. Art & assets
Crumble effect, dust.

## 17. Testing
- Per refund row (variants), Given that case, Then the refund matches.
- Given heritage, Then `msg.place.protected`.
- Given a dependant built later, When undo, Then `msg.undo.blockedByLater`.
- Given 101 actions, Then only the last 100 can be undone.
- Given drag-box over 11 items, Then confirm appears.

## 18. Documentation & sign-off
Status **approved** by the owner on 2026-11-13. The Phase 0 undo bus, refund rules and preview/validation are built and tested on 2026-11-14; the full bulldoze tool arrives in Phase 3.

> **Roads built early (Phase 2 slice, 2026-11-15, Freebuff):** a click on a road tile now removes that
tile's road — an end tile shortens the road, a middle tile splits it, a junction tile trims every arm.
The refund is the roads rule (aspect 19's "Road" row): full price of the removed stretch the same game
day, 50 % later, nothing in Sandbox. The hover label names the road and the refund. **Not yet:** the
drag-box over roads (the confirm-over-10 rule), street furniture on the removed stretch, and refunding a
roundabout's own price through the bulldozer (the roundabout tool's "click again" removes it).
Notes: `docs/reviews/bulldoze-roads-for-claude-review.md`.

> **Curves and leftovers (owner, 2026-12-30):** a curved road is cut only where the player clicks, whichever way it
was drawn: what is left stays on the old line, and the refund is for the length along the curve. A piece that would be
left only inside another road of the same junction goes too, and is refunded. No tile that was not road becomes road.

## 19. Variants

| Target | Refund | Confirm |
| --- | --- | --- |
| Player-placed, same day | 100 % | no |
| Player-placed, later | 50 % | no |
| Grown building | 0 % | no |
| Service / landmark | 50 % | yes |
| Road | per roads spec | no |
| Ruin | — (costs clear price) | no |

## 20. Lifecycle
Command: Done → Undone → Redone; dropped when the stack exceeds 100 or after load.

| From | To | Condition |
| --- | --- | --- |
| Done | Undone | Ctrl+Z, no dependants |
| Undone | Redone | Ctrl+Y, still valid |

## 21. Combinations & conversions
A new action after undo clears the redo stack.

## Out of scope
History browser.

## Open questions
1. ~~Undo bulldoze~~ — decided 2026-11-13: yes, building and residents restored if undone within 1 game hour.
2. ~~Refund rules~~ — approved 2026-11-13: 100 % same day, 50 % later, 0 % for grown buildings.
