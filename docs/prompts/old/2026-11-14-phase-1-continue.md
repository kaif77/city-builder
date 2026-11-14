# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every phase, so it always holds the prompt for the next step.

Current target: **CONTINUE Phase 1 — World: terrain, maps, camera** · Written: 2026-11-14 · Phase just finished: **Phase 0.5 — Art style test** (Phase 1 paused mid-way)

> **Owner note:** the previous session ran out of credits mid-phase. The original Phase 1 start prompt is kept at `docs/prompts/old/2026-11-14-phase-1-start.md`. The American Hometown building models were finished and committed in a separate Claude session; this prompt tells the Phase 1 agent to leave that work alone. Progress re-checked 2026-11-14: Phase 1 state unchanged (24 type errors, 8 failing tests, no UI yet).

> **Also done on 2026-11-14 (ahead of Phase 13, owner's request):** all 40 MVP American Hometown buildings were built in code by the agent (`src/models/american`, list in `src/data/americanModels.json`, review page `/model-preview.html`). All 40 are owner-approved. They are not in the game yet — Phase 1 work is unchanged. Nothing from this work is committed yet.

```text
CLAUDE-ONLY CHECK: Phase 1 (terrain) is a Claude-only phase (AGENTS.md, CLAUDE-ONLY
PHASES). If you are not a Claude model, stop now and tell me; do not write any code.

You are CONTINUING Phase 1 — World: terrain, maps, camera — of our original browser
city-builder (Terra Nova; money is Coins ◉). I am the owner and not a programmer;
explain in plain language. The previous session stopped mid-phase. No Phase 1 code is committed yet.

1. Read fully first: AGENTS.md, "Agent Build Spec — Original City Builder.md",
   docs/DECISIONS.md, docs/PROGRESS.md (the "Phase 1 — IN PROGRESS" section says exactly
   where work stopped), docs/specs/README.md, docs/phases/phase-1.md (plan + "Progress"),
   docs/specs/terrain.md, docs/specs/maps-new-city.md, docs/specs/hud-toolbar.md,
   docs/standards/FEATURE_STANDARD.md. Check those three specs are "approved"; if not, stop.
   Reference screenshots in /screenshots (16 terrain tools, 41 map picker, 90-91 terrain
   blocking and cost): behaviour and layout only, never copy art, styling, text or sounds.

2. Read the uncommitted Phase 1 code before changing anything (`git status`):
   src/data/terrain.json, maps.json, modes.json, balance.json (terrain section),
   src/engine/world.ts, mapGen.ts, mapWorker.ts, mapBuilder.ts, terrainTools.ts,
   terrainEditor.ts, wizard.ts, preview.ts, commands.ts.

DO NOT TOUCH (the building models were built and committed in a separate Claude session;
they are NOT part of Phase 1):
   - src/models/**  (American Hometown building models and src/models/kit.ts)
   - src/tools/modelFit.ts, modelFit.test.ts, modelPreview.ts
   - src/data/americanModels.json, model-preview.html
   - docs/specs/building-catalog.md, docs/specs/city-styles.md, and the "Building models"
     / American Hometown parts of PROGRESS.md, ASSETS.md and DECISIONS.md
   Do not edit, fix, delete, move or reformat these. Do not place these buildings in the
   game; that is later work (Phase 13). If any model test breaks, tell me; do not fix it.
   In shared files (en.json, balance.json, styles.css, docs), only add or change your own
   Phase 1 parts and never rewrite the whole file.

3. Reply with a 5-line plan for what is left and wait for my "go" before coding.

STATE WHEN THE LAST SESSION STOPPED:
- Done: Phase 1 plan steps 1 (data) and 2-3 (world engine, map generator, terrain tools)
  as code; wizard logic in wizard.ts. None of it has tests or shows up in the game yet.
- Building models: done and committed (c1597ed). Unrelated to Phase 1; leave them alone.
- Phase 1 code is NOT committed yet (untracked/modified files listed in step 2).
- Broken: `npx tsc -b --noEmit` has 24 type errors (mapGen, terrainEditor, preview,
  preview.test, CityScene, GameScreen) because the UI still uses the 24x24 DemoWorld while
  preview.ts now expects TerrainWorld. 7 tests fail in src/engine/preview.test.ts and 1 in
  src/i18n/i18n.test.ts ("has no empty translation values"). The other 359 tests pass;
  keep them passing.

WHAT IS LEFT, in order:
 a. Fix the type errors and failing tests; move GameScreen and CityScene to TerrainWorld.
 b. Unit tests: world, map generator (every map x size 128/256/384, same seed = same map),
    every terrain tool (cost, brush sizes/strength, soft/hard edge, every blocked case and
    message from terrain.md, one stroke = one undo with exact refund, Hill/Mountain locked
    below 500 residents except Sandbox), wizard validation and lifecycle.
 c. New City wizard screen (3 steps: map, city details, start) and loading screen with
    staged text and tips, opened from the title screen. Default style American Hometown.
 d. Rendering: chunked heightmap meshes with ground colours, water, low-poly trees,
    original scenery buildings (simple placeholder shapes are fine; do NOT use the
    src/models buildings), elevation view, camera kept above terrain, Home to centre.
 e. Terrain tool panel with brush size and strength and a live cost label, plus the
    green/red hover preview (hatching + reason label) on every terrain tool, before any click.
 f. HUD: city name, year, money (∞ in Sandbox), population, approval. Tool/panel/Esc rules
    unchanged.
 g. Browser tests (wizard, each terrain tool panel, green and red preview, a real
    raise/lower stroke). Run lint, `tsc -b`, unit tests, browser tests and build; run the
    game and fix every browser console error.
 h. REFERENCE COMPARISON (owner rule; do this after a-g, before the done report). Follow
    docs/standards/REFERENCE_COMPARISON.md: compare our New City wizard, map picker,
    terrain tools (cost labels, blocked messages, brush, preview, undo), water, terrain
    look, camera and HUD with the reference game cityrt.com, using /screenshots (16, 41,
    90-91 and the CityRT guide's terrain/camera sections) and, if you have a browser, by
    playing cityrt.com to watch behaviour. Write docs/reviews/phase-1-vs-reference.md
    (feature | reference | ours | below/equal/above | fix), with screenshots of OUR game in
    docs/reviews/img/. Fix every "below" row that is inside the approved specs, then
    re-check; anything else becomes a question for me. Compare LEVEL only: never download,
    scrape or copy their art, styling, text, sounds, code or data.

RULES THAT NEVER CHANGE:
- Every player-facing string is an i18n key with our own wording. English only until the
  MVP; leave the kept Sinhala/Tamil files alone.
- Placement hover preview on every build tool, green/red, tested and checked in the
  running game.
- Never copy any existing game's name, logo, art, sprites, UI layout, text, sounds, code or
  data. Do not download, scrape or reuse files from other games.
- Do NOT git commit or push until I confirm in chat. Ask each time. When I confirm, commit
  only Phase 1 files (stage them by name, never `git add -A` or `git add .`), in small
  steps; never commit the building-model files or docs listed above.

FINISHING STEPS:
- Mark terrain, maps-new-city and hud-toolbar "tested (Phase 1 slice)" in
  docs/specs/README.md once their tests pass.
- Update docs/PROGRESS.md (replace the "IN PROGRESS" section), DECISIONS.md, ASSETS.md.
- Copy this prompt to docs/prompts/old/, then rewrite docs/prompts/NEXT_SESSION_PROMPT.md
  for Phase 2 (Roads, bridges, junctions; also Claude-only), or as "continue Phase 1" with
  exactly where you stopped if you run out of time.
- Finish with the "Phase 1 done" report from AGENTS.md, including a short summary of the
  reference comparison (rows equal/above, what you fixed, what is still below and why),
  and tell me: "The prompt for the next session is in docs/prompts/NEXT_SESSION_PROMPT.md."
- Keep step h (reference comparison) in the Phase 2 prompt you write.
```
