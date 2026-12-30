# Building Catalog & Upgrades

Status: approved (2026-11-19) · Phase: 13B (not built yet) · Owner sign-off: ☑ 2026-11-19 · Related: [buildings](buildings.md), [city-styles](city-styles.md), [progression](progression.md), [services](services.md)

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

### Art quality bar (owner request 2026-11-14, PROPOSED numbers)

**Goal (owner's words, summarised):** buildings must have a real 3D feel — depth, detail and charm at the level players expect from a polished city-builder — and never read as plain boxes. This is about **quality level**, not about copying any game's models: every design is our own, drawn from real-world American architecture.

**Every building must have (minimum detail):**
1. **Depth in the walls:** windows set into the wall with frames and sills; doors recessed with a step or stoop; no flat painted-on openings.
2. **Shape breaks:** at least two of porch, bay, wing, dormer, chimney, cornice, balcony, side extension or loading dock. A single box with a roof fails.
3. **Real roofs:** visible overhang and thickness; shingles, seams or parapet detail; rooftop clutter where fitting (vents, AC units, water tank, antenna).
4. **Materials that read at game distance:** clapboard lines, brick, stone, glass, metal shown by texture or geometry, plus 2–4 colours per building from the American Hometown palette.
5. **Soft edges and shading:** bevelled main edges; baked ambient occlusion (soft dark in corners and under eaves); casts and receives real-time shadows.
6. **Ground and lot:** building sits on a lot with path, lawn or paving, and small props (mailbox, fence, bins, shrubs, parked car) that belong to it.
7. **Night look:** some windows lit at night (emissive), signs and lamps glow on shops and landmarks.
8. **Variants:** at least 2 colour variants per home and shop, so streets do not repeat.

**Technical limits (PROPOSED, from [performance](performance.md)):** LOD0 ≤ 5k triangles for homes, ≤ 15k for landmarks; 3 LODs; one shared texture atlas per style where possible; glTF with Draco/meshopt and KTX2 textures. Footprint matches the catalogue size exactly; front door faces the road edge.

**How a building passes:**
1. Render a **preview sheet**: the building at the in-game camera angle (day and night), close-up and far zoom, next to its neighbours in a street.
2. Agent checks the list above and the triangle budget; anything missing is fixed first.
3. **Owner approves** each building from the sheet (✓ / change). Only approved buildings go in the game.
4. Source and licence recorded in `docs/ASSETS.md` (our code, our Blender scripts, an AI 3D generator on a plan with commercial rights, or CC0 packs).

**Production route (owner, 2026-11-14):** every building is built in code by the AI agent, for free: TypeScript + Three.js using the shared parts kit `src/models/kit.ts`, textures drawn in code. No paid AI 3D service. The 3-building test (Clapboard Family Home, Corner Diner, Hilltop Water Tank) was approved by the owner on 2026-11-14 as the quality level. Built so far (2026-11-14): those three, all four other MVP homes (approved) all four other MVP shops (approved) all five MVP offices (approved) all five MVP industry buildings (approved) all five MVP services (approved) the four remaining MVP utilities (approved; wind-turbine blades may overhang neighbouring lots, listed as `overhang`) all five MVP landmarks (approved) and all five MVP parks (approved) — all 40 MVP buildings now exist as code-built models; service vehicles carry no lettering or badges and the clinic cross is never red-on-white; shops use blank sign boards with simple emblems, never words or brands; the list and approval state live in `src/data/americanModels.json`. Detail levels are made automatically from each model (small parts dropped at 140 m and 320 m, PROPOSED distances); homes and shops have 2–3 colour versions.

## 17. Testing
- Schema test: every entry valid.
- Per category (variants), Given a card, Then it can be placed and has a thumbnail and 3 LODs.
- Given search "school", Then matching cards appear.
- Given a landmark, Then its city-wide bonus applies.
- Quality bar (per building): Given a model file, Then it has 3 LODs, LOD0 is within its triangle budget, its footprint matches the catalogue size, it has a night (emissive) material, and its owner approval is recorded; a building without approval is not loaded in release builds.

## 18. Documentation & sign-off
Status **approved 2026-11-19**. Not built: the piece moved to **Phase 13B** so the styles and districts work could be finished to the bar in one session (DECISIONS 2026-11-19 — Phase 13, `docs/phases/phase-13.md`). The 40 MVP buildings themselves already exist and are approved in `src/data/americanModels.json`; what Phase 13B adds is the searchable catalogue panel, the badge and variant rows, and the five landmark cards with their city-wide bonuses.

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

### MVP catalogue — American Hometown (approved by owner 2026-11-14)

**Rule (owner, 2026-11-14):** for the MVP, at most **5 buildings per catalogue category**, all in the American Hometown look. More buildings and the other looks come after the MVP. This replaces the launch counts in the table above for the MVP only (that table stays as the post-MVP target).

**Name check (2026-11-14):** after the owner approved the list, the names were checked against the reference game's public American catalogue (screenshots 124–127). Eleven names that matched or came close to theirs were renamed (same buildings, sizes and numbers). The owner approved the buildings; the new names are ours.

**How this list was made:** names, look notes and numbers are ours. The reference game's catalogue was used only to see which *kinds* of building each category needs; no reference screenshots, art or names were used to design them. Each building is drawn from ordinary real-world US small-town architecture. The owner approved this list (buildings, names, sizes, unlock gates) on 2026-11-14. The numbers are the approved starting values and get tuned in `balance.json` during play-testing; costs are in Coins ◉ (Classic start money is 100,000 ◉). Footprints are in cells (1 cell = 8 m). Population gates use the stage names in [progression](progression.md) (Village 100, Town 1,000, City 4,000).

Total: 40 buildings (8 categories × 5). Power lines, pipes, roads and zones are network tools, not catalogue cards, so they are not counted here.

#### Homes (residents)

| id | Name | Look | Size | Floors | Residents | Cost ◉ | Unlock |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `us-ranch-bungalow` | Ranch Bungalow | Long one-storey house, low gable roof, carport | 2×2 | 1 | 4 | 600 | start |
| `us-clapboard-home` | Clapboard Family Home | Two-storey clapboard house, front porch, shutters (look-test cottage) | 2×2 | 2 | 6 | 800 | start |
| `us-twin-house` | Side-by-Side Twin House | Two front doors under one gambrel roof (look-test family house) | 2×2 | 2 | 10 | 1,200 | Village 100 |
| `us-stacked-flats` | Stacked Flats | Narrow red-brick block, one flat per floor, back stairs | 2×3 | 3 | 24 | 2,400 | Town 1,000 |
| `us-downtown-tower` | Downtown Apartment Tower | Brick-and-stone tower with a lobby canopy and rooftop water tank | 3×3 | 12 | 120 | 9,000 | City 4,000 |

#### Shops (jobs)

| id | Name | Look | Size | Floors | Jobs | Cost ◉ | Unlock |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `us-corner-diner` | Corner Diner | Low chrome-and-red diner with long windows and a roof sign (no real brand) | 2×1 | 1 | 6 | 900 | start |
| `us-dry-goods` | Corner Dry Goods | Brick shopfront with awning and cornice (look-test shop) | 1×2 | 2 | 10 | 1,300 | start |
| `us-filling-station` | Filling Station | Canopy over two pumps and a small shop; plain colours, no fuel brand | 2×2 | 1 | 8 | 1,600 | Village 100 |
| `us-fresh-market` | Fresh Market | Wide single-storey store with a parking lot in front | 3×3 | 1 | 40 | 4,500 | Town 1,000 |
| `us-roadside-plaza` | Roadside Plaza | Row of five small shops under one flat roof, shared parking | 4×2 | 1 | 55 | 6,000 | Town 1,000 |

#### Offices (jobs)

| id | Name | Look | Size | Floors | Jobs | Cost ◉ | Unlock |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `us-main-street-office` | Main Street Office | Two-storey brick office with cornice (look-test office) | 2×2 | 2 | 20 | 2,200 | start |
| `us-savings-bank` | Savings Bank | Stone front with four columns and a clock over the door | 2×2 | 2 | 30 | 3,200 | Village 100 |
| `us-brick-midrise` | Brick Mid-Rise | Five-storey brick office with stone corners | 2×3 | 5 | 70 | 6,500 | Town 1,000 |
| `us-office-park` | Office Park Building | Low glass-and-panel block set back behind lawn and parking | 3×3 | 3 | 90 | 8,500 | Town 1,000 |
| `us-skyline-tower` | Skyline Office Tower | Tall blue-glass tower with a stepped top | 3×3 | 20 | 300 | 30,000 | City 4,000 |

#### Industry (jobs)

| id | Name | Look | Size | Floors | Jobs | Cost ◉ | Unlock |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `us-machine-shop` | Machine Shop | Barn-red board shed, gambrel roof (look-test workshop) | 2×2 | 1 | 8 | 1,000 | start |
| `us-farm-silos` | Farm Silos | Three round metal silos and a loading shed | 2×2 | — | 6 | 1,100 | start |
| `us-freight-warehouse` | Freight Warehouse | Long metal-roof warehouse with truck docks | 3×2 | 1 | 14 | 1,800 | Village 100 |
| `us-cannery` | Cannery | Brick plant with a tall chimney and a water tank on stilts | 3×3 | 2 | 45 | 5,000 | Town 1,000 |
| `us-steel-mill` | Steel Mill | Big dark sheds, two stacks, conveyor bridge; high pollution | 4×4 | 3 | 160 | 16,000 | City 4,000 |

#### Services (people served)

Five is tight for services; this picks one starter building per core service. Bigger tiers (hospital, high school, college) come after the MVP.

| id | Name | Look | Size | Serves | Cost ◉ | Unlock |
| --- | --- | --- | --- | --- | --- | --- |
| `us-town-hall` | Town Hall | White clapboard hall with a small bell cupola | 2×2 | city admin | free (one per city) | start |
| `us-engine-house` | Engine House No. 1 | Red-brick station with two big doors and a hose-drying tower | 3×2 | 6,000 | 4,500 | start |
| `us-sheriff-office` | Sheriff's Office | Low brick building with a flag pole and fenced car yard | 3×2 | 6,000 | 4,500 | start |
| `us-family-clinic` | Family Clinic | One-storey clinic with a covered drop-off | 3×2 | 5,000 | 5,000 | Village 100 |
| `us-elementary-school` | Elementary School | Long brick school with a bell, playground behind | 3×3 | 1,500 pupils | 6,000 | start |

#### Utilities

| id | Name | Look | Size | Output | Cost ◉ | Unlock |
| --- | --- | --- | --- | --- | --- | --- |
| `us-gas-power-plant` | Gas Power Plant | Square plant, two short stacks, fenced yard; some pollution | 3×3 | 40 MW | 15,000 | start |
| `us-wind-turbine` | Wind Turbine | Three-blade turbine on a white tower | 1×1 | 3 MW | 3,500 | Village 100 |
| `us-water-tank` | Hilltop Water Tank | Steel tank on four legs with a red band (same shape as the look-test landmark) | 1×1 | 10K m³/day | 3,000 | start |
| `us-sewage-plant` | Sewage Plant | Round settling tanks and a pump house; must sit by water | 3×3 | 30K m³/day | 7,000 | start |
| `us-county-landfill` | County Landfill | Fenced pit with a weigh shed | 3×3 | 80 t/day | 5,000 | start |

#### Landmarks (city-wide bonus)

| id | Name | Look | Size | Bonus (PROPOSED) | Cost ◉ | Unlock |
| --- | --- | --- | --- | --- | --- | --- |
| `us-founders-monument` | Founders' Monument | Stone column on a small lawn with benches | 1×1 | +approval, 3,000 people | 1 (starter reward) | start |
| `us-clock-dome-courthouse` | Clock Dome Courthouse | Brick courthouse with a white clock dome on a green square | 3×3 | +land value, 10,000 | 12,000 | Town 1,000 |
| `us-rail-depot` | Rail Depot | Brick station with a long platform roof and a freight shed | 4×2 | +tourism, 12,000 | 14,000 | Town 1,000 |
| `us-marquee-theater` | Marquee Theater | Main-street cinema with a lit marquee sign (our own wording only) | 2×3 | +approval, 9,000 | 11,000 | Town 1,000 |
| `us-hometown-stadium` | Hometown Stadium | Small baseball park with wooden stands and lights | 5×5 | +approval +tourism, 20,000 | 22,000 | City 4,000 |

#### Parks

| id | Name | Look | Size | Serves | Cost ◉ | Unlock |
| --- | --- | --- | --- | --- | --- | --- |
| `us-pocket-park` | Pocket Park | Lawn, two benches, one maple tree | 1×1 | 1,000 | 600 | start |
| `us-playground` | Playground | Swings, slide, sandbox, low fence | 2×2 | 2,000 | 2,000 | start |
| `us-town-green` | Town Green | Square lawn with a white bandstand and paths | 3×3 | 5,000 | 3,500 | Village 100 |
| `us-picnic-grove` | Picnic Grove | Trees, picnic tables and a grill shelter | 3×2 | 4,000 | 2,800 | Village 100 |
| `us-ball-field` | Ball Field | Sandlot diamond with a backstop and bleachers | 4×4 | 6,000 | 5,000 | Town 1,000 |

**Zone models (2026-12-28, PROPOSED, owner approval of the looks pending).** They grow on zones and have no card or price yet:
`us-gable-cottage` 1×1, `us-lane-house` 1×2, `us-brick-rowhouse` 1×1, `us-corner-walkup` 1×1, `us-garden-apartments` 2×2, `us-street-shop` 1×1,
`us-department-store` 2×2, `us-slim-office` 1×1, `us-glass-office` 2×2, `us-yard-workshop` 1×1, `us-parts-works` 2×2. Added 2026-12-28 (play-test 20k: 105): `us-boiler-house` 1×1, the small plots of heavy industry.

REVIEW: Yard decor and surfaces are not in this list; the MVP uses a small fixed set (for example bench, mailbox, hydrant, picket fence, lamp) to be listed when Phase 13 starts.
REVIEW: The water tank is both the look-test landmark and a utility here; keeping it as a utility is our recommendation, so the look test may later show the courthouse as the landmark instead.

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
1. ~~Launch counts per style?~~ — **approved 2026-11-19**: the MVP stays at 40 buildings (max 5 a category, American Hometown only) and the post-MVP counts in §19 are targets only; **no new 3D buildings arrive in Phase 13 or 13B** (each new model needs its own owner-approved preview sheet). The five landmark bonuses and the "water tank stays a utility, the courthouse is the look test" line are approved as written.
