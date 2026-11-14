# CityRT Analysis and Recreation Guide

Nov 13, 2026 · @Kaif

A feature-by-feature analysis of the reference game at https://cityrt.com/play/ (version 0.9, Sandbox mode, "River, medium map", signed-in free account), written so an AI coding agent can rebuild an **original** game in the same genre. Companion to *City Builder Game — AI Agent Build Guide.md*.

> **How these documents fit together:** this file records *what the reference does* (observations, screenshots, labels Observed/Inferred/Unknown). *CityRT Catalog Data.md* holds the card lists. **To build the game, use *Agent Build Spec — Original City Builder.md*** (schemas, rules, tests, phases). Sections 2 and 3 below are a short summary only and are superseded by the spec. The "Limits of this pass" paragraph below describes pass 1; passes 2–4 (sections 3b–3d) later covered growth, loans, disasters and catalogs.

## Method and ground rules

- **Screenshot folder:** the request left `[SCREENSHOT_DIR]` unfilled, so I used `./screenshots/` (project root). 32 files, named `NN-topic.jpg`. They are private research references only: do not publish them, ship them or use them as game art.
- **No proprietary assets.** Nothing was downloaded or extracted. Only the live UI was read (screenshots and page text). The recreation must use its own names, art, text, sounds and code. Genre mechanics (roads, zones, utilities, services, districts) are free to rebuild; the reference's building names, style names, character names (Cubie etc.), UI art and copy are not.
- **Labels:** every item is marked **Observed** (seen or read in the live game), **Inferred** (a reasonable deduction from what was seen) or **Unknown** (not verified).
- **Limits of this pass:** the game was driven through screenshots and synthetic mouse events. Placing buildings was unreliable, and only one session was played in Sandbox mode with an empty city. No houses ever grew, so everything that depends on population is Inferred or Unknown. See *Remaining gaps*.
- **Quirks found while testing** (useful for the recreation's own QA): (1) a placement tool needs a hover before a click, or the click does nothing; (2) clicking a toolbar category twice collapses its panel; (3) the panel animates for about a second, so early clicks miss; (4) the tool state survives a panel close until Esc.

## 1. Feature inventory

Each feature lists what was seen, scenarios (happy / edge / failure), and a status.

### F1. Account, menus and onboarding

| Scenario | Finding | Status |
| --- | --- | --- |
| Not signed in | `/play/` redirects to Sign In; must tick Terms, Privacy, Code of Conduct first; Google, Telegram or Email sign-in | Observed (01) |
| Signed in, home page | "Your city awaits", free tier = 3 styles, 3 maps, campaigns, Daily Challenge; Pass at $0.50/month | Observed |
| PC-only message | "You can get Pass on your phone, but you play on a PC or laptop" | Observed |
| Game main menu | Continue (shows name, residents, money, day, map, "saved N min ago"), New Game, Campaigns, Career (Pass), Challenges, Online, Load Game, Mayor Profile, Pass, Settings, About, Sign Out, language | Observed |
| Loading | Photo-style map thumbnail with start star and edge arrows, staged progress text, rotating tips; ~25–30 s first load | Observed |
| First Steps tutorial | 10 dots; step 1 look around, 3 paint a residential zone, 4 give power (wind turbine cheapest), 5 water and sewage; steps auto-advance when done; each has a **Show** button; "I know this, hide it" | Observed (partly: steps 1–5) |
| Hints strip | Tooltip-style strip above tool panels; can be turned off in Settings | Observed |
| Welcome screen | F1 shows it | Inferred (from Controls list) |
| Edge: tutorial progress when I skip a step | Dots lit out of order (dot 2 lit after drawing a road before step 1 was done) | Observed |

### F2. Camera and controls

| Scenario | Finding | Status |
| --- | --- | --- |
| Pan / rotate / zoom / tilt | WASD move, QE rotate, RF tilt, wheel zoom, RMB drag rotate+tilt, MMB or Space+LMB pan, Home = city centre | Observed (26) |
| Fly to building | Double-click | Observed (list) |
| Slow camera for filming | F2; 50 / 25 / 10 % | Observed (27) |
| Hide interface | H; Esc or H restores | Observed |
| Walk mode | G over a street ("go for a walk"); head bob setting | Observed (list), gameplay Unknown |
| Esc priority | cancels current tool first, then pauses when nothing to cancel; RMB also cancels | Observed |
| Search blueprints | `/` | Observed (list), UI Unknown |
| Elevation view | Shift+`\` shows contours and slopes | Observed (list) |
| Eyedropper | G over a building copies it; Alt+LMB height eyedropper in terrain | Observed (list) |

### F3. Time, speed, weather, day/night

| Scenario | Finding | Status |
| --- | --- | --- |
| Speed | Pause, ×1, ×2, ×4 (keys 1–3 and P); game opens paused ("PAUSED" in HUD) | Observed |
| Clock | Real calendar from **1950**; shows hh:mm; "24 min per day" slider | Observed (28) |
| Season | Summer / Winter buttons (trees turned orange/autumn in play) | Observed |
| Weather | Clear / Cloudy / Rain; checkbox "changes on its own, rain now and then" | Observed |
| Time of day | Checkbox "Day turns into night", slider, presets Morning / Afternoon / Evening / Night | Observed |
| Night look | Street lamps glow, window lights, darker palette | Observed |
| Pause while in menus | Setting; clock freezes in pause screen | Observed (27) |
| Edge: speed key while menu open | Unknown | Unknown |

### F4. Roads (T)

| Scenario | Finding | Status |
| --- | --- | --- |
| Road types | Streets 5 (Street ₵60/tile two-way, One-Way 1 lane ₵50, One-Way 2 lanes ₵70, Boulevard tree-lined ₵140, Pedestrian car-free ₵90); tabs Curbside 7, Wide 2, Highway 1, Traffic control 1, More 3 | Observed (10) |
| Draw | Drag from any road; ghost shows footprint on a tile grid; result bent into an L along the grid | Observed |
| Snap and junction | New road joined existing street edge, auto T-junction, crosswalks, lamps, kerbs | Observed |
| Shapes | Straight, curve, arc, roundabout variants, junction tools; **roundabout** ring button | Observed (icons), behaviour Inferred |
| Height | Level −/+ stepper (0 = ground); viaduct/tunnel via PgUp/PgDn in 5.4 m steps; 1 m and 0.5 m height steps | Observed (list) |
| Roads on relief | V cycles profile: follow terrain / constant grade / level; Shift+V "terrain anarchy" allows steep stretches; M / Shift+M side style auto / slope / wall | Observed (list) |
| Material | "Asphalt" dropdown and lane-type dropdown | Observed |
| Water crossing | Tip: "A road across water turns into a bridge by itself" | Observed (loading tip), behaviour Unknown |
| Failure: too steep | Implied by "terrain anarchy: steep stretches without refusal", so the default **refuses** steep roads | Inferred |
| Cost | Per tile, shown on card; sandbox ignores it | Observed |
| Bus stops on roads | Tooltip lists "bus stops" under Roads and Transport | Observed |
| Undo/redo | Ctrl+Z / Ctrl+Y and top-bar buttons | Observed |

### F5. Zones and buildings (Z, Y, U, O, J)

| Scenario | Finding | Status |
| --- | --- | --- |
| Zone panel | Style chip (current "pen"), cards: Houses, Townhouses & Houses, Apartment Blocks, Small Shops, Malls, Industrial, Offices, Dezone; brush modes rectangle and fill | Observed (03) |
| Paint zone | Drag along street; tiles show count ("Zone: 2 tiles, European"); lots show a lightning icon when unpowered | Observed (04) |
| Advisor reaction | "Great spot! European homes will grow here." | Observed |
| Failure: no power/water | City Grid post: "The new lots have no power or water, so construction can't start…"; Foreman post: "No new homes going up: the lots have no water or power" | Observed (04, 18) |
| Direct placement (Housing, Shops, Offices, Industry) | Catalogue cards per category; each has size, cost, residents or jobs; filters Stretchable / Ready-Made / Auto | Observed (12, 13, 18) |
| Counts (European style) | Housing 44 (Houses 10, Low-Rise 17, High-Rise 17); Shops 43 (Stretchable 42); Industry 22 (Stretchable 21) | Observed |
| Examples with numbers | Housing ₵1,000 for 3–10 residents; Shops ₵1,000 / 7 jobs; Industry ₵1,000 / 5–24 jobs | Observed |
| Stretch to fit | Drag a rectangle; building rebuilds to the lot; floors with `[ ]` or Shift+wheel; Shift+LMB add a wing; Ctrl+LMB cut tiles | Observed (list, tips) |
| Grid vs Free | Placement toggle "Grid" / "Free"; Front/rotation (R); variant arrows (Tab) | Observed (06, 31) |
| Construction | Buildings show "under construction", a crane; they take game time; ribbon-cutting post when done ("Wind Turbine is welcoming its first visitors") | Observed |
| Growth and levels | Residential "homes grow on their own once there's power and water"; city stages village to metropolis | Inferred (tutorial text), growth itself Unknown |
| Edge: overlapping/trees | Placement on forest blocked the ghost in my tests | Inferred |

### F6. Utilities: power, water, sewage, garbage (L)

| Scenario | Finding | Status |
| --- | --- | --- |
| Panel | 16 items: Power 6, Water 4, Sewage 4, Garbage 3 | Observed (05) |
| Items seen | Power Line ₵40/tile; Substation ₵1,500; Sewage Outfall ₵3,000; Water Tower ₵3,500 (12 K m³); Wind Turbine ₵4,000 (4 MW, radius 3 tiles, 12 variants); Landfill ₵6,000 (90 t/day); Small Treatment Plant ₵6,000 (20 K m³, sizes 1×1 or 2×1); Water Intake ₵6,500; Artesian Well ₵7,000 | Observed |
| Network | Power lines cross fields without roads; pipes run under streets; coloured pipes = working, grey dashes = disconnected | Observed (HUD text) |
| Supply counter | Left HUD card: "Power 4 / 0 MW — enough for everyone, with some to spare" (supply / demand); Water and Sewage cards in K m³/day | Observed |
| Top-bar meters | Power, water, sewage, garbage, etc. as small bars | Observed |
| Failure: shortfall | Posts about construction sites short of power and water; homes "empty out" without water and sewage | Observed (tutorial/posts) |
| Failure: dirty water, smog | Layers exist for Smog and Dirty Water | Observed (20); mechanics Inferred |
| Daily upkeep | "Day 4. Yesterday's balance: −₵100" after a turbine | Observed |

### F7. Services (C): safety, health, education, admin

| Scenario | Finding | Status |
| --- | --- | --- |
| Panel | 18 items: Police 1, Firefighters 2, Health 3, Education 8, Administration 1, Daily Life & Transport 3 | Observed (09) |
| Cards | Town Hall (free, 128 m radius); Forest Kindergarten ₵3,100 (567 people); Garden Kindergarten ₵3,250 (1,700); Domed Library ₵4,200 (33,300); Main Post Office ₵9,000; Volunteer Fire Station ₵4,950 (80,000); Kneipp Spa ₵5,100 (18,000); Police Commissariat ₵5,950; Clinic & Pharmacy ₵6,150 (36,000); Fire Station Watchtower ₵6,200 | Observed |
| Coverage model | Each service shows a capacity in "people" served and a radius | Observed |
| Advisors react | Public Safety: "Police cover 0% of homes, firefighters 0%"; Health & Schools: "Kids are learning, grown-ups are healing"; Transport: "The commute takes 0 min" | Observed (24) |
| Failure: unserved | Complaints and crime/fire consequences | Inferred (advisor wording), mechanics Unknown |

### F8. Parks, yard, landmarks, surfaces

| Scenario | Finding | Status |
| --- | --- | --- |
| Parks & Landscaping (K) | Parks & Squares 17, Entertainment 4, Sports 4, Yards & Parking 5, Trees & Groves 33, Fields 22; generator cards (park, playground, parking); costs ₵800–₵4,560 with people-served numbers; Metro Square shows "600 riders/day" | Observed (14) |
| Yard decor | V opens a drawer; C single/row/scatter; PgUp/PgDn height; flip F; eyedropper G; Tab variant | Observed (list) |
| Landmarks (N) | "Each style's postcard buildings"; Mayor's House ₵1, Mayor's Statue ₵1, Canal Windmill ₵9,000, City Gate ₵11,000, Triumphal Arch ₵12,000, Stone Circle ₵14,200, Clock Belfry ₵15,000, Parish Church ₵15,000, Castle Ruins ₵16,000… each with people-served numbers | Observed (15) |
| Surfaces | 11 stone + Tiles 13, Brick 14, Asphalt & concrete 7, Sports & markings 4, Sand & gravel 8, Greenery 8, Decking 6; tools brush, rectangle, circle, line, fill; eraser; remove whole shape; rotation, scale, height; ₵45–₵95/tile | Observed (17) |

### F9. Terrain (\\)

| Scenario | Finding | Status |
| --- | --- | --- |
| Land tools | Raise, Lower, Level, Smooth, Slope, Lot | Observed (16) |
| Water tools | Pond, Fill, Beach, Canal, Lake, Flood | Observed |
| Landforms | Hill, Mountain, Erosion | Observed |
| Brush | Size S/M/L/XL with slider (24 m), strength 50 %, brush shape, soft/hard | Observed |
| Modifiers | Shift = straight stroke; Ctrl = 1 m height steps; Alt+LMB height eyedropper; Area stamp 1×1–32×32; Retaining Wall terraces; Canal width 1 or 2; Elevation view | Observed (list) |
| Edge cases | Building on terrain edits, flooding existing roads | Unknown |

### F10. Districts and styles (X, Ctrl+1…9)

| Scenario | Finding | Status |
| --- | --- | --- |
| Styles ("pens") | 14: European, Japanese, Slavic, Arabian, American, Italian, Scandinavian, Futuristic, Cyberpunk, Fantasy, Medieval, Metropolis, Britain, Brazil; each with a one-line description | Observed (22) |
| District brush | Paints tiles with a style; "Pale tiles: the map picked the style. Use Districts to repaint with a brush" | Observed |
| Options | "rebuild now", "hide names" checkboxes | Observed |
| Free vs paid | Free = 3 styles | Observed (home page); which three Unknown |
| Mixed city | New district grows in the chosen style, so one city can mix styles | Observed (tips) |

### F11. Transport (,)

| Scenario | Finding | Status |
| --- | --- | --- |
| Bus | Control Centre, Bus line, Bus Stop (₵350) | Observed (08) |
| Metro | 4 items; Lines 1 | Observed (counts only) |
| Gate | Transport tooltip says "In the Anti-Bot Pass" (paid) | Observed |
| Behaviour (ridership, routes, congestion) | Traffic Jams layer and "commute takes N min" advisor line exist | Observed (labels), logic Unknown |

### F12. Layers and info (I)

| Scenario | Finding | Status |
| --- | --- | --- |
| Layers | Building Info, Power, Water, Sewage, Traffic jams, Transport, Smog, Dirty Water, Garbage, Approval rating… (list scrolls) | Observed (20) |
| Building inspector | Building Info layer | Inferred |
| HUD demand gauges | **H S I O** four stacked bars | Observed; meaning Inferred (Housing, Shops, Industry, Offices) |
| Approval | Top bar value ("70 % approval" in the advisor panel) | Observed |

### F13. Social feed, advisors, quests, chronicle

| Scenario | Finding | Status |
| --- | --- | --- |
| Feed | Posts with name, handle, in-game time, likes and reposts; sources: advisor (Cubie), City Hall, City Grid, citizens (e.g. Baker Bob, Foreman Stan, Lamplighter Gene); toggled by the newspaper icon | Observed (04, 32) |
| News ticker | Scrolling single-line headlines at top ("In New Crossroads, they've opened a clinic…"; "0 residents, nobody got lost") | Observed |
| Advisors | 5 characters (Treasurer, Public Safety, Health & Schools, Transport, Power/Water/Sewage); mood tag (calm); 3 verbosity modes Chatty / To the Point / Quiet; "repeats folded" | Observed (24) |
| Quests | Magnifier opens Quests: seasonal ("for the holidays… Halloween and Christmas") | Observed (30) |
| Chronicle | Click population for residents by decade, oldest homes, tourists | Observed (post text), screen Unknown |
| Notifications | Bell toggles; badges on icons | Observed |

### F14. Region and trade

| Scenario | Finding | Status |
| --- | --- | --- |
| Region panel | Map graph with your city and 3 neighbours (New Crossroads 1.8k, Goose Meadow 2.9k, Quiet Ford 3.0k); tabs Neighbors, Deals, Manager | Observed (23) |
| Neighbour card | Role (factory / commuter / resort town), population "growing to ≈", tax %, mood "neutral", Show and Trade buttons, latest town news | Observed |
| Trade and deals | Unknown beyond the buttons | Unknown |
| District manager | Tab exists | Observed (label) |

### F15. Disasters and modes

| Scenario | Finding | Status |
| --- | --- | --- |
| Disasters | Fire, Tornado, Earthquake, Meteor; Clear the rubble (No ruins); Zombie Apocalypse (Pass-locked) | Observed (21) |
| Sandbox | "Infinite money, everything unlocked, no disasters, no getting voted out" yet the panel is present (manual triggers) | Observed / Inferred |
| Career | Pass only, elections ("voted out"), real budget | Observed (menu), rules Inferred |
| Campaigns, Challenges, Daily Challenge | Present in menu | Observed (names), rules Unknown |
| Online | Menu entry; title says "with friends" | Observed (name), rules Unknown |
| Economy | Sandbox: treasurer "taxes and prices don't affect anything"; money ₵1,000,000,000 | Observed |

### F16. Save, settings, accessibility

| Scenario | Finding | Status |
| --- | --- | --- |
| Pause menu | Continue, Save (shows "saved just now"), Load Game, Settings, Main Menu, New Game, Pass banner | Observed (29) |
| Autosave | Every minute and when closing the tab into an "Autosave" slot | Observed (27) |
| Cloud copy | Saves stored in browser and copied to the account; whole album with Pass | Observed |
| Data | Storage size, Open Album, Reset settings, Delete all saves | Observed |
| Graphics | Low / High (recommended) / Ultra; shadows; frame scale 1–3×; outline scale; MSAA off/2×/4×/8×; distance blur; show FPS | Observed (25) |
| Sound | Master, music (70 %), effects; M mutes | Observed |
| Interface | 12 languages, full screen, hand-drawn or regular cursor, UI scale 85–130 % | Observed |
| Edge: failed load, corrupted save, offline | Unknown | Unknown |

## 2. Recreation blueprint (original game)

Reuse the stack in the main Build Guide (TypeScript, React + Vite, Three.js, Web Worker simulation, JSON data, IndexedDB). What this analysis changes or adds:

**Systems to add or reshape**

| # | System | Design for our game | Phase |
| --- | --- | --- | --- |
| 1 | **Stretchable lots** | A building is a parametric kit (base, wall, roof, floors). Dragging a rectangle regenerates the mesh to fit; catalogue marks `stretchable`, `ready-made`, `auto` | 3 and 6 |
| 2 | **Per-district style "pen"** | Style is a property of tiles, not of the city; new buildings take the style of the tile. Provide a district brush, "rebuild now" and hotkeys 1–9 | 3 and 7 |
| 3 | **Utility network feedback** | Lots show an icon when power/water/sewage is missing; HUD cards give supply / demand; coloured lines vs grey dashes for broken links; construction blocked until connected | 4 |
| 4 | **Social-feed advisor** | A feed fed by simulation events: severity, text template, source persona, fake likes. Advisors per domain with verbosity setting and duplicate folding | 5 |
| 5 | **Construction phase** | Every building has a crane/construction state with a duration and a completion post | 3 |
| 6 | **Region layer** | 2–4 simulated neighbour towns with role, population, tax, mood; trade deals; commuters | 6 and 8 |
| 7 | **Real calendar and seasons** | Start year setting; day/night length slider; seasons; weather presets | 9 |
| 8 | **Terrain-aware roads** | Profiles: follow terrain, constant grade, level; viaduct/tunnel steps; auto bridge over water; refusal when too steep unless an override is on | 2 |
| 9 | **Tool shell** | Category bar with hotkeys, collapsible card panel, tooltip with shortcut, hint strip, Esc cancels tool then pauses | 0 |
| 10 | **Modes** | Sandbox (∞ money, no disasters), Career, Campaigns, Challenges incl. Daily; a manual disaster panel | 10 |
| 11 | **Layers** | Overlay list: power, water, sewage, traffic, transport, smog, dirty water, garbage, approval, building info | 4 and 5 |

**Data files** (all content in JSON): `balance.json`, `buildings.json` (id, category, size, stretchable, cost, upkeep, capacity, radius, jobs/residents, style variants), `styles.json`, `roads.json`, `advisors.json` (persona, topics, thresholds, message templates), `feed-templates.json`, `quests.json`, `towns.json`.

**Simulation rules to implement** (values are ours to tune; reference numbers are only for scale): supply/demand per utility with radius coverage; construction requires connection; per-service capacity in people with radius; demand bars H/S/I/O; approval 0–100; daily balance report; neighbour towns growing toward a target population.

**Differences we should keep:** single-player and offline-first, playable on phones, no paid pass (per the main guide). Everything else in the table is fair game.

## 3. Agent workflow

Per feature, one agent session, in this order. Reuse the Master instructions from the main Build Guide.

1. **Spec step** — Agent reads this guide's feature row plus `/docs/PROGRESS.md` and writes `/docs/features/Fx-name.md`: goal, data schema, UI states, scenarios list (happy / edge / failure) copied from this guide, acceptance tests. No code yet.
2. **Test-first step** — Agent writes failing Vitest tests for the rules (e.g. "lot without water never starts construction"; "power supply < demand shows warning") and Playwright tests for the UI path.
3. **Build step** — Implement in small commits; data in JSON; no magic numbers.
4. **Scenario sweep** — Agent runs every scenario in the spec, captures a screenshot per scenario into `/docs/screenshots/Fx/`, and marks each **Done / Partial / Missing**.
5. **Owner playtest** — You play 10–20 minutes, send feedback with the template.
6. **Gap loop** — Any new scenario found goes back into the feature spec, tests and screenshots before approval.
7. **Approve and update** — Update `PROGRESS.md` and `DECISIONS.md`.

Model routing stays as in *AI Coding Tools & Models Plan*: hard parts (terrain roads, stretchable-lot meshes, traffic) with Claude; UI, data and feed templates with the cheaper agents.

Order of features for the agent: F2 camera/controls → F3 time → F4 roads → F9 terrain → F5 zones/lots → F6 utilities → F12 layers → F7 services → F10 districts/styles → F13 feed/advisors → F14 region → F11 transport → F8 decor → F15 modes/disasters → F16 saves/settings → F1 onboarding polish.

## 3b. Addendum — second play pass (loans, growth loop, failure cases)

Done on Nov 13, 2026 after the first pass. The Sandbox city was erased (with approval) to start the free campaign **Treasury on Fire**, because free accounts hold one city. Screenshots 33–63.

### A1. Growth loop (Observed)

- Zone → power (wind turbine) → water (water tower, 12K m³/day, radius 16 tiles) → **a house grew and 2 residents moved in** within about a game day at ×4. City stage label turned **"village"** (33, 34).
- Sewage was missing and the house still grew; its inspector showed **"sewage: none"** in red. So sewage is a warning, not a hard block (water and power were hard blocks). Effects of the missing sewage stayed Unknown.
- Buildings are placed in **three clicks**: select card, hover twice, click. They show "under construction" and only finish while the clock runs. Paused time freezes construction (this fooled the first pass).
- Cars and a bus appeared on the road once homes existed.

### A2. Building inspector (click a building) — Observed (35, 36)

- Header: name, density class (e.g. Low-Density Residential), level, footprint (1×2), style.
- **Manage tab:** Residents 2/4, Growth 1 of 3, Commute 6 min, Getting there by car, Land Value (modest), Cost, Upkeep, status badges (power ✓, water ✓, sewage ✗), **Upgrade to level 2 for ₵110 (+1 resident, taxes ₵9→₵13/day, pays back in 31 days)**, Built year, Historic District, Show / Orbit / Walk, Bulldoze. A "Ready to upgrade" hint appears on the map (green arrow) with cost and daily gain.
- **Building tab:** Stretch, One More, Move.
- Edge: upgrades are paid with money and have a payback estimate shown. Level 3 pays ×1.2 tax (from the Townsfolk text).

### A3. Townsfolk panel (click population) — Observed (37)

Population, employed, out of work, commute time; where they work (in city, commute to/from neighbours, vacancies); how they get around (driving, getting a lift, walking, in %); jobs filled / total per sector; a "What to build" hint; demand bars (Housing, Shops, Industry, Offices); wealth bands (Modest, Middle, Well-off, with the tax multiplier); schooling (pupils, school places, education coverage, with the note "no school: offices lack educated workers, so office demand is lower"); a "City chronicle" button.

### A4. Budget, taxes, loans — Observed (38, 48–53, 62)

| Item | Finding |
| --- | --- |
| Where | Click the money in the top bar. Sandbox shows "Money isn't counted: no income, no expenses, no loans" and only the decree list |
| Header | Treasury, Daily Income, Daily Expenses, Net per Day with a status ("treasury's empty", "treasury lasts N more days", "treasury's growing") |
| Money in & out | Income lines: Housing, Shops, Industry, Offices, Fares. Expense lines: Services, Loan, Goods imports, Transport |
| Taxes | Four sliders (Housing, Shops, Industry, Offices), range 0–**30 %**; each row shows ₡/day and an approval effect. Text: "Higher rate: more money, slower growth. Above 14 %, residents get angry". Test: housing 4 % → 30 % gave +₡17,000/day but **−25 approval** on that row; city approval fell from 98 % to 72 % over about 6 game hours |
| Service funding | Sliders per service (Police, Firefighters, Health, Education, Parks, Utilities, Roads), 0–100 %; each shows ₡/day and an approval effect. Test: Police 0 % = −2, Firefighters 0 % = −1, Health 0 % = −3 approval. Text: "Below 100 %: cheaper but less coverage. Below 70 %: residents grumble" |
| Decrees | One-day boosts: Cleanup Day, Founders' Day, Tax Holiday (free, approval effects) |
| **Bank / loan** | One loan at a time. First loan: **₡45,000, daily payment ₡2,250, about 20 more days**; shows "Left to repay", "Pay Off Now: ₡X" (disabled with "You're ₡N short. Payments come out on their own") |
| Pay off | Enabled once treasury ≥ payoff; toast "Loan paid off" |
| **Next offer** | After payoff the Bank offers a bigger loan: **"Take a ₡200,000 Loan"** repay ₡224,000 over 40 days (**12 % flat**), ₡5,632–5,705/day. Taking it credits the treasury at once ("The bank lent you ₡200,000") |
| Top Up Treasury | Buttons +₡10,000 and +₡25,000 add cash with **no change to the loan** (campaign helper, not a loan) |
| Failure | Treasury below zero is shown as "treasury's empty" with a red net; the campaign objective "Budget out of the red for 6 hours straight" treats it as the failing state. Career-mode game over ("voted out") exists per the Sandbox text but was not reached (Pass only) |
| Events | Story event "The bank raised the interest rate" (stage 3) changes loan terms mid-game |

### A5. Campaign "Treasury on Fire" (free) — Observed (42, 45–47, 54, 59–61, 63)

- Menu: Campaigns tab lists **6 Stories** (2 free: Treasury on Fire, Dark Windows) and **14 One-Style City** campaigns (one per style; 4 free), "0 of 20 completed, 0 of 120 ★", per-campaign map, duration in game days, reward (₡20,000), difficulty **Casual** (tips from Cubie, soft deadline) or **Advanced** (no tips, strict limit, less money).
- Starts on a ready-built 128×128 city: **3,053 residents, treasury −₡2,000, −₡583/day, 98 % approval**, with a ₡45,000 loan.
- Stages: (1) Stop the Bleeding: budget out of the red for 6 hours; (2) The Cause: An Expensive City: save ₡15,000 and run +₡1,500/day for a full day; (3) Dilemma: debt under a target and residents happy ≥ target. Each stage opens a popup; objectives show in a side card with ticks, "holding… Nh to go" timers, and bonus stars (average taxes ≤ 13 %, no service cut: each covers 55 % of homes).
- **Fork:** "The Bank or the Residents?" Option A **Refinance with the Bank**: taxes stay, debt grows (+₡15,000 principal, repaid with interest), goals debt < ₡45,000 and happy ≥ 72 %, deadline +2 days. Option B **Raise Taxes, Pay Off Debt**: taxes +3 points, debt < ₡15,000, happy ≥ 60 %, the Union "hits the square". After choosing A: loan ₡215,000, repay ₡238,621, ₡11,981/day (daily payment more than doubled).
- Scenario launch uses URL parameters (`?size=128&scenario=economy`).
- Stage 1 finished within a few game hours at 30 % housing tax: the objectives are easy to game, which is a design risk to avoid.

### A6. Placement rules and failures — Observed (06, 31, 55–57)

- Tooltip shows size, floors, cost, coverage and variant count (Police Commissariat: 3×2, 2-story, ₡11,900, covers 40,000 residents, up to 122 min drive, 12 variants).
- Building shape tools appear when placing: shape presets (rectangle, L, U, ring), Section, Brush, Shape, Cutout, Fill, floor stepper (1–4), variant, rotation.
- **Failure messages:** "Blocked by Motel with a Neon Arrow and 1 more" and "Blocked by Formal Garden and 1 more" (names the first blocker plus a count). No red ghost needed to know why.
- Success toast: "<Building> is under construction"; money is deducted at once (₡11,900 for the police station).
- Service overlay while placing: "100 % of residents covered … Shaded where the police can get to in time. If there aren't enough patrols for everyone, the farthest homes are the first left unprotected." Existing stations show map pins.
- Disaster tool is armed with a hover label ("Set fire to District Clinic, Right-click / Esc to cancel"); the actual fire and fire-service response were **not** observed.

### A7. Free vs Pass, accounts, saves — Observed (39–44)

- **Pass ("Anti-Bot Pass"):** $0.50/month, **$5.99 per year** or **$10.99 once**, no auto-renewal, pay by card or crypto on the website in a new tab. Free vs Pass table: Styles 3 vs 14, Maps 3 vs 20, Map size up to 128 vs up to 384, Terrain 1 vs 10, Cities **1** vs unlimited, Walks and zombies no vs yes, Career and challenges no vs yes, Today's Leaderboard unranked vs yes.
- The paywall pops up from the top-right **City Walk** button and from Career.
- **One-city limit:** starting a new city shows "Start a new city? <name> will be erased" with Keep / Erase and Start and a Pass upsell. A separate "Save your city?" prompt (Cancel / Don't Save / Save) appears before New Game.
- 20 maps (free: River, Wooded Hills, CityRT): Wooded Hills, The Bay, Lake Country, Islands, Delta, Gorge, Island on a Spit, Mountain Resort, Mesas, Volcano, Peninsula, Green Hills, Mountain Pass, Lagoon, Oasis, Upper Town, High Bank, Valley.
- New Game tabs: Free Play, Campaigns, Career, Challenges, Online. The Challenges and Online contents were not opened.
- **Not purchased or unlocked:** nothing was bought; no Pass-only feature was tested.

### A8. Catalog reading limit

The request was to place every asset. There are hundreds of cards (Housing 44, Shops 43, Industry 22, Offices 13, Services 18, Utilities 16, Parks about 80, Surfaces about 60, Landmarks 10+). Each placement takes about 3 tool calls plus a screenshot, and dense city blocks refuse most placements, so I placed one representative per category: wind turbine, water tower, Police Commissariat, and zoned houses, and read the cards' stats and tooltips for the rest. **Unplaced assets are marked Unknown**, not Observed.

## 3c. Addendum — third pass (catalogs, events, modes)

Screenshots 64–76. Full asset lists are in *CityRT Catalog Data.md*.

### B1. Catalog completeness — Observed

Every placeable category was read in full (names, cost, jobs/residents/coverage): Roads, Utilities, Housing 44, Shops 43, Offices 13, Industry 22, Services 18, Landmarks 21, Parks (17+4+4+5+33+22), Surfaces about 70, Yard Decor (26 of 8 tabs). **Placed for real:** wind turbine, water tower, zoned houses, Police Commissariat. Everything else is catalogued but its in-world behaviour is Unknown.

### B2. City stages and unlocks — Observed

- Stage labels on the top-left city card: **village → town ("next: 4,000") → city ("next: 10,000")**. The city moved from town to city when residents passed 4,000.
- Cards carry lock labels: "City, 4,000" (Business Tower), "locked" (Hôtel-Dieu Hospital), "new" (Mayor's House), "mayor's reward" (Mayor's Statue). So unlocks come from population thresholds and rewards.
- Chronicle (click population, then City chronicle): current year and **era name** ("Postwar Years"), "the city is N years old", a residents-by-decade bar chart, "Homes by Era" (Turn of the Century / Interwar Years / Postwar Years counts), "Old-Timers" (buildings older than the city), and a History log (e.g. "1950 City founded"). Screenshot 68.

### B3. Service buildings — Observed (67, 73)

- Inspector for a service (District Clinic): jobs filled/total, "Serves 976 / 11,550 residents (578 patients/day, 8 % load)", reach by road in km, **parking model** ("15 spaces short: 23 cars here by day, 8 in own spaces, 15 with no space; no lot with free spaces within 120 m: build one nearby"), Switch off, power/water/sewage badges, **Equip (1/2) for ₡6,420** (reach +9 %, capacity 1,650→2,475, upkeep +₡68), Built year, Historic District, Show/Orbit/Walk, Bulldoze.
- Placement warning: "No access yet. Construction will wait until you run a street to it" (service ghost with no road).
- Coverage overlay while placing a service shows % of residents covered and map pins for existing stations.

### B4. Neighbour events and trade — Observed (65, 66)

- A neighbour (New Crossroads) posted a request card: "Something important broke down… asking for 14K m³ (sewage) for 6 days and paying almost double: ₡7.7 per unit. +₡108/day for 6 days (≈ ₡647). Answer within 4 days" with **Help / Decline** buttons.
- Accepting reduced our sewage capacity meter by 14 (90 → 76) and added income. This is the **Deals** feature of the Region panel in action: sell spare utility capacity to neighbours.
- A 7-day income/expense line chart appears in the Budget after about a week of game time (64).

### B5. Disasters — Partly observed (69, 73)

- Selecting Fire arms the tool; the hover label reads "Set fire to <building> (Right-click / Esc to cancel)". My first clicks only showed the label; **a fire pin (flame icon on a building) appeared some game time later**, and had gone by the next screenshot. Fire spread and service response were not tracked. With firefighters funded at 0 % the effect is Unknown.
- Disasters stay listed in the campaign; Sandbox says "no disasters".

### B6. Challenges and Online — Observed (70–72)

- **Challenges:** 23 challenges, 138 stars. Three ways: **Daily Challenge** (free; same for everyone, new at midnight; today "Rush Hour + Drought" on "CityRT, a city in trouble, 5 d"; goals: traffic jams ≤ 10 % for 24 h, enough water for 12 h, population ≥ 5,250; daily bonus "no abandoned buildings at the end"; speed star "under 3 days"; streak counter; leaderboard "nobody yet"; replay any of the last 6 days), **Ready-Made** (Pass: 9 crises × 14 styles), **Custom Challenge** (Pass: combine rules and set a goal).
- **Online:** "One city for two or more mayors: one treasury, building in real time." Host chooses map and mode (Sandbox default), creates a room, copies a link; friends join with an 8-character code or link; player faces and a "+" invite button in the top right. Rules: **shared treasury** (whoever builds pays), **first come first built** on a tile, **undo is yours only**; host controls time, taxes and saving; cursors of others visible. Screenshot 71.

### B7. Other findings

- Upgrade hints: a green up-arrow pin over a building plus a card "Ready to upgrade: level 2 for ₡X, +₡Y a day".
- The HUD top-left pill shows the stage and next threshold; the clock keeps running while panels are open unless "Pause time in menus" is on.
- Feed badge on the newspaper icon counts unread posts; clicking it shows a "Feed: What residents and Cubie are posting. Click to collapse" tooltip.
- Free campaigns and the Daily Challenge use the one free city slot, so playing them erases the current city (with a confirm).

### B8. Still not observed

Raise-Taxes branch of the fork, fire spread and response, tornado/earthquake/meteor, the 7 other Yard tabs, Metro (Pass), Walk mode (Pass), Career game-over, bulldoze confirm, road-over-river bridge, terrain edits on built land, the effect of 0 % funding on crime/fire/health beyond the approval numbers, and mobile or offline behaviour.

## 3d. Addendum — fourth pass (disasters, bulldoze, terrain)

Screenshots 77–91. All Observed in the free campaign city (about 3,700 residents, firefighters funded at 0 %).

### C1. Disasters (More → Disasters) — Observed

| Disaster | Behaviour |
| --- | --- |
| Tornado | Tool label: "Tornado goes here. Click for a random path, drag to set one, right-click / Esc to cancel". After the click an alert card appears: "Tornado in the city. The red arrow shows where it's headed. You can rebuild the ruins afterward." with **Show** and **Pause** buttons. Result: buildings turned to ruins, residents fell 4,080 → 3,706 and approval 64 % → 60 % |
| Earthquake | Preview shows a **radius circle**; "Earthquake goes here. Click to start". Result: ruins (e.g. "Ruins: Canteen, click to rebuild or clear"), **secondary fires** on damaged buildings, 3 wrecked street tiles, approval fell 55 % → 49 % over about 2 game hours |
| Meteor | "Meteor goes here"; then an alert "Meteor has landed. The shadow on the ground marks the impact." with Show / Pause; leaves a **crater** mark on the map |
| Fire | Tool label "Set fire to <building>"; a flame pin appeared on a building a short time later. Spread and response were not tracked (the fire had gone by the next look) |
| Zombie Apocalypse | Pass-locked |

**Aftermath tools** appear on the same panel with live counts and prices: "Clear the rubble: all ruins at once, the lots are free again, ₡1,020 for 19 ruins" (price fell to ₡204 / 6 ruins as ruins were cleared or rebuilt on their own) and "Repair the streets ₡180 (wrecked streets: 3 tiles)". Clearing shows a toast "Ruins cleared: 6. The lots are free again." Residents recovered from 3,706 to 3,756 within about 2 game hours. Disasters can be cancelled with right-click or Esc before the click.

### C2. Bulldoze (B) — Observed (87, 88)

- Hover label names the target and the rule: "Gallery Courtyard: **no refund: you didn't build it; the lot stays empty until tomorrow**". Buildings you placed yourself would refund (Inferred).
- One click demolishes with **no confirm dialog**; a "1 zone tile" tag remains so the lot can regrow the next day. Residents dropped by 25 at once.

### C3. Terrain on built land (\\) — Observed (90, 91)

- Brush label shows live numbers: "Raise +2.6 m, ≈ ₡299/s, M, strength 50 %, **holding the ground: road**". On a built area: "Raise +0.0 m, = ₡1/s, … holding the ground: house, road". So terrain edits **cost money per second of brushing** and **cannot move ground under houses or roads**; the label names the blockers.
- The grid and brush ring appear on hover; a hint line reads "hold and drag: the ground rises".

### C4. Neighbour deals recur — Observed (81)

A second neighbour (Tollgate) sent the same kind of sewage request (15K m³ for 6 days at ₡7.7 per unit, answer within 3 days). So the deal generator rotates neighbours and resources, and requests expire.

### C5. Service inspector — Kindergarten — Observed (81)

Serves 524 / 1,800 kids (29 % load), reach 1.2 km **on foot** (schools use walking distance, clinics use road distance), jobs 10/15, parking 5 spaces short, upkeep **₡129/day** with a **Switch off** button that shows the daily saving, Equip (1/2) ₡3,950 (+9 % reach, places 108 → 162, upkeep +₡37), built 1931.

### C6. Still unobserved after this pass

Fire spread rules and what firefighter funding changes, bridge auto-build over water (the river was off-screen), viaduct/tunnel results, metro and walk mode (Pass), Career game-over, Raise-Taxes fork branch, the 7 other Yard tabs, and any mobile behaviour.

## 3e. Addendum — fifth pass (layers, profile, albums, mobile, bridge, fire)

Screenshots 92–105. All Observed unless marked.

### D1. Map layers — 19 overlays, each with a live explainer card

Layers (key I): Building Info, Power, Water, Sewage, Traffic jams, Transport, Smog, Dirty Water, Garbage, Approval rating, Police, Firefighters, Health, Education, Parks, District Styles, Land Value, Elevation, Eras & Heritage. Each opens a left card with a headline number and a plain sentence:
- **Power / Water / Sewage:** "108 / 81 MW", "114 (73K m³/day)", "90 / 68K m³/day": "enough for everyone, with some to spare. Coloured pipes mean the network works; gray dashes mean it doesn't."
- **Traffic jams:** "11 min commute. Traffic's moving: only 0.2 % of streets are busy. Avenues, a detour down a parallel street, and buses all help." Colour scale clear → busy → jammed.
- **Transport:** "329 riders a day", mode split bar, "54 % of residents have a stop nearby", per-line rows ("Bus 1") and "+ New line"; green homes have a stop nearby, red are far.
- **Smog:** "15 of 137 homes in smog. It's smoky around factories and CHP plants. **Smoke drifts east** (wind direction). Keep factories away from homes. Pins mark the dirtiest spots", hover shows "smoky, 54 %". Pollution therefore has a **wind direction**.
- **Dirty Water:** "0 of 137 homes in damp and stink. The river's clean enough to swim in. A Sewage Treatment Plant is far cleaner than a Sewage Outfall."
- **Garbage:** "0 of 137 homes buried in garbage. Throws out 53 t/day, landfills take 94, Landfill 81 %, first to fill up: ~4 days left. Garbage trucks drive the streets: across a river with no bridge, or far from a landfill, garbage piles up. Dirt lowers land value and makes residents angry."
- **Approval rating:** "61 % of residents back you", bar grumbling / so-so / happy, and **"Biggest gripes"** generated from the real causes ("residential tax at 30 %: residents count every penny; health cut to 0 %: long lines at the doctor's; smoke from the stacks has people coughing"), a "Why?" link, and a colour wash of streets and yards showing how people there feel.
- **Police / Fire / Health / Education / Parks:** "100 % of residents covered", rule sentences: "shaded where the police can get to in time … the farthest homes are the first left unprotected"; schools and parks use **walking** distance; each has a "Build …" shortcut button.
- **District Styles:** tiles per style (European 1,065, Slavic 749, American 563), "Pale tiles: the map picked the style. Use Districts to repaint with a brush."
- **Land Value:** colour scale modest → upscale → elite; "Parks, services, and water nearby raise land value, and richer homes grow there."
- **Elevation:** contours every 5 m (bold every 25 m), zoom-dependent spacing, and **slope rules**: up to 8 % builds as on flat ground; 8–20 % "houses on a plinth, costlier"; 20–35 % "houses with a lower floor, costly"; over 35 % "too steep". Contours also appear automatically while Terrain, Roads or Zones is in hand.
- **Eras & Heritage:** counts by build era ("The Concrete Age 1969: 230 homes", Turn of the Century 1900–1919, Interwar 1920–1944, Postwar 1945–1964) and "No historic districts yet: click an old home, then **Historic District**" (a heritage-protection feature).

### D2. Mayor Profile (menu) — Observed (94)

"Mayor ID": name, **career rank ladder Village Head → Town Head → Mayor → Governor**, minutes played, cities in album, personal record, campaign stars (2/60). **15 badges** with progress bars: First Blueprint, Small Town (500 residents), City (2,000), Metropolis (10,000), Storyteller (finish a campaign), Three Stars, Full Treasury (₡500,000), Hour at the Drawing Board, Seven Pens (districts in seven styles), Globetrotter (three maps), Hundred Days, Elbow Room (large map), Mayor, Governor, Online. A "Pens" collection shows 3 of 14 styles used.

### D3. Saves album and main menu — Observed (92, 93)

- Album card: thumbnail, mode tag (Campaign), name, "Autosave", map and size, residents, money, day, rank, "autosaved just now", **Play / Clear / download**. Footer: "1 save, 295 KB of ~2.7 GB the browser allows"; **Import from File**; New Game. Free = one slot; more cities need Pass.
- Wide-screen main menu shows a **What's New** changelog (dated entries with tags Pass / BETA: new styles, new terrain tools, 13 new maps, streets at any angle with roundabouts/viaducts/bridges/tunnels, public transport, driving), a **desktop download** panel (Windows / Mac M1+ / Mac Intel, "same cities") and the Pass panel. The "Or play in the browser" button continues in the tab.

### D4. Campaign completion — Observed (95)

When all goals were met the objective card turned into **"Cleared ★★☆. The city's yours, keep playing"** (two of three stars; a bonus star was missed) and the city continues in free play. Mayor Profile awarded the **Storyteller** badge and counted 2/60 campaign stars.

### D5. Roads: auto bridge — Observed (102, 103)

Dragging a road from a street across the river produced a **bridge deck over the water with no extra step**. Confirms the loading tip. Garbage layer text adds that trucks need a bridge to cross a river.

### D6. Fire — Observed (104, 105)

Clicking a building with the Fire tool set it burning; clicking it again showed "**Already burning: Baroque Gabled Houses**" (duplicate-ignite guard). With 100 % fire coverage the fire was out within about 15 game minutes, no spread seen and residents barely moved (3,819 → 3,812 → 3,816). Spread without coverage remains untested.

### D7. Mobile — Observed (100)

Opening the game on a 375 px phone viewport redirects to an app page: "**We strongly recommend playing on a PC or laptop**", plus **install-as-app steps** (Chrome menu ⋮ → Install app / Add to Home screen). So the game is PWA-installable but not designed for phones; no phone UI was shown.

### D8. Yard Decor tabs — Observed (75, 101)

Tabs: Leisure 26 (benches, picnic, bistro sets, bandstand), Play & Sport 14 (Snail Hopscotch ₡20 … Play Fortress ₡4,000), Water 14 (Pond Edge ₡40/m, Canal ₡90/m, fountains up to ₡5,000), Garden 20 (hedges ₡30/m … Rose Garden ₡1,200), Power 7 (lamps ₡140–₡900), one more 17-item tab (name not read), Household 10 (bins, bike share, clock), Fences & Paths 23 (paths ₡14/m … Colonnade ₡260/m, plazas ₡500–₡600), and a 1,481-item library count. Items are priced **per piece or per metre**.

## 3f. Addendum — sixth pass (one full check-play, day 65)

Screenshots 106–113. All Observed. The campaign city had kept running to day 65: 3,900 residents, ₵1.4 M, approval 38 % (30 % housing tax and cut services still set), and the **landfill was full** (garbage meter 0, red).

- **Welcome screen (F1):** tabs "Where to start" and "Keys"; a compact controls table and three starter tips (style pen, stretching buildings, "Ctrl+Z undoes anything, and you get your money back"). (106)
- **Region → Deals tab (new):** per neighbour, per resource: our surplus or shortage, a quantity stepper and **Sell** (e.g. 13 MW → +₵261/day) or **Hand over** (garbage shortage: we pay ₵628/day to send 21 t). Player-initiated trade, not only incoming requests. (107)
- **Region → Manager tab (new):** "District manager — unlocks at 6,000 residents. Hand a finished district over to the manager. They'll buy extra power and water, keep services running, and deal with complaints." (108)
- **Neighbour memory and joint projects (new):** cards show "They remember: help when asked +15, a request left unanswered −5 / −13"; a request to build a **shortcut road together** (our share ₵5,306 up front; Chip in / Decline). After Chip in the town turned **friendly** and its growth target rose 12,500 → 13,000. Neighbour news lines change needs (drought → buy water; new cannery → need power, water, workers; elected a mayor, tax stays). A resort town was **luring our residents** ("life's nicer there right now", 57 commute here). This corrects the earlier inference that ignoring a request has no penalty. (109, 110)
- **Bus line card (new):** colour picker, "Bus, stops: 20, loop", buses stepper (6), fare stepper (₵2), 337 riders a day, load 24 %, every 12 min, circle 70 min, waiting now, fares ₵674/day vs expenses ₵780/day, warning "A stop is gone: the line passes by" with "Take off the line", Route / Pause / Delete. (111)
- **Inspector extras:** home parking at night ("14 cars at home at night: 8 in their own spaces, 6 with no space") and a timed failure badge "garbage for 6 d: landfill full". (112)
- **Historic district flow:** the inspector's "Historic District…" opens the **Districts outline tool**: "Outline a block and name it. Then you can declare it historic." Named districts are drawn by outlining a block, separate from the style brush. (113)

All of these are now in the specs: [industry-trade](docs/specs/industry-trade.md), [public-transport](docs/specs/public-transport.md), [districts](docs/specs/districts.md), [buildings](docs/specs/buildings.md); E-DEAL-02 corrected in the Agent Build Spec.

## 3g. Addendum — seventh pass (hands-on build tests: roads, buildings, utilities)

Screenshots 114–123. All Observed in the campaign city (paused while testing).

### G1. Road tools (tooltips read in game)

| Tool | Behaviour (reference wording summarised) |
| --- | --- |
| Straight | Along the grid: straight or an L |
| Free-angle | A straight road at any angle; drag from point to point, across streets and into them |
| Curved | Move the mouse like a pencil; the road follows in a smooth line |
| Arc | Click start, a point it passes through, and the end; further clicks continue it; Esc stops |
| Replace | Drag over a road to turn it into the picked type; the same one-way flips its direction |
| Repaint | Hover a road and click; the stretch up to the junction gets the selected paving |
| Level − / 0 / + | "On the ground"; **+1 "Higher: the road rises on pillars, an overpass above streets and rivers"**; **−1 "Lower: the road goes underground, a tunnel"** |
| Bridge over water (by style) | Bridge look follows the pen's style: pedestrian bridge for pedestrian streets, rural for dirt roads, regular otherwise |
| Roundabout | Point at a junction and click: it becomes a roundabout; click a roundabout to turn it back (button not shown in every toolbar layout; not placed in this test) |
| Highway | Its toolbar shows fewer shapes (straight, free, replace) |

### G2. Road build results and blockers

| Test | Result |
| --- | --- |
| Free-angle street from an existing road | Built; ₵1,080 for a short street |
| Street starting on empty grass | **Built** (roads need not start from a road); ₵720 |
| Elevated road (+1) | Built on pillars; ₵3,240 for a similar length (about 4× a street) |
| Tunnel (−1) on flat ground | Built underground (no hill needed); ₵2,860 |
| Road through houses | **Refused: "Can't build the road here: a house is in the way"** |
| Click as a road where no road fits | Refused: "The road can't go here" |
| Road almost parallel over an existing road (very shallow angle) | **Accepted**; only the non-overlapping part was added (₵600); no angle warning |
| Very short drag (a few pixels) | Silently ignored; no message, no cost |
| Road dragged lengthwise along the river | **Accepted** as a long water-side/bridge stretch (₵1,680); no span-limit message |
| Highway drawn straight out of a street | **Accepted**: highway joins the street directly; **no ramp required** |
| Ctrl+Z after a road | "Undone: Road"; **exact refund** (+₵1,680) |

### G3. Placing buildings

- Card tooltip on the ghost: size, cost, jobs, variant ("Bakery 1×1, ₵1,000, 7 jobs, Variant 1/12"). Placement bar: style pen, **Fill**, variant ◀ ▶, **Front** (auto-turned to face the street, shown as "Front: south"), R to rotate; Grid / Free toggle.
- Dragging a stretched bakery cost **₵1,400** instead of ₵1,000 (price scales with size) and showed "Bakery is under construction".
- **Blockers seen:** "Water is in the way" · "Won't fit here: a neighbouring house is in the way" · "The street's sidewalk is in the way". Stretch limits shown as "8 m (1 tile, max)" and "16 m (2 tiles, max)".

### G4. Utilities

- Sewage outfall ghost: "1×1, ₵3,000, 20K m³ of sewage/day, radius 6 tiles"; away from water: **"Sewage Outfall goes on the shore of a river or pond"**. The Sewage layer highlights the roads that carry pipes; unconnected new roads show as disconnected.
- Landfill: "3×3, ₵6,000, 90 t/day, radius 6 tiles", 13 jobs. Placed it next to a new road; the city's garbage meter went **0 → 125** within about one game hour, ending the "landfill full" problem.

### G5. What this means for our approved specs

The reference is **more permissive** than several rules in our approved road specs. These are now flagged with `REVIEW:` in [roads](docs/specs/roads.md), [road-structures](docs/specs/road-structures.md) and [junctions](docs/specs/junctions.md). Our rules are still valid design choices; the owner decides whether to keep them stricter than the reference.

## 3h. Addendum — eighth pass (American catalogue page, 2026-11-14)

Screenshots 124–127, taken from the public catalogue page (`/en/catalog?style=american`), no login. **Behaviour and layout reference only**: the building art in them must not be used to design our buildings (see section 6). Used to check how a catalogue browser works and to make sure our MVP names do not repeat theirs.

| Observed | Notes |
| --- | --- |
| Page layout | Back (Esc) at top-left, title and short tagline; a row of style chips (14 styles + All Styles), then category chips (All, Housing, Shops, Offices, Industry, Services, Parks, Landmarks, Utilities); a count ("112 buildings") on the right. (124) |
| Card grid | Four columns; each card is a 3D thumbnail on a round plinth, the name and the style tag. Cards load as you scroll. (124, 125) |
| Filters | Category chip narrows the grid and updates the count. (125) |
| Card detail | Click opens a modal: large 3D view (blank while loading, then the model), name, style and category tags, close (×). No cost, size or capacity on this page. (126, 127) |
| American counts | Housing 25, Shops 32, Offices 11, Industry 11, Services 12, Parks 10, Landmarks 10, Utilities 1 (112 total). |

**What we take:** a style filter + category filter + count + model preview is a clear flow for our catalogue browser (building-catalog spec, Phase 13); we add size, cost and capacity to our card, which theirs lacks. **Names:** five of our MVP names came too close to theirs and were renamed (see DECISIONS 2026-11-14).

## 3i. Addendum — ninth pass (live road play test, 2026-11-15)

Screenshots 128–142, played live (River map, Sandbox, 1440 × 900). **Behaviour reference only.** Full comparison and update plan: [`docs/reviews/phase-2-roads-vs-cityrt-live.md`](docs/reviews/phase-2-roads-vs-cityrt-live.md).

| No. | Shows |
| --- | --- |
| 128 | Road panel open, hover pill with price per tile, local grid around the cursor |
| 129 | Straight tool drag = two grid legs (L-shape) with per-leg length labels and the main pill |
| 130 | Drag crossing an existing road (allowed, becomes a crossroads) |
| 131 | Hover over the river: bridge price per tile, height and slope |
| 132 | Drag across the river: pill with bridge tile count and "not linked to the city" warning |
| 133 | Automatic bridge built (ramps, deck, lamps) |
| 134 | Pencil curve tool mid-drag: length, turn, radius, price |
| 135 | Curve joined to a road: T-junction with crosswalks added |
| 136 | Level +1 drag: viaduct tile count and side-view profile in the pill |
| 137 | Viaduct built passing over another road |
| 138 | Level −1 across the river: red marks only on water tiles, "no road under the water" |
| 139 | Level −1 on land: tunnel pill |
| 140 | Roundabout tool: size and island choices, hover price on a junction |
| 141 | Arc tool waiting for the bend-point click |
| 142 | Single click: one-tile dead end with a turning bulb |

## 4. Coverage summary

| Area | Observed | Inferred | Unknown | Screenshots |
| --- | --- | --- | --- | --- |
| F1 Menus / onboarding | most | few | tutorial steps 6–10 | 01 plus notes |
| F2 Camera / controls | full key list | — | walk mode, search | 26 |
| F3 Time / weather | full panel | — | speed edge cases | 28 |
| F4 Roads | cost list, drawing, junction | roundabout, bridge | water crossing, steep refusal | 10 |
| F5 Zones / buildings | panels, no-power failure | growth | growth, levels, abandonment | 03, 04, 12, 13, 18 |
| F6 Utilities | catalog, turbine build, HUD counters | water network | water/sewage placement result | 05, 06, 07, 31 |
| F7 Services | catalog and advisor lines | coverage effects | crime/fire/health effects | 09, 24 |
| F8 Parks / landmarks / surfaces | catalogs | bonuses | placement | 14, 15, 17 |
| F9 Terrain | tools and hotkeys | — | edge cases | 16 |
| F10 Districts | 14 styles, brush | free-tier styles | rebuild behaviour | 22 |
| F11 Transport | catalog | — | all behaviour | 08 |
| F12 Layers | list | meaning of H/S/I/O | overlay visuals | 20 |
| F13 Feed / advisors | feed, advisors, quests | Chronicle | Chronicle screen | 04, 24, 30, 32 |
| F14 Region | panel | — | trade deals | 23 |
| F15 Modes / disasters | menu, panel | Career rules | all other modes | 21 |
| F16 Save / settings | all tabs | — | corrupt/offline | 25, 27, 29 |

Overall: UI surface and catalogs are well covered; **simulation behaviour is not**, because no residents ever moved in.

## 5. Remaining gaps (not covered)

**FINAL STATUS (after pass 5, sections 3b–3e).** The numbered list below is the original pass-1 list; most items are now closed. What is **truly still open**, and why:

| # | Open item | Why it is open |
| --- | --- | --- |
| G1 | Career mode rules and game-over ("voted out"), rank ladder requirements | Pass-only; not bought |
| G2 | Walk mode, driving, zombies, metro lines, bus line drawing and ridership logic | Pass-only (Transport and City Walk); only catalog and layer text seen |
| G3 | The 11 other styles and 17 other maps | Pass-only; only European (and glimpses of Slavic, American) seen; free-style list not verified |
| G4 | Fire spread **without** fire coverage; chain reactions; casualties | Fire was out in minutes with 100 % coverage; not retested at 0 % |
| G5 | Raise-Taxes branch of the "Bank or Residents" fork; other campaigns' stories; Advanced difficulty numbers | One free campaign only; branch was not chosen |
| G6 | Exact formulas (growth timing, demand, approval curve, crime/health, traffic, wealth) | Not visible in UI; only inferred from numbers; see spec section 14 |
| G7 | Stages beyond "city" (10,000+), what 10k/25k/50k unlock | City is at 3,800 residents |
| G8 | Custom/Ready-Made challenges, leaderboard, quests content, Online room play | Pass-only or needs a second player |
| G9 | The unnamed 17-item Yard tab and each individual building's in-world behaviour (only 4 placed) | Hundreds of cards; catalogued, not placed |
| G10 | Offline/PWA behaviour, account sync across devices, corrupted-save handling | Not testable from this browser pane |
| G11 | Sound, music, performance numbers (FPS), accessibility beyond settings | Not measurable here |
| G12 | District "Historic District" action, Region "Manager" tab, metro station placement | Not opened/placed |

Everything else in the original list is now documented: growth loop (3b A1), loans and budget (3b A4, spec 5.6), campaign flow (3b A5, 3e D4), placement rules (3b A6), disasters (3d), bulldoze/terrain (3d), catalogs (Catalog Data), layers/profile/albums/mobile/bridge/fire/yard (3e).

**Earlier status line:** gap 1 (growth loop) was closed for power and water in pass 2; gap 3 (economy, taxes, loans) was closed for the free campaign.

Each of these should be closed in a later pass; the guide and screenshots must then be updated.

1. **House growth loop:** zone → utilities connected → construction → move-in → levels. Needs a reliable way to place a water tower and sewage outfall (placement clicks failed), then run at ×4.
2. **Failure cases with residents:** unemployment, abandonment, crime, fire spreading, sickness, power cuts after growth, bankruptcy (Career only).
3. **Economy:** taxes, budget panel, prices, loans. Sandbox hides them; needs a Career or Pass account.
4. **Traffic and transport behaviour:** congestion, bus routes, metro, commute time.
5. **Region trade and deals:** what Trade and Deals actually do.
6. **Campaigns, Challenges, Daily Challenge, Online, Walk mode, Mayor Profile, Chronicle screen, Quests** contents.
7. **Tutorial steps 6–10** and unlock progression by population (village to metropolis).
8. **Roads:** bridging over the river, steep-slope refusal message, roundabout placement, viaduct and tunnel results, demolition (Bulldoze) cases.
9. **Terrain edits** that conflict with existing buildings or roads.
10. **Offline, save corruption, sign-out, cross-device load**, mobile behaviour.
11. **Performance** on large maps, and whether LOD and instancing are used (only the settings menu was seen).
12. **Free vs Pass boundaries:** exactly which three styles and maps are free.

## 6. Legal and originality checklist for the recreation

- [ ] Own game name, logo, currency symbol and character names (no "Cubie", "₵" or reference building names)
- [ ] Own 3D models, textures, UI art and sounds, with sources logged in `ASSETS.md`
- [ ] Own text for advisors, feed posts, tips and tutorials
- [ ] Own style names and landmarks (reference list is for variety only)
- [ ] Screenshots in `/screenshots` stay private and are not shipped or published
