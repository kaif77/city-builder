# CONTINUE PHASE 16 — Finish the release (written 2026-12-27, after the play-test pass)

Paste this into a new session:

---

You are working on **Terra Nova**, a calm browser city-builder in this repo, with the owner in the loop. Follow
`AGENTS.md`; if you are not Claude, follow its Freebuff hand-off rule.

Read first: `AGENTS.md`; the Agent Build Spec; `docs/DECISIONS.md` (the 2026-12-27 entry and the Phase 16 entries);
`docs/PROGRESS.md` (the two newest entries); `docs/specs/README.md`; `docs/phases/phase-16.md`;
`docs/specs/performance.md`; `docs/specs/pwa-release.md`; `docs/reviews/phase-16-release-checklist.md`;
`docs/reviews/play-test-2026-12-27.md`; `docs/plans/GAME_IMPROVEMENT_PLAN.md`. **Stop and name any of those specs that is not approved.**

## Where the work stands

- **Phase 16 pieces P-16.1 to P-16.5 are built** and committed locally: speed budgets, installable app, update and
  rollback, crash handling, About/Credits/Privacy/Terms. A preview is hosted (P-16.6); production is **not** deployed.
- **The 2026-12-27 play-test pass is finished**: 24 groups of bugs fixed and the animation improved. The
  commits are local; nothing has been pushed.
- The hosted preview is older than these fixes. It needs a new preview deployment, with the owner's yes.

- **A second pass played the game to 10,000 people** and built 28 of the 34 points in
  `docs/plans/GAME_IMPROVEMENT_PLAN.md`. Check `git status` first: the owner may not have approved those commits yet.

## What is left

0. The six open points of the improvement plan: C6 (one-tile road extension), C7 (unemployment and homes demand), C8
   ("Now open" messages), E5 (people on pavements), E6 (reach ring), F6 (shorter Services panel).

1. The unticked rows in `docs/reviews/phase-16-release-checklist.md`. Most need the owner: a real install, reading the
   Privacy and Terms wording, the analytics and crash-report choices, playing the hosted build, the go for production.
2. The owner's answers to "Left for the owner" in `docs/reviews/play-test-2026-12-27.md`. Do not change balance or an
   approved rule without an answer.
3. Version 1.0.0 only when the owner approves the MVP.

Give a **5-line plan** and wait for the owner's **"go"** before coding.

## Finish with

Tests for every rule, variant and transition; lint, `tsc -b`, unit tests, browser tests and the build all clean; small
commits, each only after the owner's yes; the "Phase 16 done" report; status updates in `docs/specs/README.md`; and
this file rewritten for what comes next (the old one copied to `docs/prompts/old/` first).

**Running the browser tests on this Mac:** without the graphics chip four at a time overload it and tests time out.
Chromium launched with `--use-angle=metal --enable-gpu` runs them several times faster.

**Run them against the build, not a dev server:** set `E2E_PORT` to a free port. A dev server already on 4173 is reused
silently, and then the offline tests fail because the service worker exists only in the production build.
