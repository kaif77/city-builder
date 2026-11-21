# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 6 — Services, piece P-6.10 (phase finish)** ·
Written: 2026-11-18 · Just finished: **P-6.9**, parks.

**Where things stand:** Phase 5 is approved and closed. Phase 6's specs are approved (2026-11-17) and
`docs/phases/phase-6.md` holds the ten-piece plan. **P-6.1 to P-6.7 are committed; P-6.8 and P-6.9 are
built and uncommitted**: service data and the coverage engine; service buildings and the Services panel
(save v9); extensions and the inspector; police and the crime grid (v10); fire, ruins and the Firefighters
layer (v11); health and the Health layer (v12); education, terms and the Education layer (v13); deathcare,
plots and the memorial park (**v14**); and parks — the eleven items, the capped land-value bonus, the area
generator, the memorial park and the **Parks layer**. Phase 6's features are all in; what is left is the
phase finish.

> **Owner notes:**
> 1. One piece per session, in order. **P-6.8 and P-6.9 are uncommitted** — if I say yes, commit them
>    first, code and data then docs, one pair of commits per piece (stage by name, never `git add -A` or
>    `git add .`, `.claude/` never).
> 2. **Commits: I say "yes" in chat, every time.**
> 3. Run the browser suite with **`--workers=1`**, and note that the suite builds `dist` first: a run
>    started while a build is in flight can serve a stale page.
> 4. Every piece or fix a non-Claude builder finishes adds a row to `docs/reviews/CLAUDE_TEST_QUEUE.md` in
>    the same session and is marked "unreviewed by Claude" in `docs/PROGRESS.md`.
> 5. **Open owner questions** (also in `docs/PROGRESS.md`): the Approval stat on phone screens; base 50 and
>    the noise line (8, full 20); "debt/income > 3" as years or days; greyed or hidden policy rows; the bank
>    on the Overview; a red treasury in the top bar; the 48-million-by-year-50 finding; parking cutting a
>    hospital's reach; the crime weights; the fire rates; the sickness rates; the death rate (0.8 %, now
>    approved); the memorial park bonus (2.5) and the land-value cap (12).
> 6. **Outbreak / zombie mode stays out of the MVP** (owner instruction 2026-11-17, DECISIONS).
> 7. Worth telling me in plain words when you finish: whether Phase 6 is really finished (every spec's
>    rule has a test or an honest exception), what the 50-year city looks like now that services exist,
>    and what Phase 7 adds to what we already have.

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md
(rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for PHASE 6 (Services), piece **P-6.10 phase finish**, of our original browser city-builder
(Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain language, keep replies short.
Work under AGENTS.md's FREEBUFF HAND-OFF RULE, PLAY-TEST-FIX LOOP and DEFINITION OF DONE.

1. READ FIRST: AGENTS.md; docs/phases/phase-6.md (all ten piece rows and "Rules to test"); every Phase 6 spec in
   docs/specs (services, crime, fire, health, education, deathcare, parks, plus what they point at); docs/specs/README.md;
   the newest sections of docs/DECISIONS.md (P-6.9 is newest); the top of docs/PROGRESS.md; docs/reviews/ and the
   Claude test queue for what is still unreviewed; then the code the pieces added: src/engine/{services,crime,fire,
   health,education,deathcare,parks,approval,layers}.ts and their tests, src/save/**, src/ui/**, tests/e2e/phase6.spec.ts,
   and src/data/*.json.

2. STOP if any Phase 6 spec is not "approved", or if the 50-year balance test fails on a clean checkout — report
   either and stop.

3. THIS SESSION IS THE PHASE FINISH — no new features unless a rule is genuinely missing and small:
   - **Walk the "Rules to test" list** in docs/phases/phase-6.md row by row against the tests that exist. For every
     row, name the test that covers it. Where a row has no test, write the smallest test that proves it. Where the
     rule is honestly out of scope (art, Phase 7's land-value grid, a layer the spec does not list), say so in the
     report instead of inventing it.
   - **The 50-year balance test** must run with services in the sample and stay green: check the money, the debt and
     the city it produces, and report the numbers in plain words (this is the check the owner has asked about before).
   - **Write docs/reviews/phase-6-vs-reference.md**: spec by spec, what was built, what was deliberately deferred and
     to which phase, with the test that proves each rule. This is the document Claude reviews the phase against.
   - **Mark every Phase 6 spec "tested"** in docs/specs/README.md only where the tests really cover its §17 list; leave
     the rest honest.
   - **The "Phase 6 done" report** in docs/PROGRESS.md: what the phase added, the save versions (9 → 14), the layers
     (Crime, Firefighters, Health, Education, Parks), the open questions, and what is left for Phase 7.
   - Then **rewrite this file as the Phase 7 opening prompt** (read docs/phases/phase-7.md and its specs first).

4. RULES THAT MUST NOT BREAK: Sandbox free; every charge and refund through `world.treasury`; services never block
   building; approval stays derived; switches stay settings with no undo; coverage is simulation, never an undo step;
   loans, policies, the budget panel, the failure ladder and the 50-year test keep their rules; every balance number
   in `src/data/*.json`; the coverage solve keeps its farthest-first rule; crime, fire, health, education and deathcare
   keep their own rules and save blocks; save version 14 must load (no migration unless something is genuinely stored,
   and then version 15 with a note).

5. FINISHING STEPS: run lint, `npx tsc -b`, `npx vitest run`, `E2E_PORT=4391 npx playwright test
   tests/e2e/phase6.spec.ts --workers=1` and `npm run build`; play the finished phase at 1440 px and 375 px with an
   empty console and look at the screenshots; add the Claude test-queue row for the phase finish; update
   docs/PROGRESS.md, docs/DECISIONS.md for anything the finish decides, and docs/phases/phase-6.md's row. Wait for my
   "yes" before committing anything.
```
