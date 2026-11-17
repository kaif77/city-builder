# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 5 — Economy** · Written: 2026-11-17 · Just finished: **P-5.4 approval and happiness**
(committed only after the owner said yes). **Next piece: P-5.5 loans and credit.**

**Where the phase stands:** P-5.1 (money engine + daily close), P-5.2 (tax sliders), P-5.3 (service funding) and
P-5.4 (approval and happiness) are built; P-5.1 and P-5.2 are committed (`2486ded`, `0646021`), P-5.3 and P-5.4
wait for the owner's yes. All four Phase 5 specs were **approved by the owner on 2026-11-17**. Still to build:
**P-5.5 loans and credit, P-5.6 policies and decrees, P-5.7 the one budget panel with charts, P-5.8 the failure
ladder and the 50-year balance test.**

> **Owner notes:**
> 1. One piece per session, in order. **P-5.5 next**: three loan sizes, up to three at once, AAA–D credit rating,
>    early payoff with the 2 % fee, city bonds at 10,000 residents.
> 2. **Commits: I say "yes" in chat, every time.** Stage files by name, never `git add -A` / `git add .`, and check
>    `git status` first.
> 3. Run the browser suite with **`--workers=1`**. With the default five workers the Phase 1/2 canvas tests time
>    out on this machine; single-worker passes (found 2026-11-17). Stop a stale server on the port first.
> 4. Every piece or fix a non-Claude builder finishes adds a row to `docs/reviews/CLAUDE_TEST_QUEUE.md` in the same
>    session and is marked "unreviewed by Claude" in `docs/PROGRESS.md`.
> 5. **Open owner questions** (also in `docs/PROGRESS.md`): should the Approval stat show on phone screens (it is
>    still hidden below 480 px by the Phase 3 layout)? Are base 50 and the noise line (8, full 20) the right feel?
> 6. **Outbreak / zombie mode stays out of the MVP** (owner instruction 2026-11-17, DECISIONS).

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md
(rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for PHASE 5 (Economy), piece P-5.5 (loans and credit), of our original browser city-builder
(Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain language, keep replies short.
Work under AGENTS.md's FREEBUFF HAND-OFF RULE, PLAY-TEST-FIX LOOP and DEFINITION OF DONE.

1. READ FIRST: AGENTS.md; the top two sections of docs/DECISIONS.md; the top of docs/PROGRESS.md;
   docs/phases/phase-5.md (the P-5.5 row); docs/specs/loans-credit.md (approved 2026-11-17); then
   src/engine/budget.ts, src/engine/approval.ts, src/engine/world.ts (treasury, economy), src/ui/BudgetPanel.tsx
   (the tabs and the panel conventions), src/save/schema.ts + migrations.ts, src/data/budget.json.
2. STOP if loans-credit.md is not "approved" — it is approved today, so this should not happen; if the file says
   otherwise, say so and stop.
3. THIS SESSION BUILDS ONLY P-5.5: three loan sizes in src/data/loans.json; src/engine/loans.ts (take a loan,
   max three, automatic daily payment at the close, early payoff with the 2 % fee, AAA–D rating that moves on
   on-time payments and missed ones, no new loans at D, city bonds at 10,000 residents); the Bank tab in the
   Budget panel with the offer cards, the active loans and the rating badge. Every number in data, every string an
   English i18n key, Sandbox hides loans, money moves through world.treasury only, save version stays 8 (the
   `budget` block gains `loans` and `creditRating`) with a migration test.
4. RULES THAT MUST NOT BREAK: Sandbox free and unpoliced; every charge and refund through world.treasury so undo
   still restores money; utilities never block building; approval stays derived (P-5.4) and reads loans only
   through the rating's effect if the spec says so; every number in src/data/*.json.
5. FINISHING STEPS: a test for every rule, variant and transition in the P-5.5 row and the loans spec (including
   the 4th loan refused, D refused, early payoff fee, last payment clearing the loan, missed payments, the
   migration); play it at 1440 px and 375 px with an empty console; run lint, `npx tsc -b`, `npx vitest run`,
   `E2E_PORT=4391 npx playwright test tests/e2e/phase5.spec.ts --workers=1` and `npm run build`; write
   docs/reviews/p-5.5-for-claude-review.md and the Claude test-queue row; update PROGRESS.md as "unreviewed by
   Claude"; report in the "Phase N done" shape, then wait for my "yes" before committing; rewrite this file for
   P-5.6 (copy it to docs/prompts/old/ first).
```
