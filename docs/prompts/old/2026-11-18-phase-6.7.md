# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 6 — Services, piece P-6.7 (education)** ·
Written: 2026-11-18 · Just finished: **P-6.6**, health and illness.

**Where things stand:** Phase 5 is approved and closed. Phase 6's specs are approved (2026-11-17) and
`docs/phases/phase-6.md` holds the ten-piece plan. **P-6.1 to P-6.6 are built and uncommitted**: the service data
file and coverage engine; real service buildings, the Services panel and save version 9; the inspector, buyable
extensions and live parking; the crime grid, police coverage and the Police layer with save version 10; fire — risk
rolls, spreading fires, engines, ruins, flames, the Firefighters layer — with save version 11; then illness,
clinics and hospitals, the seven uncovered days, the Health layer and save version **12**. Nothing of P-6.7 exists
yet: schools cover people through the shared solve and nothing more — no levels, no pupils, no terms, no graduation,
no library bonus and no Education layer.

> **Owner notes:**
> 1. One piece per session, in order. **P-6.1 to P-6.6 are uncommitted** — if I say yes, commit them first
>    (code and data, then the docs; stage by name, never `git add -A` / `git add .`, `.claude/` never).
> 2. **Commits: I say "yes" in chat, every time.**
> 3. Run the browser suite with **`--workers=1`**. With the default five workers the Phase 1/2 canvas tests time out
>    on this machine. Stop a stale server on the port first.
> 4. Every piece or fix a non-Claude builder finishes adds a row to `docs/reviews/CLAUDE_TEST_QUEUE.md` in the same
>    session and is marked "unreviewed by Claude" in `docs/PROGRESS.md`.
> 5. **Open owner questions** (also in `docs/PROGRESS.md`): should the Approval stat show on phone screens? Are base
>    50 and the noise line (8, full 20) the right feel? "Debt/income > 3" as years or days? Greyed policy rows or
>    hidden? Bank on the Overview or its own tab? A red treasury in the top bar too? And the 50-year finding: a
>    built-out small city banks about 48 million coins by year 50 — raise upkeep in Phase 6 or wait for Phase 16?
>    From P-6.3: should parking really cut a hospital's reach by 10 % before visitor cars exist? From P-6.4: are the
>    crime weights and the 85 % police cut right? From P-6.5: is ~10–11 fires a week at 3,000 buildings right, should
>    a ruin stand for a while, should the 8 m spread reach a diagonal neighbour? From P-6.6: are the sickness
>    numbers right, and should a clinic's "patients a day" count patients rather than the people its reach covers?
> 6. **Outbreak / zombie mode stays out of the MVP** (owner instruction 2026-11-17, DECISIONS).
> 7. Worth telling me in plain words when you finish: how long a child takes to get through school, what a missing
>    primary school actually costs the city, and whether offices really start appearing once people are educated.

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md
(rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for PHASE 6 (Services), piece **P-6.7 education**, of our original browser city-builder
(Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain language, keep replies short.
Work under AGENTS.md's FREEBUFF HAND-OFF RULE, PLAY-TEST-FIX LOOP and DEFINITION OF DONE.

1. READ FIRST: AGENTS.md; docs/phases/phase-6.md (the P-6.7 row and "Rules to test"); docs/specs/education.md
   (every aspect; §2, §4, §9, §10, §17 and §19-§21 matter most); docs/specs/services.md §2, §7 and §20 (the shared
   coverage rules this piece must reuse); docs/specs/population-demand.md (demand and residents), docs/specs/
   buildings.md §2 (job matching and offices); docs/specs/map-layers.md (the layer format); the newest sections of
   docs/DECISIONS.md (P-6.6 is newest); the top of docs/PROGRESS.md; then the code: src/engine/health.ts and
   src/engine/fire.ts (the two newest per-day engines, and the shape P-6.7 should follow), src/engine/services.ts
   (`cityCoverage`, `coveredBy`, `placesOf`, capacity and reach modes — note the foot mode schools use),
   src/engine/buildings.ts (`demandFor`, the Phase 3 demand stand-in this piece feeds), src/engine/layers.ts +
   src/data/layers.json + src/ui/LayersPanel.tsx (a layer with a build shortcut: crime, fire and health all have
   one), src/ui/GameScreen.tsx (the day tick, the toast with its Show focus, the `__terra*` test hooks), the save
   files (version 12) and src/i18n/locales/en.json.

2. STOP if docs/specs/education.md is not "approved" (it is, 2026-11-17) or if the 50-year balance test fails on a
   clean checkout — report either and stop.

3. THIS SESSION BUILDS ONLY P-6.7:
   - **School levels and pupils per building** (education.md §2): every home's children and adults need a place at
     their level — kindergarten, primary, high school, university — and each building carries its pupil counts.
   - **The shared solve covers them**: foot reach for schools, road reach for the library and the university, the
     §19 capacities already in `services.json` (600 / 1,700 / 1,500 / 30,000 / 2,400), and the university locked
     below 6,000 residents with `msg.lock.population`.
   - **Terms and graduation** (§2 and §20): a covered pupil finishes a term and moves up one level (a school year,
     two for a university — PROPOSED in the data as `education.json` or `balance.json`, your call, recorded in
     DECISIONS); no primary school means high-school children wait, never skip (§4); over capacity leaves the
     farthest pupils uncovered.
   - **What education changes**: office demand and job matching (§2 and §7), the library's +10 % term speed, and a
     small approval lift for an educated city — but never a stored approval number.
   - **The Education layer** (map-layers.md): headline, legend, one plain sentence, colour plus hatching, the worst
     streets pinned, and a "Build education…" shortcut that opens Services on its education tab.
   - Tough: terms × 1.5 (§9). Sandbox keeps its free, demand-for-everything rule.
   - English strings for every new label, legend step, message and layer sentence in en.json.

4. RULES THAT MUST NOT BREAK: Sandbox free, unpoliced, fire-free and sickness-free; every charge and refund through
   `world.treasury`; services never block building; approval stays derived; the switch stays a setting with no undo
   step; pupils and terms are simulation, never undo steps; loans, policies, the budget panel, the failure ladder and
   the 50-year test keep their rules; every balance number in `src/data/*.json`; the coverage solve keeps its
   farthest-first rule and its tests green; crime, fire and health keep their own rules and their save blocks; save
   version 13 if the pupil counts need a block (a version 12 save must load with nobody enrolled), otherwise stay
   at 12.

5. FINISHING STEPS: a test for every rule above (the §17 list: pupils served up to capacity per variant; no primary
   school means high-school pupils stay 0; a term graduates a pupil up one level; the university locked below 6,000;
   the library speeds terms by 10 %; over-capacity uncovers the farthest; Tough × 1.5; Sandbox; the layer's numbers
   and shortcut; a save round-trip with pupil counts); extend tests/e2e/phase6.spec.ts with the real flow (build a
   primary school through the Education layer's own button, watch pupils enrol, run a term and see one graduate up,
   open the layer and read the numbers), at 1440 px and 375 px with an empty console; run lint, `npx tsc -b`,
   `npx vitest run`, `E2E_PORT=4391 npx playwright test tests/e2e/phase6.spec.ts --workers=1` and `npm run build`;
   play it at 1440 px and 375 px with an empty console and look at the screenshots; write
   docs/reviews/p-6.7-for-claude-review.md and the Claude test-queue row; update docs/PROGRESS.md as "unreviewed by
   Claude", docs/DECISIONS.md for every choice the specs leave open, and docs/phases/phase-6.md's piece row. Then
   rewrite this file as the **P-6.8** prompt (deathcare). Wait for my "yes" before committing anything.
```
