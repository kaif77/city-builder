# City needs and the pace of growth

Status: approved by the owner's prompt of 2026-12-29, numbers marked PROPOSED to confirm · Built 2026-12-29, unreviewed · Related: [approval](approval.md),
[services](services.md), [population-demand](population-demand.md), [city-info-feed](city-info-feed.md)

Designs: `docs/DECISIONS.md`, 2026-12-28, "City needs: people ask for the necessary buildings" and "Low approval slows growth".
Numbers: `src/data/cityNeeds.json`. Code: `src/engine/cityNeeds.ts`, `src/ui/NeedsTab.tsx`.

## 1. Purpose
A growing city asks for the buildings it needs, so a town of 27,000 never again has no cemetery without hearing of it. Approval then matters: it sets how fast people move in.

## 2. Core functionality
People ask from: primary school and clinic 500, police and fire 1,000, cemetery and park 2,000, high school 3,000, bus line 5,000 residents.
Pressure: day 1 a resident asks in City talk; day 5 it stands under "Needs you now"; day 10 approval falls by 1, then 1 more every 5 days (PROPOSED), at most 4 for
one need and 10 together. Once built the loss is gone in 2 days and a resident says thank you. The player may press "Stop asking" and live with it.

Growth pace from 2,000 residents, by the average approval of the last 3 closed days: 60 % and more 1.1×; 45 to 59 % normal; 35 to 44 % half; 25 to 34 % a quarter;
below 25 % 0.05× (PROPOSED). Casual never goes below half. It slows how fast people move into homes and how many homes start each night. The demand bar and its
10 % floor do not change, workplaces are not slowed, and nobody is made to leave.

## 3. Validation
A need is never ticked off by hand: it is read from what stands, works and reaches people.

## 4. Edge cases
Reaches less than 10 % (PROPOSED): counts as missing. A full cemetery is closed; a crematorium will do. No pupils of that age: no school is missing. While one is being
built, the days stop. Lost again: it starts at day 1. The city shrinks below the size: nobody asks and the loss fades. One bad day does not change the pace.

## 5. Controls & UI
The Approval card has a tab "City needs": green, amber or red with a sign and a word, what each thing is good for, "Build one", "Show", "Stop asking". Below it, what comes next.

## 6. Feedback
City talk (one need at a time), "Needs you now", "Fixed today", a thank-you. Slow growth: "Growth is at half speed because approval is 42 %", with a button to the tips;
the same line stands beside the Homes bar.

## 7. Effects on other systems
Approval gets one new line, "Things the city is missing". Crime, illness and uncollected bodies already lower approval for the same lack: only the larger of the two counts.

## 8. Game balance
At most 10 points together. The 50-year city test passes.

## 9. Game modes
Classic, Tough and scenarios: as above. Sandbox: the list is advice, no loss, no warnings, normal growth.

## 10. Data & saving
`needs[]` with id, days, loss, refused; missing in older saves, which start at the first step. The 3-day average is read from the saved history.

## 11. Undo/redo
Not applicable: nothing here is a build action. Undoing a building makes the need missing again the next day.

## 12. Performance
Once a day, from sums that exist already; one short loop for each home in the approval sum.

## 13. Platforms & inputs
Mouse, touch, keyboard; fits 375 px.

## 14. Languages & accessibility
Every colour has a sign and a name for screen readers.

## 15. Stability & errors
Junk in a save is repaired; unknown needs are dropped.

## 16. Art & assets
None. All words are our own.

## 17. Testing
`cityNeeds.test.ts` (each size and one below, each step, both limits, no double charge, built, lost, refused, Sandbox, saves; each row of the growth table, 1,999 and
2,000 residents, Casual, one bad day, recovery), `approved-designs.spec.ts`.

## 18. Documentation & sign-off
Owner sign-off ☐.

## 19. Variants
Eight needs in three kinds: reach of a service, places in a school, a running bus line.

## 20. Lifecycle
Not asked → asked (day 1) → reminded (day 5) → costs approval (day 10 to 25) → building → met. Any step → refused and back.

## 21. Combinations & conversions
With the owner's design "Growing cities need more care" (part 4): needs ask whether something is there, that design asks whether it keeps up.
