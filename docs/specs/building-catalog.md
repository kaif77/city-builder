# Building Catalog & Upgrades

Status: draft · Phase: 13 · Owner sign-off: ☐ · Related: [buildings](buildings.md), [city-styles](city-styles.md), [progression](progression.md), [services](services.md)

## 1. Purpose
The catalogue is every placeable thing, stored as data so content can grow without code changes. It includes landmarks with city-wide bonuses and service extensions.

## 2. Core functionality
- `buildings.json` entries per the schema in the Agent Build Spec (id, category, nameKey, style, footprint, floors, cost, upkeep, capacity, reach, needs, unlock, variants, landValue, tags).
- Target per style at launch: ~44 homes, ~43 shops, ~13 offices, ~22 industry, ~18 services, ~16 utilities, ~20 landmarks (sized from research; our own designs). Overall ≥ 150 at launch, growing to 600+.
- Searchable panel (key `/`): by name, category, tag; filters Stretchable / Ready-made / Auto.
- Landmarks: city-wide bonus (approval, tourism, land value) listed per card.
- Upgrades: service Equip levels; landmark upgrades.

## 3. Validation
Locked card: `msg.lock.*`. JSON schema test fails the build on any invalid entry (developer validation).

## 4. Edge cases
Duplicate ids rejected by the schema test. Card for a missing model: hidden in release.

## 5. Controls & UI
Category panels with tabs, search box, card tooltip (size, cost, capacity, variants).

## 6. Feedback
"New" badge on freshly unlocked cards.

## 7. Effects on other systems
All placement features.

## 8. Game balance
Price-per-capacity curves per category (Catalog Data file gives scale); exploit review per new item.

## 9. Game modes
Sandbox all; others per unlocks.

## 10. Data & saving
Saves reference `defId`; removed defs migrate to a neutral replacement.

## 11. Undo/redo
Per placement (see [buildings](buildings.md)).

## 12. Performance
Catalogue loaded lazily per style; search index built once.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
All names via i18n; search works in the active language.

## 15. Stability & errors
Schema validated in CI and on load.

## 16. Art & assets
Every card has a thumbnail; models meet the detail bar; 3 LODs; licence per asset in `ASSETS.md`.

## 17. Testing
- Schema test: every entry valid.
- Per category (variants), Given a card, Then it can be placed and has a thumbnail and 3 LODs.
- Given search "school", Then matching cards appear.
- Given a landmark, Then its city-wide bonus applies.

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐.

## 19. Variants

| Category | Launch count per style (PROPOSED) |
| --- | --- |
| Homes | 20 (grow to 44) |
| Shops | 20 (to 43) |
| Offices | 8 (to 13) |
| Industry | 12 (to 22) |
| Services | 18 |
| Utilities | 16 |
| Landmarks | 5 (to 20) |
| Parks/decor | 30 |

## 20. Lifecycle
Card: Locked → Unlocked (New) → Seen.

| From | To | Condition |
| --- | --- | --- |
| Locked | Unlocked | unlock met |
| Unlocked | Seen | panel opened |

## 21. Combinations & conversions
Equip upgrades convert services to larger capacity; landmark upgrades add bonus tiers.

## Out of scope
Player-made buildings (asset editor).

## Open questions
1. Launch counts per style?
