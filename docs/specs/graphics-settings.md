# Graphics Settings

Status: draft · Phase: 15 · Owner sign-off: ☐ · Related: [performance](performance.md), [accessibility](accessibility.md)

## 1. Purpose
Let the game run well on weak and strong machines.

## 2. Core functionality
- Presets Low / Medium / High / Ultra, auto-picked on first launch from a quick benchmark.
- Individual: shadows, resolution scale (auto, 0.5–2×), outline scale, anti-aliasing (off/2×/4×/8×), distance blur, LOD distance, tree density, particles, show FPS.
- Changes save instantly; "Restore defaults".

## 3. Validation
Not applicable - limited options.

## 4. Edge cases
WebGL context lost: reload renderer, keep city. Preset too high: auto-drop if FPS < 25 for 10 s (with a toast, can disable).

## 5. Controls & UI
Settings → Graphics.

## 6. Feedback
Live preview; FPS counter.

## 7. Effects on other systems
Rendering only.

## 8. Game balance
Not applicable.

## 9. Game modes
Same.

## 10. Data & saving
Preferences.

## 11. Undo/redo
Restore defaults.

## 12. Performance
Presets define the targets in [performance](performance.md).

## 13. Platforms & inputs
Phones default Low.

## 14. Languages & accessibility
Translated.

## 15. Stability & errors
Context-loss handler.

## 16. Art & assets
LOD sets.

## 17. Testing
Per preset (variants), Given it, Then the listed options apply and FPS meets target on the reference devices.

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐.

## 19. Variants

| Preset | Shadows | Scale | AA | LOD distance | Particles |
| --- | --- | --- | --- | --- | --- |
| Low | off | 0.75 | off | short | off |
| Medium | low | 1.0 | 2× | medium | few |
| High | on | auto | 4× | long | on |
| Ultra | soft | 1.5 | 8× | longest | many |

## 20. Lifecycle
Not applicable - settings.

## 21. Combinations & conversions
Not applicable.

## Out of scope
Ray tracing.

## Open questions
1. Auto-drop preset on low FPS?
