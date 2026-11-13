# Walk Mode

Status: draft · Phase: 15 (explore modes; Build Guide Phase 9) · Owner sign-off: ☐ · Related: [drive-mode](drive-mode.md), [outbreak-mode](outbreak-mode.md), [hud-toolbar](hud-toolbar.md)

## 1. Purpose
See your city from the street as a person: walk the roads, parks and plazas you built.

## 2. Core functionality
- Enter from a button or `G` over a street; camera flies down (1 s); third-person character; exit with Esc (camera flies back).
- Walk/run (Shift), collision with buildings, props and water edges; citizens walk around you.
- Simulation keeps running at ×1 (PROPOSED) while walking.
- Optional head bob (setting).

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Entering over water or a building | `msg.walk.noSpot` → "Pick a street or path to start walking." |
| Map without any road | `msg.walk.noRoad` → "Build a street first." |

## 4. Edge cases
Disaster during walk: alert shown; player may exit. Tunnel walking: allowed on sidewalks only. Falling off a cliff: respawn at last safe point.

## 5. Controls & UI
WASD/arrows, mouse look, Shift run, Space jump (small), Esc exit; touch: left stick + drag to look; gamepad supported.

## 6. Feedback
Footsteps per surface, ambient city sound, minimal HUD.

## 7. Effects on other systems
None on the simulation.

## 8. Game balance
Not applicable - exploration only.

## 9. Game modes
All modes; not in scenarios with timers (paused instead, PROPOSED).

## 10. Data & saving
Not saved (session only).

## 11. Undo/redo
Not applicable - no edits.

## 12. Performance
Close LODs only near the player; 60 FPS mid laptop; phone on Low 30 FPS target.

## 13. Platforms & inputs
Keyboard/mouse, touch sticks, gamepad.

## 14. Languages & accessibility
Remappable keys; motion sickness option (no head bob, wider FOV).

## 15. Stability & errors
Stuck detection → teleport to nearest sidewalk.

## 16. Art & assets
Player character (original, several looks), walk/run/idle animations, 3 LODs.

## 17. Testing
- Given a street, When G, Then walk mode starts at that spot; Given Esc, Then camera returns.
- Given water, Then `msg.walk.noSpot`.
- Given a collision with a building, Then the player stops.
- Given stuck 5 s, Then teleport.

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐.

## 19. Variants

| Character look | Notes |
| --- | --- |
| 4 original looks | varied clothes and skin tones |

## 20. Lifecycle
Build mode → Entering (fly-down) → Walking → Exiting (fly-up) → Build mode.

| From | To | Condition |
| --- | --- | --- |
| Build | Entering | G over street |
| Walking | Exiting | Esc |

## 21. Combinations & conversions
Walk ↔ Drive: press C near a parked car to switch (PROPOSED).

## Out of scope
Entering buildings.

## Open questions
1. Keep simulation running while walking?
