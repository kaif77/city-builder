# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 6 — Services, piece P-6.3 (equip extensions and the building inspector)** ·
Written: 2026-11-17 · Just finished: **P-6.2**, service buildings you can place and the Services panel.

**Where things stand:** Phase 5 is approved and closed. Phase 6's specs are approved (2026-11-17) and
`docs/phases/phase-6.md` holds the ten-piece plan. **P-6.1 and P-6.2 are built and uncommitted**: the service data
file and coverage engine, then real service buildings, the Services panel on C, the switch, their upkeep in the money
close, save version **9**, and their art. Nothing of P-6.3 exists yet.

> **Owner notes:**
> 1. One piece per session, in order. **P-6.1 and P-6.2 are uncommitted** — if I say yes, commit them first (code and
>    data, then the docs; stage by name, never `git add -A` / `git add .`, `.claude/` never).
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
> 7. Worth telling me in plain words when you finish: what a service building costs me a day, and whether a
>    switched-off one really stops charging.

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md
(rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for PHASE 6 (Services), piece **P-6.3 equip extensions and the building inspector**, of our
original browser city-builder (Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain
language, keep replies short. Work under AGENTS.md's FREEBUFF HAND-OFF RULE, PLAY-TEST-FIX LOOP and DEFINITION OF DONE.

1. READ FIRST: AGENTS.md; docs/phases/phase-6.md (the P-6.3 row and the phase's rules list); docs/specs/services.md
   §2, §5, §10, §17 and §20 (equip, the inspector's numbers, badges, parking); the newest three sections of
   docs/DECISIONS.md (P-6.2 is newest); the top of docs/PROGRESS.md; then the code: src/engine/services.ts (equip
   already exists: `equipService`, `reachOf`, `capacityOf`, `equipStep`; the report shape the inspector will read),
   src/ui/ServicesPanel.tsx (the panel and its row per building), src/ui/GameScreen.tsx (how a panel is opened, the
   click path, `cityCoverage`), src/ui/BudgetPanel.tsx (a panel with tabs and sliders), src/engine/lotPanel or
   src/ui/PlacePanel.tsx for the look of the existing panels, and src/i18n/locales/en.json.

2. STOP if docs/specs/services.md is not "approved" (it is, 2026-11-17) or if the 50-year balance test fails on a
   clean checkout — report either and stop.

3. THIS SESSION BUILDS ONLY P-6.3:
   - **Equip extensions become a player action.** A button in the inspector buys the next extension of a service
     building: reach and capacity rise by the data file's step (level 1 is +9 % reach, +15 % capacity), the price is
     fixed and data-driven, the money goes through `world.treasury`, the click is one undo step, and the third
     attempt says `msg.services.maxEquip`. A switched-off or unfinished building can still be extended; a Sandbox
     city extends free.
   - **An inspector panel for one building.** Click a placed service building with the inspect tool (or its row in
     the Services panel) and it shows: the building's name, its state, jobs, people served, capacity, reach, load,
     parking, what it cost, its upkeep a day at today's funding, its extensions, and the badges (`services.md` §20).
     Closing it, Esc and a tool switch all put it away. The Phase 6 slice is service numbers only — the Phase 3/8
     full inspector is not this piece.
   - **English strings** for every new label, button and refusal in `en.json`; every number stays in the data files.

4. RULES THAT MUST NOT BREAK: Sandbox stays free and unpoliced; every charge and refund through `world.treasury`;
   services never block building; approval stays derived; the switch stays a setting with no undo step; loans,
   policies, the budget panel and the failure ladder keep their rules; every number in src/data/*.json; the 50-year
   balance test stays green; undo restores money and the extension together; save version stays 9 (the equip level is
   already stored).

5. FINISHING STEPS: a test for every rule above (the first extension's numbers, the second, the third refused, the
   price and its undo, free in Sandbox, the inspector's numbers read from the engine, Esc); extend
   tests/e2e/phase6.spec.ts with the real flow (place a park, open its inspector, buy an extension, see the reach and
   the upkeep change, the third refusal, 1440 px and 375 px with an empty console); run lint, `npx tsc -b`,
   `npx vitest run`, `E2E_PORT=4391 npx playwright test tests/e2e/phase6.spec.ts --workers=1` and `npm run build`;
   play it at 1440 px and 375 px with an empty console and look at the screenshots; write
   docs/reviews/p-6.3-for-claude-review.md and the Claude test-queue row; update docs/PROGRESS.md as "unreviewed by
   Claude", docs/DECISIONS.md for every choice the spec leaves open, and docs/phases/phase-6.md's piece row. Then
   rewrite this file as the **P-6.4** prompt (police and crime). Wait for my "yes" before committing anything.
```
