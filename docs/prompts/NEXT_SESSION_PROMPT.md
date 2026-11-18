# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 6 — Services, piece P-6.8 (deathcare)** ·
Written: 2026-11-18 · Just finished: **P-6.7**, education.

**Where things stand:** Phase 5 is approved and closed. Phase 6's specs are approved (2026-11-17) and
`docs/phases/phase-6.md` holds the ten-piece plan. **P-6.1 to P-6.7 are built and uncommitted**:
service data and the coverage engine; service buildings and the Services panel (save v9); extensions and
the inspector; police and the crime grid (v10); fire, ruins and the Firefighters layer (v11); health and
the Health layer (v12); and now **education** — four school levels, pupils per home, terms, graduation,
the library's 10 %, the university lock, office demand, the Education layer and **save version 13**.

> **Owner notes:**
> 1. One piece per session, in order. **P-6.1 to P-6.7 are uncommitted** — if I say yes, commit them
>    first (code and data, then the docs; stage by name, never `git add -A` / `git add .`, `.claude/` never).
> 2. **Commits: I say "yes" in chat, every time.**
> 3. Run the browser suite with **`--workers=1`**. With the default five workers the Phase 1/2 canvas tests
>    time out on this machine. Stop a stale server on the port first.
> 4. Every piece or fix a non-Claude builder finishes adds a row to `docs/reviews/CLAUDE_TEST_QUEUE.md` in the
>    same session and is marked "unreviewed by Claude" in `docs/PROGRESS.md`.
> 5. **Open owner questions** (also in `docs/PROGRESS.md`): should the Approval stat show on phone screens? Are
>    base 50 and the noise line (8, full 20) the right feel? "Debt/income > 3" as years or days? Greyed policy
>    rows or hidden? Bank on the Overview or its own tab? A red treasury in the top bar too? The 50-year
>    finding (a built-out small city banks about 48 million coins by year 50 — raise upkeep in Phase 6 or wait
>    for Phase 16?). From P-6.3: should parking really cut a hospital's reach by 10 % before visitor cars exist?
>    From P-6.4: are the crime weights and the 85 % police cut right? From P-6.5: is ~10–11 fires a week at
>    3,000 buildings right, should a ruin stand for a while, should the 8 m spread reach a diagonal neighbour?
>    From P-6.6: are the sickness numbers right, and should a clinic's "patients a day" count patients rather
>    than the people its reach covers? From P-6.7 (owner settled 2026-11-18): `pupilShare` 0.5 is approved and terms are 30 game days (60 for university). Still open: every pupil starting at
>    kindergarten (so a university-only city waits three terms), and the +4 approval / +50 % office caps.
> 6. **Outbreak / zombie mode stays out of the MVP** (owner instruction 2026-11-17, DECISIONS).
> 7. Worth telling me in plain words when you finish: what a street with no school costs the city, and how
>    much a cemetery costs a small city (a full school run is now about four months of game days).

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md
(rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for PHASE 6 (Services), piece **P-6.8 deathcare**, of our original browser city-builder
(Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain language, keep replies short.
Work under AGENTS.md's FREEBUFF HAND-OFF RULE, PLAY-TEST-FIX LOOP and DEFINITION OF DONE.

1. READ FIRST: AGENTS.md; docs/phases/phase-6.md (the P-6.8 row and "Rules to test"); docs/specs/deathcare.md
   (every aspect; §2, §3, §4, §10, §17 and §19-§21 matter most); docs/specs/services.md §2, §7 and §20 (the
   shared coverage rules this piece must reuse); docs/specs/population-demand.md (deaths and residents);
   docs/specs/health.md (the newest per-day engine and the shape P-6.8 should follow); docs/specs/map-layers.md;
   the newest sections of docs/DECISIONS.md (P-6.7 is newest); the top of docs/PROGRESS.md; then the code:
   src/engine/education.ts and src/engine/health.ts (the two newest per-day engines), src/engine/services.ts
   (`cityCoverage`, `coveredBy`, capacity and reach modes), src/engine/approval.ts (where deathcare's −15
   happiness and land value must land, derived and never stored), src/engine/layers.ts + src/data/layers.json,
   src/ui/GameScreen.tsx (the day tick, the toast with Show, the `__terra*` test hooks), the Services panel and
   the save files (version 13) and src/i18n/locales/en.json. Check deathcare.md §19's own numbers against
   src/data/services.json (there is already a deathcare service row and its buildings from P-6.1/P-6.2).

2. STOP if docs/specs/deathcare.md is not "approved" (it is, 2026-11-17) or if the 50-year balance test fails on
   a clean checkout — report either and stop.

3. THIS SESSION BUILDS ONLY P-6.8:
   - **Deaths** from `population.deathRate` on the day tick, in an aggregate way (no individual citizens):
     deaths per year spread over the days, announced respectfully.
   - **Plots and cremations**: the cemetery holds 3,000 plots and the crematorium handles 40 a day (§19), both
     already in src/data/services.json; a plot is used when a death is collected, and a full cemetery stops
     accepting (lifecycle Open → Full → Closed).
   - **Collection by road** through the shared coverage solve (a hearse, no separate network), and **three days
     uncollected costs 15 happiness** (§2 and §17).
   - **The flat-ground rule** for cemeteries: slope ≤ 8 %, refused with `msg.deathcare.flat` (§3). This is the
     one placement check P-6.1's generic `maxSlopePercent` does not cover — read planServicePlacement before
     deciding where it lives.
   - **A closed cemetery becomes a memorial park** with the land-value bonus (§4 and §21), and the cemetery itself
     costs a little land value nearby (§7) — but no stored approval number and no land-value grid before Phase 7:
     record in DECISIONS how you read it.
   - English strings for every label, state, message and layer sentence in en.json.
   - A Deathcare layer only if map-layers.md gives it one; otherwise say so and leave the layer list alone.

4. RULES THAT MUST NOT BREAK: Sandbox free, unpoliced, fire-free and sickness-free; every charge and refund through
   `world.treasury`; services never block building; approval stays derived; the switch stays a setting with no undo
   step; deaths and plots are simulation, never undo steps; loans, policies, the budget panel, the failure ladder
   and the 50-year test keep their rules; every balance number in `src/data/*.json`; the coverage solve keeps its
   farthest-first rule and its tests green; crime, fire, health and education keep their own rules and save blocks;
   save version 14 if the plots and the deaths need a block (a version 13 save must load with no deaths waiting and
   its cemeteries empty), otherwise stay at 13.

5. FINISHING STEPS: a test for every rule above (§17: 3 uncollected days −15; a full cemetery stops accepting; a
   closed one gives the park bonus; a cemetery on a slope over 8 % is refused; capacity per variant; Sandbox;
   a save round-trip with plots), extend tests/e2e/phase6.spec.ts with the real flow (build a cemetery through
   the Services panel, let people pass away, collect them by road, watch the plots fill and the happiness line),
   at 1440 px and 375 px with an empty console; run lint, `npx tsc -b`, `npx vitest run`,
   `E2E_PORT=4391 npx playwright test tests/e2e/phase6.spec.ts --workers=1` and `npm run build`; play it at
   1440 px and 375 px with an empty console and look at the screenshots; write
   docs/reviews/p-6.8-for-claude-review.md and the Claude test-queue row; update docs/PROGRESS.md as "unreviewed by
   Claude", docs/DECISIONS.md for every choice the specs leave open, and docs/phases/phase-6.md's piece row. Then
   rewrite this file as the **P-6.9** prompt (parks). Wait for my "yes" before committing anything.
```
