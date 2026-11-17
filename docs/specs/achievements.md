# Achievements & Mayor Profile

Status: draft · Phase: 14 · Owner sign-off: ☐ · Related: [game-modes](game-modes.md), [progression](progression.md)

## 1. Purpose
Long-term goals across all cities: badges with progress bars, a profile with personal bests and a rank ladder.

## 2. Core functionality
- Profile: name, rank (our ladder: Councillor → Deputy Mayor → Mayor → Governor, PROPOSED), minutes played, best population, scenario stars, styles used.
- Badges in `achievements.json`: `{id, nameKey, descKey, condition, progressMax}`; popup on unlock; list with progress bars and "Next up".
- Stored locally.

## 3. Validation
Not applicable - automatic.

## 4. Edge cases
Sandbox: population badges allowed? (PROPOSED: no, only Classic/Tough/Scenarios). Clearing saves keeps profile.

## 5. Controls & UI
Main menu → Profile.

## 6. Feedback
Badge popup with sound; feed post.

## 7. Effects on other systems
Rewards may unlock cosmetic items.

## 8. Game balance
Mix of easy and long goals.

## 9. Game modes
Sandbox excluded from most badges.

## 10. Data & saving
Profile saved separately from cities.

## 11. Undo/redo
Not applicable.

## 12. Performance
Checks daily.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
Translated.

## 15. Stability & errors
Profile corruption → rebuild from saves where possible.

## 16. Art & assets
Original badge icons.

## 17. Testing
Per badge (variants), Given its condition, Then unlocked once with popup; Given Sandbox, Then excluded badges stay locked.

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐.

## 19. Variants

| Badge (PROPOSED) | Condition |
| --- | --- |
| First Plan | save first city |
| Small Town | 500 residents |
| Growing City | 2,000 residents |
| Metropolis | 10,000 residents |
| Story Finished | finish a campaign |
| Three Stars | a campaign at ★★★ |
| Deep Pockets | 500,000 treasury |
| Hour Planner | 60 minutes played |
| Many Pens | districts in 7 styles |
| World Traveller | cities on 3 maps |
| Hundred Days | city 100 days old |
| Big Map | city on a 384 map |
| Car-free | 20,000 residents with transit share ≥ 60 % |
| Debt Free | repay 3 loans early |
| Survivor | survive 5 outbreak nights |

> REVIEW (2026-11-17): the **Survivor** badge needs outbreak mode, which the owner excluded from the MVP
> (`outbreak-mode.md`, DECISIONS 2026-11-17). Defer this badge to after v1 with the rest of the feature; do not
> build or award it in the MVP. The row is kept as written, not deleted.

## 20. Lifecycle
Locked → In progress → Unlocked.

| From | To | Condition |
| --- | --- | --- |
| In progress | Unlocked | progress = max |

## 21. Combinations & conversions
Not applicable.

## Out of scope
Platform achievements (Steam etc.).

## Open questions
1. Exclude Sandbox from badges?
