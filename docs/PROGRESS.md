# Progress

Last updated: 2026-11-14 (Phase 1 approved; Phase 2 prep done)

## Next: Phase 2 — Roads (split into steps)

Phase 2 is done in steps 2.0–2.6 (`docs/phases/phase-2.md`), one session each, to save Claude tokens. 2.0 (no-code prep) is done by Freebuff: `docs/reviews/phase-2-prep.md`, checked by Claude; owner answers in `docs/DECISIONS.md`. Steps 2.1–2.6 are Claude only. The next prompt is step 2.1.

## Phase 1 — World: terrain, maps, camera (approved by the owner 2026-11-14)

### Done
- **New City wizard** from the title screen: 1 Map (big map card with ‹ › arrows, swipe, arrow keys, "1 of 4", tags with icons, start bonus; four thumbnail cards drawn from the real land), 2 Your city (name with our own default names, size per map, style pen with American Hometown first, Sandbox/Classic/Tough, Casual/Advanced, start year 1900–2000), 3 Start (summary with start money). Enter = next, Esc = back.
- **Loading screen** with a map picture, three staged lines ("Shaping the land", "Placing water", "Getting ready") and rotating tips. Map building runs in a Web Worker (sync fallback); if it fails, the wizard returns to step 1 with a message.
- **Four original maps** at 128/256/384 cells (Twin Lakes 128/256), 8 m per cell: Green Valley (river, fields), Tea Slopes (hills, woods, stream gorge, +20 % start money), Coral Bay (sea and beach, +10 %), Twin Lakes (two lakes, +10 %). Same map + size + seed always makes the same land. Original scenery buildings (not player-built) and edge connections.
- **Land drawing:** 32 × 32-cell chunks (only touched chunks redraw), blended ground colours, rocky steep slopes, sun shadows, low-poly trees in woods (instanced), water with depth colour, shore foam and slow ripples, earth walls round the map edge, elevation view (Shift+`\`: height colours, lines every 5 m, bold every 25 m).
- **Terrain panel** (key `\`): Raise, Lower, Level, Smooth, Slope, Flat lot, Pond, Lake, Canal (width 1/2), Drain water (was "Fill water"), Beach, Hill, Mountain, Erosion. Brush S/M/L/XL, strength 0–100 %, soft/hard. Keys `[ ]` size, Shift+`[ ]` strength, Shift/Alt+wheel, Shift = straight stroke, Ctrl = 1 m steps, Alt+click = height eyedropper for Level. Live label: "Raise +2.6 m · ≈ ◉ 962/s · L · 50%".
- **Hover preview on every terrain tool** before any click: tile-snapped footprint draped on the ground, green when allowed, red with hatching and a reason (held by a building/road, would flood, canal across road, too high/deep, no money, nothing to fill, locked).
- **Money rules:** Classic costs as listed, Tough ×1.5, Sandbox free; a stroke stops at 0; one stroke = one undo step with the exact refund; undo refused after something is built on the changed cells. Hill/Mountain locked below 500 residents except in Sandbox.
- **HUD:** city name, year, day, population, money (∞ in Sandbox), approval, Home button. **Camera** over real land: never under the ground, map + 200 m, zoom 20–1,200 m, tilt 15–89°, Home, zoom to cursor, inertia, double-click fly-to, touch pan/pinch/rotate.
- **Graphics level:** phones and computers without a graphics card get a lighter mode automatically (no shadows, redraw only on change); `?quality=high|low` overrides.
- **Reference comparison** written: `docs/reviews/phase-1-vs-reference.md` (21 rows equal or above, 0 below).

### Tests
- 495 unit tests since the bug hunt fixes; first 465 (world, every map × size, determinism, every tool's shape and cost, brush sizes/strength/edge, every blocked case, modes, lock, undo per tool, Ctrl steps, NaN guard, wizard validation and lifecycle, preview green/red for every tool, quality detection). The 259 building-model tests still pass unchanged.
- 28 Playwright browser tests (10 Phase 0, 5 Phase 0.5, 13 Phase 1: wizard steps and validation, storage full, all maps in Sandbox, unsaved prompt, every terrain tool green and red, real Raise and Lower strokes with undo/redo, brush keys, elevation view, Home/zoom limits, camera above ground). Run with `E2E_PORT=4391 npx playwright test` when another server uses 4173.
- Lint, `tsc -b`, production build: clean. No console errors.
- Speed: 384 map with ~14,500 trees at 60 fps on the owner's Mac (GPU); a 384 map builds in about 1.1 s.

### Bug hunt fixes (2026-11-14)
- A Freebuff play test found 9 bugs (`docs/reviews/phase-1-bug-hunt.md`). Claude fixed B-01 to B-07 and B-09: water keeps one level per body, Pond/Lake/Canal on water is refused and free, the sea can't be drained, Drain water counts the whole body, raising ground drains water under it, the cost label matches the charge, label wording and plurals, "Mountain" no longer clipped. Rules in `docs/DECISIONS.md`.
- Tests: 495 unit tests (30 new for these bugs) and 28 browser tests pass; checked in the running game on Coral Bay (Classic). No console errors.
- **Still open: B-08** — the top bar overflows under ~820 px and hides Undo/Redo/Home behind a scroll. This is Phase 0 HUD work (not Claude-only).

### Known issues
- B-08 (above): top bar hides Undo/Redo/Home on narrow screens.
- A quick click with a brush tool (Raise, Pond, …) does nothing; the tool acts only while the button is held. Worth a small change so a click does one short dab.
- The Pond price shown on hover is an estimate from cell centres; the real charge can be a few % lower (e.g. ◉ 984 shown, ◉ 935 charged).
- Retaining-wall visuals and 3 terrain detail levels (spec aspect 16) are not built: there are no player buildings yet, and the speed target is met without them.
- Brush ring colour per action (green raise / orange lower / blue water), dust and ripple particles and terrain sounds (spec aspect 6) are not built.
- Save/Load is still Phase 14: "Save" in the unsaved-changes prompt only shows "Saved".
- Bundle is ~840 KB (≈ 237 KB gzipped); code splitting stays a Phase 16 task.

### Building models (separate work, not Phase 1)
- The 40 American Hometown building models were built in a separate Claude session and committed (`c1597ed`, `6ccdb4b`). Phase 1 must not change them (`src/models/**`, `src/tools/model*`, `src/data/americanModels.json`, `model-preview.html`, `docs/specs/building-catalog.md`); hooking them into the game is later work (Phase 13).

## Owner change 2026-11-14 — American Hometown look
- New original look **American Hometown** (clapboard houses with porches, gambrel roofs, red-brick shops/offices with cornices, barn-red workshop, water tower landmark) is now the **main look** and the New City default (`american-hometown`). Garden City, Lankan Fort Town and Tropical Coast stay as extras.
- The look test opens on American Hometown and shows four looks (side by side is four columns).
- Tests: style-data and block tests updated for four looks plus a new American Hometown test (siding, cornice, porch, 4-leg water tower); the five look-test browser tests pass against the dev server.
- MVP building list (max 5 per category, 40 American Hometown buildings) in `docs/specs/building-catalog.md`: **approved by the owner 2026-11-14**.
- Reference American catalogue screenshots 124–127 taken (behaviour only); 11 MVP building names renamed to stay clear of reference names; look-test landmark is now "Hilltop Water Tank".
- Art quality bar added to `docs/specs/building-catalog.md` (minimum detail, triangle/LOD limits, preview-sheet owner approval); numbers PROPOSED. Waiting on owner OK for a paid AI 3D plan to run a 3-building quality test.
- **Building models (agent-built in code, ahead of Phase 13 at the owner's request): all 40 MVP buildings done.** All 40 approved by the owner (2026-11-14). Every model has 3 detail levels, night lights and colour versions, and passes every check on `/model-preview.html`. 259 model/preview tests. **Not yet:** hooking the models into the game (placement, lots, LOD switching, animating turbine rotors and sewage bridges), merging meshes / instancing for the 3,000-building speed target.

## Phase 0.5 — Art style test (approved 2026-11-14; main look: Tropical Coast)

### Done
- Title screen button **Compare looks** opens a style test screen; Back returns to the title.
- Three original looks, all from our own code: **Garden City** (cream walls, terracotta gable roofs, garden pavilion), **Lankan Fort Town** (ochre plaster, deep clay hip roofs, fort clock tower) and **Tropical Coast** (whitewash walls, coral/teal shed roofs, coast lighthouse).
- Same small street block in every look: two homes, a shop, a workshop, an office, kerbs, street furniture and one landmark.
- Default **tabs** view flips one block between the three looks; **side by side** shows all three at once. Names, descriptions and landmark names are English i18n keys.
- All palettes, roof/facade kits, furniture, landmark shapes and block sizes live in `src/data/styles.json` (the approved `city-styles` shape plus a shared block plan and a neutral fallback style).
- Missing models fall back to the neutral look and log a warning instead of crashing.
- Fixed a Phase 0 text bug found while playing: single-brace placeholders (`{day}`, `{name}`) now fill in (was showing literal `{day}` and `Blocked by {name}`); the blocked label also translates the building name.
- Kept the Sinhala/Tamil files untouched per the English-only rule; their key-parity test now checks they are a subset of English.

### Tests
- 107 unit tests, including 13 style-data tests (three variants, data shape, every building/furniture covered, distinct looks, neutral fallback with a warning, key coverage, locked-style message) and 4 low-poly block tests (all styles build, colours/shapes apply, distinct landmarks, fallback does not crash).
- 15 Playwright browser tests: the five Phase 0.5 tests cover opening the screen, flipping all three tabs, side-by-side showing three blocks, Back, no missing keys/console errors, and 375 px fitting. The 10 Phase 0 tests still pass, including real green/red hover-preview checks; the red label is now checked for filled text (no `{` or raw keys).
- Lint, typecheck, production build and console check are clean.

**Owner decision 2026-11-14:** Phase 0.5 approved. **Tropical Coast** is the main look; Garden City and Lankan Fort Town stay as alternatives. Title **Terra Nova** is final.

### Next
Phase 1 — World: terrain, maps, camera and terrain tools, using `terrain.md`, `maps-new-city.md` and `hud-toolbar.md`.

## Phase 0 — Project setup and tool shell (approved 2026-11-14)

### Done
- Vite + React + TypeScript + Three.js project with ESLint, Vitest and Playwright.
- Working title **Terra Nova**; money shown as **Coins ◉** (owner choice, 2026-11-14).
- Title screen with **New City**, an English-only language chip until the MVP, and a disabled Continue/Load until saves exist.
- i18n loader with the English key file; Sinhala and Tamil files kept but hidden until after the MVP (owner rule 2026-11-14); English fallback; missing keys logged; language saved in local preferences.
- Hotkey registry for the bottom-bar categories and system keys, with the Esc order: tool → panel → pause.
- Command/undo bus (100 steps, redo cleared by a new action, dependency guard, money recorded, cleared on load).
- Refund rules for bulldoze (100 % same day, 50 % later, 0 % grown, 50 % service/landmark, confirm over 10 items).
- Versioned save schema with an ordered migration runner and import validation (bad file, too new, round-trip).
- Game clock: 24 real minutes per game day at ×1, speeds pause/×1/×2/×4, 05:30 dawn and 18:30 dusk, load clamping, pause-in-menus rule.
- Original 3D demo scene: ground, river, low-poly buildings, camera clamped to zoom 20–1200 m, tilt 15–89°, map + 200 m.
- Hover placement preview on every build tool: tile-snapped green square when allowed, red hatched square with a reason label when blocked. Proved in the running game for both colours.
- Bulldoze tool on the demo map with real undo (command bus) and a heritage-protected refusal.
- Performance budget file and automated test harness (10 % tolerance).
- Closing console check: no console errors in English (the only language shown).

### Tests
- 89 unit tests (clock, commands, refunds, preview, saves, i18n, hotkeys, camera, performance, preferences). The i18n test still checks that the kept Sinhala/Tamil files have the same key set as English.
- 10 Playwright browser tests (title, English-only picker, every category by click and hotkey, panel toggle, Esc order, live green/red hover preview, speeds, phone layout, console errors).

### Next
1. Owner plays the build and writes **"Approve phase 0"**.
2. Phase 0.5 — art style test (three original look options), using `city-styles.md`.

## Known issues / notes
- The style test is a **look slice only**: the block is a simple stand-in, the camera is fixed for a fair comparison, and the full building catalogue, district brush and unlock ladder arrive in Phase 13.
- The main look is now **American Hometown** (owner, 2026-11-14); Garden City, Lankan Fort Town and Tropical Coast remain as extras.
- The demo map is a stand-in so the hover preview and undo can be shown before roads, zones or utilities exist.
- Continue / Load are disabled because the save album arrives in Phase 14; the save schema and migrations exist and are tested.
- Only preferences persist in `localStorage` for now; full city saving uses IndexedDB in Phase 14.
- Owner decision 2026-11-14: English only until the MVP. The Phase 0 Sinhala and Tamil files stay untouched and unreviewed until the post-MVP language step.
- Production bundle is ~699 KB (192 KB gzipped) and warns about chunk size; three.js is the bulk. Code splitting is a Phase 16 task.
- UI scale control (85–130 %) is not wired yet; it belongs to the accessibility phase.

## Open questions
- None from Phase 0.5. The title **Terra Nova** is final (owner, 2026-11-14).
