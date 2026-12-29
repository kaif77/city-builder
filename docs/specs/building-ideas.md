# Building ideas: one idea for each kind of building

**Status:** approved by the owner's prompt of 2026-12-29, numbers to confirm. **Built 2026-12-29, unreviewed.**
Design: `docs/DECISIONS.md`, 2026-12-28, "Each building gets its own idea". Code: `src/engine/buildingIdeas.ts`, `deathcare.ts`, `decisionEffects.ts`, `decisions.ts`.

## 1. Purpose
Every kind of building has something of its own to think about, now and then, and never all at once.

## 2. Core functionality
APPROVED: 20 spaces at first, one more every 5 days, warning at 5 left, the four choices. All other numbers PROPOSED.
- **Cemetery.** 20 spaces, one more every 5 days. At 5 or fewer free spaces in the whole city it warns, with the days left at today's pace. At 0 it stays under "Needs you now"
  and takes nobody until a space opens. Choices on its card: more ground (15 spaces for 2,500, three times), another cemetery, a crematorium, a memorial park.
- **Power store.** An add-on for one power plant, 30 % of its price. Each hour spare power goes in, up to 20 % of the plant's output. When the city is short it gives up to 40 % of the output, for 48 hours when full.
- **Bigger classes.** 30 % more places in one school; its pupils need a third longer for a school year. 10 % of the school's price, once. Back to small classes is free.
- **Landfill.** When full it can become a town square on the same ground, for 40 % of that card's price.
- **Questions** (city-decisions.md), each with three answers: winter flu, where the police look, safety visits, something in the park, full buses, a dry summer.

## 3. Validation
Money is checked before every purchase. A store only on a plant that makes power. Classes only in schools, not libraries. A park only from a full landfill.

## 4. Edge cases
Old save with more than 20 used: 20 free spaces are added. Two cemeteries: the first takes people until it is full, then the next. A closed one gains no spaces. A cemetery still being built gains none.
A broken plant's store gives nothing. Replacing a plant loses its store. The store looks at the whole city's power, so with two separate networks it may help the wrong one (known limit).

## 5. Controls & UI
A part of the building's own card, with buttons. "See the choices" in "Needs you now" opens that card. A question about a place has "Show the place".

## 6. Feedback
The warnings `cemeteryLow`, `cemeteryFull` and `schoolFull`, each with where it is and what to do. The calendar names the day the cemeteries fill.

## 7. Effects on other systems
Illness, crime, fire risk, traffic, buses, water and the neighbours' approval, only while an answer lasts. The power forecast counts what the stores can give.

## 8. Game balance
One cemetery keeps up with about 9,000 people. A question's gain and loss are always shown first.

## 9. Game modes
Sandbox: more ground is free and without end, the store and classes are free, nobody asks questions.

## 10. Data & saving
On the building: `spaces`, `spaceDays`, `extended`, `bigClasses`, `store.charge`. On a decision: `place`. All optional, so old saves load.

## 11. Undo/redo
Every purchase is one undo step. More ground cannot be undone once somebody lies there.

## 12. Performance
The store asks for the utilities once an hour and only redraws when it starts or stops giving. Schools are checked with the coverage that is kept anyway.

## 13. Platforms & inputs
Same on phone and desktop.

## 14. Languages & accessibility
English. Real buttons, no meaning in colour alone.

## 15. Stability & errors
Broken values in a save fall back to safe ones.

## 16. Art & assets
None new.

## 17. Testing
`buildingIdeas.test.ts` (25 cases), `deathcare.test.ts`, the 50-year test, `approved-designs.spec.ts` "each building its own idea" (1440 and 375 px).

## 18. Documentation & sign-off
Owner to confirm the numbers.

## 19. Variants
Four ideas on cards, six as questions.

## 20. Lifecycle
Cemetery: room, few left, full, room again or memorial park. Store: empty, filling, full, giving. Classes: small, big, small. Landfill: filling, full, park.

## 21. Combinations & conversions
A crematorium relieves full cemeteries. A library still makes bigger classes 10 % faster. A park event on a park that is removed ends with its days.
