# Graphics Settings

Status: approved 2026-11-19 (owner: all recommended) · Phase: 15A · Owner sign-off: ☑ · Related: [performance](performance.md), [accessibility](accessibility.md)

## 1. Purpose
Let the game run well on weak and strong machines.

## 2. Core functionality
- Presets **Low / Medium / High**, auto-picked on first launch from the existing capability check (`detectQuality`), not a timed benchmark.
- Individual: shadows, resolution scale (auto, 0.5–2×), LOD distance, particles, show FPS. Anti-aliasing switching and distance blur are not in v1 (an AA change needs a renderer restart).
- Changes save instantly; "Restore defaults".

## 3. Validation
Not applicable - limited options.

## 4. Edge cases
WebGL context lost: reload renderer, keep city. Preset too high: auto-drop if FPS < 25 for 10 s (with a toast, can disable).
**Changed 2026-12-28 (play-test 20k):** an auto-drop waits until no mouse button or finger is held, because it redraws the map and would lose the road or zone being dragged. Its message waits in the news line and never replaces the answer to a click.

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

**Built 2026-11-20 (gap pass):** the **FPS counter** (Settings → Graphics, shown in the top bar) and the
**auto-drop** (one preset down after ten measured seconds under 25 FPS, once per open city, with a toast and an
off switch) are both live; see DECISIONS 2026-11-20 — Phase 15A gap pass.

**Answers (2026-11-19, owner: all recommended):** three presets over today's switch (the Ultra row is dropped);
the first-launch pick is the existing capability check, not a benchmark; **auto-drop a preset once per session**
when FPS stays under 25 for 10 s, with a toast and a way to turn it off; v1 controls are shadows, resolution
scale, LOD distance, particles and the FPS counter, with no MSAA switching and no distance blur. The renderer
today exposes only `low`/`high` (`src/render/quality.ts`, `?quality=` override) (questions #17–#20).

## 19. Variants

| Preset | Shadows | Scale | LOD distance | Particles |
| --- | --- | --- | --- | --- |
| Low | off | 0.75 | short | off |
| Medium | low | 1.0 | medium | few |
| High | on | auto | long | on |

(The Ultra row was dropped on 2026-11-19; it needs art work the game does not have.)

**Added 2026-12-29 (owner: better look, step 1):** soft shade in corners on High; Low and Medium go without it.

## 20. Lifecycle
Not applicable - settings.

## 21. Combinations & conversions
Not applicable.

## Out of scope
Ray tracing.

## Open questions
1. Auto-drop preset on low FPS?
