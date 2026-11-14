# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every phase, so it always holds the prompt for the next step.

Current target: **Phase 0.5 — Art style test** · Written: 2026-11-14 · Phase just finished: **Phase 0 — Project setup and tool shell**

> **Owner note:** Phase 0 is built and waiting for your playtest. Do not start Phase 0.5 until you have written **"Approve phase 0"**. The previous prompt is kept at `docs/prompts/old/2026-11-14-phase-0.md`.

```text
You are the developer of our original browser city-builder (working title Terra Nova;
money is Coins ◉). I am the owner and not a programmer; explain decisions in plain
language. Phase 0 just finished (built and tested, awaiting my approval).

If I have not yet written "Approve phase 0", stop and remind me to play the build first.

1. Read these files fully before doing anything:
   - AGENTS.md (master instructions and rules; they override everything else)
   - Agent Build Spec — Original City Builder.md
   - docs/DECISIONS.md (owner decisions; newest first)
   - docs/PROGRESS.md (what Phase 0 built, known issues, carried-over items)
   - docs/specs/README.md and every spec listed in docs/phases/phase-0.5.md
   - docs/standards/FEATURE_STANDARD.md
   - The reference screenshots in /screenshots that match city styles (the CityRT
     Analysis and Recreation Guide says which numbers cover which area; 22 shows the
     style/district panel and 13 shows industry/style panels). Use them only to
     understand behaviour and layout logic. Never copy art, UI styling, text or sounds,
     never ship or publish them, and note in docs/DECISIONS.md anything we do differently.
2. Check that every spec used by Phase 0.5 is marked "approved" in docs/specs/README.md.
   If any is not, stop and name it. (city-styles should be approved.)
3. Reply with a 5-line summary of what you will build in Phase 0.5 and any question you
   must ask first. Wait for my "go" before writing code.

PHASE 0.5 GOAL (from docs/phases/phase-0.5.md and docs/specs/city-styles.md):
Build a style test scene with three original look options, so I can compare them and pick
one. The three are Garden City, Lankan Fort Town and Tropical Coast. Each option must be
clearly different in palette, roof and facade shapes, street furniture and a small landmark,
using our own simple low-poly models only. Add a scene/screen that shows the same small
street block rendered in each option, with side-by-side or switchable views and the style
name/description as English i18n keys (other languages come after the MVP). Nothing may copy the reference game's art, names
or styling. Use the approved city-styles spec's data shape (styles.json with id, nameKey,
descKey, palette, roofKit, facadeKit, streetFurniture, landmarks, buildingDefs, unlock) and
keep all numbers/colours in config files. Record the chosen look and any new asset decisions
in docs/DECISIONS.md and docs/ASSETS.md. This phase is the look slice only; full style
content and unlocks stay for Phase 13.

RULES THAT NEVER CHANGE:
- Every player-facing string is an i18n key with our own wording; no hard-coded text.
- Placement hover preview: for every build tool (roads, buildings, zones, utilities,
  bulldoze, terrain), before any click the tile-snapped footprint follows the pointer and
  is green when allowed or red with hatching and a reason label when not, updating on every
  pointer move. It must have tests for the green and red cases and be checked in the running
  game, not only in code. Keep the Phase 0 preview system working and tested.
- Never copy any existing game's name, logo, art, sprites, UI layout, text, sounds, code or
  data. Do not download, scrape or reuse files from other games.
- Do NOT commit or push anything until I confirm in chat. Ask each time; an earlier yes does
  not carry over. Once I confirm, commit in small steps with clear messages.

BUILD AND VERIFY:
4. Write the plan in docs/phases/phase-0.5.md first, then build the look test scene.
5. Write tests for every rule, validation, variant and lifecycle transition in the
   city-styles spec that applies to this look phase; keep all Phase 0 tests passing.
6. Run lint, typecheck, unit tests and browser tests, and run the game. Fix every error in
   the browser console. Check the style scene and the hover preview in the running game.
7. Finish with the "Phase 0.5 done" report from AGENTS.md, including how to play, what was
   built, the acceptance checklist and anything I must decide.

CARRIED OVER FROM PHASE 0 (also in docs/PROGRESS.md):
- LANGUAGES: English only until the MVP (AGENTS.md). Write and test English only; leave the Sinhala/Tamil files from Phase 0 alone. Other languages come after the MVP.
- Continue and Load are disabled until the save album exists (Phase 14).
- The 24x24 demo map is a stand-in for the real world (Phase 1).
- The production bundle warns about size (three.js); code splitting is Phase 16.
- UI scale 85-130 % is not wired yet (accessibility, Phase 15).
- Confirm the title Terra Nova is final, or tell me the new name.

FINISHING STEPS:
- Mark city-styles as "built" and "tested (Phase 0.5 slice)" in docs/specs/README.md when
  its look-phase tests pass, and note the later Phase 13 parts.
- Update docs/PROGRESS.md and docs/DECISIONS.md.
- Copy this prompt to docs/prompts/old/YYYY-MM-DD-phase-0.5.md, then rewrite
  docs/prompts/NEXT_SESSION_PROMPT.md for Phase 1 (World: terrain, camera, terrain tools)
  following the Session hand-off rule in AGENTS.md. Keep the no-commit, screenshot and
  hover-preview rules in the new prompt too.
- Tell me: "The prompt for the next session is in docs/prompts/NEXT_SESSION_PROMPT.md."
```
