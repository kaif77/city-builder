# City decisions, and what neighbourhoods want

Status: approved by the owner's prompt of 2026-12-29, numbers marked PROPOSED to confirm · Built 2026-12-29, unreviewed · Related: [approval](approval.md),
[districts](districts.md), [city-info-feed](city-info-feed.md)

Design: `docs/DECISIONS.md`, 2026-12-28, "Choices that make the player think", parts 2 and 4. Numbers and questions: `src/data/decisions.json`.
Code: `src/engine/decisions.ts`, `neighbourhoods.ts`, `src/ui/DecisionCard.tsx`.

## 1. Purpose
Questions with no perfect answer, so that playing is more than clicking.

## 2. Core functionality
From 500 residents (PROPOSED) somebody asks every 5 to 7 days. The card shows who asks, two or three answers, and the good and bad side of each: money now, money a day,
approval, from which day and for how long. The result comes 1 to 4 days later with a line in the news. The question stays open 3 days; no answer costs 1 approval for 4 days.

### 2b. Neighbourhoods
A district the player painted, with 200 residents or more (PROPOSED), has a character: well-off where the ground is worth 65 or more, workers where half live in medium or
high homes, families otherwise. Families want a school and quiet, workers want jobs within 1 km, well-off people want parks. All met: +3 mood there. None met: −2 (PROPOSED).

## 3. Validation
An answer that costs more than the treasury holds cannot be chosen, and says so.

## 4. Edge cases
No question while something burns or a disaster runs. Questions about parks, buses, schools and so on come only to cities that have them. None of the last 6 questions
comes back, unless the city has no other. The price is fixed when the question is asked.

## 5. Controls & UI
"Decide" in "Needs you now" opens the card. "Decide later" closes it. Questions: Normal, Less often (12 to 14 days, PROPOSED), Never; on the card and in the messages panel.
The Districts card says who lives there, what they want, and what is missing.

## 6. Feedback
"Needs you now" until answered, with its own words on the last day; the result as news.

## 7. Effects on other systems
Two new approval lines, "What you decided" (at most 4 either way, PROPOSED) and "What the neighbourhoods want".

## 8. Game balance
No answer costs more than 1,000 for each 1,000 residents or moves approval by more than 3, and no answer is best at everything.

## 9. Game modes
Not in Sandbox.

## 10. Data & saving
`decisions`: pace, days to the next one, the open question, running effects, the last 6. Missing in older saves: the first question comes in 5 days.

## 11. Undo/redo
An answer is a promise and cannot be undone. The card shows every effect first.

## 12. Performance
Once a night. Neighbourhoods are only read when districts are painted.

## 13. Platforms & inputs
All; the card fits 375 px.

## 14. Languages & accessibility
Good and bad sides have a sign as well as a colour.

## 15. Stability & errors
Unknown questions and junk in a save are dropped.

## 16. Art & assets
The faces of the residents, which are ours. All questions, answers and results are our own writing.

## 17. Testing
`decisions.test.ts`: the days between questions at each setting, every answer of every question does what its card says, no answer, no money, saves, each kind of neighbourhood.

## 18. Documentation & sign-off
Owner sign-off ☐.

## 19. Variants
13 questions, 39 answers; 3 kinds of neighbourhood.

## 20. Lifecycle
Waiting → asked → answered or run out → waiting for the result → working → over.

## 21. Combinations & conversions
Results add up within the limit of 4.


**Changed 2026-12-29 (owner's design of 2026-12-28):** an answer can also change something in the city for some days (illness, crime, fire risk, traffic, buses, water), and a question can be about one place on the map. Six questions use this. Rules: `building-ideas.md`.
