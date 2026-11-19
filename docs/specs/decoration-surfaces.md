# Decoration & Surfaces

Status: approved (2026-11-19) · Phase: 13B (not built yet) · Owner sign-off: ☑ 2026-11-19 · Related: [parks](parks.md), [land-value](land-value.md), [photo-mode](photo-mode.md)

## 1. Purpose
Let players add personality: paths, plazas, fences, benches, lamps, fountains, garden beds, and paint ground surfaces (paving, gravel, lawn). Decorations give a small land-value bonus.

## 2. Core functionality
- **Yard decor:** free placement (off grid), move, rotate, copy, scale; modes single / row / scatter; items priced per piece or per metre; tabs: leisure, play & sport, water features, garden, lighting, household, fences & paths, plus a full library with search.
- **Surfaces:** paint tiles with materials (stone, tiles, brick, asphalt & concrete, sports & markings, sand & gravel, greenery, decking), each with colour variants; tools: brush, rectangle, circle, line, fill; eraser; remove whole shape; rotation, scale, height offset.
- Land value bonus: +0.5 per decor item within 32 m, cap +5 per cell.

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Decor on a road or building | `msg.place.blocked` |
| Decor in deep water (except water features) | `msg.place.water` |
| Surface on road | `msg.surfaces.onRoad` → "Roads have their own surface. Use Roads → Surface." |
| Over item limit (`decor.max` 50,000) | `msg.decor.limit` → "Decoration limit reached." |
| Money | `msg.money.notEnough` |

## 4. Edge cases
Building grows on a lot with decor: decor inside the footprint removed with a refund. Surface under a later building: kept beneath.

## 5. Controls & UI
Yard (`V`) and Surfaces panels; C cycles single/row/scatter; `[` `]` size; PgUp/PgDn height; Q/E rotate; F flip; G eyedropper; Alt toggles grid.

## 6. Feedback
Ghost preview; pop animation; brush sound.

## 7. Effects on other systems
Land value (small), photo mode, approval (tiny via land value).

## 8. Game balance
Bonus cap prevents spam.

## 9. Game modes
Same.

## 10. Data & saving
Decor as instanced records `{defId, x, y, z, rot, scale}`; surfaces as a tile-material map + shapes.

## 11. Undo/redo
Each placement/paint stroke is one undo step.

## 12. Performance
Instancing; ≤ 50,000 items; phone on Low hides decor beyond 150 m.

## 13. Platforms & inputs
Mouse full; touch with on-screen rotate/scale buttons.

## 14. Languages & accessibility
Names translated; search in active language.

## 15. Stability & errors
Unknown decor id on load → removed and logged.

## 16. Art & assets
Original props per style; 3 LODs; surface textures; licences logged.

## 17. Testing
- Per decor tab and surface material (variants), Given placement, Then it appears, costs the listed price and adds the bonus up to the cap.
- Per validation row, one test.
- Given a building growing on decor, Then decor removed with refund.

## 18. Documentation & sign-off
Status **approved 2026-11-19** with four owner answers, and **not built**: the piece moved to **Phase 13B** (DECISIONS 2026-11-19 — Phase 13). Answers: a **starter set** of about 4 items a tab plus 8 surfaces (~35 items, not the 139 in §19) with the full library after the MVP; decor **snaps to the tile grid** (rotate still works); the land-value bonus stays **+0.5 per item within 32 m, cap +5 a cell**; surfaces get **brush + rectangle + fill** in v1, with circle and line later.

## 19. Variants

| Group | Pricing | Count at launch (PROPOSED) |
| --- | --- | --- |
| Leisure | per item | 20 |
| Play & sport | per item | 10 |
| Water features | per item / per m | 10 |
| Garden | per item / per m | 15 |
| Lighting | per item | 6 |
| Household | per item | 8 |
| Fences & paths | per m | 20 |
| Surfaces (8 groups) | per tile | 50 |

## 20. Lifecycle
Placed → Removed (bulldoze/eraser) or Displaced (building).

| From | To | Condition |
| --- | --- | --- |
| Placed | Displaced | building footprint |
| Placed | Removed | player |

## 21. Combinations & conversions
Path decor connects into walkable paths for pedestrians.

## Out of scope
Custom textures upload.

## Open questions
1. ~~Decor bonus values?~~ — **approved 2026-11-19**: +0.5 per decor item within 32 m, capped at +5 per cell, read by the existing `landValue` engine and `parks.decorRadiusMeters`.
