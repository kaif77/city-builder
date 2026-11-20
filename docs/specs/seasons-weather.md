# Seasons & Weather

Status: approved 2026-11-19 (owner: all recommended) · Phase: 15B · Owner sign-off: ☐ · Related: [day-night](day-night.md), [power](power.md), [pollution](pollution.md), [tourism](tourism.md)

## 1. Purpose
Seasons and weather change how the city looks and slightly how it works: solar and wind output, demand, pollution and tourism.

## 2. Core functionality
- Seasons by month on the game calendar (approved); weather states clear, cloudy, rain, snow, fog, storm; random with a weather table per map climate (cold / temperate / tropical, from a small table; custom maps temperate); option "changes on its own".
- Effects (`weather.json`): solar × (clear 1.0, cloudy 0.5, rain 0.3, snow 0.2); wind × (calm 0.6 … storm 1.4); rain halves air pollution; snow slows traffic 20 %; fog −10 % tourism.
- Effects are **on by default** (approved); a settings toggle switches to cosmetic only (visuals without effects).

## 3. Validation
Not applicable - settings only.

## 4. Edge cases
Snow on a tropical map: not possible (climate table). Storm + fire: spread −50 %.

## 5. Controls & UI
Weather & Time panel: season buttons, weather buttons, auto-change checkbox.

## 6. Feedback
Rain/snow particles, wet roads, snow on roofs, autumn trees.

## 7. Effects on other systems
Power, traffic, pollution, tourism, fire, drought (Tough).

## 8. Game balance
Effects small so weather never ruins a city.

## 9. Game modes
Tough: stronger effects and drought; Scenarios may force weather.

## 10. Data & saving
`weather{season, state, auto, climate}`.

## 11. Undo/redo
Not applicable.

## 12. Performance
Particles capped; Low graphics: no particles, tint only.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
Weather icons + text.

## 15. Stability & errors
Unknown state → clear.

## 16. Art & assets
Seasonal tree variants, snow shader, particles.

## 17. Testing
- Per weather state (variants), Given it, Then solar/wind/traffic multipliers match.
- Given rain, Then air pollution halves.
- Given cosmetic-only option, Then no gameplay effect.

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐.

**Answers (2026-11-19, owner: all recommended):** effects are **on by default** with a cosmetics-only toggle in
Settings; seasons follow the **game calendar month**; climate comes from a **small per-map table** (cold /
temperate / tropical, custom maps temperate) rather than a new field on every map; the **§19 table's multipliers
are approved as written**. No season or weather system exists yet; `power.json` already has `wind` and `solar`,
but traffic speed, pollution and tourism take no weather factor today. Drought exists and is Tough-only, as §7
says (questions #24–#27).

## 19. Variants

| Weather | Solar × | Wind × | Traffic | Other |
| --- | --- | --- | --- | --- |
| Clear | 1.0 | 1.0 | — | — |
| Cloudy | 0.5 | 1.0 | — | — |
| Rain | 0.3 | 1.1 | −5 % speed | air pollution × 0.5 |
| Snow | 0.2 | 1.0 | −20 % speed | heating demand +10 % power |
| Fog | 0.4 | 0.6 | −10 % speed | tourism −10 % |
| Storm | 0.1 | 1.4 | −15 % speed | fire spread −50 % |

## 20. Lifecycle
Spring → Summer → Autumn → Winter; weather transitions every 6–24 game hours.

| From | To | Condition |
| --- | --- | --- |
| state | next state | weather table roll |

## 21. Combinations & conversions
Weather × season gives visual combos (snow only in winter).

## Out of scope
Climate change, floods from rain (see disasters).

## Open questions
1. Weather effects on by default?
