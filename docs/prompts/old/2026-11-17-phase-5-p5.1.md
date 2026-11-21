# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 5 — Economy** · Written: 2026-11-17 · Just finished: **Phase 4**, approved by the owner 2026-11-17 and committed as `1ee456a` (power, water, sewage, garbage, pollution, six map layers). The water-tower road rule was settled the same day: a plant runs only with a street within one tile, and the game now says so in a feed note and in the Utilities panel.

> **Owner notes:**
> 1. **The four Phase 5 specs are still DRAFT** (`budget-taxes.md`, `loans-credit.md`, `approval.md`, `policies.md`). AGENTS.md says a spec must be **approved** before it is built, so the first job is my sign-off — read them back to me in plain language and stop if any is not approved. The plan is already written in `docs/phases/phase-5.md`.
> 2. **Two decisions I still owe you** (they are at the top of the Phase 5 plan): the beginner tax rate (9 % neutral, or 5 % friendlier) and whether Classic/Tough end the game on bankruptcy after the warning ladder. Ask me before building P-5.1.
> 3. **Commits: I say "yes" in chat, every time.** Stage files by name, never `git add -A` / `git add .`, and check `git status` first. Phase 4 is committed; nothing else is pending except this plan and the road-rule change, which are uncommitted.
> 4. Run the browser suite only after stopping a stale server on the port (`lsof -ti tcp:4391 | xargs kill -9`) and with `E2E_PORT=4391`. Long runs go in the background and are read from the log.
> 5. **Outbreak / zombie mode stays out of the MVP** (owner instruction 2026-11-17, DECISIONS).
> 6. Every piece or fix a non-Claude builder finishes adds a row to `docs/reviews/CLAUDE_TEST_QUEUE.md` in the same session and is marked "unreviewed by Claude" in `docs/PROGRESS.md`. Claude still has all of Phase 2, 3 and 4 to review.

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md (rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for PHASE 5 (Economy) of our original browser city-builder (Terra Nova; money is Coins ◉).
I am the owner and not a programmer; explain in plain language, keep replies short. Work under AGENTS.md's
FREEBUFF HAND-OFF RULE, PLAY-TEST-FIX LOOP and DEFINITION OF DONE.

1. READ FIRST: AGENTS.md (ORIGINALITY RULES, PLACEMENT PREVIEW rule, FREEBUFF HAND-OFF RULE, PLAY-TEST-FIX LOOP,
   DEFINITION OF DONE); the top two sections of docs/DECISIONS.md; the top of docs/PROGRESS.md;
   docs/phases/phase-5.md (the plan and its pieces P-5.1 … P-5.8); docs/specs/README.md; and the four Phase 5
   specs: budget-taxes.md, loans-credit.md, approval.md, policies.md. Then read src/engine/world.ts (treasury),
   src/engine/buildings.ts, src/engine/utilities.ts (upkeep fields nobody charges yet), src/engine/commands.ts,
   src/save/schema.ts + migrations.ts, src/data/balance.json, src/ui/GameScreen.tsx (HUD stats) and
   src/ui/PlacePanel.tsx (panel conventions).
2. STOP if any of the four specs is not "approved"; name the ones that are not. They are drafts today: my sign-off
   comes first, then the plan's two owner questions (beginner tax rate, and whether bankruptcy ends a Classic/Tough
   game), then your 5-line plan, then my "go".
3. Do ONE piece from the plan per session, in order: P-5.1 the daily close and budget data first, because every
   other piece reads its numbers.
4. WHAT PHASE 5 MUST BUILD, in plain words: a budget that shows where the money comes from and goes; four tax
   sliders with their approval cost; service funding sliders; loans with a credit rating; approval (the city's
   mood) worked out from taxes, services, pollution and the rest, with the top three complaints named; policies
   and decrees; and the failure ladder that ends a Classic or Tough game when the treasury stays empty.
5. RULES THAT ALREADY EXIST AND MUST NOT BREAK: Sandbox keeps free building and no upkeep; every charge and refund
   goes through world.treasury so undo still restores money; utilities never block building (Phase 4); every string
   is an i18n key and every number lives in src/data/*.json; the save gets version 8 with a migration and a test.
6. FINISHING STEPS: a test for every rule, variant and transition; play it at 1440 px and 375 px with an empty
   console; run lint, `npx tsc -b`, `npx vitest run`, the Phase 5 browser tests and `npm run build`; write
   docs/reviews/p-5-phase-for-claude-review.md and the Claude test-queue rows; report, then wait for my "yes"
   before committing; when the phase is approved, rewrite this file as the Phase 6 prompt (copy it to
   docs/prompts/old/ first).
```
