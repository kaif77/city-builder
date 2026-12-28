# Zoning and home growth, next to cityrt.com (2026-12-28)

Owner questions: does zoning there build by itself without money, and why do our homes not look better?
Checked by Claude (Opus 5.6) in the owner's own new city in the money mode, at the owner's request. Behaviour and level only:
nothing was copied.

## Does zoning cost money there?

| Step | Treasury | Result |
| --- | --- | --- |
| Before, clock paused | 99,994 | |
| Paint a small housing zone | 99,994 | free; the plot says it waits for power and water |
| Place a wind turbine by hand | 95,994 | 4,000 paid at once |
| Place a water tower by hand | 92,458 | 3,500 paid at once |
| About 30 seconds later at 2x: two houses, 3 people | 92,422 | only the daily running cost |
| 30 seconds more: 11 people | 92,391 | only the daily running cost |

| Feature | Reference | Ours | Level |
| --- | --- | --- | --- |
| Price of zoning and of grown homes | free | free | equal |
| Homes grow by themselves | yes | yes | equal |
| Condition to start building | road, power and water | road and demand; empty until supplied (owner decision 2026-11-17) | different on purpose |
| Waiting plot | outlined plot and an icon with the reason | pegs, string and a marker | equal |
| Pace | two plots only, so not measured | a few a day | not compared |
| Look of a grown home | shaped roofs, wings, gardens | one box, one roof, the same windows on every side | **below** |

## Why our grown homes looked plain

**Fixed the same day** at the owner's request (`docs/DECISIONS.md`; picture `img/homes-detailed.png`). The text below is how it was.

Our pictures: `img/homes-staked.png`, `img/homes-gradual.png`, `img/homes-grown.png`.

1. `src/render/buildingMesh.ts` draws every grown home as one box with one plain roof. Only colour changes between them.
2. Hand-placed homes use the approved detailed models; grown homes were never joined to them (`phase-3-vs-reference.md` put this off to Phase 13).
3. The box is up to two tiles (about 15 m) wide with a row of small windows, so a family house reads as a barn.
4. The yard is empty: no path, fence, hedge, tree or parked car.

`buildings.md` §16 asks for window frames, shaped roofs and more, so this is a gap in our game. **Owner question:** use the approved models
for grown homes too, and add yards? The speed of a 3,000-building city has to be measured before and after.
