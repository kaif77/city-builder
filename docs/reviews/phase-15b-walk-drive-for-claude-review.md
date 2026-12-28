# Walk mode and drive mode — build note (15B, Claude's half, 2026-11-21)

Built by Claude (Sonnet 5.5) as the specs require. Nothing is committed. A second Claude or the owner should
play it once; the rows are in `CLAUDE_TEST_QUEUE.md`.

## What is where

| Piece | File | Notes |
| --- | --- | --- |
| Every number | `src/data/explore.json` | speeds, 1 s fly time, FOV (55 / 75 comfort), 5 s stuck, 3 s fall reset, the six cars, eight colours, camera distances |
| Rules (pure, map metres) | `src/engine/explore.ts` | `walkSpot`, `carSpot`, `stepWalker`, `stepCar`, `stepAmbient`, cameras, `roadFrameAt`, `groundY` |
| Meshes | `src/render/exploreMesh.ts` | box-and-sphere character with four looks, the player's car from the drawn vehicle bodies |
| Scene hook | `src/render/CityScene.tsx` | `ExploreRuntime`, `setExplore`, `stepExplore`; the city camera, flights and pointer tools wait while it runs |
| HUD, touch controls, car picker | `src/ui/ExploreHud.tsx`, styles at the end of `src/styles.css` | |
| Screen wiring | `src/ui/GameScreen.tsx` | state, F3 / F4, buttons, clock pause, Esc, toasts |
| Remembered choices | `src/explorePrefs.ts` | its own localStorage key `terra-nova.explore`: car, colour, look, comfort, steering help |
| Sounds | `src/audio/effects.ts` | `stepRoad`, `stepGrass`, `engineLow/Mid/High` (code-made tones) |
| Small edits elsewhere | `roads.ts` (one `export`), `vehicles.ts` (`giveWay` option), `hotkeys.json`, `keymap.ts`, `en.json`, `SettingsModal.tsx` | |

## How it works, in short

- **No simulation effect.** The clock does not run while a session is on (`exploreRef` check in the 250 ms timer),
  nothing writes the world, no save field was added. A unit test pins treasury, population and revision.
- **Drive is kinematic.** The car may only be where `carRoad` says a car may drive (its centre and a probe at the
  nose). Blocked sideways → it slides, then bumps. Off the map → turned round and slowed. A road removed under it →
  it falls for 3 s, then returns to the last safe road. Held throttle with no movement for 3 s → reset. Height comes
  from the road edge (`edgeHeightAt`, now exported from `roads.ts`), so a bridge, viaduct or tunnel deck is followed.
- **Walk** slides along buildings, scenery, props (decor cells), trees (circle per trunk) and water edges; a street
  on a bridge is walkable although the cell is water; a tunnel is walked only more than 1.6 m from the centre line;
  a slope steeper than 130 % between two steps is a cliff → last safe point (banked every 0.5 s on ground ≤ 60 %);
  5 s of pushing without moving 0.4 m → nearest street cell centre.
- **Traffic reacts** through `StepOptions.giveWay`: a visible traffic car within 14 m of the player's car nearly
  stops for that frame. It changes how far a car moves, nothing else.
- **Scene test hooks:** the canvas holder carries `data-explore-mode`, `data-explore-at` (cells),
  `data-explore-events`, `data-explore-people`.

## Tests

- `src/engine/explore.test.ts` — 54 cases: entering (noRoad, noSpot water/building/grass/paved path, nearest street),
  walking speed and run, direction, walls, sliding, water edge, trees and props, map edge, bridge, tunnel sidewalks,
  cliff, stuck teleport, standing still, camera and comfort mode, look clamp, ambient people, the six cars, spawn
  rules (ramp/bridge edge moved to the nearest plain road, end-of-street heading), acceleration, brake, reverse,
  steering, held to the road, map edge, bridge, viaduct, tunnel, slope, every car, steering help, falls and the 3 s
  reset, R, wedge reset, C cameras, traffic give-way, no effect on the city.
- `src/explorePrefs.test.ts` 4, `src/ui/ExploreHud.test.tsx` 13, `SettingsModal.test.tsx` +1, `effects.test.ts` updated.
- `tests/e2e/phase15b-explore.spec.ts` — 9 cases at 1440 px and 375 px: F3 over a street (clock waits, UI put away,
  WASD, mouse look, people about, Esc back), the button and F3 again, water refusal, no-street refusal for both modes,
  the touch stick, the remembered options, the car picker and the full drive (colour, W, C, R, Space, Esc, last car
  remembered, Esc closes the picker), a 10-second drive that never leaves the road, the touch pedals.
- Whole run: `tsc -b`, eslint clean, **2,289 unit tests in 138 files**. Browser cases pass; under a 2-worker run
  three older 15A/15B cases hit their 30 s timeout once and passed alone (load, not a change).
- Pictures: `docs/reviews/img/walk-1440.png`, `walk-375.png`, `drive-1440.png`, `drive-375.png`.

## Play-test log (problem → fix)

1. The touch controls' container had no size, so the stick read as hidden at 375 px → made the container fill the HUD
   and left only the controls clickable.
2. A car spawned at the **end** of the starting road faced the wall (the edge's direction pointed off the road) and
   would not move → `carSpot` now faces the way with more road ahead; test added.
3. The e2e clock check was captured before the session began and raced the 250 ms tick → captured after the fly-in.

## Known gaps and risks (not hidden)

- **Cells under a bridge or viaduct count as the deck** (the edge claims them), so a walker cannot pass underneath
  and one walking in from the side is lifted onto the deck; walking off a high deck sideways triggers "fell".
- **Curved edges** use the straight chord from node to node for the height and the assisted-steering direction.
  Levels of a long curved viaduct may therefore differ a little from the drawn deck.
- **Disaster during a walk** (walk-mode.md §4): the clock is paused, so nothing new starts and the alert layer is
  hidden with the rest of the interface. The spec's "alert shown; player may exit" is met only in the sense that Esc
  always works.
- **No tyre sounds** (drive-mode.md §6) and no per-surface footsteps beyond road / grass; no gamepad (the specs say later).
- **No LOD set for the character or the cars** (§16 asks for 3): one mesh each; the cost is a handful of draws.
- **Close LODs only near the player** (§12) is not special-cased: the scene is the scene.
- **Mouse look is a drag**, not pointer lock (a lock needs a second Esc to leave). Touch drag works the same way.
- Not measured: frame rate on a 3,000-building city while walking (no such city was built this session).
- The sports car is fast: 240 km/h at the 0.5 world-scale factor still crosses a 256 map in about a minute.
