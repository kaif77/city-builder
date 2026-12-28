# Unusual roads: our game and cityrt.com, side by side (2026-12-27)

Played by Claude (Opus 5.6) on **one map in each game**: the empty Sandbox "River" test city on the owner's cityrt.com
account, and a Sandbox city in ours. Behaviour and level only: no art, text, code or data was copied, and no reference
picture was saved into the repo. Our picture: `docs/reviews/img/roads-unusual.png`.

The reference has changed since November: its road tool now has a "smooth" and a "freehand" pencil, and asks for a
tick before it builds. In freehand, nothing I drew was refused.

| # | Path drawn | Reference | Ours before | Ours now | Level |
| --- | --- | --- | --- | --- | --- |
| 1 | Road across a bend | Junction | Refused "a road is in the way" | Junction | equal |
| 2 | Road ending or starting on the side of a bend | Junction | Refused | Junction | equal |
| 3 | Bend across a bend; arc across three streets | Junctions | Refused | Junctions | equal |
| 4 | One line weaving over the same road | Junction each time | Refused | Junction each time | equal |
| 5 | Loop that crosses itself | Junction | Refused "folds back on itself" | Junction | equal |
| 6 | Figure 8 | Joined in the middle | Refused | Joined (a few exact-touch sizes are refused, see below) | near |
| 7 | Closed ring | Closes | Refused | Closes, evenly round | equal |
| 8 | Spiral | Builds | Refused | Builds | equal |
| 9 | Sharp zigzag corners | Rounded | Refused "too tight" | Rounded | equal |
| 10 | Pencil bends up close | Smooth | Slightly lumpy | Smooth | equal |
| 11 | Hairpin, strands one tile apart | Builds | Refused | Refused: under the street's 12 m turn | **below, by rule** |
| 12 | 7 or 8 roads into one point | Builds | Refused | Refused: 6 arms is the limit | **below, by rule** |
| 13 | Crossing flatter than 20 degrees | Merged into one junction | Refused | Turns in and crosses at one junction | equal |
| 14 | Two crossings under 16 m apart | Merged into one junction | Refused | Go through one shared junction | equal (two side-by-side streets are still refused) |

Rows 11 and 12 follow numbers the owner approved and chose to keep. Rows 13 and 14 changed on the owner's decision of
2026-12-27; our picture is `docs/reviews/img/roads-merged.png`.

## Other faults found and fixed

- A diagonal over several streets joined them in the order the streets were **built**, not the order it met them.
- A straight road between the two ends of a bend was taken for the bend itself, and nothing was built.
- A street drawn right beside an equally long one jumped onto it, and nothing was built.
- A viaduct or tunnel over a street **cut the street** and joined it in mid-air. It now passes clear, on bends too.
- A sloped ("constant grade") road that crossed others restarted its slope at every junction.
- Planning a pencil road on a city of 3,600 roads takes about a quarter of the processor time it did.

## How to repeat it

`src/engine/roadMerge.test.ts` (merging), `src/engine/roadUnusual.test.ts` (rules, undo, save, limits, speed) and `tests/e2e/roads-unusual.spec.ts` (real mouse).
