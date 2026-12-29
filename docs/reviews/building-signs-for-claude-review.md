# Signs and bubbles on buildings (for review)

Status: **built 2026-12-29 (Claude Opus 5.6), unreviewed.** Spec: `docs/specs/building-signs.md`. Choices to confirm: top of `docs/DECISIONS.md`.

## What was built
- `src/data/signs.json`: the order of the 24 kinds, their level, and every number.
- `src/signs/`: a part loaded after the game has started. `problems.ts` finds what is wrong and where, `turns.ts` decides whose words open (no drawing),
  `spots.ts` finds room on the screen, `words.ts` writes the text and picks the fix, `layer.ts` ties them to the camera, `SignBubbles.tsx` draws them.
- `src/render/supplyPins.ts`, `sitePins.ts`: one sign for each building (the worst problem), red edge for serious, amber for what can wait.
- `src/ui/GameScreen.tsx`: the side column keeps only news about the whole city.

## Problems found while playing it, all repaired
| # | What I did | What happened | Repair and test |
| --- | --- | --- | --- |
| 1 | Built the game | 7 KB over the download limit | The idle crash library is left out while it has no key; 0.78 of 0.80 MB |
| 2 | Two dark homes side by side | Room was checked under the sign, but the words were drawn above it, so two could overlap | One sum for both. `signs.test.tsx`, "never cover each other" |
| 3 | Rested the mouse on a sign after a while elsewhere | The words opened and closed in the same moment | "Away" starts when the mouse leaves. `signs.test.tsx`, "hover" and the browser case |
| 4 | Phone, words near the edge | An arrow stood on the words | Arrows keep off open words. `signs.test.tsx`, "never stands on open words" |
| 5 | Picked up a tool with words open | The words could catch a click for a tenth of a second | They go at once. `signs.test.tsx`, "hides open words at once" |

## What to test
- 1440 and 375 px: a home without power; six of them from far away; × and Esc; the fix button; hover and tap; an arrow; a tool in hand; City talk → Show.
- Bulldoze, undo, redo; save, menu, Continue (signs, no words); Photo mode, Walk, Drive; Quiet; paused.
- Tests: `src/signs/*.test.ts(x)`, `src/perf/signsBudget.test.ts`, `tests/e2e/building-signs.spec.ts`; changed: `supply`, `approved-designs`, `playtest-20k`.

## Known doubts
- When there is no room above a sign the words stand under it and cover the building for some seconds. The spec allows it.
- On a phone the guide's card and the top bar leave little room, so words often wait until the map is moved.
- With a crash-report key in `release.json` the download would be about 7 KB over the limit.
