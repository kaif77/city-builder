# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 2 — Roads · piece F-2.3 (roundabout popover: pick a junction, choose size and island, cost pill and locked states; the three island models; the junction surface patch and crosswalk paint look; tests)** · Written: 2026-11-15 · Just finished: **C-2.3 (junctions, crossings, roundabouts — built by Freebuff, UNREVIEWED by Claude: `docs/reviews/c-2.3-for-claude-review.md`)**.

> **Owner notes:**
> 1. Nothing from C-2.3 is committed yet. Ask me before every commit, and stage files by name (never `git add -A` / `git add .`).
> 2. This is a **Freebuff** piece (AGENTS.md, FREEBUFF HAND-OFF RULE and PHASE 2 EXCEPTION: panel UI, art, data/text and tests are yours to build). The junction and roundabout *rules* are already built and must not be re-implemented in the panel — read them and call them.
> 3. `docs/reviews/OPEN_FIXES.md` has **no OPEN rows**; C-2.3's own notes and limits are in `docs/reviews/c-2.3-for-claude-review.md` §6.
> 4. Play it in the running game before reporting it done (the PLAY-TEST-FIX LOOP in AGENTS.md).

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md (rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder (Freebuff) for Phase 2 (Roads) PIECE F-2.3 of our original browser city-builder
(Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain language, keep
replies short. Work under AGENTS.md's FREEBUFF HAND-OFF RULE: you may build it, mark it "unreviewed by
Claude" in docs/PROGRESS.md, and a Claude session reviews it afterwards.

1. READ FIRST: AGENTS.md (the whole file: ORIGINALITY RULES, PLACEMENT PREVIEW, FREEBUFF HAND-OFF RULE,
   PLAY-TEST-FIX LOOP); "Agent Build Spec — Original City Builder.md"; docs/DECISIONS.md (top entries,
   especially "Piece C-2.3 built" and the roundabout sizes); docs/PROGRESS.md (top entry);
   docs/specs/README.md; and every spec Phase 2 uses: docs/specs/roads.md,
   docs/specs/road-structures.md, docs/specs/junctions.md, docs/specs/bulldoze-undo.md. Also
   docs/phases/phase-2.md (row F-2.3), docs/reviews/c-2.3-for-claude-review.md (what exists and what
   does not), and docs/ASSETS.md (every asset needs a source and licence row).
   STOP if any of those four specs is not marked "approved", and name the ones that are not.

2. Reply with a 5-line plan and wait for my "go" before coding.

WHAT C-2.3 ALREADY DOES (do not rebuild; call it):
- A junction is any road node with 3+ arms. Crossing a road splits it into a junction; a stub onto a
  road's side makes a T. src/engine/junctions.ts holds every rule and the roundabout planning:
  planRoundabout(world, nodeId, sizeId, islandId, options) -> JunctionPlan {allowed, reasonKey,
  reasonVars, cost, record, badTiles, removing}, planRoundaboutRemoval(...), roundaboutCommand(world,
  plan) -> Command, junctionList(world) -> [{id, x, z, arms, roundabout}], nearestJunction(world, point,
  reach), roundaboutFootprint(world, node, radius). Numbers live in src/data/junctions.json (small r 16 m
  ◉ 4,000 2,000 res; large r 28 m ◉ 7,000 4,000 res; islands grass/tree/fountain). The engine is exposed
  for tests as window.__terraRoad.junctions() / planRoundabout(nodeId, sizeId, islandId) /
  commitRoundabout(nodeId, sizeId, islandId) in src/ui/GameScreen.tsx.

BUILD (F-2.3) — in plain words:
- A roundabout tool in the road panel (a tile beside the road types, our own name and glyph, price line
  with the cheapest size). Arming it does not draw roads.
- PLACEMENT PREVIEW, the owner rule that applies to every tool: while the tool is armed and the pointer
  is over the map, a junction under the pointer is highlighted and the roundabout's FOOTPRINT is drawn
  tile-snapped, green when the plan is allowed and red with hatching plus the reason label when it is
  not. It updates on every pointer move. Use planRoundabout's allowed/reasonKey/badTiles and
  roundaboutFootprint — do not re-derive room, slope, price or locks in the panel.
- Clicking a junction opens a small POPOVER: the two sizes (name, radius, cost, residents needed) and the
  three islands (grass, tree, fountain) with our own names; the chosen size's cost in a pill; each size
  shows a locked state with the residents needed when it is locked, and cannot be picked then. Placing
  charges the cost and shows the "Roundabout built" toast; clicking an existing roundabout opens the same
  popover with a REMOVE choice (owner rule: click again to remove) and shows the refund amount.
- The three ISLAND MODELS (grass, tree, fountain): our own low-poly designs in the render code, recorded
  in docs/ASSETS.md with source and licence. A roundabout node draws its island; the island type is
  already saved in the record.
- The JUNCTION LOOK: a junction surface patch so the middle of a cross does not read as four road ends,
  and crosswalk paint on every arm except a highway arm (our own simple paint, from data for width and
  spacing). Keep the existing join patch logic in src/render/roadMesh.ts working — do not regress the
  band (docs/PROGRESS.md, the F-2.2-B04 ring test).
- Everything player-facing is an English i18n key of our own wording; new numbers go in data files. These
  parts are already built, so do not change them: the rules, the costs, the save format, route choices,
  the 20°/16 m/6-arm checks, which cells a road claims.

NOT NOW: signals, stop / give-way signs, no-left-turn (traffic control, a later phase); bridge, viaduct
and tunnel junctions (C-2.4); lamps, kerbs, lane markings, turning circles (F-2.5); any change to road
pricing or the shape tools.

CARRIED OVER (from C-2.3, docs/reviews/c-2.3-for-claude-review.md §6 — read it, then leave alone unless
the owner asks):
- Crossing a CURVED road, or cutting one straight edge twice in a drag, still says
  msg.roads.crossingLater. A drag begun on the empty cell beside the MIDDLE of a road does not join its
  side (only a road end one cell away joins) — that is deliberate, it keeps parallel roads apart.
- The roundabout footprint refuses buildings, scenery and water but allows a road cell inside the circle.
- msg.junctions.tooSteep is in en.json but unused (the 6 % rule applies to roundabouts, with
  msg.junctions.roundaboutSteep).
- Roundabout costs, unlock populations and the same-day / later refund rates are PROPOSED — the owner
  signs them off after playing; do not treat them as fixed.
- Owner questions still open (remind me once, do not build): the Phase 1 reference questions in
  docs/reviews/phase-1-vs-reference.md (more maps, Flood tool, auto contours, map "block" edges); bug
  B-08 top-bar overflow under ~820 px (Phase 0 HUD).
- **Road bulldoze is built (2026-11-15, Freebuff, unreviewed):** the bulldoze tool (B) now removes a road **one tile at a time** — an end tile shortens the road, a middle tile splits it, a junction tile trims every arm — refunded at the road rule and undone in one step. `planRoadBulldoze` / `bulldozeRoadCommand` in `src/engine/roads.ts`; notes in `docs/reviews/bulldoze-roads-for-claude-review.md`. Do not rebuild it; the drag-box over many tiles is still open for C-2.5.
- F-10: the "Road built" toast covers the panel's live line for ~2.4 s. If the roundabout toast repeats
  it, note it, do not redesign the HUD.
- DO NOT TOUCH the American Hometown building models (src/models/**, src/tools/model*,
  src/data/americanModels.json, model-preview.html, docs/specs/building-catalog.md,
  docs/specs/city-styles.md and the "Building models" parts of PROGRESS/ASSETS/DECISIONS).

RULES THAT NEVER CHANGE:
- English only until the MVP; leave the kept Sinhala/Tamil files alone.
- Never copy any existing game's name, logo, art, sprites, UI layout, text, sounds, code or data.
- Do NOT git commit or push until I confirm in chat. Ask each time. Stage files by name.
- Browser tests: E2E_PORT=4391 if 4173 is busy; REVIEW_SHOTS=1 makes the review pictures.

FINISHING PIECE F-2.3:
- A test for every rule, variant and state this piece touches: both sizes, all three islands, the locked
  size, no room / steep / highway / ramp refusals shown in the popover, the green and the red hover
  preview (the owner's PLACEMENT PREVIEW rule needs both cases in code AND checked in the running game),
  removal with its refund, and a phone-width layout check for the popover.
- Play it in the running game first (draw a cross, open the roundabout tool, move the pointer over
  junctions of different shapes, build both sizes with each island, remove one, undo and redo, reload a
  save with a roundabout), write every problem found in docs/reviews/, fix each with a test, then play
  and test again. Run npm run lint, npx tsc -b, npx vitest run, E2E_PORT=4391 npx playwright test and
  npm run build, and keep the console error-free.
- Write docs/reviews/f-2.3-for-claude-review.md (what was built, files, tests, doubts, pictures) and
  update docs/PROGRESS.md (mark "unreviewed by Claude"), docs/DECISIONS.md, docs/ASSETS.md and the F-2.3
  row in docs/phases/phase-2.md.
- Copy this file to docs/prompts/old/2026-MM-DD-phase-2-piece-F-2.3.md, then rewrite
  docs/prompts/NEXT_SESSION_PROMPT.md for C-2.4 (automatic bridge over water, viaducts, tunnels,
  tunnelWater refusal, replace a bridge by dragging along it, bridge price on the water hover).
- Reply: what was built (short bullets), tests run, what is next, and "The prompt for the next session is
  in docs/prompts/NEXT_SESSION_PROMPT.md."
- At step 2.6 only: reference comparison (docs/standards/REFERENCE_COMPARISON.md →
  docs/reviews/phase-2-vs-reference.md), specs marked "tested (Phase 2 slice)", the full "Phase 2 done"
  report, and a Phase 3 prompt.
```
