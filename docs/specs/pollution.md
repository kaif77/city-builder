# Pollution (Air, Ground/Water, Noise)

Status: approved · Phase: 4 · Owner sign-off: ☑ 2026-11-17 · Related: [power](power.md), [sewage](sewage.md), [garbage](garbage.md), [health](health.md), [land-value](land-value.md), [seasons-weather](seasons-weather.md)

## 1. Purpose
Cities make a mess. Pollution makes places less pleasant, lowers land value and makes people sick, pushing players to separate industry from homes and choose cleaner options.

## 2. Core functionality

**Changed 2026-12-28 (play-test 20k, owner's answers):** parks and trees the player plants take 10 % off nearby smoke, once per spot. The Air layer uses one fixed scale with bands at 10, 50, 100 and 200 % of the smog line, marks homes, and shows the wind. Every smoke source can be named with its cost in approval.
- **Air:** from industry, coal/gas plants and incinerators. Drifts with a global wind vector and decays over
  distance. The wind is **fixed east by default, per map** (approved 2026-11-17); weather-driven wind is Phase 15.
  Traffic exhaust is Phase 11 (see the moved rows below).
- **Built 2026-12-29 (unreviewed):** a home in thick smoke has a sign on the map from 1,000 residents. See [growing-care.md](growing-care.md).
- **Ground/water:** from landfills, industry, sewage outfalls; spreads in water bodies downstream.
- **Noise:** from **roads by road type** and from **industry** only in Phase 4 (owner decision 2026-11-17); it does
  not drift and does not use traffic counts. Airport and rail noise are Phase 11.
- Grids per type, updated hourly; homes "in smog" counted for the Smog layer.

## 3. Validation
Not applicable for direct input; placement warnings belong to sources ([power](power.md)).

## 4. Edge cases
- Wind change moves smog over homes suddenly: approval dips are smoothed over 1 day.
- Rain halves air pollution for that day.
- Pollution on water flowing off the map: removed.

## 5. Controls & UI
Smog, Dirty Water layers; noise shown in Building Info; pins mark worst spots.

## 6. Feedback
Haze shader, smoke plumes, brown water, coughing posts.

**Trial, built 2026-12-30 (unreviewed), asked for and chosen by the owner:** a light brown haze over smoky ground. Numbers in `pollution.json` → `haze`.
- **Normal game:** only over heavy smoke, hiding at most 30 % (owner's number; 20 % was too soft in the game). A switch "Smoke haze" in Settings, on at first, hides it there.
- **Wisps (owner's request, 2026-12-30):** long streaks that drift with the wind, wider where there is more smoke, always with clear gaps between them. The limits above are unchanged.
- **Air pollution view:** from light haze up, at most 40 % (PROPOSED; the sketch had 62 %, which hid the arrows and the colours). Always on. Chimneys also send long puffs: most with the wind, some against it.
- It draws the same air grid the rules use, so every smoke source counts (factories, coal, gas, rubbish-burning, busy roads) and clean air never looks smoky. Rain thins it, trees too. Other map layers and walk and drive mode have none.
- Low graphics and reduced motion: the same haze, standing still, and no long puffs.
- The haze never changes a rule, a number or a save.

## 7. Effects on other systems
Health, land value, approval (top gripes), tourism, demand.

## 8. Game balance
Clean options cost more; parks and trees absorb 10 % of nearby air pollution (approved 2026-11-17 as a starting
value).

## 9. Game modes
Tough: effects × 1.5.

## 10. Data & saving
Grids not saved (recomputed from sources over 1 day on load), wind direction saved.

## 11. Undo/redo
Not applicable - derived from sources.

## 12. Performance
Three 128×128 coarse grids even on 384 maps; ≤ 2 ms/hour.

## 13. Platforms & inputs
Read-only.

## 14. Languages & accessibility
Layers with colour-blind ramps.

## 15. Stability & errors
Keep previous grid on failure.

## 16. Art & assets
Haze, plume particles, water tint.

## 17. Testing
- Given a factory and east wind, Then smog appears east of it.
- Given rain, Then air pollution halves.
- Given an outfall, Then water pollution spreads downstream only.
- Given a residential street next to an industrial block, Then the noise grid is higher at the industry and the home next to it, and no noise comes from traffic counts.
- Given a road of a noisy type, Then noise rises along it and fades to nothing at the decay distance.
- Given a park beside a smoker, Then nearby air pollution is 10 % lower than without the park.
- Given heavy smoke, Then the normal game shows a haze of at most 30 %; given less than heavy smoke, Then none (`smokeHaze.test.ts`, `smoke-haze.spec.ts`).
- Given the switch is off, Then the normal game has no haze and the Air pollution view still has it.
- Per variant (type), Given a source, Then the right grid rises and decays with distance.

## 18. Documentation & sign-off
Status approved. Owner sign-off ☑ 2026-11-17, as written: wind is fixed east per map (weather wind is Phase 15),
noise comes from roads by type and industry only, and parks/trees absorb 10 % of nearby air pollution.

## 19. Variants

| Type | Sources | Drift | Decay distance | Main effects |
| --- | --- | --- | --- | --- |
| Air | industry, coal/gas, incinerator, traffic | wind | 400 m | health, land value, approval |
| Ground/water | landfill, industry, outfalls | water flow | 600 m along water | health, water quality |
| Noise | roads, industry, airport, rail | none | 120 m | land value, approval |

## 20. Lifecycle
Not applicable - a continuous field, not an object.

## 21. Combinations & conversions
Air + noise both count in approval gripes; trees reduce air and noise.

## Out of scope
Light pollution, climate change.

## Open questions
None open — answered by the owner on 2026-11-17:
1. ~~Wind changes with weather or fixed per map?~~ — **Fixed east by default, per map.** Weather-driven wind waits for Phase 15 (seasons and weather).

## Moved to a later phase

| Row | Now | Why |
| --- | --- | --- |
| Air pollution from traffic | Phase 11 | needs the traffic system |
| Noise from airports and rail | Phase 11 | those features are Phase 11 transport |
| Noise from traffic counts (instead of road type) | Phase 11 | needs the traffic system |
| Wind that turns with the weather | Phase 15 | seasons and weather |
| Health and land-value damage from pollution | Phases 6 and 7 | those systems own the effect ([health](health.md), [land-value](land-value.md)) |
