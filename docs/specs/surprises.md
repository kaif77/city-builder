# Surprises and running jokes

**Status:** approved by the owner's prompt of 2026-12-29, numbers to confirm. **Built 2026-12-29, unreviewed.**
Plan: `docs/plans/surprises-and-running-jokes.md`. Code: `src/engine/surprises.ts`, `src/fun/surprises.ts`, `src/render/decorMesh.ts`. Numbers: `src/data/surprises.json`.

## 1. Purpose
Moments that make a player say "what?!", and jokes that come back. Three rules: rare, never a punishment, never explained.

## 2. Core functionality
APPROVED: the statue arrives at 2,000 residents; 60 % and 45 % approval are its lines, read from the same 3-day average as the pace of growth; the big one happens once in a city. Other numbers PROPOSED.
- **Statue.** 60 % and more: polished, with flowers. 45 to 59 %: dusty. Below 45 %: a pigeon on its head, and the news and its card say that growth is slowing.
- **Gary** drives round a roundabout and the news counts the days. Without his roundabout he finds another or parks.
- **Wrong delivery.** The bench comes, and a giant rubber duck beside it. Keep it or send it back.
- **Pothole:** new, fixed, back. **Cone** on the statue, five sizes. **Pigeon:** a sandwich, a hat, a picnic table. **Mr. Pemberton** runs every year and never wins.
- **The house that moved** to the other side of its street. From 500 residents (PROPOSED), and only a home people live in. **The door in the hill** opens one day a year. **The tiny city** stands in one garden near the middle, seen only from close by.
- **Upside-down day** on 1 April. **The big one:** Gary in the soup stand, the pigeon under the cone.

## 3. Validation
The statue and the duck follow the rules of every yard piece. The house moves only where the ordinary move rules allow it.

## 4. Edge cases
The statue is taken away or built over: its jokes wait. The pothole's road is removed: another street. The door's ground is built on: another hill. No roundabout: no Gary and no big one. A Redo is waiting: no house moves.

## 5. Controls & UI
Click the statue: a card with "Move it" (green and red tiles as for every tool). Click the duck: "Send it back". Click Gary, the pothole, the door, the tiny city or the soup stand: it answers. Settings, Game: one switch.

## 6. Feedback
One line in the news, with the place. On Quiet none.

## 7. Effects on other systems
None. No money, no approval, no land value, no traffic.

## 8. Game balance
None.

## 9. Game modes
The same everywhere. In Sandbox the statue is always polished, because approval does not slow growth there.

## 10. Data & saving
`surprises`: how far each joke has come. Optional, so older saves start fresh. The statue and the duck are saved with the yard pieces.

## 11. Undo/redo
Moving and removing the statue, sending the duck back, and the house that moved are ordinary steps.

## 12. Performance
Once a day in the rules. On the map a few dozen boxes, at most 40 for the tiny city.

## 13. Platforms & inputs
Mouse and touch. While the statue is moved, the Yard panel opens folded so the map stays free.

## 14. Languages & accessibility
English. The upside-down line reads normally in a screen reader. With Reduced motion Gary is parked in his lane and nobody moves.

## 15. Stability & errors
Broken values in a save start fresh. Nothing happens during a fire or disaster.

## 16. Art & assets
Our own (`docs/ASSETS.md`). The statue is a plain figure with a hat and a plan.

## 17. Testing
`src/fun/surprises.test.ts`, `approved-designs.spec.ts` "surprises and running jokes" (1440 and 375 px).

## 18. Documentation & sign-off
Owner to confirm the numbers. The secret parts are not in the guide or release notes.

## 19. Variants
Eleven jokes and one meeting of them all.

## 20. Lifecycle
Each joke starts, repeats and waits when what it needs is gone. After the big one Gary drives the other way round.

## 21. Combinations & conversions
The cone sits on the statue and the pigeon on the cone.
