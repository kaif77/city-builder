# Progress

Last updated: 2026-11-15 (**C-2.2.3 built and reviewed by Claude**: pencil Curve, review fix F1 applied; before that: C-2.2.2 — Arc, minimum radius, rounded L corner)

**C-2.2.3 (Freebuff, 2026-11-15, reviewed by Claude — pass with F1 fixed):** the fourth drawing shape, **Pencil curve** (press **G** three times from Straight, or cycle the "Shape" button). Press and drag freely: the trail the pointer leaves is the road. Points closer than a cell are dropped, the trail is smoothed twice (its two ends stay put), then cut into ~16 m stretches, each a straight line or a three-point arc through the middle of the stretch; a stretch that strays more than 2 m is split and refitted. Each stretch is planned with the existing `planBetween` and the stretches are joined with `combinePlans`, so the price, trees, the "already there" rule, undo/redo and the save format are exactly as for other roads — one price, one undo step, `RoadEdge.curve` still a point on the arc, save version unchanged. Rules along the whole trail: too-tight bend (`msg.roads.tooSharp`, red only at the bend), self-crossing trail (`msg.roads.invalidShape`, red at the crossing), house/scenery named with its cell red, water, steep, money, off the map, locked type, 8 m minimum. Ends snap to the network; joints inside the trail stay free until junctions (2.3), so crossing a road mid-way is still the interim refusal. Pill shows metres, price, turn and smallest radius. New `pencil` numbers in `roads.json` (spacing 8 m, 2 smoothing passes, 2 m tolerance, 96 m longest stretch, 512 trail points). Tests: 657 unit (27 new in `roadPencil.test.ts`), 53 browser (2 new: a half-circle trail builds and undoes; a one-cell right-angle trail is red "too tight" with one red cell), lint, `tsc -b` and build pass, no console errors.

**Claude review (2026-11-15): pass with one fix required — `docs/reviews/c-2.2.3-claude-verdict.md`.** F1: an 11-tile 45° staircase trail fitted a 6 m last stretch, which `planBetween` refused as "too short", so a good drag built nothing. **Fixed:** `fitPencilTrail` now takes the smallest road length and drops the anchor before the last one while the final stretch would be shorter than 8 m, so that stretch takes the stub in. Proven by test: with the argument set to 0 the staircase test fails, with it the road builds. Three tests added (11-tile staircase, straight trails of 4/6/8/10 tiles, no fitted stretch under 8 m). The stale "turn every kinked joint into one arc" doc comment the review flagged is gone. Kept as reviewed and worth telling the owner: a hand-drawn L corner made of two straight runs is refused as "too tight" (8.6 m against a Street's 12 m) — pencil corners must be rounded. Notes: `docs/reviews/c-2.2.3-for-claude-review.md` (doubts: the radius is measured on the smoothed trail; a trail that comes back to its start counts as self-crossing; Shift does nothing in pencil mode; first refused stretch sets the reason; wide ribbons at a tight bend may sit on different sides — the old C-2.2.2 limit). **Next: C-2.2.4** (height profile, level stepper, steep override, side treatment, pill numbers) — Freebuff builds, Claude reviews.

**C-2.2.2 (Claude, 2026-11-15, uncommitted):** the C-2.2.1 fixes are in (F-01 to F-09, F-11, F-12; F-10 carried) and **Arc** is built. Press **G** (or click the "Shape" button in the road panel) to cycle Straight (L) / Free angle / Arc. Arc: click the start, click a point on the curve, click the end; Esc or right-click goes one step back. A bend tighter than the road's minimum radius is red ("too tight"), and so is one that folds back. The L's corner is now a small arc (it shrinks on short legs and never refuses on its own). Refused drags show metres and price; the L pill shows both legs plus the total. The black disc at joints is gone. Wide roads claim every cell under their ribbon. Tests: 630 unit (36 new in `roadArc.test.ts`), 51 browser (3 new), lint, `tsc -b`, build pass. Pictures: `docs/reviews/img/c222-l-corner.png`, `c222-arc-ghost.png`, `c222-arc-built.png`. **Known:** F-10 (toast covers the live line); wide-L ribbons at a corner may sit on different sides (see DECISIONS); curved roads join at their ends only until junctions (2.3). **Next: C-2.2.3** (pencil Curve).

**C-2.2.1 tested (Freebuff, 2026-11-15, no code changed):** lint, `tsc -b`, 594 unit tests, 48 browser tests and the build all pass; the L-shape, Free and Shift snap were played in Classic and Sandbox. Written up in `docs/reviews/c-2.2.1-test-report.md` (pictures `img/c221-l-corner.png`, `img/c221-wide-diagonal.png`). Good news measured: the new cell walk is one edge-joined band, exactly 1 or 2 cells thick and the same cells whichever way the road is drawn, at 0°, 27°, 45° and 60°. **Fix first (P1):** F-01 a refused drag still shows only the reason, with no metres and no price (the C-2.2a decision text says otherwise); F-02 a refused L reports one leg's cost and loses its trees and grade, which blocks F-01; F-03 a 2-cell road at 27° or 60° leaves 5 of 32 cells under the drawn 16 m ribbon unclaimed, so a building can sit under the visible road while the hover stays green; F-04 every L corner shows the flat black disc (RT-09), which step 2.3 would repeat at every junction. **Also:** F-05 there is no on-screen way to pick Straight/Free and Straight is the default, so every diagonal drag becomes an L (owner decision needed); F-06 the pill shows "64 + 24 m" with no total; F-07 Shift only applies on the next pointer move and can stick; F-08 a tree on the L's corner is charged twice but counted once; F-09 the "Already in use" hint goes stale; F-10 the "Road built" toast still covers the live line (RT-02); F-11 `docs/specs/terrain.md` still says Tough ×1.5 with the removed key; F-12 the plan credits C-2.2.1 with a rounded corner it did not build (fixed in the plan). Test gaps for C-2.2.2 are listed in §4 of the report (L redo, L save round trip, wide L, one-cell-leg L, refused-pill text).

**C-2.2.1 (Claude, 2026-11-15, uncommitted):** Straight is now an L-shape (two grid legs, one road, per-leg lengths in the pill; corner is sharp until Arc/curves in C-2.2.2), Free is one line at any angle, Shift snaps to 15° steps (and in Straight mode gives a single straight line). Diagonal roads claim a clean thin staircase of cells. Shape state is exposed as `window.__terraRoad` for the panel buttons (F-2.2). One shared Tough build multiplier 1.25 in `modes.json` (terrain Tough went from x1.5 to x1.25). Chip/armed-tile hover bug fixed for every panel. Tests: 20+ new unit tests in `roads.test.ts`, `chipHover.test.ts`, 4 new Playwright tests; 594 unit tests, lint, `tsc -b`, build, 33 browser tests (phase 1+2) pass. **Open for the owner:** Phase 1 reference questions (more maps, Flood tool, auto contours, map block edges); B-08 top-bar overflow under ~820 px (Phase 0 HUD, untouched). **Next: C-2.2.2** (Arc, min radius, `tooSharp`/`invalidShape`, round the L corner).

**C-2.2a (Claude, 2026-11-15, uncommitted):** F-2.2a reviewed (pass) and committed as 903a5d2. A refused drag now colours only the offending cells red with hatching (building, water, a road in the way, too steep) and the rest stays grey; Esc during a drag cancels only the drag, a second Esc puts the tool away; a click without a drag shows "too short" in the pill for 2 s; crossing a road shows an interim reason ("Crossing roads arrives in the next update"); a faint 5 x 5 grid follows the hover marker. Aspect 19 of roads.md has the new prices. 572 unit tests, 44 browser tests, lint, tsc and build pass. Screenshot: `docs/reviews/img/c22a-refused-cells.png`. Next: C-2.2 (Opus), see `docs/prompts/NEXT_SESSION_PROMPT.md`. Known gap: the terrain-panel chip hover bug (shared HUD style). Still open: tough multiplier (roads x1.25 vs terrain x1.5), Phase 1 owner questions, B-08.

**F-2.2a (Freebuff, 2026-11-15, uncommitted, awaiting Claude review):** prices no longer match another game's list — every type is within ±25 % of its old price, keeps the old order, is a multiple of 5 and equals none of the old numbers (rule and old → new table in DECISIONS 2026-11-15). Tabs are Local / Kerbside / Main roads / Motorway (ids and test ids unchanged). The hover pill now reads "Street · ◉ 65 / tile · drag to draw" before the first click. The "Road built" toast adds the amount charged ("Road built · ◉ 520"); Sandbox still says just "Road built". The armed road tile no longer goes white when clicked again — cause was `button:hover` in `styles.css` beating `.terrain-tool.armed` — and a second click now says "Already in use — press Esc to put it away" in the live line. The panel gains a **collapse** switch (`road-collapse`) that hides tabs and tiles but keeps the header, the settings row and the live line; the choice lives in React state for the session only. Not touched: any road rule, shape, check, save format, drag handling (all Claude-only). Next: Claude reviews this, then builds C-2.2a.

**Road look pass across maps (Freebuff, 2026-11-14, no code changed):** built roads in four maps and several kinds of place (open grass, woods, lake bank, sand, coastal flat, 8.6 % hillside) and looked at them close and from a low camera; Part G of `docs/reviews/phase-2-road-retest.md`. Two real defects found: **RT-09** every junction shows a flat **black disc** where the round cap is drawn (same with `?quality=low`, so not a shadow; the fan in `src/render/roadMesh.ts:79–100` is wound with its geometric normal down while the shader normal is up, and a Street/Boulevard join gets two caps at the same height in two greys, which flickers); **RT-10** the drawn hillside swallows the road on "twisted" cells, because the ribbon drapes on bilinear `heightAt` while the terrain is drawn as triangles that can sit up to `|h00+h11−h10−h01|/4` higher — 15.3 % of Tea Slopes cells and 3.0 % of Green Valley are over the 12 cm lift (max 1.35 m). Also **RT-12** the steep refusal gives no grade and no location, and **RT-11** notes that the surface is still a plain ribbon (2.5 work). Measured good news: the ribbon tracks the ground within ±0.13 m on a 200 m 8.6 % road (98.4 % inside ±5 cm), widths are right and trees/undo still exact.

**Second road retest pass (Freebuff, 2026-11-14, no code changed):** all 12 of our types and all 19 reference catalogue entries were exercised and written up in Part F of `docs/reviews/phase-2-road-retest.md`. Our 12 types all build with the right width (1 or 2 cells), the right cost and the right hover/drag labels; every shared type charges the same per tile as the reference (60/50/70/140/90/160/150/165/180/240/320) and per length of road. Three more issues for Claude: **RT-06** crossing a *short* existing road builds straight through with no junction while crossing a longer one is refused "Blocked by road" (the 24 m `joinReachMeters` rule makes the answer depend on how close the drag ends are — fix or document in 2.3); **RT-07** hovering a locked type fills the live strip with that type's numbers, so it looks selected; **RT-08** at ◉ 59 the hover is green (cheapest tile = 54) and the release then says "you need ◉ 275" (a consequence of the P2-B-07 fix, wording question only). Catalogue gaps vs the reference are the three kerbside strips (Parking, Tree Walk, Wide Sidewalk → our Phase 13), an avenue-with-tree-walks combo type and the roundabout tool (2.3); power lines sit in their Roads panel and in our Phase 4.

**Road retest (Freebuff, 2026-11-14, no code changed):** played the road features with a real mouse (Classic and Sandbox, 1440 and 375 px) and played cityrt.com live for the comparison, written up in `docs/reviews/phase-2-road-retest.md`. Every 2.1 fix still holds (off-map, water, scenery, trees, already-here, upgrade, side split, Esc, right-click, panel release, undo/redo). New for Claude, in priority order: **RT-01** the armed tile and the clicked tab go white-on-white while hovered (`styles.css:44` beats `.chip.active`/`.terrain-tool.armed`; also hits the terrain panel); **RT-03** the Sandbox "Free" tag covers the tile icon; **RT-02** the "Road built" toast covers the road panel's live row for ~2.4 s; **RT-04** a wide road's hover marker is 2 × 2 cells for a 2-cell road (owner/2.2 decision); **RT-05** crossing an existing road is still refused (2.3, as planned). Open owner question in Part B: the reference bends a diagonal drag into an L in one gesture; ours needs two drags (roads.md aspect 2 says straight/curve/arc/free-angle, so no L mode is in scope yet). The reference city used for the test was restored with its undo.

## Next: Phase 2 — Roads (split into steps)

Phase 2 is done in steps 2.0–2.6 (`docs/phases/phase-2.md`), one session each, to save Claude tokens. 2.0 (no-code prep) is done by Freebuff: `docs/reviews/phase-2-prep.md`, checked by Claude; owner answers in `docs/DECISIONS.md`. Steps 2.1–2.6 are Claude only. Step 2.1 is built; the next prompt is step 2.2.

**Update 2026-11-15 — live play test vs the reference:** `docs/reviews/phase-2-roads-vs-cityrt-live.md` (31 rows: 6 equal/above, 16 below, 2 expected, 6 not built yet, 1 different by design). The owner answered all six questions (recommended options; see DECISIONS 2026-11-15). A new step **2.2a** (quick fixes + own prices and tab names) now comes before 2.2, and steps 2.2–2.6 gained items. Next prompt: **step 2.2a**.

**Update 2026-11-15 — Option B work split:** Freebuff now builds Phase 2's data/text, panel UI, art and tests; Claude keeps the road logic and reviews every Freebuff piece (AGENTS.md "PHASE 2 EXCEPTION", table in `docs/phases/phase-2.md`). Next: Freebuff runs `docs/prompts/freebuff-phase-2-2.2a.md` (F-2.2a), then a Claude Sonnet session reviews it and builds C-2.2a (`docs/prompts/NEXT_SESSION_PROMPT.md`). Known bugs found: Esc also puts the road tool away; clicking the armed road tile makes it blank; a click without a drag gives no message; crossing a road says "Blocked by road" (crossings are step 2.3).

## Phase 2 — Roads: step 2.1 built (2026-11-14, owner commit confirmation pending)

**Bug-hunt fixes (2026-11-15, uncommitted):** P2-B-01 right-click cancels a drag; 02 wide hover square is 2×2 cells; 03 trees on the route are cut for ◉ 25 each (`roads.json` `treeClearCost`, PROPOSED), label says "clears N trees", undo brings them back, a reloaded save drops trees under roads; 04 drawing over a road: same-or-better = neutral grey "Already a … here" and free, partly new = only the new part is built, better type over cheaper = upgrade paying the difference (`upgradeRank` in `roads.json`); 05 off the map shows red "Outside the map"; 06 terrain brush centred on a road is red; 07 one "you need ◉ N" number (cheapest possible road of the type) for pill and toast; 08 costs are whole coins and equal what is charged; 09 releasing over a panel drops the drag; 10 press without move stays green; 14 round caps where roads meet; 15 the label flips at the screen edges. 16 new unit tests (`roadFixes.test.ts`) and 5 new e2e tests. **P2-B-11 (bottom-bar labels hidden under 900 px) is Phase 0 HUD code, a Phase 0 e2e test asserts it on purpose; not changed — owner decision needed.** Known gaps: overlap handling covers collinear drags that pass through existing road nodes (the common case); a drag that overlaps a road partway along its length without a node there is still refused as "Blocked by road" until junctions (step 2.3).

**Road panel UI (2026-11-15, uncommitted):** the `T` panel now matches the terrain panel — small tiles with a data-drawn glyph, short name and price line, group headings in Streets (Two-way / One-way / People only), an empty settings-row slot for steps 2.2 and 2.5, and a live strip that lists lanes · speed · capacity · cost · upkeep for the hovered or armed type. Tooltip shows the same numbers. Sandbox keeps the price and adds a "Free" tag. Tab row wraps at 375 px (no inner scroll). **Closed: P2-B-12 (capacity), P2-B-13 (Sandbox price).** Tests: roads data/icon test, i18n key test, RoadGlyph unit tests, 2 new Playwright checks. Lint, typecheck, 543+ unit tests and 34 e2e pass.

### Done in 2.1
- **Road catalogue in `src/data/roads.json`:** 12 types (Street, one-way x2, Walking street, parking and tree-lined streets, Main street, Boulevard, Four-lane, Avenue, Highway, Ramp) with lanes, speed, cost, upkeep, steepest grade, tightest curve, widest bridge, unlock residents, width in cells (wide types 2, narrow 1). Snap (6 m), minimum length (8 m), join reach, slope cost table and mode multipliers live there too.
- **Road panel (key T):** tabs Streets / Curbside / Wide / Highway, a card per type (lanes, speed, cost and upkeep per tile, locked ones show the residents needed). Opening it arms the road tool at once, so the hover square shows before any click.
- **Straight roads by dragging:** snaps to road ends (6 m, also from a wide road's side next to its end) and to road sides (the old road is split in two there); at least 8 m; live label "Street · 48 m · ◉ 360" (+ grade when over 3 %); money charged on release; Esc, tool switch or releasing on a red ghost builds nothing.
- **Hover preview on the real terrain:** green square / ghost road, or red with hatching and a reason: too short, blocked by a building or scenery ("and n more"), protected, water (bridges come in 2.4), off the map, too steep for the type, not enough money, type still locked.
- **Road graph model (`roadGraph.ts`):** nodes + edges with the fields later steps need (curve, profile, levels, surface, sides, build day); every change is one undoable "change" so undo gives back the exact money and cells. Cells claimed by roads keep `world.roadCells` in step, so terrain tools stay locked out.
- **Save version 2** with a tested migration 1 → 2 (an old flat tile list becomes one short street per tile); saving and restoring a road graph is tested.
- **Roads draw** as ribbons that follow the ground (plain colour per type; lamps, kerbs, markings come in 2.5).

### Tests (2.1)
- 44 new unit tests (`roads.test.ts`, 4 more in `save.test.ts`): catalogue, widths, cells on the grid, build / undo / redo, every blocked case, money edges (1 below / exactly enough), Sandbox and Tough, locked types, grade and slope cost, snapping, hover green and red cases, save round trip. Total 539 unit tests.
- 4 new Playwright tests (`tests/e2e/phase2.spec.ts`): T panel and a real drag with undo, Esc mid-drag, red hover over scenery, red ghost across scenery. The old Phase 0 hover test now uses the Housing placeholder.
- Lint, `tsc -b`, build clean; no console errors.

### Known gaps in 2.1 (on purpose)
- Curves, height modes, steep override (2.2); junction rules (angle < 20°, 16 m spacing) (2.3); bridges and tunnels, so water is refused for now (2.4); bulldoze, upgrade, furniture (2.5).
- A drag over an existing road beyond 24 m of the join point is refused as "Blocked by road" until junctions exist.
- Wide-road shape (centre-line cells plus one extra row) and the slope cost multipliers are PROPOSED.
- Tough multiplier differs: roads x1.25, terrain x1.5 (roads spec vs terrain spec). Needs one shared number.

### Bug hunt and owner rules after 2.1 (2026-11-14, not built)
- Freebuff played 2.1 and wrote `docs/reviews/phase-2-step-2.1-bug-hunt.md` (15 bugs) and `docs/reviews/phase-2-step-2.1-vs-reference.md` (12 rows equal or above, 10 below). No code was changed.
- **Owner rules to fix P2-B-03 and P2-B-04 (decided 2026-11-14):** roads through trees build and clear the trees at a per-tree price (`treeClearCost` ◉ 25 PROPOSED), hover stays green and the label says `clears N trees`; undo puts them back. Drawing over a road is free and never an error: same type or a cheaper type over a better one builds nothing and shows a neutral grey "Already a Street here"; a better type is an upgrade costing only the difference; only the new part of a drag is charged.
- Written up for Claude in `docs/reviews/phase-2-step-2.1-owner-fixes-brief.md` (spec lines, data, code shape, save consequence, tests). **Built 2026-11-15:** every bug from the hunt is fixed except P2-B-11 (see below).

## Phase 1 — World: terrain, maps, camera (approved by the owner 2026-11-14)

### Done
- **New City wizard** from the title screen: 1 Map (big map card with ‹ › arrows, swipe, arrow keys, "1 of 4", tags with icons, start bonus; four thumbnail cards drawn from the real land), 2 Your city (name with our own default names, size per map, style pen with American Hometown first, Sandbox/Classic/Tough, Casual/Advanced, start year 1900–2000), 3 Start (summary with start money). Enter = next, Esc = back.
- **Loading screen** with a map picture, three staged lines ("Shaping the land", "Placing water", "Getting ready") and rotating tips. Map building runs in a Web Worker (sync fallback); if it fails, the wizard returns to step 1 with a message.
- **Four original maps** at 128/256/384 cells (Twin Lakes 128/256), 8 m per cell: Green Valley (river, fields), Tea Slopes (hills, woods, stream gorge, +20 % start money), Coral Bay (sea and beach, +10 %), Twin Lakes (two lakes, +10 %). Same map + size + seed always makes the same land. Original scenery buildings (not player-built) and edge connections.
- **Land drawing:** 32 × 32-cell chunks (only touched chunks redraw), blended ground colours, rocky steep slopes, sun shadows, low-poly trees in woods (instanced), water with depth colour, shore foam and slow ripples, earth walls round the map edge, elevation view (Shift+`\`: height colours, lines every 5 m, bold every 25 m).
- **Terrain panel** (key `\`): Raise, Lower, Level, Smooth, Slope, Flat lot, Pond, Lake, Canal (width 1/2), Drain water (was "Fill water"), Beach, Hill, Mountain, Erosion. Brush S/M/L/XL, strength 0–100 %, soft/hard. Keys `[ ]` size, Shift+`[ ]` strength, Shift/Alt+wheel, Shift = straight stroke, Ctrl = 1 m steps, Alt+click = height eyedropper for Level. Live label: "Raise +2.6 m · ≈ ◉ 962/s · L · 50%".
- **Hover preview on every terrain tool** before any click: tile-snapped footprint draped on the ground, green when allowed, red with hatching and a reason (held by a building/road, would flood, canal across road, too high/deep, no money, nothing to fill, locked).
- **Money rules:** Classic costs as listed, Tough ×1.5, Sandbox free; a stroke stops at 0; one stroke = one undo step with the exact refund; undo refused after something is built on the changed cells. Hill/Mountain locked below 500 residents except in Sandbox.
- **HUD:** city name, year, day, population, money (∞ in Sandbox), approval, Home button. **Camera** over real land: never under the ground, map + 200 m, zoom 20–1,200 m, tilt 15–89°, Home, zoom to cursor, inertia, double-click fly-to, touch pan/pinch/rotate.
- **Graphics level:** phones and computers without a graphics card get a lighter mode automatically (no shadows, redraw only on change); `?quality=high|low` overrides.
- **Reference comparison** written: `docs/reviews/phase-1-vs-reference.md` (21 rows equal or above, 0 below).

### Tests
- 495 unit tests since the bug hunt fixes; first 465 (world, every map × size, determinism, every tool's shape and cost, brush sizes/strength/edge, every blocked case, modes, lock, undo per tool, Ctrl steps, NaN guard, wizard validation and lifecycle, preview green/red for every tool, quality detection). The 259 building-model tests still pass unchanged.
- 28 Playwright browser tests (10 Phase 0, 5 Phase 0.5, 13 Phase 1: wizard steps and validation, storage full, all maps in Sandbox, unsaved prompt, every terrain tool green and red, real Raise and Lower strokes with undo/redo, brush keys, elevation view, Home/zoom limits, camera above ground). Run with `E2E_PORT=4391 npx playwright test` when another server uses 4173.
- Lint, `tsc -b`, production build: clean. No console errors.
- Speed: 384 map with ~14,500 trees at 60 fps on the owner's Mac (GPU); a 384 map builds in about 1.1 s.

### Bug hunt fixes (2026-11-14)
- A Freebuff play test found 9 bugs (`docs/reviews/phase-1-bug-hunt.md`). Claude fixed B-01 to B-07 and B-09: water keeps one level per body, Pond/Lake/Canal on water is refused and free, the sea can't be drained, Drain water counts the whole body, raising ground drains water under it, the cost label matches the charge, label wording and plurals, "Mountain" no longer clipped. Rules in `docs/DECISIONS.md`.
- Tests: 495 unit tests (30 new for these bugs) and 28 browser tests pass; checked in the running game on Coral Bay (Classic). No console errors.
- **Still open: B-08** — the top bar overflows under ~820 px and hides Undo/Redo/Home behind a scroll. This is Phase 0 HUD work (not Claude-only).

### Known issues
- B-08 (above): top bar hides Undo/Redo/Home on narrow screens.
- A quick click with a brush tool (Raise, Pond, …) does nothing; the tool acts only while the button is held. Worth a small change so a click does one short dab.
- The Pond price shown on hover is an estimate from cell centres; the real charge can be a few % lower (e.g. ◉ 984 shown, ◉ 935 charged).
- Retaining-wall visuals and 3 terrain detail levels (spec aspect 16) are not built: there are no player buildings yet, and the speed target is met without them.
- Brush ring colour per action (green raise / orange lower / blue water), dust and ripple particles and terrain sounds (spec aspect 6) are not built.
- Save/Load is still Phase 14: "Save" in the unsaved-changes prompt only shows "Saved".
- Bundle is ~840 KB (≈ 237 KB gzipped); code splitting stays a Phase 16 task.

### Building models (separate work, not Phase 1)
- The 40 American Hometown building models were built in a separate Claude session and committed (`c1597ed`, `6ccdb4b`). Phase 1 must not change them (`src/models/**`, `src/tools/model*`, `src/data/americanModels.json`, `model-preview.html`, `docs/specs/building-catalog.md`); hooking them into the game is later work (Phase 13).

## Owner change 2026-11-14 — American Hometown look
- New original look **American Hometown** (clapboard houses with porches, gambrel roofs, red-brick shops/offices with cornices, barn-red workshop, water tower landmark) is now the **main look** and the New City default (`american-hometown`). Garden City, Lankan Fort Town and Tropical Coast stay as extras.
- The look test opens on American Hometown and shows four looks (side by side is four columns).
- Tests: style-data and block tests updated for four looks plus a new American Hometown test (siding, cornice, porch, 4-leg water tower); the five look-test browser tests pass against the dev server.
- MVP building list (max 5 per category, 40 American Hometown buildings) in `docs/specs/building-catalog.md`: **approved by the owner 2026-11-14**.
- Reference American catalogue screenshots 124–127 taken (behaviour only); 11 MVP building names renamed to stay clear of reference names; look-test landmark is now "Hilltop Water Tank".
- Art quality bar added to `docs/specs/building-catalog.md` (minimum detail, triangle/LOD limits, preview-sheet owner approval); numbers PROPOSED. Waiting on owner OK for a paid AI 3D plan to run a 3-building quality test.
- **Building models (agent-built in code, ahead of Phase 13 at the owner's request): all 40 MVP buildings done.** All 40 approved by the owner (2026-11-14). Every model has 3 detail levels, night lights and colour versions, and passes every check on `/model-preview.html`. 259 model/preview tests. **Not yet:** hooking the models into the game (placement, lots, LOD switching, animating turbine rotors and sewage bridges), merging meshes / instancing for the 3,000-building speed target.

## Phase 0.5 — Art style test (approved 2026-11-14; main look: Tropical Coast)

### Done
- Title screen button **Compare looks** opens a style test screen; Back returns to the title.
- Three original looks, all from our own code: **Garden City** (cream walls, terracotta gable roofs, garden pavilion), **Lankan Fort Town** (ochre plaster, deep clay hip roofs, fort clock tower) and **Tropical Coast** (whitewash walls, coral/teal shed roofs, coast lighthouse).
- Same small street block in every look: two homes, a shop, a workshop, an office, kerbs, street furniture and one landmark.
- Default **tabs** view flips one block between the three looks; **side by side** shows all three at once. Names, descriptions and landmark names are English i18n keys.
- All palettes, roof/facade kits, furniture, landmark shapes and block sizes live in `src/data/styles.json` (the approved `city-styles` shape plus a shared block plan and a neutral fallback style).
- Missing models fall back to the neutral look and log a warning instead of crashing.
- Fixed a Phase 0 text bug found while playing: single-brace placeholders (`{day}`, `{name}`) now fill in (was showing literal `{day}` and `Blocked by {name}`); the blocked label also translates the building name.
- Kept the Sinhala/Tamil files untouched per the English-only rule; their key-parity test now checks they are a subset of English.

### Tests
- 107 unit tests, including 13 style-data tests (three variants, data shape, every building/furniture covered, distinct looks, neutral fallback with a warning, key coverage, locked-style message) and 4 low-poly block tests (all styles build, colours/shapes apply, distinct landmarks, fallback does not crash).
- 15 Playwright browser tests: the five Phase 0.5 tests cover opening the screen, flipping all three tabs, side-by-side showing three blocks, Back, no missing keys/console errors, and 375 px fitting. The 10 Phase 0 tests still pass, including real green/red hover-preview checks; the red label is now checked for filled text (no `{` or raw keys).
- Lint, typecheck, production build and console check are clean.

**Owner decision 2026-11-14:** Phase 0.5 approved. **Tropical Coast** is the main look; Garden City and Lankan Fort Town stay as alternatives. Title **Terra Nova** is final.

### Next
Phase 1 — World: terrain, maps, camera and terrain tools, using `terrain.md`, `maps-new-city.md` and `hud-toolbar.md`.

## Phase 0 — Project setup and tool shell (approved 2026-11-14)

### Done
- Vite + React + TypeScript + Three.js project with ESLint, Vitest and Playwright.
- Working title **Terra Nova**; money shown as **Coins ◉** (owner choice, 2026-11-14).
- Title screen with **New City**, an English-only language chip until the MVP, and a disabled Continue/Load until saves exist.
- i18n loader with the English key file; Sinhala and Tamil files kept but hidden until after the MVP (owner rule 2026-11-14); English fallback; missing keys logged; language saved in local preferences.
- Hotkey registry for the bottom-bar categories and system keys, with the Esc order: tool → panel → pause.
- Command/undo bus (100 steps, redo cleared by a new action, dependency guard, money recorded, cleared on load).
- Refund rules for bulldoze (100 % same day, 50 % later, 0 % grown, 50 % service/landmark, confirm over 10 items).
- Versioned save schema with an ordered migration runner and import validation (bad file, too new, round-trip).
- Game clock: 24 real minutes per game day at ×1, speeds pause/×1/×2/×4, 05:30 dawn and 18:30 dusk, load clamping, pause-in-menus rule.
- Original 3D demo scene: ground, river, low-poly buildings, camera clamped to zoom 20–1200 m, tilt 15–89°, map + 200 m.
- Hover placement preview on every build tool: tile-snapped green square when allowed, red hatched square with a reason label when blocked. Proved in the running game for both colours.
- Bulldoze tool on the demo map with real undo (command bus) and a heritage-protected refusal.
- Performance budget file and automated test harness (10 % tolerance).
- Closing console check: no console errors in English (the only language shown).

### Tests
- 89 unit tests (clock, commands, refunds, preview, saves, i18n, hotkeys, camera, performance, preferences). The i18n test still checks that the kept Sinhala/Tamil files have the same key set as English.
- 10 Playwright browser tests (title, English-only picker, every category by click and hotkey, panel toggle, Esc order, live green/red hover preview, speeds, phone layout, console errors).

### Next
1. Owner plays the build and writes **"Approve phase 0"**.
2. Phase 0.5 — art style test (three original look options), using `city-styles.md`.

## Known issues / notes
- The style test is a **look slice only**: the block is a simple stand-in, the camera is fixed for a fair comparison, and the full building catalogue, district brush and unlock ladder arrive in Phase 13.
- The main look is now **American Hometown** (owner, 2026-11-14); Garden City, Lankan Fort Town and Tropical Coast remain as extras.
- The demo map is a stand-in so the hover preview and undo can be shown before roads, zones or utilities exist.
- Continue / Load are disabled because the save album arrives in Phase 14; the save schema and migrations exist and are tested.
- Only preferences persist in `localStorage` for now; full city saving uses IndexedDB in Phase 14.
- Owner decision 2026-11-14: English only until the MVP. The Phase 0 Sinhala and Tamil files stay untouched and unreviewed until the post-MVP language step.
- Production bundle is ~699 KB (192 KB gzipped) and warns about chunk size; three.js is the bulk. Code splitting is a Phase 16 task.
- UI scale control (85–130 %) is not wired yet; it belongs to the accessibility phase.

## Open questions
- None from Phase 0.5. The title **Terra Nova** is final (owner, 2026-11-14).
