# Phase 2, step 2.1 — how our roads compare with the reference game

Written 2026-11-14 by **Freebuff** (not a Claude model), after the play test in
[`phase-2-step-2.1-bug-hunt.md`](phase-2-step-2.1-bug-hunt.md). This is a **level** check only
(completeness, flow, feedback, feel, look, robustness), following
[`docs/standards/REFERENCE_COMPARISON.md`](../standards/REFERENCE_COMPARISON.md).
Nothing was copied: no reference art, text, icons, styling, names, sounds or data were reused,
and no fix was applied (step 2.1 is Claude-only code).

- Build: `main` at `855c28b` **plus the uncommitted step 2.1 working tree** (road catalogue, road graph, straight roads).
- Ours: Playwright Chromium 1440 × 900 and 375 × 720 against the local dev server (`npx vite --port 5199`). Screenshots in `docs/reviews/img/`, names starting `p2-B-`.
- Reference sources used: private screenshots **10** (roads panel), **31** (placement grid / drag hint), **74** (surface picker), **90** (terrain blocked by house and road), **103** (road over river, auto bridge), **114** (elevated road, level stepper), **115** (road blocked: house in the way), **116** (undo road, full refund), **117** (highway joins street); and the guide's section **F4. Roads (T)**.
- Live site: **no.** cityrt.com was not opened this session (the saved screenshots and the guide cover every row below). No new reference screenshots were taken, so `/screenshots` is unchanged.

Severity meanings for the last column are the bug IDs from Part A; a "below" row is something
step 2.1 should close **inside the approved `roads.md`**, not a new feature.

| Feature | Reference does (screenshot no. / observed) | Ours does (our screenshot) | Level | Fix or owner question |
| --- | --- | --- | --- | --- |
| Road panel: types, tabs, what a card says | A horizontal tool strip (straight/curve/arc/free icons, a level stepper, a surface dropdown, a roundabout button) sits above a tabbed catalogue; cards carry a drawn road swatch, a price and an upkeep (10, 74, 114). The strip is always visible while the panel is open. | Four tabs (Streets / Curbside / Wide / Highway), 12 cards, each with a swatch, lanes, one-way, speed, cost per tile and upkeep per tile. The tool strip (shape, level, surface, roundabout) arrives in 2.2–2.5. Card is missing **capacity** (spec aspect 5) and hides the **price in Sandbox**. | **below** | P2-B-12 (capacity missing), P2-B-13 (price hidden in Sandbox). Both are small `RoadPanel.tsx` changes. |
| Time from "open panel" to "drawing" | Open Roads, then the tool is picked; one more click if the panel remembers another category. | `T` opens the panel **and** arms Street in one key press, so the hover square is live immediately. | **above** | — |
| Hover preview: shape and grid snap | A flat translucent square on the ground, snapped to the 8 m grid, following the pointer; the drag hint "Drag: a road at any angle across streets and into them." rides beside the cursor (31, 114). | A tile-snapped diamond/quad on the ground that follows every pointer move, with "Street: drag to draw" beside it and the same text in the panel row. | **equal** | — |
| Hover preview: colour and blocked reason before the first click | Red translucent square (with a hatch in 90/115) plus a short reason pill: "a house is in the way". Green square where building is allowed. | Green square + "Street: drag to draw"; red hatched square with "Blocked by Stone Barn", "There is water here", "Unlocks at N residents", "Not enough money for this. You need ◉ 60." — all correct reasons. **Off the map** the marker and the reason vanish entirely, and a wide type previews one cell although it builds two. | **below** | P2-B-05 (no off-map marker), P2-B-02 (wide width). |
| Drawing a straight road: gesture, live label, release | One press-drag-release; a cost/length readout next to the cursor while dragging; money is taken on release; a completed road gets its surfaces and kerbs (74). | One press-drag-release; live `Street · 48 m · ◉ 360` (+ `· grade 5.2 %` over 3 %), money taken on release, toast "Road built". | **equal** | — |
| Cost shown vs money actually taken | Price shown on the card and in the drag readout; the treasury is whole numbers. | Label shows a whole-coin price but the charge carries cents (label ◉ 62, charged 62.10), so "exactly enough" per the label is refused. | **below** | P2-B-08 (round the charge, or show two decimals). |
| Snapping and joining to a road end | New roads blend into an existing road end so the surface reads as one street (31, 117). | Starting on an existing road end shares the node: 3 nodes for two roads, continuous geometry, no double charge for the join. | **equal** | — |
| Snapping to the side of a road (T-join) | Dragging across an existing street splits it and the surfaces meet cleanly (117). | Ending on a road's side splits the old road into two halves of the same type in one undo step; **one undo** restores the single original road and the exact money. | **equal** | Surface notch at the join is P2-B-14 (cosmetic). |
| Drawing again over an existing road (overlap / change type) | The replace/repaint flow changes the existing road instead of stacking a new one (74 "New roads are laid with it; Repaint recolors existing ones"; the guide's F4 notes a Replace tool). | The ghost stays green and a **second edge** is laid on the identical line: two ribbons stack, and the player pays again (three identical edges after three drags). | **below** | P2-B-04. Spec aspect 4 already says "merge into one with the higher type"; aspect 21 covers upgrade. |
| Blocked: house or scenery in the way | Red hatched square with "a house is in the way" (115); the terrain tool shows the same list (90). | Red hatched square, "Blocked by Stone Barn" (names the building; `and {n} more` when the drag touches several). Nothing is built and no money is taken. | **equal** | — |
| Blocked: too steep for the type | Slope refusals are part of the same reason system (the guide's F4 table). | Refuses per type with `Too steep for this road. Try a gentler route, a viaduct or a tunnel.`: Street at 13.2 %, Boulevard 11.3 %, Avenue 10.7 %, Highway 10.2 %; a 9.0 % street is accepted and the label reads `grade 9.0%`. | **equal** | — |
| Blocked: water | A road dragged over a river becomes a bridge automatically, with a deck and railings (103). | Red hatched square "There is water here"; nothing is built. Bridges are step 2.4. | **equal** (for 2.1) | Bridges in 2.4 — see the "not built yet" table. |
| Blocked: map edge / off the map | Hovering past the map edge shows the red square and keeps giving a reason (31 shows the marker always present). | Nothing at all: no square, no colour, no reason (verified twice, with a screenshot of the pointer past the edge). | **below** | P2-B-05 (`refreshPreview` hides the preview when the tile is null). |
| Blocked: not enough money | The price and the shortfall are shown where the road is being drawn. | Refuses, but quotes **one tile's** price (`You need ◉ 60.`) while the road being drawn costs 276, and the pill and the toast can show different numbers (60 vs 54). | **below** | P2-B-07. |
| Undo / redo and refund | Undo shows a toast naming the action ("Undone: Road") and refunds the full price (116). | Toast "Undone"; the exact amount returns (100,000 → 99,937.9 → 100,000); redo re-charges and rebuilds; undo also reverses a side split in one step. | **equal** | Toast wording could name the road (cosmetic, not a bug). |
| Roads on hills | Roads follow the ground, cost more on slopes, and refuse what is too steep (the guide's F4 rows). | The ribbon is draped on the ground at 3 m steps (no floating or sinking seen on a 9 % slope); slope multipliers 1.0/1.15/1.35/1.6 apply; the grade shows in the label; refusal per type. | **equal** | — |
| Terrain tools refused under roads | Dragging a terrain tool over a road shows a red square with the blocker named ("house … road") (90). | The stroke does **not** move the ground (verified: identical `cellHeight` before and after) and the pill says "Held by road" — but the square is **green** and still promises "Raise +2.6 m". | **below** | P2-B-06 (terrain preview should go red when every brushed cell is held). |
| Look: width, colour per type, sitting on the terrain | Asphalt with kerbs, pavements, lane markings and several surface styles (74, 103); road width grows with the type. | Honest width (1 cell narrow, 2 cells wide — verified 2 rows for a boulevard), a distinct plain colour per type, sitting on the terrain. Kerbs, markings, lamps and surfaces are step 2.5. | **equal** (for 2.1) | Detail work is 2.5 — see the "not built yet" table. |
| Look: joins between roads | Junctions read as one continuous surface with kerbs turning the corner (117). | Two ribbons end square at the shared node, leaving a wedge notch at angled joins and a small step at side splits. | **below** | P2-B-14 (draw a node patch/cap). Cheap, and it also covers curves in 2.2. |
| Roads through woods / trees | In 31 and 103 roads run between trees; no tree stands on a carriageway. | The hover is green over a wood and the finished road keeps **7 trees standing in the middle of the asphalt** (counted on an 8-cell road). | **below** | P2-B-03. The owner's rule ("trees/woods" must be red) is not written in `roads.md` — see Owner questions. |
| Feel: responsiveness on pointer move and drag | Instant marker and readout; smooth panning on a full city (31, 114, 117). | No lag felt: the marker and cost update on every pointer move on 128 and 384 maps; no dropped drags. Honest caveat: the test browser has no GPU, so no FPS number is claimed. | **equal** | — |
| Robustness: console, stuck states, Esc mid-drag | Console clean in the captured sessions; Esc cancels the drag. | Console clean (no app errors or warnings in the whole session). Esc mid-drag cancels and charges nothing; the panel stays open and the tool disarms. **But** right-click during a drag does not cancel (the road is still built on release) and releasing over the road panel builds a road at a tile hidden behind the panel. | **below** | P2-B-01 (right-click), P2-B-09 (release over a panel). |

## Things the reference has that come in later steps of this phase

| Reference feature (screenshot) | Our step | Level |
| --- | --- | --- |
| Curves, arcs, free angle, 15° Shift snap, drag hint "at any angle" (31, 114) | 2.2 | not built yet (2.2) |
| Height profile: level stepper `− 0 +`, elevated/depressed roads (114) | 2.2 | not built yet (2.2) |
| Junctions: crossing roads splitting, angle and spacing rules, T-joins that keep both streets whole (117) | 2.3 | not built yet (2.3) |
| Roundabout button and roundabout sizes (31, 74) | 2.3 | not built yet (2.3) |
| Bridges over rivers, auto-bridge by span (103) | 2.4 | not built yet (2.4) |
| Viaducts and elevated road sections with piers (114) | 2.4 | not built yet (2.4) |
| Tunnels (and the level −1 cost readout) | 2.4 | not built yet (2.4) |
| Highway joining a street without a ramp (117) — our spec keeps `msg.roads.needsRamp` | 2.3 / owner decision | not built yet (2.3) — our stricter rule is an owner decision, not a gap |
| Surface picker and Repaint (74) | 2.5 | not built yet (2.5) |
| Kerbs, pavements, lane markings, lamps, traffic control | 2.5 | not built yet (2.5) |
| Bulldoze / upgrade a road in place with a refund (guide F4) | 2.5 | not built yet (2.5) |

## Owner questions (reference behaviour that no step or spec covers)

1. **Trees and woods on a road.** The owner's test list says the hover must be red over "trees/woods", but `roads.md` aspect 3 has no row for trees and nothing says whether a road should be refused, or built with the trees cleared (and put back by undo). Reference screenshots never show a road with trees standing on it. Needs one sentence in `roads.md` aspect 3 and aspect 4 before Claude fixes P2-B-03.
2. **A "Replace" / "Reshape existing road" tool.** The reference has a replace flow and a Repaint mode; our `roads.md` aspect 21 covers "draw a higher type over it" (upgrade) but the toolbar list in aspect 5 names no Replace tool, and the reference note in aspect 18 only mentions it in passing. Is drawing over an existing road enough (upgrade + merge), or does the owner want a dedicated Replace tool later?
3. **Duplicate line handling.** Should drawing the *same* type over an existing road be refused ("There is already a road here") or be a no-op for free? Spec aspect 4 says merge for overlap; it does not say what a same-type redraw costs. (This decides how P2-B-04 is fixed.)

## Count

- **Equal or above:** 12 rows (1 above, 11 equal).
- **Below:** 10 rows, all with a bug ID from Part A (P2-B-01, 02, 03, 04, 05, 06, 07, 08, 09, 12, 13, 14 — several rows share one ID).
- **Not built yet (2.2–2.5):** 11 rows.
- No row is below because of a missing design idea outside the approved specs; every "below" is a defect in behaviour the step was meant to deliver.
