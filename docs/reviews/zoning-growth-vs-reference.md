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
| Look of a grown home | shaped roofs, wings, gardens | one box, one roof; since the evening the catalogue's own models, see the last part | was **below**, now equal |

## Why our grown homes looked plain

**Fixed the same day** at the owner's request (`docs/DECISIONS.md`; picture `img/homes-detailed.png`). The text below is how it was.

Our pictures: `img/homes-staked.png`, `img/homes-gradual.png`, `img/homes-grown.png`.

1. `src/render/buildingMesh.ts` draws every grown home as one box with one plain roof. Only colour changes between them.
2. Hand-placed homes use the approved detailed models; grown homes were never joined to them (`phase-3-vs-reference.md` put this off to Phase 13).
3. The box is up to two tiles (about 15 m) wide with a row of small windows, so a family house reads as a barn.
4. The yard is empty: no path, fence, hedge, tree or parked car.

`buildings.md` §16 asks for window frames, shaped roofs and more, so this is a gap in our game. **Owner question:** use the approved models
for grown homes too, and add yards? The speed of a 3,000-building city has to be measured before and after.

## Does it grow its existing buildings, or special ones for zones?

Owner question, same day. **It grows its existing catalogue buildings.** Checked in the owner's own city, looking only, clock paused:

| Building in the city | Size | Card in its Housing catalogue |
| --- | --- | --- |
| Art Nouveau Villa (seen growing from a zone earlier) | 1×2 | yes |
| Art Nouveau Villa (another) | 3×3 | yes |
| Garden Villa | 1×3 | yes |
| Gabled Cottage | 1×2 | yes |

Its info card does not say whether a building grew or was placed, so only the first is certain to have grown. Shops, offices and industry were not seen.

| Feature | Reference | Ours now | Level |
| --- | --- | --- | --- |
| Where zone buildings come from | the catalogue | the catalogue models (20 approved, 11 new) | equal; the 11 new have no card yet |
| Plot sizes | one design stretched to the plot | models side by side, garden or car park behind | different on purpose |
| Detail close up | roofs, balconies, gardens | roofs, porches, balconies, awnings, gardens | equal |
| Night | not checked | windows lit per building, dark without power | not compared |

Pictures of ours: `img/zone-models-homes.png`, `zone-models-shops.png`, `zone-models-night.png`, `zone-models-street.png`.
