# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 5 — Economy** · Written: 2026-11-17 · Just finished: **P-5.6 policies and decrees** (not
committed yet; it waits for the owner's yes). **Next piece: P-5.7 the budget panel and charts.**

**Where the phase stands:** P-5.1 (money engine + daily close), P-5.2 (tax sliders), P-5.3 (service funding), P-5.4
(approval and happiness), P-5.5 (loans and credit) and P-5.6 (policies and decrees) are built. P-5.1 to P-5.5 are
committed (`2486ded`, `0646021`, `64da75e`, `ae02e6b`, `47912ba`, `1edec00`, `8fed194`); **P-5.6 waits for the owner's
yes**. All four Phase 5 specs were approved by the owner on 2026-11-17. Still to build: **P-5.7 the one budget panel
with charts, P-5.8 the failure ladder and the 50-year balance test.**

> **Owner notes:**
> 1. One piece per session, in order. **P-5.7 next**: one Budget panel with the four tabs and the loans row, a 7-day
>   income/expense chart once a week of history exists, the 12-month history, every number read from the engine, usable
>   at 375 px.
> 2. **Commits: I say "yes" in chat, every time.** Stage files by name, never `git add -A` / `git add .`, and check
>   `git status` first. P-5.6 is still uncommitted — commit it first if I say yes to that.
> 3. Run the browser suite with **`--workers=1`**. With the default five workers the Phase 1/2 canvas tests time out
>   on this machine; single-worker passes (found 2026-11-17). Stop a stale server on the port first.
> 4. Every piece or fix a non-Claude builder finishes adds a row to `docs/reviews/CLAUDE_TEST_QUEUE.md` in the same
>   session and is marked "unreviewed by Claude" in `docs/PROGRESS.md`.
> 5. **Open owner questions** (also in `docs/PROGRESS.md`): should the Approval stat show on phone screens (it is still
>   hidden below 480 px by the Phase 3 layout)? Are base 50 and the noise line (8, full 20) the right feel? Should
>   "debt/income > 3" in the loans spec mean three **years** of tax income (what P-5.5 built) or three days? Is it
>   honest to show six policy rows greyed with "waiting for the transit/districts/services update" (what P-5.6 built),
>   or would you rather see only the four working rows?
> 6. **Outbreak / zombie mode stays out of the MVP** (owner instruction 2026-11-17, DECISIONS).

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md
(rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for PHASE 5 (Economy), piece P-5.7 (the budget panel and its charts), of our original browser
city-builder (Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain language, keep
replies short. Work under AGENTS.md's FREEBUFF HAND-OFF RULE, PLAY-TEST-FIX LOOP and DEFINITION OF DONE.

1. READ FIRST: AGENTS.md; the top two sections of docs/DECISIONS.md; the top of docs/PROGRESS.md;
   docs/phases/phase-5.md (the P-5.7 row and its rules to test); docs/specs/budget-taxes.md (§5 the panel,
   §7 the charts, §10 what is saved, §17 testing) and the parts of docs/specs/loans-credit.md and
   docs/specs/policies.md that the panel shows; then src/engine/budget.ts and src/engine/funding.ts (every number the
   panel may show), src/engine/loans.ts and src/engine/policies.ts (their report shapes),
   src/ui/BudgetPanel.tsx and src/styles.css (today's four tabs: Taxes, Funding, Loans, Policies — they are the
   material being reorganised, not a rewrite), src/ui/GameScreen.tsx (where the panel is rendered and where a day
   closes), src/save/schema.ts + src/save/migrations.ts, src/data/budget.json.
2. STOP if budget-taxes.md is not "approved" — it is approved today, so this should not happen; if the file says
   otherwise, say so and stop.
3. THIS SESSION BUILDS ONLY P-5.7: the phase row asks for ONE budget panel with four tabs (Overview, Taxes,
   Funding, Policies) plus the loans row, a 7-day income/expense chart that appears once a week of history exists,
   and the 12-month history. Every figure comes from the engine (collectTaxes, payUpkeep, fundingCosts,
   policiesDailyCost, closeDay, loansReport, policiesReport) — the panel never re-derives money. Keep the save at
   version 8: the history is the economy block's own ring (`approval.md`-style history), seeded by the migration and
   defaulted on load, with a test; a short history in a new city must show a "not enough days yet" line rather than a
   broken chart. Charts are drawn with our own colours and inline SVG or CSS — no chart library, no external asset.
   English i18n keys only. Sandbox still shows no money and no loans tab.
4. RULES THAT MUST NOT BREAK: Sandbox free and unpoliced; every charge and refund through world.treasury so undo
   still restores money; utilities never block building; approval stays derived (P-5.4); loans keep their rules
   (P-5.5) and policies theirs (P-5.6) — this piece changes the panel, not the rules; every number in src/data/*.json.
5. FINISHING STEPS: a test for every line of the P-5.7 row and of the budget-taxes spec the panel shows (the tabs
   exist and switch, the Overview numbers equal the engine's, the chart shows 7 days once they exist and says so
   before that, the 12-month history reads a year of closes, a Sandbox city shows no money and no loans tab, the
   history round-trips through a save and an old v8 save loads with an empty history); play it at 1440 px and 375 px
   with an empty console; run lint, `npx tsc -b`, `npx vitest run`,
   `E2E_PORT=4391 npx playwright test tests/e2e/phase5.spec.ts --workers=1` and `npm run build`; write
   docs/reviews/p-5.7-for-claude-review.md and the Claude test-queue row; update PROGRESS.md as "unreviewed by
   Claude"; report in the "Phase N done" shape, then wait for my "yes" before committing; rewrite this file for
   P-5.8 (copy it to docs/prompts/old/ first).
```
