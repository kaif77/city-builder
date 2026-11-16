# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 2 — Roads · piece F-2.5 (the road look: street lamps, kerbs, lane markings, the far-zoom road colour and edge line, the turning-circle bulb, the "Undone: road" wording, and the surface picker in the road panel)** · Written: 2026-11-16 · Just finished: **C-2.5 (bulldozing roads with a drag box, roundabout refunds, turning-circle geometry — built by Freebuff, UNREVIEWED by Claude: `docs/reviews/c-2.5-for-claude-review.md`)**.

> **Owner notes:**
> 1. C-2.5, F-2.4 and C-2.4 are **not committed yet**. Ask me before every commit, and stage files by name (never `git add -A` / `git add .`).
> 2. **Replace / Repaint is still an open question** (the approved bulldoze spec is silent). Do not build it until I answer; the question is in `docs/reviews/c-2.5-for-claude-review.md` §6.
> 3. The turning-circle radius **2.5 m is PROPOSED** — you draw it in this piece, so I can judge the size then.
> 4. F-2.5 is marked **Freebuff** in the phase plan. When it is done, mark it "unreviewed by Claude" in `docs/PROGRESS.md` and add a row to `docs/reviews/CLAUDE_TEST_QUEUE.md`.
> 5. Play it in the running game before reporting it done (the PLAY-TEST-FIX LOOP in AGENTS.md), and record any new art in `docs/ASSETS.md`.

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md (rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder (Freebuff) for Phase 2 (Roads) PIECE F-2.5 of our original browser city-builder
(Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain language, keep
replies short. Work under AGENTS.md's FREEBUFF HAND-OFF RULE: you may build it, mark it "unreviewed by
Claude" in docs/PROGRESS.md, and a Claude session reviews it afterwards.

1. READ FIRST: AGENTS.md (the whole file: ORIGINALITY RULES, PLACEMENT PREVIEW, FREEBUFF HAND-OFF RULE,
   PLAY-TEST-FIX LOOP); "Agent Build Spec — Original City Builder.md"; docs/DECISIONS.md (top entries,
   especially "Bulldozing with a box", "A crosswalk starts at the asphalt", "Art that sits at a junction
   follows the drawn road", "Piece C-2.4" and "Piece F-2.4"); docs/PROGRESS.md (top entry);
   docs/specs/README.md; docs/specs/roads.md (aspects 19, 20 and the look sections: lamps, kerbs, lane
   markings, far-zoom road colour, surface picker, "Undone: road"); docs/phases/phase-2.md (row F-2.5);
   docs/reviews/c-2.5-for-claude-review.md; docs/reviews/f-2.4-for-claude-review.md;
   docs/ASSETS.md. STOP if docs/specs/roads.md is not marked "approved", and name it.

2. Reply with a 5-line plan and wait for my "go" before coding.

WHAT ALREADY WORKS (do not rebuild; read it and build on it):
- Roads, crossings, roundabouts, bridges, viaducts and tunnels are built and drawn. A road edge carries
  type, lanes, structure and levels; the mesh lives in src/render/roadMesh.ts (band, crosswalk paint,
  roundabout ring and islands, decks, piers, portals).
- The bulldozer now takes a drag box (C-2.5) and the turning-circle GEOMETRY exists but is not drawn:
  turningCircles(world) in src/engine/roads.ts returns every dead-end node with its centre and radius
  (half the road's width + roads.json "turning.extraRadiusMeters", PROPOSED 2.5 m). No bulb is drawn yet.
- The road panel has its tiles, groups, tooltip and live strip; the settings row under the tiles is
  reserved and empty, waiting for the shape buttons (built), the level stepper (built) and the SURFACE
  PICKER (this piece).
- Every road type already has lanes, a width, a colour and marks/surface icons in src/data/roads.json;
  crosswalks and the roundabout ring already use the drawn band, not the graph line.

BUILD (F-2.5) — in plain words, from docs/specs/roads.md and docs/phases/phase-2.md:
- STREET LAMPS along roads: our own low-poly lamp design, placed automatically on both sides (or the spec's
  side rule) every 24 m, spacing and sizes from data. They must follow the drawn band like the crosswalks,
  not the node line, and must not float over water or stand inside a junction, roundabout or tunnel mouth.
  Keep them cheap: instanced or merged per chunk, no per-frame work, lights off on Low quality / phone if
  the spec says so.
- KERBS along the road edges (look only), and LANE MARKINGS (dashes, edge lines, arrows if the spec asks)
  driven by each type's lanes and marks data, inside the asphalt.
- FAR-ZOOM ROAD COLOUR and the edge line, so a road network still reads as roads from the highest zoom.
- THE TURNING-CIRCLE BULB drawn from turningCircles(world): asphalt of the same type, a kerb round it and
  the road's edge line, sized by the data. It must appear at a new dead end after a bulldoze and vanish
  with the end — no floating circle, ever.
- "UNDONE: ROAD" wording for the undo toast/command label, as a proper i18n key (the spec has the exact
  wording; use ours in en.json, no other language).
- THE SURFACE PICKER in the road panel's settings row: the tab/slot the spec reserves, choosing a surface
  for the armed road type. Read the spec for which surfaces exist and what they cost or change; if the spec
  is silent on a rule, do NOT guess — refuse and write the question in docs/reviews/.
- All numbers live in src/data/roads.json (or the spec's data file), never hard-coded; all player-facing
  text is an i18n key in src/i18n/locales/en.json. Record every new asset in docs/ASSETS.md.

NOT NOW: traffic, signals or pathfinding (Phase 11); Replace / Repaint (open question — do not build);
anything that changes road placement, graph, junction, structure or bulldoze RULES; the American Hometown
building models; other languages.

CARRIED OVER — open questions and limits (read the review files, do not fix these unless I ask):
- Replace / Repaint: undefined in the spec, deliberately unbuilt (docs/reviews/c-2.5-for-claude-review.md §6).
- The turning-circle radius 2.5 m is PROPOSED and has never been seen in play.
- The bulldoze box's green paint is hidden under a raised bridge deck; a toast can sit behind the panel.
- The junction's own asphalt is offset where a two-cell road meets it (crosswalk doubt, DECISIONS 2026-11-16).
- C-2.4 / F-2.4 / C-2.5 are unreviewed by Claude; no in-game picture exists yet of the cable-stayed bridge.
- Roundabout costs and unlocks are PROPOSED (small ◉ 4,000 / 2,000 residents, large ◉ 7,000 / 4,000).
- Crossing a CURVED road, or cutting the same straight edge twice in one drag, says msg.roads.crossingLater.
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

FINISHING PIECE F-2.5:
- A test for every rule and look this piece adds: lamp spacing/count and their placement at a junction, on a
  curve and over water; kerbs on both edges; the markings each road type gets from data; far-zoom colour
  and edge line; the turning-circle bulb at a dead end and its disappearance after a bulldoze (with the
  existing C-2.5 unit cases still green); the surface picker opening, choosing and cancelling; the
  "Undone: road" string used by the undo path. Use the look-test style in src/render/*.test.ts and the
  browser suite for the panel and the bulb.
- Play it in the running game first (desktop and a 375 px phone width): lamps, kerbs, markings and the bulb
  on a straight, a four-lane, a curve, a junction, a roundabout and at a dead end after a bulldoze; the
  surface picker; undo/redo. Write every problem found in docs/reviews/, fix each with a test, then play and
  test again. Run npm run lint, npx tsc -b, npx vitest run, E2E_PORT=4391 npx playwright test and
  npm run build, and keep the console error-free.
- Write docs/reviews/f-2.5-for-claude-review.md (what was built, files, rules, tests, doubts, with pictures
  in docs/reviews/img/f25-*.png) and update docs/PROGRESS.md (mark "unreviewed by Claude"), docs/DECISIONS.md,
  docs/ASSETS.md for any new art, the F-2.5 row in docs/phases/phase-2.md and a row in
  docs/reviews/CLAUDE_TEST_QUEUE.md.
- Copy this file to docs/prompts/old/2026-MM-DD-phase-2-piece-F-2.5.md, then rewrite
  docs/prompts/NEXT_SESSION_PROMPT.md for C-2.6 (starting road from edgeConnections, the "linked to the
  city" check and its warning key) — read its row in docs/phases/phase-2.md before writing.
- Reply: what was built (short bullets), tests run, what is next, and "The prompt for the next session is
  in docs/prompts/NEXT_SESSION_PROMPT.md."
- At step 2.6 only: reference comparison (docs/standards/REFERENCE_COMPARISON.md →
  docs/reviews/phase-2-vs-reference.md), specs marked "tested (Phase 2 slice)", the full "Phase 2 done"
  report, and a Phase 3 prompt.
```
