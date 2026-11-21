# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The
agent rewrites this file at the end of every phase, so it always holds the prompt for the next piece of work.

Current target: **Phase 7 — People and demand, WHOLE PHASE (P-7.1 to P-7.6)** · Written: 2026-11-18 · Just
finished: **Phase 7 approval and the spec reference check** (docs only; no game code yet) · Previous phase:
**Phase 6 (Services)**, built 2026-11-18, still waiting for the owner's play and approval.
The earlier one-piece prompt (P-7.1 only) is kept in `docs/prompts/old/2026-11-18-phase-7-p7.1-piece-prompt.md`.

**Mode:** WHOLE-PHASE MODE (AGENTS.md, owner rule 2026-11-18). Questions first, one list, then build every piece
without stopping, then one "Phase 7 done" report.

**Where things stand:** the owner approved `population-demand`, `land-value` and `progression` **as written** on
2026-11-18, so every answer they mark PROPOSED is an approved number. The plan is in `docs/phases/phase-7.md`
(six pieces) — its **piece split is the agent's proposal, not owner-signed**, so ask about it in the question list.
**No Phase 7 code has been written yet.**

> **Owner notes:**
> 1. **Commits: the owner says "yes" in chat, every time.** Never commit or push. Stage by name, never
>    `git add -A` / `git add .`, `.claude/` is never staged. At the end, list the suggested commits in order.
> 2. Run the browser suite with **`--workers=1`**; it serves `dist`, so rebuild first.
> 3. Every piece by a non-Claude builder adds a row to `docs/reviews/CLAUDE_TEST_QUEUE.md` in the same session and
>    is marked "unreviewed by Claude" in `docs/PROGRESS.md`.
> 4. **Open owner questions carried forward (put them in the question list):** the Approval stat on phone screens;
>    base 50 and the noise line (8, full 20); "debt/income > 3" as years or days; greyed or hidden policy rows; the
>    bank on the Overview; a red treasury in the top bar; ◉ 48.3 M by year 50; parking cutting a hospital's reach;
>    the crime, fire, sickness and death rates; the memorial-park bonus (2.5) and the park cap (12); whether parks
>    should touch approval; and the two REVIEW lines in `land-value.md` §6 (`{district}` does not exist before
>    Phase 13) and `population-demand.md` §10 (no weekly history thinning).
> 5. **Outbreak / zombie mode stays out of the MVP** (owner instruction 2026-11-17, DECISIONS).
> 6. In the final report, say in plain words what changed in the owner's city when people started having jobs, and
>    what the four bars are asking them to build.

```text
CLAUDE TEST QUEUE: every piece you finish (and every fix) adds a row to docs/reviews/CLAUDE_TEST_QUEUE.md
(rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for the WHOLE of **PHASE 7 (People and demand), P-7.1 to P-7.6** of our original browser
city-builder (Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain language, keep
replies short. Work under AGENTS.md: WHOLE-PHASE MODE, FREEBUFF HAND-OFF RULE, PLAY-TEST-FIX LOOP, DEFINITION OF DONE.

STEP A — READ (no code yet): AGENTS.md; *Agent Build Spec — Original City Builder.md* (section 11, Phase 7 row);
docs/phases/phase-7.md; docs/specs/population-demand.md, land-value.md, progression.md (all of each), buildings.md
(levels and wealth), map-layers.md, zoning.md; docs/specs/README.md; the newest sections of docs/DECISIONS.md
(2026-11-18 — Phase 7 approved is newest); the top of docs/PROGRESS.md; then the code the pieces touch:
src/engine/{buildings,approval,services,education,budget,crime,fire,zones}.ts, src/data/*.json,
src/ui/{GameScreen,LayersPanel,InspectorPanel}.tsx, src/render/CityScene.tsx, src/i18n/locales/en.json and src/save/**.

STEP B — STOP IF population-demand, land-value or progression is not marked approved. All three were approved on
2026-11-18, so this should pass; name any that is not.

STEP C — ASK EVERYTHING NOW, ONCE. Give me ONE numbered list of every open question for ALL six pieces. For each:
2-3 options, your recommended default, and one plain sentence on why it matters. Include: the piece split in
phase-7.md (I have not signed it); every PROPOSED or REVIEW line in the three specs; every carried-forward owner
question in the notes above; anything about save version 15, the look of levels and abandoned buildings, the HUD
bars on a phone, and the 50-year test ranges that you cannot settle from the specs. Then STOP and wait. Do not write
code until I answer. Keep to questions only I can settle; take the obvious default for the rest and list those in one
line so I can veto.

STEP D — RECORD AND PLAN. When I answer: write my answers into docs/DECISIONS.md and docs/phases/phase-7.md, give a
5-line plan, and treat my reply as the "go" for the whole phase.

STEP E — BUILD ALL SIX PIECES IN ORDER, without stopping to ask:
 - P-7.1 People, jobs and the four demand bars (per-building residents/workers/age/wealth/education; jobs matched by
   education within the 60-minute road commute via src/engine/services.ts roadDistances; the four bars from
   population-demand.md §2 replacing `demandFor` in place, numbers moved to balance.json → demand; offices 0 %
   without high-school coverage; homes never below 10 %; HUD bars with tooltips and trend arrows; Townsfolk panel;
   save version 15 only if per-building counters are stored, with a 14 → 15 migration test).
 - P-7.2 The land-value grid (src/engine/landValue.ts, balance.json → landValue, the Land Value layer, the band on
   the inspector; stack cap +40, park cap +12, memorial park 2.5 once; nothing saved).
 - P-7.3 Levels and decline (level 1–5 from the cell's band, wealth band, growth and decline, the abandoned state
   switching on crime.json's abandoned weight, fire.abandonedRisk and wrong-zone abandonment; the look of taller and
   boarded-up buildings).
 - P-7.4 Stages, unlocks and the celebration (progression.json, seven stages, `unlocked[]` that never re-locks,
   city card, celebration card, Tough thresholds × 1.25; every panel reads `unlocked[]`).
 - P-7.5 Chronicle, approval and the 50-year test (chronicle entries; land value and commute as approval
   components; population and bars in budget.economy.history; the 50-year sample extended).
 - P-7.6 Phase finish (every rule/variant/transition matched to a named test; docs/reviews/phase-7-vs-reference.md
   with every "below" row fixed; the three specs plus the buildings and map-layers slices marked tested).
 If a new blocking question appears mid-build: take your recommended default, log it in DECISIONS.md under "Assumed,
 owner to confirm", and carry on; never decide silently, never re-open an approved number.

RULES THAT MUST NOT BREAK: Sandbox free; every charge and refund through `world.treasury`; services never block
building; approval stays derived; simulation is never an undo step; the coverage solve keeps its farthest-first
rule; crime, fire, health, education, deathcare and parks keep their rules, layers and save blocks; the budget,
loans, policies, ladder and 50-year test stay green; no second demand formula anywhere; English only.

AFTER EVERY PIECE: tests for every rule, variant and transition it adds; a browser case at 1440 px and 375 px with an
empty console; lint, `npx tsc -b`, `npx vitest run`, the browser suite with `--workers=1`, `npm run build`; then
play it in the running game and fix every problem (PLAY-TEST-FIX LOOP) before starting the next piece. Write
docs/reviews/p-7.N-for-claude-review.md, the CLAUDE_TEST_QUEUE row, the "unreviewed by Claude" mark, and tick the row
in docs/phases/phase-7.md. If a failure survives 3 honest attempts, write what you tried into docs/reviews/ and carry
it as an open issue; do not hide it.

STEP F — FINISH with ONE "Phase 7 done" report in the AGENTS.md format (how to play it, what was built, the
acceptance checklist ticked or explained, a list of everything under "Assumed, owner to confirm", open issues), the
suggested commits in order (small, by piece; code and data first, docs after), and a rewritten
docs/prompts/NEXT_SESSION_PROMPT.md as the WHOLE-PHASE prompt for Phase 8 (copy this file to docs/prompts/old/ first).
Do NOT commit anything and do NOT start Phase 8: wait for my "yes" per commit and for "Approve phase 7".
```
