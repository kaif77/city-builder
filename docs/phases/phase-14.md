# Phase 14 — Saves and modes

Status: **BUILT, TESTED AND APPROVED BY THE OWNER (2026-11-19)** — P-14.1 … P-14.6 in this session and P-14.7 (the
map editor) in Phase 14B. Steps 1–5 are committed (`acd3539`, `7e2128a`, `efd71f9`, `0d707da`, then `c6995c7`, `6f83024`, `20a31ef`); the follow-up **P-14B.6** (the map library screen and the city → map button, closing the last two REVIEW rows) is uncommitted until the owner says "yes". The next phase is 15; its spec pass comes first.

Original plan status (2026-11-19): spec pass done and every question answered; no code written at that point. Plan source:
*Agent Build Spec — Original City Builder.md* section 11. Building starts only after the owner writes
**"Approve phase 13"** and **"go"** for this phase.

**Goal:** Album, autosave, export/import, migrations, Sandbox/Classic/Tough, achievements, map editor.

## Specs used in this phase

Checked against the spec files themselves on 2026-11-19 (the earlier table said `game-modes: draft`,
which was stale — the spec file and `docs/specs/README.md` both say approved and tested for Phase 12).

| Spec | Status in the file today | Blocks building? |
| --- | --- | --- |
| [saves](../specs/saves.md) | **approved** (2026-11-13) · tested for the Phase 0 slice only; §10/§12/§17 gained the terrain-in-the-save note 2026-11-19 | no |
| [game-modes](../specs/game-modes.md) | **approved 2026-11-19** · tested for Phase 12; the modes half is this phase | no |
| [achievements](../specs/achievements.md) | **draft, 21/21 complete, all 7 questions answered 2026-11-19** | no — only the owner's approval line is missing |
| [map-editor](../specs/map-editor.md) | **draft, 21/21 complete, all 8 questions answered 2026-11-19** | no — only the owner's approval line is missing |

## The 16 answers (owner, 2026-11-19: "take all recommended")

Recorded in `docs/DECISIONS.md` the same day. No approved number is re-opened.

| # | Question | Answer | Plain effect |
| --- | --- | --- | --- |
| 1 | City → map | **1a** | A finished city can become a map: its ground and water only, roads and buildings dropped. |
| 2 | Resources | **2a** | Ground types are the resources (farmland / forest-floor / rock / gravel); no second layer. |
| 3 | Custom map storage | **3a** | The map travels inside the city save, so deleting it from the library cannot break a city. |
| 4 | Start money in the editor | **4a** | A field clamped to 20,000–200,000 ◉ for Classic and Tough. |
| 5 | Map file caps | **5a** | Keep 1 / 3 / 6 MB; real files are about 0.1 / 0.4 / 0.9 MB. |
| 6 | Library limit | **6a** | 50 maps; a map a city is playing cannot be deleted. |
| 7 | Test play | **7a** | A throwaway Sandbox city, discarded when you go back to the editor. |
| 8 | Editor draft | **8a** | Unsaved work is kept every minute and offered on the next visit. |
| 9 | Sandbox and badges | **9a** | Sandbox earns the "made it" badges (first save, 60 minutes, 3 maps, big map, styles), not the numbers badges. |
| 10 | Many Pens | **10a** | Target 3 styles (7 was impossible with four styles in the game). |
| 11 | Car-free | **11a** | 40 % transit share at 20,000 people (60 % was impossible with the 50 % cap). |
| 12 | Ranks | **12a** | Councillor 0 / Deputy Mayor 5 / Mayor 10 / Governor 13 badges. |
| 13 | Survivor | **13a** | Deferred to after v1 with outbreak mode; 14 badges in the MVP. |
| 14 | Badge sound | **14a** | Silent in Phase 14; a `soundKey` waits for Phase 15's audio. |
| 15 | Badge checks | **15a** | Every game day, on save, and when a scenario ends. |
| 16 | Classic/Tough ending | **16a** | Approval below 35 % on a month's last day for 12 months (Classic) or 6 (Tough) ends the city with the takeover screen. |

### Still PROPOSED — sign these with the spec (not part of the 16)

These are small implementation numbers the owner has not been asked yet. They are listed under "Still
PROPOSED" in each spec's Open questions, ready to sign off in one line.

| Spec | Number | Recommended |
| --- | --- | --- |
| achievements | Hour Planner counts one real minute while unpaused | yes |
| achievements | Debt Free counts early payoffs only | yes |
| achievements | the badge popup stays 5 s unless dismissed | yes |
| map-editor | a new map starts at 128 cells | yes |
| map-editor | resize keeps the middle of the old map | yes |
| map-editor | cells cut by a smaller resize are gone for good (no undo) | yes |
| map-editor | undo depth 100 steps (the terrain cap) | yes |
| map-editor | editing a map affects only new cities | yes |
| map-editor | custom maps have no `startBonus` in v1 | yes |
| map-editor | a custom map counts for badges like a built-in one | yes |
| map-editor | map sources: built-in / custom / imported / city-derived | yes |

## What is actually missing in the engine (checked 2026-11-19)

- **No album.** Nothing uses IndexedDB (`grep indexedDB src` → nothing). `createSave`/`parseSave` exist
  and are tested, but **nothing builds a live world from a `SaveData`**, and the title screen's Continue
  and Load Game buttons and the pause menu's Load are disabled placeholders. Ctrl+S in the pause menu
  only shows a toast. This is the largest single piece of Phase 14.
- **Terrain is not in the save.** `world: { seed }` only: a saved city could not restore ground the
  player shaped. `saves.md` §10 now carries the fix and the 3 MB budget.
- **No profile stats** beyond scenario results: `profile.ts` keeps campaigns, challenges and the daily,
  not minutes played, peak population, maps, styles, loans or transit share.
- **The Classic/Tough failure ending is data only.** `modes.json → failureMonths` (12 / 6) is never read;
  no "voted out" screen exists. Tough's ×1.25 costs, +2 interest and random disasters already work.
- **No map library, no `.map` format, no custom map path** in `generateWorldData` (it looks the map up in
  `maps.json` and generates from noise).
- **Resources are ground types**, already: farmland → `farmland`, forest → `forest-floor`, ore → `rock`,
  oil → `gravel` (`trade.json`). The map editor therefore needs no resource layer.
- **Only four city styles exist** (`styles.json`) and **the bus share is capped at 0.50**
  (`traffic.ts`); answers 10 and 11 keep both approved systems untouched.

## The pieces

| Piece | Spec | Status (2026-11-19) |
| --- | --- | --- |
| P-14.1 Save round-trip: world from a `SaveData`, terrain in the save | saves | **built** — `src/save/worldState.ts`, `src/save/bytes.ts`; save version **24** with its migration |
| P-14.2 Album: IndexedDB, cards, Play / Rename / Duplicate / Export / Delete, storage meter | saves | **built** — `src/save/album.ts`, `src/ui/AlbumScreen.tsx`; Continue / Load Game / Load are live |
| P-14.3 Autosave, Ctrl+S, unsaved-changes prompt, two-tab read-only, thumbnails | saves | **built** — `src/ui/useCitySave.ts`, `src/save/tabLock.ts`, `src/save/thumbnail.ts` |
| P-14.4 `.city` export/import plus a fixture for every released version | saves | **built** — `src/save/cityFile.ts`; every save test reads `CURRENT_SAVE_VERSION` |
| P-14.5 Modes finished end to end: Tough tuning in data, the 35 % / 12 / 6 ending, Sandbox rules | game-modes | **built** — `src/engine/cityEnding.ts`, `modes.json → failureApproval`, `TakeoverScreen.tsx` |
| P-14.6 Achievements: profile v2 stats, `achievements.json`, evaluation, popup, Profile screen | achievements | **built** — `src/engine/achievements.ts`, `src/data/achievements.json`, `ProfileScreen.tsx`, `BadgePopup.tsx` |
| P-14.7 Map editor: editor screen, checklist, `.map` export/import, library, wizard Custom section | map-editor | **built and tested — Phase 14B** (below); two library rows still have no player path (REVIEW) |

## Phase 14B — the map editor (the one piece carried over)

The editor is a screen of its own on the terrain engine with its own file format and library: a full session at
this bar, not a tail on the saves work. Nothing of it was half-built. Its steps, in order:

1. **`src/save/mapFile.ts` and `src/engine/mapEditor.ts`** — the `.map` object (sizes corrected to 80 / 320 / 720 KB
   raw), the four checklist rules (name, edge road, dry start, size), start-money clamping, resize keeping the middle,
   the 100-step undo, city → map conversion. Tests for every §3 validation row and every §17 row.
   **BUILT 2026-11-19** — `src/engine/mapEditor.ts`, `src/save/mapFile.ts`, `src/data/mapEditor.json` and
   `src/engine/mapEditor.test.ts` + `src/save/mapFormat.test.ts` (39 cases); `bytes.ts` gained the gzip helpers.
   Rows 10 (library cap), 11 and 12 (a city on a custom map) and the UI rows belong to steps 2–4.
2. **The map library** — a `customMaps` store in the album's own database, the 50-map cap, a map in use refusing
   deletion, one-minute drafts, corrupt entries skipped.
   **BUILT 2026-11-19** — `src/save/mapLibrary.ts` and `src/save/mapLibrary.test.ts` (15 cases); the album database
   went to version 2 so it creates both stores (a version-1 database upgrades on open).
3. **The editor screen** — the Phase 1 terrain tools, the Ground palette naming each resource, the Edges and Start
   tools with the green/red preview, the checklist, Details, Save / Test play / Export / Import / Back, 1440 and
   375 px.
   **BUILT 2026-11-19** — `src/ui/MapEditor.tsx` + `src/ui/EditorScene.tsx` (the game's own chunks, water and skirt,
   the start flag, edge stubs and the cell under the pointer), `src/engine/mapWorld.ts` (a world aliasing the map's
   arrays), `paintGround`/`groundPalette`/`MapHistory.record` in `mapEditor.ts`, `strokeBefore` in
   `terrainEditor.ts`, the menu entry and a screen route. Save / Export / Import are wired to the library and the
   `.map` file; **Test play is disabled until step 4**. 10 UI tests, 3 engine tests, screenshots at both widths.
   Note: the game has no paint-ground tool, so `paintGround` is editor-only.
4. **Test play and the wizard** — a throwaway Sandbox city built from stored arrays, back to the editor discarding
   it, the wizard's Custom section, and a city on a custom map carrying `world.customMap` inside its save.
5. **Closing pass** — browser case, play-test, reference comparison, review note, queue row, spec marked tested.

The saves work already leaves the two hooks this needs: `world.customMap` is reserved in the save shape and
`generateWorldData` is the only place that turns a map into a `WorldInit`.

### The 5-line plan (written 2026-11-19, waiting for the owner's "go")

1. **Map model and the `.map` file** — `src/engine/mapEditor.ts` + `src/save/mapFile.ts`: a map made from the four
   ground arrays, the four checklist rules (name, road edge, dry start, size), start money clamped to
   20,000–200,000, resize keeping the middle, 100-step undo, city → map, and the pack/unpack of a `.map` (16-bit
   heights, a byte a type, 16-bit water, edges as fractions, thumbnail). Every §3 refusal and every §17 row tested.
2. **The library** — a `customMaps` store in the album's database: save/load/delete with its confirmations, 50-map
   cap, a map a city is playing refuses deletion (the album knows which `mapId` each city uses), corrupt entries
   skipped, and the one-minute draft offered on the next visit.
3. **The editor screen** — menu → **Map editor**: the Phase 1 terrain tools drawn on the same chunks, the Ground
   palette naming each resource, the Edges and Start tools with the game's green/red hover preview, the checklist,
   the Details card, the top bar (name, size, Save, Test play, Export, Import, Back), the draft prompt, 1440 and
   375 px.
4. **A city on a custom map — BUILT 2026-11-19 (unreviewed by Claude; committed as `0d707da`).** `generateWorldData` gained the
   stored-arrays path (`mapWorldInit`, arrays aliased, no trees or scenery, the map's own size enforced); Test play
   drops into the map as it stands through `GameScreen testPlay` (no save, no city lock, a bar saying nothing is
   kept) and Back reopens the same map in the editor; the wizard's map step gained a **Custom** section (the library,
   hidden when empty, one size, the map sent as `NewCityConfig.customMap`); and the map travels inside the city save
   (`world.customMap` in save version 25, migration 24 → 25, refused when neither the save nor the build has the
   map). The editor's Save now stores a 256 px picture. Played in the browser 2026-11-19 (edge click → checklist
   green → Test play → city → Back → Save → wizard Custom → a city on the map, console empty). Note:
   `docs/reviews/p-14b-4-custom-map-city-for-claude-review.md`.
5. **Closing pass — BUILT 2026-11-19 (uncommitted, unreviewed by Claude).** `tests/e2e/phase14b.spec.ts` (2
   cases: 1440 × 900 draws a map, test-plays, saves and starts a city on it; 375 × 740 paints, turns green,
   test-plays and fits the width), both green with empty consoles; two full play-test passes at both widths
   (raise, pond, undo/redo, edge links, start refused and moved, pan/zoom, Details clamp and 48-character
   name, resize up and down, Save, Export, Import with its copy, a bad file, Test play, Esc on unsaved work)
   found **one bug — Esc did not cancel the leave prompt — now fixed** with a unit test; the reference
   comparison row updated in `docs/reviews/phase-14-vs-reference.md`; the note
   `docs/reviews/p-14.7-map-editor-for-claude-review.md` and the queue row added; `map-editor.md` marked
   tested with two REVIEW rows; PROGRESS updated; the prompt rewritten for Phase 15. **Not built:** a map
   library screen (so a saved map cannot be reopened in the editor or deleted) and a city → map button; both
   functions are built and tested.
6. **The two missing player paths — BUILT 2026-11-19 (uncommitted, unreviewed by Claude).** Owner order: "before
   Phase 15". **Main menu → Your maps** (`src/ui/MapLibraryScreen.tsx`, the album's card layout) lists the
   library, opens a saved map again in the editor and deletes one after asking with `msg.editor.confirmDelete`;
   a map a city is playing refuses deletion and names the cities (`msg.editor.mapInUseNames`), and an entry that
   cannot be read is skipped by `listMaps` as before. **Pause → Make a map from this city** runs `cityToMap` on
   the live world (ground and water only, edge links guessed from border roads, the city's own start) and opens
   the result in the editor, unsaved, so it can be edited before saving (§21). `MapLibraryScreen.test.tsx` 4 cases
   (empty, list and open, delete-after-asking, in-use refusal) and the browser case "the library opens a saved map
   again and deletes it after asking", plus the pause path at the end of the 1440 case and a 375 px width check.
   Both REVIEW rows are closed in `map-editor.md` §18.

The eight PROPOSED numbers of `map-editor.md` (128-cell default, middle-keeping resize, cut cells gone, 100-step
undo, edits affect new cities only, no `startBonus`, custom maps counting for badges, the four map sources) were
recorded as signed by the owner's 2026-11-19 "go" in DECISIONS, so nothing here is waiting on a new answer.

## 5-line plan

1. **Saves first:** build a live world from a `SaveData`, store the ground in the save, bump the version
   with its migration, and prove the round trip at 128 / 256 / 384.
2. **Album and autosave:** one IndexedDB database (cities + maps + the editor draft), cards with Play /
   Rename / Duplicate / Export / Delete, the storage meter, autosave every minute and on close, Ctrl+S,
   the unsaved-changes prompt, two tabs read-only, thumbnails.
3. **Export/import and old saves:** the `.city` file, import with a new id on a duplicate, `tooNew` and
   `badFile`, and a fixture for every released version loaded through its migrations.
4. **Modes and achievements:** Tough's tuning checked in data, the 35 % / 12 / 6 month ending with its
   screen, Sandbox rules; then profile v2 with stats, the 14 badges, the popup, the feed post and the
   Profile screen.
5. **Map editor and the closing pass:** the editor on the terrain engine (ground = resources, edge links,
   start cell, start money), the `.map` file and library, the wizard's Custom section; then tests for
   every rule and transition, a play-test at 1440 and 375 px, the per-piece review notes, the test-queue
   rows, the reference comparison, the Phase 14 report and the next session prompt.

## Done when

- Every spec above is marked **tested** in [`/docs/specs/README.md`](../specs/README.md).
- Every validation rule, variant row and lifecycle transition in those specs has a passing test.
- Owner has played the build and approved the phase. ☑ **2026-11-19 — "Approve phase 14".**
