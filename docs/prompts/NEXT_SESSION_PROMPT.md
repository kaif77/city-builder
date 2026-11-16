# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 3 — Zones, lots and buildings · piece P-3.5 (placed buildings)** · Written: 2026-11-16 · Just finished: **P-3.4 — grown buildings, construction, population and wrong zone (by Freebuff, UNREVIEWED by Claude: `docs/reviews/p-3.4-for-claude-review.md`, pictures `docs/reviews/img/p34-*.png`)**.

> **Owner notes:**
> 1. Phase 3's two specs are **approved** (2026-11-16); pieces run in order. P-3.1 to P-3.4 are built, **P-3.5 (placed buildings) is next**, then P-3.6 (phase finish: bug hunt, reference comparison, "Phase 3 done").
> 2. Every commit needs your "yes" in chat; stage files by name, never `git add -A` / `git add .`. P-3.1 to P-3.3 are committed; **P-3.4 is uncommitted**.
> 3. Power and water are Phase 4: a lot needs **road + demand only**, behind `requiresUtilities` (off).
> 4. Run the browser suite only after stopping any stale `vite preview` on the port (`lsof -ti tcp:4391`), because Playwright reuses it and will happily test an old build. A full run is ~6 minutes; run it as a real background process (a plain `nohup … &` inside a tool call is killed when the call ends) and read its log.
> 5. The Claude test queue (`docs/reviews/CLAUDE_TEST_QUEUE.md`) holds Phase 2, P-3.1, P-3.2, P-3.3 and P-3.4.

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md (rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for PHASE 3 (Zones, lots and buildings) PIECE P-3.5 of our original browser
city-builder (Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain
language, keep replies short. Work under AGENTS.md's FREEBUFF HAND-OFF RULE and PLAY-TEST-FIX LOOP:
you may build the code and mark it "unreviewed by Claude" in docs/PROGRESS.md.

1. READ FIRST: AGENTS.md (ORIGINALITY RULES, PLACEMENT PREVIEW, FREEBUFF HAND-OFF RULE,
   PLAY-TEST-FIX LOOP, DEFINITION OF DONE FOR EACH PHASE, session hand-off rules); the top of
   docs/DECISIONS.md (the 2026-11-16 zone, lot and building entries); docs/PROGRESS.md (top entry);
   docs/phases/phase-3.md (the P-3.5 row); docs/specs/buildings.md (aspects 3, 5, 11, 19 and 21 —
   validation rows, controls/UI, undo, variants, conversions; the catalogue and the American models are
   Phase 13); docs/specs/bulldoze-undo.md (refund and undo rules); docs/specs/zoning.md (aspect 3, the
   "skipped cells" row); docs/reviews/p-3.4-for-claude-review.md; src/engine/buildings.ts,
   src/engine/world.ts (buildingCells, occupants, markers), src/engine/preview.ts (how a tool's green/red
   hover is planned), src/engine/commands.ts, src/render/buildingMesh.ts, src/render/CityScene.tsx (the
   hover preview and the building mesh), src/ui/GameScreen.tsx (stroke start/finish, bulldoze, undo) and
   src/ui/ZonePanel.tsx (the panel shape a new Buildings panel should follow).
   STOP if buildings.md is not "approved" and name it — it is approved 2026-11-16 (levels and decline are
   Phase 7).

2. Reply with a 5-line plan and wait for my "go" before coding.

WHAT P-3.1 TO P-3.4 LEFT (do not rebuild):
- Zoning (Z): rectangle / fill / paint brushes, overlay, density locks, one undo per stroke, lot decay.
- Lots (src/engine/lots.ts): 1×1–4×4 from the zone bytes and the seed, frontage cell and side, waiting
  or noAccess, markers, panel counts.
- Grown buildings (src/engine/buildings.ts): construction only on the clock, scaffold, Built L1, people
  or jobs moving in over a day, the demand stand-in (Phase 7 replaces `demandFor`), wrong-zone marking
  from the zone bytes, bulldoze with no refund, save version 5 (`buildingsToSave` /
  `applySavedBuildings`).
- Our own parametric art in src/render/buildingMesh.ts, one merged mesh keyed off
  `world.buildingRevision`.

BUILD (P-3.5) — in plain words:
- **The four category cards**: Housing (Y), Shops (U), Offices (O), Industry (J). Our own names, prices
  and numbers in a data file (a new `src/data/placedBuildings.json`, or the existing `buildings.json` if
  that reads better — say which in DECISIONS).
- **Place by dragging an outline**: a tile-snapped footprint that follows the pointer, green when the
  spot is legal and red with a reason label when not, updating on every pointer move (AGENTS.md
  PLACEMENT PREVIEW; a test for both colours).
- **Stretch**: the outline can be resized within each card's min/max, with the size and the live price
  shown while dragging; floors with [ and ], a wing with Shift+drag, a cut with Ctrl+drag, the front
  rotated with R, the variant cycled with Tab.
- **Every validation row of buildings.md §3 that Phase 3 can check** (blocked, water, sidewalk, slope,
  size limit, floors, money, locked card, outside map); the ones that need services or the catalogue are
  named as deferred, not silently skipped.
- **Price, bulldoze and undo**: price from the card scaled by the stretched size; bulldoze refund 100 %
  on the day it was placed, 50 % later, none in Sandbox; one undo step for place, stretch and move.
- **Placed buildings live in the same `world.buildings` list as grown ones** (mark `placedBy`), so
  wrong zone, save/reload and the renderer keep working without a second path; save version 5 → 6 with
  a migration and a test that an older save still loads.
- Tests for every rule and row above, a play-test in the running game (desktop + 375 px, console
  empty), and pictures docs/reviews/img/p35-*.png.

NOT NOW: the catalogue of real free models and the American Hometown assets (Phase 13), levels beyond
L1 and decline (Phase 7), power/water (Phase 4), traffic (Phase 11), services, taxes, other languages.

RULES THAT NEVER CHANGE:
- English only until the MVP; leave the kept Sinhala/Tamil files alone.
- Never copy any existing game's name, logo, art, sprites, UI layout, text, sounds, code or data.
- Do NOT git commit or push until I confirm in chat. Ask each time. Stage files by name.
- Browser tests: E2E_PORT=4391 if 4173 is busy; stop any stale preview server on that port first;
  REVIEW_SHOTS=1 makes the review pictures.
- Every save change gets a version bump and a migration with a test.

CARRIED OVER — open questions and known limits:
- Zoning now paints the cells under a grown building (that is how wrong zone is made); zoning.md §3 says
  those cells are skipped — open REVIEW for Claude. Fill still cannot paint a building's cells.
- Wrong-zone abandonment after 7 days is not built (Phase 7 decline); the mark only says "no upgrades".
- The demand numbers are a named stand-in; every waiting lot starts on the same day (no cap).
- Trees cut by growth are gone for good; a bulldozed grown building pays nothing.
- The live game still has **no Save/Load button**; save work is proven with the save-file helpers and
  their tests only.
- Blocked lots keep their zone and never decay; lot shape changes restart the 60-day count; decay is one
  undo step for a day's batch, not one per lot.
- The map edge counts as open land for Fill; fill spreads across steep cells without stopping.
- Brush keys are Shift+R / Shift+F / Shift+P because plain R and F tilt the camera.
- Zoning is free in v1 (`costPerCell` 0); the overlay is one merged mesh, not one texture.
- Replace / Repaint of roads: undefined in the approved road specs, deliberately unbuilt.
- The two-cell road's band sits half a cell off the node line at a junction (recorded in DECISIONS).
- msg.junctions.onBridge has no code. Three of the four maps fall back to the nearest road entrance.
- Bug B-08 top-bar overflow under ~820 px; the tool panel covers much of the map at 375 px.
- 60 fps was measured on the owner's laptop at 384 map / high quality (headed Chromium).

FINISHING A PIECE:
- Every rule gets a test that fails before the code, and the browser suite stays green (run it as a real
  background process after stopping any stale preview server; it takes about six minutes).
- Play it in the running game (desktop and 375 px), console error-free.
- Run npm run lint, npx tsc -b, npx vitest run, E2E_PORT=4391 npx playwright test and npm run build.
- Write docs/reviews/p-3.5-for-claude-review.md (what was built, tests, doubts, pictures
  docs/reviews/img/p35-*.png), update docs/PROGRESS.md ("unreviewed by Claude"), the P-3.5 row in
  docs/phases/phase-3.md, docs/DECISIONS.md, docs/specs/README.md if a spec status changed, and
  docs/reviews/CLAUDE_TEST_QUEUE.md.
- Reply with the tests run and what is left; then rewrite this file for P-3.6 (phase finish: bug hunt,
  the missing aspect-17 tests, the reference comparison, and the "Phase 3 done" report).
```
