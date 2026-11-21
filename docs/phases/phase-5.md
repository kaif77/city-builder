# Phase 5 — Economy

Status: **APPROVED BY THE OWNER 2026-11-17 ("approve phase 5")** · all eight pieces built 2026-11-17 (P-5.1 to P-5.8 committed `2486ded` … `cf7330b`) · all four specs approved by the owner 2026-11-17 · every piece still **unreviewed by Claude** (the queue is in `docs/reviews/CLAUDE_TEST_QUEUE.md`) · Plan source:
*Agent Build Spec — Original City Builder.md* section 11 · Previous phase: Phase 4 (power, water, sewage, garbage,
pollution, layers) approved by the owner 2026-11-17, committed `1ee456a`.

**Goal:** the budget, taxes, service funding, loans and credit, approval and happiness, policies and decrees, and
the failure ladder — so money becomes a real constraint and the city has a mood the player can read and change.

## Specs used in this phase

AGENTS.md: a feature's spec must be **approved** before it is built. **The owner approved all four as written on
2026-11-17**, so building may continue.

| Spec | Status | What it covers |
| --- | --- | --- |
| [budget-taxes](../specs/budget-taxes.md) | approved | treasury, daily income and expenses, four 0–30 % tax sliders, service funding 0–100 %, the midnight close, the budget panel and charts |
| [loans-credit](../specs/loans-credit.md) | approved · built (P-5.5) | three loan sizes, up to three at once, AAA–D credit rating, early payoff, city bonds |
| [approval](../specs/approval.md) | approved · built (P-5.4) | approval 0–100 % from happiness components, the tax curve, funding cuts, `approvalBreakdown()` top three gripes |
| [policies](../specs/policies.md) | approved · built (P-5.6) | city and district policies with a daily cost, one-day decrees with a 30-day cooldown |

## What already exists and must not be rebuilt

- `world.treasury` (coins ◉), every command already charges and refunds through it, undo restores it.
- Mode multipliers and Sandbox (`treasury === null`) — Phase 5 must keep Sandbox free and unpoliced.
- The HUD money stat and the approval stat (approval currently shows a fixed 100 — Phase 5 replaces that number).
- Save version 7 with the migration chain; Phase 5 adds fields, so it becomes version 8.
- `balance.json` for numbers; `src/i18n/locales/en.json` for every string (English only until the MVP).
- Utilities already charge upkeep? **No** — upkeep is Phase 5 work; plants carry an `upkeep` field in the data
  today that nothing charges yet. Roads and buildings have no upkeep yet either.

## Owner decisions needed before building (2 short questions)

1. ~~**Beginner default.**~~ **Answered 2026-11-17: 5 %.** A new city starts with all four tax sliders at 5 %
   (a little approval, less money), so the first minutes feel friendly; the player raises them later.
2. ~~**Failure ladder.**~~ **Answered 2026-11-17: two warnings, then the takeover the specs already have.** Money
   never ends a Classic or Tough game on its own. The ladder is:

   | Step | When | What the player gets |
   | --- | --- | --- |
   | **Warning 1** | treasury first goes below 0 | feed post "The treasury is empty — take a loan, raise taxes or cut spending"; **new builds are refused** with `msg.money.inTheRed` (bulldoze, undo and panel changes still work) |
   | **Warning 2** | still below 0 after `budget.failure.secondWarningDays` (PROPOSED 10 game days) | a sterner post, approval **−3**, credit rating **−1** |
   | **Recovery** | treasury back to ≥ 0 | both warnings clear on that day's close, the build block lifts |
   | **The end** | never from money: only the existing mode rule — voted out / taken over after **12 months** of low approval in Classic, **6 months** in Tough (`game-modes.md`) |

   Sandbox has no warnings and no block. The warning itself is a state on the budget, not an undoable command, so
   it never lands in the undo history.

## Pieces

Each piece is a session-sized step: data and rules first, panel second, tests alongside.

| Piece | Scope | Where |
| --- | --- | --- |
| P-5.1 **built 2026-11-17 (unreviewed by Claude)** | **Budget data and the daily close.** `src/data/budget.json` (tax base per resident/job per point, the tax curve, funding effects, upkeep per card and per road tile) and `src/engine/budget.ts`: tax income, upkeep (buildings, utilities, roads), net per day, the midnight close posting "Yesterday's balance: {n}", and the "treasury's empty / lasts N more days / growing" status. | `src/data/budget.json`, `src/engine/budget.ts`, `src/engine/budget.test.ts` |
| P-5.2 **built 2026-11-17 (unreviewed by Claude)** | **Taxes.** Four sliders (homes, shops, offices, industry) 0–30 % with ₵/day and the approval effect on each row; `TaxRates` in the save; a rate above the anger line marks the city "residents are getting angry". | `src/engine/budget.ts`, `src/ui/BudgetPanel.tsx`, `src/save/schema.ts` |
| P-5.3 **built 2026-11-17 (unreviewed by Claude)** | **Service funding.** 0–100 % per service, cost scaling, coverage shrink below 100 %, grumbling below 70 %, penalties at 0 %; utilities and roads join the same list. | `src/engine/budget.ts`, `src/engine/utilities.ts` (coverage multiplier), `src/ui/BudgetPanel.tsx` |
| P-5.4 **built 2026-11-17 (unreviewed by Claude)** | **Approval and happiness.** `src/engine/approval.ts`: weighted happiness per building from the components in `balance.json → approval.*` (taxes curve, funding, pollution from Phase 4's grids, commute placeholder until Phase 11, crime/health/land value default until Phases 6–7), city approval, `approvalBreakdown()` top three gripes, and the HUD number replacing the fixed 100. | `src/engine/approval.ts`, `src/engine/approval.test.ts`, `src/ui/GameScreen.tsx` |
| P-5.5 **built 2026-11-17 (unreviewed by Claude)** | **Loans and credit.** `src/data/loans.json` (three sizes, flat interest, terms, 2 % early-payoff fee), up to three loans, automatic daily payment, AAA–D rating from on-time payments, missed payments, debt/income and a negative treasury, city bonds at 10,000 residents. | `src/data/loans.json`, `src/engine/loans.ts`, `src/ui/BudgetsPanel.tsx` (loans tab) |
| P-5.6 **built 2026-11-17 (unreviewed by Claude)** | **Policies and decrees.** `src/data/policies.json`, on/off with a daily cost, district scope where Phase 7's districts do not exist yet (city-wide first, district row hidden until then), one-day decrees with a 30-day cooldown. | `src/data/policies.json`, `src/engine/policies.ts`, `src/ui/PoliciesPanel.tsx` |
| P-5.7 **built 2026-11-17 (unreviewed by Claude)** | **Budget panel and charts.** One panel with four tabs (Overview, Taxes, Funding, Policies) and a loans row, the 7-day income/expense chart after a week and the 12-month history, all numbers read from the engine, usable at 375 px. | `src/ui/BudgetPanel.tsx`, `src/styles.css`, `src/i18n/locales/en.json` |
| P-5.8 **built 2026-11-17 (unreviewed by Claude)** | **Failure ladder and the second balance test.** The two-warning ladder above (feed posts, the build block, the second-warning approval and credit hits, recovery), then the *existing* mode takeover as the only ending — no money game-over screen. Sandbox untouched. Plus the AGENTS.md rule that a 50-game-year sample city stays inside sane money, population and demand ranges. | `src/engine/budget.ts`, `src/engine/balance.test.ts`, `src/ui/BudgetPanel.tsx` (the warning banner) |

## Save

Version **8** with a migration from 7: a new `economy` block (tax rates, funding levels, loans, credit rating,
policies with their on/off day, approval history ring, last balance post). Older saves load with the beginner
defaults and no loans; a Sandbox save keeps `treasury: null`.

## Rules to test (one test per row, engine level unless noted)

- Income: tax per zone scales with residents/jobs, wealth multiplier and rate; a 0 % rate earns nothing.
- Upkeep: every building, plant and road tile charges its daily upkeep once per day, never twice, and nothing in
  Sandbox.
- Midnight close: day N closes once, the post appears once, and a paused clock posts nothing.
- Funding below 100 % shrinks coverage; below 70 % approval falls; at 0 % the spec's penalties apply.
- Approval: the tax curve matches the spec's six points; the top three gripes read in plain sentences.
- Loans: taking one credits the treasury the same day; the daily payment clears the loan on the last day; a fourth
  loan is refused; early payoff charges the fee and saves the interest; the rating moves up and down per the spec.
- Policies: cost charged daily while on, refunded from the next day when off, decree cooldown enforced.
- Failure: warning 1 posts once when the treasury first goes negative and blocks new builds (a refused build
  charges nothing and shows `msg.money.inTheRed`); bulldoze, undo and panel changes still work while blocked.
- Failure: warning 2 lands only after `secondWarningDays` of a negative treasury, hits approval and the credit
  rating once, and never repeats; a recovered treasury clears both warnings on that close.
- Failure: money alone never ends a game — the takeover still comes from the mode's approval months, and Sandbox
  shows no warning and no block.

## Done when

- The four specs are approved by the owner, then marked **tested** in [`/docs/specs/README.md`](../specs/README.md).
- Every validation row, variant and lifecycle transition above has a passing test.
- lint, `tsc -b`, the full unit suite, the Phase 5 browser tests and the build are all green, the console is empty,
  and the game has been played at 1440 px and 375 px.
- `docs/reviews/p-5-phase-for-claude-review.md`, the Claude test-queue rows, the PROGRESS entry "unreviewed by
  Claude" and the reference comparison (`docs/reviews/phase-5-vs-reference.md`) exist.
- The failure ladder matches the owner's 2026-11-17 decision: two warnings, a build block, and the mode takeover
  as the only ending.
- The owner has played the build and approved the phase. **Done: the owner wrote "approve phase 5" on
  2026-11-17.**
