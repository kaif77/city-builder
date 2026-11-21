# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The
agent rewrites this file at the end of every piece, so it always holds the prompt for the next piece of work.

Current target: **Phase 7, piece P-7.2 — the land-value grid** · Written: 2026-11-18 · Just finished: **P-7.1
people, jobs and the four demand bars** (built, unreviewed by Claude, uncommitted) · Previous phase: **Phase 6
(Services)**, built 2026-11-18, still waiting for the owner's play and approval.
The whole-phase prompt this replaced is kept in `docs/prompts/old/2026-11-18-phase-7-whole-phase.md`.

**Where things stand:** the owner approved `population-demand`, `land-value` and `progression` **as written** on
2026-11-18, so every answer they mark PROPOSED is an approved number. The owner then said **"go" on P-7.1 only**; the
six-piece split in `docs/phases/phase-7.md` is the agent's proposal and is **not owner-signed**. P-7.1 is built and
green; P-7.2 is the next piece in that plan.

> **Owner notes:**
> 1. **Commits: the owner says "yes" in chat, every time.** Never commit or push on your own. Stage by name, never
>    `git add -A` / `git add .`; `.claude/` is never staged. At the end, list the suggested commits in order.
> 2. Run the browser suite with **`--workers=1`**; it serves `dist`, so `npm run build` first.
> 3. A non-Claude builder adds a row to `docs/reviews/CLAUDE_TEST_QUEUE.md` in the same session and marks the work
>    "unreviewed by Claude" in `docs/PROGRESS.md`.
> 4. **Outbreak / zombie mode stays out of the MVP** (owner instruction 2026-11-17, DECISIONS).
> 5. The owner is not a programmer: explain in plain words what the player sees change.

```text
CLAUDE TEST QUEUE: every piece you finish (and every fix) adds a row to docs/reviews/CLAUDE_TEST_QUEUE.md
(rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for **PHASE 7, PIECE P-7.2 — the land-value grid** of our original browser city-builder
(Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain language, keep replies short.
Work under AGENTS.md. One piece this session, not the whole phase.

STEP A — READ (no code yet): AGENTS.md; docs/phases/phase-7.md (the P-7.2 row, the approved numbers, and what the
phase must not rebuild); docs/specs/land-value.md (all of it — §2, §4, §6, §8, §10, §17, §19 and the two REVIEW
lines matter most); docs/specs/parks.md §19-§21 and services.md §2 (the coverage rules the grid reuses);
docs/specs/pollution.md and crime.md (the two grids it reads); docs/specs/map-layers.md (the layer format);
docs/specs/buildings.md §19 (the bands a building's level will read); the newest sections of docs/DECISIONS.md
(2026-11-18 — P-7.1 is newest); the top of docs/PROGRESS.md; docs/reviews/p-7.1-for-claude-review.md; then the code:
src/engine/{population,services,parks,crime,utilities,approval,layers}.ts, src/engine/layers.ts + src/data/layers.json,
src/render/layerMesh.ts, src/ui/{GameScreen,LayersPanel,InspectorPanel}.tsx, src/data/balance.json, en.json, src/save/**.

STEP B — STOP if land-value is not marked approved. It was approved on 2026-11-18, so this should pass; name it if not.

STEP C — BUILD P-7.2 (the plan's row, nothing more):
 - New src/engine/landValue.ts: one 0-100 value per cell, from a new balance.json → landValue block. Plus: park
   coverage through the existing Phase 6 solve, each park card's own value, never more than +12 from park sources to
   one cell; a memorial park 2.5 once (DECISIONS 2026-11-18 — P-6.9 #4), never the cemetery's −5 and never parks' 2.5
   plus deathcare's +5; trees and fields within 32 m (balance.json → parks.decorRadiusMeters); water views; service
   coverage (police, health, education, parks); decorations +5 (the decoration system is Phase 13 — take the data row
   and a zero for now); minus pollution (the Phase 4 air/noise grids), garbage, crime (the P-6.4 grid), highways
   within 32 m, and abandoned buildings (none exist until P-7.3, so read the state and expect zero); a stack cap of
   +40; recomputed once a day, with the previous grid kept if the solve throws.
 - The **Land value layer** joins the existing layer list (src/data/layers.json, layers.ts, LayersPanel) with a
   headline, a legend, one sentence and pins, in the shape every other layer already uses.
 - The band (0–39 modest, 40–69 middle, 70–85 upscale, 86–100 elite) on the inspector for the building under it.
 - **Wire P-7.1's wealth band to the real grid:** src/engine/population.ts currently reads land value 0, so every home
   is modest (DECISIONS 2026-11-18 — P-7.1 #6). Read the home's own cell instead; the tax multiplier stays as the
   budget already applies it.
 - **Nothing is saved.** The grid is derived, so there is no save version change; the wealth band, the layer and the
   inspector all read the one grid.

RULES THAT MUST NOT BREAK: the coverage solve keeps its farthest-first rule and its rules; parks keep their numbers
(the cap 12, the memorial 2.5, the 32 m decoration radius are approved); approval stays derived; crime, pollution,
garbage and fire keep their grids and save blocks; services never block building; Sandbox free; simulation is never an
undo step; no second copy of a park, pollution, crime or coverage rule — read the existing engines; English only.
If a blocking question appears: take your recommended default, log it in DECISIONS.md under "Assumed, owner to
confirm", and carry on. Never re-open an approved number.

TESTS: one per rule and per §17 row — the bands and their boundaries, park value with the +12 cap, memorial 2.5
exactly once, trees and fields at 31 m vs 33 m, water view, service coverage, decorations, highway within 32 m,
pollution and crime reducing the value, garbage reducing it, the +40 stack cap, a negative total never below 0 and
above 100 never above 100, no NaN on an empty city, the daily recompute and the kept grid on failure, and the wealth
band following the grid. Update src/engine/population.test.ts where the modest-everywhere assumption is pinned.

THEN: a browser case at 1440 px and 375 px with an empty console (the layer opens, the legend shows, the band reads on
the inspector); `npm run lint`, `npx tsc -b`, `npx vitest run`, `npm run build`, the browser suite with `--workers=1`
after rebuilding; play it in the running game and fix what you find (PLAY-TEST-FIX LOOP). Write
docs/reviews/p-7.2-for-claude-review.md, add the CLAUDE_TEST_QUEUE row, mark the work "unreviewed by Claude" in
docs/PROGRESS.md, add the DECISIONS entry, tick the P-7.2 row and mark P-7.3 NEXT in docs/phases/phase-7.md, update the
docs/specs/README.md row, and rewrite docs/prompts/NEXT_SESSION_PROMPT.md for P-7.3 (copy this file into
docs/prompts/old/ first).

FINISH with a short report in the AGENTS.md format: how to play it, what was built, what the checks said (and honestly
what was not checked), the doubts for Claude, and the suggested commits in order. Do NOT commit: wait for my "yes".
Do NOT start P-7.3.
```
