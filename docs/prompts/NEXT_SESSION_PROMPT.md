# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 2 — Roads, bridges, junctions · step 2.1** · Written: 2026-11-14 · Phase just finished: **Phase 1 — World: terrain, maps, camera** (built and tested; waiting for the owner's "Approve phase 1")

> **Owner notes (token saving, rule of 2026-11-14):**
> 1. Write "Approve phase 1" first.
> 2. Optional but recommended: run `docs/prompts/freebuff-phase-2-prep.md` in **Freebuff** first. It writes `docs/reviews/phase-2-prep.md` (spec gaps + test checklist) with no code, so Claude reads less.
> 3. Then open a **Claude** session, pick **Sonnet** in the model picker, and paste the box below. Phase 2 is split into steps 2.1–2.6 (see `docs/phases/phase-2.md`); each step is one session. Use **Opus** only for steps 2.2, 2.3 and 2.4.
> 4. The full single-session Phase 2 prompt is kept at `docs/prompts/old/2026-11-14-phase-2.md`.

```text
CLAUDE-ONLY CHECK: Phase 2 (roads) is Claude-only (AGENTS.md, CLAUDE-ONLY PHASES).
If you are not a Claude model, stop now and tell me; do not write any code.

You are building Phase 2, STEP 2.1 ONLY, of our original browser city-builder
(Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain
language. Save tokens: read only what this step needs, prefer text page reads over
screenshots, and keep replies short.

1. Read: AGENTS.md; docs/phases/phase-2.md (step table); docs/reviews/phase-2-prep.md if
   it exists (Freebuff's spec-gap list and test checklist: trust it but verify anything
   you build on); the "Phase 1 technical choices" entry in docs/DECISIONS.md; the Phase 1
   "Known issues" in docs/PROGRESS.md. From docs/specs/roads.md read the sections on the
   road catalogue, drawing, snapping, cost, validation and placement preview. Skim
   docs/specs/README.md to confirm roads, road-structures, junctions and bulldoze-undo are
   "approved"; if any is not, stop and name it. Open the Agent Build Spec only for the
   sections you need (road schemas, E-xxx rows for roads).
   Screenshots for this step: /screenshots 10 (roads panel), 115 (road blocked by a
   house). Behaviour and layout only; never copy art, styling, text or sounds.

2. Reply with a 5-line plan for step 2.1 and wait for my "go".

STEP 2.1 MUST BUILD:
- Road catalogue (types, widths, costs, max grade, min curve radius, upkeep) in data
  files, not code. Road tool panel opened by T.
- Road graph data model (nodes + segments) designed so curves, junctions, bridges and
  tunnels (steps 2.2–2.4) slot in without a rewrite. Saved with a version number and a
  migration from the current save version (test it).
- Straight road drawing by dragging: snapping to road ends (6 m) and road sides, minimum
  length 8 m, live cost before release, money charged on release.
- Green/red hover preview (hatching + reason label) BEFORE any click, on the real
  Phase 1 terrain, with tests for green and red. Blocked cases this step: too short,
  through a building/scenery, not enough money, off the map, too steep (follow-terrain
  only for now).
- Roads lock the ground: use TerrainWorld.addRoadCell / roadCells so terrain tools
  refuse road cells. Extend window.__terra for road tests if useful.
- Every player-facing string is an i18n key in English with our own wording.

NOT IN THIS STEP: curves/height modes (2.2), junctions (2.3), bridges/tunnels (2.4),
bulldoze/undo/furniture (2.5), reference comparison and phase report (2.6).

CARRIED OVER (also in docs/PROGRESS.md):
- Owner questions in docs/reviews/phase-1-vs-reference.md are still open (more maps,
  Flood tool, auto contours, map "block" edges). Don't act on them; just remind me once.
- Terrain gaps for later: retaining-wall visuals, terrain LOD, brush colour per action,
  particles, sounds.
- Bug B-08 (top bar overflow under ~820 px) is Phase 0 HUD work; leave it.
- Browser tests: use E2E_PORT=4391 if 4173 is busy. ?quality=high for screenshots.
- DO NOT TOUCH the American Hometown building models (src/models/**, src/tools/model*,
  src/data/americanModels.json, model-preview.html, docs/specs/building-catalog.md,
  docs/specs/city-styles.md and the "Building models" parts of PROGRESS/ASSETS/DECISIONS).

RULES THAT NEVER CHANGE:
- English only until the MVP; leave the kept Sinhala/Tamil files alone.
- Never copy any existing game's name, logo, art, sprites, UI layout, text, sounds, code
  or data.
- Do NOT git commit or push until I confirm in chat. Ask each time. Stage files by name,
  never `git add -A` or `git add .`.

FINISHING STEP 2.1:
- Unit tests for every rule built in this step; one Playwright test that drags a straight
  road and one that shows the red preview over a house. Run lint, `tsc -b`, unit tests,
  browser tests and build; fix every console error.
- Set step 2.1 to "done" in docs/phases/phase-2.md; update docs/PROGRESS.md and
  docs/DECISIONS.md.
- Copy this file to docs/prompts/old/2026-MM-DD-phase-2-step-2.1.md, then rewrite
  docs/prompts/NEXT_SESSION_PROMPT.md as "continue Phase 2, step 2.2" in the same short
  shape (read only what that step needs; name the model from the step table).
- Reply: what was built (short bullets), tests run, what is next, and "The prompt for the
  next session is in docs/prompts/NEXT_SESSION_PROMPT.md."
- At step 2.6 only: reference comparison (docs/standards/REFERENCE_COMPARISON.md →
  docs/reviews/phase-2-vs-reference.md), specs marked "tested (Phase 2 slice)", the full
  "Phase 2 done" report, and a Phase 3 prompt.
```
