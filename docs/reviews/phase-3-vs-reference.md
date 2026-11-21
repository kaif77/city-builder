# Phase 3 vs the reference game — level check (Freebuff, 2026-11-16)

Owner rule of 2026-11-14 (`docs/standards/REFERENCE_COMPARISON.md`). Compared with the private reference
screenshots only (never their files, art, text or data). Our pictures are in `docs/reviews/img/`.

| Feature | Reference does | Ours does | Level | Fix / owner question |
| --- | --- | --- | --- | --- |
| Zone panel (03) | A card per zone type with thumbnail art, density written on each card, a separate De-zone card, all in one row | One chip row for Homes / Shops / Offices / Industry / De-zone, then Brush (Rectangle / Fill / Paint) and Density (Low / Medium / High) rows | equal in function, below in presentation | Thumbnails are catalogue art (Phase 13); the spec asks for types, densities, brushes and De-zone, all present. Owner question: whether to add painted thumbnails now or with the catalogue. |
| Zone hover preview (03) | Green footprint with a count and the price/zone name | Green/red footprint, hatch on refusal, reason in the pill and the live line | equal | — |
| Zone refusals (04) | A warning panel naming the missing utility and the cell count | Red footprint, reason names road / water / slope / lock | equal for Phase 3 (utilities are Phase 4) | — |
| Lots and growth (34) | Houses appear along the street, each with yards, trees and fences; empty lots keep a marker | Lots wait with an amber marker, lost access shows red, sites show a scaffold, houses appear with a yard on big lots | behaviour equal; grown art below | Grown art is the parametric shape until Phase 13 (`src/models/**` catalogue). Inside this phase's spec (aspect 16: simple parametric forms), so not a fix here. |
| Growth feedback (34) | Clock, "finished" popups, a "First steps" card | Toasts "is finished · 5 residents moved in", population in the HUD rises, progress in the HUD clock | equal | — |
| Placed buildings (02, 35, 125) | Housing tooltip lists the kinds and says "stretch them with the mouse"; full catalogue with filters and thumbnails | Housing / Shops / Offices / Industry cards with size, floors, residents or jobs and a price; drag a footprint, stretch corners, wing, cut, floors, look, front | equal on the action and its feedback; below on catalogue presentation | Catalogue thumbnails, filters and more building types are Phase 13 (`building-catalog.md` is a draft). |
| Building inspector (35) | Click a building: residents, level, growth, commute, land value, upgrade and demolish | None yet | below | Not in the Phase 3 specs; the inspector belongs to Phase 8 (city info) with levels in Phase 7. Recorded as an owner question, not fixed here. |
| Refunds, undo (116) | Undo pill names the action and its refund | Toast names the command ("Undone: Stretch"), refunds at 100 % same day / 50 % later, one undo per stroke | equal | — |
| Bulldoze feedback (87, 88) | Hover names the object and "no refund"; result leaves the zone tile | Pill names the object and the refund; a placed building is removed with its refund, a grown one pays nothing and leaves the zone | equal | — |
| Phone layout (100) | Their phone view recommends a PC and a PWA install | Playable at 375 px: the bar wraps to two rows, the panel is a full-width sheet, no sideways scroll | equal in intent, different by design | The tool panel covers a lot of the map on a phone; a collapsible panel is on the Phase 15 accessibility list. |
| Visual level (01, 34) | Dense low-poly style: varied trees, kerbs, street furniture, a bus, readable roofs | Our own low-poly style, trees and lamps on the map, parametric buildings with a yard, twelve real models at default sizes | below in density of detail | Trees and scenery exist (Phase 0/1). Building detail for grown lots is Phase 13; the Phase 3 spec deliberately asks for simple forms. Owner question only. |

**Summary:** 8 rows equal (including two that are equal for this phase and become wider later), 4 rows below.
Every "below" row is outside the Phase 3 specs or is the Phase 13 catalogue art: nothing inside the approved
zoning / buildings / bulldoze-undo specs is below. The two open owner questions are thumbnails now vs Phase 13,
and whether a building inspector should arrive earlier than Phase 8.
