# Documentation Inventory

Nov 13, 2026 · audited by the agent · read-only step

## 1. What exists in the repo

**There is no game code yet.** The repo holds planning and research documents only. No `src/`, no `package.json`, no `AGENTS.md`, no `README`, and (before this audit) no `/docs` folder. Every feature below is therefore *specified or researched*, none is *built*.

| File | What it covers | Features it mentions |
| --- | --- | --- |
| `City Builder Game — AI Agent Build Guide.md` | Owner's master plan: how to work with an AI agent, Master instructions (to become `AGENTS.md`), feature table, tech stack, art direction, original 14-phase plan (0, 0.5, 1–12) with acceptance checklists, feedback template, risks. Has a banner saying the Agent Build Spec supersedes its phase list. | Terrain + editing, 20 maps, roads (3 tiers, free angle, curves), roundabouts, viaducts, bridges, tunnels, highway ramps, zoning (4 types × 3 densities), districts, power (coal, gas, solar, wind, hydro), water, sewage, landfill, incinerator, recycling, simulation (population, jobs, demand, land value, 3 pollution types, approval), budget, taxes per zone 0–20 %, loans (3 sizes, max 3, credit rating, bonds, debt consequences), services (clinics, hospitals, cemeteries/crematoria, police, fire spread, parks), education levels, crime, health, policies, city info (inspector, graphs, advisor, news ticker), progression, catalog 150→600+, building upgrades, landmarks, industry chains, trade at map edges, 14 city styles, decoration, traffic (6 vehicle kinds), parking, public transport (bus, metro, tram, trains, harbour, airport, taxis, bikes, footpaths), walk mode, drive mode, outbreak (zombie) mode, day/night, seasons, weather, disasters, tourism, saves (slots, autosave, export/import, versioning), modes (Career, Sandbox, Scenarios), achievements, challenges, map editor, tutorial, audio, photo mode, accessibility, languages (English, Sinhala, Tamil), mobile, PWA, crash reporting, privacy/terms. |
| `Agent Build Spec — Original City Builder.md` | Agent-ready spec derived from research: architecture, data schemas, simulation rules with starting numbers, UI spec, feed/advisors, scenarios, 36 edge-case IDs (E-xxx), test plan, 17-phase plan, model routing, backlog, unknowns. | Everything above plus: stretchable lots, per-district style pens, construction states, upgrade payback, utility radius and solver, service reach (road vs foot), parking model, equip extensions, wealth bands, demand bars, education effect on offices, tax 0–30 % with approval curve, service funding, decrees, single-bank tiered loans and refinance, failure ladder, approval breakdown, city stages, unlock labels, chronicle/eras, neighbour towns and deals, tornado/earthquake/meteor/fire, aftermath tools, terrain edit cost and blocking, bulldoze refund rule, placement messages, auto bridge, 19 map layers, smog wind, garbage trucks, slope tiers, heritage, profile/badges/ranks, saves album, campaigns/challenges/daily, co-op (backlog). |
| `AI Coding Tools & Models Plan — City Builder.md` | Which AI tools and models to use per phase; safe hand-offs between agents via `AGENTS.md` + `PROGRESS.md`. | Phase difficulty only; no gameplay rules. |
| `CityRT Analysis and Recreation Guide.md` | Research log of the reference game (5 play passes), labelled Observed / Inferred / Unknown, with gap table G1–G12. | Observations for nearly every feature; reference numbers for scale only. |
| `CityRT Catalog Data.md` | Reference catalogue counts and price curves (for sizing ours). | Roads, utilities, housing, shops, offices, industry, services, landmarks, parks, yard decor, surfaces. |
| `CityRT Gameplay Notes.md` | Raw first-session notes. | Login, menus, HUD, social feed. |
| `screenshots/` (105 images, git-ignored) | Private research screenshots of the reference. | Visual evidence only. Never published or used as art. |
| `.idea/` (git-ignored) | IDE settings. | — |

## 2. Feature list (from docs; code: none)

| # | Feature | Spec file | Sources |
| --- | --- | --- | --- |
| 1 | Terrain & terrain editing | `terrain.md` | Guide, Spec 5.12, Research 3d |
| 2 | Maps & New City wizard | `maps-new-city.md` | Guide, Research 3b A7 |
| 3 | Roads (all types) | `roads.md` | Guide, Spec 5.12, Catalog |
| 4 | Bridges, viaducts, tunnels | `road-structures.md` | Guide, Research 3e D5 |
| 5 | Junctions & roundabouts, traffic control | `junctions.md` | Guide, Research |
| 6 | Zoning | `zoning.md` | Guide, Spec 3 |
| 7 | Buildings: residential, commercial, office, industrial (growth, levels, stretch) | `buildings.md` | Spec 5.1, Catalog |
| 8 | Districts | `districts.md` | Guide, Spec 3 |
| 9 | City styles | `city-styles.md` | Guide, Spec |
| 10 | Power | `power.md` | Guide, Spec 5.2 |
| 11 | Water | `water.md` | Guide, Spec 5.2 |
| 12 | Sewage | `sewage.md` | Guide, Spec 5.2 |
| 13 | Garbage | `garbage.md` | Guide, Spec 5.13 |
| 14 | Population, jobs & demand | `population-demand.md` | Spec 5.4 |
| 15 | Land value | `land-value.md` | Spec 5.13 |
| 16 | Pollution (air, water, noise) | `pollution.md` | Guide, Spec 5.13 |
| 17 | Approval & happiness | `approval.md` | Spec 5.7 |
| 18 | Budget & taxes | `budget-taxes.md` | Guide, Spec 5.5 |
| 19 | Loans & credit rating | `loans-credit.md` | Guide, Spec 5.6 |
| 20 | Services (shared rules) | `services.md` | Spec 5.3 |
| 21 | Education | `education.md` | Guide, Spec |
| 22 | Health | `health.md` | Guide |
| 23 | Police & crime | `police.md` | Guide |
| 24 | Fire & firefighting | `fire.md` | Guide, Spec 5.10 |
| 25 | Deathcare | `deathcare.md` | Guide only |
| 26 | Parks & recreation | `parks.md` | Guide, Catalog |
| 27 | Policies & decrees | `policies.md` | Guide, Spec 5.5 |
| 28 | City info, advisors, news & citizen feed | `city-info-feed.md` | Guide, Spec 7 |
| 29 | Map layers (overlays) | `map-layers.md` | Spec 5.13 |
| 30 | Progression & unlocks | `progression.md` | Guide, Spec 5.8 |
| 31 | Building catalog & upgrades | `building-catalog.md` | Guide, Catalog |
| 32 | Industry & trade (incl. neighbour towns) | `industry-trade.md` | Guide, Spec 5.9 |
| 33 | Decoration & surfaces | `decoration-surfaces.md` | Guide, Catalog |
| 34 | Traffic & vehicles (incl. parking) | `traffic.md` | Guide, Spec 5.11 |
| 35 | Public transport: bus, tram, metro | `public-transport.md` | Guide |
| 36 | Rail, harbour, airport, taxi, bikes | `external-transport.md` | Guide |
| 37 | Walk mode | `walk-mode.md` | Guide |
| 38 | Drive mode | `drive-mode.md` | Guide |
| 39 | Outbreak mode | `outbreak-mode.md` | Guide |
| 40 | Day/night | `day-night.md` | Guide, Spec 3 |
| 41 | Seasons & weather | `seasons-weather.md` | Guide, Spec 3 |
| 42 | Disasters | `disasters.md` | Guide, Spec 5.10 |
| 43 | Tourism | `tourism.md` | Guide only |
| 44 | Saves & versioning | `saves.md` | Guide, Spec 5.13 |
| 45 | Game modes (Sandbox / Classic / Tough / Scenarios) | `game-modes.md` | Guide, Spec 8 |
| 46 | Achievements & profile | `achievements.md` | Guide, Spec 5.13 |
| 47 | Map editor | `map-editor.md` | Guide only |
| 48 | Tutorial / First steps | `tutorial.md` | Guide, Spec 6 |
| 49 | Audio | `audio.md` | Guide |
| 50 | Languages | `languages.md` | Guide |
| 51 | Accessibility | `accessibility.md` | Guide |
| 52 | Graphics settings | `graphics-settings.md` | Guide, Spec 6 |
| 53 | Photo mode | `photo-mode.md` | Guide |
| 54 | HUD, toolbar & camera | `hud-toolbar.md` | Spec 6 |
| 55 | Bulldoze & undo | `bulldoze-undo.md` | Spec 5.12 |
| 56 | Performance | `performance.md` | Guide, Spec 2 |
| 57 | PWA & release | `pwa-release.md` | Guide |

## 3. Features found in code

None. There is no code in the repository.
