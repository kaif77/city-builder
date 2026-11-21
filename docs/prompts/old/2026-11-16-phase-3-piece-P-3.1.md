# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 3 — Zones, lots and buildings · piece P-3.1 (zone data, painting rules and the rectangle brush)** · Written: 2026-11-16 · Just finished: **C-2.6b — Phase 2 is built and reported, every Phase 2 spec marked "tested (Phase 2 slice)" (by Freebuff, UNREVIEWED by Claude: `docs/reviews/f-2.6b-for-claude-review.md`, `docs/reviews/phase-2-vs-reference.md`, pictures `docs/reviews/img/f26b-*.png`)**.

> **Owner notes:**
> 1. **Phase 3's two specs are approved** (2026-11-16) and the phase is split into P-3.1 … P-3.6 in `docs/phases/phase-3.md`; the next piece is **P-3.1**. Power and water stay behind the data flag `requiresUtilities` until Phase 4.
> 2. Every commit needs your "yes" in chat; stage files by name, never `git add -A` / `git add .`. Nothing is committed right now.
> 3. Start every phase in a **new session** (this one), so Phase 2's context is not carried over.
> 4. **Replace / Repaint is still an open question** (the approved road specs are silent). Do not build it until you answer; the questions are in `docs/reviews/c-2.5-for-claude-review.md` §6 and `docs/reviews/f-2.5-for-claude-review.md` §6.
> 5. The Claude test queue (`docs/reviews/CLAUDE_TEST_QUEUE.md`) holds all of Phase 2; the owner has a Claude model test that batch at the end of the week.
> 6. Run the browser suite only after stopping any stale `vite preview` on the port (`lsof -ti tcp:4391`), because Playwright reuses it and will happily test an old build.

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md (rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for PHASE 3 of our original browser city-builder (Terra Nova; money is Coins ◉).
I am the owner and not a programmer; explain in plain language, keep replies short. Work under
AGENTS.md's FREEBUFF HAND-OFF RULE and PLAY-TEST-FIX LOOP: you may build the code and mark it
"unreviewed by Claude" in docs/PROGRESS.md. Phase 3 is not a Claude-only phase.

1. READ FIRST: AGENTS.md (ORIGINALITY RULES, PLACEMENT PREVIEW, FREEBUFF HAND-OFF RULE,
   PLAY-TEST-FIX LOOP, DEFINITION OF DONE FOR EACH PHASE, the session hand-off rules); "Agent Build
   Spec — Original City Builder.md" (section 11); docs/phases/phase-3.md; docs/specs/zoning.md;
   docs/specs/buildings.md; docs/specs/bulldoze-undo.md; docs/DECISIONS.md (top entries); 
   docs/PROGRESS.md (top entry); docs/specs/README.md; docs/reviews/phase-3-prep.md if it exists.
   STOP if any Phase 3 spec is not marked "approved" and name it — both are approved 2026-11-16.
   Your piece is **P-3.1** (zone data, the 4-cell road rule, the refusal messages, the overlay, the
   live label, the green/red hover footprint, the Zones panel with one card per type and density, and
   one undo step per stroke); read its row in docs/phases/phase-3.md and build it with tests for every
   rule it touches. The other pieces wait their turn.

2. Reply with a 5-line plan and wait for my "go" before coding.

WHAT PHASE 2 LEFT (do not re-open):
- Roads, junctions, roundabouts, bridges, viaducts, tunnels, the road look and bulldozing are built;
  the four Phase 2 specs are "tested (Phase 2 slice)" with their later-phase rows listed.
- The wide-road junction is drawn with its band half a cell off the node line (recorded, not changed:
  docs/reviews/f-2.6b-for-claude-review.md §2). Phase 3 must assume roads claim the cells they show.
- Replace / Repaint and the roundabout size/island count are open owner questions.
- msg.junctions.onBridge has no code (junction on a bridge deck builds like any other).

PHASE 3 IN PLAIN WORDS (from docs/phases/phase-3.md, zoning.md and buildings.md):
- Zoning: paint zones with a rectangle drag, a fill of an enclosed block, a freehand strip along a
  road, and de-zone; a zone cell must be within 4 cells (32 m) of a road frontage; cells group into
  LOTS of 1x1 to 4x4 along the frontage; a lot waits until it has road access and later utilities;
  zoning is free in v1; the live counter reads "Zone: 12 tiles · Homes · …"; every refusal has its
  message key (no road, water, too steep, locked density, outside the map, protected lot).
- Buildings: they GROW on zoned lots by themselves (with demand, later) and can also be PLACED from
  the catalogue by dragging an outline; stretchable bodies with min/max per card, floors, wings, cut
  tiles, front rotation, variants; construction takes time (only while the clock runs); levels 1–5 /
  1–3 come in Phase 7 but the data must be ready; decline (unhappy > empty > abandoned) later.
- Bulldoze and undo already work for roads; Phase 3 must extend them to buildings with the approved
  refund rules (grown buildings refund 0 %, placed ones by the day rule) and one undo step.
- The hover preview rule applies to every new tool: a tile-snapped footprint follows the pointer,
  green when allowed, red with a reason when not, with a test for both.

NOT NOW: power, water, sewage, garbage, pollution and land value (Phase 4/7) — but leave the data
hooks the specs name; traffic and pathfinding (Phase 11); Replace/Repaint (open question); the
American Hometown building models (do not touch src/models/**, src/tools/model*, 
src/data/americanModels.json, model-preview.html, docs/specs/building-catalog.md or
docs/specs/city-styles.md); other languages; trade/rail/port.

RULES THAT NEVER CHANGE:
- English only until the MVP; leave the kept Sinhala/Tamil files alone.
- Never copy any existing game's name, logo, art, sprites, UI layout, text, sounds, code or data.
- Do NOT git commit or push until I confirm in chat. Ask each time. Stage files by name.
- Browser tests: E2E_PORT=4391 if 4173 is busy; stop any stale preview server on that port first;
  REVIEW_SHOTS=1 makes the review pictures.
- Every save change gets a version bump and a migration with a test.

CARRIED OVER — open questions and known limits:
- Replace / Repaint: undefined in the approved specs, deliberately unbuilt.
- The two-cell road's band sits half a cell off the node line at a junction (recorded).
- msg.junctions.onBridge: no rule in code.
- The turning-circle radius 2.5 m is PROPOSED (nothing visual uses it).
- Roundabout costs/unlocks are PROPOSED (small ◉ 4,000 / 2,000 residents, large ◉ 7,000 / 4,000).
- Three of the four maps fall back to the nearest road entrance instead of their named one.
- Bug B-08 top-bar overflow under ~820 px (Phase 0 HUD); the tool panel covers much of the map at
  375 px.
- 60 fps was measured on the owner's laptop at 384 map / high quality (headed Chromium, 60 fps, the
  vsync cap); the owner should repeat it with the window in front.

FINISHING A PHASE 3 PIECE:
- Every rule gets a test that fails before the code, and the browser suite stays green (run it after
  stopping any stale preview server).
- Play it in the running game (desktop and 375 px), console error-free.
- Run npm run lint, npx tsc -b, npx vitest run, E2E_PORT=4391 npx playwright test and npm run build.
- Write docs/reviews/<piece>-for-claude-review.md (what was built, tests, doubts, pictures
  docs/reviews/img/p3-*.png), update docs/PROGRESS.md ("unreviewed by Claude"), the piece's row in
  docs/phases/phase-3.md, docs/DECISIONS.md, docs/specs/README.md and docs/reviews/CLAUDE_TEST_QUEUE.md.
- Reply with the tests run and what is left; the phase's final session gives the "Phase 3 done"
  report in the four parts AGENTS.md asks for.
```
