# Drive Mode

Status: approved 2026-11-19 (owner: all recommended) · Phase: 15B (explore modes) · Owner sign-off: ☑ · Related: [walk-mode](walk-mode.md), [traffic](traffic.md), [road-structures](road-structures.md)

## 1. Purpose
Pick a car and colour and drive through your city, over bridges and viaducts and through tunnels.

## 2. Core functionality
- Car picker (six cars mapped onto the eleven drawn vehicle meshes, colour palette); spawn on a road; **kinematic road-following** that holds the road, follows slopes and resets a fall (no physics engine); AI traffic reacts.
- Camera: chase / bumper; Esc exits.

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| No roads | `msg.walk.noRoad` |
| Spawn on a highway ramp/bridge edge | spawn moved to nearest safe lane |

## 4. Edge cases
Car flips: auto-reset after 3 s. Driving off a bridge into water: respawn on the bridge. Leaving the map edge: turned back.

## 5. Controls & UI
WASD/arrows, Space brake, R reset, C camera, Esc exit; touch pedals and steering; gamepad.

## 6. Feedback
Engine sound, tyre sounds on surfaces, speedometer.

## 7. Effects on other systems
AI cars slow/avoid the player; no simulation effect.

## 8. Game balance
Not applicable.

## 9. Game modes
All modes.

## 10. Data & saving
Last chosen car and colour saved as preference.

## 11. Undo/redo
Not applicable.

## 12. Performance
Physics at 60 Hz; colliders only near the player.

## 13. Platforms & inputs
Keyboard, touch, gamepad.

## 14. Languages & accessibility
Remappable; assisted steering option.

## 15. Stability & errors
Physics explosion guard → reset car.

## 16. Art & assets
Car models meet the detail bar; interior not needed; 3 LODs.

## 17. Testing
- Per car type (variants), Given spawn, Then drivable over flat, slope, bridge, viaduct, tunnel without getting stuck.
- Given flip, Then reset in 3 s.
- Given off-bridge fall, Then respawn.

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐.

**Answers (2026-11-19, owner: all recommended):** the car is **kinematic on the road graph** (no Rapier, no new
dependency), with slope following and a hard reset for falls; the six cars **reuse the eleven drawn vehicle meshes**
with a colour choice rather than new models; the **walk ↔ drive switch is cut in v1** (two separate modes).
`AGENTS.md` keeps drive mode **Claude-only**, so this is built by Claude, not handed off (questions #36–#39).

**Build note (2026-11-21):** Built 2026-11-21 by Claude. See `docs/reviews/phase-15b-walk-drive-for-claude-review.md`. The car runs at half the shown speed (`speedScale` 0.5) so a 256 map is not crossed in seconds; F4 opens the picker. No tyre sounds, no gamepad, no LODs.

## 19. Variants

| Car | Top speed | Handling |
| --- | --- | --- |
| Hatchback | 150 | easy |
| Sedan | 170 | balanced |
| SUV | 160 | heavy |
| Sports | 240 | twitchy |
| Van | 130 | heavy |
| Pickup | 150 | balanced |

## 20. Lifecycle
Build → Picker → Driving → Exiting → Build.

| From | To | Condition |
| --- | --- | --- |
| Picker | Driving | car chosen |
| Driving | Exiting | Esc |

## 21. Combinations & conversions
Drive ↔ Walk (see walk mode).

## Out of scope
Damage, police chases, racing.

## Open questions
1. Physics engine choice (Rapier PROPOSED in guide).
