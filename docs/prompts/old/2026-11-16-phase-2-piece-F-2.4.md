# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 2 — Roads · piece F-2.4 (bridge deck and railing models by span — real beam, arch and cable shapes, viaduct pillars, tunnel portals, structure names in the pill text, tests)** · Written: 2026-11-16 · Just finished: **C-2.4 (automatic bridges, viaducts, tunnels — built by Freebuff, UNREVIEWED by Claude: `docs/reviews/c-2.4-for-claude-review.md`)**.

> **Owner notes:**
> 1. Nothing from C-2.3, the road bulldoze, F-2.3 or C-2.4 is committed yet. Ask me before every commit, and stage files by name (never `git add -A` / `git add .`).
> 2. C-2.4 is built but **unreviewed by Claude**; F-2.4 is the look that goes with it. Do not change any placement rule, price or refusal — that is Claude's review of C-2.4, not this piece.
> 3. `docs/reviews/OPEN_FIXES.md` has **no OPEN rows**. C-2.4's own doubts are in `docs/reviews/c-2.4-for-claude-review.md` §6.
> 4. Play it in the running game before reporting it done (the PLAY-TEST-FIX LOOP in AGENTS.md).

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md (rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder (Freebuff) for Phase 2 (Roads) PIECE F-2.4 of our original browser city-builder
(Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain language, keep
replies short. Work under AGENTS.md's FREEBUFF HAND-OFF RULE: you may build it, mark it "unreviewed by
Claude" in docs/PROGRESS.md, and a Claude session reviews it afterwards.

1. READ FIRST: AGENTS.md (the whole file: ORIGINALITY RULES, PLACEMENT PREVIEW, FREEBUFF HAND-OFF RULE,
   PLAY-TEST-FIX LOOP); docs/DECISIONS.md (top entries, especially "Piece C-2.4: bridges, viaducts and
   tunnels"); docs/PROGRESS.md (top entry); docs/specs/road-structures.md; docs/phases/phase-2.md (row
   F-2.4); docs/reviews/c-2.4-for-claude-review.md; docs/ASSETS.md. STOP if docs/specs/road-structures.md
   is not marked "approved", and name it.

2. Reply with a 5-line plan and wait for my "go" before coding.

WHAT ALREADY WORKS (do not rebuild; read it and build on it):
- C-2.4 is built and green: src/engine/structures.ts + src/data/structures.json hold the span bands,
  clearances and limits; src/engine/roads.ts classifies a drag as bridge / viaduct / tunnel and prices it;
  an edge carries structure: 'bridge' | 'viaduct' | 'tunnel' | null (save version 4).
- The art lives at the end of src/render/roadMesh.ts: a bridge deck with 24 m ramps to both banks, a low
  railing wall on both edges, piers every 24 m under a viaduct, two portal frames per tunnel plus a tunnel
  mouth that rises to the surface over its last 24 m. Art sizes are in structures.json under "art".
- src/render/structureMesh.test.ts guards the deck height, railings, pier feet and tunnel mouths; keep it
  green and extend it.

BUILD (F-2.4) — the look, all our own low-poly shapes generated in code:
- BEAM BRIDGE: the deck and railing as they are now, plus a plain beam fascia under each edge, so the
  deck reads as a slab on a structure rather than a floating ribbon.
- ARCH BRIDGE (span over 64 m, 1,000 residents): real arch shapes — one or two shallow arch ribs under
  the deck between the banks, springing from the abutments, with hangers or spandrel posts up to the deck.
- CABLE-STAYED BRIDGE (span over 256 m, 10,000 residents): one or two pylon towers at the deck, cables
  fanning to the deck on both sides. A tower must not be put where the water is too deep for it — use the
  same pier rule the viaduct already uses.
- The style is already chosen by the engine (bridgeStyleForSpan: 'beam' / 'arch' / 'cable'); the mesh reads
  it and never re-decides. A short span over water must still show the beam shape.
- VIADUCT PILLARS: keep the piers every 24 m from data and give them a cap and a footing so they read as
  pillars; a pier must still never stand in water deeper than the water rule allows.
- TUNNEL PORTALS: make the portal read as an entrance from above — a hood/wing walls around the opening and
  a dark mouth face, so it does not look like a free-standing gate on the grass (the C-2.4 review picture
  shows the current frame). The mouth ramp that rises to the surface stays exactly as it is.
- PILL TEXT: name the structure in the pill where it is not named yet, e.g. "Arch bridge · ◉ n · drag to
  draw" and "Viaduct · ◉ n", using the keys that already exist (road.structure.*). No number may be
  re-derived in the UI.
- Numbers that are new go in src/data/structures.json (art block) or a data file; every player-facing
  string is an English i18n key of our own wording.

NOT NOW: any change to placement, prices, refusals, span bands, unlocks or the save format (C-2.4 is
unreviewed); traffic, vehicles, signals; junction-on-a-bridge; kerbs and road markings (step 2.5); the
roundabout art (done in F-2.3).

CARRIED OVER — open questions and limits (read the review files, do not fix these unless I ask):
- Roundabout costs and unlocks are PROPOSED (small ◉ 4,000 / 2,000 residents, large ◉ 7,000 / 4,000).
- Crossing a CURVED road, or cutting the same straight edge twice in one drag, says msg.roads.crossingLater.
- Bulldozing a roundabout tile still does not refund the roundabout's own price (C-2.5).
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

FINISHING PIECE F-2.4:
- A look test for every shape this piece touches: a beam fascia under a short span, an arch rib under a
  long span, a pylon and cables on a cable-stayed span, a viaduct pier with its cap and footing, a tunnel
  portal hood and mouth, and the pill naming the structure. No rule test should need changing; if one does,
  stop and say so — that means the look moved a rule.
- Play it in the running game: build a short bridge (beam), a long one (arch) and a very long one (cable),
  raise a viaduct, dig a tunnel, and look at each from close up and from above. Write every problem found
  in docs/reviews/, fix each with a test, then play again. Run npm run lint, npx tsc -b, npx vitest run,
  E2E_PORT=4391 npx playwright test and npm run build, and keep the console error-free.
- Take review pictures under docs/reviews/img/f24-*.png (REVIEW_SHOTS e2e) of the three bridge shapes, a
  viaduct pier close up and a tunnel portal close up.
- Write docs/reviews/f-2.4-for-claude-review.md (what was built, files, shapes, tests, doubts, pictures)
  and update docs/PROGRESS.md (mark "unreviewed by Claude"), docs/DECISIONS.md, docs/ASSETS.md, the F-2.4
  row in docs/phases/phase-2.md and a row in docs/reviews/CLAUDE_TEST_QUEUE.md.
- Copy this file to docs/prompts/old/2026-MM-DD-phase-2-piece-F-2.4.md, then rewrite
  docs/prompts/NEXT_SESSION_PROMPT.md for C-2.5 (the bulldozer: drag a box over many tiles, refunds,
  undo — read its row in docs/phases/phase-2.md before writing).
- Reply: what was built (short bullets), tests run, what is next, and "The prompt for the next session is
  in docs/prompts/NEXT_SESSION_PROMPT.md."
- At step 2.6 only: reference comparison (docs/standards/REFERENCE_COMPARISON.md →
  docs/reviews/phase-2-vs-reference.md), specs marked "tested (Phase 2 slice)", the full "Phase 2 done"
  report, and a Phase 3 prompt.
```
