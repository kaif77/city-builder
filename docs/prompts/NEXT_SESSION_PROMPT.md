# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 2 — Roads · piece C-2.2 (Claude, Opus)** · Written: 2026-11-15 · Just finished: **F-2.2a (reviewed, committed 903a5d2) and C-2.2a (built, owner commit confirmation pending)**

> **Owner notes:**
> 1. Confirm the C-2.2a commit (old session, or tell the new Claude session "commit C-2.2a") so 2.2 starts from a clean tree.
> 2. Open a **Claude** session, pick **Opus**, and paste the box below.
> 3. The road panel has an empty settings row (`data-testid="road-settings"`); Freebuff fills it with the shape buttons later (F-2.2), wired to the tool state you expose. Do not restyle tiles.
> 4. After C-2.2, write the Freebuff prompt for F-2.2 using `docs/prompts/freebuff-phase-2-2.2a.md` as the template (allowed files by name, forbidden files, tests, "STOP and write needs-claude" rule).

```text
CLAUDE-ONLY CHECK: Phase 2 (roads) is Claude-only (AGENTS.md, CLAUDE-ONLY PHASES).
If you are not a Claude model, stop now and tell me; do not write any code.

You are building Phase 2, STEP 2.2 ONLY, of our original browser city-builder
(Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain
language. Save tokens: read only what this step needs, prefer text page reads over
screenshots, and keep replies short.

1. Read: AGENTS.md; docs/phases/phase-2.md; the "Step 2.1 built" entry in docs/DECISIONS.md
   and the 2.1 section of docs/PROGRESS.md; docs/reviews/phase-2-prep.md sections 1.1
   (R-07, R-11, R-12), 2.1-2.2 (rows marked 2.2), 3.2-3.3 (drag and tool-specific hover cases)
   and 4 (hooks). From docs/specs/roads.md read aspects 2, 3, 5, 6, 19 only.
   Code to read: src/engine/roadGraph.ts, src/engine/roads.ts (planRoad, previewRoad,
   segmentCells, gradeAlong), src/ui/GameScreen.tsx (road parts), src/render/roadMesh.ts.
   Screenshots: /screenshots 10 and 31 (behaviour only, never copy art or text).

2. Reply with a 5-line plan for step 2.2 and wait for my "go".

ADDED 2026-11-15 (owner answers, all recommended; see docs/phases/phase-2.md row 2.2):
- Straight gets an L-shape mode: one drag = two grid legs joined by a rounded corner, with
  per-leg length labels. Curve is a PENCIL tool (road follows the pointer trail, smoothed,
  checked against minRadiusMeters). The approved 3-point curve becomes ARC (Esc / right-click
  = one step back). Free = one straight line at any angle.
- The pill shows tile count, turn angle, smallest radius and per-leg lengths; when level is
  not 0 it shows a side-view profile (Freebuff draws the profile, F-2.2); clean diagonal
  cell band for diagonal roads.
- Already done in C-2.2a, reuse it: planRoad returns badTiles (only offending cells red),
  two-step Esc in GameScreen, pillNote for short messages, local grid, msg.roads.crossingLater.
  New refusals (tooSharp, invalidShape, tooSteep) should also fill badTiles where the fault
  is in particular cells.

STEP 2.2 MUST BUILD (roads.md aspect 2, 3, 5):
- Shapes: L-shape Straight, pencil Curve, Arc (3-point), Free angle, Shift = 15° angle snap (buttons go in the panel's settings row
  in F-2.2; expose the tool state for them). Fill in RoadEdge.curve (already in the
  save). Radius is a SHAPE rule: min radius per type (roads.json minRadiusMeters) refused
  with msg.roads.tooSharp; self-crossing shapes with msg.roads.invalidShape. Cells claimed
  come from the smooth curve (extend segmentCells; keep wide roads = 2 cells, owner Q1).
- Height profile (key V): follow terrain / constant grade / level; level stepper
  PgUp/PgDn in 5.4 m steps (Shift 1 m, Alt+Shift 0.5 m); steep override Shift+V (up to 15 %
  at cost x2); side treatment M / Shift+M (auto / slope / retaining wall: data only, no
  retaining-wall art yet). Fill RoadEdge.profile / levels / sideL / sideR.
- Grade check along the whole curve; every blocked message live in the ghost label.
  Zone cells under a road: zones do not exist yet, so only record the rule.
- Ghost: the curved ghost follows the cells the curve claims; green/red with hatching and
  reason label BEFORE the first click and while dragging, tests for green and red of every
  new blocked case (too sharp, invalid shape, too steep with and without override, level
  stepper out of range).
- Tests for every row the prep checklist marks "2.2" (R-V01, R-V06, R-V16 to R-V20, R-V25
  ...) and one Playwright test that draws a curve and one that shows the red "too sharp".
- English strings only, own wording. All numbers in data files.

NOT IN THIS STEP: junction splitting rules, angle < 20 and 16 m spacing (2.3); bridges and
tunnels (2.4); bulldoze, upgrade and street furniture (2.5).

CARRIED OVER (also in docs/PROGRESS.md):
- Gaps to remember: a drag along an existing road is refused beyond joinReachMeters
  (24 m) with the interim "crossing" reason (C-2.2a); junctions are not checked yet (2.3). Side snaps split the
  old road into two halves (undoable). Wide road = centre-line cells plus one extra row
  (segmentCells), PROPOSED shape.
- Tough multiplier: roads x1.25 (roads.json) vs terrain x1.5 — pick one shared number later.
- Owner questions in docs/reviews/phase-1-vs-reference.md are still open (more maps,
  Flood tool, auto contours, map "block" edges). Don't act on them; remind me once.
- Bug B-08 (top bar overflow under ~820 px) is Phase 0 HUD work; leave it.
- Browser tests: E2E_PORT=4391 if 4173 is busy. ?quality=high for screenshots.
- DO NOT TOUCH the American Hometown building models (src/models/**, src/tools/model*,
  src/data/americanModels.json, model-preview.html, docs/specs/building-catalog.md,
  docs/specs/city-styles.md and the "Building models" parts of PROGRESS/ASSETS/DECISIONS).

RULES THAT NEVER CHANGE:
- English only until the MVP; leave the kept Sinhala/Tamil files alone.
- Never copy any existing game's name, logo, art, sprites, UI layout, text, sounds, code
  or data.
- Do NOT git commit or push until I confirm in chat. Ask each time. Stage files by name,
  never `git add -A` or `git add .`.

FINISHING STEP 2.2:
- Unit tests for every rule built; Playwright for the curve and the red too-sharp case.
  Run lint, `tsc -b`, unit tests, browser tests and build; fix every console error.
- Set step 2.2 to "done" in docs/phases/phase-2.md; update docs/PROGRESS.md and
  docs/DECISIONS.md.
- Write the Freebuff prompt for F-2.2 (template: docs/prompts/freebuff-phase-2-2.2a.md).
- Copy this file to docs/prompts/old/2026-MM-DD-phase-2-piece-C-2.2.md, then rewrite
  docs/prompts/NEXT_SESSION_PROMPT.md for the next piece (F-2.2 review by Claude, then
  C-2.3 on Opus) in the same short shape.
- Reply: what was built (short bullets), tests run, what is next, and "The prompt for the
  next session is in docs/prompts/NEXT_SESSION_PROMPT.md."
- At step 2.6 only: reference comparison (docs/standards/REFERENCE_COMPARISON.md →
  docs/reviews/phase-2-vs-reference.md), specs marked "tested (Phase 2 slice)", the full
  "Phase 2 done" report, and a Phase 3 prompt.
```
