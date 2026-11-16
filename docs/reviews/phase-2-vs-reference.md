# Phase 2 (roads) vs the reference — level check at the end of the phase

Written 2026-11-16 by Freebuff under
[`docs/standards/REFERENCE_COMPARISON.md`](../standards/REFERENCE_COMPARISON.md), for the "Phase 2
done" gate.

**The live side-by-side could not be repeated.** cityrt.com now shows an account / anti-bot gate
before the game. The owner has not given an account in chat, so this session could only reach the
landing page. **Every "reference does" cell below therefore quotes the 2026-11-15 live session**
(`docs/reviews/phase-2-roads-vs-cityrt-live.md`, reference screenshots 128–142) and is marked
*(2026-11-15)*; nothing in the reference column was re-tested on 2026-11-16. Our column is from our own
running build today (pictures `docs/reviews/img/f26-*.png`, `f26b-*.png`, `c2*-*.png`).

Nothing was copied: no art, text, styling, icons, sounds, code or data from the reference.

## 1. Comparison table (the rows that matter for roads)

| # | Feature | Reference does (2026-11-15) | Ours does (today) | Level | Fix or owner question |
| --- | --- | --- | --- | --- | --- |
| C1 | Hover marker before click | Local grid + ghost + price per tile | Price per tile, type, local grid, size-safe frame (`f26-hover.png`) | equal | — |
| C2 | Hover over water | Bridge price, height, slope | "Beam bridge", price, height and slope in the pill | equal | — |
| C3 | Live label while dragging | −price · length · turn · tiles, per-leg lengths | Tiles, length, price, turn, smallest radius, per-leg lengths, side view for a level road | equal | — |
| C4 | Straight tool shape | L-shape on the grid, rounded corner | Straight (L) with a rounded corner where there is room, square where there is not | equal | — |
| C5 | Curve | Pencil follows the pointer, radius live | Pencil curve with radius check, plus the 3-point curve | equal | — |
| C6 | Arc | 3 clicks, Esc one step back | 3-point arc, Esc / right-click one step back | equal | — |
| C7 | Single click | 1-tile dead end with a bulb | "Too short" message; dead ends are the road's own width, closed by a kerb (owner decision 2026-11-16) | equal | — |
| C8 | Cross an existing road | 4-arm junction + crosswalks | 4-arm junction, kerbs, lane paint stopping at the box, four zebras (`f26-junction.png`) | equal | — |
| C9 | T-join on the side | Junction + crosswalks | Splits the old road, junction surface, three zebras | equal | — |
| C10 | Join to a road end | Smooth continuation | Shares the node, no seam | equal | — |
| C11 | Drag across a river | Auto bridge, named style, ramps, lamps | Auto bridge, span-picked look, railings / arch / cables, lamps on the deck (`f26-bridge.png`) | equal | — |
| C12 | Refused drag | Red only on the bad tiles | Red only on the bad cells, pill keeps length, price and the reason | equal | — |
| C13 | Levels / viaduct / tunnel | +1 viaduct, −1 tunnel, side profile | Height profiles, level stepper, side view, steep override (Shift+V) | equal | — |
| C14 | Tunnel under water | Red X, "no road under the water" | `msg.structures.tunnelWater` on the water cells | equal | — |
| C15 | Trees on the path | Cleared, no price | Cleared by the road, trees counted in the pill | above | — |
| C16 | Esc during a drag | Cancel, tool stays armed; second Esc off | First Esc cancels the drag, second puts the tool away | equal | — |
| C17 | Re-picking the armed type | "Already selected" hint | Tile keeps its fill and name, hint shown | equal | — |
| C18 | Panel collapse | Collapses to the tool strip | Collapse button on the road panel (`f26-384-map.png`) | equal | — |
| C19 | After release | Floating −price | Toast "Road built · ◉ n" | equal | — |
| C20 | Undo toast | "Undone: Road" | "Undone: Road" | equal | — |
| C21 | Not-connected warning | Red line + text while dragging, still builds | "Not linked to the city yet" in the pill, still builds (`c26-warning.png`) | equal | — |
| C22 | Start of a new city | A link from the map edge is already built | One country-road entrance per map, a free starting street to the start cell (`c26-start-road.png`) | equal | — |
| C23 | Roundabout | Tool, 3 sizes × 5 islands, toggle on a junction | Tool, **2 sizes × 3 islands**, click again to remove, arms clipped to the ring, ring paint, arm zebras (`f26b-roundabout-crosswalks.png`) | below (variants only) | **Owner question:** the approved `junctions.md` asks for 2 sizes × 3 islands. More sizes / islands would be a spec change; the tool, the flow and the look match. |
| C24 | Replace / Repaint | In the settings strip | **Not built.** Surface exists for new roads only (`f26-*` surface row) | below | **Owner question**, open since 2026-11-15: the approved specs are silent on Replace (change a road's type) and Repaint (change an existing road's surface). See `c-2.5-for-claude-review.md` §6. Not built on purpose. |
| C25 | Bridge style picker | By city style | By **span** (owner decision 2026-11-13) | different by design | Recorded in `docs/DECISIONS.md` |
| C26 | Steep ground | Warns "slope 22 % — costly" | Refuses per type with a clear reason, Shift+V overrides at ×2 | equal (stricter, owner decision 2026-11-13) | — |
| C27 | Road look up close | Markings, kerbs, sidewalks, crosswalks, lamps, bulbs | Kerbs on both edges, lane paint per type, footpath and parking bands, lamps with arms, junction zebras, dead-end kerb cap | equal | — |
| C28 | Road look zoomed out | Roads stay readable | Darker asphalt plus a light edge line at far zoom | equal | — |
| C29 | Panel content | Search box, Traffic control tab | Type tiles + settings row; no search; traffic control is Phase 11 | below (small) | Search belongs to every panel (later); signals are Phase 11 by plan. |
| C30 | Robustness | No errors | Console clean through the whole F-2.6 / C-2.6b play session | equal | — |
| C31 | Feel | Instant pill and ghost | Instant pill and ghost, including on a 384 map | equal | — |

**Count:** equal **24** · above **1** (C15) · below **3** (C23 roundabout variants, C24 Replace /
Repaint, C29 panel extras) · different by design **1** (C25) · plus the 2026-11-15 "not built" rows
now built (C5, C6, C13, C14, C23).

## 2. The three "below" rows

1. **C23 roundabout variants** — flow, feedback, look and removal match; we ship the approved 2 × 3
   instead of 3 × 5. Changing it is a spec change, so it is an owner question, not a fix.
2. **C24 Replace / Repaint** — deliberately unbuilt since 2026-11-15 because the approved specs do not
   define it. The question is written; the answer decides a small piece of work.
3. **C29 panel extras** — a search box across the panels and the traffic-control tab. Neither is in
   Phase 2's specs; traffic control is Phase 11 by the plan.

No **below** row is outside a recorded owner question or a later phase, so the phase gate is met.

## 3. What this check could not cover

- The reference itself: gated behind an account. If the owner signs in during a session, the
  button-for-button table in `phase-2-roads-vs-cityrt-live.md` should be re-run and this file updated.
- Feel on a phone: 375 px layout is tested (no overflow, panel collapses), but frame rate on a phone
  was not measured.
- Performance at retina pixel ratios.
