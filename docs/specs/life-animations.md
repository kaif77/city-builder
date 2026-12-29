# Life animations: movement that tells you something

**Status:** approved by the owner's prompt of 2026-12-29, numbers to confirm. **Built 2026-12-29, unreviewed.**
Design: `docs/DECISIONS.md`, 2026-12-28, "Animations that tell you something". Code: `src/fun/life.ts`. Numbers: `src/data/motion.json → life`.

## 1. Purpose
The player sees what the city is doing without opening a panel: something is being built, a house got better, the fire engine is on its way.

## 2. Core functionality
All numbers PROPOSED. Seconds are real seconds, the same at 1x and 4x.
- **Going up.** A crane (at most 8) stands over a site of 4 tiles or more, or 3 floors or more, with a crew at work. It rises in 0.8 s, turns slowly, and folds away in 0.6 s, also
  when the work ends sooner. The finished building grows out of the ground with a small bounce (already in the game).
- **Levelling up.** Gold sparks and a new floor sliding onto the roof, 0.9 s, at most 6 at once.
- **No power, or empty.** The windows stay dark and the chimney is cold (already in the game). Nothing flickers.
- **Services on the road.** Fire: an engine drives to a burning building, sprays water until it is out, and goes home. Health: an ambulance to a home with ill people. Rubbish: a truck, 6:00 to 18:00.
  School: three children walk there, 7:00 to 9:00. Cemetery: a hearse and four people walking, 10:00 to 12:00, once a day at most. At most 8 trips, one starts every 5 s.
- **People.** They stroll, sit and stand in parks from 8:00 to 20:00 and at shop doors from 9:00 to 19:00, at most 60.
- **Money on the map.** The price of what you build, or the refund, floats up where you clicked for 1.5 s. A finished landmark shows its approval points.
- **Windows** light one by one in the evening (already in the game).

## 3. Validation
A trip starts only when the city has a real reason (a fire, an ill home, a running depot, a school, a cemetery) and a road joins the two. Otherwise nothing is drawn.

## 4. Edge cases
Building removed halfway: the crane folds, the trip ends normally. City loaded: levels are only learned, never replayed. Paused: vehicles and cranes stand still. Many at once: nearest to the camera first, up to the limit.

## 5. Controls & UI
None. Nothing here can be clicked or blocks a click.

## 6. Feedback
This is feedback itself. It adds no messages.

## 7. Effects on other systems
**None, on purpose.** When a fire is reached or how full a service is comes from the rules alone; the vehicles neither know nor change it. They also do not add to traffic and drive through it.

## 8. Game balance
None.

## 9. Game modes
The same in every mode. Sandbox has no illness, so no ambulance.

## 10. Data & saving
Nothing is saved.

## 11. Undo/redo
Undo and redo show no floating money: the message says it already.

## 12. Performance
Only within 45 tiles of the camera. Low graphics: half as many. All shapes share the 1,400 of the fun layer and two draw calls.

## 13. Platforms & inputs
Same on phone and desktop.

## 14. Languages & accessibility
Reduced motion turns all of it off. Nothing flashes: lamps burn steadily. Floating money is hidden from screen readers, because the top bar says it.

## 15. Stability & errors
The fun layer loads after the city. If it does not load, the game plays on without it.

## 16. Art & assets
Boxes and balls in code, ours. Recorded in `docs/ASSETS.md`.

## 17. Testing
`src/fun/life.test.ts` (15 cases) and `approved-designs.spec.ts`, "animations that tell you something" (1440 and 375 px).

## 18. Documentation & sign-off
Owner to confirm the numbers.

## 19. Variants
Five trips, two kinds of gathering, one crane in heights from 13 to 40 m.

## 20. Lifecycle
Crane: rises, works, folds. Trip: drives, stops, drives home (children and the procession stay). Spark and money: appear, end.

## 21. Combinations & conversions
A site waiting for a team has no crane. A paused big project has no crane. The crew (part 7) works under it.
