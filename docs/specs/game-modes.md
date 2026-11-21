# Game Modes: Sandbox, Classic, Tough, Scenarios

Status: approved 2026-11-19 · **built & tested (Phase 12 scenarios + Phase 14 modes, 2026-11-19)** · Phase: 12 (scenarios), 14 (modes) · Owner sign-off: ☑ · Related: [budget-taxes](budget-taxes.md), [loans-credit](loans-credit.md), [disasters](disasters.md), [achievements](achievements.md)

**Owner decision (2026-11-13):** modes are **Sandbox / Classic / Tough / Scenarios**. "Career" in older documents means Classic. Starting money approved: Classic 100,000, Tough 50,000, Sandbox unlimited.

## 1. Purpose
Let players choose how they want to play: freely build, run a real city, face a hard challenge, or follow goals.

## 2. Core functionality
- **Sandbox:** money ∞, everything unlocked, no failure, no random disasters, budget shows decrees only.
- **Classic:** start money, unlocks by population, loans and credit, failure ladder (voted out / taken over).
- **Tough:** Classic plus higher costs and upkeep, stronger weather and random disasters, faster failure ladder.
- **Scenarios:** campaigns (stages, goals, bonuses, forks, story popups, difficulty Casual/Advanced) and challenges (one rule or crisis; Daily Challenge changes at midnight, same seed for all, local best score and streak; replay last 6 days).
- Mode chosen in the New City wizard; can switch Classic → Sandbox (one-way, approved 2026-11-19; marks the city as Sandbox).

### Stars (PROPOSED, added 2026-11-19 — approved with the spec)

| Stars | Earned when |
| --- | --- |
| ★☆☆ | the campaign is cleared (the final stage's goals are met) |
| ★★☆ | cleared **and** every bonus goal of every stage was met |
| ★★★ | ★★☆ **and** every stage was finished within its `parHours` |

A stage's `parHours` comes from `scenarios.json`; it is always shorter than the stage's `hours`
limit except in Casual, where `hours` is generous. Stars are kept per campaign in the local
profile; a later, better run replaces the old score.

### Failure (PROPOSED, added 2026-11-19 — approved with the spec)

| Difficulty | A missed deadline | Any other failure |
| --- | --- | --- |
| Casual | the stage keeps running and only the star is lost (a soft deadline) | none — Casual never fails |
| Advanced | the stage fails at once with "Out of time" and Retry | none — a campaign is never lost to money |

A challenge fails the same way: a soft deadline in Casual, "Out of time" in Advanced. The Daily
Challenge has a soft deadline in both difficulties, because it is one attempt a day.

### Daily Challenge score (PROPOSED, added 2026-11-19 — approved with the spec)

`score = 100 × goals met + 50 × bonus goals met + population ÷ 10 + 2 × hours left + treasury ÷ 1,000
+ 250 × stars`. Every part is a number in `scenarios.json → scoring`. The score is rounded down,
never negative, and stored as the day's local best. A streak counts a day once its challenge has
been **finished**; a missed day breaks it.

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Switch Sandbox → Classic | `msg.modes.noDowngrade` → "A Sandbox city can't become Classic." |
| Scenario action not allowed | `msg.scenario.locked` → "This scenario doesn't allow that." |
| Scenario time limit reached (strict) | end screen "Out of time" |

## 4. Edge cases
Scenario with a fork: choice saved; cannot change after. Daily challenge started before midnight and finished after: counts for the start day.

## 5. Controls & UI
New City wizard tabs: Free play / Scenarios / Challenges; objective card on the right during scenarios with ticks, timers ("holding… 4 h to go"), bonus stars, deadline.

## 6. Feedback
Stage popups; "Cleared ★★☆ — the city's yours, keep playing"; failure screens with Reload.

## 7. Effects on other systems
Multipliers for costs, upkeep, demand, disasters, unlocks (`modes.json`).
A scenario sets its own start money and its own goal list (`scenarios.json`); Advanced also
multiplies build prices by 0.7 (`scenarios.json → difficulties.advanced.costMult`).

## 8. Game balance
Tough multipliers tuned by the 50-year simulation test. Exploit: Sandbox→Classic blocked.
The daily score weights and the star/failure rules are the approved values above; they live in
`scenarios.json → scoring`, `stars` and `difficulties`.

## 9. Game modes
This feature defines them.

## 10. Data & saving
`mode`, `difficulty`, `scenario{id, stage, goals, fork, startedDay}`.

## 11. Undo/redo
Mode switch not undoable (confirmation required).

## 12. Performance
Goal checks hourly ≤ 0.5 ms.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
Scenario stories in our own words; translated.

## 15. Stability & errors
Unknown scenario id on load → city continues as Classic with a notice.

## 16. Art & assets
Scenario cover art (original).

## 17. Testing
- Per mode (variants), Given a new city, Then its multipliers and rules apply.
- Given Sandbox → Classic, Then `msg.modes.noDowngrade`.
- Given a campaign goal held for N hours, Then the stage completes.
- Given a fork choice, Then the matching goals load.
- Given strict deadline passed, Then "Out of time".
- Given daily challenge, Then same seed for all players that day.
- Given a cleared campaign, Then ★☆☆; with every bonus goal, ★★☆; with every stage inside its par hours, ★★★.
- Given a Casual stage whose deadline passed, Then play continues and no star is earned for it.
- Given an Advanced stage whose deadline passed, Then "Out of time" and a Retry.
- Given a finished daily, Then the score follows §2's formula and the streak grows once.
- Given a day skipped, Then the streak is 0 on the next finish; the last six days can still be replayed.

## 18. Documentation & sign-off
Status **approved** (2026-11-19). Owner sign-off ☑. Mode names and starting money decided by the
owner on 2026-11-13; the star, failure and daily-score rules and every open question were answered
on 2026-11-19 (see the spec's Open questions and `docs/DECISIONS.md`).

## 19. Variants

| Mode | Start money | Costs | Upkeep | Loans | Disasters | Failure |
| --- | --- | --- | --- | --- | --- | --- |
| Sandbox | ∞ | free | none | hidden | manual | none |
| Classic | 100,000 | ×1 | ×1 | yes | manual (random optional) | voted out / takeover (12 months) |
| Tough | 50,000 | ×1.25 | ×1.25 | interest +2 | random on | takeover (6 months) |
| Scenario: campaign | per story | per story | per story | per story | per story | goals/deadline |
| Scenario: challenge | per rule | per rule | per rule | per rule | per rule | goals |

## 20. Lifecycle

```text
Scenario: Briefing ─▶ Stage 1 ─▶ … ─▶ (Fork) ─▶ Final stage ─▶ Cleared (★0–3) ─▶ Free play
                                    └──deadline (strict)─▶ Failed ─▶ Retry
```

| From | To | Condition |
| --- | --- | --- |
| Stage n | Stage n+1 | all goals held |
| Final | Cleared | goals met |
| any | Failed | strict deadline |

## 21. Combinations & conversions
Classic → Sandbox one-way.

## Out of scope
Online co-op (backlog), global leaderboards (needs server).

## Open questions
1. ~~Confirm mode names~~ — decided: Sandbox / Classic / Tough / Scenarios.
2. ~~Allow Classic → Sandbox switch?~~ — **yes**, one-way, with a confirmation; the city is then
   marked Sandbox. Sandbox → Classic stays blocked with `msg.modes.noDowngrade`.
3. ~~Number of scenarios at launch (3 PROPOSED)?~~ — **3 campaigns of 3 stages**, each with one
   fork; **4 challenges**; **3 Daily Challenge difficulties are not a thing** — the daily has one
   rule set and a soft deadline.
4. ~~Star, failure and daily-score rules~~ — written in §2 on 2026-11-19 and approved with the spec.
