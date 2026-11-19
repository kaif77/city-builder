# Phase 12 — Scenarios

Status: **built 2026-11-19, waiting for the owner's play and "Approve phase 12"** · Plan written 2026-11-19 ·
Mode: **whole phase** (AGENTS.md) · Plan source: *Agent Build Spec — Original City Builder.md* section 11

**Goal:** a campaign of stages with goals, bonuses, forks and story popups; challenges with one rule; the
Daily Challenge with its seed, local best and streak; and the scenario side of Casual / Advanced.

## Specs used in this phase

| Spec | Status |
| --- | --- |
| [game-modes](../specs/game-modes.md) | **approved 2026-11-19** (star, failure and daily-score rules written in as PROPOSED and signed off) · **tested 2026-11-19** |

## The 5-line plan

1. Data and the runner: `scenarios.json` (3 campaigns × 3 stages, 4 challenges, the daily, the score weights) and
   `scenarios.ts` (goals, holds, deadlines, stars, forks, the saved state).
2. Win/lose: the two endings, the Casual overtime rule, Advanced's "Out of time", Retry and the profile record.
3. Forks and story popups; then challenges and their rules (`noLoans`, `taxCap`, `forcedDisasters`, `jamWatch`).
4. The Daily Challenge and its browser profile (UTC seed, local best, streak, the last six days).
5. The wizard's three tabs, the objective card and the popups, i18n and feed posts, save 21, tests, docs.

## Pieces (ticked = finished, with its tests and its review note)

| Piece | What | Ticked |
| --- | --- | --- |
| P-12.1 | Scenario data + the runner (`scenarios.json`, `scenarios.ts`) | ☑ |
| P-12.2 | Goals, holds, deadlines, stars and the two endings | ☑ |
| P-12.3 | Forks and the story popups | ☑ |
| P-12.4 | Challenges and their four rules (`scenarioRules.ts`) | ☑ |
| P-12.5 | The Daily Challenge, `profile.ts` (best, streak, last six days) | ☑ |
| P-12.6 | Wizard tabs, picker, objective card, phone layout; Classic → Sandbox switch | ☑ |
| P-12.7 | i18n, feed posts, the finished quests engine (`quests.ts`) | ☑ |
| P-12.8 | Save 21 + migration, the full test run, the reference comparison | ☑ |

## Done when

- Every spec above is marked **tested** in [`/docs/specs/README.md`](../specs/README.md). ☑
- Every validation rule, variant row and lifecycle transition in those specs has a passing test. ☑
- Owner has played the build and approved the phase. ☐ (waiting)

## Carried over from Phase 11 (not this phase's work)

- Whether a signal should get a real 30 s green/red cycle (DECISIONS 2026-11-19 #4) — owner to decide.
- Whether control pricing stays (now built, #5) and whether service rules read congested travel time (#9).
- The recorded baseline browser failures listed in PROGRESS.md; nothing since Phase 6 is committed; no sound.
- The quests panel is no longer a greyed shell (P-12.7 finished it).

## Verification pass (2026-11-19, after the done report)

| Item | Result |
| --- | --- |
| Campaign played to the **Cleared** screen | ☑ ★☆☆, profile and feed written, both buttons live |
| Daily Challenge played to its **score** screen | ☑ ★★☆, Score 1,786, best/streak/date stored |
| Whole browser suite | ☑ 162 passed / 7 failed / 18 skipped; 4 baseline, 3 ours — all 3 fixed |
| Simplification pass (behaviour unchanged) | ☑ dead event kind, no-op clone, dead ternaries, unused goal vars, two dead keys |
| Re-check after the edits | ☑ lint, `tsc -b`, 146 unit tests, 4 browser cases |

Details: `docs/reviews/2026-11-19-phase-12-cleared-and-daily-verify.md`. Open, not fixed: loading a save into
play (Phase 14), the city's mode after "Keep playing" (owner's word).
