# Land Value

Status: draft · Phase: 7 · Owner sign-off: ☐ · Related: [buildings](buildings.md), [pollution](pollution.md), [parks](parks.md), [services](services.md)

## 1. Purpose
Land value shows how desirable each area is. Higher value lets buildings level up and attracts richer residents who pay more tax.

## 2. Core functionality
- Per-cell value 0–100 (bands: modest < 40, middle 40–70, upscale 70–85, elite > 85) recomputed daily.
- Pluses: parks, landmarks, water views, service coverage, transit stops, heritage, decorations (small).
- Minuses: air/ground/noise pollution, garbage piles, crime, highways within 32 m, abandoned buildings.
- Contributions use falloff radii in `balance.json → landValue.*`.

## 3. Validation
Not applicable - computed value, no player input.

## 4. Edge cases
Cap stacked bonuses at +40; a lake bonus applies to cells within 64 m only; map edges treated as neutral.

## 5. Controls & UI
Land Value layer (modest → upscale → elite); inspector shows the building's band.

## 6. Feedback
Layer colours; feed "Prices are rising in {district}."

## 7. Effects on other systems
Building levels, wealth band, tax income, demand.

## 8. Game balance
Exploit: decorations spam → decoration bonus capped at +5 per cell.

## 9. Game modes
Same in all.

## 10. Data & saving
Not saved (recomputed); cached `Uint8Array` at runtime.

## 11. Undo/redo
Not applicable - derived value.

## 12. Performance
Daily recompute in worker, blurred grid, ≤ 15 ms on 384 once per game day.

## 13. Platforms & inputs
Read-only.

## 14. Languages & accessibility
Layer uses a colour-blind-safe ramp with labels.

## 15. Stability & errors
On failure keep yesterday's grid.

## 16. Art & assets
Layer ramp only.

## 17. Testing
- Given a park within 200 m, Then value rises by the configured amount.
- Given a highway within 32 m, Then value drops.
- Given stacked bonuses above +40, Then capped.
- Per band (variants), Given value in band, Then the building's wealth band matches.

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐.

## 19. Variants

| Band | Range | Wealth | Max home level |
| --- | --- | --- | --- |
| Modest | 0–39 | modest | 2 |
| Middle | 40–69 | middle | 3 |
| Upscale | 70–85 | middle/well-off | 4 |
| Elite | 86–100 | well-off | 5 |

## 20. Lifecycle
Not applicable - a continuous value, not an object with states.

## 21. Combinations & conversions
Not applicable - no types to combine.

## Out of scope
Property sale prices, rent.

## Open questions
1. Band thresholds OK?
