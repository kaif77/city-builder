# P-14B.4 — a city on a custom map, Test play, the Custom section: for Claude review

Phase 14B step 4 (`docs/specs/map-editor.md` §6, §7, §9, §10, §12, §17 rows 11–12).
Built 2026-11-19 by Freebuff. **Unreviewed by Claude.** Nothing committed yet.

## What was built

| File | What it does |
| --- | --- |
| `src/engine/mapGen.ts` | `NewCityOptions.customMap`: handed a map, `generateWorldData` returns `mapWorldInit`'s world instead of generating one, and refuses a `size` the map does not have. Nothing else about the four built-in maps changed. |
| `src/engine/mapWorld.ts` | `mapWorldInit` now puts the map on the world (`customMap: map`), so a city knows where its ground came from. Its preview style fallback reads `styles.json` instead of importing the wizard, because `mapGen` imports this file and the wizard imports `mapGen`. |
| `src/engine/world.ts` | `WorldInit.customMap` and `TerrainWorld.customMap` (type-only import of `CustomMap`, so no runtime cycle). |
| `src/engine/wizard.ts` | `NewCityConfig.customMap` / `customThumbnail`, `sizesOf(state)`, `setCustomMap(state, map, thumbnail)`, `nextStep` skips the built-in map list for a custom map, `setMap` drops it, `toNewCityConfig` carries it. |
| `src/ui/NewCityWizard.tsx` | The map step's **Custom** section: the library's cards (picture, name, size, tags), the picked map in the big panel instead of the built-in carousel, exactly its own size on the name step. Hidden while the library is empty. |
| `src/ui/LoadingScreen.tsx` | A custom map's card picture on the loading screen; a built-in map still has its look drawn. |
| `src/save/worldState.ts` | `captureSave` writes `world.customMap` (the `.map` payload); `worldFromSave` builds from that payload when it is there — before it consults the library, which it never does — and throws for a map id this build does not know and the save does not carry (§15). |
| `src/data/saves.json`, `src/save/migrations.ts` | Save version **25** with an identity migration 24 → 25 (older saves were always on a built-in map). |
| `src/ui/useCitySave.ts` | `persist: false` for Test play: no city lock, no autosave, no write, and `saveNow` answers `readonly` so nothing is stored by accident. |
| `src/ui/GameScreen.tsx` | `testPlay`: the bar ("nothing here is saved") with **Back to the editor**, and Main menu / New city leave straight away instead of asking to save. |
| `src/App.tsx` | The `testplay` screen: the editor's map becomes a Sandbox world with a starting road, the editor's map is kept so Back reopens it, and the test city is dropped on the way back. |
| `src/ui/MapEditor.tsx` | **Test play** live once the checklist is green (refusal message otherwise, no save first); **Save** draws the map with `renderThumbnail` at 256 px and stores it with the map. |
| `en.json`, `styles.css` | `editor.testPlayHint` / `testPlayBar` / `testPlayBack`, `wizard.customMaps…`, the bar and the section. |

## Decisions worth checking

1. **The map is aliased, not copied, into the world** — the same rule as the editor (one truth). A city on a custom map
   therefore shares its arrays with the map object the wizard loaded; strokes in the *editor* are what write them.
2. **A custom map's city starts with no trees and no scenery.** The map has no brush for either and generation is
   skipped entirely, so the ground is exactly what the player drew — and bare. This is the literal reading of §7.
3. **The map travels in the save as the `.map` payload**, so `mapFormat` and the same reader validate it; the 5-byte a
   cell ground is then stored twice (once as the map, once as the city's own ground). The city's own ground is what
   plays, which is what keeps the city's terraforming.
4. **Save version 25 with an identity migration.** `world.customMap` is optional, so a step that adds nothing would load
   fine, but the chain stays full and the version says the block exists.
5. **Test play is Sandbox**, in the preview style (`american-hometown` unless the map is opened with a style), with the
   map's own start money rule untouched; it gets the same starting road a new city gets (`addStartingRoad`).
6. **Coming back from Test play remounts the editor**: the map is the same object, so the ground survives, but tool,
   brush, undo history and the "not saved yet" line start again. The map stays dirty-free, because nothing was saved.
7. **The Custom section is hidden, not empty**, while the library has no maps; a player who has never opened the editor
   sees the four built-in maps and nothing else.

## Doubts for Claude

- Is "no trees on a custom map" acceptable, or should a custom map get the generator's trees where the ground is
  forest floor? That would mean running part of `generateWorldData` over stored arrays.
- The city save now carries the map *and* the ground: at 384 cells that is about 1.1 MB of base64 on top of the
  0.5 MB ground, against the 3 MB budget. Worth deduplicating (store the map only when the city's ground differs)?
- `worldFromSave` throws on an unknown map id — the album turns that into `msg.save.badFile` and offers the autosave.
  Is that the §15 behaviour the spec wants, or should it fall back to a built-in map?
- Test play uses the editor's map object directly; a stroke inside the test does **not** write the map (the editor is
  mounted again from the same object, which has not changed). Confirm that "test play never changes the map" is right.

## Verified

`npm run lint` clean, `npx tsc -b` clean, **1,983 unit tests in 114 files**, `npm run build` clean.

New tests: `src/engine/mapWorld.test.ts` (4 — arrays aliased, no trees or scenery, the map on the world, a wrong size
refused), `wizard.test.ts` (4 — one size, the pick, the map step, the config and the drop), `worldState.test.ts` (3 —
the map written and read back without the library, the city's own ground winning, an unknown map refused),
`MapEditor.test.tsx` (1 — Test play shut until green, then handing the map over).

## Not verified in the browser

The library in this browser is empty and the editor's canvas did not take synthetic pointer events, so a map could not
be made checklist-green by hand in this session. So **Test play → the city → Back**, and **the Custom section with a
saved map in it**, were not seen working in a browser; the parts either side were: the editor opens with Test play
correctly disabled, the wizard renders and hides the Custom section while the library is empty, and the console is
empty. Both flows are in `docs/reviews/CLAUDE_TEST_QUEUE.md` for a human pass.
