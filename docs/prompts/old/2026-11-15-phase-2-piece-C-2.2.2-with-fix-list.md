# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 2 — Roads · piece C-2.2.2 (Claude, Sonnet)** · Written: 2026-11-15 · Just finished: **C-2.2.1 (L-shape, Free, Shift snap, clean diagonals, one Tough number, chip hover fix)** — tested by Freebuff the same day, **13 findings, 4 of them P1**. The fixes come **first** in this step.

> **Owner notes:**
> 1. The tree is clean apart from the uncommitted C-2.2.1 work, `.claude/`, the two new review pictures and the new review file.
> 2. Open a **Claude** session, pick **Sonnet**, and paste the box below.
> 3. The test report is `docs/reviews/c-2.2.1-test-report.md` — read §3 (findings) and §4 (test gaps) instead of re-testing.
> 4. The road panel still has an empty settings row (`data-testid="road-settings"`); Freebuff fills it in F-2.2. Do not restyle tiles.
> 5. Nothing is committed since `c185e17`/`a9b222e`; ask me before any commit.

```text
CLAUDE-ONLY CHECK: Phase 2 (roads) is Claude-only (AGENTS.md, CLAUDE-ONLY PHASES).
If you are not a Claude model, stop now and tell me; do not write any code.

You are building Phase 2, PIECE C-2.2.2 (Arc, radius, rounded L corner) AND the C-2.2.1 fix list,
of our original browser city-builder (Terra Nova; money is Coins ◉). I am the owner and not a
programmer; explain in plain language. Save tokens: read only what this step needs, text page reads
over screenshots, short replies.

1. Read: AGENTS.md; docs/phases/phase-2.md; docs/reviews/c-2.2.1-test-report.md (all of it — it is
   short and it is your fix list); the "Piece C-2.2.1 built" entry at the top of docs/DECISIONS.md;
   docs/specs/roads.md aspects 2, 3, 5, 6, 19; docs/reviews/phase-2-prep.md rows marked 2.2
   (R-V16 to R-V20).
   Code: src/engine/roads.ts (planRoadShape, planLegs, lineCells, segmentCells, buildEdge,
   gradeAlong, refuse), src/engine/roadGraph.ts (RoadEdge.curve), src/engine/preview.ts,
   src/ui/GameScreen.tsx (roadLabel, roadShape, shiftHeldRef, commitRoad, Esc, right-click),
   src/ui/RoadPanel.tsx (rePicked), src/render/roadMesh.ts (curves and the corner cap).
   Pictures: docs/reviews/img/c221-l-corner.png, docs/reviews/img/c221-wide-diagonal.png.

2. Reply with a 5-line plan (fixes first, then Arc) and wait for my "go".

PART A — FIX THESE FIRST (from docs/reviews/c-2.2.1-test-report.md; each needs its test):
- F-01 (P1) A refused drag shows only the reason. The pill must also show the metres and the price
  for refusals whose plan has them ("{reason} · 64 m · ◉ 675"); keep the bare reason only where
  there are no numbers (off the map, too short).
- F-02 (P1, blocks F-01) planLegs refusals lose the totals: cost is one leg's cost, trees [] and
  grade lost; the crossing branch also reports 0 m. Every refusal path must carry both legs'
  length, cost, trees and worst grade.
- F-03 (P1) A 2-cell road at 27° and 60° leaves 5 of 32 cells under the drawn 16 m ribbon
  unclaimed, so a building can sit under the visible road while the hover is green. Either claim
  by coverage for wide roads or narrow the drawn ribbon; test 27° and 60°, not only 0° and 45°.
- F-04 (P1) The flat black disc at every joint (RT-09) is now at every L corner — fix the cap
  winding/normal and let the corner arc fill the corner.
- F-06 (P2) The pill shows "64 + 24 m" with no total; add the total length.
- F-07 (P2) Shift only takes effect on the next pointer move and can stick when the window loses
  focus; refresh the preview on Shift down/up and on focus.
- F-08 (P2) A tree on an L's corner is charged twice but counted once; price the union.
- F-11 (P2, docs) docs/specs/terrain.md §9 still says Tough ×1.5 with the removed key
  modes.tough.terrainCostMult; it is now one shared buildCostMult 1.25 (owner decision
  2026-11-15). Say that in the spec text, do not just change the number.
- F-09, F-10, F-12 are P3: fix if cheap (stale "Already in use" hint; toast over the live line;
  the C-2.2.1 plan row that still claims a rounded corner), otherwise carry them forward.

PART B — C-2.2.2 BUILDS:
- Arc (3-point): click start, click/drag a point on the arc, then the end; Esc and right-click
  go ONE step back (the second Esc then puts the tool away, as in C-2.2a). Add 'arc' to
  ROAD_SHAPES. Fill RoadEdge.curve (circle-arc control data already in the save) and make
  segmentCells / lineCells work along the smooth curve (wide roads stay 2 cells, owner Q1; the
  cells claimed come from the curve, not the chord).
- Min radius per type (roads.json minRadiusMeters) refused with msg.roads.tooSharp; self-crossing
  shapes refused with msg.roads.invalidShape (new keys, own English wording). Both fill badTiles
  with the offending cells where the fault is local.
- Round the corner of the L-shape (Straight mode) with a small arc, using the same curve data;
  the corner radius must respect the type's minRadiusMeters (if the legs are too short for the
  radius, shrink the radius, never refuse an L for that alone). A one-cell leg ("64 + 8 m") is a
  common casual drag: it must stay allowed and get a small radius.
- Mesh: roadMesh.ts draws curved edges following the ground; grade check along the whole curve
  (extend gradeAlong). Pill shows turn angle and smallest radius for arcs/rounded corners.
- Save: curve round-trips (save.test.ts); old saves with curve: null still load.
- Tests: the fixes above plus every arc/L rule (green and red, both reasons, Esc/RMB one step
  back, undo AND redo, save round trip, wide road on a curve, wide L, L over an existing road,
  drawn both directions gives the same cells); Playwright: draw an arc and one red "too sharp" ghost.

NOT NOW: pencil Curve (C-2.2.3), height profile / level stepper / steep override / side
treatment (C-2.2.4), junctions (2.3), bridges (2.4), furniture/bulldoze (2.5).

CARRIED OVER:
- Shape state is exposed as window.__terraRoad {shape, setShape} (F-2.2 wires the panel buttons).
  There is no on-screen shape control and Straight is the default, so every diagonal drag becomes
  an L — F-05 in the report needs my decision: default to Free until F-2.2, or show the active
  shape in the live line and add a key. Ask me once, then build the answer.
- Shift in Straight mode = one straight 15° line (my choice, DECISIONS 2026-11-15).
- An L whose corner lands on a road side is refused with the interim msg.roads.crossingLater
  until junctions (2.3).
- Terrain Tough price is x1.25 (shared buildCostMult in modes.json).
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
- Set C-2.2.2 to "done" in docs/phases/phase-2.md; update docs/PROGRESS.md and docs/DECISIONS.md,
  and mark in docs/reviews/c-2.2.1-test-report.md which findings are fixed.
- Copy this file to docs/prompts/old/2026-MM-DD-phase-2-piece-C-2.2.2.md, then rewrite
  docs/prompts/NEXT_SESSION_PROMPT.md for C-2.2.3 (pencil Curve; Sonnet, Opus optional).
- Reply: what was built and fixed (short bullets), tests run, what is next, and "The prompt for the
  next session is in docs/prompts/NEXT_SESSION_PROMPT.md."
- At step 2.6 only: reference comparison (docs/standards/REFERENCE_COMPARISON.md →
  docs/reviews/phase-2-vs-reference.md), specs marked "tested (Phase 2 slice)", the full
  "Phase 2 done" report, and a Phase 3 prompt.
```
