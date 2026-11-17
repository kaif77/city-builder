# Outbreak Mode

Status: draft · Phase: after v1 (backlog) · Owner sign-off: ☐ · Related: [walk-mode](walk-mode.md), [game-modes](game-modes.md)

**Owner decision (2026-11-13):** outbreak mode is **not in v1**. Keep this spec for a later free update; do not build it in Phase 15.

**Owner instruction (2026-11-17):** "i dont wont zombie for mvp exlcude it" — outbreak mode is **excluded from the MVP**. This reaffirms the 2026-11-13 decision: do not build it in any MVP phase (Phase 15 included); keep the spec as a draft only.

## 1. Purpose
An optional cartoon (not gory) survival game inside your own city: survive waves of original "shamblers" for N nights. The city keeps its buildings when you leave.

## 2. Core functionality
- Enter from a menu with a confirm; the city is copied into an outbreak session (no changes to the real save).
- Waves grow each night; police and fire stations are safe zones; survive `outbreak.nightsToWin` = 5 (PROPOSED).
- Player character from walk mode; simple non-lethal tools (foam launcher, barricades).

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| City with < 500 residents | `msg.outbreak.tooSmall` → "Your city needs 500 residents for an outbreak." |
| Turned off in settings | button hidden |

## 4. Edge cases
Quit mid-session: real city unchanged. Loss: summary screen, return.

## 5. Controls & UI
Walk controls + tool keys 1–3; night counter.

## 6. Feedback
Cartoon visuals, comic sounds; content rating note in settings.

## 7. Effects on other systems
None on the real city (session copy).

## 8. Game balance
Difficulty presets Easy/Normal.

## 9. Game modes
Separate mode; switchable off globally.

## 10. Data & saving
Best nights survived saved to profile only.

## 11. Undo/redo
Not applicable.

## 12. Performance
≤ 200 creatures, pooled.

## 13. Platforms & inputs
Keyboard/mouse, touch, gamepad.

## 14. Languages & accessibility
Content warning text; can be disabled.

## 15. Stability & errors
Session crash → return to city, real save untouched.

## 16. Art & assets
Original creature and survivor designs (no film/game characters); 3 LODs.

## 17. Testing
- Given 400 residents, Then `msg.outbreak.tooSmall`.
- Given a session, When quit, Then the real save is byte-identical.
- Given 5 nights survived, Then win screen.
- Given setting off, Then button hidden.

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐.

## 19. Variants

| Preset | Wave size | Nights |
| --- | --- | --- |
| Easy | small | 3 |
| Normal | medium | 5 |

## 20. Lifecycle
City → Outbreak (night 1…N) → Win/Lose → City.

| From | To | Condition |
| --- | --- | --- |
| Night n | Night n+1 | survived |
| any night | Lose | caught |

## 21. Combinations & conversions
Not applicable.

## Out of scope
Online co-op outbreak.

## Open questions
1. ~~Keep for v1?~~ — decided 2026-11-13: moved to after v1.
