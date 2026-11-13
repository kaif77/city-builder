# Game Modes: Sandbox, Classic, Tough, Scenarios

Status: draft · Phase: 12 (scenarios), 14 (modes) · Owner sign-off: ☐ · Related: [budget-taxes](budget-taxes.md), [loans-credit](loans-credit.md), [disasters](disasters.md), [achievements](achievements.md)

REVIEW: the Build Guide and Agent Build Spec use **Career / Sandbox / Scenarios (campaigns + challenges)**. This audit's brief names **Sandbox / Classic / Tough / Scenarios**. This spec maps Career → Classic and adds Tough as a harder Classic (PROPOSED). Owner to confirm.

## 1. Purpose
Let players choose how they want to play: freely build, run a real city, face a hard challenge, or follow goals.

## 2. Core functionality
- **Sandbox:** money ∞, everything unlocked, no failure, no random disasters, budget shows decrees only.
- **Classic:** start money, unlocks by population, loans and credit, failure ladder (voted out / taken over).
- **Tough:** Classic plus higher costs and upkeep, stronger weather and random disasters, faster failure ladder.
- **Scenarios:** campaigns (stages, goals, bonuses, forks, story popups, difficulty Casual/Advanced) and challenges (one rule or crisis; Daily Challenge changes at midnight, same seed for all, local best score and streak; replay last 6 days).
- Mode chosen in the New City wizard; can switch Classic → Sandbox (one-way, PROPOSED; marks the city as Sandbox).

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

## 8. Game balance
Tough multipliers tuned by the 50-year simulation test. Exploit: Sandbox→Classic blocked.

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

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐. REVIEW at top must be resolved.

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
1. Confirm mode names (Classic/Tough vs Career).
2. Allow Classic → Sandbox switch?
3. Number of scenarios at launch (3 PROPOSED)?
