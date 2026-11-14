# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every phase, so it always holds the prompt for the next step.

Current target: **Phase 1 — World: terrain, maps, camera** · Written: 2026-11-14 · Phase just finished: **Phase 0.5 — Art style test**

> **Owner note:** Phase 0.5 is approved on 2026-11-14. Later the same day the owner made **American Hometown** the main look (Tropical Coast, Garden City and Lankan Fort Town stay as extras). The previous prompt is kept at `docs/prompts/old/2026-11-14-phase-0.5.md`.

> **Also done on 2026-11-14 (ahead of Phase 13, owner's request):** all 40 MVP American Hometown buildings were built in code by the agent (`src/models/american`, list in `src/data/americanModels.json`, review page `/model-preview.html`). All 40 are owner-approved. They are not in the game yet.

```text
You are the developer of our original browser city-builder (title Terra Nova; money is
Coins ◉). I am the owner and not a programmer; explain decisions in plain language.
Phase 0.5 is approved and the title is final. The main look is now American Hometown
(owner, 2026-11-14); the other three looks stay as extras. Design new content for
American Hometown only.

1. Read these files fully before doing anything:
   - AGENTS.md (master instructions and rules; they override everything else)
   - Agent Build Spec — Original City Builder.md
   - docs/DECISIONS.md (owner decisions; newest first)
   - docs/PROGRESS.md (what Phase 0.5 built, known issues, carried-over items)
   - docs/specs/README.md and every spec listed in docs/phases/phase-1.md:
     docs/specs/terrain.md, docs/specs/maps-new-city.md, docs/specs/hud-toolbar.md
   - docs/standards/FEATURE_STANDARD.md
   - The reference screenshots in /screenshots that match terrain, maps and camera
     (the CityRT Analysis and Recreation Guide says which numbers cover which area;
     16 shows terrain tools, 41 the map picker, 90-91 terrain blocking and cost).
     Use them only to understand behaviour, flow and layout logic. Never copy art,
     UI styling, text or sounds, never ship or publish them, and note in
     docs/DECISIONS.md anything we do differently.
2. Check that every spec used by Phase 1 is marked "approved" in docs/specs/README.md.
   If any is not, stop and name it.
3. Reply with a 5-line summary of what you will build in Phase 1 and any question you
   must ask first. Wait for my "go" before writing code.

PHASE 1 GOAL (from docs/phases/phase-1.md and its specs):
Build the real world the city will stand on. Replace the 24x24 Phase 0 demo map with a
height grid, ground types and water at the approved map sizes (128 / 256 / 384 cells,
8 m per cell). Add the New City wizard: pick a map, then city name, style pen, mode,
start year and size, then Start; ship the four original maps (Green Valley, Tea Slopes,
Coral Bay, Twin Lakes) with their own names and descriptions. Add the terrain tools
(raise, lower, level, smooth, slope, flat lot, pond/lake, canal, fill water, beach,
hill/mountain, erosion) with brush size and strength, live cost labels, money limits,
and the blocked cases and exact messages from terrain.md. Keep the camera controls,
day/night and HUD working; the tool, panel and Esc rules stay the same.

RULES THAT NEVER CHANGE:
- Every player-facing string is an i18n key with our own wording; no hard-coded text.
  English only until the MVP; leave the kept Sinhala/Tamil files alone.
- Placement hover preview: for every build tool (roads, buildings, zones, utilities,
  bulldoze, terrain), before any click the tile-snapped footprint follows the pointer and
  is green when allowed or red with hatching and a reason label when not, updating on every
  pointer move. It must have tests for the green and red cases and be checked in the running
  game, not only in code. Keep the Phase 0/0.5 preview system working and tested, and apply
  it to every new terrain tool.
- Never copy any existing game's name, logo, art, sprites, UI layout, text, sounds, code or
  data. Do not download, scrape or reuse files from other games.
- Do NOT commit or push anything until I confirm in chat. Ask each time; an earlier yes does
  not carry over. Once I confirm, commit in small steps with clear messages.

BUILD AND VERIFY:
4. Write the plan in docs/phases/phase-1.md first, then build the world, wizard and tools.
5. Write tests for every rule, validation, variant and lifecycle transition in the
   terrain, maps-new-city and hud-toolbar specs that this phase builds; keep all existing
   tests passing. Test terrain cost, blocked cases, brush variants, map/size variants,
   start/new-city lifecycle and the green/red preview for terrain.
6. Run lint, typecheck, unit tests and browser tests, and run the game. Fix every error in
   the browser console. Check the terrain tools and the hover preview in the running game.
7. Finish with the "Phase 1 done" report from AGENTS.md, including how to play, what was
   built, the acceptance checklist and anything I must decide.

CARRIED OVER FROM PHASE 0.5 (also in docs/PROGRESS.md):
- The main look is American Hometown (style id `american-hometown`, owner 2026-11-14).
  Garden City, Lankan Fort Town and Tropical Coast stay as extras with no new content.
  Use American Hometown as the default style going forward.
- The style test is a look slice: the full style catalogue, district brush and unlock ladder
  stay for Phase 13. Do not extend it in Phase 1.
- The 24x24 demo map is a stand-in; Phase 1 replaces it with the real world.
- Continue and Load are disabled until the save album exists (Phase 14).
- The production bundle warns about size (three.js); code splitting is Phase 16.
- UI scale 85-130 % is not wired yet (accessibility, Phase 15).
- Title Terra Nova is final (owner, 2026-11-14).

FINISHING STEPS:
- Mark terrain, maps-new-city and hud-toolbar "built" and "tested (Phase 1 slice)" in
  docs/specs/README.md when their Phase 1 tests pass, and note anything left for later phases.
- Update docs/PROGRESS.md, docs/DECISIONS.md and docs/ASSETS.md (record any new map or
  terrain assets and their licence).
- Copy this prompt to docs/prompts/old/YYYY-MM-DD-phase-1.md, then rewrite
  docs/prompts/NEXT_SESSION_PROMPT.md for Phase 2 (Roads, bridges, junctions) following the
  Session hand-off rule in AGENTS.md. Keep the no-commit, screenshot and hover-preview rules
  in the new prompt too.
- Tell me: "The prompt for the next session is in docs/prompts/NEXT_SESSION_PROMPT.md."
```
