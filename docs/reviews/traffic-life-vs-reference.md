# Traffic, people and mixed roads: cityrt.com next to our game (2026-12-28)

Studied by Claude (Opus 5.6). The owner allowed building in their River city on cityrt.com. I built a town of about 1,700
people there and watched it at normal speed. **Behaviour and level only:** no art, text, code or data was copied and no
picture of their game is stored in this repo. The "ours" column comes from reading our code, not from a new play session.

**Built there:** avenue, four-lane highway, six-lane road, two-lane one-way curve, streets, a pedestrian street, a roundabout,
homes, shops, a little industry, power, water, sewage and waste.

## Mixed road types

| # | What I tried | Reference | Ours | Level |
| --- | --- | --- | --- | --- |
| 1 | Six-lane road starting on a narrow street's dead end | The road widens gradually over a stretch | No widening code found; the width changes at the join | below |
| 2 | Avenue ending on a street | Short narrowing piece with a painted wedge | Same as 1 | below |
| 3 | Highway into a crowded eight-arm hub | Refused, "another road is in the way" | Refused too (six arms at most) | equal |
| 4 | One-way curve between two junctions | Builds, three clicks, clears trees | Curves and one-way roads exist | equal |
| 5 | Roundabout placed on a built T-junction | One click, one click to remove | Exists | equal |
| 6 | Building placed away from any road | "Connect Road" finds the shortest road to every cut-off building, shows the price, then builds | Only a message that it needs a road | below |

## Traffic

| # | Watched | Reference | Ours (`src/engine/vehicles.ts`) | Level |
| --- | --- | --- | --- | --- |
| 7 | Junction with signals | Cars wait at the stop line, the side road takes its turn, then they go | Signals change capacity only; cars never stop at a junction | below |
| 8 | Queue | Cars line up with a gap between them, and the queue grows backwards | Cars slow down when a tile is crowded but can overlap | below |
| 9 | Wide roads | Cars use both lanes side by side | One lane each way, whatever the width | below |
| 10 | Where cars go | Traffic arrives by the highway; one overloaded junction backed up to the map edge | Cars are placed where the model counts trips, then wander at random | below |
| 11 | Kinds of vehicle | Vans, taxis, buses, trucks, pick-ups, fire engine, ambulance, garbage truck | Eleven kinds plus buses and tour buses | near (no taxi or pick-up) |
| 12 | After loading a save | Roads start empty and fill up again | Also not saved, by design | equal |

## People

| # | Watched | Reference | Ours (`src/engine/crowd.ts`) | Level |
| --- | --- | --- | --- | --- |
| 13 | Crossing the road | People cross at the crossing while a bus waits | People stay on their side; no crossing and no waiting cars | below |
| 14 | Where they gather | Thick outside shops, thin elsewhere | Spread evenly, whatever the buildings are | below |
| 15 | Walking together | Some walk in pairs | Always alone | below |
| 16 | Bends, slanted roads | Not checked closely | **Nobody walks on curved or slanted roads**, which matters more now those roads are easy to draw | gap |

Row 16 is separate from the browser test "people walk the pavements near the camera", which finds 0 people on a new city's
road, also without this week's road work. The cause of that is still not found.

> **Update, same day:** idea 1 is built. Rows 7, 8 and 9 are now level: cars stop at the line, queue with gaps, use every
> lane, and lights change. The table above shows how it was before.

## Ideas for our game, best first

1. **Cars that behave at junctions** (rows 7, 8, 9): keep a gap, use every lane, stop at the line, and signals that visibly
   turn red and green on the 30-second cycle. `junctions.md` already asks for red and green signals and `traffic.md` for
   queues and brake lights, so this finishes approved specs. Picture only: commute, money and approval numbers stay the same.
2. **People who use the street** (rows 13 to 16): cross at crossings while cars wait, gather near shops, some in pairs, and
   walk on bends and slanted roads. Find the cause of the failing test first.
3. **Connect Road button** (row 6): shortest legal road to one or all cut-off buildings, with a green preview, the price, and
   one undo. Needs a short spec.
4. **Roads that widen gradually** (rows 1, 2): drawing only. Needs an owner decision on length.
5. **Visitors by the highway** (row 10): some cars enter and leave at the map edge. If they should also count in the traffic
   numbers, that is a rule change and needs the owner's approval.

## Seen there, not to repeat

- On loading, their game deleted buildings it decided were standing on a street (a water tower, then the waterworks), and the
  town ran short of water with no message about the loss that I saw. Ours should never remove a building on load silently.
- Their build panel folds and changes size by itself, so buttons move between clicks.
- Their game froze twice while I was testing. Both times came just after I moved the camera by script, so I may have caused it.

## Not checked

Night, rain, rush hour, bus lines, pedestrians on the pedestrian street up close, and traffic in the houses round the old test
loops, which had not grown yet.
