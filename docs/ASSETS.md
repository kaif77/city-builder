# Assets

Every asset used by Terra Nova, with its source and licence. No asset may be added
without a licence that allows use in a commercial web game.

## Game-made assets (created by us)

| Asset | Where | Licence | Notes |
| --- | --- | --- | --- |
| Title-screen sky and hills | `src/styles.css` | Ours (4BEX) | Plain CSS gradients and a clip path; no image files. |
| Placement preview colours and hatching | `src/render/CityScene.tsx` | Ours (4BEX) | Colours and a canvas-drawn diagonal pattern generated in code. |
| Demo low-poly buildings, ground, water | `src/render/CityScene.tsx` | Ours (4BEX) | Three.js boxes and planes generated in code. |
| Style test street blocks (American Hometown, Garden City, Lankan Fort Town, Tropical Coast) | `src/render/styleBlock.ts` | Ours (4BEX) | Original low-poly boxes, prisms, cones and cylinders generated in code from `src/data/styles.json`; no downloaded models or textures. |
| Style palettes, roof/facade kits, furniture and landmarks | `src/data/styles.json` | Ours (4BEX) | Our own colour and shape choices; no reference art or names copied. |
| UI layout and styling | `src/styles.css` | Ours (4BEX) | Original warm-paper palette; not copied from any game. |
| Building card thumbnails (12 PNGs) | `public/thumbs/us-*.png`, made by `scripts/gen-thumbs.mjs` | Ours (4BEX) | Small day-time renders baked once from our own approved American Hometown models (`src/models/american/**`) through `model-preview.html`; no third-party art. Regenerate with `node scripts/gen-thumbs.mjs`. |
| Utility card thumbnails (17 PNGs) | `public/thumbs/<cardId>.png`, made by `scripts/gen-thumbs.mjs` and `src/tools/utilityThumbGen.ts` / `utility-thumb-gen.html` | Ours (4BEX) | Small renders of the game's own procedural utility art (`src/render/utilityMesh.ts`), so the picture matches the plant that gets placed; no third-party art. |
| Service card thumbnails (27 PNGs) | `public/thumbs/<cardId>.png`, made by `scripts/gen-thumbs.mjs` and `src/tools/serviceThumbGen.ts` / `service-thumb-gen.html` | Ours (4BEX) | Small renders of the game's own procedural service art (`src/render/serviceMesh.ts`), so each Services card shows the building that gets placed; no third-party art. |
| All player-facing wording | `src/i18n/locales/*.json` | Ours (4BEX) | English, Sinhala and Tamil keys written for this game. |
| Terrain ground, water, map-edge walls | `src/render/terrainMesh.ts`, `src/render/CityScene.tsx` | Ours (4BEX) | Height-grid meshes and colours generated in code from `terrain.json`; water ripple/foam is our own shader tweak. No textures. |
| Low-poly trees | `src/render/CityScene.tsx` | Ours (4BEX) | Cylinder trunk with cone or faceted-ball crown, generated in code. |
| Map scenery buildings (Fishing Shed, Stone Barn, Tea Drying Hut, …) | `src/render/CityScene.tsx`, `src/data/maps.json` | Ours (4BEX) | Simple boxes with pyramid roofs; names and colours are our own. Not the American Hometown models. |
| Four maps (Green Valley, Tea Slopes, Coral Bay, Twin Lakes) | `src/data/maps.json`, `src/engine/mapGen.ts` | Ours (4BEX) | Procedurally generated from our own seeds and shape rules; no reference map data. |
| Map thumbnails | `src/ui/mapThumbnail.ts` | Ours (4BEX) | Drawn at runtime on a canvas from the generated land. |
| Terrain tool and tag glyphs | `src/ui/TerrainPanel.tsx`, `src/ui/NewCityWizard.tsx` | Ours (4BEX) | Plain Unicode symbols (▲ ▼ ≈ ◉ …), no icon set copied. |

| Roundabout carriageway ring, arm trimming | `src/render/roadMesh.ts` | Ours (4BEX) | Flat annulus generated in code, coloured by the roads that meet there; arms stop at the outer edge. |
| Centre islands: grass, tree, fountain | `src/render/roadMesh.ts`, `src/data/junctions.json` | Ours (4BEX) | Our own low-poly shapes: a flat disc; a trunk cone with a faceted crown; a stone rim, a water disc and a small jet. Colours are our own; no textures. |
| Crosswalk paint | `src/render/roadMesh.ts`, `src/data/junctions.json` | Ours (4BEX) | Flat stripes drawn from data (start, stripe width, gap, count, colour); no image files. |
| Roundabout tool glyph | `src/ui/RoadPanel.tsx` | Ours (4BEX) | Plain shapes drawn in the SVG: a ring, an island dot and four arm stubs; no icon set. |

| Bridge deck, railings, piers | `src/render/roadMesh.ts`, `src/data/structures.json` | Ours (4BEX) | A level deck with 24 m ramps to both banks, a low railing wall on each edge and a pier every 24 m under a viaduct; flat-shaded boxes and quads generated in code. Sizes from the `art` block; no textures. |
| Tunnel portals and mouths | `src/render/roadMesh.ts`, `src/data/structures.json` | Ours (4BEX) | A frame of two pillars and a lintel at each tunnel end, with the deck rising to the surface over its last 24 m so the entrance is visible. Our own shapes and colours; no textures. |
| Deck fascia, arch ribs, pylons and cables (F-2.4) | `src/render/roadMesh.ts`, `src/data/structures.json` | Ours (4BEX) | A fascia beam under each deck edge; two arch ribs springing from the water with spandrel posts; two pylons with fanning cables on the longest spans. Plain beams and quads generated in code; sizes from the `art` block; no textures. |
| Street lamps, kerbs, lane paint, bay ticks and the dead-end turning head (F-2.5; head reshaped 2026-11-16) | `src/render/roadMesh.ts`, `src/render/roadLook.ts`, `src/data/roads.json` (`look`, `turning`) | Ours (4BEX) | Our own flat-shaded shapes made in code: a lamp post with an arm and a head, a low kerb band with a wall, painted lines and bay ticks, and a dead-end head — a pad that flares out from the road, with a stone paving apron, a dark edge line, a kerb band with an inner wall and a face down to the grass. Colours and sizes are our own data values; no textures, models or icon sets. |
| Pier caps and footings, portal mouth and wing walls (F-2.4) | `src/render/roadMesh.ts`, `src/data/structures.json` | Ours (4BEX) | A wider cap under the deck and a footing at the ground on every pier; a dark mouth face inside each portal frame and two wing walls splaying to the ground. Our own colours and shapes; no textures. |

No third-party art, sprites, UI kits, sounds or fonts are included yet.
The research screenshots in `/screenshots` are **not shipped** and are git-ignored.

## Fonts

| Font | Source | Licence | Notes |
| --- | --- | --- | --- |
| System UI stack (Trebuchet MS, Segoe UI, system-ui) | Operating system | Not bundled | Chosen for Sinhala and Tamil glyph coverage on the owner's devices. |
| Noto Sans Sinhala / Noto Sans Tamil | Not included yet | SIL Open Font License (planned) | Add as self-hosted files in the post-MVP language step (English only until then) and log the exact files here when added. |

If a device cannot render a Sinhala or Tamil glyph, the browser falls back to its
own font; no download is required for Phase 0.

## Software libraries (code, not assets)

| Library | Licence | Used for |
| --- | --- | --- |
| React / React DOM | MIT | UI |
| Three.js | MIT | 3D scene |
| i18next / react-i18next | MIT | translation loader |
| Vite | MIT | build and dev server |
| TypeScript | Apache-2.0 | language and type checks |
| Vitest | MIT | unit tests |
| Playwright | Apache-2.0 | browser tests |

## Rules for future phases

1. Record every new model, texture, icon, font and sound here with source and licence.
2. Prefer assets we make ourselves or CC0/commercial-use packs.
3. Never download, scrape or reuse files from another game.
4. The reference screenshots stay private and are never published or shipped.

## Building models (twelve in the game at a card's default size since P-3.7; the rest await Phase 13)

| Asset | Where | Source | Licence | Notes |
| --- | --- | --- | --- | --- |
| American Hometown buildings: all 40 MVP buildings (homes, shops, offices, industry, services, utilities, landmarks, parks) (status per model in `src/data/americanModels.json`) | `src/models/american/*.ts`, parts kit `src/models/kit.ts`, list `src/data/americanModels.json` | Built in code by the AI agent (Three.js geometry) | Ours (4BEX) | No downloaded models or images. Textures (wood boards, shingles, brick, concrete, checker floor, painted steel, gravel, chain-link, brick facades with window grids, glass curtain walls, corrugated metal, board-and-batten, and lit-window glow maps) are drawn in code on a canvas. The generic parked car, bins, street lamp, trees, pumps, carts, trucks, pickups, oil drums, smoke puffs, fire engine, patrol car, ambulance, school bus, playground, locomotive, coach, park furniture (benches, picnic tables, grills, bandstand) and blank sign boards (no text, no brands, no badges) are ours too. |
| Card models, batch 1 (2026-11-19): Reedline Library, Founders' Quad University, Mercy Ridge Hospital, Precinct Headquarters (owner-approved 2026-11-19) | `src/models/american/{reedLibrary,quadHall,countyHospital,precinctHeadquarters}.ts`, mapped in `src/data/cardModels.json`, thumbs in `public/thumbs/` | Built in code by the AI agent (Three.js, parts kit `kit.ts`) | Ours (4BEX) | Same code-drawn textures as the 40 MVP models; no downloads. The hospital uses a blue accent and never a red cross; no text, logos or badges. |
| Card models, batch 2 (2026-11-19): Central Fire Command, Rest Hill Cemetery, Quiet Grove Crematorium, Painted Pony Carousel (owner-approved 2026-11-19) | `src/models/american/{fireCommand,restHillCemetery,quietGroveCrematorium,paintedPonyCarousel}.ts`, mapped in `src/data/cardModels.json` | Built in code by the AI agent (Three.js, parts kit `kit.ts`) | Ours (4BEX) | No downloads. Cemetery stones carry no names or religious symbols; crematorium shows no smoke; carousel roof is twelve coloured cone slices (no texture). |
| Card models, batches 3–7 (2026-11-19, all owner-approved the same day): Willow Bend Petting Farm, Harvest Square Seasonal Market, Sunfield Solar Farm, Iron Ridge Coal Plant, Stillwater Hydro Dam, Gridline Substation, Springhead Artesian Well, Riverbank Water Intake, Clearwell Waterworks, Mill Creek Outfall, Neighbourhood Treatment Works, Lagoon Treatment Ponds, Second Life Recycling Centre, Cinder Hill Waste-to-Energy Plant, Ironstone Ore Mine, Prairie Oil Well, Timberline Forestry Plot, Plowland Farm Fields, Cedar Creek Sawmill, Harbor Point Refinery, Anvil Steel Works | `src/models/american/{willowBendFarm,harvestMarket,sunfieldSolarFarm,ironRidgeCoalPlant,stillwaterDam,gridlineSubstation,springheadWell,riverbankIntake,clearwellWaterworks,headwallOutfall,neighbourhoodTreatment,lagoonPonds,secondLifeRecycling,cinderHillIncinerator,ironRidgeMine,prairieOilWell,timberlinePlot,plowlandFarm,cedarCreekSawmill,harborPointRefinery,anvilSteelWorks}.ts`; mapped in `src/data/cardModels.json` (services, parks, utilities) and `src/data/placedBuildings.json` (industry) | Built in code by the AI agent (Three.js, parts kit `kit.ts`) | Ours (4BEX) | No downloads. No text, logos, badges or symbols on any of them. |
| Utility art (P-4.2 … P-4.4): wind turbine, solar farm, coal plant, gas plant, hydro dam, substation, water tower, artesian well, water intake, waterworks, sewage outfall, small treatment plant, treatment ponds, sewage treatment plant, landfill, recycling centre, incinerator, power-line pylons, and the red "no supply" badge | `src/render/utilityMesh.ts` | Built in code by the AI agent (Three.js box and cylinder geometry, no textures) | Ours (4BEX) | Flat colours in one merged vertex-coloured buffer, like the Phase 3 placeholder building art. No downloaded files. Phase 13 replaces them with the model set. |
| Models in the city (P-3.7) | `src/render/buildingModels.ts` (bake adapter), `src/data/placedBuildings.json` (`cardModels`) | Ours (4BEX) | Ours (4BEX) | The twelve models above, drawn in game at their card's default size through a read-only bake into the merged vertex-coloured buffer. No new art: no downloaded files, and the models are only read, never edited. Flat colours only until the Phase 13 atlas. |

## Phase 11 vehicles (procedural, ours)

| Asset | Where | Licence | Notes |
| --- | --- | --- | --- |
| Car, van, truck, bus, police car, fire engine, ambulance, garbage truck and hearse bodies | `src/render/CityScene.tsx` (`vehicleBodyGeo`, `vehicleCabinGeo`) | Ours (4BEX) | Two shared instanced boxes scaled and coloured from `src/data/traffic.json`; every shape and colour is our own data. No model files, no third-party art. Detailed three-LOD models are planned for Phase 13. |
| Bus line colours | `src/data/transit.json` (`colors`) | Ours (4BEX) | Eight hex colours chosen for this game. |

## Phase 13 (2026-11-19) — no new assets

The styles and districts pieces added **no art files**. Every colour a district or a style shows is read from
`src/data/districts.json` and `src/data/styles.json` (our own palettes), and both overlays
(`src/render/districtMesh.ts`, the style palette path in `src/render/buildingMesh.ts`) are drawn in code
from those numbers. No image, model, sound or font was downloaded, traced or copied.

## Phase 13B (2026-11-19) — code-drawn props, surfaces and landmarks

**No art file was added and none was downloaded, traced or copied.** Every new shape is our own
geometry built at runtime from the numbers in the data files, so there is nothing to licence:

| Asset | Where | Licence | Notes |
| --- | --- | --- | --- |
| 32 yard props (bench, hedge, fountain, lamp post, swing, market stall…) | `src/render/decorMesh.ts` | Ours (4BEX) | One merged mesh of boxes and cylinders; each prop's height and colour come from `src/data/decor.json`, its price too. No model files. |
| 8 surface materials × 3 colours | `src/render/surfaceMesh.ts`, `src/data/surfaces.json` | Ours (4BEX) | Flat quads a cell, coloured from our own hex palette. No texture files. |
| 5 landmarks (monument, courthouse, depot, theater, stadium) | `src/render/landmarkMesh.ts` | Ours (4BEX) | Own simple buildings chosen by each card's `form` in `src/data/landmarks.json`; no new model files and no lettering on any sign. |
| District name labels | `src/render/districtLabels.ts` + `CityScene.tsx` | Ours (4BEX) | Canvas-drawn text using the system font, in the district's own colour. No font file is shipped. |

The approved American Hometown models (`src/data/americanModels.json`, approved 2026-11-14) were **not**
replaced or altered by this phase. Building thumbnails under `public/thumbs/` stay the ones the earlier
phase baked from those models.
| Landmark cards wired to their models (2026-11-20): Founders' Monument, Clock Dome Courthouse, Rail Depot, Marquee Theater (Hometown Stadium was already mapped) | `src/data/cardModels.json`, `src/render/landmarkMesh.ts`, thumbs `public/thumbs/{monument,courthouse,depot,theater}.png` | Models approved 2026-11-14 (already listed above); thumbnails baked from them by `scripts/gen-thumbs.mjs` | Ours (4BEX) | No new art; the old box shapes stay in `landmarkMesh.ts` only as a fallback. |
