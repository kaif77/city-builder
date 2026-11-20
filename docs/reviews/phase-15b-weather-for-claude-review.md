# Phase 15B — seasons and weather (built 2026-11-20, Freebuff)

**Unreviewed by Claude.** Built under the owner's 2026-11-20 answer: a non-Claude builder does
`seasons-weather` and `tourism`; walk and drive stay Claude-only. No walk or drive code was touched.
The owner then asked for the spec gaps to be closed (the switch, the 3D look, a save-and-reload browser
case) and for a review of the weather code before tourism; that pass is below.

## What changed

| Area | Files |
| --- | --- |
| Data | `src/data/weather.json` (the approved §19 table, climates, seasons, map climates) |
| Engine | `src/engine/weather.ts` (state, season, seed, roll, effects, save/sanitize) |
| Effects | `src/engine/utilities.ts` (solar/wind output, the snow heating load, air grid asks the weather, **weather in the solve cache key**), `src/engine/traffic.ts` (road capacity, **weather in its cache key**), `src/engine/fire.ts` (`weatherFire`), `src/engine/{layers,approval,landValue}.ts` (rain now reaches them) |
| Look | `src/render/weatherLook.ts` + `.test.ts` (the pure §6/§12 table and the particle field), `src/render/CityScene.tsx` (points, wet roads, roof snow) |
| Save | `src/data/saves.json` (26), `src/save/{schema,migrations,worldState}.ts` |
| UI | `src/ui/GameScreen.tsx` (Weather block, the day tick, the tint layer), `src/ui/SettingsModal.tsx` (**the effects switch**), `src/styles.css`, `en.json` |
| FPS fix | `src/render/fpsMeter.ts` (a reading after 250 ms instead of a full second) |

## Decisions to check

1. **A month is 30 days** (December keeps the extra five). `monthOf` is one line, tested at both ends of the year.
2. **Two LCG rounds before the weather draw**, because one round made neighbouring seeds roll the same state. The
   seed is saved, so a reload continues the sequence.
3. **At most one roll per day tick**, however many days a fast clock skipped (a week at ×4 is one change).
4. **Weather "speed" is a capacity multiplier** on the BPR curve (rain 0.95, snow 0.8, fog 0.9, storm 0.85).
5. **Only solar and wind plants scale** (by the card's `look`) in `runningSources`.
6. **`pollutionGrids` reads the weather by default**; an explicit `{ rain }` still wins.
7. **The effects switch is in Settings → Graphics** (spec §2), on by default, and only rendered inside a city
   because the flag is saved on the world's weather block. Off = cosmetics only; the visuals stay either way.
8. **The look is the 3D scene, not the CSS wash:** a `THREE.Points` field (1,100 drops / 1,600 in a storm / 900
   flakes, in a 1,040 × 260 m box that follows the camera), wet asphalt (darker colour, roughness 0.28, metalness
   0.45) and a fragment-shader snow cap where an up-facing normal has snow (`uSnow`). The CSS layer is the tint
   only, and at half opacity once the scene carries the weather.
9. **Low graphics and reduced motion keep the tint only** (§12) — this includes wet roads and roof snow, not just
   the particles.
10. **Save 26**: `weather` is nullable; an old save makes its own on the next day tick. Junk is repaired field by
    field.
11. **Snow's heating load** is applied per power consumer in `solveKind`, so both the reported demand and the
    farthest-first shortfall use it.

## Review pass (fresh eyes, same session)

Found and fixed:

1. **`solveUtilities` cached without the weather.** The key was `revision:buildingRevision:utilityRevision:population`,
   so a weather change never re-solved power — solar/wind output stayed at the old sky's value until something else
   bumped the key (caught by the new heating test returning 1.0 instead of 1.1). Key now includes the state, the
   season and the cosmetics flag. Test: `src/engine/utilities.test.ts` — "asks every building for 10 % more power
   while snow lies".
2. **`trafficReport` cached without the weather**, the same bug for road capacity. Key now includes the state and
   the cosmetics flag. Test: `src/engine/traffic.test.ts` — "takes road capacity away in a storm, and re-solves when
   the sky changes".
3. **The heating column had no consumer** (§19's snow +10 % power). Wired into power demand (above).
4. **A stale `ReferenceError: headPoolX is not defined` in `roadMesh.ts` appeared in the dev console** while
   editing; it is not in the file on disk (a mid-edit HMR state) and the current build runs clean. Noted here so a
   reviewer who sees the log knows it was not part of this change.

Left alone, and why:

- `seasonSolarFactor` is exported and tested but no caller: the spec's §21 "sun height" is not an approved rule, so
  it stays data-ready rather than changing power without sign-off.
- `weather.tourism` has no consumer until tourism lands (next piece).
- `advanceWeatherDays` rolls once per day tick, as decided, so a skipped-ahead week is one weather change.

## Verification actually run

- `npx tsc -b` clean, `npm run lint` clean.
- **Full unit suite: 2,169 tests in 132 files passing** (weather look 12 new, the two cache cases, the heating case,
  the Settings switch cases).
- **Browser: `tests/e2e/phase15b.spec.ts` 4 passed** with `E2E_PORT=4417`, 1 worker:
  1. 1440 px: the panel, the layer's `data-mode`, the scene's own `data-precipitation` / `data-wet` / `data-snow`,
     the season chips, the auto switch, and the effects switch in Settings writing `world.weather.cosmetic`.
  2. 1440 px with `?quality=high`: `data-quality=high`, `data-mode=full`, rain → `data-precipitation=rain` and
     `data-wet=on`, snow → `data-precipitation=snow`, `data-snow=1.0`, `data-wet=off`.
  3. 375 px: the panel fits, no sideways scroll.
  4. **Save and reload**: set rain, Ctrl+S, title → album → play, then the layer, the world block and the panel all
     come back raining, and the scene draws it again.
- **Looked at by eye** at 1440 px with `?quality=high`: rain streaks read across the map and the road turns glossy
  (`docs/reviews/weather-rain-3d.png`). The image was taken before the final size bump to 8/7/0.9; the sizes are what
  make the field read at the ordinary zoom, and the same values are in the code.

## Not verified / open

- **Snow on roofs was not seen on a real building** — the test city had no grown buildings, so the snow shader is
  verified only by compiling without a shader error (the snow browser case asserts an empty console) and by
  `data-snow=1.0`. Check it on a city with houses before calling it done.
- **The particle sizes were not judged on a huge city at several zooms**; 8 m rain streaks and 7 m flakes were tuned
  at the default ~300 m zoom.
- **Not built:** the season's sun-height factor, Tough's × 1.25, forced scenario weather, ploughed roads, and the
  tourism multiplier's consumer.
- The FPS auto-drop's 10-second trigger has still never been forced in a browser.
