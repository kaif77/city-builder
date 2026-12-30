# Seasons & Weather

Status: approved 2026-11-19 (owner: all recommended) · Phase: 15B · Owner sign-off: ☐ · Related: [day-night](day-night.md), [power](power.md), [pollution](pollution.md), [tourism](tourism.md)

## 1. Purpose
Seasons and weather change how the city looks and slightly how it works: solar and wind output, demand, pollution and tourism.

## 2. Core functionality

**Changed 2026-12-28 (play-test 20k, owner's answers):** Snow is said a day before, with the power it will need.
- **Built 2026-12-29 (unreviewed):** a real date, a 5-day forecast with a warning, a calendar, snow spells, and a start on 1 March. Rules: §22.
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

**Built 2026-11-20 (unreviewed by Claude):** `src/data/weather.json` holds the approved table and the climates;
`src/engine/weather.ts` owns the calendar season, the seeded 6–24 hour roll, the effects and the save block
(**version 26**). The Weather & Time panel sets the season, the weather and the auto switch; the **effects switch
is in Settings → Graphics** (§2), on by default, shown only inside a city. The effects reach solar and wind output,
road capacity, air pollution, fire spread and the snow heating load on power demand.
**§6's picture is the scene itself:** `src/render/weatherLook.ts` decides what falls, `CityScene` draws a capped
`THREE.Points` field of rain or snow that rides with the camera, turns the asphalt darker and glossier while it
rains, and caps every up-facing surface of a building with snow. Low graphics and reduced motion keep **the tint
only** (§12); the CSS layer is just the tint.
Open: the tourism multiplier has no consumer yet (tourism is next), the season's sun-height factor is in the engine
but not applied, Tough's × 1.25 effect strength and scenario-forced weather are not wired, and surface streets do
not carry snowfall (no ploughed/unploughed state).
Note: `docs/reviews/phase-15b-weather-for-claude-review.md`.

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

## 22. Seasons you can plan for (approved by the owner's prompt of 2026-12-29, numbers to confirm)

Built from the design of 2026-12-28 in `docs/DECISIONS.md`. Where it differs from an older section above, this section wins.
All numbers are PROPOSED and stand in `src/data/weather.json`.

| Aspect | Rule |
|---|---|
| Purpose | The player sees winter coming and can get ready. |
| Date | Months have their real length, no leap years. A new city's Day 1 is 1 March; the save keeps `meta.calendarOffset` (59). A city without it counts from 1 January, as before. Day numbers, loans, goals and billing months still count from Day 1. |
| Snow | Never rolled. Each winter has spells of 2 to 4 days: 3 or 4 on a temperate map, 5 or 6 on a cold one, none on a tropical one, at least a day apart, planned from the city's own `spellSeed`. |
| Forecast | 5 days. Days 1 to 3 always come true unless the player changes the weather by hand. Days 4 and 5 say "likely" and are wrong 15 % and 25 % of the time. Skipped days are worked out one by one, so a shown forecast still comes true. |
| Warning | If the plants cannot serve one of the 3 certain days, the city warning says which weather, in how many days, and how many MW to add, with a button to Utilities. A "likely" day never warns. Every plant takes 1 day to build, so there is time. With enough power, one message 2 days before snow says how much more is needed and how much is spare. |
| Seasons | Spring: rain weighs 2×. Summer: clear 1.5×, no fog, solar and visitors +10 %. Autumn: storms 2×, fog 3×. Winter: snow spells, solar −15 %. |
| Different cities | Every new city gets a random weather seed. The Daily Challenge uses its date's seed, the same for everyone. |
| Controls | The date in the top bar opens the calendar: today, the 12 months in season colours, 5 days with what each means here, and what is coming (next season, last loan payments, the day the cemeteries fill, a scenario deadline). |
| Validation, edge cases | Weather held by the player: no forecast, the panel says why. Effects off: "only a look", no warning. A crematorium hides the cemetery date, because its share cannot be known. |
| Feedback | The season shows as a colour beside the date and in words; each kind of weather has its own drawing and its name. No flashing, no new sound. |
| Modes | The same in all modes. Sandbox has no money rows, because it has no loans. |
| Saving | `weather.spellSeed`, `meta.calendarOffset`, both optional; older saves get a plan from their own seed on their next day. |
| Undo, combinations | Not applicable. Weather × season as in the table. |
| Performance | Worked out only while the panel is open and once a day; five short sums. |
| Platforms, accessibility | Fits 375 px; the panel scrolls; everything is text as well as colour. |
| Tests | `calendar.test.ts`, `weather.test.ts`, `CalendarPanel.test.tsx`, `approved-designs.spec.ts` ("seasons you can plan for"). |

## Out of scope
Climate change, floods from rain (see disasters).

## Open questions
1. Weather effects on by default?
