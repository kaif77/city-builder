# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 2 — Roads · piece C-2.4 (automatic bridge over water with the bridge price on the water hover, viaducts with piers, tunnels and the `tunnelWater` refusal, and replacing a bridge by dragging along it)** · Written: 2026-11-15 · Just finished: **F-2.3 (roundabout tool, popover, island models, ring and crosswalk paint — built by Freebuff, UNREVIEWED by Claude: `docs/reviews/f-2.3-for-claude-review.md`)**.

> **Owner notes:**
> 1. Nothing from C-2.3, the road bulldoze or F-2.3 is committed yet. Ask me before every commit, and stage files by name (never `git add -A` / `git add .`).
> 2. C-2.4 is marked **Claude** in the phase plan, but the FREEBUFF HAND-OFF RULE (AGENTS.md, 2026-11-15 "Option C") lets Freebuff build it. Mark it "unreviewed by Claude" in `docs/PROGRESS.md` and add a row to `docs/reviews/CLAUDE_TEST_QUEUE.md` when it is done.
> 3. `docs/reviews/OPEN_FIXES.md` has **no OPEN rows**. F-2.3's own doubts are in `docs/reviews/f-2.3-for-claude-review.md` §6.
> 4. Play it in the running game before reporting it done (the PLAY-TEST-FIX LOOP in AGENTS.md).

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md (rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder (Freebuff) for Phase 2 (Roads) PIECE C-2.4 of our original browser city-builder
(Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain language, keep
replies short. Work under AGENTS.md's FREEBUFF HAND-OFF RULE: you may build it, mark it "unreviewed by
Claude" in docs/PROGRESS.md, and a Claude session reviews it afterwards.

1. READ FIRST: AGENTS.md (the whole file: ORIGINALITY RULES, PLACEMENT PREVIEW, FREEBUFF HAND-OFF RULE,
   PLAY-TEST-FIX LOOP); "Agent Build Spec — Original City Builder.md"; docs/DECISIONS.md (top entries,
   especially "Piece C-2.3", "Bulldozing roads" and "Piece F-2.3"); docs/PROGRESS.md (top entry);
   docs/specs/README.md; and every spec Phase 2 uses: docs/specs/roads.md,
   docs/specs/road-structures.md, docs/specs/junctions.md, docs/specs/bulldoze-undo.md. Also
   docs/phases/phase-2.md (row C-2.4), docs/reviews/f-2.3-for-claude-review.md and docs/ASSETS.md.
   STOP if any of those four specs is not marked "approved", and name the ones that are not.

2. Reply with a 5-line plan and wait for my "go" before coding.

WHAT ALREADY WORKS (do not rebuild; read it and build on it):
- Road shapes, snapping, the graph, height profiles and the level stepper are built (C-2.2.x): an edge
  carries typeId, curve, profile ('follow' | 'grade' | 'level'), levels[] and sideL/sideR. PgUp/PgDn step
  the level by 5.4 m (Shift 1 m, Alt+Shift 0.5 m); V cycles the profile; Shift+V is the steep override.
- Junctions and roundabouts are built (C-2.3 + F-2.3): crossings split roads at a shared node, the 20° /
  16 m / 6-arm rules live in src/engine/junctions.ts, and roundabouts draw a ring, an island and crosswalk
  paint from src/data/junctions.json (src/render/roadMesh.ts).
- Bulldozing a road tile one at a time is built (planRoadBulldoze / bulldozeRoadCommand in
  src/engine/roads.ts), with the road refund rule.
- The road mesh runs each arm's band along the cells the road claims, stops it at a roundabout's edge,
  and adds banks under a raised road. Keep its tests green (src/render/roadMesh.test.ts, including the
  3 x 3 ring case and the "band is exactly as wide as its cells" case).

BUILD (C-2.4) — in plain words, from docs/specs/road-structures.md:
- AUTOMATIC BRIDGE: when a normal road drag crosses water, build a bridge instead of refusing. Deck at
  water level + clearance from data (structures.bridge.clearance = 6 m; 12 m where a navigable channel
  crosses), beam style for a short span, cost × 3 and upkeep × 2 on the water tiles only. A span longer
  than the type's maximum is refused with msg.roads.spanTooLong. Without this, no road can cross a river
  at all, which is the biggest gap left in Phase 2.
- BRIDGE PRICE ON THE HOVER: while the pointer is over water (and on the drag ghost), the pill names the
  structure and its tiles and shows the bridge price — computed by the engine, never re-priced in the UI.
- VIADUCT: a road drawn above the ground (level + steps) or where the ground falls away by more than 4 m
  runs on piers every 24 m (structures.viaduct.pierSpacing), with concrete low-poly piers and a railing.
  Refusals from the spec: clearance under 5 m over a road below (msg.structures.clearance), higher than
  40 m (msg.structures.tooHigh), a pier on a building (msg.structures.pierBlocked), a ramp that does not
  fit before a junction (msg.structures.rampTooShort).
- TUNNEL: a road drawn below ground level (− steps) makes a tunnel with portals at both ends; refuse a
  tunnel under water with msg.structures.tunnelWater (PROPOSED in the spec), deeper than 40 m or longer
  than 1 km with msg.structures.tunnelLimit, and a portal on ground steeper than 35 % with
  msg.structures.portalSteep.
- NO JUNCTION where roads merely pass over or under each other (msg.structures.sameLevel when two roads
  cross at the same level with no junction intended).
- REPLACE A BRIDGE by dragging along it: the drag replaces the span in one undo step, keeping the road
  type and paying only the difference.
- Save: structures are stored on the road edge (structure: "bridge" | "viaduct" | "tunnel"), piers derived,
  not saved. If the save shape changes, bump the version in src/data/saves.json and write the migration in
  src/save/migrations.ts with a test that an older save still loads.
- Everything player-facing is an English i18n key of our own wording; new numbers go in data files.

ART (this piece owns it; record every row in docs/ASSETS.md): bridge deck and railings (beam now; arch and
cable-stayed only if the data already distinguishes spans), viaduct piers, tunnel portals and walls.
Our own low-poly shapes generated in code; no downloaded models or textures.

NOT NOW: traffic and vehicles (Phase 11); signals, stop / give-way signs, no-left-turn; junction-on-a-
bridge (a later step); the roundabout popover and island art (done in F-2.3); any change to road pricing,
the shape tools or the junction rules.

CARRIED OVER — open questions and limits from F-2.3 (read the review file, do not fix these unless I ask):
- Roundabout costs and unlocks are PROPOSED (small ◉ 4,000 / 2,000 residents, large ◉ 7,000 / 4,000) and
  are now visible in the panel and the popover; I will confirm them after playing.
- Crossing a CURVED road, or cutting the same straight edge twice in one drag, still says
  msg.roads.crossingLater (needs arc-parameter chain splicing).
- `junctionPatchExtraMeters` in junctions.json has no reader yet (kept for a wider junction surface).
- Bulldozing a roundabout tile still does not refund the roundabout's own price (C-2.5).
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

FINISHING PIECE C-2.4:
- A test for every rule, variant and transition this piece touches: a bridge over water and its price, a
  span that is too long, a viaduct with piers, each clearance/height/pier/ramp refusal, a tunnel with
  portals, tunnelWater, tunnelLimit, portalSteep, the same-level refusal, replacing a bridge by dragging
  along it, undo/redo of each, and a save round trip if the format changed. The PLACEMENT PREVIEW rule
  needs its green AND red hover cases in code and checked in the running game.
- Play it in the running game first (drag a road across a river, hover the water, raise a viaduct, dig a
  tunnel, undo and redo, save and reload), write every problem found in docs/reviews/, fix each with a
  test, then play and test again. Run npm run lint, npx tsc -b, npx vitest run,
  E2E_PORT=4391 npx playwright test and npm run build, and keep the console error-free.
- Write docs/reviews/c-2.4-for-claude-review.md (what was built, files, rules, tests, doubts, pictures)
  and update docs/PROGRESS.md (mark "unreviewed by Claude"), docs/DECISIONS.md, docs/ASSETS.md, the
  C-2.4 row in docs/phases/phase-2.md and a row in docs/reviews/CLAUDE_TEST_QUEUE.md.
- Copy this file to docs/prompts/old/2026-MM-DD-phase-2-piece-C-2.4.md, then rewrite
  docs/prompts/NEXT_SESSION_PROMPT.md for F-2.4 (bridge deck/railing models by span, viaduct pillars,
  tunnel portals, structure names in the pill text, tests).
- Reply: what was built (short bullets), tests run, what is next, and "The prompt for the next session is
  in docs/prompts/NEXT_SESSION_PROMPT.md."
- At step 2.6 only: reference comparison (docs/standards/REFERENCE_COMPARISON.md →
  docs/reviews/phase-2-vs-reference.md), specs marked "tested (Phase 2 slice)", the full "Phase 2 done"
  report, and a Phase 3 prompt.
```
