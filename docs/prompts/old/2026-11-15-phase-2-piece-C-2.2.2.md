# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 2 — Roads · piece C-2.2.2 (Claude, Sonnet)** · Written: 2026-11-15 · Just finished: **C-2.2.1 (L-shape, Free, Shift snap, clean diagonals, Tough 1.25, chip hover fix; owner commit confirmation pending)**. C-2.2 is split into C-2.2.1 to C-2.2.4, all on Sonnet (owner cannot afford Opus), see `docs/phases/phase-2.md`.

> **Owner notes:**
> 1. The tree should be clean (only `.claude/` untracked).
> 2. Open a **Claude** session, pick **Sonnet**, and paste the box below.
> 3. The road panel has an empty settings row (`data-testid="road-settings"`); Freebuff fills it with the shape buttons later (F-2.2), wired to the tool state you expose. Do not restyle tiles.
> 4. After C-2.2.4, write the Freebuff prompt for F-2.2 using `docs/prompts/freebuff-phase-2-2.2a.md` as the template (allowed files by name, forbidden files, tests, "STOP and write needs-claude" rule).

```text
CLAUDE-ONLY CHECK: Phase 2 (roads) is Claude-only (AGENTS.md, CLAUDE-ONLY PHASES).
If you are not a Claude model, stop now and tell me; do not write any code.

You are building Phase 2, PIECE C-2.2.2 ONLY (second quarter of step 2.2), of our original browser
city-builder (Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain
language. Save tokens: read only what this step needs, text page reads over screenshots, short replies.

1. Read: AGENTS.md; docs/phases/phase-2.md; the "Piece C-2.2.1 built" entry at the end of
   docs/DECISIONS.md and the C-2.2.1 entry in docs/PROGRESS.md; docs/reviews/phase-2-prep.md rows
   marked 2.2 for Arc, radius and refusals (R-V16 to R-V20 and the hover cases in 3.2-3.3);
   docs/specs/roads.md aspects 2, 3, 5, 6, 19 only.
   Code: src/engine/roads.ts (planRoadShape, planLegs, lineCells, segmentCells, buildEdge,
   gradeAlong), src/engine/roadGraph.ts (RoadEdge.curve), src/engine/preview.ts,
   src/ui/GameScreen.tsx (road parts: roadShape, shiftHeldRef, commitRoad, Esc, right-click),
   src/render/roadMesh.ts (it must draw curved edges). Screenshot 31 for behaviour only.

2. Reply with a 5-line plan for C-2.2.2 and wait for my "go".

PIECE C-2.2.2 BUILDS ONLY:
- Arc (3-point): click start, click/drag a point on the arc, then the end; Esc and right-click
  go ONE step back (the second Esc then puts the tool away, as in C-2.2a). Add 'arc' to
  ROAD_SHAPES. Fill RoadEdge.curve (circle-arc control data already in the save) and make
  segmentCells / lineCells work along the smooth curve (keep wide roads = 2 cells, owner Q1;
  cells claimed come from the curve, not the chord).
- Min radius per type (roads.json minRadiusMeters) refused with msg.roads.tooSharp; self-crossing
  shapes refused with msg.roads.invalidShape (new keys, own English wording). Both fill badTiles
  with the offending cells where the fault is local.
- Round the corner of the L-shape (Straight mode) with a small arc, using the same curve data;
  the corner radius must respect the type's minRadiusMeters (if the legs are too short for the
  radius, shrink the radius, never refuse an L for that alone). Update the leg lengths shown.
- Mesh: roadMesh.ts draws curved edges following the ground; grade check along the whole curve
  (extend gradeAlong). Pill shows turn angle and smallest radius for arcs/rounded corners.
- Save: curve round-trips (save.test.ts); old saves with curve: null still load.
- Tests: every rule above (green and red, both reasons, Esc/RMB one step back, undo/redo, save
  round trip, wide road on a curve, drawn both directions gives the same cells); Playwright: draw
  an arc and one red "too sharp" ghost.
NOT NOW: pencil Curve (C-2.2.3), height profile / level stepper / steep override / side
treatment (C-2.2.4), junctions (2.3), bridges (2.4), furniture/bulldoze (2.5).

CARRIED OVER:
- Shape state is exposed as window.__terraRoad {shape, setShape} (F-2.2 wires the panel buttons).
  Shift in Straight mode = one straight 15° line (my choice, DECISIONS 2026-11-15).
- L-shape corner is SHARP now (this piece rounds it). An L whose corner lands on a road side is
  refused with the interim msg.roads.crossingLater until junctions (2.3).
- Terrain Tough price dropped from x1.5 to x1.25 (shared `buildCostMult` in modes.json).
- Owner questions still open (remind me once, do not build): Phase 1 reference questions in
  docs/reviews/phase-1-vs-reference.md (more maps, Flood tool, auto contours, map "block" edges);
  bug B-08 top bar overflow under ~820 px (Phase 0 HUD, leave unless I say).
- Browser tests: E2E_PORT=4391 if 4173 is busy. ?quality=high for screenshots.
- DO NOT TOUCH the American Hometown building models (src/models/**, src/tools/model*,
  src/data/americanModels.json, model-preview.html, docs/specs/building-catalog.md,
  docs/specs/city-styles.md and the "Building models" parts of PROGRESS/ASSETS/DECISIONS).

RULES THAT NEVER CHANGE:
- English only until the MVP; leave the kept Sinhala/Tamil files alone.
- Never copy any existing game's name, logo, art, sprites, UI layout, text, sounds, code or data.
- Do NOT git commit or push until I confirm in chat. Ask each time. Stage files by name,
  never `git add -A` or `git add .`.

FINISHING PIECE C-2.2.2:
- Run lint, `tsc -b`, unit tests, browser tests and build; fix every console error.
- Set C-2.2.2 to "done" in docs/phases/phase-2.md; update docs/PROGRESS.md and docs/DECISIONS.md.
- Copy this file to docs/prompts/old/2026-MM-DD-phase-2-piece-C-2.2.2.md, then rewrite
  docs/prompts/NEXT_SESSION_PROMPT.md for C-2.2.3 (pencil Curve; Sonnet, Opus optional).
- Reply: what was built (short bullets), tests run, what is next, and "The prompt for the
  next session is in docs/prompts/NEXT_SESSION_PROMPT.md."
- At step 2.6 only: reference comparison (docs/standards/REFERENCE_COMPARISON.md →
  docs/reviews/phase-2-vs-reference.md), specs marked "tested (Phase 2 slice)", the full
  "Phase 2 done" report, and a Phase 3 prompt.
```
