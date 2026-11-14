# Progress

Last updated: 2026-11-14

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
