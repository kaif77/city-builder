# Roads go where the player means: for review

Built 2026-12-30 by Claude Opus 5.6, unreviewed. Spec: `docs/specs/roads.md` §2, §5 and §17.

**Files:** `src/engine/roads.ts` (`planRoadShape`, `planSquare`, `facingEnds`, `cornerOnMap`, `keepsJoin`), `src/render/CityScene.tsx` (second finger, cancelled touch, every pointer point), `src/data/roads.json` (`snap.slipTiles`, `slipMinTiles`).

| # | What the player did | Before | Now |
| --- | --- | --- | --- |
| 1 | Closed a block one tile past two street ends | Paid for a street that touched both and joined neither | Joined, straight |
| 2 | Drew a side street further along the road than away from it | It left the road at the far end | It leaves where the player pressed |
| 3 | Slipped one tile on a long drag | A hook at the end | Straight |
| 4 | Drew beside a road end | The whole street at a slant | Straight and joined |
| 5 | Put a second finger down, or the phone took the touch away | The road was built and charged | Nothing is built |
| 6 | Drew a quick pencil curve | Bends cut, up to 3 tiles | Bends kept |
| 7 | Drew a street between two junctions too close for a third (the owner's city) | Built, touching the road and not joined | Red with the reason, nothing is built |
| 8 | Drew a street from the end of a four-lane road, on the half without the joining point | Slanted, or touching and not joined | Straight and joined |
| 9 | Looked at a four-lane road running into a street | The wide road stopped with a blunt step, and cars slid across it in 2 m | It narrows over 24 m, and cars merge along it |
| 10 | Looked at the street lamps | Arms, heads and their glow over the grass, the pool of light on the road | All over the asphalt |
| 11 | Drew two streets close together from one side of a wide road | A lamp in the middle of the junction; the crosswalk ran over the kerb where the wide road narrows | No lamp on the road; the crosswalk ends at the kerb |
| 12 | Bulldozed one tile of a curve drawn right to left or upwards | The rest became a ring of road | The rest stays where it was |
| 13 | Bulldozed a street beside the road it joins | A piece stayed hidden inside the other road and broke its kerb | It goes too |

**Not fixed:** loading a save can bring a bulldozed corner tile back (see PROGRESS, known bugs).

**Bulldozer, measured:** the same 140 random cities and about 1,400 cuts (clicks and boxes; two in the sample still left a hidden piece). Cuts that moved a road off its line: 189 before, 0 now. Tiles that became road: 5,871 before, 0 now. Clicked tiles that stayed road: 259 before, 0 now. Undo and redo gave back the same roads every time.

**Measured:** 1,500 drags with a hand that slips up to one tile, in small random cities. With a bend nobody drew: 834 before, 4 now (drags under 6 tiles). Slanted: 100 before, 0 now. Not joined: 87 before, 1 now. The preview of a road in a city of 1,900 roads takes as long as before (about 0.5 ms, the slowest 5 ms).

**Old tests changed:** `roadJoin.test.ts`, "stays as drawn when the junction would be too close", is now "is refused" (row 7). Four in `roads.test.ts` and `roadArc.test.ts` described the old L (a one-tile leg on a long drag, or a leg along the road the drag touches). They check the same things on a drag where the L still stands.

**Doubts**
- The narrowing: 24 m and 40 % are my numbers. Walk mode still counts the full width as road there (`roadRise`), so a walker on the grass beside the narrowing stands about a kerb too high.
- An L that ends on a road now arrives where the player lets go. The owner said yes to the start of a drag; the end is assumed.
- Row 11 (`tightJunction.test.ts`, `driving.test.ts`): 990 ordinary layouts (bends, T-junctions, crossings, roundabouts; every pair of road types) are drawn exactly as before. 75° is my number. **Left alone on purpose:** where two wide roads meet squarely, two lamps still stand on the asphalt (84 of the 990 layouts); the owner asked for normal junctions to stay the same.
- 6 tiles as the shortest drag with a slip is a guess.
- Zones, the bulldozer and other drags still act when a second finger comes down.
- Not tested: a real phone, Safari, Firefox, Edge.
