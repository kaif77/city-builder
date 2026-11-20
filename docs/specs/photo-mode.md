# Photo Mode

Status: approved 2026-11-19 (owner: all recommended) · Phase: 15A · Owner sign-off: ☑ · Related: [graphics-settings](graphics-settings.md), [hud-toolbar](hud-toolbar.md)

## 1. Purpose
Take beautiful screenshots of your city without the interface.

## 2. Core functionality
- Enter via button or **Shift+P**; hides UI; free camera; slow camera (50/25/10 %); five colour filters; time-of-day override; save PNG (**2× on desktop only**). Depth of field is not in v1 (it needs a post-processing pass).
- H hides UI in normal play too.

## 3. Validation
Not applicable.

## 4. Edge cases
Saving on phones: share sheet or download. Time override does not affect the simulation.

## 5. Controls & UI
Overlay panel; **Shift+P** key (P is pause and F12 is the browser's devtools).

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

**Answers (2026-11-19, owner: all recommended):** key **Shift+P**; **no depth of field in v1** and no LUT assets —
the five filters are a canvas tint; **2× capture on desktop only**, 1× on phones; saving is a **PNG download** (the
share sheet comes later). §2's "H hides UI in normal play" is already true (`hotkeys.json → system.hideUi`). There
is still no free camera or post-processing pass (questions #21–#23).

## 19. Variants

| Filter | Effect |
| --- | --- |
| Warm | warmer tones |
| Cool | cooler tones |
| Film | grain + vignette |
| Mono | black and white |
| Tilt-shift | miniature blur (canvas blur, not a depth-of-field pass) |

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

**Built 2026-11-20:** Shift+P (`system.photo`, remappable) enters photo mode: the HUD hides, the clock stops, the
camera takes 100/50/25/10 % speed, the five filters plus Normal come from `src/data/photo.json`, the time-of-day
slider changes the light only, and **Save picture** downloads a PNG (2× on a desktop, 1× on a phone) with a shutter
flash and sound. Filters are a canvas tint — no LUT files, no depth of field, as approved. **H** hides the interface in
normal play too. Not built: the share sheet (approved as later). Tests: `src/render/photoFilter.test.ts` (9),
`src/ui/PhotoMode.test.tsx` (4), `tests/e2e/phase15a.spec.ts` (1 photo case).
