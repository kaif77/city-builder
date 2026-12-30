# Roads

Status: tested (Phase 2 slice) · Phase: 2 · Owner sign-off: ☑ 2026-11-13 · Related: [road-structures](road-structures.md) (bridges, viaducts, tunnels), [junctions](junctions.md) (junctions, roundabouts, traffic control), [terrain](terrain.md), [zoning](zoning.md), [traffic](traffic.md), [bulldoze-undo](bulldoze-undo.md)

> **Reference check (2026-11-13, research guide section 3g):** this spec is approved, and nothing below was changed. In hands-on tests the reference game differed from these rules:
> 1. **Junction angle < 20° (`msg.roads.angleTooTight`)**: the reference accepted an almost-parallel road over an existing one and only added the non-overlapping part.
> 2. **Highway only via ramps (`msg.roads.needsRamp`)**: the reference let a highway join a street directly.
> 3. **Too short (`msg.roads.tooShort`)**: the reference silently ignores tiny drags (no message).
> 4. **Span limit (`msg.roads.spanTooLong`)**: the reference built a long stretch along the river with no limit message.
> 5. **Tools:** the reference also has **Replace** (drag over a road to convert it to the picked type; dragging the same one-way flips it) and **Repaint**; our toolbar list does not name Replace.
> 6. **Confirmed:** roads can start on empty ground; houses block roads ("a house is in the way"); undo refunds exactly; an elevated road costs about 4× and a tunnel about 4× a street on flat ground.
> **Owner decision (2026-11-13): keep our stricter rules.** The reference differences below are kept for information only; the rules in this spec stay as approved.

## 1. Purpose
Roads are the skeleton of the city. Zones only grow along roads, utilities' pipes follow them, and every vehicle and citizen moves on them. Drawing roads should feel like sketching with a pencil.

## 2. Core functionality

**Changed 2026-12-28 (play-test 20k, owner's answers):** A road let go within 2 tiles of the bank ends on the bank. A bridge that stops over water says so. A wide road refused for want of room takes the nearest line one tile beside it.
- Draw by dragging: straight, curve (3-point), arc, or free-angle. Start from empty ground or snap to an existing road (end, side, or junction).
- Snapping: to road ends within `roads.snap.endMeters` = 6 m, to road sides at any point, to 15° angle steps while Shift is held (`roads.snap.angleStepDeg` = 15).
- **Changed 2026-12-30 (players' reports, owner's yes):** Straight reads a drag the way a hand draws it.
  - A slip of one tile (`roads.snap.slipTiles`) on a drag of 6 tiles or more (`slipMinTiles`) is no corner: the street stays straight on the row that was pressed, or on the row of the other end when only that one joins a road or has room. An L with a one-tile leg needs two drags, or a drag shorter than 6 tiles.
  - The longer leg of an L goes first, unless it would run along the road the drag starts on: the street leaves that road where the player pressed. The same at the end that is let go. When the two disagree, the pressed end decides.
  - A street drawn along the grid right beside the ends of other streets moves one tile onto their row and joins them. It stays on its own row beside a street that runs the same way, or when the other row has no room. Between two ends on opposite sides it still slants, to join both.
  - **OWNER DECISION 2026-12-30:** a road that runs up against the side of another road joins it or is refused, in every shape. When the junction rules leave no room for the join, the preview is red with their reason ("Too close to another junction.") and nothing is built. It used to be built, touching and not joined. The 16 m between junctions stays.
  - **OWNER DECISION 2026-12-30:** a road drawn in line with the end of a two-tile-wide road joins it straight from either of its two rows, on its last tile or the tile past it, drawn away or towards. The new road moves to the row of the joining point. When something stands in that row, it joins at a slant instead.
  - **OWNER REQUEST 2026-12-30 (numbers PROPOSED):** where a two-tile road runs straight on into a one-tile road, it narrows to that road's width before the join, over 24 m or 40 % of its length, whichever is less (`taper` in `roads.json`). Its middle line and side come over in one gentle curve, lane lines, medians and parking marks stop where it starts, and cars merge along it. It does not narrow at a junction, a corner, a free end, a bridge or tunnel, or into a walking street. The tiles it owns and its price do not change.
- Minimum segment length 8 m; minimum curve radius per type (table in aspect 19).
- Height profile (key V): follow terrain / constant grade / level. Level stepper −/+ in 5.4 m steps (PgUp/PgDn); Shift for 1 m, Alt+Shift for 0.5 m.
- Max grade per type (aspect 19). Steeper → refused, unless "steep override" (Shift+V) which allows up to 15 % on any type with a cost × 2.
- Side treatment (M / Shift+M): auto / slope / retaining wall.
- Cost = length × `costPerTile` (per 8 m) × slope multiplier × terrain type multiplier; shown live before release.
- Auto street furniture: lamps every 24 m, kerbs, crosswalks at junctions, lane markings.
- Roads carry water and sewage pipes and power distribution automatically.
- Surface (asphalt, setts, brick, cobbles, gravel, dirt) as a cosmetic option, with "Repaint" for existing roads.
- Upkeep per tile per day (`roads.<type>.upkeepPerTile`).

## 3. Validation

| Blocked case | Rule | Message key → English |
| --- | --- | --- |
| Too steep | grade > type max (no override) | `msg.roads.tooSteep` → "Too steep for this road. Try a gentler route, a viaduct or a tunnel." |
| Over water without structure | crossing water cells | Auto-converts to a bridge if span ≤ max; else `msg.roads.spanTooLong` → "Too far to bridge here. Find a narrower crossing." |
| Through a building | overlap with any building footprint | `msg.place.blocked` → "Blocked by {name} and {n} more." |
| Too sharp a curve | radius < type minimum | `msg.roads.tooSharp` → "That bend is too sharp. Make the curve wider." |
| Too short | length < 8 m | `msg.roads.tooShort` → "That road is too short." |
| Angle too tight at a junction | angle between roads < 20° | `msg.roads.angleTooTight` → "Roads meet at too narrow an angle." |
| Junction too close | new junction < 16 m from another | `msg.roads.junctionTooClose` → "Too close to another junction." |
| Outside map | any point outside bounds | `msg.place.outside` → "That goes off the map." |
| Not enough money | cost > money (Classic/Tough) | `msg.money.notEnough` → "Not enough money for this. You need {cost}." |
| Locked type | type unlock not reached | `msg.lock.population` → "Unlocks at {n} residents." |
| Through a landmark or heritage building | protected | `msg.place.protected` → "{name} is protected." |
| Highway joins street directly | highways connect only via ramps | `msg.roads.needsRamp` → "Highways connect through ramps." |

Every variant row in aspect 19 has its own max grade, min radius and span limit checked by these rules.

## 4. Edge cases
- Dragging off the window: drag continues; release outside commits the road up to the last valid point.
- Road crossing a zone: zone cells under the road are cleared; buildings are not.
- Road along a riverbank with partial water cells: becomes an embankment (cost × 1.3) if water depth < 1 m, else bridge.
- Two roads overlapping along the same line: merge into one with the higher type.
- A road is drawn only on the tiles it claims, so a hole left by the bulldozer shows at its full size (owner request 2026-12-28).
- Ending a road in the middle of nowhere: allowed (dead end); turnaround added if length > 64 m.
  - **OWNER DECISION 2026-11-15 (replaces the 64 m limit):** every dead end gets a turning circle, whatever its length. A click without a drag shows `msg.roads.tooShort`. Built in steps 2.2a (message) and 2.5 (turning circle). See DECISIONS 2026-11-15.
  - **OWNER DECISION 2026-11-15:** a new road not joined to the city network shows a "not linked to the city" warning (new key, own wording) in the pill but still builds. New cities start with a road built from the map's `edgeConnections`. Step 2.6.
- Money runs out exactly at commit: cost is checked at release; no partial road.
- Esc mid-drag: cancels without cost.
- Tool switch mid-drag: cancels.
- Paused game: roads build instantly (construction time 0 in v1) but traffic starts when time runs.

## 5. Controls & UI
- Open: Roads button or `T`. Panel tabs: Local, Kerbside, Main roads, Motorway, Traffic control, Surface.
- Toolbar above panel: Straight / Curve / Arc / Free / Ramp / Roundabout; level −/+ stepper; surface dropdown; lane profile dropdown.
  - **OWNER DECISION 2026-11-15:** **Straight** gets an L-shape mode (one drag = two grid legs joined by a rounded corner; per-leg length labels). **Curve** is a pencil tool (road follows the pointer trail, smoothed, checked against `minRadiusMeters`). The approved 3-point curve becomes **Arc** (Esc / RMB = one step back). **Free** = one straight line at any angle. Step 2.2.
  - **OWNER DECISION 2026-11-15:** tab names and road prices are replaced with our own (they matched the reference). **Done in step 2.2a (2026-11-15):** the four tabs are now **Local** (`streets`), **Kerbside** (`curbside`), **Main roads** (`wide`), **Motorway** (`highway`) — ids and test ids unchanged; the English labels are in `src/i18n/locales/en.json` under `road.tab`. REVIEW (Freebuff, 2026-11-15): the price curve and the old → new table are in `docs/DECISIONS.md` (2026-11-15, "Step 2.2a"); aspect 19's price table was updated by Claude in C-2.2a, and the two later tabs (Traffic control, Surface) are still not built.
- LMB drag to draw; release to build; RMB or Esc cancels; Ctrl+Z undo.
- Touch: drag with one finger; a "Build" button confirms; two fingers move the camera.
  - **Fixed 2026-12-30:** a second finger, or a touch the phone takes away, drops the half-drawn road: nothing is built or charged. REVIEW: the "Build" button is not built; one finger let go still builds at once.
- Tooltip on cards: lanes, speed, capacity, cost per tile, upkeep.

PROPOSED (Freebuff prep, 2026-11-14 — text only, not built, not yet owner-approved): the road panel uses the terrain panel's tile layout, so the two panels feel like one game. Each type is one small square tile (same minimum size as a terrain tile, growing sideways to fit its name) with an icon on top, a short name, and one short line giving the price per tile. Tiles sit under small uppercase group headings inside a tab where the tab holds more than one kind (Streets: Two-way / One-way / People only). The full name, lanes, speed, capacity, cost per tile and upkeep per tile go in the tile's tooltip **and** in the live strip while that tile is hovered or its type is armed — this closes the missing-capacity gap (P2-B-12). In Sandbox every tile still shows its catalogue price next to a small "Free" tag (closes P2-B-13); the price is never replaced by "Free in Sandbox". Locked tiles use the terrain lock look: hatched, dimmed, short population label on the tile and "Unlocks at {n} residents" in the tooltip. A settings row directly under the tiles, styled like the terrain panel's Size / Strength / Edge row, is reserved for the shape buttons and level stepper (step 2.2) and the surface picker (step 2.5); it stays empty until then. At 375 px the tab row wraps instead of scrolling, so the panel has no inner horizontal scroll.

PROPOSED: each type's tile icon is generated from data, not drawn by hand per type — `roads.json` `widthCells` sets the strip width, `lanes` the lane lines, `oneWay` the arrow, `lanes: 0` a people-only paving strip with dots, `color` the fill — plus a new optional `icon` object per type for the extras (median, sidewalk bands, parking bays, trees, diagonal ramp). No letters, numbers, real-world signs or shields in an icon.

PROPOSED (new keys, our own wording): `road.short.<id>` for the 12 short tile names, `road.tile.price` = "{cost} / tile", `road.panel.capacity` = "{n} veh/h" (settled in Q3, see the line below), `road.panel.freeShort` = "Free".

PROPOSED (applied 2026-11-14 on the owner's instruction to write the answers in; the owner may still change any of them): the three open questions on the panel get these answers — (1) each tile shows a **short name** for its type (`road.short.<id>`), with the approved full name in the tooltip and in every other place the name appears; (2) every tile shows its **price**, Sandbox included with a small "Free" tag, so a road tile is one text line taller than a terrain tile; (3) capacity reads "{n} veh/h" (`road.panel.capacity`).

BUILT AND TESTED 2026-11-15 (bug-hunt fixes P2-B-01..10, 14, 15: trees cleared at `roads.treeClearCost`, overlap = already / partial build / upgrade with `upgradeRank`, neutral grey preview state, whole-coin prices, RMB cancel, off-map red; see DECISIONS 2026-11-15). BUILT AND TESTED 2026-11-15 (road panel layout, glyphs, short names, price + Free tag, capacity in tooltip and live strip, group headings, empty settings-row slot, 375 px wrap). The settings row controls (shape buttons, level stepper, surface picker) are not built yet: steps 2.2 and 2.5. Highway and four-lane share one glyph look (data differs only by colour).

REVIEW: this aspect never said what the panel looks like — only that it has tabs and that cards have a tooltip — so the built panel grew its own look (wide cards, a flat colour bar where an icon belongs, three small faded lines, no settings row, no group headings) and does not match the terrain panel. Cause, measurements and an acceptance checklist are in `docs/reviews/road-panel-ui-prep.md`. The status line above stays **approved** until the owner reads these PROPOSED lines; the look itself should then be marked built and tested with the panel change.

## 6. Feedback
- **Hover cursor (required, shows BEFORE the first click):** as soon as the Roads tool is armed and the pointer is over the map, a square (one tile, snapped to the grid) follows the pointer. Green = a road can start here; red (with hatching) = it cannot, with the reason label ("Can't build the road here: a house is in the way", water too wide, off the map, not enough money). The "Drag: a road at any angle…" hint sits under the pointer. See reference screenshots 115 and 31.
- While dragging, the same tile marker stays on the end point, and the whole ghost road is green (valid) or red (blocked) with the blocker label. The marker updates on every pointer move, not only on click.
- Touch: no hover exists, so the marker appears on first touch-down and the "Build" button stays disabled while it is red.
- Live cost and length label; grade % shown when > 3 %.
- On build: road "paints" along the curve (200 ms), lamps pop in, a soft brush sound.
- Advisor post on first road.

## 7. Effects on other systems
Zoning frontage ([zoning](zoning.md)); pipes and power ([water](water.md), [sewage](sewage.md), [power](power.md)); traffic graph ([traffic](traffic.md)); noise pollution ([pollution](pollution.md)); land value (main streets +, highways −); service reach by road time ([services](services.md)); garbage truck routes.

## 8. Game balance
- Cheap streets, expensive avenues/highways; upkeep makes over-building costly.
- Exploit: drawing a long road then deleting for refunds → refund 100 % only within the same game day, else 50 % (`roads.refund.*`).
- Exploit: roads everywhere for land value → highways reduce land value within 32 m.

## 9. Game modes

| Mode | Difference |
| --- | --- |
| Sandbox | All types unlocked, free |
| Classic | Costs and unlocks as listed |
| Tough | Costs × 1.25, upkeep × 1.25 |
| Scenarios | May restrict types |

## 10. Data & saving
`roads.nodes[{id,x,y,z}]`, `roads.edges[{id,from,to,typeId,curve:{cx,cy},profile,levels[],surface,sideL,sideR,builtDay}]`. Save version bump adds new fields with defaults.

## 11. Undo/redo
Each drawn road = one undo step (edges + nodes + money). Undo blocked if a building now depends on the road for access (`msg.undo.blockedByLater`). Redo re-validates.

## 12. Performance
Road mesh generated per edge; instanced lamps; chunked batching. Drawing preview ≤ 3 ms per frame on a 384 map with 3,000 buildings. Phone on Low: no lamp lights, simplified kerbs.

## 13. Platforms & inputs
Mouse + keyboard full; touch with Build button; gamepad not supported for drawing in v1.

## 14. Languages & accessibility
All labels translated. Valid/blocked ghost uses colour plus pattern (hatched red). Grade label text readable at UI scale 85–130 %.

## 15. Stability & errors
A pencil line that crosses itself makes a junction there, and one that returns to its start closes into a ring (owner request 2026-12-27; it used to be refused). An arc that turns more than 270° is rejected with `msg.roads.invalidShape`. Graph rebuild errors logged; the road is rolled back.

## 16. Art & assets
Road profiles per type with markings, kerbs, sidewalks, lamps (3 LODs). Surfaces as textures. Licences in `ASSETS.md`.

Build note 2026-12-30 (better look, step 4, unreviewed): pavements, medians, stop lines, one-way arrows and street trees are drawn; surfaces are patterns from our own shader instead of texture files. Numbers: `roads.json` `look`, PROPOSED. Choices: `docs/DECISIONS.md`.

## 17. Testing
- Given flat ground, When a street is dragged 80 m, Then a road of 10 tiles is built and money drops by 10 × cost.
- Per variant (aspect 19), Given a grade above that type's max, When released, Then `msg.roads.tooSteep` shows and nothing is built.
- Per variant, Given a curve below its min radius, Then `msg.roads.tooSharp`. A pencil corner is first rounded by up to `pencil.roundMeters` (owner request 2026-12-27).
- Given a road drawn across or onto a bend, Then both join in a junction and the bend keeps its line.
- Given a crossing under 16 m from a junction, or flatter than 20°, Then the drag bends through one shared junction (owner decision 2026-12-27), the preview shows the bent road, and the result keeps the 16 m, 20°, 6-arm and radius rules. Given no such bend, Then the old refusal.
- Given a house in the path, Then `msg.place.blocked` names the house.
- Given two street ends, When a street is drawn one tile past them, Then all three are one network and the street is straight (`roadIntent.test.ts`, `road-intent.spec.ts`).
- Given a drag from a road that goes further along it than away from it, Then the junction is on the pressed tile.
- Given a drag of 6 tiles or more that ends one tile aside, Then one straight road is built, at the price of the straight road; two tiles aside, or a shorter drag, builds the L.
- Given the end of a four-lane road, When a street is drawn in line with it from either half, Then it is straight and joined, for all wide roads in all four directions.
- Given two junctions two tiles apart on a road, When a street is drawn from the tile between them, on the road or right beside it, Then `msg.roads.junctionTooClose` shows in red and nothing is built.
- Given a second finger or a cancelled touch during a road drag, Then nothing is built and no money moves.
- Given water ≤ max span, Then a bridge is built ([road-structures](road-structures.md)).
- Given water > max span, Then `msg.roads.spanTooLong`.
- Given a 15° junction angle, Then `msg.roads.angleTooTight`.
- Given a junction 10 m from another, Then `msg.roads.junctionTooClose`.
- Given a highway dragged into a street, Then `msg.roads.needsRamp`.
- Given money 1 below cost, Then `msg.money.notEnough`; Given exact money, Then built and money = 0.
- Given steep override on, Given a 12 % grade street, Then built at cost × 2.
- Undo/redo per variant; undo blocked when a building depends on the road.
- Lifecycle transitions in aspect 20 each have one test.
- Snap tests: end snap within 6 m, side snap, 15° step with Shift.
- Hover cursor: Given the Roads tool armed and the pointer over free ground (no click), Then the tile marker exists, is green and snapped to the grid. Given the pointer over a house, water wider than the max span, or the map edge, Then it is red with the matching message and a hatch pattern. Given money 1 below the cost of one tile, Then red with `msg.money.notEnough`. Given Esc or another tool, Then the marker is removed. A Playwright test hovers the map and checks both colours.

## 18. Documentation & sign-off
Status **approved** by the owner on 2026-11-13. Not built yet.

## 19. Variants

| Type | Lanes | One-way | Speed km/h | Capacity (veh/h) | Cost/tile | Upkeep/tile/day | Max grade | Min radius | Max bridge span | Noise | Unlock |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Street | 2 | no | 40 | 600 | 65 | 0.5 | 10 % | 12 m | 64 m | low | start |
| One-way, 1 lane | 1 | yes | 40 | 400 | 45 | 0.4 | 10 % | 10 m | 64 m | low | start |
| One-way, 2 lanes | 2 | yes | 50 | 900 | 80 | 0.6 | 10 % | 14 m | 64 m | low | 500 res |
| Boulevard (tree median) | 4 | no | 50 | 1,400 | 125 | 1.2 | 8 % | 24 m | 96 m | med | 1,000 res |
| Pedestrian street | 0 cars | — | walk | 2,000 ppl | 105 | 0.6 | 12 % | 8 m | 48 m | none | 500 res |
| Curbside: street + parking | 2 | no | 40 | 550 | 170 | 1.0 | 10 % | 12 m | 64 m | low | 1,000 res |
| Curbside: street + tree walks | 2 | no | 40 | 600 | 155 | 1.0 | 10 % | 12 m | 64 m | low | 1,000 res |
| Main street (shops-friendly) | 2 | no | 30 | 500 | 175 | 1.1 | 8 % | 12 m | 64 m | low | 2,000 res |
| Four-lane road | 4 | no | 60 | 2,000 | 195 | 1.4 | 8 % | 30 m | 128 m | med | 2,000 res |
| Avenue (4 lanes + median) | 4 | no | 60 | 2,200 | 235 | 1.8 | 7 % | 36 m | 128 m | med | 4,000 res |
| Highway | 4–6 | per side | 100 | 4,000 | 295 | 2.5 | 6 % | 120 m | 256 m | high | 10,000 res |
| Highway ramp | 1 | yes | 60 | 1,200 | 215 | 1.5 | 8 % | 40 m | 128 m | med | with highway |
| Bridge | as base type | — | — | — | base × 3 | base × 2 | — | — | see type | — | see [road-structures](road-structures.md) |
| Viaduct | as base type | — | — | — | base × 4 | base × 2.5 | — | — | — | — | see [road-structures](road-structures.md) |
| Tunnel | as base type | — | — | — | base × 6 | base × 3 | — | — | — | — | see [road-structures](road-structures.md) |

Values **approved by the owner as starting values on 2026-11-13**; the Cost/tile column was replaced with our own price curve on 2026-11-15 (owner Q6, step 2.2a; rule and old → new table in `docs/DECISIONS.md`; upkeep unchanged); stored in `roads.json` and tuned later by the 50-year balance test.

## 20. Lifecycle

```text
(none) ─drag─▶ Preview ─release ok─▶ Built ─time─▶ Worn (after 20 years) ─repair─▶ Built
                  │                    │
                  └─invalid/Esc─▶ (none)├─bulldoze─▶ (none)
                                       ├─disaster─▶ Wrecked ─repair─▶ Built
                                       └─upgrade─▶ Built (new type)
```

| From | To | Condition | Blocked by | People / money / vehicles |
| --- | --- | --- | --- | --- |
| none | Hover | Tool active, pointer over the map | — | None (marker green or red, no cost) |
| Hover | Preview | Drag starts on a green tile | red tile: nothing starts | — |
| none | Preview | Tool active, drag starts | — | — |
| Preview | Built | Release, all validations pass | aspect 3 rules | Cost charged |
| Preview | none | Esc, tool switch, invalid release | — | No cost |
| Built | Worn (not in v1) | Age ≥ 20 years | — | Capacity −10 %, upkeep +20 % |
| Worn | Built | Repair (cost 30 % of build) | money | — |
| Built | Wrecked | Earthquake/tornado/meteor | — | Vehicles rerouted; closed |
| Wrecked | Built | Repair the streets tool | money | — |
| Built | Built (upgraded) | Draw a higher type over it | slope/radius of new type | Pay difference; traffic keeps flowing |
| Built | none | Bulldoze | buildings depending on it (warning only) | Refund per rule; vehicles rerouted |

## 21. Combinations & conversions
- Street meets street: junction ([junctions](junctions.md)).
- Different types meet: junction takes the larger type's style; lane counts taper over 16 m.
- Highway meets anything: only via ramp.
- Upgrade/downgrade: draw a new type over an existing road; pay the difference (downgrade refunds 50 % of the difference).
- Road over water → bridge; road into hill → tunnel offer; raised road → viaduct ([road-structures](road-structures.md)).
- Pedestrian street meets street: crosswalk junction, cars blocked.

## Out of scope
Toll roads, road-specific speed limits set by the player, lane painting per lane.

## Open questions
1. ~~Numbers in aspect 19~~ — approved as starting values (2026-11-13).
2. ~~Refund rule~~ — approved: 100 % same day, 50 % later.
3. ~~Road wear~~ — decided 2026-11-13: not in v1 (the Worn state in aspect 20 is for a later update).
4. ~~Steep override~~ — decided 2026-11-13: yes, up to 15 % at double cost.
