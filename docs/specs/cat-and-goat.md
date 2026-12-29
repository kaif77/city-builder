# The city cat and the runaway goat

**Status:** approved by the owner's prompt of 2026-12-29, numbers to confirm. **Built 2026-12-29, unreviewed.**
Plan: `docs/plans/cat-and-goat.md`. Code: `src/engine/animals.ts`, `src/fun/animals.ts`, `src/ui/CatAlbum.tsx`. Numbers: `src/data/animals.json`.

## 1. Purpose
Something to smile about. Neither ever punishes the player.

## 2. Core functionality
APPROVED: about 5 real minutes in one place, 3 minutes out, escapes every 10 to 15 days, three clicks, 200 Coins, 12 places, a golden bell. Other numbers PROPOSED.
- **Cat.** Naps in one of 12 kinds of place that really exist in the city; a tree is always there. Click: it stretches, purrs, a heart rises, and a new kind of place goes into the album.
  The first time the player gives it a name; until then it is "That Cat". One hint for each nap in the city talk.
- **Goat.** Needs a petting farm. It eats flowers, stands on a bus shelter or holds up a queue of cars that is only for show, and looks for new trouble every 45 seconds.
  It hops away twice, always to free ground that no bar or card covers. The third click catches it. Missed, it walks home.
- **Secret.** 3 % of escapes: the cat sleeps on the goat. Never mentioned in hints, the guide or release notes.

## 3. Validation
A name has 1 to 16 letters. Only known places enter the album.

## 4. Edge cases
The place is bulldozed: the cat moves. The farm is removed: the goat is gone. A map without water has no river place, so its album stays at 11. No bus stop and no park: the goat uses a road or the ground by its farm.

## 5. Controls & UI
Click or tap with no tool in hand; the building behind stays closed. City panel, tab Album: name, count, photos. Settings, Game: City animals.

## 6. Feedback
News for an escape, the way home, a catch and each new photo. On Quiet no hints and no goat news.

## 7. Effects on other systems
None but the prize. Real traffic does not see the queue.

## 8. Game balance
At most 200 Coins every 10 to 15 days.

## 9. Game modes
The same everywhere; Sandbox pays no prize.

## 10. Data & saving
`animals`: name, place, time left, album, next escape, the goat. Optional: older saves start without a name.

## 11. Undo/redo
Not undoable.

## 12. Performance
Two small figures on the fun layer. The rules run four times a second. The height of a roof is looked up once for each place.

## 13. Platforms & inputs
Mouse and touch.

## 14. Languages & accessibility
English. With Reduced motion the goat steps without hopping and both stand still. Sounds follow the effects setting.

## 15. Stability & errors
Broken values in a save start fresh.

## 16. Art & assets
Our own shapes, sounds and album drawings (`docs/ASSETS.md`).

## 17. Testing
`src/fun/animals.test.ts` (19 cases), `approved-designs.spec.ts` "the city cat and the goat" (1440 and 375 px).

## 18. Documentation & sign-off
Owner to confirm the numbers.

## 19. Variants
12 places, three kinds of trouble, moods for rain, snow and the river.

## 20. Lifecycle
Fade in, nap, fade out, next place. Goat: home, out, hop, hop, caught or home. Both are hidden while paused, in a fire or disaster; their clocks stop. Photo mode shows them, also paused, but not clickable.

## 21. Combinations & conversions
Cat on goat. The bell shows in every later photo.
