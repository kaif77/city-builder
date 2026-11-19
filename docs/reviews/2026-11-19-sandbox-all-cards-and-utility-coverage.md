# Sandbox sweep of every building card, asset gaps, and a utility-coverage recommendation — 2026-11-19

## 1. What was played

A Sandbox city (Green Valley, high quality, 1440×900). One street, then **all 65 build cards** armed one after
another (21 placed buildings, 27 services/parks, 17 utilities): hover, read the pill, click, check the world count,
screenshot, undo. No console errors in the whole run.

**57 of 65 placed.** The 8 that did not were refused with a reason (the rules, not bugs):

| Card | Reason shown |
| --- | --- |
| Forestry plot, Ore mine, Oil well | "No … here. Check the resources layer." They only go on their own resource |
| Hydro dam | "Hydro plants need a river or a dam site." |
| Water intake, Waterworks | "Water intakes must touch a river or lake." |
| Sewage outfall | "Outfalls must drain into a river or lake." |
| Solar farm | "Too steep to build here." (4×4 on a slope) |

**One real bug found and fixed:** the resource refusal printed the raw key — *"No industry.resource.forest here."*
`translateVars` in `GameScreen.tsx` did not translate the `resource` variable. It now does ("No forest here.").

Note: a placed building first shows as a scaffold pen for a few game days; the finished model only appears after
construction (skip days with the developer panel, Ctrl+Shift+D).

## 2. Asset design: which cards have a real model and which do not

"Model" = one of the 40 approved American Hometown models. "Box" = our own simple coloured boxes (placeholder).

| Group | Cards | Look today |
| --- | --- | --- |
| Homes, shops, offices (9) | cottage, townhouse, apartments, corner shop, shopping row, department store, studio, office block, office tower | **Model** — each has its own |
| Industry (11) | workshop, farm fields, forestry plot, ore mine, oil well → **all the same Machine Shop**; factory, food plant, sawmill, steel works, refinery, general factory, large plant → **all the same Freight Warehouse / one steel mill** | **Model, but reused**: an ore mine, an oil well and a farm look identical. Needs 5–8 distinct models |
| Education | kindergarten, primary, high school (one Elementary School model, only the size differs); **library, university** | model / **box** |
| Health | clinic, medical centre (Family Clinic); **hospital** | model / **box** |
| Police | post, station (Sheriff Office); **police HQ** | model / **box** |
| Fire | volunteer house, station (Engine House); **fire HQ** | model / **box** |
| Death care | **cemetery, crematorium** | **box** (green slab with dots) |
| Parks | pocket park, park, town square, playground, sports court, stadium | **Model** |
| Parks | **carousel, petting farm, seasonal market, tree, field** | **box** |
| Power | wind turbine, gas plant | **Model** |
| Power | **solar farm, coal plant, hydro dam, substation** | **box** |
| Water | water tower | **Model** |
| Water | **artesian well, water intake, waterworks** | **box** |
| Sewage | sewage plant | **Model** |
| Sewage | **sewage outfall, small treatment plant, treatment ponds** | **box** |
| Garbage | landfill | **Model** |
| Garbage | **recycling centre, incinerator** | **box** |
| Landmarks / Yard / Surfaces | (Phase 13B in progress) | landmarks have approved models; Yard and Surfaces are not built yet |

**Counts:** 20 service/park/utility cards use models; **27 cards are still boxes**, and **11 industry cards reuse
two models**. Needed new models (each needs your preview-sheet approval, per `AGENTS.md`): library, university,
hospital, police HQ, fire HQ, cemetery, crematorium, carousel, petting farm, seasonal market, solar farm, coal
plant, hydro dam, substation, artesian well, water intake, waterworks, outfall, small treatment, treatment ponds,
recycling centre, incinerator (22), plus 5–8 industry variants.

## 3. Utilities: what the player sees today and what is missing

How the rules work (from `src/engine/utilities.ts` and `docs/specs/power.md`, `water.md`): a plant covers a
**circle** of tiles; the supply then **travels along roads** (power also along power lines). A building is served
if it is inside a circle or a road next to it is connected to a source. When a source is short, the buildings
farthest from it lose supply first. Power and water **both** switch a building off; **sewage** only starts a
14-day clock; garbage never blocks. A utility never blocks a build.

What the HUD shows: **"NO UTILITY  N"** — one number: buildings missing *any* of power, water or sewage.

Problems with that, as a player:

1. It does not say **which** utility is missing, nor in what order to fix them (the engine knows
   `missing.power / water / sewage` separately and throws it away at the HUD).
2. It is not clickable; the six map layers exist (More → Layers) but nothing points a player to them.
3. A building's inspector says nothing about its own power/water/sewage.
4. A plant's inspector does not say how much it makes, how much is used, or how many buildings it serves.
5. Coverage is only visible as a ground tint in the Layers panel. It is a **circle** picture, but supply actually
   follows **roads**, so a tinted circle can mislead ("covered" ground with no connecting road is not served).

## 4. Recommendation (my suggestion, in the order I would build it)

**R1. Make the counter a checklist (small).** Click "No utility" to open a four-row card in the right order:

1. **Power** — 3 buildings without
2. **Water** — 3 buildings without
3. **Sewage** — 0 (safe for now)
4. **Garbage** — optional

Each row shows a tick or the number missing, a one-line "why", and a **Build** button that opens that Utilities
tab; the first row that still has a problem is highlighted as "do this next". Power → Water → Sewage → Garbage is
the right order because power and water switch buildings off, sewage is the slow one, garbage never blocks.
Hover text on the HUD number: "Power 3 · Water 3 · Sewage 0".

**R2. Road-wise coverage overlay (medium) — yes, do this.** It matches how the game really works. When a utility
layer is open (or a plant is selected), **tint the road ribbons, not just the ground**:

- **green** road = reaches a running source with spare supply,
- **amber** = connected but supply is running short (the far end will lose it first),
- **red** = a road with buildings on it that no source reaches,
- a **faint ring** shows each plant's circle; buildings keep their red badge.

The data already exists: `solveKind` builds the road/line network (`conductorNetwork`) and knows `unserved`; the
overlay only has to colour road cells by the network they belong to. One draw call, rebuilt when the utility
revision changes. Power lines get the same colours.

**R3. Plant inspector and building inspector (small).** Plant: "Makes 60 MW · uses 42 MW · serves 18 buildings ·
reaches 8 tiles", with the ring highlighted. Building: three rows — Power ✓, Water ✗ (nearest water tower is 14
tiles away), Sewage ✓.

**R4. "Next step" toast (tiny).** The first time a building finishes without power/water, say which one and open
the checklist on click, instead of the generic counter.

Order of work: R1 → R3 → R2 → R4 (R2 is the largest; R1 and R3 are mostly UI over numbers the engine already
returns). None of these change a rule or a number; a few new strings in `en.json` only.

## 5. Status (built 2026-11-19)

- **R1 done:** the HUD "No utility" number is a button; it opens the ordered checklist (Power → Water → Sewage →
  Garbage) with "Do this next", a Build button and a Show on map button per row. Tooltip: "Power 3 · Water 3 · Sewage 0".
- **R3 done:** with nothing in hand, clicking a building shows power/water/sewage/garbage with the distance to the
  nearest plant; clicking a plant shows its rating, the city's supply against demand and the buildings in reach.
  (`src/engine/supplyInfo.ts`, `src/ui/SupplyPanel.tsx`.)
- **R2 done for power and water:** the layer tints the roads — green where supply arrives, amber where the network is
  short, red for a road beside a building no source reaches (`KindReport.roads` in `solveKind`). Sewage and garbage
  keep the building tint.
- **R4 done (as text):** the "new building is waiting for its utility" toast now points at the checklist.
- Tests: `src/engine/supplyInfo.test.ts` (8), `tests/e2e/supply.spec.ts` (2).
