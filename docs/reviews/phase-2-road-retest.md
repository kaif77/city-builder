# Phase 2 — roads retest (played) and comparison with the reference

Written 2026-11-14 by **Freebuff** (not a Claude model). **No code was changed.** Phase 2 is
Claude-only (AGENTS.md, CLAUDE-ONLY PHASES), so this file is a play-test and comparison
report only: every fix below is described in words and left for Claude.

- Build: `main` at `855c28b` **plus the uncommitted step 2.1 tree** (straight roads, road panel).
- Our game: `npx vite` dev server at `http://localhost:5173`, played with a **real mouse**
  (Chromium via Playwright: `mouse.move` / `down` / `move` / `up`), 1440 × 900 and 375 × 720.
  Cities played: Green Valley 128 Classic, Green Valley 128 Sandbox, plus a second Classic pass
  for the map edge, side splits and steep ground.
- Reference: **cityrt.com was opened and played live this session** in the owner's signed-in
  browser (`/play/` → Continue into the saved 3,860-resident city), with real pointer input on
  its canvas. Screenshots 10, 31, 74, 114, 115, 116 and 117 in `/screenshots` and section F4
  of *CityRT Analysis and Recreation Guide.md* were used as the written baseline.
  **One test street was drawn in the owner's reference city by accident of the test and was
  undone immediately** (treasury back to ₵ 1,416,546, the newly drawn road gone, the undo
  button greyed out again). No reference file, image, text or code was copied or saved.
- Evidence: screenshots of **our own game only** in `docs/reviews/img/` (`r2-*.png`).

Reference methods used: behaviour, flow, feedback and level only. Nothing of their art, layout,
wording, icons, sounds or data was reused, and no reference screenshot was committed (none was
saved at all).

---

## Part A — found issues

New since the 2.1 fix pass, in the order a player meets them. "Status" is what a non-Claude
agent is allowed to do: report only.

| ID | Title | Severity | Status |
| --- | --- | --- | --- |
| RT-01 | The selected road type (and the tab you just clicked) turns **white text on a white card** while the pointer rests on it | major (readability) | open — Claude |
| RT-02 | The "Road built" toast sits **on top of the road panel's live numbers** | minor | open — Claude |
| RT-03 | In Sandbox the **"Free" tag covers the road icon** on every tile | cosmetic | open — Claude |
| RT-04 | A wide road's hover marker is a **2 × 2 block (4 cells)** for a road that is 2 cells wide | minor (REVIEW / spec) | open — owner + Claude |
| RT-05 | A drag that crosses an existing road partway is refused "Blocked by road"; the reference cuts a junction automatically | known gap (step 2.3) | open — Claude, 2.3 |
| RT-06 | Crossing a **short** road builds straight through it with no junction, while the same drag over a longer road is refused — the overlap rule depends on how close the drag ends are | major (inconsistent rule) | open — Claude, 2.3 |
| RT-07 | Hovering a **locked** type shows its full numbers in the live strip, so it looks selected although clicking it only shows the lock toast | minor | open — Claude |
| RT-08 | With ◉ 59 the hover is **green**, but releasing says "you need ◉ 275" — the green state promises a road it cannot buy | minor | open — Claude |

### RT-01 — selected tile and clicked tab become white on white

**Severity:** major — the player cannot read the type they just picked.

**Steps to reproduce**
1. New City → Green Valley → 128 → Sandbox → Build here.
2. Press `T`, then click the **Street** tile, then leave the pointer on it.
3. Or, at 375 px width, click the **Highway** tab and leave the pointer on it.

**What happened:** the armed Street tile keeps its icon but its background turns near-white
(`#fffdf8`) while the text stays paper-white: "Street" and "◉ 60 / tile" disappear
(`docs/reviews/img/r2-panel-hover.png`). The same happens to the selected tab: in
`r2-phone-tabs.png` the "Highway" chip is a white pill with invisible white text.
Measured computed styles after clicking: colour `rgb(251,246,236)` on background
`rgb(255,253,248)` — contrast about 1:1.

**What should happen:** the selected state must stay readable in every pointer state
(dark card, light text), which is what the tile looks like when the pointer is elsewhere
(`r2-sandbox-closeup.png`).

**Likely cause (not applied):** the global rule `src/styles.css:44`
`button:hover:not(:disabled) { background: #fffdf8; }` has one more pseudo-class than
`.chip.active` (`styles.css:154`) and `.terrain-tool.armed` (`styles.css:1188`), so on hover it
wins for `background` while `color` stays `var(--paper)`. It affects the terrain panel tiles the
same way, so it predates this step; it is listed here because it is now the first thing a player
sees in the road panel. Suggested fix: give the active/armed rules the same or higher
specificity (e.g. `.chip.active:hover:not(:disabled)`, `.terrain-tool.armed:hover:not(:disabled)`)
and add a colour-pair test.

**Missing test:** a Playwright check that hovers the armed tile and the selected tab and asserts
the computed text colour is the dark ink, or that background ≠ text colour.

### RT-02 — the toast covers the road panel's live numbers

**Severity:** minor.

**Steps to reproduce**
1. Classic or Sandbox, press `T`, draw a street and release it.
2. Look at the panel's live row while the "Road built" toast is up (about 2.4 s).

**What happened:** the toast is centred at the bottom (`bottom: 6.6rem`) and lands inside the
road panel, directly over `[data-testid="road-live"]`. Measured at 1440 × 900: toast box
y 760.8–794.4, live row y 772.6–801.4 → **21.8 px of overlap**, i.e. the whole first text line.
Seen in `r2-street-built.png`, `r2-side-split.png` and `r2-phone-tabs.png`.

**What should happen:** the live numbers (lanes · speed · capacity · cost · upkeep, or the
hovered type while drawing) stay readable, because the toast appears exactly when the player
starts a new road. Suggested fix: lift the toast above the panel while a panel is open, or
place it just under the top bar on the left, or shorten its lifetime.

### RT-03 — the "Free" tag covers the road icon in Sandbox

**Severity:** cosmetic.

**Steps to reproduce**
1. Sandbox city, press `T`.
2. Look at the tiles on any tab.

**What happened:** every tile's "Free" badge (`position:absolute; top:2px; right:3px`) overlaps
the icon. Measured on the Street tile: glyph box x 40.3–68.3, tag box x 52.8–83.3 → the tag
covers about **55 % of the icon's width**. On the 375 px layout it covers nearly the whole icon
(`r2-sandbox-closeup.png`, `r2-phone-panel-closeup.png`).

**What should happen:** the icon stays whole and the "Free" marker sits beside the price line
or under the name. Suggested fix: put the tag in the price line ("◉ 60 / tile · Free") instead
of absolutely positioning it over the artwork, and drop the separate tag on the armed tile.

### RT-04 — wide roads show a 4-cell marker for a 2-cell road (REVIEW)

**Severity:** minor — a preview that over-states the footprint.

**Steps to reproduce**
1. Sandbox, `T`, tab Wide, pick Boulevard.
2. Hover open ground and read the ghost; then drag a straight Boulevard.

**What happened:** the hover marker is a **2 × 2 block of 4 cells**
(`previewRoad` → `planRoadStart` returns `widthCells²` tiles, i.e. 4), but the finished
Boulevard claims **2 cells across** (a 40 m boulevard claimed 12 cells in two rows). The hover
therefore suggests the road is two cells wide in *both* directions. `r2-wide-hover.png` shows
the four-cell block; `r2-wide-built.png` shows the two-cell road.

**What should happen:** the marker should show the real footprint — a two-cell bar across the
road direction — or keep the square but say "wide" in the label. The 2.1 fix (P2-B-02) was
written this way on purpose because the drag direction is not known before the drag starts;
this report only records that the result is ambiguous in play.

**Decision needed (owner or Claude in 2.2):** either accept the 2 × 2 "room it needs" block, or
orient the two cells with the last drag direction / the pointer's nearest road, and keep a test
for both.

### RT-05 — a drag that crosses an existing road is refused, the reference makes a junction

**Severity:** known gap, already listed in `PROGRESS.md` for step 2.3.

**Steps to reproduce:** build a 48 m street, then draw a new street that crosses it at right
angles, starting and ending off the road.

**What happened:** the pill turns red "Blocked by road" (`msg.place.blocked`), nothing is built,
nothing is charged — see the `overlap-through` run and `r2-overlap.png`. A drag that *starts* on
the road's side works (it splits the road in two and joins: 1 edge → 3 edges, undo puts it back).
The reference game cut a T-junction automatically when a new road met an existing street edge.

**What should happen:** step 2.3 (junctions.md) splits at the crossing point. No change now.

### RT-06 — crossing a short road builds through it, crossing a long one is refused

**Severity:** major — the same gesture gives two different answers depending on the road it
crosses.

**Steps to reproduce**
1. Classic, Street armed. Draw a short street (4–5 cells).
2. Draw a second street that crosses it at right angles, starting and ending off the road.
3. Repeat with a longer first road (10+ cells).

**What happened:** with the short road the crossing was **built**: label "Street · 56 m · ◉ 571 ·
clears 4 trees · grade 3.2%", two edges (the old street and the crossing), 12 shared cells, no
junction. With the longer road the same kind of drag is refused "Blocked by road".
**Why:** `allowedRoad` in `src/engine/roads.ts` lets a road cell be shared when it is within
`joinReachMeters` (24 m) of the drag's start or end; a 4-cell street is short enough that the
crossing point falls inside that reach from both ends, so the overlap passes. Nothing then
creates a node at the crossing, so two ribbons cross on the same cell.

**What should happen:** step 2.3 splits at the crossing and makes a junction. Until then the
rule should at least be consistent (refuse, as the `PROGRESS.md` known gap says). Worth telling
Claude because the known-gap note currently says such drags are refused, and they are not.

**Missing test:** unit — a crossing over a short road and over a long road give the same kind
of plan (both refused until junctions exist, or both split).

### RT-07 — a locked type fills the live strip as if it were selected

**Steps:** Classic with 0 residents, open `T`, click the Highway tile (locked).

**What happened:** the toast says "Unlocks at 10000 residents." and Street stays armed, but the
live strip switches to "Highway · 4 lanes · 100 km/h · 4000 veh/h · ◉ 320 per tile · …", which
reads as if Highway had been picked.
**Why:** `shown = hovered ?? armedType` in `src/ui/RoadPanel.tsx` takes the hovered tile even
when it is locked; the tooltip handles locks, the live row does not.
**What should happen:** show the lock line ("Unlocks at {n} residents") for a locked tile, as the
terrain panel does for locked tools.

### RT-08 — a green hover the player cannot afford

**Steps:** set the treasury to ◉ 59 (developer handle), hover flat ground with Street armed.

**What happened:** green "Street: drag to draw"; on release the toast says "Not enough money for
this. You need ◉ 275." The green state is based on `cheapestRoadStart` (one tile on the cheapest
ground, ◉ 54), not on the road the player is about to draw.
**What should happen:** this is the fix chosen for P2-B-07, so it is a wording/UX question, not a
regression: a green start that ends in "not enough" is confusing at 59 coins. Options: keep it,
or make the hover neutral (grey) with "You can afford about N m" instead of green.

### Also still open (unchanged, not road code)

- **P2-B-11**: below ~900 px the bottom bar shows only hotkey letters (`r2-phone-panel.png`,
  `r2-phone-tabs.png`). Phase 0 HUD; needs an owner decision.
- **B-08**: the top bar overflows under ~820 px (Phase 1 note).

---

## Part B — how our roads compare with cityrt.com (level check)

Live reference session, same features. "Reference" column records behaviour only.

| Feature | Reference does (live / screenshot no.) | Ours does (`r2-*.png`) | Level | Fix or owner question |
| --- | --- | --- | --- | --- |
| Opening the tool | `T` or the Roads button opens a shape toolbar **and** the catalogue; the tool is armed by picking a card | `T` opens the panel **and** arms Street in one press, so the hover square is live at once | **above** | — |
| Catalogue | 19 types in count-badged tabs (Streets 5, Curbside 7, Wide 2, Highway 1, Traffic control 1, More 3) plus a search box and a style chip; each card has name, a one-line descriptor ("two-way", "tree-lined median", "car-free") and price per tile (10) | 12 approved types in four named tabs; tiles show icon, short name, price per tile, "Free" tag in Sandbox, population lock; tooltip and live strip give lanes · speed · capacity · cost · upkeep | **equal** | Ours shows more numbers per type but no at-a-glance descriptor on the tile (RT-03 shows the tag problem). 12 types do not need a search box. No change needed unless the owner wants descriptors. |
| Shape / settings strip | Always visible above the panel: straight, curve, arc, L/junction, height stepper (− 0 +), surface dropdown (Asphalt), lane profile, roundabout ring | The settings row exists but is empty; shape buttons and the level stepper come in 2.2, surface in 2.5, roundabout in 2.3 | **below** | Scheduled, not a 2.1 defect: step 2.2 is the next session. |
| Hover before any click | A faint grey footprint on the grass plus a small chip "₵ 60 per tile  Street"; no allowed/blocked colour | Green tile-snapped square + "Street: drag to draw"; red with hatching and a translated reason (water, building name, off map, lock, money, too steep); price of the type in the panel live row | **above** | — |
| Drag ghost and readout | The drag bends into an **L along the grid**; the top bar shows total cost, "88 m, turn 90°, 13 tiles, Pont Neuf: 4 tiles, Street"; per-segment labels ("40 m 6 tiles") ride on the ground | A straight free-angle ghost with one pill: "Street · 32 m · ◉ 265 · clears 1 tree · grade 4.0%" | **equal** (different model) | **Owner question for 2.2/2.3:** the reference makes a corner in one drag; ours needs two drags. Our approved roads.md aspect 2 says straight / curve / arc / free-angle, so no L mode is in scope. Keep ours, or add an optional L? |
| Water inside a drag | Turns into a named bridge by itself ("Pont Neuf: 4 tiles") | Water is refused with "There is water here" | **below** | Scheduled: step 2.4 (road-structures). Nothing to do in 2.1. |
| Blocked by a building | The ghost is shown, then on release a red chip "⚠ blocked here: building" — no name, no money taken | Red hatched ghost **before** release, naming the building ("Blocked by Stone Barn"), plus a toast; nothing charged | **above** | — |
| Cost shown vs charged | Cost appears in the top bar during the drag; card prices are per tile | Label "◉ 265" and the charge was exactly 265 (240 for 4 tiles + 25 for one tree), whole coins | **equal / above** | — |
| Joining an existing road | Snaps to the edge and makes a T-junction with crosswalks, lamps and kerbs | Snaps to the end (shares the node) or to the side (splits the road in two, one undo step); no junction shape, crosswalks or lamps yet | **equal** on graph behaviour, **below** on looks | Junction shape 2.3, furniture 2.5 (already planned). |
| Drawing over the same line | Has Replace / Repaint tools (spec research, 2026-11-13) | Neutral grey "Already a Street here", free; a better type upgrades and charges only the difference; a worse type over a better one builds nothing | **equal** | — |
| Undo | Top-bar undo after a road: money back to the old total | One drag = one undo step; money, cells and trees return exactly (100,000 → 99,735 → 100,000); redo re-charges | **equal** | — |
| Steep ground | Refuses steep stretches unless "terrain anarchy" is on | Refuses with "Too steep for this road. Try a gentler route, a viaduct or a tunnel." before release, nothing charged | **equal** | — |
| Map edge | Not tested live | Red "Outside the map" when the pointer is past the edge | **above** (reference untested) | — |
| Phone / narrow window | The site says it is a PC game; playing on a phone is not offered | Playable at 375 px: panel fits (358 px, no inner scroll), tabs wrap, drags work | **above**, with a defect | Bottom-bar labels still hidden (P2-B-11). |
| Panel look | Hand-drawn notebook cards with tape and sketches | Tile grid shared with the terrain panel, our own colours and glyphs | **equal** | RT-01 and RT-03 are look defects to fix, not design changes. |
| Console | Not inspected | No app errors or warnings in either pass; only Chromium's GPU stall notice from screenshots | — | — |

**Rows marked below:** the shape strip (2.2), water/bridges (2.4) and junction visuals
(2.3/2.5) — all outside step 2.1 and already in the phase plan. There are no unexplained below
rows for the work that exists.

---

## Part C — what worked in play (regression check of the 2.1 fixes)

| Check | Result |
| --- | --- |
| Hover on flat ground | green "Street: drag to draw", updates on every move |
| Hover on water | red, hatched, "There is water here" (`msg.place.water`) |
| Hover on scenery | red, names it ("Blocked by Stone Barn") |
| Hover off the map (zoomed out) | red "Outside the map" (`msg.place.outOfBounds`) |
| Terrain over a road cell | red "Can't move the ground here: held by road." (`msg.terrain.heldBy`) |
| Drag a street | "Street · 32 m · ◉ 265 · clears 1 tree" → built, charged exactly 265, HUD 100,000 → 99,735 |
| Trees on the route | 1 tree cut and gone from `world.trees` (1300 → 1299); undo puts it back (→ 1300) |
| Same line again | neutral grey "Already a Street here", 0 charged |
| Worse type over a better road | "Already a Boulevard here", 0 charged |
| Better type over a road | plan is an upgrade (`change` present, difference charged) |
| Join a road end | shares the node (2 edges, 3 nodes), continuous geometry |
| Join a road side | splits the old road and joins (1 edge → 3 edges, 4 nodes); one undo restores 1 edge, 7 cells and the exact money |
| Undo / redo | exact money, cells and trees both ways |
| Esc mid-drag | nothing built, nothing charged, panel stays open |
| Right-click mid-drag | nothing built, nothing charged (P2-B-01 stays fixed) |
| Release over the panel | nothing built, no charge, the preview hides (P2-B-09 stays fixed) |
| Press without moving | stays green, no "too short" error (P2-B-10 stays fixed) |
| Locked type in Classic | toast "Unlocks at 1000 residents.", Street stays armed, tile dimmed with "1000 people" |
| Locked tile tooltip | starts with "Unlocks at 1000 residents", then the full name and the five numbers |
| Panel content | 4 Streets tiles, groups TWO-WAY / ONE-WAY / PEOPLE ONLY, price on every tile, live row with all five numbers, tooltips carry lanes · speed · capacity · cost · upkeep |
| Wide road | sandbox: "Boulevard · 40 m · Free in Sandbox · clears 4 trees", built 2 cells wide |
| Steep ground | "Too steep for this road. Try a gentler route, a viaduct or a tunnel."; nothing built or charged |
| Crossing an existing road | refused as "Blocked by road" (RT-05, expected until 2.3) |
| 375 px panel | no horizontal scrolling (358 px panel, tabs and groups wrap) |
| Console | no app errors or warnings |

## Part D — limits of this test

- Performance was not judged: the test browser is Chromium without a GPU (SwiftShader), so frame
  rates say nothing about the owner's machine.
- Save/reload of roads could not be played: there is no Save or Load button until Phase 14. Only
  unit tests cover the save version 2 migration.
- Touch was not exercised (narrow-window mouse only, no finger drag or two-finger camera).
- Curves, height modes, junction shapes, bridges, bulldoze and street furniture do not exist yet
  (2.2–2.5), so they were not compared as missing features.
- The reference was played at its default camera only; its curve, arc, roundabout, Replace and
  Repaint tools were not exercised, so those rows are not scored.
- The reference screenshots in `/screenshots` were read only; no new ones were saved.

## Part F — every road type and every blocker, both games

### F1. The catalogue, type by type

Reference drags were all 80 m / 10 tiles in the same clear field (readout "80 m, 10 tiles"), so
the charge should be 10 × the card price. Ours was dragged 32 m / 4 tiles per type in Sandbox
(free) and Classic (charged, whole coins).

| Reference type (₵/tile) | What the reference did | Ours (◉/tile) | Level |
| --- | --- | --- | --- |
| Street, two-way (60) | Built; charged **exactly 600** for 10 tiles | Street (60): same cost per tile, 1 cell wide, charged 265 for 32 m + 1 tree | **equal** |
| One-Way, 1 lane (50) | Built; ≈500 charged | One-way (50) | **equal** |
| One-Way, 2 lanes (70) | Built; ≈700 charged | Wide one-way (70) | **equal** |
| Boulevard, tree-lined median (140) | Built; ghost drawn **2 cells wide**; ≈1,400 charged | Boulevard (140), 2 cells wide | **equal** |
| Pedestrian, car-free (90) | Built; ≈900 charged | Walking (90) | **equal** |
| Parking (50) | Not a road: hover/drag readout "16 m", charged 0 — a kerbside strip | — | **not in our road list** (our plan: decoration & surfaces, Phase 13) |
| Tree Walk (45) | Same: a kerbside strip, not a road | — | Phase 13 |
| Wide Sidewalk (55) | Same: a kerbside strip, not a road | — | Phase 13 |
| Street with Parking (160) | Built; readout adds a second count "curbside: 9 tiles" | Street with parking (160), one piece | **equal on paper**; our readout has no curbside count because the curb is part of the type |
| Street with Tree Walks (150) | Built; readout "curbside: 9 tiles" | Tree-lined street (150) | **equal** |
| Main Street (165) | Built; readout "curbside: 9 tiles" | Main street (165) | **equal** |
| Avenue with Tree Walks (330) | A combined type in their catalogue | No single type; ours = Avenue (240) + Tree-lined (150) chosen separately | **below in catalogue convenience** — a combo type is not in our approved 12; owner may want it in Phase 13 |
| Four-Lane Road (180) | Ghost **2 cells wide**, per-segment labels ("40 m 6 tiles", "64 m 9 tiles"); my run was blocked by buildings so no clean charge | Four-lane (180), 2 cells | **equal** |
| Avenue, 4 lanes + median (240) | Same shape as Four-Lane | Avenue (240), 2 cells | **equal** |
| Highway (320) | Present as the only Highway card | Highway (320), 2 cells, 100 km/h | **equal** |
| Traffic control (1 entry, no price) | The roundabout/ring tool, not a road type | Roundabout comes in step 2.3 | scheduled |
| More: Power Line (40), plus 2 unpriced entries | Utility and stop tools inside the Roads panel | Power lines belong to Phase 4 utilities | **different structure**, same capabilities planned |
| Highway ramp | In our catalogue (200) | — | Ours has a ramp type the reference does not show as a card in the Highway tab; not a problem, it is in our approved spec. |

**Conclusion:** every road type the reference sells that our approved 12 cover charges the same
per tile (60/50/70/140/90/160/150/165/180/240/320) and the same per-length model (a wide road is
charged per tile of length, not per claimed cell — ours does the same). The only catalogue
differences are the three kerbside decoration strips, the avenue-with-tree-walks combo, the
roundabout tool and power lines, all of which sit in later steps or later phases in our plan.

### F2. Blockers and how each game handles them

| Case | Reference | Ours | Level |
| --- | --- | --- | --- |
| Water | A drag across the river turns into a **named bridge** ("Pont Neuf: 4 tiles") inside the same gesture; the readout totals the bridge in | Refused: "There is water here" (bridges are step 2.4) | **below until 2.4**, as planned |
| A building in the way | Ghost turns red on the grid; on release a chip "⚠ blocked here: building" (no name); nothing charged | Red hatched square **before** release with the building's name ("Blocked by Stone Barn") and a toast; nothing charged | **above** |
| Crossing an existing road | New road joins and makes a T-junction with crosswalks, lamps, kerbs | Short road: builds straight through with no junction (RT-06). Longer road: "Blocked by road". End joins and side splits work | **below / inconsistent** — RT-06, step 2.3 |
| Crossing with a curve | Special message: "A curved road can only be crossed straight across" | No curves yet (2.2) | n/a |
| Sloped ground | Refuses steep stretches unless "terrain anarchy" is on | Refuses before release: "Too steep for this road. Try a gentler route, a viaduct or a tunnel." | **equal** |
| Locked type | No locks in a 3,860-resident city (all 19 cards open) | Locked cards show the residents needed and refuse with a toast; the live strip wrongly shows the locked type's numbers (RT-07) | **equal** on rules, minor defect |
| Not enough money | Not reachable in their sandbox-ish city | Green hover at ◉ 59 then "you need ◉ 275" on release (RT-08); at 0 money the toast is correct | **equal**, UX question |
| Too short a drag | A tiny drag shows only a hover readout and builds nothing | A press without moving stays neutral; a sub-tile drag builds nothing, no error | **equal** |
| Off the map | Not exercised (map edge not on screen at their default camera) | Red "Outside the map" | **above** (reference untested) |
| Trees / forest | Research notes say forest blocks placement | Builds, cuts the trees at ◉ 25 each, says "clears N trees", undo puts them back | **above** (owner rule) |
| Redrawing the same line | Has separate Replace and Repaint tools | Neutral "Already a Street here", free; upgrades charge only the difference; a worse type over a better one builds nothing | **equal** |
| Undo | Top-bar undo refunded the test road | One undo step per drag; money, cells and trees return exactly | **equal** |

### F3. Things the reference shows that we should keep in mind (not copy)

- **Per-segment readouts while dragging** ("40 m 6 tiles", "64 m 9 tiles", plus a total with
turn and bridge lines). Ours gives one pill with length, cost, trees and grade. Ours is clearer
about money; theirs is clearer about how many tiles each stretch claims. Consider adding the
tile count to our pill in 2.2.
- **A red tint on the whole ghost**, not only on the end square, when the route is blocked.
  Ours hatches the end square and turns the reason pill red, but the ghost itself stays one
  colour.
- **Their error chip stays on screen** until another action (I saw "blocked here: building" for
  several minutes). Our toast disappears after ~2.4 s — ours is better.
- **Curb decorations live inside the roads panel** (Parking, Tree Walk, Wide Sidewalk), which is
  why their Curbside tab has seven entries. Our approved 12 keep them out; Phase 13's decoration
  and surface work is the place for them.

## Part G — different areas, and how the roads actually look

Date: 2026-11-14. Real mouse drags against the owner's dev server, then close cameras
(55–110 m zoom) and low camera tilts (18–22°) to look at the result. Screenshots in
`docs/reviews/img/` under `r4-*` (whole-map pass), `r5-*` (surface numbers), `r6-*` (where the
terrain swallows the road), `r7-*` and `r8-*` (junctions, close and low angle).

### G1. Where roads were built

| Map | Places tried | Result |
| --- | --- | --- |
| Green Valley (128) | open grass, lake bank, woods, next to a barn | built in all four; lake bank is steep and the ground cuts into the ribbon (RT-10) |
| Tea Slopes (128) | grass shelf, 7 % hillside, ridge, woods, water edge | flat and woods builds fine; much of the hillside is refused as too steep, which is the rule working |
| Coral Bay (128) | coastal flat, sand strip, beach road beside the sea, woods | builds on flats and sand; a 200 m run across an 8.6 % grade built and looks like a plank on the slope |
| Twin Lakes (128) | woods, lake shore, flats | builds and clears trees; crowns overhang the carriageway (G4) |
| Sandbox | flat test ground | used for the close-ups and the junction captures |

Roads on water are refused on all four maps ("There is water here"), as planned for 2.4.
The coastline road simply stops at the sand edge, which looks tidy (r4-coral-bay-water-edge).

### G2. What looks right

- The ribbon tracks the smooth ground closely. Measured against `world.heightAt` with the built-in
  0.12 m lift subtracted: flat ground −0.007…+0.006 m; the 200 m 8.6 % run −0.131…+0.134 m, with
  98.4 % of samples inside ±0.05 m. No sinking relative to the height function.
- Widths are honest: a Street covers one cell of carriageway, the Boulevard two, with the 0.6 m
  inset visible as a thin grass edge on both sides.
- Type colours do differ when seen close, and the edge of the ribbon is clean and straight.
- Trees are cleared from the cells the road claims, and undo puts them back exactly.

### G3. What looks wrong

**RT-09 — every junction gets a black disc (blocking, most visible defect).**
Where two roads meet, the round cap that covers the join renders as a flat black circle roughly
the width of the road, sometimes with light streaks where it fights with the ribbon underneath
(`r8-join-same-high.png`, `r8-join-same-low.png`, `r7-join-high.png`, `r7-street-low.png`). It is
not a shadow: with `?quality=low` the tree shadows disappear and the disc stays identical. It is
not the colour table: the cap pushes the same `r,g,b` as the ribbon. The cap fan in
`src/render/roadMesh.ts:79–100` is built `(centre, centre+1+k, centre+1+(k+1))` with angles
increasing counter-clockwise in the x/z plane, which puts the geometric normal **down** while the
shader normal is `(0,1,0)`; the material is `DoubleSide`, so the two disagree and the face shades
black. Flipping the fan order (`centre, centre+1+(k+1), centre+1+k`) and dropping the extra
`CAP_LIFT` gap, or drawing one cap per node instead of one per edge, should be checked first. The
second half of the defect is that a Street/Boulevard junction gets **two** caps at the same height
in two different greys, which is what flickers in `r7-join-high.png`. This was present in the
earlier pass (`p2-B-side-split.png`) but trees hid it there.

**RT-10 — the drawn hillside swallows the road on twisted cells.**
`roadMesh` drapes the ribbon on `world.heightAt` (bilinear between the four corner heights of a
cell) every 3 m plus 0.12 m. The terrain is drawn as **triangles** over those same corners, and a
cell whose corners are not coplanar has its triangles sitting up to
`|h00 + h11 − h10 − h01| / 4` above the bilinear surface. Where that is more than 12 cm the ground
covers the road: it reads as notch-shaped bites and as the road disappearing into a crest
(`r6-buried-green-valley.png`, `r4-tea-slopes-water-edge.png`, `r5-long.png`). Share of cells where
this can happen:

| Map | Worst cell | Cells over 12 cm | Cells over 8 cm |
| --- | --- | --- | --- |
| Green Valley | 0.43 m | 3.0 % | 3.7 % |
| Tea Slopes | 1.35 m | **15.3 %** | 31.5 % |
| Coral Bay | 0.57 m | 0.9 % | 1.2 % |
| Twin Lakes | 1.50 m | 1.7 % | 2.6 % |

Tea Slopes is where it is obvious; Green Valley loses the road along its lake bank. Options, in
order of how good they would look: terrace the ground slightly under road cells (the usual city
builder answer, and it also fixes buildings), drape each road vertex on the same triangulated
terrain the renderer draws, or raise the lift per vertex by the local twist plus a margin. A
constant bigger `LIFT` only hides it on the gentlest maps.

**RT-11 — the surface itself is a plain ribbon.**
Seen close, a road is a flat, uniform, untextured strip: no kerb, no edge line, no markings, no
thickness, and its two long edges stay perfectly straight while the ground rolls underneath. At a
low camera it reads as a grey sheet laid on the grass (`r7-street-low.png`). At 200 m+ zoom the
types are only distinguishable by width, because the greys are close (`r5-long.png`). This is the
planned state before step 2.5, so it is not a defect — it is the baseline to improve, and the
twist problem above is what will be most visible once kerbs and lines are added.

**RT-12 — the steep refusal gives no number and no place.**
The pill shows `grade 8.6%` while a route is allowed, but the refusal is only "Too steep for this
road. Try a gentler route, a viaduct or a tunnel." A run that averages 7 % can be refused because
one 8 m step inside it passes the type's limit, and the player cannot see which step or how far
off it is (`r5-hill-close.png`). Suggest putting the grade in the refusal and tinting the
offending cells red, the way a blocked end square is tinted now.

### G4. Map-to-map differences worth knowing

- **Woods:** building clears only the cells the road claims, so crowns from the next cell overhang
  the carriageway heavily at this crown size (`r4-twin-lakes-woods.png`). A one-cell clearance
  around roads, or smaller crowns near roads, would look much better in 2.5.
- **Sand and grass:** the road surface does not change over sand or rock; it is the same grey strip.
  Fine for 2.2, worth revisiting with the surface work.
- **Steep allowed ground:** an 8.6 % road looks like a plank on a slope because the ribbon has no
  thickness and the ground shows through where cells twist (RT-10).
- **Water edge:** the best-looking case in the whole pass — the ribbon stops cleanly at the sand
  and the water does not clip it.

### G5. Limits of this look pass

Headless Chromium (SwiftShader), screenshots only, one viewport (1440×900), all runs at about
08:00 so no evening or night lighting was judged, no touch device, and the black disc and the
twist numbers come from the author's own camera positions — Claude should confirm both on a real
GPU before closing them.

## Part E — what Claude should pick up next (in this order)

1. **RT-01** — fix the hover/active colour clash in `src/styles.css` (affects the road panel and
   the terrain panel), with a test for both.
2. **RT-03** — move the Sandbox "Free" tag into the price line.
3. **RT-02** — keep the toast clear of the road panel's live row.
4. **RT-04** — decide the wide-road hover shape and adjust the marker or the label (step 2.2
   touches the same code).
5. **RT-05 / RT-06** — junction splitting, already planned for step 2.3. RT-06 says the current
   overlap rule is inconsistent (short crossings build through, long ones are refused); fix or
   document it before junctions hide the symptom.
6. **RT-07** — the live strip should show a lock line for a locked tile, not the type's numbers.
7. **RT-08** — decide whether a green hover you cannot afford is acceptable wording; it is a
   consequence of the P2-B-07 fix, not a regression.
8. **RT-09** — the black disc at every junction (see G3). Highest visual impact of anything found
   in this pass; worth fixing before 2.3 adds more joins.
9. **RT-10** — roads hidden by the drawn terrain on twisted cells (G3 table). Decide between
   terracing under roads, draping on the drawn triangles, or a per-vertex lift.
10. **RT-12** — put the grade in the steep refusal and mark the steep cells.
11. **RT-11** and G4 are notes for step 2.5, not defects to fix now.
12. The owner questions from this pass: (a) should a diagonal drag bend into an L like the
   reference (Part B), (b) do you want an "avenue with tree walks" style combo type (Part F1),
   (c) should the drag pill also show the tile count (Part F3).
