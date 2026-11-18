# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 6 — Services, piece P-6.4 (police and crime)** ·
Written: 2026-11-17 · Just finished: **P-6.3**, equip extensions and the building inspector.

**Where things stand:** Phase 5 is approved and closed. Phase 6's specs are approved (2026-11-17) and
`docs/phases/phase-6.md` holds the ten-piece plan. **P-6.1, P-6.2 and P-6.3 are built and uncommitted**: the service
data file and coverage engine, real service buildings with the Services panel and save version **9**, then the
inspector, buyable extensions and live parking. Nothing of P-6.4 exists yet: there is no crime grid, no crime
approval component and no police layer.

> **Owner notes:**
> 1. One piece per session, in order. **P-6.1, P-6.2 and P-6.3 are uncommitted** — if I say yes, commit them first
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
>    New from P-6.3: should parking really cut a hospital's reach by 10 % before visitor cars exist?
> 6. **Outbreak / zombie mode stays out of the MVP** (owner instruction 2026-11-17, DECISIONS).
> 7. Worth telling me in plain words when you finish: how quickly crime climbs with no police, and what it costs me
>    in approval once it does.

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md
(rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for PHASE 6 (Services), piece **P-6.4 police and crime**, of our original browser city-builder
(Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain language, keep replies short.
Work under AGENTS.md's FREEBUFF HAND-OFF RULE, PLAY-TEST-FIX LOOP and DEFINITION OF DONE.

1. READ FIRST: AGENTS.md; docs/phases/phase-6.md (the P-6.4 row and "Rules to test"); docs/specs/police.md (every
   aspect; §2, §4, §10, §17, §19 and §20 matter most); docs/specs/services.md §2, §7 and §20 (the shared coverage
   rules this piece must reuse); docs/specs/approval.md (where the crime component lands, its cap and how the gripe
   list is built); docs/specs/map-layers.md (the layer format and its headline/legend/one-sentence rule); the newest
   three sections of docs/DECISIONS.md (P-6.3 is newest); the top of docs/PROGRESS.md; then the code:
   src/engine/services.ts (`serviceCoverage`, `cityCoverage`, `BuildingCoverage`, `serviceEffects` — the seam this
   piece fills), src/engine/approval.ts (the components and `approvalBreakdown`), src/engine/layers.ts and
   src/ui/LayersPanel.tsx (how a layer is drawn), src/engine/world.ts (a grid that is saved), src/save/schema.ts and
   src/save/migrations.ts (version 9, and how a grid is stored), src/ui/GameScreen.tsx (the HUD and the panel props),
   src/i18n/locales/en.json.

2. STOP if docs/specs/police.md or docs/specs/approval.md is not "approved" (both are, 2026-11-17) or if the 50-year
   balance test fails on a clean checkout — report either and stop.

3. THIS SESSION BUILDS ONLY P-6.4:
   - **A crime grid.** A coarse 128 × 128 grid over the map, each cell 0–100, saved with the city: it grows from
     unemployment, abandoned buildings, low land value and population density, and police coverage pushes it down.
     The grid and its numbers live in `src/data/*.json`, not in code.
   - **Police coverage lowers crime.** A police post / station / HQ covering homes (the shared solve's own reach and
     capacity, farthest-first) lowers crime there; the §19 table's capacities and reaches are already in
     `services.json` and must not be duplicated.
   - **Switching police off raises crime over 7 days, not at once** (§4). A cut funding level may slow it; no other
     service changes.
   - **Crime becomes a real approval component** (§7: max −10), replacing P-5.4's placeholder zero, with a gripe
     line in the same shape as the other components.
   - **The crime layer** (map-layers.md): headline, legend, one plain sentence, colour plus hatching, and a
     "Build police…" shortcut that opens the Services panel on its police tab.
   - Tough: crime growth × 1.3 (§9). Sandbox keeps its rules free and unpoliced.
   - English strings for every new label, badge, gripe and layer sentence in en.json.

4. RULES THAT MUST NOT BREAK: Sandbox stays free and unpoliced; every charge and refund through `world.treasury`;
   services never block building; approval stays derived (a component, never a stored number); the switch stays a
   setting with no undo step; loans, policies, the budget panel, the failure ladder and the 50-year test keep their
   rules; every balance number in src/data/*.json; the service coverage solve keeps its farthest-first rule and its
   existing tests green; save version 10 if the crime grid needs a new migration (and the migration must let a
   version 9 save load with an empty grid), otherwise stay at 9.

5. FINISHING STEPS: a test for every rule above (the §19 variants' coverage, no police for 7 days → crime up and
   approval down, coverage → crime down, the −10 cap, Tough × 1.3, the switch-off's 7-day rise, the grid surviving
   a save round-trip, Sandbox); extend tests/e2e/phase6.spec.ts with the real flow (build a police post, open the
   crime layer, watch the number fall, approve at 1440 px and 375 px with an empty console); run lint, `npx tsc -b`,
   `npx vitest run`, `E2E_PORT=4391 npx playwright test tests/e2e/phase6.spec.ts --workers=1` and `npm run build`;
   play it at 1440 px and 375 px with an empty console and look at the screenshots; write
   docs/reviews/p-6.4-for-claude-review.md and the Claude test-queue row; update docs/PROGRESS.md as "unreviewed by
   Claude", docs/DECISIONS.md for every choice the specs leave open, and docs/phases/phase-6.md's piece row. Then
   rewrite this file as the **P-6.5** prompt (fire). Wait for my "yes" before committing anything.
```
