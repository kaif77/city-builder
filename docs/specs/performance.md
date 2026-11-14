# Performance

Status: approved · Phase: all (budgets), 16 (final pass) · Owner sign-off: ☑ 2026-11-13 · Related: [graphics-settings](graphics-settings.md), every feature's aspect 12

## 1. Purpose
The game must stay smooth as cities grow, on laptops and phones.

## 2. Core functionality
- Targets: 60 FPS on a mid laptop with a 384×384 map and 3,000 buildings; 30 FPS on a mid phone on Low.
- Engine tick ≤ 4 ms (128 map) / ≤ 8 ms (384) in the worker; main thread render ≤ 12 ms.
- Techniques: instancing, LOD (3 levels), chunked terrain, frustum culling, worker simulation, pooled vehicles, lazy-loaded styles, compressed assets (Draco/meshopt, KTX2).
- Budgets in `perf-budgets.json` checked by an automated test city.

## 3. Validation
CI fails if the test city exceeds budgets by > 10 %.

## 4. Edge cases
Tab hidden: simulation slows to 1 tick/s, rendering stops. Low-memory phones: unload unused styles.

## 5. Controls & UI
Show FPS option; dev panel with frame timings.

## 6. Feedback
Auto-drop preset toast (see graphics).

## 7. Effects on other systems
Constrains every feature.

## 8. Game balance
Not applicable.

## 9. Game modes
Same.

## 10. Data & saving
Not applicable - no saved data.

## 11. Undo/redo
Not applicable.

## 12. Performance
This feature.

## 13. Platforms & inputs
Reference devices: mid laptop (integrated GPU), mid Android phone, iPhone (2 years old).

## 14. Languages & accessibility
Not applicable.

## 15. Stability & errors
Memory watchdog logs and reduces detail before a crash.

## 16. Art & assets
Asset size budgets per model (LOD0 ≤ 5k tris for houses).

## 17. Testing
- Per device class (variants), Given the test city, Then FPS ≥ target for 2 minutes.
- Given 3,000 buildings, Then tick ≤ budget.

## 18. Documentation & sign-off
Status **approved** by the owner on 2026-11-13. The Phase 0 budget file and automated budget harness are built and tested on 2026-11-14; the full performance pass is Phase 16.

## 19. Variants

| Device class | Preset | Target FPS | Map/buildings |
| --- | --- | --- | --- |
| Mid laptop | High | 60 | 384 / 3,000 |
| Low laptop | Medium | 45 | 256 / 2,000 |
| Mid phone | Low | 30 | 256 / 1,500 |

## 20. Lifecycle
Not applicable.

## 21. Combinations & conversions
Not applicable.

## Out of scope
Multiplayer networking performance.

## Open questions
1. Reference device models?
