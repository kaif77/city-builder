# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 5 — Economy** · Written: 2026-11-17 · Just finished: **P-5.5 loans and credit** (not committed
yet; it waits for the owner's yes). **Next piece: P-5.6 policies and decrees.**

**Where the phase stands:** P-5.1 (money engine + daily close), P-5.2 (tax sliders), P-5.3 (service funding), P-5.4
(approval and happiness) and P-5.5 (loans and credit) are built. P-5.1 to P-5.4 are committed (`2486ded`, `0646021`,
`64da75e`, `ae02e6b`, `47912ba`); **P-5.5 waits for the owner's yes**. All four Phase 5 specs were approved by the owner
on 2026-11-17. Still to build: **P-5.6 policies and decrees, P-5.7 the one budget panel with charts, P-5.8 the failure
ladder and the 50-year balance test.**

> **Owner notes:**
> 1. One piece per session, in order. **P-5.6 next**: city policies with a daily cost, one-day decrees with a 30-day
>    cooldown, district rows hidden until Phase 7 has districts.
> 2. **Commits: I say "yes" in chat, every time.** Stage files by name, never `git add -A` / `git add .`, and check
>    `git status` first. P-5.5 is still uncommitted — commit it first if I say yes to that.
> 3. Run the browser suite with **`--workers=1`**. With the default five workers the Phase 1/2 canvas tests time out
>    on this machine; single-worker passes (found 2026-11-17). Stop a stale server on the port first.
> 4. Every piece or fix a non-Claude builder finishes adds a row to `docs/reviews/CLAUDE_TEST_QUEUE.md` in the same
>    session and is marked "unreviewed by Claude" in `docs/PROGRESS.md`.
> 5. **Open owner questions** (also in `docs/PROGRESS.md`): should the Approval stat show on phone screens (it is still
>    hidden below 480 px by the Phase 3 layout)? Are base 50 and the noise line (8, full 20) the right feel? Should
>    "debt/income > 3" in the loans spec mean three **years** of tax income (what P-5.5 built) or three days?
> 6. **Outbreak / zombie mode stays out of the MVP** (owner instruction 2026-11-17, DECISIONS).

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md
(rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for PHASE 5 (Economy), piece P-5.6 (policies and decrees), of our original browser city-builder
(Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain language, keep replies short.
Work under AGENTS.md's FREEBUFF HAND-OFF RULE, PLAY-TEST-FIX LOOP and DEFINITION OF DONE.

1. READ FIRST: AGENTS.md; the top two sections of docs/DECISIONS.md; the top of docs/PROGRESS.md;
   docs/phases/phase-5.md (the P-5.6 row); docs/specs/policies.md (approved 2026-11-17); then
   src/engine/budget.ts and src/engine/loans.ts (the money engine's shape and the close), src/engine/approval.ts
   (how approval is built and where a policy's approval effect would plug in), src/engine/funding.ts,
   src/ui/BudgetPanel.tsx (the tabs and the panel conventions: it now has Taxes, Funding and Loans),
   src/save/schema.ts + migrations.ts, src/data/budget.json and src/data/loans.json.
2. STOP if policies.md is not "approved" — it is approved today, so this should not happen; if the file says
   otherwise, say so and stop.
3. THIS SESSION BUILDS ONLY P-5.6: src/data/policies.json with the ten rows of the spec's aspect 19 (id, name key,
   description key, scope, cost a day or a one-off cost, effect numbers, unlock); src/engine/policies.ts (a policy
   toggles on and off and costs its daily money at the midnight close, a decree runs for one day with a 30-day
   cooldown, the cooldown and conflict refusals with the spec's messages, unknown ids dropped on load); the effects
   the game can already honour wired to the systems that exist today (garbage and pollution numbers, tax points,
   approval, demand), with the rest written down as "arrives with Phase N"; a Policies tab in the Budget panel:
   city policies as on/off rows with their cost, the decree cards with their cooldown, the district rows hidden with
   a note until Phase 7. Numbers in data, strings as English i18n keys, Sandbox free and unpoliced, money through
   world.treasury only, save version stays 8 with a migration/load default and a test.
4. RULES THAT MUST NOT BREAK: Sandbox free and unpoliced; every charge and refund through world.treasury so undo
   still restores money; utilities never block building; approval stays derived (P-5.4); loans keep their rules
   (P-5.5); every number in src/data/*.json.
5. FINISHING STEPS: a test for every policy, decree, refusal and transition in the P-5.6 row and the policies spec
   (each policy on costs its money and changes its number, off removes both, the decree cooldown at day 30 and day 31,
   the conflict warning, locked rows, a Sandbox city charges nothing, the save round trip); play it at 1440 px and
   375 px with an empty console; run lint, `npx tsc -b`, `npx vitest run`,
   `E2E_PORT=4391 npx playwright test tests/e2e/phase5.spec.ts --workers=1` and `npm run build`; write
   docs/reviews/p-5.6-for-claude-review.md and the Claude test-queue row; update PROGRESS.md as "unreviewed by
   Claude"; report in the "Phase N done" shape, then wait for my "yes" before committing; rewrite this file for
   P-5.7 (copy it to docs/prompts/old/ first).
```
