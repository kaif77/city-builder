# Owner report 2026-11-16 — remove the pads at the sides of road ends

## What the owner asked
"Due to the additional side pads around the ends of roads it makes the road seem unusual — can we remove
that thing from sides of each end."

That is a reversal of the earlier request (`owner-report-2026-11-16-road-end-head.md`): the wide, kerbed,
paved pad is gone. An end is now the **road's own width**, nothing more.

## What the mesh does now
- **The turning head is removed** from `src/render/roadMesh.ts`, and with it `turningHeadOutline`, the flare,
  the stone apron and the data that fed them (`turning.headLengthMeters`, `turning.noseMeters`,
  `look.turningLook.pavingWidthMeters / pavingColor / pavingMix / rimMeters`).
- **A free road end is closed by a kerb across the road**, exactly its own width: a kerb strip (the same
  `look.kerb.widthMeters`, height and colour as the kerb down the sides), a face down to the grass that stops
  2 cm above the drawn ground, and nothing else. The side kerbs already run to the very end of the band, so
  the end reads as a capped road rather than a raw cut.
- The cap follows the ground under each of its own points (or the deck of a level / graded road), so it never
  floats on a hillside — the case the old bulb got wrong.
- **The C-2.5 rule is unchanged**: `turningCircles` still reports every dead end and the radius a U-turn
  needs (now used by nothing visual). No rule, price, graph or save-format change.

## Tests
- **New:** `closes a free road end with a kerb across the road itself` — the cap is present at both tile
  edges, spans the road from edge to edge, and **no part of an end is wider than the road** (the assertion
  that would have failed with the pads).
- **New:** `reaches the ground on a slope, so no part of an end hangs in the air` — every face vertex sits
  2 cm above the drawn ground.
- Removed with the feature: the head-outline unit case in `roadLook.test.ts`, the head/apron/asphalt test,
  the old bulb test and the pad-centring test in `roadMesh.test.ts`.
- Kept: `the kerb faces up on both sides of a road` and `winds every kerb top face upward` (the one-side-black
  fix from the same day).

## Checks run
- `npx vitest run` — **819 unit / 41 files** pass (three fewer than before: the removed head cases).
- `npx tsc -b`, `npm run lint`, `npm run build` — clean. `src/data/roads.json` still parses.
- Played it (Sandbox, High, 1440 px): a street and a four-lane boulevard, both ends.
  `docs/reviews/img/road-end-cap-hill.png`, `road-end-cap-wide.png`, `road-end-cap-overview.png`.

## Doubts
- The dark "edge line" is no longer painted across an end (it read as a black bar in play) — an end is just
  the kerb.
- If the owner later wants a small paved turn area back, the old `turningHeadOutline` is in git history
  (commit `fda7ad8`), but only at the road's own width, never wider.
