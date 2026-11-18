# Gap Report

Nov 13, 2026 · documentation audit · documentation only, no code changed

## 1. Features found in code but with no spec

**None — there is no game code in the repository yet.** The repo holds planning documents, research notes and (now) these specs. Nothing can be checked against code until Phase 0 starts.

## 2. Features in specs but not built yet

**All 57.** Every spec in [README.md](README.md) starts as a draft and is built phase by phase; the per-row Status column in that index is the authority (Phases 0–6 are tested, the Phase 7 specs approved and P-7.1 of them built). Written when all 57 were still drafts. The first to build are the Phase 0 specs: [hud-toolbar](hud-toolbar.md), [bulldoze-undo](bulldoze-undo.md), [languages](languages.md), [saves](saves.md), [day-night](day-night.md), [performance](performance.md).

## 3. Missing validation rules that are a risk right now (ordered by risk)

No code exists, so nothing is broken *today*. The real risk is that an agent builds these features **without** the rules below, because the old Build Guide phase prompts never mention them. They are now specified, but each one must be in the first build of its feature, not added later.

| # | Rule | Where specified | Why it's risky |
| --- | --- | --- | --- |
| 1 | Roads: max grade per type, min curve radius, min junction angle (20°), junction spacing (16 m), water crossing → bridge or "too far", highway only via ramps | [roads](roads.md), [junctions](junctions.md), [road-structures](road-structures.md) | The Build Guide's Phase 2 prompt asks for free-angle roads, viaducts and tunnels but no limits; roads built without them are the hardest thing to retrofit (saves already contain bad geometry). |
| 2 | Placement overlap and "Blocked by {name}" for every placeable thing (buildings, piers, decor, transit) | [buildings](buildings.md), [road-structures](road-structures.md), [decoration-surfaces](decoration-surfaces.md) | Overlaps corrupt the city grid and pathfinding. |
| 3 | Terrain edits blocked under buildings and roads; terrain cost per volume | [terrain](terrain.md) | Without it, raising land "floats" buildings and roads; Phase 1 is built before buildings exist, so the hook must be planned then. |
| 4 | Save version field and migrations from Phase 0 | [saves](saves.md) | Saves made before versioning can never be migrated safely. |
| 5 | Undo blocked when something now depends on the undone thing; exact refunds | [bulldoze-undo](bulldoze-undo.md) | Otherwise undo creates money exploits and floating buildings. |
| 6 | Money checks (not enough money, exact amount, negative treasury) on every spend, using whole cents | [budget-taxes](budget-taxes.md) | Rounding and missing checks break the economy and the 50-year test. |
| 7 | Construction needs road + power + water, and only advances while time runs | [zoning](zoning.md), [buildings](buildings.md) | Core growth loop; easy to fake in early phases and forget. |
| 8 | Utility network cut → buildings lose service next hour; farthest first on shortage | [power](power.md), [water](water.md) | Silent bugs where cities never fail. |
| 9 | Loans: max count, rating gate, pay-off shortfall message, failure ladder | [loans-credit](loans-credit.md) | Model is still undecided (see contradictions); building the wrong one wastes a phase. |
| 10 | Esc order (cancel tool → close panel → pause) and tool-stays-armed rule | [hud-toolbar](hud-toolbar.md) | Affects every tool; inconsistent behaviour is hard to fix later. |
| 11 | Zoning only within 4 cells of a road; not on water or > 35 % slope | [zoning](zoning.md) | Prevents unreachable lots. |
| 12 | Heritage / protected buildings refuse bulldoze and roads | [districts](districts.md) | Low risk; later phase. |

## 4. Contradictions between files

| # | Topic | File A | File B | Proposed resolution |
| --- | --- | --- | --- | --- |
| 1 | Number of phases | Build Guide: 14 (0, 0.5, 1–12) | Agent Build Spec: 17 (0, 0.5, 1–16) | Use the Spec's 17 (Build Guide already says the Spec supersedes it). |
| 2 | Tax range | Build Guide: 0–20 % | Agent Build Spec / research: 0–30 % | Owner choice; budget spec uses 0–30 % with anger above 14 %. |
| 3 | Loans | Build Guide: 3 sizes, max 3 loans, credit rating, bonds | Agent Build Spec: one bank loan at a time, escalating tiers, refinance | Loans spec proposes the Build Guide model (marked REVIEW). |
| 4 | Game mode names | Build Guide / Spec: Career, Sandbox, Scenarios | This audit's brief: Sandbox, Classic, Tough, Scenarios | Game modes spec maps Career → Classic and adds Tough (marked REVIEW). |
| 5 | Zone densities | Build Guide: 4 zone types × 3 densities | Zoning spec: homes 3, shops 2, offices 2, industry by specialisation | Owner choice; zoning spec follows research. REVIEW. |
| 6 | Road tiers | Build Guide: 3 tiers (street, avenue, highway) | Roads spec: 12 types + structures | Roads spec is a superset; tiers map street → streets, avenue → wide, highway → highway. |
| 7 | Autosave interval | Build Guide Phase 10: every 5 minutes | Agent Build Spec / saves spec: every minute | Saves spec uses 1 minute (cheap with a worker). |
| 8 | Walk, drive, outbreak modes | Build Guide: Phase 9 | Agent Build Spec phase list: not placed (backlog-ish) | Placed in Phase 15 here; owner to confirm priority. |
| 9 | Deathcare, tourism, policies panel | Build Guide: in scope | Agent Build Spec: not mentioned (only decrees) | Specs written for all three; deathcare and tourism marked as "keep in v1?" questions. |
| 10 | Styles at launch | Build Guide Phase 7: 14 styles | Agent Build Spec: 3 at v1, grow to 14 | City styles spec: 3 first, others unlocked/added later. |
| 11 | Phone support | Build Guide: playable on a phone browser | Research: reference redirects phones to "play on a PC" | Not a contradiction; we keep phone support as a differentiator (performance spec: 30 FPS on Low). |
| 12 | Credit rating | Build Guide: required | Agent Build Spec 5.6: "optional on top" | Loans spec includes it; owner to confirm. |

## 5. Open questions for the owner (grouped by feature)

### Answered by the owner on 2026-11-13

| # | Question | Decision |
| --- | --- | --- |
| 1 | Game modes | Sandbox / Classic / Tough / Scenarios ("Career" = Classic) |
| 2 | Loans model | 3 sizes, up to 3 active loans, credit rating AAA–D, bonds later |
| 3 | Tax range | 0–30 %, residents angry above 14 % |
| 4 | Road numbers | Approved as starting values |
| 5 | Terrain numbers | Approved: 8 m cells, 1 per m³, 400 m / −60 m, hills unlock at 500 residents |
| 6 | Zone densities | 3 densities for every zone type; specialised industry is an option on industry zones |
| 7 | First styles and maps | Garden City, Lankan Fort Town, Tropical Coast · Green Valley, Tea Slopes, Coral Bay, Twin Lakes |
| 8 | Starting money | Classic 100,000, Tough 50,000, Sandbox unlimited |
| 9 | v1 scope | Keep deathcare, tourism, trams, rail, harbour, airport. **Outbreak mode moves to after v1.** |
| 10 | Refunds | 100 % same day, 50 % later, 0 % for grown buildings |

This resolves contradictions 2, 3, 4, 5, 9 and 12 in section 4. The specs themselves stay **draft** until you sign each one off.

### Phase 0–2 details answered on 2026-11-13

Road wear: not in v1 · steep override: 15 % at double cost · no tunnels under water · bridge style automatic · signals fixed 30 s · roundabout prices approved · 24 min game day · keep 3 autosaves · styles looks-only, one more every 2,000 residents · undo bulldoze within 1 hour · map expansion later. **Still open for Phases 0–2:** hotkeys for Surfaces and More, bridge clearances (6 / 8 / 12 m), cloud sync later, who translates Sinhala and Tamil, reference test devices. **Phase 0–2 specs were approved by the owner on 2026-11-13 (not built; owner asked not to build yet).**

### Reference check of approved road specs (2026-11-13)

Hands-on tests showed the reference game is **more permissive** than four approved road rules: shallow junction angles were accepted, a highway joined a street without a ramp, tiny drags are silently ignored, and no span limit appeared along a river. The bridge look follows road type and style, not span. These are flagged as `REVIEW:` at the top of `roads.md`, `road-structures.md` and `junctions.md`. **Owner decided 2026-11-13: keep our stricter rules.**

### Original list (kept for history)

1. **Game modes:** Sandbox / Classic / Tough / Scenarios, or keep "Career"? ([game-modes](game-modes.md))
2. **Loans model:** 3 sizes with max 3 loans + credit rating (Build Guide), or one loan at a time with tiers (research)? ([loans-credit](loans-credit.md))
3. **Tax range:** 0–20 % or 0–30 %? ([budget-taxes](budget-taxes.md))
4. **Road numbers:** approve the road table (lanes, speed, cost, max grade, min radius, bridge span) or adjust. ([roads](roads.md))
5. **Terrain:** cell size 8 m, cost per m³, max height 400 m / min −60 m. ([terrain](terrain.md))
6. **Zone densities:** 3 for every zone type (Build Guide) or the research-based split? ([zoning](zoning.md))
7. **Which 3 styles and 4 maps ship first?** ([city-styles](city-styles.md), [maps-new-city](maps-new-city.md))
8. **Starting money** per mode (100,000 Classic / 50,000 Tough). ([maps-new-city](maps-new-city.md))
9. **Scope for v1:** keep deathcare, tourism, outbreak mode, trams, rail/harbour/airport, or move some to later?
10. **Refund rules:** 100 % same day, 50 % later, 0 % for grown buildings. ([bulldoze-undo](bulldoze-undo.md), [roads](roads.md))

### All open questions by feature

### Achievements & Mayor Profile ([achievements.md](achievements.md))

1. Exclude Sandbox from badges?

### Approval & Happiness ([approval.md](approval.md))

1. Voted-out thresholds per mode?

### Audio ([audio.md](audio.md))

1. Music source (commissioned vs licensed)?

### Budget & Taxes ([budget-taxes.md](budget-taxes.md))

1. Tax max 30 % (research) vs 20 % (Build Guide) — which?
2. Base tax per resident per point 0.21?
3. Default tax 9 %?

### Building Catalog & Upgrades ([building-catalog.md](building-catalog.md))

1. Launch counts per style?

### Buildings: Homes, Shops, Offices, Industry ([buildings.md](buildings.md))

1. Level thresholds and capacities (aspect 19) are PROPOSED.
2. Decline timings (7 / 14 / 30 days)?
3. Allow Move after people moved in (25 % fee)?

### Bulldoze & Undo ([bulldoze-undo.md](bulldoze-undo.md))

1. Undo bulldoze restores residents within 1 hour?

### City Info, Advisors, News & Citizen Feed ([city-info-feed.md](city-info-feed.md))

1. Persona names: owner to approve the list.

### City Styles ("pens") ([city-styles.md](city-styles.md))

1. Which 3 styles ship first?
2. Styles cosmetic only, or small bonuses?
3. Unlock schedule (every 2,000 residents)?

### Day/Night & Game Clock ([day-night.md](day-night.md))

1. Default 24 minutes per day OK?

### Deathcare ([deathcare.md](deathcare.md))

1. Keep deathcare in v1 (not in research)?
2. Own tab or under Health?

### Decoration & Surfaces ([decoration-surfaces.md](decoration-surfaces.md))

1. Decor bonus values?

### Disasters ([disasters.md](disasters.md))

1. Random disasters off in Classic by default?
2. Include floods in v1?

### Districts ([districts.md](districts.md))

1. Per-district tax limit ±5 points?
2. Heritage +5 % land value and 30-year rule?

### Drive Mode ([drive-mode.md](drive-mode.md))

1. Physics engine choice (Rapier PROPOSED in guide).

### Education ([education.md](education.md))

1. Term lengths?

### Rail, Harbour, Airport, Taxis & Bikes ([external-transport.md](external-transport.md))

1. Which of these ship in v1 vs later?

### Fire & Firefighting ([fire.md](fire.md))

1. Spread chance 30 %/hour?

### Game Modes: Sandbox, Classic, Tough, Scenarios ([game-modes.md](game-modes.md))

1. Confirm mode names (Classic/Tough vs Career).
2. Allow Classic → Sandbox switch?
3. Number of scenarios at launch (3 PROPOSED)?

### Garbage ([garbage.md](garbage.md))

1. Turn full landfills into parks?

### Graphics Settings ([graphics-settings.md](graphics-settings.md))

1. Auto-drop preset on low FPS?

### Health ([health.md](health.md))

1. 10 % leave after 7 days?

### HUD, Toolbar & Camera ([hud-toolbar.md](hud-toolbar.md))

1. Surfaces and More hotkeys?

### Industry, Trade & Neighbour Towns ([industry-trade.md](industry-trade.md))

1. Include all 4 chains in v1?
2. Number of neighbour towns?

### Junctions, Roundabouts & Traffic Control ([junctions.md](junctions.md))

1. Signal cycle fixed (30 s) or adaptive?
2. Roundabout costs OK?

### Land Value ([land-value.md](land-value.md))

1. Band thresholds OK?

### Languages ([languages.md](languages.md))

1. Who translates Sinhala/Tamil?

### Loans & Credit Rating ([loans-credit.md](loans-credit.md))

1. **Choose the model:** 3 sizes / max 3 loans (Build Guide) or one loan with tiers (research)? This spec proposes the Build Guide model.
2. Loan amounts, interest and terms (aspect 19)?
3. Early repayment fee 2 %?
4. Takeover after 12 months (Classic) / 6 months (Tough)?

### Map Editor ([map-editor.md](map-editor.md))

1. Allow converting a city into a map?

### Maps & New City Wizard ([maps-new-city.md](maps-new-city.md))

1. Starting money per mode (PROPOSED 100k / 50k)?
2. Which 4 maps first?
3. Map expansion tiles (buy more land) in v1 or later?

### Outbreak Mode ([outbreak-mode.md](outbreak-mode.md))

1. Keep outbreak mode at all for v1 (brand fit)?

### Parks & Recreation ([parks.md](parks.md))

1. Values OK?

### Performance ([performance.md](performance.md))

1. Reference device models?

### Photo Mode ([photo-mode.md](photo-mode.md))

1. Photo mode key (P is taken by pause).

### Police & Crime ([police.md](police.md))

1. Need prisons?

### Policies & Decrees ([policies.md](policies.md))

1. Which policies for v1?

### Pollution (Air, Ground/Water, Noise) ([pollution.md](pollution.md))

1. Wind changes with weather or fixed per map?

### Population, Jobs & Demand ([population-demand.md](population-demand.md))

1. Commute limit 60 min?
2. Minimum 10 % homes demand at start?

### Power ([power.md](power.md))

1. Add storage batteries in v1?
2. Values in aspect 19 OK?

### Progression & Unlocks ([progression.md](progression.md))

1. Stage names and thresholds?
2. Map expansion tiles in v1?

### Public Transport: Bus, Tram, Metro ([public-transport.md](public-transport.md))

1. Include trams in v1?

### PWA & Release ([pwa-release.md](pwa-release.md))

1. Domain name?
2. Analytics provider?

### Road Structures: Bridges, Viaducts, Tunnels ([road-structures.md](road-structures.md))

1. Allow tunnels under water (needs extra rules) or keep them out of v1?
2. Bridge styles chosen automatically by span, or let the player pick?
3. Clearance values (6/8/12 m) OK?

### Roads ([roads.md](roads.md))

1. All numbers in aspect 19 are PROPOSED; approve or adjust.
2. Refund rule (100 % same day, 50 % later)?
3. Road wear after 20 years: keep or drop for v1?
4. Steep override: allow up to 15 % at double cost?

### Saves & Versioning ([saves.md](saves.md))

1. Keep last 3 autosaves?
2. Cloud sync later?

### Seasons & Weather ([seasons-weather.md](seasons-weather.md))

1. Weather effects on by default?

### Services (shared rules) ([services.md](services.md))

1. Parking shortage −10 % reach?

### Sewage ([sewage.md](sewage.md))

1. Sewage missing: −10 happiness and empty after 14 days?

### Terrain & Terrain Editing ([terrain.md](terrain.md))

1. Cell size 8 m (PROPOSED) — fine for the look?
2. Terrain cost ¢1 per m³ (PROPOSED) and Tough × 1.5 — acceptable?
3. Lock hill/mountain stamps behind 500 residents, or always free?
4. Max height 400 m / min −60 m (PROPOSED)?

### Tourism ([tourism.md](tourism.md))

1. Tourism in v1 or later?

### Traffic & Vehicles ([traffic.md](traffic.md))

1. Visual vehicle cap 1,000?

### Tutorial / First Steps ([tutorial.md](tutorial.md))

1. Approve the 10 steps.

### Walk Mode ([walk-mode.md](walk-mode.md))

1. Keep simulation running while walking?

### Water Supply ([water.md](water.md))

1. Drought in Tough only?

### Zoning ([zoning.md](zoning.md))

1. Free zoning (PROPOSED) or a small cost per cell?
2. Idle zone decay after 60 days?
3. "Wrong zone" buildings: abandon after 7 days or keep forever?

