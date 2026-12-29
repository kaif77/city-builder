# Growing cities need more care

Status: approved by the owner's prompt of 2026-12-29, numbers marked PROPOSED to confirm · Built 2026-12-29, unreviewed · Related: [fire](fire.md), [garbage](garbage.md),
[pollution](pollution.md), [police](police.md), [buildings](buildings.md)

Design: `docs/DECISIONS.md`, 2026-12-28, same title. Numbers: `src/data/growingCare.json`. Code: `src/engine/growingCare.ts`, `fire.ts`, `smoke.ts`, `crime.ts`.

## 1. Purpose
Bigger buildings bring more care with them, so a grown city is more than a bigger village, and the player is told before anything gets harder.

## 2. Core functionality
- Fire risk by level: ×1 / 1.15 / 1.3 / 1.5 / 1.7. A working fire station within 1 km by road halves it.
- Rubbish by level: ×1 / 1.05 / 1.1 / 1.15 / 1.2 for each person (PROPOSED). A level already holds half as many people again, so little is added.
- A home in thick smoke (air band 3 and worse, PROPOSED) has a sign on the map; its card names where the smoke comes from. Smoky homes of one neighbourhood
  (24 by 24 tiles, PROPOSED) share one sign with their number, and a click opens the nearest of them: one sign per home hid the town in the fair play of 2026-12-29.
- The Police panel says how much crime unemployment adds today. It is not added again.

## 3. Validation
None: nothing is refused.

## 4. Edge cases
A station that reaches a building but is farther than 1 km does not halve its risk; it still keeps fire from spreading, as before. A closed station counts for nothing.
A city that falls below 1,000 residents has none of this, and is not warned a second time.

## 5. Controls & UI
Two lines on a building's card: its level's risk, and whether a station is near.

## 6. Feedback
Warnings before the rule is real: tall buildings from day 1 at 1,000 residents (real on day 6), rubbish on day 11 (real on day 16, only when the trucks run short). PROPOSED days.

## 7. Effects on other systems
Landfills fill sooner; the needed trucks rise by at most a fifth.

## 8. Game balance
Never above today's risk times 1.7, and below today's risk everywhere near a station. The 50-year city test passes.

## 9. Game modes
Classic, Tough (its own ×1.5 stays on top) and scenarios. Sandbox: nothing.

## 10. Data & saving
`careDays`, 0 to 16. An older save starts at 0, so a big old city is warned first too.

## 11. Undo/redo
Not applicable.

## 12. Performance
One street walk from all stations each night; the list of tall buildings is kept until something changes.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
Signs have a shape and a colour; every rule is also said in words.

## 15. Stability & errors
Junk in a save counts as 0.

## 16. Art & assets
A cloud sign, our own drawing.

## 17. Testing
`growingCare.test.ts`: every level with and without a near station, a station that reaches but is not near, no spread where covered, 999 and 1,000 residents, each warning day, saves, Sandbox.

## 18. Documentation & sign-off
Owner sign-off ☐.

## 19. Variants
Levels 1 to 5; homes, shops, offices and industry alike.

## 20. Lifecycle
Below 1,000 residents → warned → real → a station near or more trucks → quiet.

## 21. Combinations & conversions
With [city needs](city-needs.md): that list asks for the first station, this rule asks for the next ones.
