# 15A step 5 — night lights (day-night §2), for Claude review

**Builder:** Freebuff · **Date:** 2026-11-20 · **Status:** unreviewed by Claude · **Commit:** uncommitted

## What the owner asked for

"Build the missing day-night §2 piece: street lamps and decor lamp posts glow at dusk, and building windows light up
at night, driven by the clock. Add tests for the day/dusk/night transitions and play-test it in the running game."

## What was built

| File | Change |
| --- | --- |
| `src/render/nightLights.ts` **(new)** | The night-light buffer: `emptyGlow`, `glowQuad`, `glowBox`, `toGlowMesh`, `glowStrength(clock)`, `windowThreshold`, `seedOf`, `hash01`, the lamp and window colours. |
| `src/render/nightLights.test.ts` **(new)** | 10 cases: the strength curve by day, dusk, night and dawn; the four presets; staggered window thresholds; a lamp panel per lamp head (and none at low detail); a decor lamp post and not a flower bed; windows on a finished building and none on a site; a placed card model's own glow. |
| `src/render/roadMesh.ts` | `buildRoadMesh(world, detail, glow?)`; a light panel at each high-detail lamp head, in the scene's centred space. |
| `src/render/decorMesh.ts` | `buildDecorMesh(world, glow?)`; the `lampPost` card's head glows. |
| `src/render/buildingMesh.ts` | `buildBuildingMesh(world, glow?)`; `pushWindows` draws a lit-pane grid on all four faces of a finished building, each pane with its own threshold. |
| `src/render/buildingModels.ts` | The bake keeps a second copy of the triangles whose material has `nightGlow` (emissive colour), and `appendBakedGlow` places them with the model. |
| `src/render/CityScene.tsx` | One shared unlit material with a `uNight` uniform and a per-vertex `aGlow` threshold; a glow mesh for the road, the decor and the buildings; `setLight` now sets the strength. Three small debug hooks (`light`, `nightLights`, `frame`) on the existing `__terra` object for browser tests. |

## The rules it implements

- **Lamps at dusk.** `glowStrength` is 0 by day, 0 at 18:30, 0.5 at 19:30, 1 from 20:30 to 05:30, 0.5 at 06:00 and 0
  from 06:30. Street lamps and lamp posts have threshold 0, so they come on with the first of the dusk.
- **Windows one by one.** Each pane's threshold is `0.06 + hash × 0.7` from the building id and the pane index; the
  material fades each pane in over 0.18 of the strength. Roughly a quarter of the panes are skipped (dark rooms).
- **Presets.** Night 1, Evening 0.6, Morning and Afternoon 0 — the existing preset buttons now light the city.
- **No sunlit dimming.** The glow mesh is unlit, so the lights read fully at night instead of being tinted by the sun.

## Checks run

- `npx tsc --noEmit -p tsconfig.app.json` — clean.
- `npx eslint` on the seven touched files — clean.
- `npx vitest run src/render/nightLights.test.ts src/render/buildingMesh.test.ts src/render/buildingModels.test.ts`
  — 26 passed (nightLights 10).
- **Played in the running game** (`npm run dev`, Chrome through the preview pane), at Night on the Green Valley map:
  the kerbside lamps along the start street burn, and a three-floor house shows lit windows on both visible faces —
  `docs/reviews/img/night-lights.png`.

## Found while playing, and fixed

1. **Lamp panels stood half a map away.** The road mesh writes its vertices in scene-centred metres; the first glow
   call passed map metres, so the panels were never in view. Fixed by subtracting the half-map offset, and the road
   test now pins every panel inside the map and over the street, which fails on the old code.
2. The preview pane's screenshots lag by up to half a minute, so the first looks showed a day scene while the clock
   read night. The scene's own `light()` hook (background `#2c3f5e`, sun 0.7, hemi 0.55) settled it; the picture above
   is a night frame.

## Known limits (deliberate)

- Windows a placed model lights from an **emissive map** stay dark: the merged buffer has no textures, and glowing
  the whole brick wall instead of its panes would be wrong. The models' separate lamp heads, signs and glass
  materials do glow.
- Service, utility and landmark meshes keep their plain vertex colours at night.
- No light pools on the ground and no ambience change (§6) — both outside this piece.

## Doubts for Claude

- The three glow meshes are three extra draw calls; with 3,000 buildings the window pane count is the thing to watch
  (§12 wants the lights cheap). If it shows up, the panes can be limited per building or merged into one buffer.

## Fixed after the commit (owner report, same day)

**The lit panes hung above a half-built building.** The 1.2 s rise-in squashes everything inside a new footprint,
but it only reached the lit walls: the panes sat at full height while the box grew under them. Two causes, both fixed
in `CityScene.tsx`:

1. **The night material never had the rise.** The rise shader is now one function (`addRiseShader`) shared by the
   walls and the buildings' night lights, with a 0.25 m wider box because a pane stands 5 cm proud of its wall;
   the road and decor lights keep the plain material (no rise).
2. **Three cached the shader program by `onBeforeCompile.toString()`.** Both night materials came from the same
   function, so the second one reused the first compiled program (no rise), which is why the first attempt changed
   nothing. `customProgramCacheKey` now says `night` or `night-rise`.

**Checked in the running game:** with the rise slowed to 25 s for the test, a three-floor house grew with all its lit
panes staying on the moving wall, and nothing floated above the roof (the same shot before the fix showed panes
hanging over a one-floor wall). Set back to 1.2 s afterwards, where the house and the street lamps look as before;
console clean. A new unit case,
*keeps every pane inside the footprint its walls rise from*, pins the geometry rule the box relies on.
