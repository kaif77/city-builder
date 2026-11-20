# Map Editor

Status: approved 2026-11-19 (owner: "go") · **built and tested 2026-11-19 (Phase 14B, including the library
screen and the city → map button in P-14B.6)**

## 1. Purpose
Let the player shape their own ground and start a city on it: hills and water, the resources industry
needs, the roads that leave the map, the cell the city begins on. A finished map is saved to the
player's own list and can be played in Sandbox, Classic or Tough, or exported as one file and shared.
The editor is a calm drawing tool, not a game: it costs nothing and can be undone freely.

## 2. Core functionality

1. **Where it lives.** Main menu → **Map editor**. It is its own screen (not the game) and never runs a
   simulation. Esc or **Back** returns to the menu; unsaved work is offered to save first.
2. **A new map** starts as a flat plain at the middle height, 128 cells a side (PROPOSED default),
   with no water, no edge, one start cell in the middle and the name "Untitled Map".
3. **Size** is picked when the map is created or resized: 128, 256 or 384 cells a side, from
   `maps.json → sizes` (the same three the built-in maps offer). Resizing keeps the middle of the old
   map. PROPOSED.
4. **Terrain tools are the Phase 1 tools, free and unlocked**: raise, lower, flatten, level, smooth,
   paint ground, dig water, fill water. The strokes are `src/engine/terrainEditor.ts` exactly as in the
   game, with the same brushes (S/M/L/XL), soft edges and the 100-step undo (PROPOSED: the game's own
   cap). No money is charged and no mode gate applies.
5. **Resources are ground types, not a second layer.** This is the design that fits the engine:
   `trade.json → resources` maps farmland → `farmland`, forest → `forest-floor`, ore → `rock`,
   oil → `gravel`. Painting ground in the editor is therefore painting the resource; a raw industry
   card already refuses off its resource (`industry.ts → resourceRefusal`). The ground palette shows
   each type with the resource it carries, in our own words.
6. **Edge connections** are painted on the outer ring of cells: click a border cell to add a **road**
   or a **water** link, click again to remove it. At least one road link is required (§3). They are
   stored the way `maps.json` stores them (a fraction of the side, so all three sizes keep the link in
   the same place).
7. **The start cell** is a marker the player drags (or clicks) onto buildable, dry land. It is where
   the city's first road and camera begin. Default: the flattest dry cell nearest the middle.
8. **Start conditions** are fields beside the map: name (max 48 characters), description (max 280),
   up to three tags from the existing tag keys, and **start money** for Classic/Tough — a number in
   20,000–200,000 ◉ (answered 2026-11-19), with the mode's own base used when the field is empty. Sandbox
   ignores it. A map may not set a different unlock ladder or taxes.
9. **The checklist panel** (right side) lists what still blocks export and turns each row green as it
   passes: a name, a start cell on buildable land, at least one road link, a size.
10. **Test play** builds a world from the map's own arrays — no generation — and drops the player into
    it in Sandbox with unlimited money. **Back to the editor** returns and discards the test city;
    nothing from a test is saved (answered 2026-11-19).
11. **Saving** keeps the map in the player's library (IndexedDB, same database as the save album, a
    `customMaps` store). The editor also keeps a draft of the work in progress, rewritten every minute,
    so a closed tab loses at most a minute.
12. **Export** writes a `.map` file; **Import** reads one and adds it to the list with the tag "Custom".
    The wizard's map step gains a **Custom** section under the four built-in maps.

## 3. Validation

| Blocked case | Rule | Message key → English |
| --- | --- | --- |
| No edge road connection | export/save refused | `msg.editor.needsEdge` → "Add at least one road connection at the map edge." |
| Empty name | export/save refused | `msg.editor.nameEmpty` → "Give the map a name." |
| No start cell, or the start cell is water or too steep | export/save refused | `msg.editor.needsStart` → "Put the start marker on dry, gentle ground." |
| Map smaller than 128 or larger than 384, or not one of the three sizes | new/resize refused | `msg.editor.badSize` → "Pick 128, 256 or 384 cells." |
| Import of a non-map file | import refused | `msg.editor.badFile` → "That file isn't a map." |
| Import of a map from a newer format | import refused | `msg.save.tooNew` → "This city was made in a newer version. Update the game to open it." (shared key) |
| Start money outside 20,000–200,000 | the field clamps, not a message | the value stops at the limit, with the range written under the field |
| Name over 48 characters | the field stops at 48 | a counter shows "48/48" |
| Library full (50 maps) | save/import refused | `msg.editor.libraryFull` → "Your map list is full. Delete a map first." (answered 2026-11-19) |
| Delete a map a city is playing | refused, with the cities named | `msg.editor.mapInUse` → "A city is playing this map. Delete that city first." |
| Delete a map | asked first | `msg.editor.confirmDelete` → "Delete {name}? This can't be undone." |

## 4. Edge cases

- **Water-only map:** allowed, as long as there is a road link; only the start cell must stay dry.
- **Road link under water:** allowed (it becomes a bridge on the first road); the checklist says so.
- **Two road links on one edge cell:** one per cell; clicking a second time removes it.
- **Resize down:** cells outside the new bounds are dropped after a confirmation
  (`msg.editor.resizeCuts`); undo does not restore them (PROPOSED).
- **Paint after a save:** the map is marked dirty; leaving the editor offers Save / Discard / Cancel.
- **Import a duplicate id:** the imported copy gets a new id and " (copy)" after its name (the same
  rule the saves spec uses for duplicate cities).
- **Import a map with an unknown tag or height out of range:** clamped, with one console warning; the
  map still loads.
- **A city on a custom map:** the map travels **inside the city save**, so importing the city file on
  another computer brings its ground with it, and deleting the map from the library never breaks the
  city (answered 2026-11-19).
- **A built-in map id in an imported file:** refused (`msg.editor.badFile`), so a custom map can never
  shadow a built-in one.
- **A map edited after a city started on it:** the city keeps the copy it started with; the edit affects
  only new cities. PROPOSED.
- **384² map:** painting is the game's terrain path, which is already sized for it.
- **Tab hidden mid-stroke:** the stroke ends where it was, as in the game.

## 5. Controls & UI

- Toolbar (left): terrain tools with their brush and strength, the water tools; a **Ground** palette
  that names each ground and the resource it carries; **Edges** and **Start** as their own two small
  tools; Undo / Redo; the checklist.
- Top bar: map name, size picker, Save, Test play, Export, Import, Back.
- Mouse: drag to paint, click for one-shot tools; the game's existing green/red hover preview applies to
  the editor's own tools (Edges, Start) with a reason on red.
- Hotkeys: the game's terrain hotkeys (B/N/M… as they are), Ctrl/⌘+Z undo, Ctrl/⌘+Shift+Z redo,
  Ctrl/⌘+S save, Esc leaves the current stroke, then the editor.
- Touch: one finger paints, two fingers pan/zoom, as in the game.
- The map's name, description and tags sit in a small **Details** card, opened from the top bar.

## 6. Feedback

- Cursor-following brush outline and the existing terrain preview tint.
- The checklist ticks with a short animation and its blocked rows say the same words as the messages.
- Save: a toast "Map saved" plus the "saved just now" line, as the game's saves have.
- Export/Import: "Map exported" / "Map imported — it's in your map list".
- Test play: a small banner "Test play — nothing here is saved" with **Back to the editor**.

## 7. Effects on other systems

- **Wizard / maps list:** the Custom section reads the library; a custom map appears with its name,
  description, tags and sizes. `mapGen.ts → generateWorldData` gets a second path that builds a world
  from stored arrays instead of noise (the same `WorldInit` shape), so everything downstream — roads,
  zones, services, traffic, saves — is unchanged.
- **Saves:** a city on a custom map stores the map block inside its save (§10); the album card shows the
  map's own name. Save version goes up by one for that block (the exact number is set by the saves work
  in the same phase; tests read `CURRENT_SAVE_VERSION`).
- **Terrain engine:** read-only reuse of `TerrainEditor`, `terrainTools` preview and the brush sizes.
- **Industry/trade:** a painted `rock` or `gravel` cell is what lets an ore mine or an oil well work;
  farmland and forest likewise. No new engine.
- **Saves/album:** the map library shares the database, not the city store.
- **Achievements:** World Traveller counts a custom map only if it is in the library.

## 8. Game balance

The editor is player content, so there is no price and no reward. Two exploits and their fixes:

- **A map with a river of gold:** start money is clamped to 20,000–200,000 (answered 2026-11-19) and may not set
  taxes, unlocks or bonuses; a map cannot hand a player a free economy.
- **Trivial maps for badges:** a flat map with a huge start purse would make a population badge easy.
  The clamp above and the Sandbox exclusion in `achievements.md` cover it; PROPOSED: a custom map counts
  for badges exactly like a built-in map of the same size.

## 9. Game modes

Custom maps are playable in Sandbox, Classic and Tough, and may be offered to a scenario only if a
future scenario names them (not in v1). In Classic and Tough the map's start money replaces the mode's
base, then the map's own bonus does not exist (custom maps have no `startBonus` in v1). PROPOSED.
Sandbox ignores start money and starts unlimited.

## 10. Data & saving

- **`.map` file** (JSON, gzip like a save):
  `{ mapFormat, gameVersion, id, name, description, tags, size, seed, heights, types, water, edges,
  start, thumbnail }` where `heights` is one 16-bit integer a cell (centimetres), `types` one byte a
  cell, `water` the same, `edges` the border links as fractions, `start` in cells, `thumbnail` a small
  PNG data URL.
- **Library entry:** the same object plus `createdAt`, `updatedAt`, `lastSize`. Stored in IndexedDB,
  `customMaps` store, keyed by id. A draft is a second entry keyed `draft`.
- **In a city save:** `world.customMap` (the same object, thumbnail dropped) so the city is
  self-contained. A built-in map keeps today's `world: { seed }` and stores nothing else.
- **Versions:** `mapFormat: 1` today; a newer file is refused with `msg.save.tooNew`; an older one is
  migrated by one function per step, exactly as saves are.
- **Sizes (corrected 2026-11-19):** a cell costs 5 bytes on disk — height 2, type 1, water 2 — so the arrays are **80 KB / 320 KB / 720 KB** raw at 128 / 256 / 384. Base64 in the JSON makes the file about **0.1 MB / 0.4 MB / 0.9 MB**, and less gzipped. The 1 / 3 / 6 MB caps in §19 are ceilings with six to nine times the headroom, not the expected size.

## 11. Undo/redo

Every stroke is one step, as in the game's terrain editor: heights, ground types and water in one
record. 100 steps (PROPOSED: the game's own cap from `terrain.json`). Undo/redo also covers adding or
removing an edge link and moving the start cell. **Not undoable:** a name or description edit (normal
text fields), a resize after its confirmation, deleting a map from the library, importing a file — each
asks first where it matters.

## 12. Performance

- Painting a 384² map is the game's existing terrain path: one stroke touches at most a brush of cells
  and redraws one terrain chunk, which already holds 60 FPS on a mid-range laptop.
- Building a world from stored arrays is one copy pass (~147k cells, under 20 ms) instead of noise
  generation; the loading screen's existing budget covers it.
- Memory in the editor is larger than the file because the live world uses 32-bit arrays: a 384² map holds about 0.6 MB of heights + 0.14 MB of types + 0.6 MB of water. The 16-bit file is 0.7 MB (§10).
- The draft autosave serialises ≤ 2 MB a minute off the stroke path, never in the middle of one.
- The thumbnail is one small canvas render at save time, as the city album's is.

## 13. Platforms & inputs

Desktop is the recommended way to draw (mouse + keys). Touch works with one-finger paint and
two-finger pan, but the checklist and Details card are built to fit 375 px width. Keyboard-only: every
control is Tab-reachable, Enter/Space activates, and the arrow keys move the start marker one cell at a
time. Latest Chrome, Edge, Firefox and Safari; Safari storage quota is handled by the same check the
album uses.

## 14. Languages & accessibility

- Every label, tooltip, checklist row and message is an i18n key. The map's **name and description are
  the player's own text** and are not translated (the spec's own rule).
- Tags use the existing `map.tag.*` keys.
- Colour is never the only signal: the checklist uses a tick and words; the edge tools use an icon and
  a label; the start marker has a flag shape.
- Long names wrap in the card and the wizard; a 48-character name is the limit that keeps a card tidy.
- Dates in the library use the player's locale.

## 15. Stability & errors

- **Closed tab mid-edit:** the one-minute draft is offered on the next visit ("Continue your unsaved
  map?"). Discarding deletes it.
- **Corrupt library entry:** it is skipped, the list still opens and one console warning names it; the
  player can delete it.
- **Import of a hand-edited file with wrong lengths:** refused as `msg.editor.badFile` rather than
  producing a broken world.
- **A save whose `world.customMap` is missing** (hand-edited): the city falls back to the built-in map
  of the same id if there is one, otherwise it refuses to load with the album's normal corrupt-save
  message and offers the latest autosave.
- **Out of storage:** save/import refused with `msg.editor.libraryFull` (or the album's `msg.save.noSpace`),
  the work in progress stays in memory.

## 16. Art & assets

- No new models: the editor draws the same terrain as the game (chunks, trees, water plane).
- Two small code-drawn bits: the start marker (a flag pole and pennant) and the edge-link marker (a
  little road stub or water ripple), both original and code-only.
- Icons for the toolbar reuse `CategoryIcon`/terrain glyphs; no third-party art, nothing to licence
  beyond what `/docs/ASSETS.md` already records for Phase 1.
- Detail levels: the editor uses the same three terrain LODs as the game; the markers are flat sprites
  at every distance (no LOD needed).

## 17. Testing

Unit (`src/engine/mapEditor.test.ts`, `mapFormat.test.ts`):
- Given a new map, Then it is flat, 128 a side, has one start and no edge, and fails the checklist.
- Given a map with no road edge, When saved or exported, Then `msg.editor.needsEdge`.
- Given an empty name, Then `msg.editor.nameEmpty`.
- Given the start on water or on a slope tier `blocked`, Then `msg.editor.needsStart`.
- Given each size (128 / 256 / 384), When exported then imported, Then heights, types, water, edges and
  start round-trip exactly (three cases, the variants table).
- Given a file with a newer `mapFormat`, Then `msg.save.tooNew`.
- Given a non-JSON or wrong-length file, Then `msg.editor.badFile`.
- Given an imported map, Then it is listed with "Custom" and its id is new if it was a duplicate.
- Given a built-in map id in the file, Then `msg.editor.badFile`.
- Given 50 maps, Then `msg.editor.libraryFull`; given 49, Then it saves.
- Given a city on a custom map, When saved and loaded, Then its ground is identical and still there
  after the map is deleted from the library.
- Given a map edited after a city started, Then the city keeps its copy.
- Given the start-money field, Then 5,000 clamps to 20,000 and 500,000 to 200,000; empty uses the mode's
  base.
- Given a road edge on a water cell, Then the checklist passes.
- Given resize from 384 to 256 with a confirmation, Then the outer cells are gone and undo does not
  restore them.
- Given an unknown tag in an imported map, Then it loads with a console warning.

UI (`MapEditor.test.tsx`): the checklist rows change as the map changes; the palette names each ground's
resource; Details limits the name to 48; the toolbar is Tab-reachable.

Browser (part of the Phase 14 case at 1440 px and 375 px): menu → editor → paint a hill and dig a pond →
add a road edge → move the start → the checklist turns green → Save → Test play loads the map → back →
the map appears in the wizard's Custom list and a city starts on it; console empty.

## 18. Documentation & sign-off

Status **approved 2026-11-19** (owner: "go"), completed to 21 aspects on 2026-11-19 against the engine, with
every open question answered (owner: "take all recommended"). Owner sign-off ☑. **Built and tested 2026-11-19 in
Phase 14B** (`docs/reviews/p-14.7-map-editor-for-claude-review.md`; 2 browser cases in
`tests/e2e/phase14b.spec.ts` at 1440 and 375 px). The file sizes were corrected on 2026-11-19 (§10, §19): the
earlier estimate was four to six times too large.

**RESOLVED 2026-11-19 (P-14B.6).** The last two rows without a player path now have one: **Main menu → Your
maps** lists the library, opens a saved map again in the editor and deletes one after asking — refusing while a
city plays it and naming the cities (§3) — and a city's pause menu offers **Make a map from this city** (§21,
`cityToMap`). `src/ui/MapLibraryScreen.tsx` and the new pause-menu button; 4 UI tests and the browser case in
`tests/e2e/phase14b.spec.ts`. Every row of this spec is now reachable and was played at both widths.

## 19. Variants

One row per size; the file-size cap was answered on 2026-11-19 (keep 1 / 3 / 6 MB) and is generous
compared with §10's real sizes.

| Size | Max file size (answered 2026-11-19) | All arrays raw (5 B a cell) | Expected `.map` | Editor start |
| --- | --- | --- | --- | --- |
| 128 | 1 MB | 80 KB | ≈ 0.1 MB | fastest |
| 256 | 3 MB | 320 KB | ≈ 0.4 MB | fine |
| 384 | 6 MB | 720 KB | ≈ 0.9 MB | fine, desktop recommended |

**Map sources (PROPOSED):** built-in (4, read-only), custom (this feature), imported (a custom copy),
city-derived (only if the owner allows it, §21).

## 20. Lifecycle

```text
New ──edit──▶ Editing ──checklist passes──▶ Valid ──save──▶ Saved ──export──▶ Exported
                  │                            │                 │
                  │                            └──test play──▶ Testing ──back──▶ Editing (test city lost)
                  └──tab closed──▶ Draft (offered next visit)

Imported ──▶ Listed ──played──▶ In use ──delete?──▶ blocked while a city plays it
```

| From | To | Condition | Blocked by | What happens to people, money, cars |
| --- | --- | --- | --- | --- |
| New | Editing | open the editor | — | nothing |
| Editing | Valid | all four checklist rows pass | name / edge / start / size | nothing |
| Valid | Saved | Save | storage full | nothing |
| Saved | Exported | Export | — | nothing |
| Editing | Draft | tab closed or one minute passes | — | nothing |
| Draft | Editing | "Continue your unsaved map?" | — | nothing |
| Valid | Testing | Test play | — | a throwaway Sandbox city, no money change |
| Testing | Editing | Back to the editor | — | the test city is discarded |
| Listed | In use | a city starts on it | — | nothing until a city exists |
| In use | Deleted | not allowed | a city is playing it | the city keeps its own copy |

## 21. Combinations & conversions

- **City → map (open question 1):** if allowed, a saved city can produce a map from its **heights,
  ground types and water only** — no roads, buildings, districts or money. Edges are guessed from where
  the city's roads touch the   border; the start cell is the city's own start. Answered 2026-11-19: allowed, and the
  new map is a normal custom map that can be edited before saving.
- **Map → city:** every custom map can start a city in all three free-play modes; the wizard's map
  list shows it under Custom with its sizes.
- **Two maps with the same name:** allowed; ids differ, and the list shows the created date to tell them
  apart.
- **A map and a save of the same name:** unrelated; they live in different stores.
- **No upgrade path between a built-in map and a custom map:** a built-in map cannot be edited (its id is
  reserved); "Duplicate as custom" is a post-MVP backlog item.

## Out of scope
Online map sharing hub, a workshop, ratings, editing a built-in map in place, scenario authoring, custom
building sets, multi-map worlds.

## Open questions
All answered by the owner on 2026-11-19 with the recommended option ("take all recommended"); recorded in
`docs/DECISIONS.md` and `docs/phases/phase-14.md`.
1. ~~Allow converting a city into a map?~~ — **answered 2026-11-19: yes**, terrain and water only (§21).
2. ~~Resources as ground types?~~ — **answered: yes**, farmland / forest-floor / rock / gravel; no second
   layer, because the engine already reads the ground for resources.
3. ~~A custom map inside the city save?~~ — **answered: yes**, so deleting a map from the library cannot
   break a city and an exported city carries its ground.
4. ~~Start money in the editor?~~ — **answered: yes**, a field clamped to 20,000–200,000 ◉ for Classic/Tough.
5. ~~File caps at 1 / 3 / 6 MB?~~ — **answered: keep**; the real files are about 0.1 / 0.4 / 0.9 MB.
6. ~~Library cap and deletion?~~ — **answered: 50 maps**, and a map a city is playing cannot be deleted.
7. ~~Test play discards the test city?~~ — **answered: yes.**
8. ~~A one-minute draft of unsaved editor work?~~ — **answered: yes**, offered on the next visit.

**Still PROPOSED — not among the 16 answered questions; sign these with the spec.**

9. **A new map starts at 128 cells a side** (the cheapest size to draw on; 256 and 384 are one click
   away)? PROPOSED: yes.
10. **Resizing keeps the middle of the old map** rather than its top-left corner? PROPOSED: yes.
11. **Resizing down drops the cells outside the new bounds for good** — undo does not bring them back,
    after the confirmation? PROPOSED: yes; restoring a 384 map's edges inside a 256 map's undo stack
    would need a second hidden map.
12. **Undo depth is 100 steps**, the game's own terrain cap from `terrain.json`? PROPOSED: yes.
13. **Editing a map after a city started on it affects only new cities**; the running city keeps the copy
    it started with? PROPOSED: yes.
14. **Custom maps have no `startBonus` in v1** — the start-money field is the whole of their start
    conditions? PROPOSED: yes.
15. **A custom map counts for badges exactly like a built-in map of the same size**? PROPOSED: yes.
16. **Map sources are built-in, custom, imported and city-derived**, as the §19 table lists? PROPOSED: yes.
