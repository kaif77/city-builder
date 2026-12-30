# Districts

Status: approved (2026-11-19) · Phase: 13 (built 2026-11-19, Phase 13 slice) · Owner sign-off: ☑ 2026-11-19 · Related: [city-styles](city-styles.md), [policies](policies.md), [budget-taxes](budget-taxes.md), [buildings](buildings.md)

## 1. Purpose
Districts are named areas the player paints. Each district can have its own style pen, tax rates, policies and a heritage status, so neighbourhoods feel different and can be managed separately.

## 2. Core functionality
- District brush paints cells (size S/M/L). Each district: name (1–24 chars), colour, style pen, tax overrides, policies, heritage flag.
- Unpainted cells belong to "City" (default district) with the map-chosen style ("pale tiles").
- "Rebuild now" option: re-skins existing buildings to the district's style over 7 days (cost 10 % of building value, PROPOSED).
- **Two kinds of district tools** (as seen in research): a **style brush** (paints the style pen onto cells) and a **named district** made by **outlining a block** and giving it a name, which then shows on the map. Taxes, policies and heritage apply to named districts.
- Heritage district: from an old building's inspector ("Historic district…") the game asks the player to outline the block and name it, then declare it historic; buildings inside cannot be bulldozed or replaced; +5 % land value (PROPOSED).
- **District manager** (unlocks at 6,000 residents, Region → Manager): hand a finished named district to an automatic manager who buys extra power and water from neighbours when short, keeps its services funded and handles complaints, for a monthly fee (PROPOSED 2 % of the district's taxes). The player can take the district back at any time.
- **Pause growth (2026-12-28, play-test 92):** a switch for each district. No new building starts, none climbs a level or is rebuilt; what is going up is finished. Saved with the district; older saves have it off.
- **Built 2026-12-29 (unreviewed):** a district with 200 residents or more has its own wishes. See [city-decisions.md](city-decisions.md) §2b.
- Max districts: `districts.max` = 64.
- Names shown on the map (toggle "hide names").

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Empty name | `msg.districts.nameEmpty` → "Give the district a name." |
| Name > 24 chars | `msg.districts.nameLong` → "District names are 24 letters max." |
| More than 64 districts | `msg.districts.tooMany` → "You've reached 64 districts." |
| Locked style | `msg.lock.style` → "This style isn't unlocked yet." |
| Heritage on a building younger than 30 years | `msg.districts.tooYoung` → "Only buildings 30+ years old can start a historic district." |
| Rebuild without money | `msg.money.notEnough` |

## 4. Edge cases
- Painting over another district moves cells; empty districts are deleted after confirmation.
- Bulldozing in a heritage district: blocked with `msg.place.protected`.
- Disaster in a heritage district: ruins can be rebuilt "as before" at 50 % cost.
- District split in two by painting: stays one district with two parts.

## 5. Controls & UI
More → Districts (key `X`); style cards; brush size; colour picker; rename by clicking the name; Ctrl+1…9 quick-select pens; district panel lists all with population, taxes, policies.

## 6. Feedback
Coloured overlay while the tool is active; names float over the map; feed post when a district reaches milestones.

## 7. Effects on other systems
Style of new buildings; per-district taxes and policies; land value (heritage); stats per district in city info.

## 8. Game balance
Per-district tax lets players fine-tune; exploit: tiny 0 % tax districts around rich homes → per-district rate change limited to ±5 points from the city rate (PROPOSED).

## 9. Game modes
Sandbox: all styles. Classic/Tough: free styles + unlocked ones. Scenarios: may fix styles.

## 10. Data & saving
`districts[{id,name,color,styleId,taxOverrides,policies[],heritage:bool}]`, `districtMap: Uint16Array size²`.

## 11. Undo/redo
Paint strokes, renames, colour and style changes are undoable. Heritage designation undo allowed within the same day.

## 12. Performance
Overlay as one texture; names as sprites limited to 64.

## 13. Platforms & inputs
Mouse, touch, keyboard for pens.

## 14. Languages & accessibility
District colours paired with label text; colour-blind palette option.

## 15. Stability & errors
Corrupt district map → reset to City with a warning; buildings unaffected.

## 16. Art & assets
Style icons; heritage plaque prop.

## 17. Testing
- Given a painted district with style X, When homes grow, Then they use style X.
- Validation rows each have a test (empty name, long name, 65th district, locked style, young heritage, money).
- Given heritage, When bulldoze, Then `msg.place.protected`.
- Given rebuild now, Then buildings re-skin over 7 days and cost is charged.
- Per variant and lifecycle transition, one test.
- Given Historic District on an old building, Then the outline tool opens; Given a named outline, Then "declare historic" becomes available.
- Given 5,999 residents, Then District manager is locked ("Unlocks at 6,000 residents"); Given 6,000 and a named district handed over, Then shortages in that district are bought automatically and the fee is charged.

## 18. Documentation & sign-off
Status **approved** 2026-11-19 and **built** for the Phase 13 slice the same day (`src/engine/districts.ts`, `src/engine/heritage.ts`, `DistrictsPanel.tsx`, save v22). The district manager (§2, 6,000 residents, 2 % fee) is designed but **not built**: it moves to Phase 13B with its own session (DECISIONS 2026-11-19 — Phase 13 #6). The three district policy rows are stored and switchable, but their effects wait for their systems (#7).

## 19. Variants

| District kind | Can set style | Taxes | Policies | Protection |
| --- | --- | --- | --- | --- |
| City (default) | map-chosen | city rate | city-wide | none |
| Normal district | yes | ±5 points | yes | none |
| Heritage district | yes (locked to era style) | ±5 points | yes | no bulldoze/replace |

## 20. Lifecycle

```text
None ─paint─▶ Active ─designate heritage─▶ Heritage ─revoke─▶ Active
Active ─all cells repainted─▶ Empty ─confirm─▶ Deleted
```

| From | To | Condition | Blocked by |
| --- | --- | --- | --- |
| None | Active | first cell painted | limit 64 |
| Active | Heritage | old building chosen | building age < 30 |
| Heritage | Active | revoke (approval −3) | — |
| Active | Deleted | no cells left + confirm | — |

## 21. Combinations & conversions
Two districts merge if renamed to the same name (confirmation). Style change on a district converts future buildings; existing ones only via Rebuild now.

## Out of scope
District-specific budgets for services.

## Open questions
1. ~~Per-district tax limit ±5 points?~~ — **approved 2026-11-19**, built (`districts.json → taxRangePoints`, `setDistrictTax`, `effectiveTaxRate`).
2. ~~Heritage +5 % land value and 30-year rule?~~ — **approved 2026-11-19**, built (`heritage.ts`, `buildingAgeYears`, `heritageFactorAt`).
3. ~~District manager in v1? Fee 2 % of district taxes (PROPOSED)?~~ — **design approved, build deferred to Phase 13B** (DECISIONS 2026-11-19 — Phase 13 #6). `districts.json → manager` holds the numbers with `built: false`.
