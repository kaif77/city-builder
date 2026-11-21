# P-14B.3 — the map editor screen: for Claude review

Phase 14B step 3 (`docs/specs/map-editor.md` §2, §3, §5, §6, §11, §13, §17 UI rows).
Built 2026-11-19 by Freebuff. **Unreviewed by Claude.** Screenshots: `docs/reviews/img/map-editor-1440.png`,
`docs/reviews/img/map-editor-375.png`.

## What was built

| File | What it does |
| --- | --- |
| `src/ui/MapEditor.tsx` | The screen: top bar (Back, name, size, Save, Test play, Export, Import, Details), the terrain toolbar with brush/strength/soft, the Ground palette, Edges and Start, Undo/Redo, the checklist, the Details card, the draft prompt, the shrink confirmation, the leave dialog, the save/export/import toasts, hotkeys. |
| `src/ui/EditorScene.tsx` | The ground: the game's own `buildChunkMesh` / `buildWaterMesh` / `buildSkirtMesh` chunk by chunk, drained from `world.dirtyChunks` each frame; a start flag, one stub per edge link, and the cell under the pointer (green/red for Edges and Start, a plain outline for terrain tools). Camera: drag/right-drag/two-finger pan, wheel and pinch zoom. |
| `src/engine/mapWorld.ts` | `mapWorldInit(map)` builds the game's `TerrainWorld` **aliasing the map's own arrays** — one truth, no sync pass — with the links in cells and Sandbox meta so the editor charges nothing. |
| `src/engine/mapEditor.ts` | Added `groundCells`, `paintGround`, `groundPalette` (the ground and the resource `trade.json` gives it) and `MapHistory.record/pickCorner/pickCell`, which turn the terrain editor's own before-values into one undo step. |
| `src/engine/terrainEditor.ts` | One addition: `strokeBefore`, the changed corners/cells of the stroke that just finished, kept past the stroke's scratch maps. Nothing else in the engine changed. |
| `src/ui/TitleScreen.tsx`, `src/App.tsx` | Main menu → **Map editor**, its own screen, Back returns to the menu. |
| `en.json`, `styles.css` | 48 `editor.*` keys and the screen's layout at 1440 and 375 px. |

## Decisions worth checking

1. **Ground painting is editor-only.** The game has no paint-ground tool in `terrain.json` (the spec's §2.5
   lists one, but Phase 1 never shipped it), so `paintGround` sits in the map model and does not appear in the
   city's Terrain panel. The resource is still the ground type, read by `industry.ts → resourceRefusal` as written.
2. **One map object, edited in place.** `MapHistory` holds the map it was made with, so every edit mutates that
   object (edges, start, name, description, tags and money included) and a revision counter re-renders. A resize
   replaces the arrays and clears the history, as §4 requires.
3. **Undo after a stroke** is `editor.strokeBefore` → `MapHistory.record`. Undo/redo marks every chunk dirty
   (`markAllDirty`) rather than the step's own cells: `MapStep` keeps indices, not the chunk list. A 384² undo
   rebuilds 144 chunks once — measured only by eye, not with a timer.
4. **Start money field** clamps on every keystroke, so typing `5` already shows `20000`. That is the "field stops at
   the limit" rule; it makes clearing the field awkward (use the browser's select-all). Worth a look.
5. **The draft prompt appears on open** when a draft exists; it is written every 60 s only while something changed
   and no stroke is held, and discarded on Save and on Discard.
6. **Test play is present but disabled** with "Test play arrives with the next step" — step 4 builds it.
7. **No thumbnail** is stored by Save yet (`saveMap(map, '')`): the album cards will show an empty picture until
   step 4/5 adds the canvas snapshot.

## Fixed after the owner's first look (2026-11-19)

1. **The pale rectangle over the map.** The hover marker was one flat, translucent cream quad sized to the
   whole brush and drawn just above the ground; near the map's far edge it read as an unexplained pale rectangle.
   It is now a **one-cell fill plus a brush-sized outline** (`THREE.EdgesGeometry` rim, green, red when refused),
   so the brush is shown by its rim and no large translucent fill is drawn. Verified at 375 px with the pointer
   over the map: only the small cell marker appears.
2. **Start money snapped while typing.** The field clamped on every keystroke, so typing `5` showed `20000` and
   clearing it was impossible. The field now keeps exactly what is typed (the model is clamped silently as you
   type, so a saved map is always inside 20,000–200,000), and it **clamps the visible number when you leave the
   field**: type `5000`, tab out, read `20000`; clear it and it stays empty with the placeholder "the mode's own",
   which means the mode's base. Verified by hand in the browser and by a unit test.

## Checks run

- `npm run lint` clean, `npx tsc -b` clean, **1,971 unit tests in 113 files** (`MapEditor.test.tsx` 10 cases,
  `mapEditor.test.ts` 29, `mapLibrary.test.ts` 15, `i18n.test.ts` 12), `npm run build` clean.
- Browser: menu → editor at 1440 and 375 px, layout and console checked (empty); a Hill stamp was placed with the
  mouse and the Undo button became live; the draft prompt appeared on reopening with a stored draft. Not done:
  drawing a raise stroke by hand, edges/start with the mouse, a resize, and the save/export/import round trip in
  the browser — the unit tests cover the model, not the pointer path.

## Doubts for Claude

- The pointer path (`rayHitTerrain` → cell → `onDown`/`onTick`/`onUp`) is only exercised by hand in the screenshot
  session, and a brush stroke needs the 90 ms held-tick loop running; a single click with a brush tool does nothing
  (as in the game).
- The camera keeps one distance for all sizes (`mapMeters × 1.75`, tilt 1.02 rad). A 384² map is one long zoom out.
- The hover tint is one flat plane at the cell's height; on a steep slope it will cut into the ground.
- `mapWorldInit` imports `DEFAULT_STYLE_ID` from `wizard.ts` (no cycle today, but it is a UI-ish import from the
  engine's map module).
