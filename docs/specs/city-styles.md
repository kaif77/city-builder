# City Styles ("pens")

Status: approved · **tested (Phase 13 content slice, 2026-11-19)** · Phase: 0.5 (look), 13 (content) · Owner sign-off: ☑ 2026-11-13 · Related: [districts](districts.md), [building-catalog](building-catalog.md), [buildings](buildings.md)

## 1. Purpose
A style is a complete look for buildings, street furniture and landmarks. Players pick a style like a pen and paint districts with it, so one city can mix neighbourhoods with different characters. All styles are free in our game.

## 2. Core functionality
- `styles.json`: `{id, nameKey, descKey, palette, roofKit, facadeKit, streetFurniture, landmarks[], buildingDefs[], unlock}`.
- Ship 3 styles at v1, grow to 14 (owner's suggested themes in the Build Guide: Lankan Fort Town, Kandyan Hills, Tropical Coast, Monsoon Delta, Mediterranean Harbour, Nordic Fjord, Desert Caravan, Alpine Village, Prairie Town, Garden City, Brick Industrial, Art Deco Boulevard, Neon Night City, Solar Tomorrow).
- Each style supplies every building category and level so growth never lacks a model; missing items fall back to a "neutral" style.
- Ctrl+1…9 selects pens; the current pen is shown as a chip on every catalogue panel.

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Locked style in Classic/Tough | `msg.lock.style` → "This style unlocks at {n} residents." |
| Style missing a building for a level | Not a player error: fallback to neutral; logged |

## 4. Edge cases
- Mixed styles side by side: no blending; streets take the style of the side with more frontage.
- Switching a district's style: only new buildings use it (see Rebuild now).
- Landmarks are style-specific; placing one outside its style district is allowed.

## 5. Controls & UI
Style chip on catalogue panels; Districts panel cards with a one-line description; Ctrl+1…9.

## 6. Feedback
Preview image per style; feed post "{district} is growing in {style} style."

## 7. Effects on other systems
Buildings, street furniture, landmarks, photo mode filters; no gameplay stat differences in v1 (PROPOSED: styles are cosmetic).

## 8. Game balance
Cosmetic only, so no balance impact. Exploit: none.

## 9. Game modes
Sandbox: all. Classic: 3 free at start, others unlock by milestones (PROPOSED: every 2,000 residents). Tough: same. Scenarios: fixed.

## 10. Data & saving
Saved per cell (via district) and per building (`styleId`). New styles added by migration without changing old buildings.

## 11. Undo/redo
Style selection is not an action; painting is undone via [districts](districts.md).

## 12. Performance
Each style adds ~ 40–80 models × 3 LODs; load styles lazily on first use; keep active styles ≤ 6 in memory on phones.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
Style names and descriptions translated.

## 15. Stability & errors
Failed style download: use neutral style and retry in background.

## 16. Art & assets
Per style: palette, roof/facade kits, 4–5 landmarks, street furniture, icons. Model detail bar and 3 LODs per the Build Guide. Licences in `ASSETS.md`.

## 17. Testing
- Per style (variant), Given a district with that style, When each zone type/level grows, Then a model of that style appears (no fallback).
- Given a locked style, Then `msg.lock.style`.
- Given a missing model, Then fallback is used and logged.
- Lifecycle: Locked → Unlocked → Active test.

## 18. Documentation & sign-off
Status **approved** by the owner on 2026-11-13. **Content slice built and tested 2026-11-19:** the four looks are free at the start, a later style locks at 2,000 more residents (`styles.json → ladder`), a district carries its pen and its new buildings take it, locked pens refuse with `msg.lock.style`, a missing category falls back to neutral and logs once, and Ctrl/⌘+1…9 picks a pen. 13 cases in `src/engine/styles.test.ts`. Street furniture, kerbs and plazas still wear the Phase 2.5 colours; per-style props and the 10 later looks are Phase 15 art work.

## 19. Variants

| Style (owner's themes, PROPOSED order) | Ships | Unlock (Classic) |
| --- | --- | --- |
| American Hometown (main look, added 2026-11-14) | v1 | start |
| Garden City | v1 | start |
| Lankan Fort Town | v1 | start |
| Tropical Coast | v1 | start |
| Kandyan Hills | later | 2,000 res |
| Monsoon Delta | later | 4,000 |
| Mediterranean Harbour | later | 6,000 |
| Nordic Fjord | later | 8,000 |
| Desert Caravan | later | 10,000 |
| Alpine Village | later | 12,000 |
| Prairie Town | later | 14,000 |
| Brick Industrial | later | 16,000 |
| Art Deco Boulevard | later | 18,000 |
| Neon Night City | later | 20,000 |
| Solar Tomorrow | later | 25,000 |

## 20. Lifecycle

```text
Locked ─milestone─▶ Unlocked ─chosen as pen─▶ Active in districts
```

| From | To | Condition |
| --- | --- | --- |
| Locked | Unlocked | population milestone (Classic/Tough) or always (Sandbox) |
| Unlocked | Active | painted on ≥ 1 cell |

## 21. Combinations & conversions
District style change converts future buildings; "Rebuild now" converts existing ones.

## Out of scope
Player-made styles; gameplay bonuses per style.

## Open questions
1. ~~Which 3 styles ship first~~ — approved 2026-11-13: Garden City, Lankan Fort Town, Tropical Coast.
   - Update 2026-11-14 (owner): American Hometown added and made the main look; the three above stay as extras. v1 now ships four looks at start. **Confirmed by the owner 2026-11-19: four looks free at the start**, every style added after them locks 2,000 residents further on (DECISIONS 2026-11-19 — Phase 13 #2).
2. ~~Style effect~~ — decided 2026-11-13: looks only.
3. ~~Unlock schedule~~ — decided 2026-11-13: 3 at start, one more every 2,000 residents.
