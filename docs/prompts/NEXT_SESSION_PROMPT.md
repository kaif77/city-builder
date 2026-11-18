# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 7 — People and demand** · Written: 2026-11-18 · Just finished: **Phase 6 (Services)**, all ten pieces.

**Where things stand:** Phase 5 is approved and closed. **Phase 6 is built and marked tested** (P-6.1 to
P-6.10; save versions 9 → 14; five service layers; services, parks, deathcare, education, health, fire and
police all with tests), but **the owner has not yet played it and approved it**. Its done report is at the
top of `docs/PROGRESS.md` and its reference comparison in `docs/reviews/phase-6-vs-reference.md`.

> **Owner notes:**
> 1. **Phase 7 cannot start until you approve three draft specs**: `population-demand.md`, `land-value.md`
>    and `progression.md` (all 21 aspects, currently draft). Tell the owner this in one line and stop.
> 2. Work one piece per session. **Commits: the owner says "yes" in chat, every time**, code and data then
>    docs, staged by name — never `git add -A` / `git add .`, and `.claude/` is never staged.
> 3. Run the browser suite with **`--workers=1`**; it serves `dist`, so rebuild before a run.
> 4. Every piece or fix by a non-Claude builder adds a row to `docs/reviews/CLAUDE_TEST_QUEUE.md` in the same
>    session and is marked "unreviewed by Claude" in `docs/PROGRESS.md`.
> 5. **Open owner questions:** the Approval stat on phone screens; base 50 and the noise line (8, full 20);
>    "debt/income > 3" as years or days; greyed or hidden policy rows; the bank on the Overview; a red treasury
>    in the top bar; **◉ 48.3 M by year 50** (now measured with services); parking cutting a hospital's reach;
>    the crime, fire and sickness rates; the death rate (0.8 %, approved); the memorial-park bonus (2.5) and the
>    land-value cap (12); whether parks should touch approval.
> 6. **Outbreak / zombie mode stays out of the MVP** (owner instruction 2026-11-17, DECISIONS).
> 7. Worth telling the owner in plain words: what land value now does to a street, why some homes level up and
>    others do not, and whether the 50-year city still makes sense once levels and unlocks are in.

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md
(rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for **PHASE 7 (People and demand)** of our original browser city-builder (Terra Nova; money is
Coins ◉). I am the owner and not a programmer; explain in plain language, keep replies short. Work under AGENTS.md's
FREEBUFF HAND-OFF RULE, PLAY-TEST-FIX LOOP and DEFINITION OF DONE.

1. READ FIRST: AGENTS.md; *Agent Build Spec — Original City Builder.md* (section 11, Phase 7 row); docs/phases/phase-7.md;
   docs/specs/population-demand.md, land-value.md, progression.md, buildings.md (rules this phase adds), map-layers.md;
   docs/specs/README.md; the newest sections of docs/DECISIONS.md (P-6.9 is newest); the top of docs/PROGRESS.md (the
   Phase 6 done report and its open questions); docs/reviews/phase-6-vs-reference.md; then the code they touch:
   src/engine/{buildings,demand?,approval,parks,services,layers}.ts, src/data/{balance,buildings,zones,layers}.json,
   src/ui/{GameScreen,InspectorPanel,LayersPanel}.tsx and the save files (version 14).

2. STOP if any of **population-demand**, **land-value** or **progression** is not marked approved — name the ones that
   are not and ask the owner to approve them. Do not start Phase 7 without them. (buildings.md and map-layers.md are
   already approved and tested; Phase 7 adds the level/decline and land-value rules their own text defers here.)

3. ASK FOR THE GO: reply with a 5-line plan (one line per work block) and wait for the owner's "go" before writing code.

4. PHASE 7 BUILDS: households and jobs as the population model; the education effect on demand; demand bars for homes,
   shops, offices and industry; **a real land-value grid** (reading the park and closed-cemetery numbers that already
   exist — never credit the memorial park's +5 twice); building **levels and decline**; the **unlock/stage ladder**;
   and the city chronicle. Keep everything in src/data/*.json and record every choice in DECISIONS.

5. RULES THAT MUST NOT BREAK: Sandbox free; every charge and refund through `world.treasury`; services never block
   building; approval stays derived; switches stay settings with no undo; simulation is never an undo step; loans,
   policies, the budget panel, the failure ladder and the 50-year test keep their rules (extend that test with levels
   and land value); the coverage solve keeps its farthest-first rule; crime, fire, health, education, deathcare and
   parks keep their own rules, layers and save blocks; save version 15 only if Phase 7 genuinely stores something new,
   with a migration and a test that a version 14 city loads.

6. FINISHING STEPS: a test for every rule, variant row and lifecycle transition the specs add (and the levels, land
   value and unlock rows in `buildings.md`, `land-value.md`, `progression.md` and `population-demand.md`); extend
   tests/e2e/phase6.spec.ts or add tests/e2e/phase7.spec.ts with the real flows at 1440 px and 375 px and an empty
   console; run lint, `npx tsc -b`, `npx vitest run`, the browser suite with `--workers=1`, and `npm run build`; play
   it at both widths and look at the screenshots; write docs/reviews/p-7.N-for-claude-review.md and the Claude
   test-queue row; update docs/PROGRESS.md ("unreviewed by Claude"), docs/DECISIONS.md, docs/phases/phase-7.md's row
   and docs/specs/README.md. Then rewrite this file as the next P-7.N prompt. Wait for the owner's "yes" before
   committing anything.
```
