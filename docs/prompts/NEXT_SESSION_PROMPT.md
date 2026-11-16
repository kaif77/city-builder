# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 3 — Zones, lots and buildings · piece P-3.3 (lots)** · Written: 2026-11-16 · Just finished: **P-3.2 — fill and paint brushes (by Freebuff, UNREVIEWED by Claude: `docs/reviews/p-3.2-for-claude-review.md`, pictures `docs/reviews/img/p32-*.png`)**.

> **Owner notes:**
> 1. Phase 3's two specs are **approved** (2026-11-16); pieces run in order. P-3.1 and P-3.2 are built, **P-3.3 (lots) is next**.
> 2. Every commit needs your "yes" in chat; stage files by name, never `git add -A` / `git add .`. P-3.1, P-3.2 and the zone-revision change are uncommitted.
> 3. Power and water are Phase 4: lots need **road access + demand only**, behind `requiresUtilities` (off).
> 4. Run the browser suite only after stopping any stale `vite preview` on the port (`lsof -ti tcp:4391`), because Playwright reuses it and will happily test an old build.
> 5. The Claude test queue (`docs/reviews/CLAUDE_TEST_QUEUE.md`) holds Phase 2, P-3.1 and P-3.2; Claude tests that batch at the end of the week.

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md (rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for PHASE 3 (Zones, lots and buildings) PIECE P-3.3 of our original browser
city-builder (Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain
language, keep replies short. Work under AGENTS.md's FREEBUFF HAND-OFF RULE and PLAY-TEST-FIX LOOP:
you may build the code and mark it "unreviewed by Claude" in docs/PROGRESS.md.

1. READ FIRST: AGENTS.md (ORIGINALITY RULES, PLACEMENT PREVIEW, FREEBUFF HAND-OFF RULE,
   PLAY-TEST-FIX LOOP, DEFINITION OF DONE FOR EACH PHASE, session hand-off rules); the top of
   docs/DECISIONS.md (the two 2026-11-16 zone entries); docs/PROGRESS.md (top entry);
   docs/phases/phase-3.md (the P-3.3 row); docs/specs/zoning.md (aspects 5, 6, 7, 8 and 21 — lots,
   waiting, road loss, merging and splitting); docs/specs/buildings.md aspects 4 and 5 (lot shapes and
   sizes); docs/reviews/p-3.2-for-claude-review.md; src/engine/zones.ts, src/engine/world.ts (the
   zone bytes and occupants), src/engine/commands.ts, src/engine/clock.ts, src/render/zoneMesh.ts and
   src/ui/GameScreen.tsx (the zone stroke paths).
   STOP if any Phase 3 spec is not marked "approved" or "built" and name it — zoning is built
   (P-3.1/P-3.2) and buildings is approved 2026-11-16.

2. Reply with a 5-line plan and wait for my "go" before coding.

WHAT P-3.1 AND P-3.2 LEFT (do not rebuild):
- Zoning: the Zones panel (Z) with type cards, Low/Medium/High, De-zone, three brushes (Rectangle,
  Fill, Paint; Shift+R/F/P), the green/red hover with reasons, one undo per stroke, the coloured
  overlay with colour-blind patterns, `world.zoneRevision` so only zoning rebuilds it, and a save
  round trip. Rules live in src/engine/zones.ts; `TerrainWorld.zones` is one byte per cell.
- Known limits: zoning is free; frontage is a 4-cell square measure; the map edge counts as "open"
  for Fill; the paint strip is one cell wide.

BUILD (P-3.3) — in plain words:
- **Lots**: turn painted zones into lots of 1×1 to 4×4 cells along the frontage, seeded per city so
  the same city always groups the same way; each lot remembers which road edge it faces.
- **Waiting state**: a lot with no building yet shows a small marker and is "waiting" for a road and
  demand (demand comes with P-3.4; until then Sandbox can be treated as demand-on).
- **Road loss**: when the road a lot faces is bulldozed, the lot loses access, shows a warning and
  stops being buildable; putting a road back restores it.
- **Merge and split**: re-zoning part of a lot merges or splits lots so a lot never spans two zone
  types or densities, and one undo puts the previous lots back.
- **60-day idle decay** (moved here from P-3.2 because it needs lots): a waiting lot with no building
  that sees no growth for 60 game days goes back to unzoned, only while the clock runs, as one undo
  step. Say in the report exactly how undo of a decay interacts with neighbours.
- Tests for every rule above, a play-test in the running game (desktop + 375 px, console empty), and
  pictures docs/reviews/img/p33-*.png.

NOT NOW: grown buildings and construction (P-3.4), placed buildings (P-3.5), power and water
(Phase 4), traffic (Phase 11), the "wrong zone" building mark (P-3.4), American Hometown models (do
not touch src/models/**, src/tools/model*, src/data/americanModels.json, model-preview.html,
docs/specs/building-catalog.md or docs/specs/city-styles.md), other languages.

RULES THAT NEVER CHANGE:
- English only until the MVP; leave the kept Sinhala/Tamil files alone.
- Never copy any existing game's name, logo, art, sprites, UI layout, text, sounds, code or data.
- Do NOT git commit or push until I confirm in chat. Ask each time. Stage files by name.
- Browser tests: E2E_PORT=4391 if 4173 is busy; stop any stale preview server on that port first;
  REVIEW_SHOTS=1 makes the review pictures.
- Every save change gets a version bump and a migration with a test (check whether lots can be rebuilt
  from the zone bytes on load instead — that would need no migration; decide and record it).

CARRIED OVER — open questions and known limits:
- A zone rectangle's colour comes from the pointer cell; a rectangle whose far corner is on water still
  paints its dry part.
- Fill treats the map edge as open land; it spreads across steep cells without stopping at them.
- Brush keys are Shift+R / Shift+F / Shift+P because plain R and F tilt the camera.
- Zoning is free in v1 (`costPerCell` 0).
- The overlay is one merged mesh, not one texture (same single draw call).
- Replace / Repaint of roads: undefined in the approved road specs, deliberately unbuilt.
- The two-cell road's band sits half a cell off the node line at a junction (recorded in DECISIONS).
- msg.junctions.onBridge has no code. Three of the four maps fall back to the nearest road entrance.
- Bug B-08 top-bar overflow under ~820 px; the tool panel covers much of the map at 375 px.
- 60 fps was measured on the owner's laptop at 384 map / high quality (headed Chromium).

FINISHING A PIECE:
- Every rule gets a test that fails before the code, and the browser suite stays green (run it after
  stopping any stale preview server).
- Play it in the running game (desktop and 375 px), console error-free.
- Run npm run lint, npx tsc -b, npx vitest run, E2E_PORT=4391 npx playwright test and npm run build.
- Write docs/reviews/p-3.3-for-claude-review.md (what was built, tests, doubts, pictures
  docs/reviews/img/p33-*.png), update docs/PROGRESS.md ("unreviewed by Claude"), the P-3.3 row in
  docs/phases/phase-3.md, docs/DECISIONS.md, docs/specs/README.md if a spec status changed, and
  docs/reviews/CLAUDE_TEST_QUEUE.md.
- Reply with the tests run and what is left; then rewrite this file for P-3.4 (grown buildings).
```
