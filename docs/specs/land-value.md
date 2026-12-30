# Land Value

Status: approved (owner, 2026-11-18, as written) · Phase: 7 · Owner sign-off: ☑ 2026-11-18 · Related: [buildings](buildings.md), [pollution](pollution.md), [parks](parks.md), [services](services.md)

**Approved 2026-11-18:** the owner approved this spec as written, which also approves every answer below marked PROPOSED. Every cross-reference was checked against the code and docs on 2026-11-18 and the wrong ones were corrected (DECISIONS 2026-11-18 — Phase 7 approved).

## 1. Purpose
Land value shows how desirable each area is. Higher value lets buildings level up and attracts richer residents who pay more tax.

## 2. Core functionality
- Per-cell value 0–100 (bands: modest 0–39, middle 40–69, upscale 70–85, elite 86–100 — PROPOSED, the §19 table's boundaries, so 70 and 85 each sit in exactly one band) recomputed daily.
- Pluses: parks, landmarks, water views, service coverage, transit stops, heritage, decorations (small).
- **Very well served (2026-12-28, play-test 129):** police, health care, a school and a park together give 21 more, on top of the cap, away from water only (`landValue.wellServed`). Level 4 can be reached without a river; level 5 stays special.
- Minuses: air/ground/noise pollution, garbage piles, crime, highways within 32 m, abandoned buildings.
- Contributions use falloff radii in a **new** `balance.json → landValue` block (Phase 7; nothing reads it yet). The numbers that already exist: each park card's own land value (`parks.md` §19), `balance.json → parks.landValueCap` (12), `parks.memorialBonus` (2.5) and `deathcare.landValue` (cemetery −5, memorial park +5).

## 3. Validation
Not applicable - computed value, no player input.

## 4. Edge cases
Cap stacked bonuses at +40; a lake bonus applies to cells within 64 m only; map edges treated as neutral. A park's contribution to one cell is itself capped at +12 (PROPOSED — `balance.json → parks.landValueCap`, see the conflicts section).

## 5. Controls & UI
Land Value layer (modest → upscale → elite); inspector shows the building's band.

## 6. Feedback
Layer colours; feed "Prices are rising in {district}." REVIEW: `{district}` does not exist until Phase 13 (`districts.md`); Phase 7 posts the sentence without a district name.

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
- Given a home a park covers (its card's walking reach, `parks.md` §19), Then the cell rises by the park's card value; Given a home the park does not cover, Then it does not rise (PROPOSED: one radius, the park's own reach, not 200 m).
- Given a memorial park, Then the cell rises by 2.5 once, with no separate cemetery −5 and no added +5.
- Given a highway within 32 m, Then value drops.
- Given stacked bonuses above +40, Then capped.
- Per band (variants), Given value in band, Then the building's wealth band matches.

## 18. Documentation & sign-off
Status approved 2026-11-18 (owner, as written). Owner sign-off ☑ 2026-11-18.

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
   - **Recommended (PROPOSED, 2026-11-18): yes, with the §2 wording brought in line with the §19 table** (modest 0–39, middle 40–69, upscale 70–85, elite 86–100) and the max-home-level column kept: 2 / 3 / 4 / 5.

## Conflicts with the Phase 6 build and their recommended answers (PROPOSED, 2026-11-18)

- **The land-value scale: card land values are grid points, directly.** A park card's `landValue` (3, 5, …) is added to the cells it covers, and 0–100 with the +40 stack cap is the whole ladder — no rescaling from Phase 6's 12-point per-building bonus. The one thing that carries over is the park-side cap: **park sources never add more than +12 to a single cell** (the Phase 6 number, now a cap inside the grid instead of a cap on a building's total). So one park gives its card value, three covering parks give 12, not 15.
- **The park radius: one law, the park's own coverage.** The 200 m of §17 is dropped; a park's points land on the buildings it already covers, by its card's walking reach along the streets (300 m for a pocket park). This keeps the rule already in DECISIONS 2026-11-17 — P-6.4 crime #3 ("one law for who a park helps": crime, approval through land value and this grid all read the same coverage). Trees and fields keep their **32 m** decoration radius (`balance.json → parks.decorRadiusMeters`, DECISIONS 2026-11-18 — P-6.9 #3): they are decorations that cover nobody (`parks.md` §19 gives them no "Serves" value), not parks.
- **Memorial parks: one contribution of 2.5.** A closed cemetery adds its park bonus (2.5) and **not** the cemetery's −5 on top, and the deathcare +5 is not added again in the grid — it is the same effect, scaled down (owner decision 2026-11-18, recorded in DECISIONS 2026-11-18 — P-6.9 #4: "a memorial park gives 2.5, not a park's 5"). The spec cannot hold +5 plus 2.5 without crediting the same park role twice. The data homes are `balance.json → parks.memorialBonus` (2.5) and `balance.json → deathcare.landValue.memorialPark` (the +5 it replaces; `deathcare.md` §4 and §21).
- **Parks and approval: the gap closes here, once.** `parks.md` §7 asks for approval through land value and P-6.9 deliberately left it out (DECISIONS 2026-11-18 — P-6.9 #8, "Parks do not affect approval yet"). Phase 7 adds land value to demand and to levels, and approval reads that one number; no second park term is added to approval.
