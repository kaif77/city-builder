# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 2 — Roads · piece C-2.3 (crossings become junctions, snapping, angle and spacing refusals, roundabouts with 2 sizes and 3 islands; Claude builds it after reviewing C-2.2.4 and F-2.2)** · Written: 2026-11-15 · Just finished: **F-2.2 (the road panel's settings row; built by Freebuff, UNREVIEWED by Claude — `docs/reviews/f-2.2-for-claude-review.md`)**.

> **Owner notes:**
> 1. Nothing is committed. Ask me before every commit, and stage files by name (never `git add -A` / `git add .`).
> 2. Open a **Claude** session (Sonnet is enough for the review and most of C-2.3; use Opus only if the junction geometry fights back).
> 3. **Two short reviews come first:** C-2.2.4 (`docs/reviews/c-2.2.4-for-claude-review.md`) and F-2.2 (`docs/reviews/f-2.2-for-claude-review.md`). Read the diffs, run lint, `tsc -b`, unit and browser tests, then say pass or write fixes in your own verdict file and add rows to `docs/reviews/OPEN_FIXES.md`.
> 4. Play it first in the browser: press **T**. The settings row has four shape buttons, three height buttons, a level stepper and a side button; the pill draws a little side view while a graded or level road is dragged once it has a cut, fill or grade to show.
> 5. `docs/reviews/OPEN_FIXES.md`: C-2.2.3-F1 is FIXED and waiting for your re-review; mark it VERIFIED if it holds.

```text
You are Claude, building Phase 2 (Roads) PIECE C-2.3 of our original browser city-builder (Terra Nova;
money is Coins ◉). I am the owner and not a programmer; explain in plain language, keep replies short.

FIRST, TWO SHORT REVIEWS (before any new code):
- Read docs/reviews/c-2.2.4-for-claude-review.md and docs/reviews/f-2.2-for-claude-review.md, read the diffs
  they describe, then run npm run lint, npx tsc -b, npx vitest run, E2E_PORT=4391 npx playwright test and
  npm run build. Write docs/reviews/c-2.2.4-claude-verdict.md and docs/reviews/f-2.2-claude-verdict.md (pass,
  or the fixes needed), add a row per fix to docs/reviews/OPEN_FIXES.md, and mark C-2.2.3-F1 VERIFIED there if
  the pencil fix holds. Freebuff built both pieces without a Claude check.

1. READ FIRST: AGENTS.md (the whole file, including the FREEBUFF HAND-OFF RULE and the REVIEWER RULE);
   "Agent Build Spec — Original City Builder.md"; docs/DECISIONS.md (top three entries);
   docs/PROGRESS.md (top three entries); docs/specs/README.md; and every spec Phase 2 uses:
   docs/specs/roads.md, road-structures.md, junctions.md, bulldoze-undo.md. Also docs/phases/phase-2.md
   (row C-2.3 and the work-split table) and docs/reviews/phase-2-prep.md (the test checklist).
   STOP if any of those four specs is not marked "approved", and name the ones that are not.

2. Reply with a 5-line plan and wait for my "go" before coding.

BUILD (C-2.3) — crossings and junctions, in plain words:
- Drawing a road that crosses an existing road now builds a junction instead of the interim refusal
  ("A road is in the way. Crossing roads arrives in the next update."). Splitting roads on a crossing, and
  the T / Y / cross cases, are the core of this piece.
- Ends near a road snap into it (today a road joins at an end or on a side within the snap reach), and the
  refusals from docs/specs/junctions.md aspect 3 work: arms at less than 20° (msg.roads.angleTooTight),
  a junction closer than 16 m to another (msg.roads.junctionTooClose), more than 6 arms
  (msg.junctions.tooManyArms), a junction slope over 6 % (msg.junctions.tooSteep), a junction on a
  pedestrian street (crosswalk only).
- A junction spends its footprint: the road cells, the give-way rank from junctions.rank, and a junction
  surface patch so the middle of a cross does not look like four road ends. Crosswalk paint and the island
  art are Freebuff's F-2.3; build the data and the geometry now.
- Roundabouts: the roundabout tool converts a junction, in 2 sizes (small 16 m and large 28 m radius,
  PROPOSED) with 3 centre islands (grass, tree, fountain), and clicking an existing roundabout offers
  removal back to a plain junction — that is the OWNER DECISION of 2026-11-15. Refusals: no room
  (buildings, steep ground), on a highway, and the size's own cost (PROPOSED, re-derive; the spec's old
  mini/medium/large costs are 2,000 / 4,000 / 7,000). Rows of junctions.md aspect 19's table must be
  rewritten to the 2 sizes — that conflict is noted in the spec's aspect 2 but the table was never
  updated (REVIEW: do it as part of this piece and record it in DECISIONS.md).
- Everything is one undo step per change, redo re-validates, and the save gains
  junctions[{nodeId, kind, size?, controls}] — bump the save version and write the migration, with a test
  that an older save (version 2) still loads.
- Numbers in src/data/junctions.json (or the matching block in roads.json — say which and why); every
  player string an English i18n key of our own wording. English only until the MVP.

NOT NOW: bridges, viaducts, tunnels and cutting (2.4); traffic signals, stop signs, give-way signs and
no-left-turn (aspect 5's traffic control tool — not in this piece); wall/bank art, lamps, crosswalk paint and
the island models (F-2.3, Freebuff); any change to how a road is priced or to the shape tools.

CARRIED OVER (do not break these):
- C-2.2.4 (height profile, level stepper, steep override, side treatment) and F-2.2 (the panel's settings
  row and the pill's side view) are Freebuff work you are reviewing in this same session. Fix what the
  reviews find BEFORE the junction code.
- Known and accepted, still open: F-10 (the "Road built" toast covers the live line for ~2.4 s); a level
  road across rising ground is refused (belowGround; cutting is 2.4); the wide-road ribbon at a tight bend
  can sit on a different side of the centre line per stretch; a pencil corner made of two straight runs is
  refused as "too tight"; wide roads' hover square is a 2x2 block (refine only if junctions need it).
- Small money quirk found while playing (2026-11-15): filling a one-tile gap between two roads charges about
  two tiles (◉126 for ◉65 of new road) because the two end tiles where the new piece meets the old roads are
  billed again. The overlap rule only skips whole existing stretches between nodes. Fix it if it is cheap, and
  add a test either way.
- **Snapping change to check (F-2.2-B03, 2026-11-15, unreviewed):** a road point on an **adjacent** cell within
  one cell + 0.5 m now counts as a join, and a drag whose two ends snap to the same point gives its start the other
  end it touches. Made because a press in the empty cell of a one-cell gap joined neither road (edges 3 / nodes 5).
  It matters for 2.3: a drag that starts one cell away from a road end will join that end. The 8 m minimum,
  prices, the "already there" rule and the save format are unchanged. Tests: 3 in `src/engine/roads.test.ts`.
- Owner questions still open (remind me once, do not build): the Phase 1 reference questions in
  docs/reviews/phase-1-vs-reference.md (more maps, Flood tool, auto contours, map "block" edges); bug B-08
  top-bar overflow under ~820 px (Phase 0 HUD).
- Browser tests: E2E_PORT=4391 if 4173 is busy. REVIEW_SHOTS=1 makes the review pictures.
- DO NOT TOUCH the American Hometown building models (src/models/**, src/tools/model*, src/data/
  americanModels.json, model-preview.html, docs/specs/building-catalog.md, docs/specs/city-styles.md and
  the "Building models" parts of PROGRESS/ASSETS/DECISIONS).

RULES THAT NEVER CHANGE:
- English only until the MVP; leave the kept Sinhala/Tamil files alone.
- Never copy any existing game's name, logo, art, sprites, UI layout, text, sounds, code or data.
- Do NOT git commit or push until I confirm in chat. Ask each time. Stage files by name.

FINISHING PIECE C-2.3:
- A test for every validation rule, every variant row and every lifecycle transition this piece touches
  (junctions.md aspects 17, 19 and 20), plus the browser case: draw a cross, a T, an angle under 20°, a
  junction too close, a roundabout in each size, and remove one.
- Run lint, `tsc -b`, unit tests, browser tests and build; fix every console error.
- Write docs/reviews/c-2.3-for-claude-review.md (what was built, tests, doubts) and update
  docs/PROGRESS.md, docs/DECISIONS.md and the C-2.3 row in docs/phases/phase-2.md.
- Copy this file to docs/prompts/old/2026-MM-DD-phase-2-piece-C-2.3.md, then rewrite
  docs/prompts/NEXT_SESSION_PROMPT.md for F-2.3 (roundabout popover: size and island choice, 3 island
  models, junction surface patch and crosswalk paint look, tests — Freebuff builds it).
- Reply: what was built (short bullets), tests run, what is next, and "The prompt for the next session is
  in docs/prompts/NEXT_SESSION_PROMPT.md."
- At step 2.6 only: reference comparison (docs/standards/REFERENCE_COMPARISON.md →
  docs/reviews/phase-2-vs-reference.md), specs marked "tested (Phase 2 slice)", the full "Phase 2 done"
  report, and a Phase 3 prompt.
```
