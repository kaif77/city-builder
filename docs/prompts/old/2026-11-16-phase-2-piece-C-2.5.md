# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 2 — Roads · piece C-2.5 (bulldozing roads: a drag box over many tiles, the road and roundabout refunds, one-step undo, turning circles at dead ends, and the Replace / Repaint choice)** · Written: 2026-11-16 · Just finished: **F-2.4 (bridge shapes, pier caps and tunnel portal hoods — built by Freebuff, UNREVIEWED by Claude: `docs/reviews/f-2.4-for-claude-review.md`)**.

> **Owner notes:**
> 1. C-2.4 and F-2.4 are **not committed yet**. Ask me before every commit, and stage files by name (never `git add -A` / `git add .`).
> 2. C-2.5 is marked **Claude** in the phase plan, but the FREEBUFF HAND-OFF RULE (AGENTS.md) lets Freebuff build it. Mark it "unreviewed by Claude" in `docs/PROGRESS.md` and add a row to `docs/reviews/CLAUDE_TEST_QUEUE.md` when it is done.
> 3. Single-tile road bulldoze is **already built** (2026-11-15, `planRoadBulldoze` / `bulldozeRoadCommand` in `src/engine/roads.ts`, notes in `docs/reviews/bulldoze-roads-for-claude-review.md`) — build on it, do not rebuild it.
> 4. `docs/reviews/OPEN_FIXES.md` has **no OPEN rows**. Open doubts from the last pieces are in `docs/reviews/c-2.4-for-claude-review.md` §6 and `docs/reviews/f-2.4-for-claude-review.md` §6.
> 5. Play it in the running game before reporting it done (the PLAY-TEST-FIX LOOP in AGENTS.md).

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md (rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder (Freebuff) for Phase 2 (Roads) PIECE C-2.5 of our original browser city-builder
(Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain language, keep
replies short. Work under AGENTS.md's FREEBUFF HAND-OFF RULE: you may build it, mark it "unreviewed by
Claude" in docs/PROGRESS.md, and a Claude session reviews it afterwards.

1. READ FIRST: AGENTS.md (the whole file: ORIGINALITY RULES, PLACEMENT PREVIEW, FREEBUFF HAND-OFF RULE,
   PLAY-TEST-FIX LOOP); "Agent Build Spec — Original City Builder.md"; docs/DECISIONS.md (top entries,
   especially "Bulldozing roads", "Piece C-2.4" and "Piece F-2.4"); docs/PROGRESS.md (top entry);
   docs/specs/README.md; docs/specs/bulldoze-undo.md and docs/specs/roads.md; docs/phases/phase-2.md
   (row C-2.5); docs/reviews/bulldoze-roads-for-claude-review.md; docs/reviews/f-2.4-for-claude-review.md.
   STOP if docs/specs/bulldoze-undo.md is not marked "approved", and name it.

2. Reply with a 5-line plan and wait for my "go" before coding.

WHAT ALREADY WORKS (do not rebuild; read it and build on it):
- Bulldozing ONE road tile is built: planRoadBulldoze / bulldozeRoadCommand in src/engine/roads.ts remove
  a single road tile (shorten an end, split a middle, trim a junction), refund at the road rule (100 % the
  same day, 50 % later, nothing in Sandbox), and put everything back with one undo. Hover shows
  "Street · Refund ◉ 59" or "Nothing to bulldoze here".
- The bulldoze tool (B) already has the tile-snapped green/red hover square for scenery and roads, and the
  roads hover preview uses the same preview pipeline (src/engine/preview.ts).
- Bridges, viaducts and tunnels are built (C-2.4) and drawn (F-2.4): a road edge carries
  structure: 'bridge' | 'viaduct' | 'tunnel' | null, and the mesh draws decks, piers and portals.
- Roundabouts are built (C-2.3 + F-2.3): world.roads.junctions holds a record with size, island and
  builtCost / builtDay, and the roundabout tool removes one by clicking it again with a refund.

BUILD (C-2.5) — in plain words, from docs/specs/bulldoze-undo.md:
- DRAG A BOX OVER MANY TILES: pressing on the map and dragging draws a tile-snapped box (green where the
  whole box may go, red with the reason where it may not); on release every road tile inside it is removed
  in ONE step — one price, one undo record — instead of one tile per click. Esc and right-click cancel.
  The single-click behaviour stays exactly as it is today.
- THE REFUND RULE is the road rule and nothing else: 100 % the same game day, 50 % on a later day, nothing
  in Sandbox. It is computed by the engine, never in the UI, and the box's pill shows the total refund and
  how many tiles are in the box before the click.
- A ROUNDABOUT'S OWN PRICE: removing a roundabout's tile through the bulldozer must now refund the
  roundabout's price too (today only the road tiles are refunded; the roundabout tool's click-again path is
  the only route that refunds it). Keep one undo record for the whole removal.
- TURNING CIRCLES at every dead end: when a road's last tile is removed, the new dead end and any dead end
  the box creates must still be drawn with the road's turning-circle geometry (data already in
  src/data/roads.json under `turning`), and removing a turning circle must not leave a floating one.
- REPLACE / REPAINT: the spec's two choices when a bulldoze box covers only part of a road type — read
  docs/specs/bulldoze-undo.md for the exact rule and build what it says; if the spec is silent on a
  detail, refuse rather than guess and write the question in docs/reviews/.
- If the save shape changes, bump the version in src/data/saves.json and write the migration in
  src/save/migrations.ts with a test that an older save still loads.

NOT NOW: street furniture and lamps (F-2.5), lane markings, kerbs; traffic; zoning or buildings bulldoze
outside roads (already built earlier); anything that changes bridge / viaduct / tunnel placement rules.

CARRIED OVER — open questions and limits (read the review files, do not fix these unless I ask):
- C-2.4 / F-2.4 are unreviewed; no in-game picture exists yet of the cable-stayed bridge shape.
- Roundabout costs and unlocks are PROPOSED (small ◉ 4,000 / 2,000 residents, large ◉ 7,000 / 4,000).
- Crossing a CURVED road, or cutting the same straight edge twice in one drag, says msg.roads.crossingLater.
- The 12 m navigable-channel clearance in structures.json has no reader (no navigable channels yet).
- Owner questions still open (remind me once, do not build): the Phase 1 reference questions in
  docs/reviews/phase-1-vs-reference.md; bug B-08 top-bar overflow under ~820 px (Phase 0 HUD).
- DO NOT TOUCH the American Hometown building models (src/models/**, src/tools/model*,
  src/data/americanModels.json, model-preview.html, docs/specs/building-catalog.md,
  docs/specs/city-styles.md and the "Building models" parts of PROGRESS/ASSETS/DECISIONS).

RULES THAT NEVER CHANGE:
- English only until the MVP; leave the kept Sinhala/Tamil files alone.
- Never copy any existing game's name, logo, art, sprites, UI layout, text, sounds, code or data.
- Do NOT git commit or push until I confirm in chat. Ask each time. Stage files by name.
- Browser tests: E2E_PORT=4391 if 4173 is busy; REVIEW_SHOTS=1 makes the review pictures.

FINISHING PIECE C-2.5:
- A test for every rule and transition this piece touches: a drag box over several tiles (one undo, one
  price), a box that covers only part of a road, a box refused (with the reason), the same-day / later-day
  / Sandbox refunds, a roundabout's own price through the bulldozer, a dead end's turning circle after a
  removal, undo and redo of each, and a save round trip if the format changed. The PLACEMENT PREVIEW rule
  needs its green AND red box cases in code and checked in the running game.
- Play it in the running game first (drag a box across a junction, over a bridge, over a roundabout; undo,
  redo, Esc, right-click, a box with a refused tile), write every problem found in docs/reviews/, fix each
  with a test, then play and test again. Run npm run lint, npx tsc -b, npx vitest run,
  E2E_PORT=4391 npx playwright test and npm run build, and keep the console error-free.
- Write docs/reviews/c-2.5-for-claude-review.md (what was built, files, rules, tests, doubts, pictures)
  and update docs/PROGRESS.md (mark "unreviewed by Claude"), docs/DECISIONS.md, docs/ASSETS.md if any art
  moved, the C-2.5 row in docs/phases/phase-2.md and a row in docs/reviews/CLAUDE_TEST_QUEUE.md.
- Copy this file to docs/prompts/old/2026-MM-DD-phase-2-piece-C-2.5.md, then rewrite
  docs/prompts/NEXT_SESSION_PROMPT.md for F-2.5 (street lamps, kerbs, lane markings, far-zoom road colour,
  turning-circle look, "Undone: road" wording, surface picker UI) — read its row in docs/phases/phase-2.md
  before writing.
- Reply: what was built (short bullets), tests run, what is next, and "The prompt for the next session is
  in docs/prompts/NEXT_SESSION_PROMPT.md."
- At step 2.6 only: reference comparison (docs/standards/REFERENCE_COMPARISON.md →
  docs/reviews/phase-2-vs-reference.md), specs marked "tested (Phase 2 slice)", the full "Phase 2 done"
  report, and a Phase 3 prompt.
```
