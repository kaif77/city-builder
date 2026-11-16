# Owner report 2026-11-16 — the kerb is cream on one side and black on the other, and the end pads look off-centre

## What the owner saw
A street built at an angle: the **cream kerb runs along one edge only**; the far edge shows just the thin
black edge line. The square end pads also read as flaps stuck onto the road rather than a pad the road
widens into.

## Cause 1 — the kerb (a winding bug, not a colour choice)
The road material is `MeshStandardMaterial` with `side: THREE.DoubleSide` (`src/render/CityScene.tsx`), and
the road mesh is **one merged buffer**. Both sides of the road got their kerb top and kerb wall pushed with
the **same fixed index order** (`indices.push(aOuterTop, cOuterTop, aInnerTop, …)`). On one side of the road
that order is back-facing. Three.js flips the normal of a back-facing triangle in the shader, so that kerb
was lit as a face pointing **down**: no sun on it, just the dark ground term. It read as black, and because
the cream kerb sat on top of the dark edge line, the far edge showed only the line.

**Fix:** a new `facingTriangle(a, b, c, nx, ny, nz)` helper winds a triangle so its face points the way the
data says (`0, 1, 0` for a kerb top, the inward normal for the wall under it), whatever order its points came
in. Used for both kerb tops, both kerb walls, and the head's kerb ring and inner wall. Triangles with no area
are dropped instead of being pushed with a meaningless winding (the rings of a pad meet at the back of its
flare, which produced zero-area strips).

## Cause 2 — the pads were built on the graph's centre line
`turningCircles` gives the dead-end **node**. A two-cell road's asphalt is drawn from `edgePath`, which sits
**half a cell (4 m) to one side** of the node line so two cell rows fit. The pad was built on the node, so on
a boulevard it stuck out 4 m on one side and barely covered the other.

**Fix:** the head now takes its centre and its direction from `edgePath` — the same line the band itself is
drawn along — so the pad is always centred on the asphalt and can never disagree with it. A one-cell road is
unaffected (its band is on the line).

## Tests (both fail on the old code — verified by reverting the fix and re-running)
- `the kerb faces up on both sides of a road` — every kerb-top triangle in the mesh must have a positive
  up-facing winding, and both sides of the road must be present. On the old code it failed with
  `up = -0.8` on the far-side kerb.
- `a dead end pad sits on the drawn asphalt` — a four-lane road: the pad's front kerb is measured from
  `edgePath`'s end point; it must be even either side and reach exactly the pad radius. On the old code it
  failed with `8` against `14.5` (the pad's centre was 4 m off the asphalt).

## Files
- `src/render/roadMesh.ts` — `facingTriangle`, the two kerb top/wall calls, the head's centre and direction
  from `edgePath`, the head's kerb-ring and wall windings, zero-area triangles dropped (`facingTriangle`
  and `flatTriangle`).
- `src/render/roadMesh.test.ts` — the two cases above.
- No rule, price, save-format, graph or data change.

## Checks run
- `npx vitest run` — **822 unit / 41 files** pass.
- `npx tsc -b`, `npm run lint`, `npm run build` — clean.
- `playwright test phase2` — with the default parallel workers the five **C-2.5 bulldoze drag box** cases
  hit the 30 s per-test timeout on this machine ("mouse.move: Test timeout"); they are the heaviest group
  (a full city per test). All five pass with `--workers=1` (1.5 min), and the rest of the suite passed.
  No assertion failure anywhere — this is machine load, not the change.
- Played in the running game (Sandbox, High, 1440 px, a shallow angle like the owner's):
  `docs/reviews/img/kerb-both-sides.png` (a street: cream kerb on **both** edges),
  `pad-centred.png` (a four-lane road's end pad, centred on its asphalt), `kerb-pad-wide.png`.

## Doubts
- The kerb's outer face down to the grass (on pads) uses a radial normal; it is now wound with
  `facingTriangle` too, but there is no test for that face yet — it is only visible at the pad's edge.
- The far-zoom edge line is still hidden under the kerb wherever a kerb is drawn (the kerb is 0.4 m wide,
  the line sits 0.14–0.36 m in from the edge). That is why the line only shows where a kerb is missing; if
  the owner wants the line visible on every road, `look.markings.edgeInsetMeters` is the number to move out.
