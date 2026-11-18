# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 6 — Services, piece P-6.6 (health)** ·
Written: 2026-11-18 · Just finished: **P-6.5**, fire and firefighting.

**Where things stand:** Phase 5 is approved and closed. Phase 6's specs are approved (2026-11-17) and
`docs/phases/phase-6.md` holds the ten-piece plan. **P-6.1 to P-6.5 are built and uncommitted**: the service data
file and coverage engine; real service buildings, the Services panel and save version 9; the inspector, buyable
extensions and live parking; the crime grid, police coverage and the Police layer with save version 10; then fire —
risk rolls, spreading fires, engines by road time, ruins, flames, the alert with Show and the Firefighters layer,
with save version **11**. Nothing of P-6.6 exists yet: no sickness, no clinic or hospital doing anything but
covering people, no Health layer and no doctors' queues.

> **Owner notes:**
> 1. One piece per session, in order. **P-6.1 to P-6.5 are uncommitted** — if I say yes, commit them first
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
>    crime weights and the 85 % police cut the right feel, and should a station that is still being built hold crime
>    down? From P-6.5: is ~10–11 fires a week at 3,000 buildings right, should a ruin stand for a while instead of
>    clearing its plot at once, and should the 8 m spread reach a diagonal neighbour?
> 6. **Outbreak / zombie mode stays out of the MVP** (owner instruction 2026-11-17, DECISIONS).
> 7. Worth telling me in plain words when you finish: how quickly a city gets sick without a clinic, what 7 uncovered
>    days cost me in people, and how much a hospital changes it.

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md
(rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for PHASE 6 (Services), piece **P-6.6 health**, of our original browser city-builder (Terra Nova;
money is Coins ◉). I am the owner and not a programmer; explain in plain language, keep replies short. Work under
AGENTS.md's FREEBUFF HAND-OFF RULE, PLAY-TEST-FIX LOOP and DEFINITION OF DONE.

1. READ FIRST: AGENTS.md; docs/phases/phase-6.md (the P-6.6 row and "Rules to test"); docs/specs/health.md (every
   aspect; §2, §4, §9, §10, §17 and §19-§20 matter most); docs/specs/services.md §2, §7 and §20 (the shared coverage
   rules this piece must reuse); docs/specs/pollution.md and docs/specs/water.md (where the sickness inputs come
   from: smog, dirty water, and the garbage already in garbage.json); docs/specs/approval.md (the health component);
   docs/specs/deathcare.md §21 (why health and deathcare stay separate); the newest sections of docs/DECISIONS.md
   (P-6.5 is newest); the top of docs/PROGRESS.md; then the code: src/engine/crime.ts and src/engine/fire.ts (the two
   newest per-day engines — P-6.6 must look like them), src/engine/services.ts (`cityCoverage`, `coveredBy`,
   `placesOf`, the capacity and road-time rules), src/engine/approval.ts (how a component lands and how the gripe
   list is built), src/engine/buildings.ts (residents, move-in, what removes one), src/data/balance.json (where the
   sickness numbers go), src/engine/utilities.ts (`pollutionGrids`, `dirtyWaterMetres`), src/engine/layers.ts +
   src/data/layers.json + src/ui/LayersPanel.tsx (a layer with a build shortcut: crime and fire both have one),
   src/ui/GameScreen.tsx (the day tick, the toast with its Show focus), the save files (version 11) and
   src/i18n/locales/en.json.

2. STOP if docs/specs/health.md is not "approved" (it is, 2026-11-17) or if the 50-year balance test fails on a
   clean checkout — report either and stop.

3. THIS SESSION BUILDS ONLY P-6.6:
   - **Sickness per building** (health.md §2): a rate from smog, dirty water, the building's age and the garbage
     piling up, with every number in `balance.json → health`, Tough × 1.3 (§9), and no sickness at all in Sandbox.
   - **Clinics and hospitals** (the §19 variants, already in `services.json`): coverage by road through the shared
     solve, capacity in patients a day, the hospital locked below 4,000 residents.
   - **The 7 uncovered days** (§2): a building whose sick residents no health building covers loses 10 % of them
     after seven days of it, and the city says so once per building, not every day.
   - **Epidemics** (§4): dirty water in the area makes sickness × 3 until the water is clean again.
   - **Health as an approval component** (approval.md): a real charge with its own gripe, never a stored number.
   - **The Health layer** (map-layers.md): headline, legend, one plain sentence, colour plus hatching, pins on the
     worst sick buildings, and a "Build health…" shortcut that opens Services on its health tab (reuse P-6.4's and
     P-6.5's `buildTab`/`buildLabelKey`).
   - **The doctors' queue line** (§6): the "Long lines at the doctor's" post when a health building's load is at its
     limit — one toast, with Show, the way a fire announces itself.
   - English strings for every new label, gripe, legend step and message in en.json.

4. RULES THAT MUST NOT BREAK: Sandbox stays free, unpoliced, fire-free and sickness-free; every charge and refund
   through `world.treasury`; services never block building; approval stays derived; the switch stays a setting with
   no undo step; illness is simulation, never an undo step; loans, policies, the budget panel, the failure ladder and
   the 50-year test keep their rules; every balance number in `src/data/*.json`; the coverage solve keeps its
   farthest-first rule and its tests green; crime keeps its 7-day pace and fire keeps its douse and ruin rules;
   save version 12 if the sick counts need a block (a version 11 save must load with nobody sick), otherwise stay
   at 11.

5. FINISHING STEPS: a test for every rule above (the §17 list: capacity and reach per variant; dirty water × 3;
   seven uncovered days and 10 % leave; the hospital locked below 4,000; the approval cap and gripe; Tough × 1.3;
   Sandbox clean; the layer's numbers and shortcut; a save round-trip with sick counts); extend
   tests/e2e/phase6.spec.ts with the real flow (build a clinic through the Health layer's own button, dirty the
   water or stack the garbage, watch sickness and the approval charge, open the Health layer and see the numbers
   fall once the clinic covers the street), at 1440 px and 375 px with an empty console; run lint, `npx tsc -b`,
   `npx vitest run`, `E2E_PORT=4391 npx playwright test tests/e2e/phase6.spec.ts --workers=1` and `npm run build`;
   play it at 1440 px and 375 px with an empty console and look at the screenshots; write
   docs/reviews/p-6.6-for-claude-review.md and the Claude test-queue row; update docs/PROGRESS.md as "unreviewed by
   Claude", docs/DECISIONS.md for every choice the specs leave open, and docs/phases/phase-6.md's piece row. Then
   rewrite this file as the **P-6.7** prompt (education). Wait for my "yes" before committing anything.
```
