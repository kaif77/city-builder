# Phase 13B vs the reference — level check (2026-11-19)

Level only; no art, text, layout or code was copied. Reference behaviour was read from `screenshots/` and the
CityRT analysis guide (the catalogue and decoration numbers), and compared with what this build does in play.

| Area | Reference | Ours (Phase 13B) | Verdict |
| --- | --- | --- | --- |
| Finding a card | A search box over every building with filters | `/` or the Search button opens one overlay over **every** card — buildings, services, landmarks, yard pieces and surfaces — searching names in the player's language and the card id | **level** for search; the reference's Stretchable / Ready-made / Auto filters are **above** us, but no card in our game has those traits, so the filters would filter nothing (owner 6a) |
| New content | A "new" marker on freshly unlocked cards, cleared when seen | A saved seen list marks the 5 landmarks, 32 yard pieces and 8 surfaces until opened or placed, with a count on the Search button | **level** |
| Landmarks | Landmark cards with a city-wide effect and a thumbnail | Five cards, one of each per city, with approval / land-value / shop-income bonuses that other engines really read; the card is drawn in code, no picture | **level** on the rule (the bonus is real, not a label); **below** on the card art — a thumbnail per landmark is an art pass |
| Placing a landmark | A footprint ghost that follows the pointer | A green/red footprint with its reason before the click, one charge, one undo step | **level** |
| Yard decor | A large decor library with free placement, rotation, scale, row and scatter | 32 pieces in 7 tabs, snapped to the grid, one undo step a piece, bulldoze removal, displaced pieces refunded | **below** on library size and on the editor (row/scatter/rotate/scale are 13C, owner 2a). **level** on the supported case: every piece is price-checked and undoable |
| Decor's effect | Decorations raise land value nearby | +0.5 a piece within 32 m, capped at +5 a cell, read by the existing land-value engine | **level** |
| Surfaces | Many materials with colour variants, brush / rectangle / line / circle / fill, rotation and height | 8 materials × 3 colours, brush / rectangle / fill, one number a cell, one undo step a stroke, refused on roads with a named reason | **below** on material count and on circle/line and colour choice (13C, owner 1a and 14a). **level** on the three approved tools |
| District manager | A helper that runs an area for a fee | Hire / take back in Region → Manager, 2 % of the district's taxes every 30 days (min 200 ◉), power/water shortfall bought at the market price; it does **not** promise funding (owner 5c) | **level** for what it does, **below** in breadth (no per-district funding) — a deliberate, recorded cut |
| District names on the map | Names float over their areas | Canvas sprites over each district's centre, capped at 64, from the medium zoom, switched in Layers | **level** |
| Phone | A reachable catalogue and panels on a phone | Every new panel and the overlay fits 375 px (browser case), panels scroll | **level** |

## Fixed during the phase

- Two "below" rows that the earlier Phase 13 comparison recorded are now closed: **district names float on the
  map**, and the **manager exists**.
- Landmark sizes now match the approved table (1×1 · 3×3 · 4×2 · 2×3 · 5×5), so the footprint a player sees is
  the one the spec promised.
- **District painting works.** The play-test found that no press ever started a district stroke (`DISTRICT_TOOL`
  was missing from the scene's stroke list), so the district tools were dead in the committed build. Fixed, and
  the browser case now demands a non-zero tile count instead of the word "tiles".
- **The catalogue is reachable without a keyboard.** It moved from the overflowing top bar to the left rail,
  which turns into a row at phone width, so a 375 px player can open `/` with a thumb.

## Remaining "below" rows and why they are not fixed here

| Row | Why |
| --- | --- |
| Landmark and yard card art | Every new 3D or thumbnail asset needs its own owner-approved preview sheet; the code-drawn shapes are the approved stand-in. |
| Decor library size, rotation, scale, row/scatter | Owner answer 2a: single placement and grid snapping in v1; the rest is 13C. |
| Surface colour choice, circle and line | Owner answers 1a and 14a: three tools and one colour in v1. |
| Per-district funding | Owner answer 5c: dropped rather than half-built; service funding is per service. |
| Searched filters | Owner answer 6a: no traits exist to filter on. |

None of the rows above is promised by a card or a line in this build: every badge, price, bonus and sentence on
screen names something the map does.
