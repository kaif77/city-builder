# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 3 — Zones, lots and buildings · piece P-3.2 (fill and freehand brushes, "wrong zone" re-zoning, 60-day idle decay)** · Written: 2026-11-16 · Just finished: **P-3.1 — zone data, the 4-cell road rule, the rectangle brush, the overlay and the Zones panel (by Freebuff, UNREVIEWED by Claude: `docs/reviews/p-3.1-for-claude-review.md`, pictures `docs/reviews/img/p31-*.png`)**.

> **Owner notes:**
> 1. Phase 3's two specs are **approved** (2026-11-16); the pieces are listed in `docs/phases/phase-3.md` and run in order. P-3.1 is built, **P-3.2 is next**.
> 2. Every commit needs your "yes" in chat; stage files by name, never `git add -A` / `git add .`. P-3.1 is uncommitted.
> 3. Power and water are Phase 4: lots need **road access + demand only**, behind `requiresUtilities` (off).
> 4. Run the browser suite only after stopping any stale `vite preview` on the port (`lsof -ti tcp:4391`), because Playwright reuses it and will happily test an old build.
> 5. The Claude test queue (`docs/reviews/CLAUDE_TEST_QUEUE.md`) holds everything from Phase 2 and P-3.1; the owner has a Claude model test that batch at the end of the week.

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md (rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for PHASE 3 (Zones, lots and buildings) PIECE P-3.2 of our original browser
city-builder (Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain
language, keep replies short. Work under AGENTS.md's FREEBUFF HAND-OFF RULE and PLAY-TEST-FIX LOOP:
you may build the code and mark it "unreviewed by Claude" in docs/PROGRESS.md.

1. READ FIRST: AGENTS.md (ORIGINALITY RULES, PLACEMENT PREVIEW, FREEBUFF HAND-OFF RULE,
   PLAY-TEST-FIX LOOP, DEFINITION OF DONE FOR EACH PHASE, session hand-off rules); the top of
   docs/DECISIONS.md (the 2026-11-16 zone entry); docs/PROGRESS.md (top entry); docs/phases/phase-3.md
   (the P-3.2 row); docs/specs/zoning.md (aspects 2, 3, 4, 11, 20, 21 — the whole spec is short);
   docs/specs/buildings.md aspect 4 only if a rule needs it; docs/reviews/p-3.1-for-claude-review.md;
   src/engine/zones.ts, src/ui/ZonePanel.tsx, src/ui/GameScreen.tsx (the zone stroke and panel),
   src/render/zoneMesh.ts.
   STOP if any Phase 3 spec is not marked "approved" and name it — both are approved 2026-11-16.

2. Reply with a 5-line plan and wait for my "go" before coding.

WHAT P-3.1 LEFT (do not rebuild):
- Zoning works: Zones panel (Z), one card per type, Low/Medium/High densities, De-zone, the rectangle
  brush with a green/red hover, one undo step per stroke, the overlay with per-type colours and
  colour-blind patterns, the live label, locks read from src/data/zones.json, and a save round trip.
- `TerrainWorld.zones` is one byte per cell; rules live in src/engine/zones.ts (frontageDistance,
  planZoneStroke, zoneCommand, zonesToSave).
- Two play-test bugs were fixed: the zone tool now starts a stroke in CityScene, and the overlay is
  drawn in the scene's centred coordinates. Repainting the same zone shows "Already zoned".

BUILD (P-3.2) — in plain words:
- **Fill brush**: clicking inside an enclosed block of land (fully surrounded by roads, buildings, map
  edge or water) zones every free cell of that block at once; an open block is refused with a clear
  reason. One click = one undo step.
- **Freehand paint brush**: drag a strip along a road that follows the pointer cell by cell (not a
  rectangle), skipping occupied cells, one undo step for the whole stroke.
- **Brush mode buttons** in the Zones panel (Rectangle / Fill / Paint), with the current mode visible and
  a data-testid each; Z still opens the panel.
- **Re-zoning under a building**: painting a different type over a cell that holds a building marks the
  building "wrong zone" (a flag + inspector/label text), it keeps running and will not upgrade; painting
  a zone back over its own type clears the mark.
- **60-day idle decay**: a lot with no building that has had no growth for 60 game days returns to
  unzoned (refunds nothing, one undo can bring it back only until the decay itself is undone — decide and
  record the exact rule); only while the clock runs.
- Tests for every rule above, a play-test in the running game (desktop + 375 px, console empty), and
  pictures docs/reviews/img/p32-*.png.

NOT NOW: lots (P-3.3), buildings (P-3.4/3.5), power and water (Phase 4), traffic (Phase 11),
Replace/Repaint (open owner question), the American Hometown models (do not touch src/models/**,
src/tools/model*, src/data/americanModels.json, model-preview.html, docs/specs/building-catalog.md or
docs/specs/city-styles.md), other languages.

RULES THAT NEVER CHANGE:
- English only until the MVP; leave the kept Sinhala/Tamil files alone.
- Never copy any existing game's name, logo, art, sprites, UI layout, text, sounds, code or data.
- Do NOT git commit or push until I confirm in chat. Ask each time. Stage files by name.
- Browser tests: E2E_PORT=4391 if 4173 is busy; stop any stale preview server on that port first;
  REVIEW_SHOTS=1 makes the review pictures.
- Every save change gets a version bump and a migration with a test (P-3.1 needed none — the zones field
  already existed).

CARRIED OVER — open questions and known limits:
- A zone rectangle's colour comes from the pointer cell; a rectangle whose far corner is on water still
  paints its dry part.
- The zone overlay is one merged mesh, not one texture (same single draw call).
- Frontage is a square measure (Chebyshev), 4 cells.
- Zoning is free in v1 (`costPerCell` 0).
- Replace / Repaint of roads: undefined in the approved road specs, deliberately unbuilt.
- The two-cell road's band sits half a cell off the node line at a junction (recorded in DECISIONS).
- msg.junctions.onBridge has no code.
- Three of the four maps fall back to the nearest road entrance.
- Bug B-08 top-bar overflow under ~820 px; the tool panel covers much of the map at 375 px.
- 60 fps was measured on the owner's laptop at 384 map / high quality (headed Chromium).

FINISHING A PIECE:
- Every rule gets a test that fails before the code, and the browser suite stays green (run it after
  stopping any stale preview server).
- Play it in the running game (desktop and 375 px), console error-free.
- Run npm run lint, npx tsc -b, npx vitest run, E2E_PORT=4391 npx playwright test and npm run build.
- Write docs/reviews/p-3.2-for-claude-review.md (what was built, tests, doubts, pictures
  docs/reviews/img/p32-*.png), update docs/PROGRESS.md ("unreviewed by Claude"), the P-3.2 row in
  docs/phases/phase-3.md, docs/DECISIONS.md, docs/specs/README.md if a spec status changed, and
  docs/reviews/CLAUDE_TEST_QUEUE.md.
- Reply with the tests run and what is left; then rewrite this file for P-3.3 (lots).
```
