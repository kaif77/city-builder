# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 4 — power and water** · Written: 2026-11-17 · Just approved by the owner: **Phase 3 (P-3.1 to P-3.7), by Freebuff, UNREVIEWED by Claude** — reports in `docs/reviews/p-3.1-…` to `p-3.6-for-claude-review.md`, comparison `docs/reviews/phase-3-vs-reference.md`, pictures `docs/reviews/img/p3*.png`.

> **Owner notes:**
> 1. **Phase 3 was approved by the owner on 2026-11-17.** Do NOT commit the P-3.6 finish work: the owner said "don't commit yet". A separate chat confirmation is needed before any commit.
> 2. The Phase 4 specs are still **draft** in `docs/specs/README.md` (power, water, sewage, garbage, pollution, map layers; all owner sign-off boxes empty). AGENTS.md says a feature's spec must be **approved** before it is built, so the first job is to check them and stop if they are not. Stopping here is the expected outcome for 2026-11-17.
> 3. Every commit needs your "yes" in chat; stage files by name, never `git add -A` / `git add .`. Check `git status` first — the P-3.6 finish work is **uncommitted**.
> 4. Phase 3 left the utility requirement behind data flags (`zoning.requiresUtilities`, `buildings.requiresUtilities`, off). Phase 4 turns them on; it must not rewrite the zoning or building rules.
> 5. Run the browser suite only after stopping any stale `vite preview` on the port (`lsof -ti tcp:4391`). The phase3 file takes ~9 minutes: run it in the background and read the log.
> 6. The Claude test queue (`docs/reviews/CLAUDE_TEST_QUEUE.md`) holds Phase 2, P-3.1 to P-3.7. Add a row for every piece.
> 7. **Outbreak / zombie mode is excluded from the MVP** (owner instruction 2026-11-17, DECISIONS). Never build it in any MVP phase; keep its spec as a draft only.

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md (rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for PHASE 4 (power and water) of our original browser city-builder (Terra Nova; money is
Coins ◉). I am the owner and not a programmer; explain in plain language, keep replies short. Work under
AGENTS.md's FREEBUFF HAND-OFF RULE, PLAY-TEST-FIX LOOP and DEFINITION OF DONE: mark work "unreviewed by Claude"
in docs/PROGRESS.md and add a Claude test-queue row for every piece.

1. READ FIRST: AGENTS.md (ORIGINALITY RULES, PLACEMENT PREVIEW, FREEBUFF HAND-OFF RULE, PLAY-TEST-FIX LOOP,
   DEFINITION OF DONE); the top of docs/DECISIONS.md; docs/PROGRESS.md (top entry and the Phase 3 report);
   docs/phases/phase-3.md (what Phase 3 built and its known limits); docs/specs/README.md; then the Phase 4 specs
   the phase plan names — docs/specs/power.md, water.md, sewage.md, garbage.md, pollution.md, map-layers.md — and
   docs/phases/phase-4.md if it exists. Also read src/data/zoning.json, src/data/buildings.json and
   src/engine/buildings.ts (the requiresUtilities flag), src/engine/world.ts (arrays and save fields),
   src/render/CityScene.tsx (overlays) and src/save/migrations.ts.
   STOP and tell me, by name, if any Phase 4 spec is not marked approved. Do not build from a draft.

2. Reply with a 5-line plan and wait for my "go" before coding.

WHAT IS ALREADY BUILT (Phase 0 to 3):
- Terrain, roads, junctions, bridges, tunnels; saves at version 6 with migrations and tests.
- Zones with paint / fill / rectangle brushes and De-zone; lots with frontage and idle decay; growth with
  construction, levels L1 and population; "wrong zone" marking.
- The Buildings panel: 12 cards, drag a footprint, every refusal, floors, look, front, stretch, wing, cut, Move
  for 25 % after move-in; each card draws its approved American Hometown model at its default size (flat colours
  until the Phase 13 atlas).
- Utility requirement is off behind data flags; maps have water, and terrain tools can dig ponds.

BUILD (Phase 4) — in plain words, from the specs (confirm each against the spec text):
- **Power:** power plants and lines; buildings need power; a coverage overlay and a clear "no power" reason in the
  lot and building feedback; plants have capacity and cost.
- **Water and sewage:** water towers / intakes and treatment; homes need water, and sewage capacity; coverage
  overlays; the missing-utility refusals turn on (the data flags above).
- **Garbage and pollution:** collection coverage and pollution layers as the specs define them, behind their own
  data flags; overlays with a legend, the same green/red hover preview rule for every new tool.
- **Data and saves:** every number in data (`src/data/*.json`), a save version bump with a migration and a test,
  coverage computed in the engine with tests for every rule and every refusal.
- **UI:** new panel tabs (Utilities, Services) with prices and hints, i18n keys only, English only, phone width
  checked. Anything not in the approved specs waits.
- Tests for every rule, every refusal and every coverage edge case; play it in the running game (desktop + 375 px,
  console empty) and take pictures.

NOT NOW: traffic (Phase 11), levels and decline (Phase 7), the catalogue and LODs (Phase 13), disasters (Phase 10),
other languages, outbreak / zombie mode (excluded from the MVP).

RULES THAT NEVER CHANGE:
- English only until the MVP; leave the kept Sinhala/Tamil files alone (English may add keys).
- Never copy any existing game's name, logo, art, sprites, UI layout, text, sounds, code or data.
- Never edit src/models/** or docs/specs/*.md without saying so first.
- Do NOT git commit or push until I confirm in chat. Ask each time. Stage files by name.
- Browser tests: E2E_PORT=4391; stop any stale preview server on that port first; long runs go in the background.
- Every save change gets a version bump and a migration with a test.

CARRIED OVER — open questions and known limits:
- Phase 3 (unreviewed by Claude): wing/cut use the drag distance; Move puts the top-left corner at the click; a
  full building may be moved but not resized; the 25 % fee is rounded to the price step.
- P-3.7: models are flat-coloured silhouettes without their textures; the model's own height stands whatever the
  card promises (owner decision 2026-11-17: keep it, revisit Phase 13); Look cycling does nothing on a model
  building; two cards needed a shrink.
- Wrong-zone abandonment after 7 days and the eviction rule are Phase 7. Demand numbers are a stand-in for
  population-demand.md (Phase 7).
- No Save/Load button in the live game; save work is proven at the save-file level.
- The top bar now wraps under 820 px and hides the approval stat under 480 px (P-3.6); re-check it after Phase 5.
- 60 fps was measured on the owner's laptop at 384 map / high quality (headed Chromium); the 3,000-building bar is
  Phase 16.
- The tool panel still covers much of the map at 375 px; the collapsible panel is on the Phase 15 list.
- One Phase 2 bug class is queued, not fixed: an L-shaped right-angle drag in a tight space can round a corner
  oddly on wide roads.

FINISHING A PIECE:
- Every rule gets a test that fails before the code; the browser phase3 suite stays green.
- Play it in the running game (desktop and 375 px), console error-free.
- Run npm run lint, npx tsc -b, npx vitest run, E2E_PORT=4391 npx playwright test tests/e2e/phase3.spec.ts and npm run build.
- Update docs/PROGRESS.md ("unreviewed by Claude"), the piece's row in docs/phases/phase-4.md, docs/DECISIONS.md,
  docs/specs/README.md, docs/ASSETS.md if art was added, and docs/reviews/CLAUDE_TEST_QUEUE.md; write
  docs/reviews/p-4.N-for-claude-review.md and pictures docs/reviews/img/p4*.png.
- Reply with the tests run and what is left; then rewrite this file for the next piece.
```

(End of file)
