# Better look, step 4: for review

Built 2026-12-30 by Claude Opus 5.6. Another model must review it.

## Problems found while looking at it, and repaired
1. The brown Main street showed through the crossings in patches: all asphalt is nearly one grey now.
2. A median ran over a zebra, and two medians crossed each other in a bend: they stop before both.
3. Scraps of median, 3 m long, between two close crossings: left out.
4. White lines on gravel and dirt: none now.
5. Broken bits of kerb inside a roundabout: it has its own ring of pavement, open at its roads.
6. On a slope the corners of that ring sank under the asphalt: they stay level with it.
7. A lorry on Main street would have touched the pavement by 15 cm: the pavement is narrower now, and a test checks every type.
8. On foot, shoes sank about 25 cm into the pavement: walkers are drawn on top of it now (`roadRise`). Only the picture changed, not the walking rules.
9. Railings of bridges and viaducts were jagged, half of every panel missing (an old fault, since November): whole panels now, on both faces. Test: `structureMesh.test.ts`.

## Doubts
- On a steep roundabout a small notch can remain where a road meets the ring.
- Cars that turn round at a dead end, and the player's car, drive through kerbs without a bump.
- The Parking street has a pavement of only 0.8 m.
- Street trees do not lose their leaves when the road under them burns or breaks.
- The download has 0.4 KB left of its 0.80 MB limit.
- Speed is measured on the owner's M4 only (545 road pieces: 5 to 6 ms a frame, the same as before). No fair play-test to 5,000 residents was done.
