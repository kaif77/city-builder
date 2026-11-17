# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 6 — Services, piece P-6.2 (service buildings you can place, and the Services panel)** ·
Written: 2026-11-17 · Just finished: **P-6.1**, the service data and the shared coverage engine.

**Where things stand:** Phase 5 is approved, committed and closed. Phase 6's eight specs were approved on
2026-11-17 and its plan is `docs/phases/phase-6.md` (ten pieces). **P-6.1 is built** — `src/data/services.json`
(6 services, 27 cards) and `src/engine/services.ts` with 15 passing tests, no UI and save still version 8. Nothing
of P-6.2 exists yet.

> **Owner notes:**
> 1. One piece per session, in order. **P-6.1 is uncommitted** — if I say yes to it, commit it first (code and the
>    data file, then the docs; stage by name, never `git add -A` / `git add .`, `.claude/` never).
> 2. **Commits: I say "yes" in chat, every time.**
> 3. Run the browser suite with **`--workers=1`**. With the default five workers the Phase 1/2 canvas tests time out
>    on this machine. Stop a stale server on the port first.
> 4. Every piece or fix a non-Claude builder finishes adds a row to `docs/reviews/CLAUDE_TEST_QUEUE.md` in the same
>    session and is marked "unreviewed by Claude" in `docs/PROGRESS.md`.
> 5. **Open owner questions** (also in `docs/PROGRESS.md`): should the Approval stat show on phone screens? Are base
>    50 and the noise line (8, full 20) the right feel? "Debt/income > 3" as years or days? Greyed policy rows or
>    hidden? Bank on the Overview or its own tab? A red treasury in the top bar too? And the 50-year finding: a
>    built-out small city banks about 48 million coins by year 50 — raise upkeep in Phase 6 or wait for Phase 16?
> 6. **Outbreak / zombie mode stays out of the MVP** (owner instruction 2026-11-17, DECISIONS).

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md
(rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for PHASE 6 (Services), piece **P-6.2 service buildings you can place, and the Services panel**,
of our original browser city-builder (Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in
plain language, keep replies short. Work under AGENTS.md's FREEBUFF HAND-OFF RULE, PLAY-TEST-FIX LOOP and
DEFINITION OF DONE.

1. READ FIRST: AGENTS.md; docs/phases/phase-6.md (the plan's P-6.2 row and its "Save" section); docs/specs/
   services.md §2, §3, §5, §10, §20 and §21; the §19 tables' unlock numbers; the top three sections of
   docs/DECISIONS.md (P-6.1 is the newest); the top of docs/PROGRESS.md; then the code: src/engine/services.ts and
   src/data/services.json (what P-6.1 built — the records the panel will hold), src/engine/utilities.ts (how a
   utility building is placed, stored, saved and drawn, and how `solveUtilities` reports supply — the pattern to
   follow), src/ui/UtilityPanel.tsx and src/ui/PlacePanel.tsx (panel shapes and test ids), src/engine/world.ts,
   src/save/schema.ts and src/save/migrations.ts, src/save/saves.json, src/engine/budget.ts (`payUpkeep`,
   `fundingCosts`), src/engine/funding.ts, src/render/utilityMesh.ts and src/ui/GameScreen.tsx.

2. STOP if docs/specs/services.md is not "approved" (it is, 2026-11-17) or if the 50-year balance test fails on a
   clean checkout — report either and stop.

3. THIS SESSION BUILDS ONLY P-6.2:
   - **Service buildings become real world records.** `world.services` (the `ServiceRecord` shape P-6.1 defined),
     placed through the existing placement checks (water, slope, a blocker, the money, the population unlock, the
     red ladder of P-5.8), charged and refunded through `world.treasury`, one undo step, construction days from the
     data file, and the "needs a street beside it" note of `services.md` §3. They take part in the utility solve so
     `supplied` is real (power and water), and their upkeep is charged at the midnight close inside the existing
     `payUpkeep`/expenses path.
   - **Save version 9** with an 8 → 9 migration that seeds an empty `services` block: a Phase 5 save loads with no
     service buildings, and a test proves it. `servicesToSave`/`loadServices` drop junk rows rather than throwing.
   - **The Services panel (key C, or its bottom-bar button):** one tab per service, the cards from the data file with
     price, upkeep, capacity, reach and unlock, the city's count and coverage per service (from `serviceCoverage`),
     and a **Switch off / Switch on** button per placed building. The five "Not built yet" funding rows in the
     Budget panel light up for the services that now have buildings, and a service with none keeps saying so.
   - **Placement preview:** the green/red footprint with its reason follows the pointer for service cards, as every
     other tool does (AGENTS.md).
   - **English strings** for every new label and refusal, in `en.json`; every number stays in the data files.

4. RULES THAT MUST NOT BREAK: Sandbox stays free and unpoliced (service buildings are free there and the panel says
   so); every charge and refund through `world.treasury`; services never block building — a building with no road or
   no power keeps standing and simply covers nobody; approval stays derived; loans keep P-5.5, policies P-5.6, the
   budget panel and its charts P-5.7, the failure ladder P-5.8; every number in src/data/*.json; the 50-year balance
   test stays green; undo restores money and the building together.

5. FINISHING STEPS: a test for every rule above (place, refuse, charge, refund, undo, construction, the street note,
   power/water, switch off and on, the funding rows lighting up, the 8 → 9 migration and a junk save); a new
   `tests/e2e/phase6.spec.ts` with the panel's real flow (open C, place a park beside a street, see it cover the
   homes, switch it off and see the coverage go, check 1440 px and 375 px with an empty console); run lint,
   `npx tsc -b`, `npx vitest run`, `E2E_PORT=4391 npx playwright test tests/e2e/phase6.spec.ts --workers=1` and
   `npm run build`; play it at 1440 px and 375 px with an empty console; write docs/reviews/p-6.2-for-claude-review.md
   and the Claude test-queue row; update docs/PROGRESS.md as "unreviewed by Claude", docs/DECISIONS.md for every
   choice the spec leaves open, and docs/phases/phase-6.md's piece row. Then rewrite this file as the **P-6.3**
   prompt (equip extensions and the building inspector). Wait for my "yes" before committing anything.
```
