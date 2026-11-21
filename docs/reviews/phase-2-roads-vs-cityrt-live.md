# Phase 2 roads — live play test vs cityrt.com, and the plan to reach its level

Written 2026-11-15 by Claude (Opus), after playing **both games side by side** in one session.
This is a **level** check (completeness, flow, feedback, feel, look, robustness) under
[`docs/standards/REFERENCE_COMPARISON.md`](../standards/REFERENCE_COMPARISON.md). Nothing was
copied: no art, text, styling, icons, sounds, code or data from the reference was put in our game.
No game code was changed in this session.

- **Ours:** `dev1` working tree (step 2.1 built, uncommitted), `npx vite` dev server, 1440 × 900,
  map Green Valley (river), Classic mode. Our screenshots: `docs/reviews/img/p2-R-*.jpg`.
- **Reference:** cityrt.com in the browser pane, 1440 × 900, map "River", Sandbox mode, free
  account. New private reference screenshots **128–142** saved in the git-ignored `/screenshots`
  folder (never commit or publish them). Add them to the guide's index (see section 6).
- **Note for the owner:** the free CityRT account holds one city only. With your OK in chat, the
  old 3,860-resident city on that account was erased to start a fresh test city.
- Console: our game had **no errors or warnings** during the whole session.

---

## 1. What I did in both games

| # | Test | Reference (screenshot) | Ours (screenshot) |
| --- | --- | --- | --- |
| T1 | Open the road tool, hover empty land | 128 | p2-R-hover-no-price |
| T2 | Single click on the ground (no drag) | 142 | — (nothing happens) |
| T3 | Long drag through a forest, starting at an existing road end | 129 | p2-R-diagonal-staircase-drag, p2-R-woods-clears-trees |
| T4 | Drag **across** an existing road (crossroads) | 130 | p2-R-crossing-blocked-by-road |
| T5 | Drag that **ends on the side** of an existing road (T-join) | 135 | p2-R-T-join-drag |
| T6 | Hover over a river | 131 | p2-R-water-hover |
| T7 | Drag across a river | 132, 133 | p2-R-river-drag-all-red |
| T8 | Curve / arc tools | 134, 135, 141 | not built (2.2) |
| T9 | Level +1 (overpass) and −1 (tunnel), and −1 under the river | 136, 137, 138, 139 | not built (2.2 / 2.4) |
| T10 | Roundabout on an existing junction | 140 | not built (2.3) |
| T11 | Esc in the middle of a drag | observed | observed |
| T12 | Wide road type in a new Classic city | (Sandbox: all open) | locked: "Unlocks at 1000 residents" |
| T13 | Look at finished roads up close and zoomed out | 133, 137 | p2-R-closeup-no-markings, p2-R-zoomed-out-roads-faint |

---

## 2. What the reference does (observed live, behaviour only)

**Tool strip** (always above the catalogue while a road type is armed): Straight · Free-angle ·
Curved · Arc · Replace · Repaint · level − / number / + · Surface dropdown · Bridge style button ·
Roundabout. The catalogue drawer can be **collapsed** so only the strip stays on screen.

**Catalogue:** 6 tabs (Streets 5, Curbside 7, Wide 2, Highway 1, Traffic control 1, More 3) with a
search box and a style-pen filter. "More" holds Bus Stop and Power Line.

**Hover before any click:** a small **local grid** (about 5 × 5 tiles) is drawn around the cursor,
with a ghost of the piece and a pill **"price per tile · type"**. Over water the pill switches to
**"price per bridge tile · type · height · slope"**, so the player sees the bridge price *before*
dragging. Re-picking the already armed type shows a hint "already selected, Esc or right-click
turns it off".

**Straight tool = grid L-shape:** one drag makes **two legs on the grid** with a rounded corner.
Each leg has its own small length label ("80 m · 9 tiles"). The main pill reads
**"−price · total m · turn angle · tiles · type"**.

**Free-angle tool:** a straight road at any angle (separate from the L-shape tool).

**Curved tool = pencil:** press and move like a pencil; the road follows your trail as a smooth
line. The pill shows **length, turn angle, smallest radius and price** live. The end snaps into
nearby roads, and the join gets a junction with **crosswalks** automatically.

**Arc tool:** click start → click a point on the arc → click the end; more clicks continue the arc
smoothly. Esc or right-click goes **one step back**, not all the way.

**Single click:** builds a one-tile dead end with a round **turning bulb**. Every dead end has a
bulb.

**Crossing a road:** allowed; makes a 4-way junction with crosswalks. A T-join works the same way.

**Water:** a normal drag across a river becomes a **bridge automatically**, at **3 × the tile price**
(₡180 vs ₡60), with ramps, a stone arch deck, railings and lamps. The pill names the bridge style
and how many tiles are bridge. The bridge-style picker offers types by city style
(rural / regular / showpiece, showpiece at 9 × price). Dragging along an existing bridge replaces it.

**Levels:** +1 = viaduct on pillars at +5.4 m, passes **over** other roads without joining;
−1 = tunnel at −5.4 m even on flat ground. The pill adds "level ±1 · grade · viaduct/tunnel: n
tiles" and a tiny **side-view profile** of the road. A tunnel under the river shows red **X marks
only on the water tiles** with the reason "no road under the water".

**Feedback that is not a refusal:** a red line "no link to the city: no power, water or cars" when
the new road does not touch the network. It still builds.

**After release:** a floating "−₡840" at the road; undo toast names the thing ("Undone: Road").
Trees on the path are removed (no extra cost shown) and come back on undo.

**Roundabout tool:** popover with 3 sizes and 5 island types; hovering a junction shows the price
and a one-line explanation; clicking a roundabout again offers "remove roundabout".

**Look:** asphalt with lane markings, kerbs, sidewalks, crosswalks at every junction, street lamps
placed automatically along every road, rounded corners, turning bulbs at dead ends. Roads stay
clearly visible when zoomed out.

**Start of a new city:** a highway link from the map edge is **already built** (with a short side
street), so the first road has something to join.

---

## 3. Comparison table

Level: **below / equal / above**. "Step" = where our plan already puts it.

| # | Feature | Reference | Ours | Level | Step / action |
| --- | --- | --- | --- | --- | --- |
| C1 | Hover marker before click | Local 5 × 5 grid + piece ghost + "price per tile · type" (128) | One small green diamond + "Street: drag to draw"; **no price** (p2-R-hover-no-price) | **below** | 2.2a quick fix: add price per tile to the hover pill; draw a faint local grid |
| C2 | Hover over water | Shows the **bridge** price per tile, height and slope (131) | Red "There is water here" (p2-R-water-hover) | below (expected) | 2.4: auto-bridge; until then OK |
| C3 | Live label while dragging | −price · length · turn · tiles · type, plus a length label **per leg** (129) | "Street · 105 m · ◉ 908 · grade 4.0%" (p2-R-diagonal-staircase-drag) | **below** | 2.2: add tile count, turn angle, per-leg labels; keep our grade % (theirs only on hover) |
| C4 | Straight tool shape | **L-shape on the grid** with rounded corner; Free-angle is a separate tool | One straight line at any angle; diagonals claim a **staircase of cells** (p2-R-diagonal-staircase-drag) | **below** | **Owner Q1** — L-shape is not in `roads.md` |
| C5 | Curve | Pencil: road follows the pointer trail; radius shown live (134) | not built | not built | 2.2 — our spec says "3-point curve"; **Owner Q2** whether to also add pencil |
| C6 | Arc | 3 clicks, more clicks continue; Esc = one step back (141) | not built | not built | 2.2 |
| C7 | Single click | 1-tile dead end with turning bulb (142) | Nothing, and no message (spec has `msg.roads.tooShort`, it is never shown on a click) | **below** | 2.2a: show the "too short" reason on a click, or follow Owner Q3 |
| C8 | Cross an existing road | 4-way junction + crosswalks (130) | Whole ghost red, **"Blocked by road"** (p2-R-crossing-blocked-by-road) | **below** | 2.3 (junctions spec already says "Given two streets crossing, Then a 4-arm junction"). Until 2.3, the reason text is misleading — say "Crossings come in a later update" or allow |
| C9 | T-join on the side of a road | Junction + crosswalks (135) | Splits the old road and joins (4 edges, 6 nodes checked); square ends, no crosswalk (p2-R-T-join-drag) | equal (logic) / below (look) | look: 2.5 |
| C10 | Join to a road end | Smooth continuation | Shares the node (2.1 review) | equal | — |
| C11 | Drag across a river | Auto **bridge** at 3 × price, named style, ramps, lamps (132, 133) | Whole ghost red, "There is water here", nothing built (p2-R-river-drag-all-red) | below (expected) | 2.4 |
| C12 | Red marking of a refused drag | Red **only on the bad tiles** (X marks), rest stays neutral (138) | **Whole** ghost turns red; length and price disappear from the pill | **below** | 2.2a: mark only the offending cells; keep length and price in the pill next to the reason |
| C13 | Levels / viaduct / tunnel | +1 viaduct over roads, −1 tunnel, side-view profile in the pill (136–139) | not built | not built | 2.2 (stepper, profile) + 2.4 (structures). Our spec already uses 5.4 m steps — equal plan |
| C14 | Tunnel under water | Red X on water tiles, "no road under the water" (138) | not built; spec has `msg.structures.tunnelWater` | not built | 2.4 — matches our spec |
| C15 | Trees on the path | Cleared, no price shown, restored by undo | Cleared, **"clears 3 trees"** with a cost in the pill (p2-R-woods-clears-trees) | **above** | — |
| C16 | Esc during a drag | Cancels the drag, **tool stays armed**; a second Esc / right-click turns the tool off | Cancels the drag **and disarms the tool**; the panel says "Pick a road type to start drawing" and the next drag pans the camera | **below** | 2.2a: first Esc = cancel drag only; second Esc = disarm |
| C17 | Re-picking the armed type | Hint: already selected, Esc / right-click to turn off | The selected tile turns **blank white — its name and price vanish** (p2-R-selected-tile-blank) | **below (bug)** | 2.2a: fix the selected + hover tile style |
| C18 | Panel size / collapse | Drawer collapses to just the tool strip; drawing under the drawer is possible | Panel always open, covers the lower ~30 % of the map; a drag that ends under it is lost | **below** | 2.2a: add a collapse button (keep the strip + live line) |
| C19 | After release | Floating "−₡840" at the road | Toast "Road built" (no amount) | below (small) | 2.2a: show the amount in the toast or float it |
| C20 | Undo toast | "Undone: Road" | "Undone" | below (small) | 2.5 (bulldoze-undo) |
| C21 | "Not connected" warning | Red line "no link to the city …" while dragging; still builds | none | **below** | 2.6 — needs a city-link rule (Owner Q5) |
| C22 | Start of a new city | Highway link from the map edge already built | Empty map; `edgeConnections` exist in data but no road | **below** | **Owner Q5** |
| C23 | Roundabout | Tool with 3 sizes × 5 islands, toggle on a junction (140) | not built | not built | 2.3 — add size + island choice to `junctions.md` (Owner Q4) |
| C24 | Replace / Repaint / Surface | In the strip | not built | not built | 2.5 (spec has Repaint and surfaces) |
| C25 | Bridge style picker | By city style: rural / regular / showpiece | Our spec: by **span** (owner decision 2026-11-13) | different by design | keep; record in DECISIONS (already there) |
| C26 | Steep ground | Hover says "slope 22 % — costly", not refused | Refused per type with a clear reason (2.1 review) | equal (different rule) | — |
| C27 | Road look up close | Markings, kerbs, sidewalks, crosswalks, lamps, rounded corners, dead-end bulbs (133, 137) | Flat grey slab, no markings, square ends (p2-R-closeup-no-markings) | **below** | 2.5 |
| C28 | Road look zoomed out | Roads stay readable | Thin faint grey lines, hard to see (p2-R-zoomed-out-roads-faint) | **below** | 2.5: darker asphalt + light edge line at far zoom |
| C29 | Panel content | Search box; Traffic control tab; "More" tab with bus stop / power line | No search; types only | below (small) | search: later (all panels); bus stop / power line: their own phases |
| C30 | Robustness | No errors seen | Console clean | equal | — |
| C31 | Feel | Instant pill and ghost | Instant pill and ghost | equal | — |

**Count:** equal or above **6** (C9 logic, C10, C15 above, C26, C30, C31) · below **16** plus
**2** expected for step 2.1 (C2, C11 — bridges are step 2.4) · not built yet (planned) **6**
(C5, C6, C13, C14, C23, C24) · different by design **1** (C25). Several "below" rows are already
planned steps (2.3–2.5); the rest are quick fixes in section 5, step 2.2a.

---

## 4. Originality risk found during the test (please read)

AGENTS.md says we must not copy **any** game's text or **data**. While comparing the panels I saw:

1. **Road prices match the reference exactly**: Street 60, One-way 50, Wide one-way 70,
   Boulevard 140, Walking 90, Parking street 160, Tree street 150, Main street 165,
   Four-lane 180, Avenue 240, Highway 320. `CityRT Catalog Data.md` lists these numbers, so they
   were likely taken from there.
2. **Tab names match**: Streets / Curbside / Wide / Highway.
3. The road type list (two-way, one-way 1 lane, one-way 2 lanes, boulevard, pedestrian; parking /
   tree / main street) follows their catalogue one-to-one.

Genre-common ideas (streets, avenues, highways) are fine, but identical numbers and tab labels are
the kind of thing the originality rule forbids. **Recommendation:** set our own price curve in
`roads.json` (for example a base price per lane-metre that gives Street ◉ 55, Avenue ◉ 210 …), rename
tabs in our own words (e.g. "Local", "Shopping streets", "Big roads", "Motorway"), and note the
change in DECISIONS.md. This is Owner Q6 — no change made.

---

## 5. Update plan to reach the reference level

Phase 2 stays Claude-only. Each row is one Claude session (owner rule). New or changed steps are
marked **NEW** / **ADDED**. Nothing here is approved yet; specs that change need owner sign-off first.

### Step 2.2a — **NEW**, quick fixes inside the approved 2.1 scope (Sonnet, one session)

1. Hover pill shows **price per tile** ("Street · ◉ 60 / tile · drag to draw"). (C1)
2. Faint **local grid** of about 5 × 5 cells around the hover marker while a road tool is armed. (C1)
3. Refused drags: colour **only the offending cells** red with hatching, keep the rest neutral; the
   pill keeps **length and price** next to the reason. (C12)
4. **Esc** in a drag cancels the drag only; a second Esc (or right-click with no drag) disarms. (C16)
5. Fix the **blank selected tile** when the armed type is clicked again; show a short hint
   "Already in use — Esc to put it away" (own wording). (C17)
6. **Collapse button** on the road panel: keeps the settings row and live line, hides the tiles. (C18)
7. Toast after building includes the amount: "Road built · ◉ 908". (C19)
8. Click without drag shows `msg.roads.tooShort` in the pill for ~2 s (unless Owner Q3 says
   "build a dead end"). (C7)
9. Interim crossing message: replace "Blocked by road" on a crossing with own wording such as
   "Crossings arrive in the next update" until 2.3 lands. (C8)
10. Tests: hover pill price (green), refused drag shows only bad cells red, Esc twice, collapse,
    tile re-pick. Playwright for 3 and 4.

### Step 2.2 — curves and heights (Opus) — **ADDED items**

Already planned: Straight / Curve / Arc / Free, Shift 15° snap, min radius, height profile,
level stepper, grade checks. **Add:**

- Pill shows **tile count, turn angle, smallest radius** live; per-leg length labels on multi-leg
  shapes. (C3)
- **L-shape mode** of the Straight tool (two grid legs with a rounded corner) — only if Owner Q1 = yes. (C4)
- **Pencil curve** (road follows the pointer trail, smoothed, checked against min radius) as the
  "Curve" tool, with our 3-point curve kept as "Arc" — only if Owner Q2 = yes. (C5)
- Arc: Esc / right-click = **one step back**. (C6)
- Small **side-view profile** in the pill when the level is not 0 (own drawing). (C13)
- Diagonal roads claim a **clean band** of cells (no staircase look in the ghost). (C4)

### Step 2.3 — junctions and roundabouts (Opus) — **ADDED items**

Already planned: split on crossing, angle < 20° and spacing refusals, roundabouts. **Add:**

- Crossing a road makes a **4-arm junction** (this is the biggest gap, C8); the ghost marks the
  future junction cell.
- A road whose end lands near a road end or side **snaps into it** (reach ~1 cell), so near-misses
  join instead of leaving a 1-cell gap (seen in our test: a drag ending 24 m away stayed separate).
- Roundabout tool with **size** and **centre island** choices, click again = remove (Owner Q4). (C23)
- Junction surface patch, so joins read as one surface (fixes square ends). (C9)

### Step 2.4 — bridges, viaducts, tunnels (Opus) — **ADDED items**

Already planned: bridges by span, viaducts, tunnels, portals. **Add:**

- **Automatic bridge** when a normal drag crosses water; hover over water already shows the
  bridge price per tile. (C2, C11)
- Pill names the structure and counts its tiles ("bridge: 7 tiles"). (C11, C13)
- Level −1 under water: red marks only on the water cells + `msg.structures.tunnelWater`. (C14)
- Dragging along an existing bridge replaces it (with refund of the difference).
- Bridge look must be clearly our own (no named real-world bridges, no copying their models).

### Step 2.5 — bulldoze, upgrade, street furniture (Sonnet) — **ADDED items**

Already planned: bulldoze, refunds, undo, lamps, kerbs, crosswalks, markings. **Add:**

- **Lamps placed automatically** along every road. (C27)
- **Turning bulb** at every dead end (spec now says only if > 64 m — Owner Q3). (C7, C27)
- **Readable far zoom**: darker asphalt and a light edge line in the far LOD. (C28)
- Undo toast names the action ("Undone: road"). (C20)
- Replace / Repaint / Surface in the settings row. (C24)

### Step 2.6 — finish (Sonnet) — **ADDED items**

- "Not linked to the city" warning line while dragging, still allowed (Owner Q5). (C21)
- Re-run **this same live test** on both games and fill a fresh table; the phase is not done
  while any row above is "below" without an owner decision.

### Outside Phase 2

- Search box in build panels (all panels share one layout) — Phase 16 polish.
- Bus stop, power line in the road panel — their own phases (transit, utilities).
- Starting highway link from the map edge — Owner Q5 decides between Phase 2.6 and the maps phase.

---

## 6. Owner questions

**ANSWERED by the owner in chat, 2026-11-15 — all six as recommended:**

| Q | Owner answer |
| --- | --- |
| 1 L-shape | **Yes.** Straight tool drags two grid legs with a rounded corner; Free keeps any-angle lines. Step 2.2. |
| 2 Pencil | **Yes.** Pencil = "Curve" (smoothed, min radius checked); our 3-point tool = "Arc". Step 2.2. |
| 3 Click / dead ends | **Message + bulb.** A click without a drag shows "That road is too short."; **every** dead end gets a turning circle (not only over 64 m). Message 2.2a, bulb 2.5. |
| 4 Roundabout | **2 sizes, 3 islands** (own designs: grass, tree, fountain). Click a roundabout again to remove it. Step 2.3. |
| 5 City link | **Starting link + warning.** New cities get a starting road from the map's `edgeConnections`; a road not joined to it shows a "not linked to the city" warning but still builds. Step 2.6. |
| 6 Originality | **Yes.** Own price curve in `roads.json` and own tab names, data-only, in step 2.2a; recorded in DECISIONS. |

Recorded in `docs/DECISIONS.md` (2026-11-15), `docs/specs/roads.md`, `docs/specs/junctions.md` and `docs/phases/phase-2.md`. The original questions follow.

1. **L-shape roads.** The reference's main road tool draws two legs on the grid with a rounded
   corner in one drag; ours draws one straight line at any angle. Add an L-shape mode to the
   Straight tool in 2.2? (Recommended: yes — it is the fastest way to lay a city block.)
2. **Pencil curve.** Their curve tool follows the pointer like a pencil. Our spec has a 3-point
   curve and an arc. Add the pencil as our "Curve" and keep the 3-point tool as "Arc"?
   (Recommended: yes.)
3. **Click without drag.** Build a 1-tile dead end with a turning bulb (reference) or show
   "That road is too short." (our spec)? And should every dead end get a bulb, not only roads
   over 64 m? (Recommended: show the message; bulb on every dead end.)
4. **Roundabout options.** Offer 3 sizes and a choice of centre island (grass, tree, statue,
   fountain…)? Our `junctions.md` has roundabouts but no choices. (Recommended: 2 sizes, 3
   islands to start.)
5. **Link to the city.** New cities in the reference start with a highway already joined to the
   map edge, and roads not joined to it get a warning. Ours start empty. Build a starting link from
   the map's `edgeConnections` in Phase 2 (step 2.6)? (Recommended: yes, plus the warning.)
6. **Originality (section 4).** Change road prices and tab names to our own now, before more
   features copy the same numbers? (Recommended: yes, in step 2.2a, one data-only change.)

---

## 7. Housekeeping

- Add reference screenshots **128–142** to the screenshot index in *CityRT Analysis and Recreation
  Guide.md* (128 panel + hover price, 129 L-drag leg labels, 130 crossing drag, 131 water hover
  bridge price, 132 bridge drag pill, 133 auto bridge built, 134 pencil curve, 135 curve T-join
  with crosswalks, 136 level +1 drag, 137 viaduct overpass built, 138 level −1 "no road under the
  water", 139 tunnel pill, 140 roundabout options, 141 arc bend-point click, 142 single-click dead
  end bulb).
- `docs/phases/phase-2.md`: add step 2.2a and the ADDED items above once the owner answers.
- `docs/prompts/NEXT_SESSION_PROMPT.md`: point the next session at step 2.2a first, then 2.2.

---

## 2026-11-16 re-check (F-2.6)

**The live side-by-side was not repeated.** cityrt.com now shows an account / anti-bot gate before the
game; without the owner's account this session could only reach its landing page, so nothing was
compared button-for-button. The 2026-11-15 table above stays the reference comparison for Phase 2.
What follows is the level our build reached since, checked in our own running game (pictures
`docs/reviews/img/f26-*.png`, notes `docs/reviews/f-2.6-bug-hunt.md`).

Rows from section 3 that are now built (their "Step" landed):

| Row | What changed in our build |
| --- | --- |
| C1 hover marker | Price per tile, a faint local grid and the size-safe frame (2.2a) |
| C2/C11 water | Auto bridge, bridge price and name before the click (2.4) |
| C3 live label | Tiles, turn angle, smallest radius and per-leg lengths (2.2) |
| C4/C5/C6 shapes | Straight = L on the grid, Free, Arc, Pencil (2.2) |
| C7 click / dead ends | "Too short" message; dead ends are the road's own width (owner decision 2026-11-16) |
| C8 crossings | Four-arm junctions, T joins, crosswalks (2.3) |
| C9/C10 logic | Junction surface, snaps into a road end or side (2.3) |
| C12/C13 heights | Refusals mark only the bad cells; pill shows profile, level and a side view (2.2/2.2.4) |
| C14 level under water | `msg.structures.tunnelWater` (2.4) |
| C16 Esc | First Esc cancels the drag, second puts the tool away (2.2a) |
| C17/C18 panel | Armed tile keeps its fill; the panel collapses to a strip (2.2a) |
| C19/C20 feedback | "Road built · ◉ n" toast; undo names the road ("Undone: Road") (2.2a/2.5) |
| C21/C22 city link | Starting road from the map edge; "Not linked to the city yet" warning (2.6) |
| C23 roundabout | Two sizes × three islands, click again to remove (2.3) |
| C24 surfaces | Six-surface picker in the settings row (2.5) — **Replace / Repaint still not built** |
| C27/C28 look | Kerbs, lane paint, lamps, crosswalks, far-zoom edge line (2.5) |

Still different by design or open:

- C25 bridge style by span (owner decision) — unchanged.
- C29 search box and the "More" tab (bus stop, power line) — later phases.
- Replace / Repaint — the approved spec is silent; still an open question.
- The reference's turning bulbs and side pads at road ends: the owner removed ours (2026-11-16).
- Frame rate and phone feel were not compared this session (headless Chromium renders in software).

**For C-2.6b:** repeat this live test with the owner's account and fill a fresh table; the phase is not
done while a "below" row has no owner decision.
