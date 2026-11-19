# Phase 10 — Disasters

Status: **built 2026-11-18** (Freebuff, unreviewed by Claude) · Plan source: *Agent Build Spec — Original City Builder.md* section 11

**Goal:** Fire spread, tornado, earthquake, meteor, flood, aftermath tools.

## Specs used in this phase

| Spec | Status |
| --- | --- |
| [disasters](../specs/disasters.md) | approved 2026-11-18 (as written) · **tested** |
| [fire](../specs/fire.md) | approved 2026-11-17 · **tested** (Phase 6 slice + this phase's spread) |

## Plan (5 lines)

1. Make fire spread by the approved wind with a two-ignitions-an-hour cap, and let the Fire tool work in every mode.
2. Build one disaster engine (`disasters.ts` + `disasters.json`): tornado, earthquake, meteor (10 s shadow), flood, plus the random schedule the modes use and the −10 approval dip.
3. Add the aftermath: clear the rubble, rebuild one ruin, repair the streets, and Sandbox's one-hour restore.
4. Give it a screen: the rail's Disasters panel, the green/red disaster footprint, the alert card with Show/Pause, and the phone layout.
5. Finish with the developer panel, six feed templates, save **19** and its migration, every rule tested, the browser cases and this report.

## Pieces

| Piece | What it is | Status |
| --- | --- | --- |
| P-10.1 | Fire that spreads: wind weights, the two-an-hour cap, the Fire disaster tool (works in Sandbox), the rebuild price on every ruin | ✅ built · unreviewed by Claude |
| P-10.2 | The disaster engine and the four new disasters: tornado path, 300 m earthquake with secondary fires, meteor with a 10 s shadow, flood's three closed days, the random schedule | ✅ built · unreviewed by Claude |
| P-10.3 | Aftermath tools: Clear the rubble (400/ruin), Rebuild one ruin (50 % of its price), Repair the streets (60/tile), Sandbox's one-hour restore; wrecked tiles close road walks | ✅ built · unreviewed by Claude |
| P-10.4 | The Disasters screen: rail button, five cards, counts, random switch, aftermath buttons, the alert card (Show/Pause/Dismiss), the disaster footprint, the 375 px layout | ✅ built · unreviewed by Claude |
| P-10.5 | The developer panel (Ctrl+Shift+D): add money, skip a day, spawn each disaster, next random now, unlock everything, live counts and FPS | ✅ built · unreviewed by Claude |
| P-10.6 | Feed posts, save 19, i18n, the 20 engine cases + 3 browser cases, the play-test pass, the reference comparison and this report | ✅ built · unreviewed by Claude |

## Answers recorded before building (owner, 2026-11-18)

All twenty recommended defaults were approved in one go; they are written out in `docs/DECISIONS.md`
(2026-11-18 — Phase 10 answers and build), with the four items that remain "Assumed, owner to confirm".

## Done when

- Every spec above is marked **tested** in [`/docs/specs/README.md`](../specs/README.md). ✅
- Every validation rule, variant row and lifecycle transition in those specs has a passing test. ✅
  (`disasters.test.ts` 20 cases, `save.test.ts` v19 case, `tests/e2e/phase10.spec.ts` 3 cases)
- Owner has played the build and approved the phase. ☐ — waits for "Approve phase 10".
