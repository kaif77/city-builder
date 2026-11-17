# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 5 — Economy** · Written: 2026-11-17 · Just finished: **P-5.7 the budget panel and
charts** (not committed yet; it waits for the owner's yes). **Next piece: P-5.8 the failure ladder and the
50-year balance test — the last piece of Phase 5.**

**Where the phase stands:** P-5.1 (money engine + daily close), P-5.2 (tax sliders), P-5.3 (service funding),
P-5.4 (approval and happiness), P-5.5 (loans and credit), P-5.6 (policies and decrees) and P-5.7 (panel and
charts) are built. P-5.1 to P-5.6 are committed (`2486ded`, `0646021`, `64da75e`, `ae02e6b`, `47912ba`, `1edec00`,
`8fed194`, `1e37be4`, `9045549`); **P-5.7 waits for the owner's yes**. All four Phase 5 specs were approved by the
owner on 2026-11-17. Still to build: **P-5.8**, then the phase finish (the reference comparison, the phase report
and the owner's approval).

> **Owner notes:**
> 1. One piece per session, in order. **P-5.8 next**: the two-warning ladder, the build block in the red, the
>    recovery, the mode takeover as the only ending, and the 50-game-year sample-city balance test.
> 2. **Commits: I say "yes" in chat, every time.** Stage files by name, never `git add -A` / `git add .`, and check
>    `git status` first. P-5.7 is still uncommitted — commit it first if I say yes to that.
> 3. Run the browser suite with **`--workers=1`**. With the default five workers the Phase 1/2 canvas tests time out
>    on this machine; single-worker passes (found 2026-11-17). Stop a stale server on the port first.
> 4. Every piece or fix a non-Claude builder finishes adds a row to `docs/reviews/CLAUDE_TEST_QUEUE.md` in the same
>    session and is marked "unreviewed by Claude" in `docs/PROGRESS.md`.
> 5. **Open owner questions** (also in `docs/PROGRESS.md`): should the Approval stat show on phone screens (it is still
>    hidden below 480 px)? Are base 50 and the noise line (8, full 20) the right feel? Should "debt/income > 3" mean
>    three **years** of tax income (what P-5.5 built) or three days? Should the six not-yet-working policy rows stay
>    greyed with "waiting for…" (what P-5.6 built) or be hidden? Does the bank belong on the Overview (what P-5.7
>    built) or back as its own tab?
> 6. **Outbreak / zombie mode stays out of the MVP** (owner instruction 2026-11-17, DECISIONS).

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md
(rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for PHASE 5 (Economy), piece P-5.8 (the failure ladder and the balance test), of our original
browser city-builder (Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain
language, keep replies short. Work under AGENTS.md's FREEBUFF HAND-OFF RULE, PLAY-TEST-FIX LOOP and DEFINITION
OF DONE.

1. READ FIRST: AGENTS.md; the top two sections of docs/DECISIONS.md (P-5.8's ladder is the 2026-11-17 owner
   decision "two warnings, then the existing takeover"); the top of docs/PROGRESS.md; docs/phases/phase-5.md (the
   P-5.8 row, the "Owner decisions needed" ladder table and the rules to test); docs/specs/budget-taxes.md §2, §4,
   §9, §20 and §17; docs/specs/loans-credit.md (the rating hit) and docs/specs/game-modes.md (the takeover months);
   then src/engine/budget.ts (closeDay, warning and warningDays, budgetForecast, budgetOverview),
   src/engine/loans.ts (the rating), src/engine/approval.ts, src/engine/placed.ts and src/engine/roads.ts (where a
   build checks money before it charges), src/engine/utilities.ts (utility placement money), src/ui/GameScreen.tsx,
   src/ui/BudgetPanel.tsx, src/data/budget.json (`failure` block), src/save/schema.ts + migrations.ts, and
   docs/standards/FEATURE_STANDARD.md if anything about the balance test is unclear.
2. STOP if budget-taxes.md, loans-credit.md or game-modes.md is not "approved" — they are approved today, so this
   should not happen; if a file says otherwise, say so and stop.
3. THIS SESSION BUILDS ONLY P-5.8: the ladder exactly as the owner decided it — treasury first below 0 posts one
   feed line and refuses NEW builds with msg.money.inTheRed (bulldoze, undo and panel changes still work, and a
   refused build charges nothing); after budget.failure.secondWarningDays (10) below zero a sterner line lands once,
   approval −3 and credit rating −1; a close back at 0 or above clears both on that day and lifts the block; money
   alone never ends a game — the existing mode takeover (12 months of low approval in Classic, 6 in Tough) stays the
   only ending; Sandbox has no warnings and no block. Plus the AGENTS.md rule: a 50-game-year sample city must keep
   money, population and demand inside sane ranges (src/engine/balance.test.ts), and the budget panel shows the
   warning banner so the player can see which step they are on. The warning is a state on the budget, never an undo
   step.
4. RULES THAT MUST NOT BREAK: Sandbox free and unpoliced; every charge and refund through world.treasury so undo
   still restores money; utilities never block building (only the red ladder blocks, and only new builds);
   approval stays derived (P-5.4); loans keep their rules (P-5.5), policies theirs (P-5.6), the panel and its charts
   theirs (P-5.7); every number in src/data/*.json — the 10 days, −3 approval, −1 rating and the takeover months must
   be data, never literals; save version stays 8 with a load default and a test.
5. FINISHING STEPS: a test for every row of the P-5.8 block and of the budget spec's failure rules (warning 1 posts
   once and blocks a new build with nothing charged while bulldoze, undo and sliders still work; warning 2 lands only
   after the days, hits approval and the rating once and never repeats; a recovered close clears both and lifts the
   block; Sandbox shows neither; the 50-year sample stays in range); play it at 1440 px and 375 px with an empty
   console; run lint, `npx tsc -b`, `npx vitest run`,
   `E2E_PORT=4391 npx playwright test tests/e2e/phase5.spec.ts --workers=1` and `npm run build`; write
   docs/reviews/p-5.8-for-claude-review.md and the Claude test-queue row; update PROGRESS.md as "unreviewed by
   Claude"; then, because this is the last piece, write the phase finish (docs/reviews/phase-5-vs-reference.md, the
   "Phase 5 done" report, every Phase 5 spec marked tested in docs/specs/README.md, PROGRESS.md and DECISIONS.md
   final entries) and rewrite this file as the Phase 6 starter prompt — name Phase 6 and its specs, stop if any is
   not approved, ask for a 5-line plan and my "go", and carry over the open questions. Wait for my "yes" before
   committing anything.
```
