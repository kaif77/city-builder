# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 2 — Roads · piece C-2.2.3 (pencil Curve; Claude, Sonnet, Opus optional)** · Written: 2026-11-15 · Just finished: **C-2.2.2 (Arc, minimum radius, rounded L corner, C-2.2.1 fixes; uncommitted, owner commit confirmation pending)**.

> **Owner notes:**
> 1. The tree holds uncommitted C-2.2.1 and C-2.2.2 work plus `.claude/`. Ask me before any commit.
> 2. Open a **Claude** session and paste the box below.
> 3. Play first: press **T**, **G** to cycle the shape (Straight L / Free / Arc), try an arc and a diagonal L (corner is now rounded).

```text
CLAUDE-ONLY CHECK: Phase 2 (roads) is Claude-only (AGENTS.md, CLAUDE-ONLY PHASES).
If you are not a Claude model, stop now and tell me; do not write any code.

You are building Phase 2, PIECE C-2.2.3 (pencil Curve) of our original browser city-builder (Terra Nova;
money is Coins ◉). I am the owner and not a programmer; explain in plain language. Save tokens: read only
what this step needs, text page reads over screenshots, short replies.

1. Read: AGENTS.md; docs/phases/phase-2.md; the "Piece C-2.2.2" entry at the top of docs/DECISIONS.md;
   docs/specs/roads.md aspects 2, 3, 6, 19; docs/reviews/phase-2-prep.md rows marked 2.2.
   Code: src/engine/roadCurve.ts (arcThrough, centrePath, edgePath, shapeCells, endDirection),
   src/engine/roads.ts (planBetween, planRoadShape, planLegs, combinePlans, cornerCut, snapAtPoint),
   src/engine/roadGraph.ts (RoadEdge.curve), src/ui/GameScreen.tsx (arcMidRef, arcStage, arcStepBack,
   changeRoadShape, cycleRoadShape, commitRoad, onStrokeStart, handleCancel), src/render/roadMesh.ts.

2. Reply with a 5-line plan and wait for my "go".

BUILD (C-2.2.3):
- Pencil Curve: press and drag freely; the pointer trail is the road. Keep a smoothed path (drop points
  closer than ~1 cell, smooth, then fit arcs or short straights); release builds, Esc/right-click while
  drawing drops it. Add 'curve' to ROAD_SHAPES (G cycles Straight → Free → Arc → Curve; add the English
  name road.shape.curve).
- A pencil road is a chain of edges (each a straight or a 3-point arc, using the existing
  RoadEdge.curve = a point ON the arc). Reuse planBetween and combinePlans; do not change the save format.
- Every rule along the whole trail: minimum radius per type (msg.roads.tooSharp, bad cells where the
  bend is too tight), self-crossing trail (msg.roads.invalidShape, bad cells at the crossing), house,
  water, steep, money, off the map. One undo step, one price, redo works.
- Pill: length, price, turn angle and smallest radius, as for arcs.
- Tests: green and red for every rule above, both drawing directions give the same cells, wide road on a
  pencil curve, save round trip, undo and redo; Playwright: draw a curve, one red "too tight" trail.

NOT NOW: height profile / level stepper / steep override / side treatment (C-2.2.4), junctions (2.3),
bridges (2.4), furniture/bulldoze (2.5), panel shape buttons beyond the existing "Shape" button (F-2.2).

CARRIED OVER:
- Done in C-2.2.2: Arc, min radius, rounded L corner, F-01..F-09, F-11, F-12. The road panel settings row
  now holds a "Shape: …· G" button (Freebuff's F-2.2 adds the full shape buttons and the level stepper).
- Still open: F-10 (the "Road built" toast covers the live line, RT-02); the wide-L ribbons at a corner
  may sit on different sides of the centre line (each piece offsets to the left of its low-to-high
  direction): look at it with a Boulevard L before junctions (2.3), fix if it looks broken.
- Curved roads can only be joined at their ends until junctions (2.3); a side-snap onto a curve is off.
- Owner questions still open (remind me once, do not build): Phase 1 reference questions in
  docs/reviews/phase-1-vs-reference.md (more maps, Flood tool, auto contours, map "block" edges);
  bug B-08 top bar overflow under ~820 px (Phase 0 HUD, leave unless I say).
- Browser tests: E2E_PORT=4391 if 4173 is busy. REVIEW_SHOTS=1 makes the review pictures.
- DO NOT TOUCH the American Hometown building models (src/models/**, src/tools/model*,
  src/data/americanModels.json, model-preview.html, docs/specs/building-catalog.md,
  docs/specs/city-styles.md and the "Building models" parts of PROGRESS/ASSETS/DECISIONS).

RULES THAT NEVER CHANGE:
- English only until the MVP; leave the kept Sinhala/Tamil files alone.
- Never copy any existing game's name, logo, art, sprites, UI layout, text, sounds, code or data.
- Do NOT git commit or push until I confirm in chat. Ask each time. Stage files by name,
  never `git add -A` or `git add .`.

FINISHING PIECE C-2.2.3:
- Run lint, `tsc -b`, unit tests, browser tests and build; fix every console error.
- Set C-2.2.3 to "done" in docs/phases/phase-2.md; update docs/PROGRESS.md and docs/DECISIONS.md.
- Copy this file to docs/prompts/old/2026-MM-DD-phase-2-piece-C-2.2.3.md, then rewrite
  docs/prompts/NEXT_SESSION_PROMPT.md for C-2.2.4 (height profile; Sonnet).
- Reply: what was built (short bullets), tests run, what is next, and "The prompt for the
  next session is in docs/prompts/NEXT_SESSION_PROMPT.md."
- At step 2.6 only: reference comparison (docs/standards/REFERENCE_COMPARISON.md →
  docs/reviews/phase-2-vs-reference.md), specs marked "tested (Phase 2 slice)", the full
  "Phase 2 done" report, and a Phase 3 prompt.
```
