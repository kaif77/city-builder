# Phase 9 against the reference game (2026-11-18)

**What this compares:** the build of Phase 9 (industry, trade and neighbours) with the reference city
builder's region screens, using `screenshots/107-region-deals-sell-hand-over.jpg`,
`108-region-district-manager-locked.jpg`, `109-region-neighbour-joint-project-memory.jpg` and
`110-neighbour-relationship-friendly-after-help.jpg`. Only behaviour, flow and layout logic are compared.
No art, styling, text or data is copied. Level only.

| Area | Reference | Ours | Verdict |
| --- | --- | --- | --- |
| A region screen from a rail button | A Region panel with Neighbours / Deals / Manager tabs | Region panel with Towns / Deals / Industry / Manager | **equal** (an extra Industry tab) |
| Town cards | Name, role, people vs target, tax, mood bar, memory lines with the day, a living event | Name, role, people vs target, tax, mood badge, score with reasons, event line with days left | **equal** |
| Relationship memory | “+15 / −5 / −13” lines with the event that caused them | The same three numbers, with a reason key and the day, six kept | **equal** |
| Joint project request | A card with the share, the commute and growth promise, Chip in / Decline | The same offer, share, Chip in / Decline, running/done states | **equal** |
| Player's deals | One row per resource with surplus or shortage, − / + quantity, Sell or Hand over, the daily figure | The same rows, ±1 / ±10, Sell / Hand over, the daily figure | **equal** |
| Reserved-capacity rule | Surplus shown; a deal can only take what is spare | Same, plus the approved 30 % cap on supply as an explicit `available` number | **above** (the cap is our approved exploit rule) |
| Manager tab locked | A padlock, “Unlocks at 6,000 residents” and a progress line “4,080 of 6,000” | A padlock line and “0 of 6,000” progress | **equal** |
| Trade shortcut on a town | A Trade button per town | A Trade button per town that opens the Deals tab | **equal** |
| Show on a town | Flies the camera to the town | Not applicable: the neighbour towns are not drawn on our map yet, so there is nowhere to fly | **below** (outside the approved §5 surface; recorded as a Phase 10+ idea) |
| Region mini-map with commute links | Our city and each town on a small map with the commute share on each link | A commuter count per town, no mini-map | **below** (the spec asks for a “cross-border commute counter”, which is there; the map is not in the approved surface) |
| Chain buildings' art | Mature models | The approved American models and parametric shapes already in the catalogue | **below** (stand-in art; Phase 13 owns models, noted in DECISIONS) |
| Industry chain screen | Not in these reference screens; the reference sells freight and deals without a visible chain report | Five chains with goods a day, raw waiting, imports and the empty-shelf warning | **above** (the spec's §2 chains made visible) |
| Trade in the budget | A separate trade figure in the region | A Trade line in the Budget overview, positive or negative | **equal** |
| A deal with nothing spare | The button is disabled | `msg.deals.noSpare`, Help refuses, spare is shown | **equal** |
| A deal with no map-edge link | Not visible in these screens | Refused with `msg.trade.noConnection` and the Deals tab explains the link | **equal** (our city-link rule) |

**Below rows and what happened to them**

1. **Show on a town.** Not built. The approved spec (§5) names neighbours, deals and manager; drawing the
   neighbour towns on the world map would be new world content. Recorded as an idea for a later phase.
2. **Region mini-map.** Not built. The spec's own words are a “cross-border commute counter”, which exists as
   the in/out line on each card. A link map would be a new screen element, not part of this phase's surface.
3. **Chain art.** Stand-in models only. `industry-trade.md` §16 lists farms, sawmills, mines, wells and
   refineries with 3 LODs; the project's art plan puts real models in Phase 13, and DECISIONS records the
   stand-in. This is the one below row that is inside the spec's own list and is deliberately deferred.

**No row above is a rule the approved spec requires and we failed to build.** The three below rows are either
new surface (1 and 2) or the deferred art pass (3); the owner should say if any of them should move earlier.
