# Phase 1 vs reference (cityrt.com) — quality level check

Date: 2026-11-14 · Standard: [`/docs/standards/REFERENCE_COMPARISON.md`](../standards/REFERENCE_COMPARISON.md) · Built and reviewed by a Claude model (Claude-only phase).

**Sources used:** the private reference screenshots **16** (terrain panel), **40** (save prompt), **41** (map picker), **90–91** (terrain on built land, live cost label), **102** (river look) and the *CityRT Analysis and Recreation Guide* sections F2 (camera), F9 (terrain) and C3 (terrain on built land). The live site was **not** played in this session; behaviour comes from those notes and screenshots. Level only: nothing was downloaded, scraped or copied. Our screenshots are in [`img/`](img/) (taken with `?quality=high`, 1280 × 800).

## Summary

- **23 rows:** 21 equal or above, **0 below**, 2 differ on purpose (4 maps instead of 20, which is our spec; a "block" map edge, which is our design).
- **4 owner questions** (marked **Owner**): when to add more maps, a Flood tool, automatic contours while a terrain tool is armed, and the map edge.
- **Fixed during this review (were below):** Ctrl 1 m height steps; the raise rate (50 % now lifts 2.6 m/s, as in the spec label); map picker arrows, swipe, "n of 4" counter and tag icons; all 14 terrain tools visible at once (no scrolling); water foam, moving ripples and no white glare; sun shadows and denser woods; double-click to fly to a building; panel too tall (covered the map).

## Table

| Feature | Reference does (screenshot no. / observed) | Ours does (our screenshot) | Level | Fix or owner question |
| --- | --- | --- | --- | --- |
| Map picker layout | Big map card with ‹ › arrows, "1 of 20", name, one-line description, tag chip, row of small thumbnails, Build Here (41) | Big tilted map card with ‹ › arrows, swipe, arrow keys, "1 of 4", name, description, tag chips with icons, start-bonus chip, four thumbnail cards ([p1-wizard-map](img/p1-wizard-map.png)) | equal | **Fixed:** arrows, swipe, counter and tag icons added in this review. |
| Number of maps | 20 (3 free) (41) | 4 original maps (Green Valley, Tea Slopes, Coral Bay, Twin Lakes) | by spec | Spec v1 ships 4; `maps.json` can grow to 20. **Owner:** when to add more maps. |
| Wizard steps | 2 steps: Map, Your City (41) | 3 steps: Map, Your city, Start (summary) ([p1-wizard-city](img/p1-wizard-city.png), [p1-wizard-start](img/p1-wizard-start.png)) | equal | Our spec asks for 3 steps; the summary step shows start money with the map bonus. |
| City name, style, mode, difficulty, year, size | Name and options on step 2 (guide) | Name (1–32, default from our word lists), size per map, 4 styles (American Hometown default), Sandbox/Classic/Tough with plain descriptions, Casual/Advanced, start year 1900–2000 | equal | — |
| Wizard keys | Esc = Back (41) | Esc = back (closes on step 1), Enter = next, ← → change map | equal | — |
| Loading | Not captured | Paper-style map thumbnail, 3 staged lines ("Shaping the land", "Placing water", "Getting ready"), rotating tips ([p1-loading](img/p1-loading.png)) | above | — |
| Save prompt before New City | "Save your city?" Cancel / Don't Save / Save (40) | "Save your city first?" Cancel / Don't save / Save when the city has changes | equal | The real save arrives in Phase 14; Save shows "Saved" for now (same as Phase 0). |
| Terrain panel tools | Land 6, Water 6 (incl. Flood), Landforms 3, in one row with icons (16) | Land 6, Water 5, Landforms 3 in one row with our own glyphs; locked cards show "500 people" ([p1-terrain-raised](img/p1-terrain-raised.png)) | equal | **Fixed:** cards narrowed so all 14 fit on one row (wraps only on small screens). **Owner:** the reference has a "Flood" tool; our approved spec has Erosion instead and no Flood. Add Flood later? |
| Brush controls | S/M/L/XL with a metre slider, strength slider, round/square shape, soft/hard (16) | S/M/L/XL (8/16/24/48 m), strength slider 0–100 %, soft/hard, canal width 1/2; keys `[ ]`, Shift+`[ ]`, Shift+wheel, Alt+wheel | equal | No round/square switch: our placement rule needs a tile-snapped square. Recorded in DECISIONS. |
| Live cost label | "Raise +2.6 m, ≈ ₡299/s, M, strength 50 %" next to the brush (91) | "Raise +2.6 m · ≈ ◉ 962/s · L · 50%" next to the cursor and in the panel ([p1-terrain-green](img/p1-terrain-green.png)) | equal | **Fixed:** 50 % now gives +2.6 m/s (was +1.3). |
| Blocked by buildings/roads | Label adds "holding the ground: house, road" and shows +0.0 m (90) | Partly blocked: label adds "Held by …" and only free cells move. Fully blocked: red, hatched footprint and "Can't move the ground here: held by Fishing Shed." ([p1-terrain-red](img/p1-terrain-red.png)) | above | Ours turns red when nothing can move, so no money is spent for nothing. |
| Hover preview before click | Grid and brush ring on hover; hint "hold and drag: the ground rises" (16, 90) | Tile-snapped footprint draped on the ground, green when allowed, red with hatching and a reason; hint line per tool shape | equal | Our green/red square is an owner rule (AGENTS.md). |
| Cost while brushing | Money ticks down per second of brushing (91) | Same; the stroke stops at 0 in Classic/Tough; Sandbox is free; Tough ×1.5 | equal | — |
| Undo | Undo/redo buttons in the top bar (90) | One stroke = one undo step with the exact refund; refused after something is built on the changed cells | equal | — |
| Modifiers | Shift straight, Ctrl 1 m steps, Alt+LMB eyedropper (guide F9) | Shift straight stroke, Ctrl (or Cmd) whole-metre steps for Raise/Lower, Alt+click height eyedropper for Level | equal | **Fixed:** Ctrl 1 m steps were missing (spec aspect 5); added with a test. |
| Elevation view | Shift+`\`, contours every 5 m, bold every 25 m; contours also appear automatically while Terrain is in hand (guide) | Shift+`\` or the panel button: height colours, lines every 5 m, bold every 25 m ([p1-elevation](img/p1-elevation.png)) | equal | **Owner:** show faint contours automatically while a terrain tool is armed? (not in our spec) |
| Terrain look | Smooth shaded ground, dense forests, soft shadows (90, 102) | Smooth blended ground types, lit hills, sun shadows, woods in clusters, low-poly trees ([p1-map-tea-slopes](img/p1-map-tea-slopes.png), [p1-map-green-valley](img/p1-map-green-valley.png)) | equal | **Fixed:** shadows, denser woods, lower sun so bumps read clearly. Our trees are simpler low-poly shapes (our style). |
| Water look | Blue river with ripples, darker centre (102) | Depth-coloured water with soft shore foam and slow moving ripples; matte (no glare) ([p1-map-coral-bay](img/p1-map-coral-bay.png)) | equal | **Fixed:** foam and ripples added; white glare and a dotted pattern removed. |
| Map edge | Land continues to the horizon (102) | The map is a finished block with earth walls on its sides | by design (**owner**) | Different look by design. Owner: keep the "block" edge, or add distant scenery beyond the map later? |
| Camera keys | WASD, QE, RF, wheel, RMB, MMB, Space+LMB, Home, double-click flies to a building (guide F2) | All of these, plus zoom toward the cursor, gentle pan inertia, touch pan/pinch/rotate | equal | **Fixed:** double-click fly-to added. |
| Camera limits | Not measured | Zoom 20–1,200 m, tilt 15–89°, map + 200 m, never under the ground (tested on the hilliest map) | equal | — |
| HUD | Residents, money (∞ in Sandbox), approval, clock, speed, undo/redo (16, 90) | City name, year, day, population, money (∞ in Sandbox), approval, clock, speed, undo/redo, Home ([p1-hud-start](img/p1-hud-start.png)) | equal | City stage and resource meters arrive with later phases. |
| Robustness | — | 0 console errors in all browser tests; 60 fps on a 384 map with 14,500 trees (desktop GPU); software or phone graphics switch to a lighter mode automatically | equal | — |

## Not compared

- **Live site behaviour** (feel of brushing, exact speeds): not played in this session; the notes and screenshots were enough for level. The next phase can play it to check road-on-terrain behaviour.
- **Retaining walls** under cliffs next to buildings (terrain spec aspect 4): in Phase 1 there are no player buildings yet; corners next to scenery are locked so the building stays level. The visual wall comes with buildings (Phase 3).
