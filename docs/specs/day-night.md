# Day/Night & Game Clock

Status: approved · Phase: 0 (clock), 15 (visuals) · Owner sign-off: ☑ 2026-11-13 · Related: [seasons-weather](seasons-weather.md), [power](power.md), [hud-toolbar](hud-toolbar.md)

## 1. Purpose
A calendar and clock drive the simulation; a day/night cycle with lit windows makes the city feel alive.

## 2. Core functionality
- Calendar starts at the city's start year; default **2 real minutes per game day at ×1** (`time.minutesPerDay`, slider 1–10). **Owner-tuned 2026-11-16:** the first build used 24 minutes per day (slider 6–60), which made a house take over an hour of real play to appear; every day-based rule (60-day idle decay, 7-day decline, the 365-day year) now runs on a clock the player can actually watch. See DECISIONS 2026-11-16.
- Speeds: pause, ×1, ×2, ×4 (keys P/1/2/3).
- Day/night: sun path, colour grading; windows light one by one in the evening; street lamps on at dusk.
- **Changed 2026-12-28 (play-test 20k):** the map stays readable at night and in rain. Light strengths and the wet-road tint are in `balance.json` `light`.
- Options: "day turns into night" on/off; presets Morning/Afternoon/Evening/Night (fixed light).

## 3. Validation
Not applicable - settings only; slider limits enforce 6–60 min.

## 4. Edge cases
Pause in menus (setting): clock freezes while menus open. Construction only advances while time runs.

## 5. Controls & UI
Top bar clock, speed buttons, Weather & Time panel.

## 6. Feedback
Smooth transitions; ambient sound changes at night.

## 7. Effects on other systems
Solar power, traffic peaks (rush hours), crime at night (+), tourism nightlife.

## 8. Game balance
Not applicable.

## 9. Game modes
Scenarios may fix speed limits.

## 10. Data & saving
`time{day, minute, speed, minutesPerDay, cycleOn, fixedPreset}`.

## 11. Undo/redo
Not applicable.

## 12. Performance
Lighting baked into shader uniforms; window lights via instance attribute.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
Clock 24 h / 12 h by locale.

## 15. Stability & errors
Clock never moves backwards; on load clamp.

## 16. Art & assets
Sky gradients, light presets.

## 17. Testing
- Per speed (variants), Given 1 real minute, Then game minutes advance 60/120/240 (at 24 min/day).
- Given cycle off and preset Night, Then lighting fixed.
- Given pause in menus on, When a menu opens, Then the clock stops.

## 18. Documentation & sign-off
Status **approved** by the owner on 2026-11-13. The Phase 0 clock (speeds, day rollover, dawn/dusk, pause-in-menus, load clamping) is built and tested on 2026-11-14; full day/night visuals arrive in Phase 15.

## 19. Variants

| Speed | Game minutes per real second (24 min/day) |
| --- | --- |
| Pause | 0 |
| ×1 | 1 |
| ×2 | 2 |
| ×4 | 4 |

## 20. Lifecycle
Dawn → Day → Dusk → Night → Dawn.

| From | To | Condition |
| --- | --- | --- |
| Night | Dawn | 05:30 |
| Day | Dusk | 18:30 |

## 21. Combinations & conversions
Combined with seasons for sun height.

## Out of scope
Real-world time sync.

## Open questions
1. ~~Day length~~ — decided 2026-11-13: 24 minutes per game day at ×1.

**Built 2026-11-20 (15A step 5), partly:** the smooth dawn/dusk colour grading and the four fixed light presets are in
the scene, and the top bar's time button now opens the approved options — **Day turns into night** on/off and
Morning / Afternoon / Evening / Night.

**Built 2026-11-20 (night lights, §2):** street lamps and decor lamp posts come on through dusk, and a finished
building's windows light one by one through the evening (each pane has its own switch-on point, and some rooms stay
dark). Placed card models keep their own lamps and lit windows. The lights live in a second merged buffer drawn
unlit (`src/render/nightLights.ts`), so the sun never darkens them; the strength follows the clock and the presets
(Night fully on, Evening half-lit). Facade windows lit by an *emissive map* on a placed model still do not glow: the
merged buffer carries no textures. **Built 2026-11-20 (gap pass, §6):** the city-air ambience now drops from a
700 Hz band to 460 Hz after dusk and back at dawn (`ambienceToneFor`, `src/audio/mixer.ts`), on the same 18:30–05:30
night window as §20. **Still open from §2:** light pools on the ground; carried in PROGRESS.
