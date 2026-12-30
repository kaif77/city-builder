# Education

Status: approved (owner, 2026-11-17, as written) · Phase: 6 · Owner sign-off: ☑ 2026-11-17 · Related: [services](services.md), [population-demand](population-demand.md), [buildings](buildings.md)

## 1. Purpose
Schools raise the education level of residents, which unlocks offices and high-tech jobs and raises tax income. Shared service rules: [services](services.md).

## 2. Core functionality

**Changed 2026-12-28 (play-test 20k, owner's answers):** every school type is counted by itself against the pupils of its own level. The library is not a school and never covers Education.
- Levels: primary, high school, university. Each child/adult needs a place at the level for their age; graduates move up one level after a term. **Term lengths approved by the owner 2026-11-18: school 30 game days, university 60 game days** (a game day is 2 real minutes, so a term is visible in a session; Tough ×1.5 still applies).
- Reach by foot (schools) or road (university).
- Education shares drive office demand and job matching.

## 3. Validation
Standard service placement ([services](services.md)). University locked below 6,000 residents: `msg.lock.population`.

## 4. Edge cases
No primary school but a high school: children wait (no skipping levels). Over-capacity: farthest pupils uncovered.

## 5. Controls & UI
Services → Education tab; Education layer; Townsfolk schooling section.

## 6. Feedback
School buses, playground animation; posts "Kids are learning".

## 7. Effects on other systems
Office demand, job matching, approval (+), land value (+).

## 8. Game balance
Exploit: universities only → no primary pupils graduate up.

## 9. Game modes
Same; Tough: terms × 1.5.

## 10. Data & saving
Education level counts per building.

## 11. Undo/redo
As [services](services.md).

## 12. Performance
Part of the services pass.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
As services.

## 15. Stability & errors
As services.

## 16. Art & assets
Schools with playgrounds; university campus; 3 LODs.

## 17. Testing
- Per variant, Given placement, Then pupils served up to capacity.
- Given no primary, Then high school pupils stay 0.
- Given 1 year, Then primary graduates move to high school eligibility.
- University locked below 6,000.

## 18. Documentation & sign-off
Status approved 2026-11-17 (owner, as written). Owner sign-off ☑ 2026-11-17.

## 19. Variants

| Building | Level | Pupils | Reach | Cost | Upkeep/day | Unlock |
| --- | --- | --- | --- | --- | --- | --- |
| Kindergarten | pre-school | 600 | 600 m foot | 3,200 | 40 | start |
| Primary school | primary | 1,700 | 800 m foot | 6,500 | 80 | start |
| High school | high | 1,500 | 1.5 km foot | 15,000 | 150 | 2,000 res |
| Library | all (+10 % speed) | 30,000 | 2 km road | 8,400 | 60 | 1,000 res |
| University | university | 2,400 | 4 km road | 30,000 | 300 | 6,000 res |

## 20. Lifecycle
As [services](services.md); pupils: Enrolled → Graduated → next level.

| From | To | Condition |
| --- | --- | --- |
| Enrolled | Graduated | term completed with coverage |

## 21. Combinations & conversions
Library speeds graduation of covered pupils by 10 %.

## Out of scope
Teachers as citizens.

## Open questions
1. ~~Term lengths?~~ Settled 2026-11-18 (owner): school 30 game days, university 60.


**Changed 2026-12-29 (owner's design of 2026-12-28):** a full school can have bigger classes: more places, longer school years. Rules: `building-ideas.md`.
