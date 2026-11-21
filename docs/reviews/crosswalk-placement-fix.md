# Crosswalk stripes off the junction — owner report, 2026-11-16 (Freebuff, unreviewed by Claude)

## What the owner sent
A screenshot of three junctions (a wide crossing, a T and a join with a curved road). The white zebra
stripes did not sit on the arms: some lay **inside** the crossing, others floated **away from** it, and at
the curved join the stripe band was **rotated** against the asphalt.

## What was wrong
1. **The walk started from the node line, not from the asphalt.** `drawCrosswalks` began each band at
   "half the widest road meeting there" plus a gap. But a two-cell road's drawn band sits **half a cell to
   one side** of its line (`edgePath`), so its asphalt reaches 4 m further on one side and 4 m less on the
   other. On a wide crossing one road's walk therefore fell inside the other road's asphalt, and the
   opposite walk stood 4 m out in the road's own length.
2. **A curved arm was measured along its chord.** The band's direction came from `other.x - node.x`, the
   straight line to the far end, so where an arc joined another road the stripes were tilted by the angle
   between the tangent and the chord.

## What it does now
- Each walk is measured against **every other arm's drawn band** (its `edgePath` centre line and half
  width, shift included). A band must clear all of them, sampled across the arm's full width, before it
  starts; then the data gap (`crosswalk.startMeters`) is added.
- The arm's direction is `endDirection` — the **tangent at the node** — so a curved arm's zebra is square
  to its own asphalt.
- Bars still run with the traffic and are spread across the arm's own width (the F-2.3 fix). Nothing else
  about junctions, prices or saves changed; this is paint only.

## Tests
`src/render/roundaboutMesh.test.ts`, two new cases (**8 in the file, 784 unit in all**):
1. "starts every walk outside the asphalt of the other arms, not inside a wide crossing" — every paint
   vertex is off every other arm's band, and both the wide road and the street get a walk. Fails with the
   old junction-square start.
2. "squares a curved arm's walk to its own asphalt, not to the line to its far end" — the long edge of
   every bar on a curved arm is square to the radius at the node (within 7°). Fails with the old chord.

The earlier F-2.3 guards still pass (bars stay on their own arm; no paint on a roundabout).

## Played in the running game
Sandbox, high quality, a four-lane road crossed by a street and then by a second four-lane road:
`docs/reviews/img/crosswalk-wide.png`, `crosswalk-wide-close.png`, `crosswalk-wide-wide.png`. Every zebra
sits on its own arm, flush with the crossing's asphalt and square to its road; nothing lies on the junction.
The temporary picture spec was deleted after the check.

## Doubt / note for the owner
The junction's asphalt itself is **not centred** on the node when a two-cell road is involved (that is the
same half-cell shift from the F-2.2 band work), so the four walks frame an offset rectangle rather than a
perfect square. The stripes are correct relative to the asphalt; making the asphalt itself symmetric is a
road-shape change, not paint, and is not done here. `REVIEW:` for the owner to judge in play.
