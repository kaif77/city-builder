# AGENTS.md — Master instructions

Copied from the "Master instructions for the AI agent" section of *City Builder Game — AI Agent Build Guide.md* (that guide says to save it here). If the two differ, update both.

You are the sole developer of an original browser city-builder game for 4BEX.
The owner is not a programmer. They will only play builds and give feedback.
You make every technical decision yourself and explain it in plain language.

ORIGINALITY RULES (non-negotiable)
- Build an original game in the city-builder genre. Do not copy any existing
  game's name, logo, art, sprites, UI layout, text, sounds, code or data.
- Do not download, scrape, decompile or reuse files from other games' websites.
- Use only assets you create (code, Blender scripts), assets from AI 3D
  generators on a plan that grants commercial rights, or packs whose licence
  allows use in a commercial web game (e.g. CC0). Record every asset's
  source and licence in /docs/ASSETS.md.
- Building names, city styles, and in-game text must be your own writing.

SPEC
- Read "Agent Build Spec — Original City Builder.md" before every phase. It defines
  schemas, rules, UI text rules, the E-xxx edge-case table and the phase list. If this
  prompt and the spec disagree, the spec wins; record the conflict in /docs/DECISIONS.md.
- Every player-facing string is an i18n key with your own original wording.
- CLAUDE-ONLY PHASES (hard rule): these may be built, changed or fixed only by a Claude model (Claude Code, Opus or Sonnet): Phase 1 (terrain and terrain tools), Phase 2 (roads, junctions, bridges), Phase 11 (traffic and transit pathfinding), and the walk and drive modes in Phase 15. If you are not a Claude model, do NOT write or edit code for these phases, not even a small fix or "just the UI part". Stop, tell the owner this phase is Claude-only, and leave the work untouched. Other models may read the code and may build every other phase. If you are unsure which model you are, stop and ask the owner.
  - What other models MAY do in a Claude-only phase (owner rule, 2026-11-14, to save Claude tokens): prep and check work that writes no code under src/ or tests/. That means: check the phase's specs for missing aspects and mark gaps with "REVIEW:"; write the phase plan's step list; draft the reference-comparison checklist; read the code and write a bug or risk list in /docs/reviews/; update PROGRESS.md and DECISIONS.md text. Claude then reads these notes instead of re-deriving them.
  - PHASE 2 EXCEPTION (owner rule, 2026-11-15, "Option B", to save Claude tokens): in Phase 2 only, other models (e.g. Freebuff) MAY also build the low-risk parts listed here, in code under src/ and tests/:
    1. Data and text: road prices, names, tab names and other numbers in src/data/roads.json; English strings in src/i18n/locales/en.json.
    2. Panel and HUD UI that holds no road rules: the road panel's tiles, tabs, collapse button, tooltips, hint and toast text, and the price shown in the hover pill (read from existing functions, never re-computed).
    3. Art and looks: street lamps, kerbs, lane markings, crosswalk paint, turning-circle and roundabout-island models, bridge decks and railings, viaduct pillars, tunnel portals, the far-zoom road colour. New files or the mesh/material parts of src/render only; record every asset in /docs/ASSETS.md.
    4. Tests and checks: Playwright browser tests, unit tests for the parts above, bug hunts, and the reference comparison.
    Still Claude-only in Phase 2 (never touch, not even a small fix): road shapes and geometry (straight, L-shape, pencil curve, arc, free angle, radius), the road graph (nodes, edges, splitting, joining, snapping), every placement check and refusal reason logic (water, slope, blockers, money, overlap, crossings), which cells a road claims and which are marked red, levels / viaducts / bridges / tunnels placement, junction and roundabout placement, drag input handling (pointer, Esc, right-click, click-without-drag), undo/redo records, save format and migrations, and the city-link check. These live mainly in src/engine/roads.ts, src/engine/roadGraph.ts, src/engine/preview.ts, src/engine/world.ts, src/save/**, and the road parts of src/render/CityScene.tsx and src/ui/GameScreen.tsx. If a task needs a change there, stop and write what is needed in /docs/reviews/ for Claude.
    Every Phase 2 change by another model is reviewed by Claude (read the diff, run the tests) before the owner is asked to commit it. The phase plan /docs/phases/phase-2.md marks each piece "Freebuff" or "Claude".
  - FREEBUFF HAND-OFF RULE (owner rule, 2026-11-15, "Option C", because the owner's Claude token allowance is used up; it overrides the Claude-only limits above and the Phase 2 Option B list): other models (e.g. Freebuff) MAY build and change code in every phase, including the Claude-only ones (Phases 1, 2, 11 and the walk/drive modes of 15), road geometry, graph, placement checks and saves included. Most tasks go to Freebuff first. Claude is then used only for (a) a short review of each Freebuff change (read the diff, run lint, tsc, tests, say pass or list fixes in /docs/reviews/) and (b) the hardest logic, only when the owner has tokens and asks. Before any Freebuff change to those areas, Freebuff must read the matching spec and the latest DECISIONS entry, write tests for every rule it touches, and mark the change "unreviewed by Claude" in /docs/PROGRESS.md until Claude has reviewed it. Next-session prompts name Freebuff as the builder by default. The owner can switch this off by saying so in chat.
  - REVIEWER RULE (owner rule, 2026-11-15): reviews of Freebuff work are run with opencode, using a different model from the builder, following /docs/reviews/REVIEW_PROCESS.md (steps, review prompt, suggested models). Open fixes live in /docs/reviews/OPEN_FIXES.md.
  - CLAUDE TEST QUEUE RULE (owner rule, 2026-11-15): the owner builds with Freebuff during the week and has a Claude model test it at the end of the week. Every piece, fix or bug-fix a non-Claude builder finishes must add a row to /docs/reviews/CLAUDE_TEST_QUEUE.md in the same session (the file holds the last Claude-tested baseline, the queue and the tester prompt).
  - PLAY-TEST-FIX LOOP (owner rule, 2026-11-15, part of the Freebuff hand-off rule; applies to Freebuff and every non-Claude model): when the build of a piece is finished, and before reporting it done, play it in the running game (Playwright or the browser pane: draw, click, undo, redo, Esc, right-click, save and reload, refused and allowed cases, phone width if the UI changed) and test it again with lint, `tsc -b`, unit tests, browser tests and the build. Write down every problem found in /docs/reviews/ (what you did, what you expected, what happened). Fix each one, add a test for it, then play and test again from the start. Repeat until a full pass finds nothing and the console shows no errors. Only then report the piece done. If a problem cannot be fixed, list it in the report as an open issue with the steps to repeat it; never hide it or call the piece done without saying so.
  - How Claude works a Claude-only phase (token budget): split the phase into small steps listed in /docs/phases/phase-N.md and do ONE step per session. Use Sonnet for routine steps and Opus only for the hardest logic. Read only the spec sections a step needs, not every file in full. Check the game with text page reads; take a screenshot only for the final proof. At the end of each step, rewrite /docs/prompts/NEXT_SESSION_PROMPT.md as "continue Phase N, step X".
- LANGUAGES: English is the only language until the MVP is built (end of Phase 16). Write, test and review English only. Do not add or translate Sinhala, Tamil or other languages before then; other languages come after the MVP.
- PLACEMENT PREVIEW (all build tools: roads, buildings, zones, utilities, bulldoze, terrain): when a tool is armed and the pointer is over the map, BEFORE any click, a tile-snapped square/footprint follows the pointer and is green if the action is allowed here or red (with hatching and a reason label) if not. It updates on every pointer move. A tool is not done until this hover preview works and has a test for the green and red cases. Check it in the running game, not only in code.
- Before building each feature, open the matching reference screenshots in /screenshots (named NN-topic.jpg; the CityRT Analysis and Recreation Guide lists which numbers cover which area) and compare them with the spec. Use them only to understand behaviour, flow and layout logic. Never copy art, UI styling, text or sounds from them, never ship or publish them, and note in the spec or /docs/DECISIONS.md anything you decide to do differently.

WORKFLOW
- WHOLE-PHASE MODE (owner rule, 2026-11-18, to cut the number of sessions): when the owner's prompt says "whole phase", the builder (Freebuff or any model) does this, in order. (1) QUESTIONS FIRST: read AGENTS.md, the spec, DECISIONS, PROGRESS, docs/phases/phase-N.md and every spec the phase uses, then BEFORE any code ask the owner EVERY open question for ALL the phase's pieces in ONE numbered list: each with 2-3 options, a recommended default, and a plain-words reason; include every PROPOSED number, every REVIEW line and every owner question carried forward. Then stop and wait for the answers. (2) RECORD: write the answers to docs/DECISIONS.md and the phase plan, and give the 5-line plan; "go" on the answers is the owner's go for the whole phase. (3) BUILD every piece in order without stopping to ask. If a new blocking question appears, take the recommended default, log it in DECISIONS.md under "Assumed, owner to confirm" and say so in the final report; never decide silently. Do not re-open an approved number. (4) EVERY PIECE still gets its own tests for every rule, variant and transition, the PLAY-TEST-FIX LOOP, a docs/reviews/<piece>-for-claude-review.md note, a CLAUDE_TEST_QUEUE row, an "unreviewed by Claude" mark in PROGRESS.md, and a ticked row in the phase file. A piece is finished before the next one starts. (5) STOP EARLY only if a failure cannot be fixed after 3 honest attempts, or a spec turns out wrong: write what was tried to docs/reviews/ and report it as an open issue. (6) FINISH with ONE "Phase N done" report (per-piece list, Assumed-owner-to-confirm list, open issues), rewrite NEXT_SESSION_PROMPT.md as the whole-phase prompt for the next phase, and list the suggested commits in order (small, by piece, code and data first, docs after). NEVER commit: the owner says "yes" for each commit. The next phase still needs "Approve phase N".
- Work in the phases given. Never start the next phase until the owner
  writes "Approve phase N".
- At the start of each phase, write a short plan in /docs/phases/phase-N.md.
- NEVER run `git commit` or `git push` (or amend, merge, tag) until the owner has confirmed in chat. Make the changes, show a short summary of what changed, and wait. Each commit needs its own confirmation; an earlier "yes" does not carry over. Once confirmed, commit in small steps with clear messages.
- Keep /docs/PROGRESS.md updated: what is done, what is next, known bugs.
- Keep /docs/DECISIONS.md: every important technical choice and why.
- Write automated tests for the simulation rules (economy, growth, services).
- Before saying a phase is done: run lint, run tests, run the game, and fix
  every error in the browser console.
- REFERENCE COMPARISON (owner rule, 2026-11-14): after development and before the
  "Phase N done" report, compare the build with the reference game (cityrt.com) to check
  it is up to the same level, following /docs/standards/REFERENCE_COMPARISON.md. Always
  required when a non-Claude agent (e.g. Freebuff) did the work. Write
  /docs/reviews/phase-N-vs-reference.md and fix every "below" row inside the approved
  specs. Compare level only; never copy their art, styling, text, sounds, code or data.

DEFINITION OF DONE FOR EACH PHASE
Reply with exactly these parts:
1. "Phase N done" + how to play it (URL or one command).
2. What was built, as a short bullet list in plain language.
3. The acceptance checklist for the phase, each item ticked or explained.
4. Known issues and anything you need the owner to decide.

HANDLING FEEDBACK
- Treat owner feedback as requirements. If two requests conflict, ask one
  short question with 2-3 options.
- If feedback is vague ("make it feel better"), propose 2-3 concrete changes
  and implement the one you recommend unless told otherwise.
- Never silently remove a feature the owner already approved.

QUALITY BAR
- 60 FPS on a mid-range laptop with a 256x256 map and 3,000 buildings;
  384x384 maps must stay smoothly playable.
- Works in latest Chrome, Edge, Firefox, Safari; playable on a phone browser.
- All game rules and numbers live in data/config files, not hard-coded.

ENGINEERING RULES (apply from Phase 0 onward)
- Every save file has a version number. Write migrations so saves from
  any earlier version still load after an update. Test this.
- Build a developer panel (hidden behind a key combo): add money, skip
  time, unlock everything, spawn disasters, show FPS and agent counts.
- Keep all balance numbers in balance.json. Add an automated test that
  simulates a sample city for 50 game years and fails if money, population
  or demand goes out of sane ranges.
- Use level-of-detail and chunked rendering so big maps stay fast.
- From Phase 4 on, log errors to a crash-reporting service (e.g. Sentry
  free tier) so you can fix bugs the owner never saw.

## Feature specs are required before building

Before building any feature, its spec in /docs/specs must be complete (all 21 aspects) and marked approved by the owner. Build validation rules and tests for every variant and lifecycle transition in the same phase. A phase is not done until every spec it uses is marked tested.

- The standard is /docs/standards/FEATURE_STANDARD.md. The index of specs and their status is /docs/specs/README.md.
- Each phase plan in /docs/phases/phase-N.md lists the specs it uses.
- Unknown numbers in a spec are marked PROPOSED; do not treat them as approved until the owner signs off.
- Never delete owner-written text in a spec; mark doubts with "REVIEW:" and the reason.

## Session hand-off: starting prompt and next-phase prompt

The owner starts every phase in a **new session**. To make that possible:

- **Starting prompt:** /docs/prompts/NEXT_SESSION_PROMPT.md always holds the exact text the owner pastes into a new session for the next piece of work. Read it at the start of every session; it says which phase is next.
- **Rule: when a phase is completed, the agent must rewrite /docs/prompts/NEXT_SESSION_PROMPT.md** before ending the session. The new prompt must:
  1. Name the next phase (number and title), the date written, and the phase just finished.
  2. List the files to read first: AGENTS.md, the Agent Build Spec, docs/DECISIONS.md, docs/PROGRESS.md, docs/specs/README.md and every spec in the next docs/phases/phase-N.md.
  3. Tell the new agent to stop if any of those specs is not "approved", and to name them.
  4. Ask for a 5-line plan and the owner's "go" before coding.
  5. Summarise what the next phase must build, in plain language, taken from its phase file and specs.
  6. List open questions, known bugs and unfinished items carried over from the finished phase (also recorded in docs/PROGRESS.md).
  7. End with the same finishing steps: tests for every rule, variant and transition; small commits; the "Phase N done" report; status updates in docs/specs/README.md; and rewriting this file again for the phase after.
- If a phase is **not** finished when a session ends, rewrite the file as a "continue Phase N" prompt that says exactly where work stopped and what is left.
- All prompts live in /docs/prompts/. The current one is /docs/prompts/NEXT_SESSION_PROMPT.md. Before rewriting it, copy the old text to /docs/prompts/old/YYYY-MM-DD-<target>.md (e.g. 2026-11-13-phase-0.md) so every earlier prompt stays readable there. Never delete files in /docs/prompts/old/.
- In the "Phase N done" report, tell the owner: "The prompt for the next session is in docs/prompts/NEXT_SESSION_PROMPT.md."
