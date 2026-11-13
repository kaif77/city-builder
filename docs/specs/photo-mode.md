# Photo Mode

Status: draft · Phase: 15 · Owner sign-off: ☐ · Related: [graphics-settings](graphics-settings.md), [hud-toolbar](hud-toolbar.md)

## 1. Purpose
Take beautiful screenshots of your city without the interface.

## 2. Core functionality
- Enter via button or key; hides UI; free camera; slow camera (50/25/10 %); depth of field, colour filters, time-of-day override; save PNG (up to 2× resolution).
- H hides UI in normal play too.

## 3. Validation
Not applicable.

## 4. Edge cases
Saving on phones: share sheet or download. Time override does not affect the simulation.

## 5. Controls & UI
Overlay panel; P key (PROPOSED, P is pause in normal play: use F12) → final key TBD.

## 6. Feedback
Shutter flash and sound.

## 7. Effects on other systems
None (simulation paused while in photo mode).

## 8. Game balance
Not applicable.

## 9. Game modes
All.

## 10. Data & saving
Not saved.

## 11. Undo/redo
Not applicable.

## 12. Performance
2× capture may take 1–2 s; show spinner.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
Translated.

## 15. Stability & errors
Capture failure → message, no crash.

## 16. Art & assets
Filter LUTs (original).

## 17. Testing
- Given photo mode, Then UI hidden and sim paused; Given save, Then a PNG with no UI.
- Per filter (variants), Given it, Then it applies.

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐.

## 19. Variants

| Filter | Effect |
| --- | --- |
| Warm | warmer tones |
| Cool | cooler tones |
| Film | grain + vignette |
| Mono | black and white |
| Tilt-shift | miniature blur |

## 20. Lifecycle
Play → Photo → Play.

| From | To | Condition |
| --- | --- | --- |
| Play | Photo | key/button |

## 21. Combinations & conversions
Not applicable.

## Out of scope
Video recording.

## Open questions
1. Photo mode key (P is taken by pause).
