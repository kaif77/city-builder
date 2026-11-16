# Owner report 2026-11-16 — "I need something similar to this where road ends have end like in the image"

> **SUPERSEDED the same day.** After playing it, the owner asked for the side pads to be removed
> (`docs/reviews/owner-report-2026-11-16-plain-road-ends.md`): a road end is now the road's own width, closed
> by a kerb across it. This note is kept as the record of what was built and why it changed.

## What the owner sent
A picture of a reference game's street: the road runs into a **wide, kerbed, stone-paved end** — a pad wider
than the road itself, edged with a raised kerb and filled with light paving, so the end reads as a deliberate
place instead of the road just stopping.

## What we had
Every dead end already got a turning circle (`turningCircles`, C-2.5), drawn by F-2.5 as a **plain flat disc**
of asphalt with a thin kerb ring. It was the right idea (a U-turn needs room) and the wrong look: a disc of
asphalt the same colour as the road, with no paving, so at a glance it read as a blob.

## What it is now (this change)
- **The disc became a head.** `turningHeadOutline(...)` in `src/render/roadLook.ts` returns an outline that
  **flares out from the road's own half width** at `turning.headLengthMeters` (6 m, PROPOSED) behind the end,
  reaches the head radius at the end point, and then runs straight on for `turning.noseMeters` (4.5 m,
  PROPOSED) and **closes with a square front** (the owner asked for square corners on 2026-11-16, after first
  seeing a round nose). Because the flare
  is anchored to the road's own width, the head can never close the road off or cut it in two, and two heads on
  a very short road cannot reach each other (the flare is also clamped to the road's own length minus the radius).
- **A paved apron inside the kerb.** Inside the kerb (`look.turningLook.rimMeters`) sits a
  `pavingWidthMeters` (1.5 m) band of stone paving, `pavingColor` pulled over the road's own colour by
  `pavingMix` (0.6) — the light paving of the picture. Inside that is the asphalt, with a dark edge line where
  the two meet. The kerb has a top band, an inner wall (High detail only, like the road's own kerbs) and a face
  down to the grass.
- **It still follows the ground under every one of its own points** (or the deck height of a level / graded
  road), so the F-2.5 fix for "circles floating on a hillside" is kept: the head lies on the slope.
- **Nothing is stored.** The head is still derived from the live graph (`turningCircles`), so it appears with a
  new dead end and goes away the moment that end is joined to another road (or bulldozed away).
- **No new draw calls, no per-frame work**: the head is merged into the same road mesh, a few hundred vertices
  per dead end.

All numbers are PROPOSED look values in `src/data/roads.json` (`turning.headLengthMeters`, `look.turningLook`);
no rule, price, save-format or graph change.

## Files
- `src/render/roadLook.ts` — `turningHeadOutline`, `TURNING_HEAD_BACK_METERS`, `HEAD_NOSE_SEGMENTS`,
  `HEAD_FLARE_STEPS` (pure geometry, testable on its own).
- `src/render/roadMesh.ts` — the dead-end loop (formerly "turning-circle bulbs") now draws the head.
- `src/data/roads.json` — `turning.headLengthMeters`, `look.turningLook.pavingWidthMeters / pavingColor / pavingMix`.
- Tests: `src/render/roadLook.test.ts` (1 new case), `src/render/roadMesh.test.ts` (1 new case; the two old
  bulb cases renamed, assertions unchanged and still passing).

## Checks run
- `npx vitest run` — **820 unit / 41 files** pass.
- `npx tsc -b` — clean. `npm run lint` — clean. `npm run build` — clean.
- `E2E_PORT=4390 npx playwright test phase2` — **56 passed, 6 skipped** (the picture-only cases), no console
  errors.
- Played in the running game (Sandbox, High quality): a street drawn with a real mouse, then the camera taken
  to both ends. Pictures: `docs/reviews/img/road-end-head.png` and `road-end-head-wide.png` (the first round
  nose, kept for the record) and `docs/reviews/img/road-end-head-square.png` / `-square-wide.png` (the square
  front the owner chose).

## Doubts for the reviewer / owner
1. The **front is square** (owner decision, 2026-11-16). The eyes should confirm the corners look deliberate at
   close zoom; the pad is still wide enough for a U-turn at its widest, so the C-2.5 turning-circle intent
   holds. Its reach past the end is `turning.noseMeters` (4.5 m, PROPOSED).
2. The asphalt itself only widens **0.6 m** either side (radius 6.5 − kerb 0.4 − apron 1.5 − half width 4.0);
   most of the "wider end" is the apron and kerb. The owner may want more asphalt and less apron —
   `pavingWidthMeters` and `turning.extraRadiusMeters` are the two numbers to change.
3. The paving colour brightens the edge of the head; at far zoom the head reads as a light ring. If that is too
   loud, lower `pavingMix`.
4. Feature not in this change: a **starting road** (C-2.6) is still unbuilt, so a new city shows no server road
   end yet.
