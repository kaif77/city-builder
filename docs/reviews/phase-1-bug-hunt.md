# Phase 1 terrain bug hunt — play test report

Date: 2026-11-14 · Tester: Freebuff (not a Claude model) · **Fixes: none applied** (Phase 1 is Claude-only; every suggestion below is words only)
Build: `dev1` @ `ff84904` ("docs: Phase 1 done, reference comparison, Phase 2 prompt") — Phase 1 already committed. Dev server on `http://localhost:5173`.
Specs used for "should happen": `docs/specs/terrain.md`, `maps-new-city.md`, `hud-toolbar.md`.

**Headline:** the water tools are not safe to click more than once in the same place. Every combination of Pond / Lake / Fill water / Canal on the same or nearby cells leaves **several different water levels in one connected water body**, which is drawn as stacked, floating water slabs. Filling water on Coral Bay deletes the whole sea. The live cost label under-reports the real charge by about 2.7×.

---

## Summary

| ID | Title | Severity |
| --- | --- | --- |
| B-01 | Water tools leave several water levels in one connected body (stacked / floating water slabs) | major |
| B-02 | Pond/Lake clicked again on existing water digs deeper, drops the water level, and charges again — hover stays green | major |
| B-03 | Fill water removes an entire connected body: one click erased all 5,979 sea cells on Coral Bay | major |
| B-04 | Live cost label under-reports the real charge (~2.7× low with soft brush) | major |
| B-05 | Raise over a pond buries the water: pond vanishes, can no longer be filled, hover still green | major |
| B-06 | Pond/Lake on the sea makes a hole 1.5 m below sea level instead of being refused or joining the sea | minor |
| B-07 | Water/label wording: "1 cells", "Beach 0.0 m", "Free in Sandbox/s" | minor |
| B-08 | Top bar overflows at ~756 px and hides Undo/Redo/Home behind a horizontal scroll | minor |
| B-09 | "Mountain" tool name clipped in the terrain panel at 375 px | cosmetic |

Automated checks are all green (465 unit, 28 browser). None of the bugs below is covered by an existing test.

---

## B-01 — Water tools leave several water levels in one connected body

**Severity:** major

**Steps to reproduce (Sandbox, Green Valley 128, brush M, soft, 50 %):**

1. New City → Green Valley → 128 → Sandbox → Build here.
2. Open Terrain (`\`), pick **Pond**, click-hold ~0.5 s on a flat dry cell (test cell x 76, z 72).
3. Pick **Pond** again, click-hold on the same spot.
4. Pick **Lake**, click-hold on the same spot.
5. Pick **Pond** again, click-hold on the same spot.

**What happened** (water level per cell, straight from the world object; the first stroke of the session landed on a cell next door and was not counted):

| Step | Ground at cell | Water cells | Water levels in the body |
| --- | --- | --- | --- |
| After a Pond | 5.48 | 4 | 6.98 |
| After Lake on the same spot | 2.98 | 4 | **6.98 × 3 + 4.98 × 1** |
| After Pond on the same spot | 0.88 | 4 | 2.38 |

The same defect shows when two ponds sit next to each other: dropping a third Pond against an existing one left **three levels (2.38, 3.71, 6.97) in one connected 11-cell body**. A Canal cut through a pond did the same (pond at 10.65, canal slot at 7.50).

The renderer draws one flat quad per cell at that cell's own level with no side walls (`src/render/terrainMesh.ts`, `buildWaterMesh`, line 182: `const level = world.isWater(x, z) ? world.waterLevelAt(x, z) : nearbyWaterLevel(...)`), so the two levels are drawn as two flat plates at different heights — stacked, overlapping, with cut edges hanging in the air. This is exactly the "two water surfaces on top of each other / water floating above the ground" the owner reported.

**What should happen:** `terrain.md` aspect 2: "Water: a global sea level plus per-body water level (lakes, rivers). Water fills cells whose height is below the body's level." Aspect 21: "Lake next to a river: separate water bodies unless their levels match; then they merge." One body must therefore have **one** level. Touching water either merges at one level or stays separate with a visible bank — never a level step inside one body.

**Console errors:** none.

**Likely cause:** `src/engine/terrainEditor.ts:340`

```ts
const level = startHeight - offset;   // startHeight = ground height where this stroke began
...
this.pendingWater = { cells, level };            // line 352
...
for (const cell of this.pendingWater.cells) world.setWaterLevel(cell.x, cell.z, this.pendingWater.level);  // line 393
```

Each stroke invents a level from the cell it started on and writes it over whatever level those cells already had. Nothing looks at the connected body, so a body ends up with mixed levels.

**Suggested fix (not applied):** before applying a water stroke, look up the connected body under the brush (`world.waterBodyCells`) and reuse its level (oldest or lowest cell level) instead of recomputing one from the ground; then re-level the whole connected body after the stroke. If the body has cells at different levels already, that is the signal to normalise them — this doubles as the repair for saves/states already in this shape.

**Screenshots:** `docs/reviews/img/bug-pond-twice-water-step.png`, `bug-pond-twice-closeup.png`, `bug-two-water-levels-adjacent.png`, `bug-three-water-levels.png`

---

## B-02 — Pond/Lake on existing water digs deeper, drops the level, charges again, hover stays green

**Severity:** major

**Steps to reproduce (Classic, Green Valley 128, brush M):**

1. Pond, click-hold 0.5 s on flat ground at (18, 33).
2. Read the money and the hover label; Pond again on the same cell, click-hold 0.5 s.

**What happened:**

- 1st Pond: label `Pond -1.5 m · ≈ ◉ 793/s · M · 50%`; money fell **◉ 1,463.72**.
- 2nd Pond on the same water: hover is **green** with `≈ ◉ 538/s` and no warning; money fell **◉ 1,209.60** again.
- Each click cuts another 1.5 m deeper and pulls the water surface 1.5–2 m lower, so the "pond" becomes a deeper and deeper crater and (with B-01) leaves the older cells at the old level.

The same happens with a Pond/Lake on top of the other (Pond → Lake → Pond above), which is the drill-down in B-01.

**What should happen:** `terrain.md` table: Pond/Lake "Digs and fills with water", cost = dig volume + fill per m². Clicking a second time on water that is already there should either do nothing (0 cost, and the hover should say so) or genuinely deepen the pond *without* lowering the surface below the surrounding water level. Either way the player needs to be told — today the hover is plain green and the label advertises a per-second price for something that happens instantly.

**Console errors:** none.

**Likely cause:** same lines as B-01 (`terrainEditor.ts:340`, `352`, `393`) — the new bed/level are computed from the *current* (already dug) ground, so every repeat sinks the body. The preview never compares the requested level with the level already present (`src/engine/terrainTools.ts:355` only asks whether the new water would reach a building).

**Suggested fix (not applied):** make Pond/Lake idempotent per body — if the brush only covers cells that already hold water at the same level, cost 0 and show a neutral message ("already water"); otherwise reuse the body's level (B-01) and only dig where the ground is above the bed.

**Screenshots:** covered by B-01's screenshots.

---

## B-03 — Fill water deletes a whole connected body, including the sea

**Severity:** major

**Steps to reproduce (Sandbox, Coral Bay 128):**

1. New City → Coral Bay → 128 → Sandbox → Build here (sea level 0.00; map has 5,979 water cells).
2. Terrain → **Fill water**, click once on any sea cell (tested at x 24, z 60).

**What happened:** the whole sea disappeared in one click — water cells **5,979 → 0** — while the hover label said `Fill water · 1 cells · Free in Sandbox`. In Classic the same click would be charged per m² over the whole body (~◉ 380,000 for Coral Bay) and would be refused by the money rule, i.e. the tool's behaviour depends on the mode in a surprising way. Undo brings the sea back (one step).

**What should happen:** `terrain.md` aspect 19 lists Fill water area as "one water body", so removing the body is legal in principle — but a single unconfirmed click that erases the map's entire coastline is not a sane outcome, and the label actively misleads (it counts the 1 cell under the pointer, not the 5,979 it will remove). At minimum the player must be told the extent and cost before the click, and the sea should not be a legal target.

**Console errors:** none. (No freeze: the flood fill of 5,979 cells completes in one frame.)

**Likely cause:** `src/engine/terrainEditor.ts:380-384` removes everything `world.waterBodyCells(cells)` returns, and the preview label for `shape:'rect'` tools uses the pointer footprint (`en.json:388 "{tool} · {cells} cells · {cost}"`).

**Suggested fix (not applied):** show the real body size and cost in the label ("Fill water · 5,979 cells · ◉ 382,656"), refuse bodies that touch the map edge / the sea unless a confirm is shown, and keep the "1 cell" reading only for the footprint outline.

---

## B-04 — Live cost label under-reports the real charge by ~2.7×

**Severity:** major

**Steps to reproduce (Classic, Green Valley 128, flat ground, brush M, soft, strength 50 %):**

1. Terrain → Raise; hover: label reads `Raise +2.6 m · ≈ ◉ 382/s · M · 50%`.
2. Hold the stroke for exactly 2 s, release.

**What happened:** money fell **◉ 2,094.27**. The ground that moved is exactly 2,094 m³ (each corner's rise × 64 m²), so the charge is right per `terrain.md` aspect 17 ("money drops by volume × price") — but that is **≈ 1,047/s**, 2.7× the advertised 382/s. Same for Pond: label 793/s, one 0.5 s click cost 1,463.72 (the whole dig happens on the first frame).

**What should happen:** `terrain.md` aspect 2/6: the live label shows the cost per second and "Money counter ticks down during the stroke". A player budgeting from the label spends ~2.7× more than shown.

**Console errors:** none.

**Likely cause:** `src/engine/terrainTools.ts:381`

```ts
costPerSecond = weighted * CELL_AREA * heightDeltaBase * TERRAIN.cost.perCubicMetre;
```

`weighted` sums **cell-centre brush weights** (4 cells for M), while the editor charges **corner** movements (9 shared corners for the same 2×2 brush — `src/engine/terrainEditor.ts`, the `cornerTargets` block that puts each corner at the strongest weight of the cells around it). Sum of corner weights ÷ sum of cell weights ≈ 2.7 for M/soft.

**Suggested fix (not applied):** build the same corner-target map in `previewTerrain` (max weight per corner) and price `costPerSecond` from that, so the label and the charge use one calculation. Level/Slope/Flat lot and the water tools have the same label/charge mismatch in kind (Pond charges its whole dig on frame 1 while the label says "per second"); those need an honest "per click" label.

**Screenshots:** none (money values captured above).

---

## B-05 — Raise over a pond buries the water

**Severity:** major

**Steps to reproduce (Sandbox, Green Valley 128, brush M):**

1. Pond on flat ground at (75, 71) → ground 0.88, water level 2.38, 8 connected water cells.
2. Terrain → **Raise**, hold 0.6 s on the same cell.

**What happened:** ground rose to **2.44**, which is above the water level **2.38**. The pond **vanished** (no water drawn), but the level is still stored — and because `isWater()` is now false, the Flood/Fill tool reports `There's no water here to fill.` and the game no longer knows the cell holds water. The Pond hover over the same spot is **green** again. Undo restores ground and water exactly (one step, exact).

So after raising ground near water the player has an invisible water layer they can neither see nor drain; digging down again can uncover it at the old level.

**What should happen:** `terrain.md` aspect 4 covers "Lowering ground next to a building creates a cliff", but there is no rule for raising ground under/next to a body. The water should follow the body's level or be drained explicitly; a hidden water layer that the tools cannot see is a data trap for later phases (water intakes, flooding).

**Console errors:** none.

**Likely cause:** the raise/lower/level/smooth branches in `src/engine/terrainEditor.ts` (`apply`, ~line 250–320) move corners without touching `world.waterLevels`; `src/engine/world.ts` `isWater()` requires `level > cellHeight`. Nothing reconciles the two.

**Suggested fix (not applied):** after any stroke that raises ground, drop water cells whose surface is now below the ground (`waterLevels = -Infinity`) as part of the same undo step — or refuse the raise where it would bury water, with the `wouldFlood`-style message. Both are one place in `TerrainEditor.apply` after the corners are written.

---

## B-06 — Pond/Lake on the sea makes a sunken hole instead of being refused

**Severity:** minor

**Steps to reproduce (Sandbox, Coral Bay 128):** Terrain → Pond, click-hold 0.5 s on sea cell (24, 60).

**What happened:** sea bed −0.86 → −2.96; those 4 cells got water level **−1.46** while the rest of the sea stays at **0.00**. Result: a 1.46 m-deep square "hole" in the sea surface (the same mixed-level rendering as B-01), and a pond tool that visibly digs a hole in the ocean.

**What should happen:** no spec rule covers the sea explicitly (`water.md` is Phase 4 water supply). Reasonable behaviour: the sea is a fixed-level body — Pond/Lake either inherit level 0 (deepen the sea, invisible change) or refuse with a message.

**Console errors:** none.

**Likely cause / fix:** as B-01/B-02 — inherit the body level; treat the global sea level as immutable.

---

## B-07 — Water label wording

**Severity:** minor

Observed strings:

- `Fill water · 1 cells · Free in Sandbox` and `Canal · 1 cells` and `Lake · 1 cells` — always plural, even for 1.
- `Beach 0.0 m · ≈ Free in Sandbox/s · L · 50%` — Beach never changes height, so "0.0 m" is meaningless.
- `Level 0.0 m · …` when the target equals the current ground.
- `≈ Free in Sandbox/s` — the Sandbox cost word is spliced into a "/s" template.

Cause: `src/i18n/locales/en.json:386-388` — `"live": "{tool} {delta} m · ≈ {cost}/s · {brush} · {strength}%"`, `"area": "{tool} · {cells} cells · {cost}"` with no plural forms and no per-tool label variants. Suggested fix: plural keys (`cells_one` / `cells_other`) and a per-tool label template so water/beach tools do not advertise a height delta.

---

## B-08 — Top bar overflows at ~756 px and hides Undo/Redo/Home

**Severity:** minor

**Steps:** open a city in a 756 px-wide window (tablet / split screen; the test device viewport).

**What happened:** `.topbar` scrollWidth 823 vs clientWidth 756 — a horizontal scrollbar appears under the top bar and the right-hand controls (Undo, Redo, Home) are off-screen with no affordance that they exist. At 375 px the clock, speed buttons, Undo/Redo and Home are off-screen entirely.

**What should happen:** `hud-toolbar.md` aspect 4: "Small screens: bar scrolls horizontally; labels hide under 900 px." It only describes the bottom bar; the top bar holds undo/redo/Home, which are the controls a player needs most. Consider compacting (icon-only undo/redo, hide the clock) between 600 and 900 px.

---

## B-09 — "Mountain" clipped at 375 px

**Severity:** cosmetic

**Steps:** 375 px wide, Terrain panel open.

**What happened:** the Mountain card label renders as "Mountair" — the text is clipped by the tool card. Everything else fits and the panel does not overflow. Screenshot: `docs/reviews/img/phone-375-terrain-panel.png`.

---

# Test command results

| Command | Result |
| --- | --- |
| `npm run lint` | **pass** — exit 0, no findings |
| `npm run typecheck` | **pass** — exit 0 |
| `npm test` | **pass** — 20 files, **465 tests** (incl. 247 building-model tests) |
| `npx playwright test` (`test:e2e`) | **pass** — **28 passed, 1 skipped** (34 s; the skipped one is the opt-in review-screenshot spec). This run also runs `npm run build`, so the production build is clean. |
| Production build | **pass** (as part of the Playwright `webServer`) |

Browser console: **no application errors or warnings** during normal play; the only console messages are Vite connect lines and React DevTools info. One `Failed to load module script … application/json` error in the log was caused by my own instrumentation (I dynamically imported `src/data/maps.json` without `?import` to read the map list); it is not a game error.

# What worked

- **Wizard:** back/next/Enter/Esc, the four maps, map-arrow and card picking, size chips per map (Green Valley/Tea Slopes/Coral Bay 128/256/384; Twin Lakes 128/256 as specified), Sandbox/Classic/Tough + Casual/Advanced, start year, summary with start money (Classic ◉ 100,000, Sandbox ∞), 375 px becomes a scrolling column with no page overflow.
- **Name validation:** empty → "Give your city a name."; spaces only → same (trimmed); 33 characters → "That name is too long (32 letters max)."; emoji name (`🌳 Oak 🌳`) accepted and shown correctly in the HUD.
- **Loading → game:** worker generation of a 384 map with 14,511 trees completed in about a second; 384 map plays at **60–61 fps** idle and mid-stroke (XL Raise), high quality.
- **Terrain panel:** all 14 tools present; S/M/L/XL footprints are exactly 1 / 4 / 9 / 36 cells (8/16/24/48 m); strength 25/50/100 → 1.3/2.6/5.2 m per second; soft/hard, canal width, elevation toggle, brush keys and `Esc` order (tool → panel → pause) all behave.
- **Hover preview:** follows every pointer move, correct size, green when allowed, red with hatching **and** a reason for: Fill water on dry land, Hill/Mountain locked, low money, at max height. Pond/Lake at the map edge clip correctly and still work.
- **Money rules:** Classic starts at ◉ 100,000; a stroke stops at ◉ 0 with "Not enough money for this. You need ◉ 17."; a blocked one-shot does not spend anything (◉ 40 with a ◉ 151 Flat lot → red, money unchanged); Sandbox shows "◉ ∞"; Tough is ×1.5 in data.
- **Undo:** one stroke = one step, second undo removes the previous stroke, exact refund (100,000 → 97,905.73 → 100,000; and volume 2,094 m³ = ◉ 2,094 spent), water and ground both restored — including undoing a Fill water that had removed 5,979 sea cells.
- **Hill/Mountain:** locked cards + "Unlocks at 500 residents." in Classic at 0 people; unlocked in Sandbox.
- **Camera:** zoom clamps at 20–1,200 m, target clamps at map + 200 m, Home returns to the start (zoom 922 on a 384 map), camera stays above the terrain, wheel zoom, pan/rotate.
- **HUD:** city name, year/day, population, money (∞ in Sandbox), approval, clock, speeds, undo/redo, Home; money updates with the strokes.
- **Water basics:** Fill water is correctly red on dry land and red the second time ("There's no water here to fill."); it drains the whole body it is pointed at; pond/lake/beach/canal all dig, and trees disappear under new water.

# Could not test / limits

- **Twin Lakes' existing lakes** — not played through (the Coral Bay sea test covers the same code path, "water tools on existing water").
- **One-shot Hill/Mountain price vs charge with real money** — Hill is locked (0 residents) in Classic and free in Sandbox, and there is no dev panel yet to add residents/money while staying in Classic. The constant prices are in `balance.json`, and the preview uses the same constant as the editor, so the risk is low.
- **Tough mode ×1.5 charging** — data value checked, not played.
- **Fill water / Pond / Lake on a 256/384 map** — only 128 maps for the water torture tests (the 384 map was used for the speed and camera checks).
- **z-fighting / flicker over time** — stills at low camera angle show two plates with a clean seam (no shimmer in the frames I looked at), but flicker is a moving-image effect I can only partly judge from screenshots.
- **Touch input** (one-finger paint, two-finger pinch) — not exercised; only mouse events and the 375 px layout.
- **Second browser** (Firefox/Safari) — not available in this session; Chromium only.
- **Real mouse/trackpad feel** (inertia, exact stroke speed) — strokes were driven with precise synthetic pointer events through the app's own handlers (see below), which is right for rules but not for feel.

# How the play test was driven (disclosure)

Everything above was executed against the real running app in Chromium. For precision I used the app's own test hook `window.__terra` (`project`, `center`, `rig`, `world`) to put the camera on a chosen cell and to read heights / water levels / treasury, and dispatched `pointermove` / `pointerdown` / `pointerup` on the canvas so the game's own pointer code ran. `setPointerCapture` was stubbed in the page only (synthetic pointers have no capture). To reach edge cases I temporarily wrote values into the live world object (treasury, corner heights) — page memory only. **No file under `src/`, `tests/`, `data/`, `public/` or any config was read-modified, created or deleted; the only files written are this report and the screenshots in `docs/reviews/img/`.**

# Fix status (Claude, 2026-11-14)

| ID | Status | Notes |
| --- | --- | --- |
| B-01 | fixed | New water joins touching water at its level; linking two levels evens the body to the lower one (sea keeps its level). Hover warns. |
| B-02 | fixed | Pond/Lake/Canal on existing water: red "This spot is already water.", no dig, no charge. |
| B-03 | fixed | Fill water refuses the sea and rivers that leave the map; label counts the whole body. |
| B-04 | fixed | Raise/Lower/Smooth per-second price uses the same corners as the charge (checked: label ◉ 1,047/s, 1 s cost ◉ 1,047.14). |
| B-05 | fixed | Ground raised over water clears that water in the same undo step. |
| B-06 | fixed | Pond on the sea is refused; Pond on the shore joins the sea at 0 m. |
| B-07 | fixed | Plurals, Pond/Beach per-click labels, "Level to X m", no "Free in Sandbox/s". |
| B-08 | open | Phase 0 HUD (top bar); not Claude-only. |
| B-09 | fixed | Tool cards grow to fit "Mountain". |

Tests for each are in `src/engine/terrainEditor.test.ts` ("bug hunt" blocks), `src/i18n/i18n.test.ts` and `tests/e2e/phase1.spec.ts`.
