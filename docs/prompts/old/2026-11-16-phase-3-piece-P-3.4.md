# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 3 — Zones, lots and buildings · piece P-3.4 (grown buildings, construction, population)** · Written: 2026-11-16 · Just finished: **P-3.3 — lots, road access, merge/split and 60-day idle decay (by Freebuff, UNREVIEWED by Claude: `docs/reviews/p-3.3-for-claude-review.md`, pictures `docs/reviews/img/p33-*.png`)**.

> **Owner notes:**
> 1. Phase 3's two specs are **approved** (2026-11-16); pieces run in order. P-3.1 to P-3.3 are built, **P-3.4 (grown buildings) is next**.
> 2. Every commit needs your "yes" in chat; stage files by name, never `git add -A` / `git add .`. P-3.1 and P-3.2 are committed (`390c98d`); P-3.3 is uncommitted.
> 3. Power and water are Phase 4: a lot needs **road + demand only**, behind `requiresUtilities` (off).
> 4. Run the browser suite only after stopping any stale `vite preview` on the port (`lsof -ti tcp:4391`), because Playwright reuses it and will happily test an old build. A full run is now ~6 minutes; run it in the background and read its log.
> 5. The Claude test queue (`docs/reviews/CLAUDE_TEST_QUEUE.md`) holds Phase 2, P-3.1, P-3.2 and P-3.3.

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md (rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for PHASE 3 (Zones, lots and buildings) PIECE P-3.4 of our original browser
city-builder (Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain
language, keep replies short. Work under AGENTS.md's FREEBUFF HAND-OFF RULE and PLAY-TEST-FIX LOOP:
you may build the code and mark it "unreviewed by Claude" in docs/PROGRESS.md.

1. READ FIRST: AGENTS.md (ORIGINALITY RULES, PLACEMENT PREVIEW, FREEBUFF HAND-OFF RULE,
   PLAY-TEST-FIX LOOP, DEFINITION OF DONE FOR EACH PHASE, session hand-off rules); the top of
   docs/DECISIONS.md (the three 2026-11-16 zone and lot entries); docs/PROGRESS.md (top entry);
   docs/phases/phase-3.md (the P-3.4 row); docs/specs/buildings.md (aspects 2, 3, 4, 6, 7, 12, 19 —
   growth, construction time, needs, feedback, variants; the catalogue detail and the American models
   are Phase 13); docs/specs/zoning.md (aspects 2, 4, 20, 21 — waiting, "wrong zone"); docs/specs/
   population-demand.md only for the demand numbers P-3.4 borrows; docs/reviews/p-3.3-for-claude-
   review.md; src/engine/lots.ts, src/engine/world.ts (lots cache, occupants, buildingCells),
   src/engine/commands.ts, src/engine/clock.ts, src/render/lotMesh.ts, src/render/CityScene.tsx and
   src/ui/GameScreen.tsx (the zone stroke and decay paths).
   STOP if any Phase 3 spec is not marked "approved" or "built" and name it — zoning is built
   (P-3.1 to P-3.3) and buildings is approved 2026-11-16.

2. Reply with a 5-line plan and wait for my "go" before coding.

WHAT P-3.1 TO P-3.3 LEFT (do not rebuild):
- Zoning with rectangle / fill / paint brushes, the coloured overlay, density locks, one undo per
  stroke, and `world.zoneRevision` so only zoning rebuilds the overlay.
- Lots worked out from the zone bytes and the city seed (`src/engine/lots.ts`): 1×1 to 4×4, each
  remembers its frontage cell and side (`N`/`S`/`E`/`W`), waiting or noAccess, amber/red markers in
  `lotMesh.ts`, the panel counts them, re-zoning re-groups them, and one undo restores the grouping.
- 60-day idle decay, one undo step per day's batch, driven by the clock; `window.__terraLots.age(days)`
  is the test hook.
- Lots are not saved: they are rebuilt from the zones and the seed.

BUILD (P-3.4) — in plain words:
- **Growth**: a waiting lot with road access and demand starts construction; it takes its configured
  days **only while the clock runs**, shows a scaffold, then becomes a finished building that adds
  residents or jobs over one day.
- **Original simple shapes**: our own small parametric models per zone type and density (house, shops,
  office blocks, workshops and so on), grown to the lot's size — no borrowed art, no catalogue work,
  no American Hometown assets (Phase 13 owns those).
- **Demand hook**: a small demand rule (Sandbox: demand on; Classic: a simple residents/jobs rule) that
  Phase 7 replaces with the real population-demand model; every number in a data file.
- **"Wrong zone"** (moved here from P-3.2 because it needs buildings): painting another type over a
  building keeps it running but marks it wrong-zone with no upgrades; painting its own zone back clears
  the mark. Say in the report how a wrong-zone building interacts with bulldoze and with the 60-day
  decay.
- **Save and reload**: a built building survives saving and loading, with its type, density, lot and
  level; construction in progress survives too (with its remaining days).
- Tests for every rule above, a play-test in the running game (desktop + 375 px, console empty), and
  pictures docs/reviews/img/p34-*.png.

NOT NOW: placed/stretchable buildings and the catalogue (P-3.5, Phase 13), levels beyond L1 and
decline (Phase 7), power/water (Phase 4), traffic (Phase 11), services, taxes, other languages.

RULES THAT NEVER CHANGE:
- English only until the MVP; leave the kept Sinhala/Tamil files alone.
- Never copy any existing game's name, logo, art, sprites, UI layout, text, sounds, code or data.
- Do NOT git commit or push until I confirm in chat. Ask each time. Stage files by name.
- Browser tests: E2E_PORT=4391 if 4173 is busy; stop any stale preview server on that port first;
  REVIEW_SHOTS=1 makes the review pictures.
- Every save change gets a version bump and a migration with a test. Lots needed none; buildings will
  need a real field and therefore a migration — write it and test loading an older save.

CARRIED OVER — open questions and known limits:
- Blocked lots keep their zone and never decay; lot shape changes restart the 60-day count; decay is
  one undo step for a day's batch, not one per lot.
- The map edge counts as open land for Fill; fill spreads across steep cells without stopping.
- Brush keys are Shift+R / Shift+F / Shift+P because plain R and F tilt the camera.
- Zoning is free in v1 (`costPerCell` 0).
- The overlay is one merged mesh, not one texture. Lot markers are two crossed panels per lot.
- A rectangle's colour comes from the pointer cell; a far corner on water still paints the dry part.
- Replace / Repaint of roads: undefined in the approved road specs, deliberately unbuilt.
- The two-cell road's band sits half a cell off the node line at a junction (recorded in DECISIONS).
- msg.junctions.onBridge has no code. Three of the four maps fall back to the nearest road entrance.
- Bug B-08 top-bar overflow under ~820 px; the tool panel covers much of the map at 375 px.
- 60 fps was measured on the owner's laptop at 384 map / high quality (headed Chromium).

FINISHING A PIECE:
- Every rule gets a test that fails before the code, and the browser suite stays green (run it in the
  background after stopping any stale preview server; it takes about six minutes).
- Play it in the running game (desktop and 375 px), console error-free.
- Run npm run lint, npx tsc -b, npx vitest run, E2E_PORT=4391 npx playwright test and npm run build.
- Write docs/reviews/p-3.4-for-claude-review.md (what was built, tests, doubts, pictures
  docs/reviews/img/p34-*.png), update docs/PROGRESS.md ("unreviewed by Claude"), the P-3.4 row in
  docs/phases/phase-3.md, docs/DECISIONS.md, docs/specs/README.md if a spec status changed, and
  docs/reviews/CLAUDE_TEST_QUEUE.md.
- Reply with the tests run and what is left; then rewrite this file for P-3.5 (placed buildings).
```
