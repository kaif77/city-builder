# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 6 — Services** · Written: 2026-11-17 · Just finished: **Phase 5 — Economy** (P-5.1 to
P-5.8 built; P-5.1 to P-5.7 committed, **P-5.8 waits for the owner's yes**).

**Where things stand:** Phase 5 is built end to end and green (lint, `tsc -b`, 1111 unit tests, 8 Phase 5 browser
cases, the build). Every piece is **unreviewed by Claude** and sits in `docs/reviews/CLAUDE_TEST_QUEUE.md`. The
phase report and the reference comparison (`docs/reviews/phase-5-vs-reference.md`) are written; the phase is
**not yet approved by the owner**, who still has to play it and say "Approve phase 5".

**STOP FIRST — this one matters for Phase 6.** All eight Phase 6 specs are still **draft** with empty owner
sign-off boxes: `services.md`, `education.md`, `health.md`, `police.md`, `fire.md`, `deathcare.md`, `parks.md`,
`map-layers.md`. AGENTS.md says no feature is built before its spec is **approved**. So the first reply must not be
code: say plainly that the eight specs need the owner's approval, list them, and ask. Build nothing until the
owner writes "Approve phase 6" (or approves them one by one).

> **Owner notes:**
> 1. One piece per session, in order. **P-5.8 is uncommitted** — if I say yes to it, commit it first (files in
>    `docs/reviews/p-5.8-for-claude-review.md`, staged by name, never `git add -A` / `git add .`, `.claude/` never).
> 2. **Commits: I say "yes" in chat, every time.**
> 3. Run the browser suite with **`--workers=1`**. With the default five workers the Phase 1/2 canvas tests time out
>    on this machine. Stop a stale server on the port first.
> 4. Every piece or fix a non-Claude builder finishes adds a row to `docs/reviews/CLAUDE_TEST_QUEUE.md` in the same
>    session and is marked "unreviewed by Claude" in `docs/PROGRESS.md`.
> 5. **Open owner questions** (also in `docs/PROGRESS.md`): should the Approval stat show on phone screens (it is
>    hidden below 480 px)? Are base 50 and the noise line (8, full 20) the right feel? Should "debt/income > 3" mean
>    three **years** of tax income or three days? Should the six not-yet-working policy rows stay greyed or be
>    hidden? Does the bank belong on the Overview or its own tab? Should the red treasury show in the top bar as
>    well as the budget panel's banner? **New:** the 50-year test shows a built-out small city banking about 48
>    million coins by year 50 — should upkeep rise in Phase 6/16?
> 6. **Outbreak / zombie mode stays out of the MVP** (owner instruction 2026-11-17, DECISIONS).

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md
(rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for PHASE 6 (Services) of our original browser city-builder (Terra Nova; money is Coins ◉). I
am the owner and not a programmer; explain in plain language, keep replies short. Work under AGENTS.md's FREEBUFF
HAND-OFF RULE, PLAY-TEST-FIX LOOP and DEFINITION OF DONE.

1. READ FIRST: AGENTS.md; "Agent Build Spec — Original City Builder.md" (section 11, Phase 6 row, and the E-xxx
   table rows about services); the top three sections of docs/DECISIONS.md; the top of docs/PROGRESS.md;
   docs/phases/phase-6.md; docs/specs/README.md; and every spec it lists — services.md, education.md, health.md,
   police.md, fire.md, deathcare.md, parks.md and map-layers.md — then the code they will touch: src/engine/
   utilities.ts (the coverage solver this phase generalises), src/engine/approval.ts (the crime, health and
   coverage components that are placeholders today), src/engine/funding.ts and src/engine/budget.ts (service
   funding rows that say "Not built yet"), src/engine/placed.ts and src/ui/*Panel.tsx, src/data/*.json and
   docs/standards/FEATURE_STANDARD.md.

2. STOP if any of those eight specs is not "approved". They are all **draft** today, so the first reply is a short
   message naming them and asking me to approve them (individually or with "Approve phase 6"). No code, no data,
   no UI until then.

3. ONCE APPROVED, write the plan first: split Phase 6 into session-sized pieces in docs/phases/phase-6.md (data and
   rules first, panel second, tests alongside), then this prompt becomes "continue Phase 6, piece P-6.1". The
   phase builds, in the specs' plain language: the shared rules every service building follows (coverage radius,
   capacity in people, staff, funding already exists in Phase 5, extending and switching off), then the services
   themselves — schools (education level unlocks offices and raises tax), clinics and hospitals (health), police
   stations (crime), fire stations (fires and spread), cemeteries and crematoria (deathcare), parks (land value and
   level-up), the map layers for them, and the building inspector that explains one building's numbers. Fires,
   crime and sickness must be warnings with consequences, not silent deletions: every effect is a number in
   src/data/*.json.

4. RULES THAT MUST NOT BREAK: Sandbox stays free and unpoliced; every charge and refund through world.treasury so
   undo still restores money; utilities and services never block building (they block use and cost approval);
   approval stays derived; loans keep P-5.5's rules, policies P-5.6's, the budget panel and its charts P-5.7's,
   the failure ladder P-5.8's; the Phase 5 funding rows that say "Not built yet" start working as each service
   lands; every number in src/data/*.json; save version stays 8 unless a new migration is needed, and then it gets
   a load default and a test; the 50-year balance test must stay green.

5. FINISHING STEPS for every piece: a test for every rule, variant and lifecycle transition in the specs' §3, §19
   and §20 tables; play it at 1440 px and 375 px with an empty console; run lint, `npx tsc -b`, `npx vitest run`,
   `E2E_PORT=4391 npx playwright test tests/e2e/phase6.spec.ts --workers=1` and `npm run build`; write
   docs/reviews/p-6.N-for-claude-review.md and the Claude test-queue row; update docs/PROGRESS.md as "unreviewed by
   Claude" and docs/DECISIONS.md for every choice the specs leave open. At the end of the phase: the phase's
   specs marked tested in docs/specs/README.md, docs/reviews/phase-6-vs-reference.md against the reference, the
   "Phase 6 done" report, and rewrite this file for Phase 7. Wait for my "yes" before committing anything.
```
