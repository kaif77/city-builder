# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 3 — piece P-3.7, the model hookup slice (one approved American Hometown model per card at its default size)** · Written: 2026-11-16 · Just finished: **P-3.5 steps 2–4 — the Buildings panel, placed buildings, stretch/floors/front/look, wing, cut and move (by Freebuff, UNREVIEWED by Claude: `docs/reviews/p-3.5-for-claude-review.md`, pictures `docs/reviews/img/p35-*.png`)**.

> **Owner notes:**
> 1. P-3.5 is **finished** (all four steps). Next is **P-3.7 — the model hookup slice the owner asked for** (one approved model per card, at the card's default size), then **P-3.6** (phase finish: bug hunt, reference comparison, "Phase 3 done"). P-3.7 must not edit anything under `src/models/**` — it only reads those models.
> 2. Every commit needs your "yes" in chat; stage files by name, never `git add -A` / `git add .`. Everything from P-3.5 step 4 and the step-3 fix commit (`52287c2`) is **uncommitted** or only partly committed — check `git status` first and ask before committing.
> 3. Power and water are Phase 4: a lot needs **road + demand only**, behind `requiresUtilities` (off).
> 4. Run the browser suite only after stopping any stale `vite preview` on the port (`lsof -ti tcp:4391`), because Playwright reuses it and will happily test an old build.
> 5. The Claude test queue (`docs/reviews/CLAUDE_TEST_QUEUE.md`) holds Phase 2, P-3.1 to P-3.4, and P-3.5 steps 3–4.

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md (rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for PHASE 3 PIECE P-3.7 of our original browser city-builder (Terra Nova; money is
Coins ◉). I am the owner and not a programmer; explain in plain language, keep replies short. Work
under AGENTS.md's FREEBUFF HAND-OFF RULE and PLAY-TEST-FIX LOOP: you may build the code and mark it
"unreviewed by Claude" in docs/PROGRESS.md.

1. READ FIRST: AGENTS.md (ORIGINALITY RULES, PLACEMENT PREVIEW, FREEBUFF HAND-OFF RULE,
   PLAY-TEST-FIX LOOP, DEFINITION OF DONE, session hand-off rules); the top of docs/DECISIONS.md (the
   "Models move into the game in two steps" entry and the P-3.5 entries); docs/PROGRESS.md (top entry);
   docs/phases/phase-3.md (the P-3.7 row); docs/ASSETS.md (the building-models table); docs/specs/
   building-catalog.md (aspects 2, 16, 19 — the 40 MVP buildings, art limits, LODs); docs/specs/
   buildings.md (aspect 16); docs/specs/performance.md (instancing, LOD, the 3,000-building bar);
   src/models/kit.ts (buildLods, triangleCount), src/models/american/index.ts and one model file,
   src/data/americanModels.json, src/tools/modelPreview.ts, src/render/buildingMesh.ts,
   src/engine/placed.ts (PlacedCard, planPlacement), src/data/placedBuildings.json.
   STOP if building-catalog.md is not approved. It is **draft** (only the 40-name MVP list is approved
   2026-11-14) — the owner approved P-3.7 itself on 2026-11-16, so build only the slice described below
   and nothing else from that spec.

2. Reply with a 5-line plan and wait for my "go" before coding.

WHAT IS ALREADY BUILT (do not rebuild):
- Placed buildings from 12 cards with prices, sizes, floors [ ], look Tab, front R, stretch/wing/cut
  by dragging, Move via the panel, every placement refusal, one undo step each, save version 6.
- Grown buildings with parametric art in src/render/buildingMesh.ts: one merged vertex-coloured mesh,
  one draw call, no materials or textures, keyed off world.buildingRevision.
- All 40 American Hometown models are finished and owner-approved, with 3 LODs, colour variants and
  night lights, reviewable on /model-preview.html. They are NOT in the game yet.

BUILD (P-3.7) — in plain words:
- **One approved model per card, at the card's default size and floors.** A small map in one data file
  (e.g. `cardId → model id` in placedBuildings.json or a new JSON) covering all 12 cards; every model
  id must exist in src/data/americanModels.json, with a test that fails when one is missing.
- **A read-only adapter** that bakes a model's LOD0 into the game's merged buffer: bake geometry into
  vertex colours (sample or replace each material's colour, including the canvas textures' average or
  base colour), drop the material, merge it at the building's transform. `src/models/**` is read-only:
  call `build()` / `buildLods()` / `triangleCount()`, never edit them.
- **Default size only.** When a placed building's footprint equals its card's default size AND its
  floors equal the card's default, buildingMesh draws the baked model; anything else (stretched, other
  floors, grown lots) keeps the parametric form. Say that in the pill/panel so the rule is visible.
- **Performance:** no new draw calls and no materials; the models must not be built every revision —
  bake once per model id and reuse, and keep the triangle count honest (log or test the total). Add a
  unit test that the merged mesh still has only positions/normals/colours/indices and one buffer.
- **Not in this piece:** LOD switching by distance, colour variants in 3D, thumbnails, instancing, the
  full catalogue, models on grown or stretched buildings (all Phase 13).
- Tests: the card→model map is complete and valid; a default-size placed building draws that model
  (triangle/colour signature); a stretched one falls back to the parametric form; the mesh keeps its
  single buffer. Play-test in the running game (desktop + 375 px, console empty) and take pictures.

NOT NOW: LOD switching, thumbnails, variants in 3D, instancing (Phase 13); levels/decline (Phase 7);
power/water (Phase 4); traffic (Phase 11); other languages.

RULES THAT NEVER CHANGE:
- English only until the MVP; leave the kept Sinhala/Tamil files alone (English may add keys).
- Never copy any existing game's name, logo, art, sprites, UI layout, text, sounds, code or data.
- Never edit src/models/**, src/tools/model*, src/data/americanModels.json, model-preview.html or
  docs/specs/building-catalog.md in this piece.
- Do NOT git commit or push until I confirm in chat. Ask each time. Stage files by name.
- Browser tests: E2E_PORT=4391; stop any stale preview server on that port first.
- Every save change gets a version bump and a migration with a test.

CARRIED OVER — open questions and known limits:
- Stretch/wing/cut are refused once people have moved in; Move is allowed and costs 25 % (data:
  moveFeePercent). The eviction-rule gap belongs to Phase 7.
- Wing/cut use the drag distance; Move puts the top-left corner at the click.
- Zoning paints under a grown building (that is wrong zone); zoning.md §3 says those are skipped —
  open REVIEW for Claude.
- Wrong-zone abandonment after 7 days is not built (Phase 7). Demand numbers are a stand-in.
- No Save/Load button in the live game; save work is proven at the save-file level.
- Bug B-08 top-bar overflow under ~820 px; the tool panel covers a lot of the map at 375 px.
- 60 fps was measured on the owner's laptop at 384 map / high quality (headed Chromium); the
  3,000-building bar is Phase 16, not this piece.

FINISHING A PIECE:
- Every rule gets a test that fails before the code; the browser phase3 suite stays green.
- Play it in the running game (desktop and 375 px), console error-free.
- Run npm run lint, npx tsc -b, npx vitest run, E2E_PORT=4391 npx playwright test tests/e2e/phase3.spec.ts and npm run build.
- Update docs/PROGRESS.md ("unreviewed by Claude"), the P-3.7 row in docs/phases/phase-3.md,
  docs/DECISIONS.md, docs/ASSETS.md if the adapter adds anything, and docs/reviews/CLAUDE_TEST_QUEUE.md;
  write docs/reviews/p-3.7-for-claude-review.md and pictures docs/reviews/img/p37-*.png.
- Reply with the tests run and what is left; then rewrite this file for **P-3.6 (phase finish)**.
```
