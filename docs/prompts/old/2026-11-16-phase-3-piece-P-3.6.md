# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 3 — piece P-3.6, the phase finish (bug hunt, reference comparison, specs tested, "Phase 3 done")** · Written: 2026-11-16 · Just finished: **P-3.5 (panel, placed buildings, stretch, wing, cut, move) and P-3.7 (one approved model per card at its default size), both by Freebuff, UNREVIEWED by Claude** — `docs/reviews/p-3.5-for-claude-review.md`, `docs/reviews/p-3.7-for-claude-review.md`, pictures `docs/reviews/img/p35-*.png`, `p37-*.png`.

> **Owner notes:**
> 1. P-3.6 is the **last piece of Phase 3**: hunt bugs over every Phase 3 tool, do the reference comparison, mark the specs tested, and give the **"Phase 3 done"** report in the four parts AGENTS.md asks for. Do not start Phase 4 until the owner writes "Approve phase 3".
> 2. Every commit needs your "yes" in chat; stage files by name, never `git add -A` / `git add .`. P-3.5 step 4 (`faed3f2`) is committed; **all of P-3.7 is uncommitted** — check `git status` and ask before committing.
> 3. Power and water are Phase 4: a lot needs **road + demand only**, behind `requiresUtilities` (off).
> 4. Run the browser suite only after stopping any stale `vite preview` on the port (`lsof -ti tcp:4391`), because Playwright reuses it and will test an old build. The full phase3 file takes ~10 minutes: run it in the background and read the log.
> 5. The Claude test queue (`docs/reviews/CLAUDE_TEST_QUEUE.md`) holds Phase 2, P-3.1 to P-3.4, P-3.5 steps 3–4 and P-3.7. Add a row for every fix P-3.6 makes.

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md (rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for PHASE 3 PIECE P-3.6 (the phase finish) of our original browser city-builder (Terra Nova;
money is Coins ◉). I am the owner and not a programmer; explain in plain language, keep replies short. Work under
AGENTS.md's FREEBUFF HAND-OFF RULE, PLAY-TEST-FIX LOOP and DEFINITION OF DONE: you may build and fix anything, mark
the work "unreviewed by Claude" in docs/PROGRESS.md, and add a Claude test-queue row.

1. READ FIRST: AGENTS.md (ORIGINALITY RULES, PLACEMENT PREVIEW, FREEBUFF HAND-OFF RULE, PLAY-TEST-FIX LOOP,
   DEFINITION OF DONE, REFERENCE COMPARISON); the top of docs/DECISIONS.md (the P-3.5 and P-3.7 entries); docs/
   PROGRESS.md (top entries); docs/phases/phase-3.md (the whole plan and the P-3.6 row); docs/specs/README.md and the
   specs Phase 3 uses (zoning.md, buildings.md, economy.md if listed); docs/standards/REFERENCE_COMPARISON.md; the
   REVIEW files docs/reviews/p-3.5-for-claude-review.md and p-3.7-for-claude-review.md (their doubts are open items).
   STOP and tell me if any spec Phase 3 needs is not marked approved, and name it.

2. Reply with a 5-line plan and wait for my "go" before coding.

WHAT IS ALREADY BUILT (Phase 3, all unreviewed by Claude):
- P-3.1–P-3.3: zones (paint, fill, de-zone), lots grouped from painted cells, each facing its road, road loss and
  idle decay, the panel's live counts.
- P-3.4: growth — a lot with road + demand grows a building over days, levels, abandonment is NOT built yet.
- P-3.5: the Buildings panel and placed buildings — 12 cards, drag a footprint, every refusal, floors [ ], look Tab,
  front R, corner stretch, Shift+drag wing, Ctrl+drag cut, Move for 25 % after move-in, one undo step each, prices
  in data, save version 6.
- P-3.7: each card draws its approved American Hometown model at the card's default size and floors (flat-coloured
  bake into the merged buffer); stretched/re-floored/grown buildings keep the parametric shape.

BUILD (P-3.6) — in plain words:
- **Bug hunt.** Play every Phase 3 tool from scratch on desktop and 375 px: zone, fill, paint, de-zone, growth over
  days (`__terraLots.grow`), the Buildings panel, place / refuse / stretch / wing / cut / move / bulldoze / refund /
  undo / redo, and save → reload. Write down every problem in docs/reviews/ (what you did, expected, got), fix each
  one, add a test for it, then play and test again from the start until a full pass finds nothing and the console is
  clean.
- **Missing tests** from the specs' aspect 17 and the phase-3 rows: cover every refusal reason, every lifecycle
  transition (planned → under construction → built, and the reverse on bulldoze), the refund rules and the save
  round trip.
- **Reference comparison** per docs/standards/REFERENCE_COMPARISON.md (level only, never copying art/text/data):
  write docs/reviews/phase-3-vs-reference.md and fix every "below" row that is inside the approved specs.
- **Specs and docs:** mark the specs' Phase 3 aspects **tested** in docs/specs/README.md; update docs/PROGRESS.md
  ("unreviewed by Claude"), docs/phases/phase-3.md, docs/DECISIONS.md, docs/ASSETS.md if art changed, and the Claude
  test queue; add docs/reviews/p-3.6-for-claude-review.md and pictures docs/reviews/img/p36-*.png.
- **"Phase 3 done" report** in the four parts AGENTS.md asks for (done + how to play, what was built, the acceptance
  checklist ticked, known issues and decisions I owe), then rewrite this file for **Phase 4** — after I write
  "Approve phase 3".

NOT NOW: power and water (Phase 4), traffic (Phase 11), abandonment/decline and eviction rules (Phase 7), LOD
switching, model variants, thumbnails and instancing (Phase 13), other languages.

RULES THAT NEVER CHANGE:
- English only until the MVP; leave the kept Sinhala/Tamil files alone (English may add keys).
- Never copy any existing game's name, logo, art, sprites, UI layout, text, sounds, code or data.
- Never edit src/models/** in this piece unless a model is plainly broken — say so first and record it in ASSETS.md.
- Do NOT git commit or push until I confirm in chat. Ask each time. Stage files by name.
- Browser tests: E2E_PORT=4391; stop any stale preview server on that port first; the full phase3 file needs a
  background run.
- Every save change gets a version bump and a migration with a test.

CARRIED OVER — open questions and known limits:
- P-3.5 doubts: wing/cut use the drag distance; Move puts the top-left corner at the click; a full building may be
  moved but not resized; the 25 % fee is rounded to the price step.
- P-3.7 doubts: models are flat-coloured silhouettes (no textures until Phase 13); the model's own height stands
  whatever the card promises; Look cycling does nothing on a model building; two cards needed a shrink; a redraw
  copies each model's triangles.
- Zoning paints under a grown building (that is a wrong zone); zoning.md §3 says those are skipped — still an open
  REVIEW for Claude. Wrong-zone abandonment after 7 days is not built (Phase 7). Demand numbers are a stand-in.
- No Save/Load button in the live game; save work is proven at the save-file level.
- Bug B-08 top-bar overflow under ~820 px; the tool panel covers a lot of the map at 375 px.
- 60 fps was measured on the owner's laptop at 384 map / high quality (headed Chromium); the 3,000-building bar is
  Phase 16, not this piece.

FINISHING A PIECE:
- Every rule gets a test that fails before the code; the browser phase3 suite stays green.
- Play it in the running game (desktop and 375 px), console error-free.
- Run npm run lint, npx tsc -b, npx vitest run, E2E_PORT=4391 npx playwright test tests/e2e/phase3.spec.ts and npm run build.
- Update docs/PROGRESS.md ("unreviewed by Claude"), the P-3.6 row in docs/phases/phase-3.md, docs/DECISIONS.md,
  docs/specs/README.md and docs/reviews/CLAUDE_TEST_QUEUE.md; write docs/reviews/p-3.6-for-claude-review.md and
  pictures docs/reviews/img/p36-*.png.
- Give the "Phase 3 done" report in AGENTS.md's four parts and tell me the next session's prompt is in
  docs/prompts/NEXT_SESSION_PROMPT.md.
```
