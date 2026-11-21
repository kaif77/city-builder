# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 2 — Roads · piece C-2.2.4 (height profile, level stepper, steep override, side treatment; Freebuff builds, Claude reviews)** · Written: 2026-11-15 · Just finished: **C-2.2.3 (pencil Curve; reviewed by Claude — pass with F1 fixed: `docs/reviews/c-2.2.3-claude-verdict.md`, notes in `docs/reviews/c-2.2.3-for-claude-review.md`)**.

> **Owner notes:**
> 1. C-2.2.3 is committed with its docs (Claude review in the same commit). Ask me before every commit, and stage files by name.
> 2. Open a **Freebuff** session and paste the box below (owner rule 2026-11-15, FREEBUFF HAND-OFF RULE in AGENTS.md). Claude only reviews afterwards.
> 3. Play first: press **T**, then **G** three times to reach the pencil, and drag a bend; also drag a one-cell right-angle to see the red "too tight".

```text
HAND-OFF CHECK: Phase 2 was Claude-only, but the owner's FREEBUFF HAND-OFF RULE (AGENTS.md, 2026-11-15)
lets you build it. Read that rule first. You are NOT Claude: mark every change you make in this piece
"unreviewed by Claude" in docs/PROGRESS.md, so a Claude review can follow.

FIRST, BEFORE ANY NEW WORK: open docs/reviews/OPEN_FIXES.md. Fix every row marked OPEN (details are in the
verdict file named in that row), add a test for each, mark the row FIXED with today's date, and tell the owner
a Claude re-review is needed. Only then start the piece below.

You are building Phase 2, PIECE C-2.2.4 (height profile, level stepper, steep override, side
treatment) of our original browser city-builder (Terra Nova; money is Coins ◉). I am the owner and not
a programmer; explain in plain language. Be careful and test everything: no Claude is checking while
you work. Read only what this step needs, text page reads over screenshots, short replies.

1. Read: AGENTS.md; docs/phases/phase-2.md; the "Piece C-2.2.3" entry at the top of docs/DECISIONS.md
   (and C-2.2.2 below it); docs/specs/roads.md aspects 2, 3, 4, 6 and 19; docs/reviews/phase-2-prep.md
   rows marked 2.2 (H-23, H-24, H-25, R-V01, R-V17, R-V18, R-V19, and S-05 for the level limit).
   Code: src/engine/roadGraph.ts (RoadEdge.profile and levels — check they already round-trip in the
   save), src/engine/roads.ts (gradeAlongShape, planBetween, planRoadShape, planPencil, combinePlans,
   rawPrice / slopeCostMult), src/render/roadMesh.ts (how the ribbon follows the ground today),
   src/ui/hotkeys.ts and src/ui/GameScreen.tsx (shape state, the pill label functions roadLengthText and
   roadCurveText, commitRoad), src/data/roads.json and src/i18n/locales/en.json.

2. Reply with a 5-line plan and wait for my "go".

BUILD (C-2.2.4) — all four shapes (Straight L, Free, Arc, pencil Curve) at once:
- Height profile, key V cycles: follow the ground (today's behaviour) / constant grade between the two
  ends / level (a flat height picked with the stepper). The chosen profile must work for a whole drag
  including every piece of an L and every stretch of a pencil trail.
- Level stepper PgUp / PgDn in 5.4 m steps, Shift for 1 m steps, Alt+Shift for 0.5 m. It only means
  something in level profile (and sets the target height for constant grade); say so in the pill when it
  is pressed in a mode where it does nothing rather than doing nothing silently.
- Steep override (Shift+V): allows up to 15 % on any type, with the build cost × 2 (slope multiplier and
  override multiplier both apply, whole coins like today). Without it the type's own max grade stands.
  Refusals keep the numbers of the whole drag (F-01 / F-02 behaviour) and mark only the steep stretch.
- Side treatment M / Shift+M cycles auto / slope / retaining wall. This is data on the road edge
  (RoadEdge.sideL, sideR already exist) and is saved; the art comes later, so store it and show it.
- Grade check along the whole shape, not just straight lines: constant grade and level must be checked
  against the ground the road actually crosses (the same walk the pencil uses).
- Pill numbers: tile count, turn and smallest radius for every shape (arcs already show turn/radius),
  grade when over 3 %, and a small side-view profile sketch when the level is not 0 (as step 2.2 of
  docs/phases/phase-2.md asks). Keep every number coming from the plan, never recomputed in the UI.
- Numbers go in src/data/roads.json (level step 5.4 m, small steps 1 m / 0.5 m, override 15 % and × 2,
  the three side treatments), and every player-facing string is an English i18n key of our own wording.

NOT NOW: bridges, viaducts, tunnels and their clearance rules (2.4); junctions (2.3); the full panel
shape buttons and level stepper UI (F-2.2 — but expose the state the panel will read, as C-2.2.1 did);
street furniture and bulldoze (2.5).

CARRIED OVER:
- C-2.2.3 is built and **reviewed by Claude** (pass with the F1 short-last-stretch fix in). Do not
  rewrite its pencil logic; read §5 (doubts) and §6 (review fix) of
  docs/reviews/c-2.2.3-for-claude-review.md before touching the trail code.
- Still open: F-10 (the "Road built" toast covers the live line, RT-02); the wide-road ribbon at a tight
  bend can sit on a different side of the centre line per stretch; curved roads can only be joined at
  their ends until junctions (2.3).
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

FINISHING PIECE C-2.2.4:
- Run lint, `tsc -b`, unit tests, browser tests and build; fix every console error.
- Write docs/reviews/c-2.2.4-for-claude-review.md: files changed, rules touched, tests added, doubts.
- Set C-2.2.4 to "done (unreviewed by Claude)" in docs/phases/phase-2.md; update docs/PROGRESS.md and
  docs/DECISIONS.md.
- Copy this file to docs/prompts/old/2026-MM-DD-phase-2-piece-C-2.2.4.md, then rewrite
  docs/prompts/NEXT_SESSION_PROMPT.md for F-2.2 (panel shape buttons, level stepper and side-view
  profile; Freebuff builds, Claude reviews).
- Reply: what was built (short bullets), tests run, what is next, and "The prompt for the
  next session is in docs/prompts/NEXT_SESSION_PROMPT.md."
- At step 2.6 only: reference comparison (docs/standards/REFERENCE_COMPARISON.md →
  docs/reviews/phase-2-vs-reference.md), specs marked "tested (Phase 2 slice)", the full
  "Phase 2 done" report, and a Phase 3 prompt.
```
