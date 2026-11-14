# Phase 2, step 2.1 — bug hunt (play test)

Written 2026-11-14 by **Freebuff** (not a Claude model). **No code was changed.**
This is a bug list only; every suggested fix is described in words and **not applied**.
Step 2.1 is uncommitted work in the working tree (`git status` still shows the 2.1 files as modified/untracked; nothing was staged, committed or stashed).

- Build: branch `main`, last commit `855c28b docs: approve Phase 1, add Phase 2 prep and road decisions`, plus the uncommitted step 2.1 changes.
- Dev server: `npx vite --port 5199` → http://localhost:5199 (the `npm run dev` server on 5173 was already in use).
- Browser: Playwright-bound Chromium (1440 × 900 unless a bug says otherwise), real mouse events (down/move/up), plus one 375 × 720 pass for phone width.
- Maps and modes played: Green Valley 128 (Classic, Sandbox), Tea Slopes 128 (Sandbox, hills and woods), a 384 Green Valley (Sandbox, stress).
- Chosen road numbers from `src/data/roads.json` were used as the expectation everywhere (snap 6 m, min length 8 m, join reach 24 m, Street 60/tile, 10 % grade, Boulevard 8 %, Highway 6 %).

## Summary

| ID | Title | Severity |
| --- | --- | --- |
| P2-B-01 | Right-click does not cancel a road drag; the road is still built on release | major — **FIXED 2026-11-15** |
| P2-B-02 | Hover square for a wide road is one cell, not two | major — **FIXED 2026-11-15** |
| P2-B-03 | Roads go through woods and the trees stay standing in the middle of the road | major — **FIXED 2026-11-15** |
| P2-B-04 | Drawing a road again over the same line adds a second edge instead of merging | major — **FIXED 2026-11-15 (see DECISIONS: partial scope)** |
| P2-B-05 | No preview square and no reason at all when the pointer is off the map | major — **FIXED 2026-11-15** |
| P2-B-06 | Terrain hover over a road cell is green and claims it will raise, though nothing can change | minor — **FIXED 2026-11-15** |
| P2-B-07 | "Not enough money" quotes one tile, not the road, and the pill and the toast disagree | minor — **FIXED 2026-11-15** |
| P2-B-08 | Cost label rounds to whole coins, the treasury is charged to the cent | minor — **FIXED 2026-11-15** |
| P2-B-09 | Releasing the drag over the road panel builds a road at a tile hidden behind the panel | minor — **FIXED 2026-11-15** |
| P2-B-10 | Pressing the mouse button (before any drag) flips the square to red "That road is too short." | cosmetic — **FIXED 2026-11-15** |
| P2-B-11 | Below ~900 px the bottom bar hides every label, leaving only hotkey letters | cosmetic — **NOT ROAD CODE: kept as designed (Phase 0 test asserts hidden labels); see PROGRESS** |
| P2-B-12 | Road cards and tooltips never show capacity (spec aspect 5 asks for it) | minor — **FIXED 2026-11-15** |
| P2-B-13 | In Sandbox the cards say "Free in Sandbox" instead of the price, so types cannot be compared | cosmetic — **FIXED 2026-11-15** |
| P2-B-14 | Two roads meeting leave a wedge notch in the surface where the ribbons join | cosmetic — **FIXED 2026-11-15 (round caps at joins; real junction shapes are step 2.3)** |
| P2-B-15 | The cost pill does not flip at the screen edge and can sit under the road panel | cosmetic — **FIXED 2026-11-15** |

---

## P2-B-01 — Right-click does not cancel a road drag; the road is still built on release

**Severity:** major

**Steps to reproduce**
1. New City → Green Valley → 128 × 128 → Classic → Build here.
2. Press `T` (panel opens, Street armed).
3. Drag from one tile 5 tiles to the right, keeping the left button **down** (label reads `Street · 40 m · ◉ 311 · grade 5.2%`).
4. Still holding the left button, press and release the **right** button.
5. Release the left button.

**What happened:** The ghost stays green through the right-click, and on the left release the road is built and `◉ 310.5` is taken (treasury 100,000 → 99,689.5), toast "Road built". Nothing is cancelled.
**What should happen:** `roads.md` aspect 5: "LMB drag to draw; release to build; **RMB or Esc cancels**." Aspect 4 also lists "Esc mid-drag: cancels without cost". A right-click during a drag must cancel the preview and charge nothing. (Esc does work — checked.)

**Console errors:** none.

**Likely cause:** `src/render/CityScene.tsx:638` `onPointerDown` switches `dragging` to `'rotate'` for `event.button === 2`, but a `pointerdown` is not delivered for a second button while one is already down (the browser only sends `mousedown`), so the state never changes; `endPointer` (`CityScene.tsx:672`) then sees `dragging === 'stroke'` and calls `onStrokeEnd` → `commitRoad` (`src/ui/GameScreen.tsx:298`) builds. Suggested fix (not applied): listen for `mousedown`/`contextmenu` with `button === 2` while a stroke is active and call `onCancel` + clear the stroke, or check `event.buttons` in `endPointer` and drop the stroke when the secondary button was used.

**Missing test:** Playwright — start a road drag, right-click, release, assert 0 road edges and money unchanged.

**Screenshot:** —

---

## P2-B-02 — Hover square for a wide road is one cell, not two

**Severity:** major

**Steps to reproduce**
1. Green Valley 128, Sandbox, press `T`, tab **Wide**, pick **Boulevard**.
2. Move the pointer over open flat ground without clicking.

**What happened:** The green hover square is a single 8 m cell, and the ghost drawn while dragging is a one-cell-wide ribbon. The finished boulevard is 2 cells wide (a 64 m drag claimed 18 cells in two rows, z = 65 and 66), so the preview under-reports the footprint by half.
**What should happen:** `AGENTS.md`, PLACEMENT PREVIEW: the square must match the footprint; the review request says "Wide roads (Boulevard, Four-lane, Avenue, Highway): is the square 2 cells wide?". `roads.md` aspect 6 says a square follows the pointer, and `roads.json` gives `widthCells: 2` for those types, so the marker and ghost must show 2 cells. The same happens with Four-lane, Avenue and Highway (all `widthCells: 2`).

**Console errors:** none.

**Likely cause:** `src/engine/roads.ts:400` `planRoadStart` returns `tiles: [tile]` — one cell — regardless of `type.widthCells`; `previewRoad` (`roads.ts:424`) then hands that single cell to `showFootprint`. `planRoad` (the drag) uses `segmentCells(..., type.widthCells)` and is correct. Suggested fix (not applied): in `planRoadStart`, build the marker from the same cell shape `segmentCells` would produce for one step (a 2-cell block oriented across the road), or return the width so the renderer can draw a footprint of `widthCells` cells.

**Missing test:** unit — `previewRoad(world, 'boulevard', tile, …)` returns 2 tiles (and a test per wide type); Playwright — hover a wide type and assert the footprint tile count.

**Screenshot:** `docs/reviews/img/p2-B-wide-hover.png` (one-cell green diamond), `docs/reviews/img/p2-B-wide-built.png` (2-cell-wide finished boulevard).

---

## P2-B-03 — Roads go through woods and the trees stay standing in the middle of the road

**Severity:** major

**Steps to reproduce**
1. Green Valley 128, Sandbox, press `T`, pick Street.
2. Find a wood (any dense tree patch on flat ground; one was at cells 47–54, 28).
3. Hover a wooded cell → the square is **green**, label "Street: drag to draw".
4. Drag 8 cells through the trees and release.

**What happened:** The road builds (`Street · 56 m`), and the finished ribbon runs straight through the forest with **7 trees still standing on the asphalt** (counted: 7 trees inside the road's claimed cells). The same happened on Tea Slopes.
**What should happen:** The owner's test list says the hover must be red over "trees/woods", and `AGENTS.md` requires the marker to be red where the action is not allowed. `roads.md` aspect 3 lists blockers (buildings, protected, water, off-map…) and aspect 6 says the marker must show the blocker. A road through woods must either be refused with a reason or clear the trees under it — never leave trunks in the middle of the surface.

**Console errors:** none.

**Likely cause:** `planRoad`/`planRoadStart` only look at `world.occupantAt` (buildings and scenery). Trees are a separate list (`world.trees`, `src/engine/world.ts:143`) and the road cells hook `addRoadCell` (`world.ts:361`) only adds to `roadCells`; nothing removes or hides trees. Suggested fix (not applied): treat cells with trees as blockable (reason such as a new "trees are in the way" key, or reuse `msg.place.blocked` with "trees"), and/or clear the trees inside the claimed cells as part of the road command so undo puts them back.

**Missing test:** unit — plan a road over a wooded cell and assert it is refused (or that the trees under it are removed and restored by undo); Playwright — build through a wood and assert no tree remains inside a road cell.

**Screenshot:** `docs/reviews/img/p2-B-woods-hover.png`, `docs/reviews/img/p2-B-woods-drag.png`, `docs/reviews/img/p2-B-woods-built.png`.

---

## P2-B-04 — Drawing a road again over the same line adds a second edge instead of merging

**Severity:** major

**Steps to reproduce**
1. Green Valley 128, Classic, press `T`, Street.
2. Drag a 32 m street (5 cells) on flat ground. Label `Street · 32 m · ◉ 276`, charge 276.
3. Drag the *same* line again. The ghost is green; label again `◉ 276`; release.
4. Repeat a third time.

**What happened:** Three separate edges exist on the identical line: `e49`, `e149`, `e249`, all `street`, all `n97 → n98`, all 5 cells; 276 was charged each time (treasury 100,000 → 99,172 after three). The road cell count stays 5, so the cells are shared, but three ribbons are drawn on top of each other at the same height (`LIFT = 0.12`, `src/render/roadMesh.ts:5`) — a z-fighting surface — and the player pays full price for a road that is already there. Repeating with a *different* type (Boulevard drawn over a Street) also leaves both edges on the same cells instead of one merged road of the higher type.
**What should happen:** `roads.md` aspect 4: "Two roads overlapping along the same line: **merge into one with the higher type**"; aspect 21: "Upgrade/downgrade: draw a new type over an existing road; pay the difference". The known-gaps list in `PROGRESS.md` covers *refusing* an overlap beyond 24 m of the join point, but it does not say that re-drawing the same line should create duplicates.

**Console errors:** none.

**Likely cause:** `src/engine/roads.ts:329` `allowedRoad` lets any cell within `joinReachMeters` (24 m) of the start or end overlap the joined edge, and `planRoad` then always pushes one new edge (`roads.ts:~370`) without checking whether the new line duplicates an existing edge or whether every cell is already covered by the same type. Suggested fix (not applied): before returning the change, compare the planned line with existing edges between the same two nodes (or with the same cell set): if it is the same type, refuse with a short "There is already a road here" message; if it is a different type, treat it as an upgrade (aspect 21: pay the difference, replace the old edge in the same undo step).

**Missing test:** unit — plan the same road twice and assert exactly one edge survives (second plan refused or an upgrade plan with the money difference); unit — upgrade a street to a boulevard and assert one edge of the new type.

**Screenshot:** — (the duplicate edges were read back from the road graph; no clean picture of the flicker was taken).

---

## P2-B-05 — No preview square and no reason at all when the pointer is off the map

**Severity:** major

**Steps to reproduce**
1. Green Valley 128, Classic, press `T`.
2. Press Home / fly the camera so the map edge is on screen.
3. Move the pointer to the empty ground **outside** the map rectangle (a few pixels past the edge).

**What happened:** The hover square, the ghost and the reason pill all disappear. There is no red square, no hatching and no message — the player gets no feedback that roads cannot be built there.
**What should happen:** `roads.md` aspect 3: "Outside map → any point outside bounds → `msg.place.outOfBounds` → 'Outside the map.'"; aspect 6: "red (with hatching) = it cannot, with the reason label (…off the map…)"; checklist row **H-02** "Pointer off the map rectangle → red → `msg.place.outOfBounds`". `previewRoad` already has the message (`roads.ts:425`), so the intent exists.

**Console errors:** none.

**Likely cause:** `src/render/CityScene.tsx:541` `refreshPreview` returns early with `hidePreview(); onPreview(null, …)` whenever `tileAt` returns null (`CityScene.tsx:551`), so the DOM label (`GameScreen.tsx:697`) is never rendered for a null tile. Suggested fix (not applied): keep passing `getPreview(tool, null)` (which already returns `msg.place.offMap` / `msg.place.outOfBounds`) and let the pill render the reason, drawing the marker at the pointer (or at the last in-bounds tile) for the red state; only hide it when the pointer leaves the canvas entirely.

**Missing test:** Playwright — move the pointer just outside the map and assert a red `preview-label` with `data-reason="msg.place.outOfBounds"` (the unit test for `previewRoad(null)` exists; the DOM path is not covered).

**Screenshot:** `docs/reviews/img/p2-B-offmap-hover2.png` (pointer past the map edge: no marker, no label).

---

## P2-B-06 — Terrain hover over a road cell is green and claims it will raise, though nothing can change

**Severity:** minor

**Steps to reproduce**
1. Green Valley 128, Classic. Build a street.
2. Press `Esc`, then `\` (terrain panel), pick **Raise** (brush M, 50 %).
3. Hover the middle cell of the road and hold the button for about a second.

**What happened:** Pill text `Raise +2.6 m · ≈ ◉ 298/s · M · 50% · Held by road` with `allowed = true` — a **green** square — yet the ground does not move at all (`cellHeight` 6.2997 before and after). So the marker promises a change that is silently refused.
**What should happen:** The owner's test list: "After a road is built, terrain tools (Raise, Lower, Level, Pond, Canal…) over road cells must show **red** and refuse." When every cell of the brush is held (the label already says so), the square must be red with that reason (`msg.terrain.heldBy`), not green with a note.

**Console errors:** none.

**Likely cause:** the terrain preview's `warningKey` path in `src/engine/terrainTools.ts` / the shared preview (`src/engine/preview.ts`) reports `allowed: true` plus a `heldBy` warning when the brush is partly blocked, and GameScreen's `terrainLabel` appends the warning to an allowed label. When *all* cells are held it should downgrade to `allowed: false`. (Road side, not road code — reported here because it is part of the 2.1 "roads lock terrain" acceptance item.)

**Missing test:** unit — terrain preview on a fully road-covered brush returns `allowed: false` with `msg.terrain.heldBy`; Playwright — Raise hover on a road cell is red.

**Screenshot:** `docs/reviews/img/p2-B-terrain-over-road.png`, `docs/reviews/img/p2-B-terrain-stroke-road.png`.

---

## P2-B-07 — "Not enough money" quotes one tile, not the road, and the pill and the toast disagree

**Severity:** minor

**Steps to reproduce**
1. Green Valley 128, Classic, press `T`, Street.
2. Set the treasury to `31` with the debug handle (setup only — this test needs a specific balance; see the note at the end).
3. Hover flat ground, then drag 4 cells.

**What happened:** The drag never starts. The hover pill reads `Not enough money for this. You need ◉ 60.` and the toast says `Not enough money for this. You need ◉ 54.` — two different prices for the same place, and neither is the price of the road the player was drawing (that same 32 m road cost 276 elsewhere).
**What should happen:** `roads.md` aspect 3: "Not enough money → cost > money → `msg.money.notEnough` → 'Not enough money for this. You need {cost}.'" — `{cost}` is the road's cost. Judging affordability on the *first tile* is defensible as a speed guard, but the message must then say what the number is, or the drag should start and the ghost go red with the true cost.

**Console errors:** none.

**Likely cause:** `src/engine/roads.ts:412` `planRoadStart` prices a single 8 m tile (`priceOf(world, type, CELL_METERS, 0, tiles, mode)`) and refuses with `{ cost: oneTile }` (`roads.ts:414`); `onStrokeStart` (`GameScreen.tsx:245`) then shows that same refusal as a toast. The pill and the toast can differ because the pill re-prices the tile under the current pointer while the toast quotes the tile under the pointer-down. Suggested fix (not applied): on pointer-down, only refuse when the money cannot buy the smallest possible road (8 m) and word it as such, or let the drag start and use the normal `msg.money.notEnough` for the full length.

**Missing test:** unit — `planRoadStart` with money between one tile and the minimum road, or a Playwright test asserting the pill and the toast carry the same amount.

**Screenshot:** —

---

## P2-B-08 — Cost label rounds to whole coins, the treasury is charged to the cent

**Severity:** minor

**Steps to reproduce**
1. Green Valley 128, Classic, press `T`, Street.
2. Drag one cell (8 m) on ground with a 5 % grade and a 0.9 terrain multiplier.
3. Read the label, release, read the treasury.

**What happened:** Label `Street · 8 m · ◉ 62 · grade 5.2%`, treasury 100,000 → **99,937.9** — `62.10` was taken. A second case: label `◉ 311`, charged `310.5`.
**What should happen:** The review request: "Does the cost in the label equal the money actually taken on release? Check to the coin." `roads.md` aspect 2: cost is shown live before release. Because the true cost is fractional (`costPerTile × slope × terrain × mode`), the displayed whole-coin price is never exactly what is charged, and "exactly enough money" as shown in the label is refused (62 in the treasury does not buy a 62.10 road). The treasury also keeps cents, so the HUD prints rounded values that drift from the true balance.

**Console errors:** none.

**Likely cause:** `src/engine/roads.ts:237` `priceOf` computes and `round2`s a fractional cost; the label (`GameScreen.tsx:538` `road.preview.build` with `formatMoney(info.cost)`) rounds for display while `roadCommand` charges `cost` exactly. Suggested fix (not applied): round the *charged* cost to whole coins at plan time (one number used by the label, the money check and the charge), or display two decimals in the label.

**Missing test:** unit — for a road with a fractional raw price, assert `plan.cost === charged` and that the label text parses to the same number.

**Screenshot:** —

---

## P2-B-09 — Releasing the drag over the road panel builds a road at a tile hidden behind the panel

**Severity:** minor

**Steps to reproduce**
1. Green Valley 128, Classic, press `T`, Street.
2. Start a drag on the map, move 5 cells, then keep the button down and move the pointer down onto the **road panel** (over "Streets"/the cards).
3. Watch the label and the cost, then release.

**What happened:** The ghost keeps following the pointer *behind* the panel; the pill jumps from `40 m` to `104 m` (hidden under the panel) and the release builds the 104 m road and charges 872.66. The player sees no marker and no price for the road they just bought.
**What should happen:** `roads.md` aspect 4: "Dragging off the window: drag continues; release outside commits the road up to the **last valid point**." A UI panel is not the map: the drag should freeze at the last map tile under the pointer, or release over a panel should cancel, and the pill should never be shown behind the panel.

**Console errors:** none.

**Likely cause:** `CityScene.tsx:643` `renderer.domElement.setPointerCapture(event.pointerId)` keeps pointer events on the canvas, so `pointermove`/`pointerup` continue under DOM overlays; `tileAt` raycasts straight through the panel and returns map cells. Suggested fix (not applied): ignore stroke pointer events whose target is not the canvas (check `event.target`), or hit-test the UI panels in `refreshPreview`/`endPointer` and treat them like "outside the map".

**Missing test:** Playwright — drag, move the pointer over the road panel, release, assert nothing is built (or that the road ends at the last map cell).

**Screenshot:** —

---

## P2-B-10 — Pressing the mouse button (before any drag) flips the square to red "That road is too short."

**Severity:** cosmetic

**Steps to reproduce**
1. Arm the road tool, hover flat ground (`Street: drag to draw`, green).
2. Press the left button and **do not move**.

**What happened:** The pill turns red immediately: `That road is too short.` (reason `msg.roads.tooShort`). It is accurate (0 m so far) but it reads like an error the instant the player presses, before any drag.
**What should happen:** `roads.md` aspect 20: `Hover → Preview` should show the ghost road, not a failure. A short "drag to set the length" state would feel calmer; the red "too short" belongs on release or when the drag is smaller than 8 m. (Releasing without moving does nothing and charges nothing — that part is correct.)

**Console errors:** none.

**Likely cause:** `commitRoad`/`previewRoad` with `dragStart === tile` runs `planRoad` with both ends on the same tile, so `length = 0 < 8` → `msg.roads.tooShort`. Suggested fix (not applied): treat the first frame of a drag (length 0) as a neutral/green state and only apply the min-length rule once the pointer has left the start tile.

**Missing test:** Playwright — pointer down without moving keeps `allowed === true` (or a neutral state).

**Screenshot:** —

---

## P2-B-11 — Below ~900 px the bottom bar hides every label, leaving only hotkey letters

**Severity:** cosmetic (not road code; reported because it hides the Roads button)

**Steps to reproduce**
1. Play in a window narrower than 900 px (a 756 px window was used; also the 375 px phone pass).
2. Look at the bottom bar.

**What happened:** The buttons show only the hotkey letters `t , l z y u o j c k v n` and two empty buttons — no "Roads", "Zones", "Terrain" names and no icons. The Roads panel can be opened with `T`, but a player cannot see which button is Roads.
**What should happen:** Either keep a short label or an icon at these widths. (`styles.css:478` `@media (max-width: 900px) { .category-label { display: none } }`.)

**Console errors:** none.

**Likely cause:** the Phase 0 responsive rule above. Suggested fix (not applied): show an icon or a 3-letter abbreviation under 900 px. Note this is the same family as the known top-bar overflow bug **B-08**; it is not part of step 2.1.

**Screenshot:** `docs/reviews/img/p2-B-phone-panel.png`, `docs/reviews/img/p2-B-phone-hover.png`.

---

## P2-B-12 — Road cards and tooltips never show capacity

**Severity:** minor

**Steps to reproduce**
1. Press `T` and read every card on every tab; hover for the tooltip.

**What happened:** Cards show lanes, speed, cost per tile and upkeep per tile. Capacity (veh/h) from `roads.json` is never shown anywhere.
**What should happen:** `roads.md` aspect 5: "Tooltip on cards: lanes, speed, **capacity**, cost per tile, upkeep." Five values, four shown.

**Console errors:** none.

**Likely cause:** `src/ui/RoadPanel.tsx:69` sets the title to just the type name (or the lock message) and the `road-meta` spans (`RoadPanel.tsx:74–78`) list lanes/speed/cost/upkeep only. Suggested fix (not applied): add a capacity line or put "2 lanes · 600 veh/h · 40 km/h" in the tooltip, using a new `road.panel.capacity` key ("{n} veh/h").

**Missing test:** a content test that every card exposes all five values from `roads.json`.

**Screenshot:** `docs/reviews/img/p2-B-water-hover.png` (panel with the four values).

---

## P2-B-13 — In Sandbox the cards say "Free in Sandbox" instead of the price, so types cannot be compared

**Severity:** cosmetic

**Steps to reproduce**
1. Sandbox city, press `T`.

**What happened:** Every card's cost line reads "Free in Sandbox"; the real per-tile price (60, 140, 240, 320…) is invisible, so a player cannot compare types, and switching the same city to Classic later changes what they thought they knew. Road spend also does not matter in Sandbox, but upkeep still updates.
**What should happen:** Show the catalogue price and mark it as free (e.g. "◉ 240 per tile · free in Sandbox"), which is also what the reference game does (screenshot 10/74 shows prices on every card in a free-play city).

**Console errors:** none.

**Likely cause:** `RoadPanel.tsx:66` replaces the cost string with `terrain.freeInSandbox` when `mode === 'sandbox'`. Suggested fix (not applied): always show `road.panel.cost`, and add a small "free" chip when the mode does not charge.

**Screenshot:** `docs/reviews/img/p2-B-water-hover.png`.

---

## P2-B-14 — Two roads meeting leave a wedge notch in the surface where the ribbons join

**Severity:** cosmetic

**Steps to reproduce**
1. Green Valley 128, Sandbox, Street.
2. Build a road A of 6 cells, then build a road B that starts at A's end and goes off at an angle.
3. Look at the join from above.

**What happened:** Both ribbons end square at the shared node, so an angled join leaves a wedge-shaped gap of bare ground between them (visible in the screenshots as a lighter notch). Straight continuations look fine; side splits show a small step where the new road meets the two halves.
**What should happen:** A road surface that covers the join (a cap/roundel at the node). Full junction shapes and angle rules are step **2.3**, so this may be closed there; it is listed now because end-joins and side splits already exist in 2.1.

**Console errors:** none.

**Likely cause:** `src/render/roadMesh.ts` emits one quad strip per edge with no end caps or node patch, and each ribbon is `widthCells * 8 / 2 - 0.6` m half-wide, deliberately narrower than the cells. Suggested fix (not applied): draw a small disc/square at every node with at least two edges, sized to the widest attached type (this also hides the seams at curves in 2.2).

**Missing test:** a mesh test that a finished two-road L-join leaves no uncovered cell at the shared node.

**Screenshot:** `docs/reviews/img/p2-B-join-end.png`, `docs/reviews/img/p2-B-side-split.png`.

---

## P2-B-15 — The cost pill does not flip at the screen edge and can sit under the road panel

**Severity:** cosmetic

**Steps to reproduce**
1. Zoom in and hover a tile close to the right edge of the window.
2. Also hover a tile in the lower middle, where the road panel is.

**What happened:** The pill is placed at `pointer + 18 px` in both directions, so near the right edge it is cut off by the window (measured: pill right edge 1442.6 px in a 1440 px window) and in the lower half it is drawn under the road panel (invisible behind the "Roads" panel in the panel screenshots).
**What should happen:** `roads.md` aspect 14 requires readable labels; the pill should flip to the pointer's left/above when it would leave the window, and stay above the panel.

**Console errors:** none.

**Likely cause:** `src/ui/GameScreen.tsx:701` `style={{ left: preview.x + 18, top: preview.y + 18 }}` with no clamping. Suggested fix (not applied): measure the pill and clamp `left`/`top` to the window minus its size, or flip the offset when the pointer is in the right/bottom third.

**Screenshot:** `docs/reviews/img/p2-B-label-edge.png` (hover taken just before the edge).

---

# Test command results

Run on the uncommitted 2.1 tree, nothing changed by this report:

| Command | Result |
| --- | --- |
| `npm run lint` | **pass** (exit 0, no warnings) |
| `npm run typecheck` | **pass** (exit 0) |
| `npm test` | **pass** — 21 files, **539 tests passed**, 0 failed |
| `E2E_PORT=4391 npm run test:e2e` | **pass** — **32 passed, 1 skipped** (the skipped one is the Phase 1 review-screenshot project), 0 failed |

Browser console during the whole play session: **no app errors and no warnings**. The only console noise was the Chrome GPU driver message `GL Driver Message (OpenGL, Performance, GL_CLOSE_PATH_NV, High): GPU stall due to ReadPixels`, produced by screenshot capture, not by the game.

# Things that worked as intended (checked in the running game)

- **Panel (`T`)** opens and arms the tool in one key press; tabs Streets / Curbside / Wide / Highway; four cards on Streets, three on Curbside, three on Wide, two on Highway; each card shows lanes, one-way, speed, cost per tile and upkeep per tile; every string is translated, no `msg.` keys leak, plurals are right ("1 lane", "2 lanes").
- **Locked types in Classic at 0 residents**: Wide one-way, Walking street, all Curbside, Wide and Highway types are marked "Unlocks at … residents", are dimmed, and clicking one only shows the lock toast and does **not** arm it (the armed card stays Street). In Sandbox all 12 are unlocked.
- **Hover before any click** on flat ground: a tile-snapped green square plus "Street: drag to draw"; the same text in the panel's live row; it updates on every pointer move and disappears on Esc/tool switch.
- **Red hover reasons that are correct**: `There is water here` over the river (hatched red diamond), `Blocked by Stone Barn` over scenery (red, hatched, names the building, with `and n more` available), `Unlocks at N residents` for a locked type, `Not enough money for this. You need ◉ 60.` when the treasury is below one tile.
- **Drawing**: 8 m (one cell) builds; exactly 8 m is accepted; a 0 m drag (pointer back to the start) is red "That road is too short." and builds nothing; long (104 m) and diagonal drags work; the live label shows `type · length · cost` and appends `· grade 5.2 %` when the grade is over 3 %; the finished road's length in the label matches the node-to-node distance; no console errors during drags.
- **Money and modes**: Classic charges `length / 8 × costPerTile × slope × terrain` (verified 276 for a 32 m street on ×1.15 slope and ×0.9 terrain ground, 216 on flat); Tough is ×1.25 per `roads.json`; Sandbox charges 0 and never blocks on money; the HUD updates immediately.
- **Snapping and joining**: a new road starting on an existing road's end shares the node (3 nodes, not 4) and the geometry is continuous; ending on the *side* of an existing road splits it into two halves with the same type (4 edges, the old one removed), and **one** undo puts the original single road back (2 edges, 12 cells, exact money refund).
- **Undo/redo**: one road = one undo step; undo refunds the exact amount (100,000 → 99,937.9 → 100,000); redo re-charges and puts the same road back; undo works after a side split; 10+ mixed roads undone one by one in a row.
- **Esc mid-drag** cancels: nothing built, nothing charged, the panel stays open, the tool disarms; the release after Esc does nothing.
- **Roads lock terrain**: a Raise stroke on a road cell changes nothing (`cellHeight` identical before/after), the pill says `Held by road`, and after undoing the road the same cell shows a clean green `Raise +2.6 m` again.
- **Steep ground is enforced per type**: Street refused on a 13.2 % strip, Boulevard on 11.3 %, Avenue on 10.7 %, Highway on 10.2 % — all with `msg.roads.tooSteep` and the friendly "viaduct or a tunnel" wording; a 9.0 % street is allowed and the label reads `grade 9.0%`; no money is taken on refusal.
- **A court road on a 9 % slope sits on the ground** with no floating or sinking (the ribbon is draped at 3 m steps).
- **Phone width 375 px**: the road panel fits (360 px wide, 2 × 2 cards, all four tabs visible, no horizontal scroll); the pointer preview appears on the map above the panel; a drag works and refuses too-steep ground with the correct message.
- **Cross-browser**: not tested (see below).

# Could not test / limitations

- **Save version 2 in the UI**: there is no Save/Load button yet (Phase 14) and no autosave, so nothing in the UI restores roads. Only the unit tests cover the migration; nothing odd was seen, but "roads survive a reload" could not be observed.
- **50 roads and FPS on a 384 map**: the stress loop built only 2 roads (most scripted drags landed off-screen after the camera move) and the test browser runs Chromium with **no GPU (SwiftShader)**, which reported ~19–22 fps even with zero roads — so those numbers say nothing about the game. Dragging felt responsive during the session, but no trustworthy FPS figure was obtained, and the developer panel's FPS readout was not opened.
- **Touch input**: only a narrow-window mouse pass was done (375 px); real touch (finger drag, two-finger camera) was not exercised.
- **Second browser (Firefox/Safari)**: not tested.
- **Multiplayer/console-free load on a fresh profile**: the browser profile persisted between runs; each test still started a new city.
- **Money edge cases** (P2-B-07, P2-B-08) were set up by writing `window.__terra.world.treasury` to a chosen balance. That is a setup step to reach a specific balance (the same thing the developer panel does); every result reported above was then produced by ordinary mouse play, and no result depends on any other changed state.
- **Curves, height modes, junctions, bridges, bulldoze and furniture** were not tested: they are steps 2.2–2.5. Water is refused (expected until 2.4), and a drag over an existing road beyond 24 m of the join point is refused as "Blocked by road" (expected, `PROGRESS.md` known gap).
