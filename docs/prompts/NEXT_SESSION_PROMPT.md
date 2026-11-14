# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every phase, so it always holds the prompt for the next step.

Current target: **Phase 2 — Roads, bridges, junctions** · Written: 2026-11-14 · Phase just finished: **Phase 1 — World: terrain, maps, camera** (built and tested; waiting for the owner's "Approve phase 1")

> **Owner note:** start this only after you have played Phase 1 and written "Approve phase 1". The previous prompt is kept at `docs/prompts/old/2026-11-14-phase-1-continue.md`.

```text
CLAUDE-ONLY CHECK: Phase 2 (roads) is a Claude-only phase (AGENTS.md, CLAUDE-ONLY
PHASES). If you are not a Claude model, stop now and tell me; do not write any code.

You are building Phase 2 — Roads, bridges, junctions — of our original browser
city-builder (Terra Nova; money is Coins ◉). I am the owner and not a programmer;
explain in plain language.

1. Read fully first: AGENTS.md, "Agent Build Spec — Original City Builder.md",
   docs/DECISIONS.md (newest first; read the "Phase 1 technical choices" entry),
   docs/PROGRESS.md, docs/specs/README.md, docs/phases/phase-2.md, and every spec it
   lists: docs/specs/roads.md, docs/specs/road-structures.md, docs/specs/junctions.md,
   docs/specs/bulldoze-undo.md. Also docs/standards/FEATURE_STANDARD.md and
   docs/standards/REFERENCE_COMPARISON.md.
   Check that roads, road-structures and junctions are "approved" and bulldoze-undo is
   at least "approved" in docs/specs/README.md. If any is not, stop and name it.
   Reference screenshots in /screenshots (10 roads panel, 102 river before road,
   103 road over river auto bridge, 114 elevated road cost, 115 road blocked by a house,
   116 undo road full refund, 117 highway joins street, 123 tunnel level −1 cost; the
   CityRT guide F4 and "Roads on relief" rows): behaviour and layout only, never copy
   art, styling, text or sounds. roads.md lists where the reference differs; the owner
   chose to keep our stricter rules.

2. Reply with a 5-line plan and wait for my "go" before coding. Write the plan into
   docs/phases/phase-2.md first.

WHAT PHASE 2 MUST BUILD (from phase-2.md and the specs):
- Road catalogue (types, widths, costs, max grade, min curve radius, upkeep) in data
  files, not code. Road tool panel opened by T.
- Drawing by dragging: straight, curve (3-point), arc, free angle. Snapping to road ends
  (6 m), road sides, and 15° steps with Shift. Minimum length 8 m.
- Height profile (V): follow terrain / constant grade / level; level stepper −/+ in
  5.4 m steps (Shift 1 m, Alt+Shift 0.5 m); steep override (Shift+V, up to 15 %, cost ×2);
  side treatment (M / Shift+M).
- Every blocked case with its message (too steep, too long to bridge, through a building,
  too sharp, too short, junction angle < 20°, junction too close, …), live cost before
  release, and the green/red hover preview (hatching + reason) for every road tool BEFORE
  any click, on the real Phase 1 terrain.
- Junctions and roundabouts (junctions.md); bridges (beam/arch/cable by span), viaducts
  with piers, tunnels with portals, over/under passes without junctions (road-structures.md).
- Roads lock the ground under them: the Phase 1 terrain tools already refuse road cells
  (TerrainWorld.addRoadCell / roadCells). Use those hooks; Canal-across-road is refused.
- Bulldoze for roads with refunds and one-step undo (bulldoze-undo.md).
- Auto street furniture (lamps every 24 m, kerbs, crosswalks, lane markings) as our own
  low-poly shapes.

CARRIED OVER FROM PHASE 1 (also in docs/PROGRESS.md):
- Owner questions from docs/reviews/phase-1-vs-reference.md: add more maps (we have 4,
  the reference 20)? Add a Flood terrain tool? Show faint contours automatically while a
  terrain tool is armed? Keep the map as a "block" with earth walls, or add land beyond?
- Not built yet in terrain: retaining-wall visuals and 3 terrain detail levels (needed
  once buildings/roads sit on slopes; roads.md side treatment "retaining wall" will need
  the wall mesh), brush ring colour per action, dust/ripple particles, terrain sounds.
- window.__terra is a test/debug hook (cell → screen point, world, camera centre). Keep
  it working for browser tests; extend it for roads if useful.
- Run browser tests with E2E_PORT=4391 (or any free port) if another session already has
  a server on 4173. Phones and software graphics use the lighter "low" mode automatically;
  ?quality=high forces the full look for screenshots.
- DO NOT TOUCH the American Hometown building models (src/models/**, src/tools/model*,
  src/data/americanModels.json, model-preview.html, docs/specs/building-catalog.md,
  docs/specs/city-styles.md and the "Building models" parts of PROGRESS/ASSETS/DECISIONS).

RULES THAT NEVER CHANGE:
- Every player-facing string is an i18n key with our own wording. English only until the
  MVP; leave the kept Sinhala/Tamil files alone.
- Placement hover preview on every build tool, green/red, tested and checked in the
  running game.
- Never copy any existing game's name, logo, art, sprites, UI layout, text, sounds, code or
  data. Do not download, scrape or reuse files from other games.
- Do NOT git commit or push until I confirm in chat. Ask each time. When I confirm, commit
  only Phase 2 files (stage them by name, never `git add -A` or `git add .`), in small steps.

FINISHING STEPS:
- Tests for every rule, variant row and lifecycle transition in the four specs (unit tests
  and Playwright browser tests, including a real road drag, a bridge over the river, a
  refused steep road and undo). Run lint, `tsc -b`, unit tests, browser tests and build;
  run the game and fix every browser console error.
- REFERENCE COMPARISON (owner rule): follow docs/standards/REFERENCE_COMPARISON.md, write
  docs/reviews/phase-2-vs-reference.md with screenshots of OUR game in docs/reviews/img/,
  fix every "below" row inside the approved specs, and list the rest as owner questions.
- Mark the specs "tested (Phase 2 slice)" in docs/specs/README.md once their tests pass.
- Update docs/PROGRESS.md, DECISIONS.md, ASSETS.md and docs/phases/phase-2.md.
- Copy this prompt to docs/prompts/old/, then rewrite docs/prompts/NEXT_SESSION_PROMPT.md
  for Phase 3 (or as "continue Phase 2" with exactly where you stopped). Keep the
  reference-comparison step in the new prompt.
- Finish with the "Phase 2 done" report from AGENTS.md, including a short summary of the
  reference comparison, and tell me: "The prompt for the next session is in
  docs/prompts/NEXT_SESSION_PROMPT.md."
```
