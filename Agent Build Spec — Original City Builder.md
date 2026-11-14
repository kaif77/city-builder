# Agent Build Spec — Original City Builder

Nov 13, 2026 · @Kaif

This is the document an AI coding agent builds from. It turns the research in *CityRT Analysis and Recreation Guide.md* and *CityRT Catalog Data.md* into concrete modules, data schemas, rules with starting numbers, UI text, edge-case tests and phase prompts. It describes an **original** game. Nothing here may be copied from the reference: no names, art, text, sounds, code or data.

**Read order for an agent:** this spec → *City Builder Game — AI Agent Build Guide.md* (Master instructions, phases, feedback loop) → `/docs/PROGRESS.md`.

**Labels used below:** **[Obs]** the reference did this (seen in play); **[Inf]** inferred from numbers seen; **[Our]** our own design decision; **[Tune]** a starting value the agent must put in `balance.json` and tune with the 50-year simulation test.

---

## 1. Product definition

- Browser game, single-player, free, offline-first, saves on the device. 3D low-poly warm look. Desktop first, phone playable [Our].
- Pillars: (1) draw roads and paint zones, buildings grow by themselves; (2) every building needs power and water and a street; (3) money, taxes, services and approval stay in tension; (4) the city talks back through a feed of short posts; (5) many small content pieces (catalogue, styles, challenges) on top of one rule engine.
- Modes: Sandbox (∞ money, no failure), Campaign (scripted stages), Challenge (one rule or crisis, daily), Career (open play with real money and loans). Optional later: co-op [Our].
- Not in scope for v1: online multiplayer, paid pass, accounts [Our]. Co-op is a post-launch backlog item (spec in section 14).

## 2. Architecture

```text
/src/engine      pure TypeScript simulation (no DOM): world, grid, roads, lots, utilities, services,
                 economy, loans, approval, disasters, neighbours, time, events, scenario runner
/src/worker      Web Worker host: runs engine tick, posts snapshots/diffs to the UI
/src/render      Three.js scene: terrain, roads, instanced buildings, trees, water, sky, overlays
/src/ui          React: HUD, tool bar, panels, inspector, feed, modals
/src/data        JSON: balance, buildings, roads, utilities, services, styles, advisors, feed templates,
                 scenarios, challenges, towns
/src/save        IndexedDB, versioned saves, migrations, export/import
/src/i18n        text catalogue (all player-facing strings live here, none in code)
/tests           unit (Vitest), scenario (headless engine), UI smoke (Playwright)
/docs            PROGRESS.md DECISIONS.md ASSETS.md BACKLOG.md features/ screenshots/
```

**Data flow:** UI sends *commands* (`PlaceBuilding`, `DrawRoad`, `PaintZone`, `Bulldoze`, `SetTax`, `SetFunding`, `TakeLoan`, `RepayLoan`, `Disaster`, `SetSpeed`, …) → worker validates and applies → engine emits *events* (`BuildingCompleted`, `Warning`, `StageChanged`, `PostCreated`, …) and a compact *snapshot diff* → UI renders. Undo/redo works on the command log [Obs: Ctrl+Z / Ctrl+Y].

**Determinism:** the engine takes a seed; same seed + same commands = same city. Needed for tests, challenges ("same for everyone") and daily replays [Our].

**Tick order (one game minute):** time → construction → utilities network solve → services coverage → households & jobs → demand → growth/decay → economy (accrue) → approval → events/posts → scenario goals. At midnight: daily close (taxes, upkeep, loan payment, report post, deal expiry, regrow emptied lots).

**Performance budget [Our]:** 60 FPS on a mid laptop at 4,000 buildings; engine tick < 4 ms at 128×128; instanced meshes, chunked terrain, LOD for far buildings.

## 3. World model

- Map: square grid of cells; default 128×128 cells, "1 km per side" [Obs]. Sizes 128 / 256 / 384 [Our]. Heights as float grid; water level; terrain type per cell.
- Entities: `Road`, `Lot` (zone tiles), `Building`, `Prop` (yard decor), `Surface` (paint), `Tree`, `Field`, `Ruin`, `Vehicle`, `Citizen` (aggregate, not individual, in v1).
- Road graph: nodes at ends and junctions; edges carry profile id, lanes, height profile. Junction auto-created when a new road meets another [Obs: T-junction, crosswalks, kerbs, lamps built automatically].
- Zones are painted on cells next to roads; one zone = type + style + density tier [Obs: Houses, Townhouses & Houses, Apartment Blocks, Small Shops, Malls, Industrial, Offices, Dezone].
- **Style is a property of cells**, not of the city [Obs]. 14 styles planned [Our]; ship 3 free at v1 and add the rest.
- Calendar: starts at a configurable year (default 1950) [Obs]; **default 24 real minutes per game day at ×1**, adjustable [Obs slider "24 min per day"]; speeds pause / ×1 / ×2 / ×4 [Obs]; seasons and weather (clear / cloudy / rain) [Obs]; day-night with lit windows [Obs].

## 4. Data schemas (all in `/src/data`, all validated by a JSON-schema test)

```ts
// buildings.json — one entry per catalogue card
interface BuildingDef {
  id: string;                    // "res_row_house_a"
  category: "housing"|"shop"|"office"|"industry"|"service"|"landmark"|"park"|"utility"|"transport";
  nameKey: string;               // i18n key, never a literal
  style: string;                 // style id, or "any"
  footprint: { w: number; d: number; stretchable: boolean; minW?: number; maxW?: number };
  floors: { min: number; max: number; default: number };
  cost: number; upkeep: number;
  capacity: { residents?: number; jobs?: number; peopleServed?: number; mw?: number; waterK?: number;
              sewageK?: number; tonsPerDay?: number; ridersPerDay?: number };
  reachMeters?: number; reachMode?: "road"|"foot"|"radius";
  needs: { power: boolean; water: boolean; sewage: boolean; roadAccess: boolean };
  unlock: { population?: number; stage?: string; reward?: string; locked?: boolean };
  variants: number;              // reference had 12 variants per card
  landValue: number;             // effect on nearby land value
  tags: string[];
}
// roads.json
interface RoadDef { id: string; nameKey: string; lanes: number; oneWay: boolean; median: boolean;
  costPerTile: number; speed: number; capacity: number; sidewalks: boolean; curbside?: "parking"|"trees"|"none";
  group: "street"|"curbside"|"wide"|"highway"|"control" }
// balance.json — every number the simulation uses
interface Balance { time: {...}; tax: { min: 0; max: 30; angryAbove: 14; baseIncomePerResidentPerPoint: 0.21;
  approvalCurve: [[0,+6],[5,+4],[9,0],[14,-4],[20,-14],[30,-25]] };
  funding: { min: 0; max: 100; grumbleBelow: 70; zeroPenalty: {police:-2, fire:-1, health:-3, education:-?, parks:-?} };
  loans: {...}; construction: {...}; growth: {...}; demand: {...}; deals: {...}; disasters: {...}; stages: [...] }
// scenarios.json (campaigns, challenges)
interface Scenario { id: string; kind:"campaign"|"challenge"|"daily"; map: string; startCity?: string;
  stages: Stage[]; difficulty: { casual:{hints:true,deadline:"soft",moneyMult:1}, advanced:{hints:false,deadline:"strict",moneyMult:.7} };
  reward: number; fork?: Fork }
interface Stage { id: string; titleKey: string; introKey: string; goals: Goal[]; bonuses: Goal[]; hours?: number }
interface Goal { type: "budgetPositiveFor"|"treasuryAtLeast"|"netPerDayAtLeast"|"debtBelow"|"approvalAtLeast"
  |"populationAtLeast"|"trafficJamBelow"|"waterOkFor"|"noAbandoned"|"avgTaxAtMost"|"serviceCoverageAtLeast";
  value: number; holdHours?: number }
// feed-templates.json
interface PostTemplate { id: string; persona: string; trigger: string; severity: 0|1|2; cooldownDays: number;
  textKeys: string[]; vars: string[] }
// towns.json (neighbours)
interface Town { id: string; role: "factory"|"commuter"|"resort"; startPop: number; targetPop: number;
  tax: number; mood: number }
```

Every player-facing string is an i18n key with variables (`{count}`, `{cost}`); the reference's text must not be copied: the agent writes its own.

## 5. Simulation rules (starting values, all [Tune])

### 5.1 Construction and growth
- A painted lot is **waiting** until it has road access, power and water [Obs]; sewage is **not** required to start but shows a red warning and reduces happiness [Obs: house grew with "sewage: none"].
- Waiting lots post a warning once per day ("lots have no power or water") [Obs] with a "Show" button that centres the camera.
- Placed or grown buildings pass through `Foundation → UnderConstruction → Complete`. Duration ≈ 0.5–2 game days by size [Our]; **construction only advances while the clock runs** [Obs]. A crane/scaffold model is visible [Obs]. On completion: ribbon post [Obs].
- Growth levels 1–3 (+ more later) per building: "Growth 1 of 3" [Obs]. Upgrade offer = money cost, +1..n residents/jobs, +tax/day, with **payback days** shown [Obs: "level 2 for ₡110, +1 resident, taxes ₡9→₡13 a day, pays back in 31 days"]. Payback = cost ÷ net daily gain [Inf].
- Auto-growth rate scales with demand bars and land value; the **tax rate slows growth above ~14 %** [Obs: "higher rate: more money, slower growth"].
- Buildings older than the city are "old-timers" and show in the chronicle [Obs].

### 5.2 Utilities
- Power: sources have `mw` and a **radius in tiles** [Obs: wind turbine 4 MW, radius 3]; power lines carry power across fields, no road needed (₡/tile) [Obs]; pipes follow roads [Obs]. HUD shows supply/demand ("4 / 0 MW") [Obs].
- Water: tower 12K m³/day with **radius 16 tiles** [Obs]; intakes and wells are larger; sewage needs outfalls or treatment capacity; garbage needs landfill / recycling / incinerator [Obs list].
- Solver: connected components on the line/pipe graph; each consumer takes from sources in range; shortage proportional. UI colours: coloured lines = network works, grey dashes = disconnected [Obs].
- Edge cases: source destroyed, network cut by bulldoze, capacity exceeded → warning icon above the building + feed post + inspector badge red.

### 5.3 Services
- Each service has `peopleServed`, `reachMeters`, `reachMode` (clinics and police by **road time**, e.g. "up to 122 min drive"; schools by **walking** distance) [Obs].
- Coverage % of residents = residents within reach of enough capacity; overlay shades covered homes; "farthest homes are the first left unprotected" [Obs].
- Load % = served ÷ capacity [Obs: 976 / 11,550 = 8 %].
- Extension "Equip (1/2)": +reach %, +capacity, +upkeep [Obs].
- Staff: jobs filled / total [Obs: 34 / 50]; unfilled staff reduces capacity [Inf].
- **Parking model:** buildings generate car trips by jobs/visitors; spaces on lot + nearby free lots; shortage shown in inspector ("N spaces short … no lot with free spaces within 120 m") [Obs]; reduces commute/approval slightly [Inf].
- "Switch off" a service: saves its upkeep, removes coverage [Obs].
- Service placement needs a street: ghost warns "No access yet. Construction will wait until you run a street to it" [Obs].

### 5.4 Households, jobs, demand
- Residents per building by capacity; wealth bands Modest / Middle / Well-off (affects tax multiplier; level 3 ≈ ×1.2) [Obs]. Employed, out of work, commuting to or from neighbours, vacancies [Obs Townsfolk panel]. Travel mode shares: driving / lift / walk [Obs 73 / 6 / 20 %].
- Demand bars (Housing, Shops, Industry, Offices) as % [Obs 41 / 30 / 25 / 14]: housing demand rises with open jobs and falls with unemployment; shops with population per shop; industry/offices with unfilled workers and **education** (no schools → fewer educated workers → lower office demand) [Obs text].
- Commute minutes shown on citizens' panel and in advisor text [Obs].

### 5.5 Economy
- **Daily income** per zone = `taxBase(zone) × rate%`; observed: housing 4 % → ₡2,562, 30 % → ₡19,813 for ~3,100 residents, i.e. about **₡0.21 per resident per percentage point** at "modest" wealth [Inf; Tune]. Shops/industry/offices use jobs × a per-job base.
- Tax range 0–30 %; each zone row shows ₡/day and an **approval effect**: observed +4 at 4–5 %, −25 at 30 %; "above 14 % residents get angry" [Obs]. Implement as a piecewise curve in `balance.json` (see schema) [Tune].
- **Service funding** 0–100 % per service (Police, Fire, Health, Education, Parks, Utilities, Roads). Cost scales with funding; below 100 % less coverage; below 70 % "residents grumble"; at 0 % approval penalties **Police −2, Fire −1, Health −3** [Obs].
- Expense lines: Services, Loan, Goods imports, Transport; income lines also include **Fares** [Obs].
- Daily report post: "Yesterday's balance: ₡N" [Obs]. Status strings: "treasury's empty", "treasury lasts N more days", "treasury's growing" [Obs]. A 7-day income/expense chart appears after a week [Obs].
- **Decrees:** one-day boosts that cost approval or money elsewhere (Cleanup Day +4, Founders' Day +9, Tax Holiday: taxes −4 pts, +6 approval) [Obs; Sandbox shows them free].
- Sandbox: money ∞, nothing counted, no loans, no disasters, no voting out [Obs text]. Cost multiplier: campaign service prices were **2× Sandbox** [Obs]; make it a `moneyMult` in the scenario [Our].

### 5.6 Loans (one bank, one loan at a time) [Obs]
- Offer tiers escalate: Tier 1 **₡45,000**, repay ₡45,000 (0 % interest), **20 days**, payment = owed ÷ days (₡2,250/day). After payoff the bank offers Tier 2 **₡200,000**, repay ₡224,000 (**12 % flat**), 40 days (~₡5,600/day). Further tiers larger [Inf; Tune].
- Taking a loan credits the treasury at once and posts "The bank lent you ₡X".
- **Pay Off Now** is disabled with the message "You're ₡N short. Payments come out on their own" until the treasury covers the balance [Obs]; toast "Loan paid off" on success.
- Payments are taken automatically at daily close; if the treasury is negative the status is "treasury's empty" and campaign objectives fail/hold [Obs].
- Story events can change terms ("The bank raised the interest rate") and offer **refinancing**: add principal (+₡15,000), owed goes up with interest, new daily payment (₡11,981 on ₡238,621 over ~20 days); campaign fork card compares "Refinance" vs "Raise Taxes, Pay Off Debt" with different goals [Obs].
- Helper buttons "Top Up Treasury +₡10,000 / +₡25,000" add cash **without** touching the loan [Obs]. In our game keep them as a Sandbox/Campaign-easy helper only [Our].
- Failure ladder to implement (the reference's Career game-over was not seen) [Our]: negative treasury for 3 days → warning post and −approval; 7 days → services auto-cut to 75 %; 30 days in Career → "voted out" screen with reload option.
- Credit rating (AAA–D) from the main Build Guide is optional on top [Our].

### 5.7 Approval and happiness
- City approval 0–100 % in the top bar [Obs]; sum of tax effects, service-coverage effects, funding effects, pollution, traffic, disaster aftermath, decrees [Obs components].
- Objectives use "residents happy ≥ X %" [Obs]. Approval fell from 98 % to 49 % after 30 % housing tax, 0 % safety funding and disasters in the observed run.
- Advisor characters (5 domains) comment on state with a mood tag (calm / worried / angry) and a verbosity setting (Chatty / To the point / Quiet) with repeats folded [Obs].

### 5.8 Stages and unlocks
- City label by population: village → town ("next: 4,000") → city ("next: 10,000") → … metropolis [Obs first three]. Stage change posts a celebration card [Our].
- Catalogue cards carry lock labels: population ("City, 4,000"), "locked", "new", "reward" [Obs]. Rewards unlock after goals (e.g. Mayor's Statue as mayor's reward) [Obs].
- **Chronicle:** year, era name by year, residents by decade chart, homes by era, old-timers, history log [Obs].

### 5.9 Neighbour towns and deals
- 2–4 simulated neighbours with role, population (growing toward a target), tax %, mood [Obs: factory, commuter, resort].
- Commuters flow between towns: "commute to neighbours / come in from neighbours" [Obs].
- **Deal events:** a neighbour asks to buy spare utility capacity for N days at a premium (observed ₡7.7 per K m³, about 2× base; ₡108/day for 14K m³ over 6 days), with Help / Decline and an answer deadline (3–4 days) [Obs]. Accepting reserves capacity (sewage meter 90 → 76) and pays daily; declining has no penalty seen [Obs]. Income = capacity × price per unit [Inf].
- Region panel tabs: Neighbors, Deals, Manager (district manager) [Obs]; Trade buttons per town [Obs].

### 5.10 Disasters (manual in Sandbox/Career test, scripted in scenarios)
- Tornado: path (random or dragged), moving damage, alert card with Show/Pause, ruins afterward [Obs].
- Earthquake: radius circle preview, ruins, wrecked street tiles, **secondary fires** [Obs].
- Meteor: shadow marks impact, crater, damage [Obs].
- Fire: building ignites, needs fire coverage to put out; spread [Obs start, spread Unknown]. Our rule: spread to adjacent buildings each hour with chance reduced by fire coverage and funding [Our].
- Aftermath tools with live counts and prices: "Clear the rubble (all ruins at once)", "Repair the streets (N tiles)" [Obs]; ruins can also be rebuilt by clicking [Obs]; some rebuild by themselves over time [Obs counts fell 19 → 6].
- Casualties show as population drop; approval drops; recovery posts [Obs].

### 5.11 Traffic and transport
- Cars, buses on streets; Traffic-jams overlay; Transport layer; fares income; transport expenses; control centre with lines; bus stops ₡350; metro stations [Obs list]. Behaviour [Unknown]: implement simple A* with link capacity and congestion factor, and make jams reduce approval and a challenge goal ("traffic jams at most 10 %") [Our].

### 5.12 Terrain, bulldoze, placement
- Terrain tool: raise/lower/level/smooth/slope/lot, water tools, hills/mountains/erosion; brush size S–XL, strength, soft/hard [Obs]. **Edits cost money per second of brushing** (≈ ₡299/s for +2.6 m) and are **blocked under houses and roads**, with a label naming the blockers [Obs].
- Bulldoze: hover label shows target and rule; **no refund if the player didn't build it**; lot "stays empty until tomorrow"; no confirm dialog; leaves "1 zone tile" [Obs].
- Placement validation messages: "Blocked by <name> and N more" [Obs]; "No access yet…" [Obs]; terrain steepness refuses roads unless "terrain anarchy" override [Obs hotkey]. Success toast: "<Name> is under construction" and money deducted immediately [Obs].
- Auto bridge over water ("a road across water turns into a bridge by itself") [Obs tip; behaviour Unknown].
- Stretchable buildings: drag a rectangle, the model regenerates; floors with `[ ]`; add wing (Shift), cut tiles (Ctrl) [Obs controls]. Shape presets: rectangle, L, U, ring, T [Obs icons].

### 5.13 Layers, pollution, slopes, heritage, profile (added after pass 5)

- **19 overlays** [Obs], each with a headline number plus one explanatory sentence: Building Info, Power, Water, Sewage, Traffic jams, Transport, Smog, Dirty Water, Garbage, Approval rating, Police, Firefighters, Health, Education, Parks, District Styles, Land Value, Elevation, Eras & Heritage. Coverage layers include a "Build …" shortcut. Implement as data (`layers.json`: id, metric function, legend, text keys).
- **Approval with reasons:** the approval layer lists the **top 3 gripes** computed from actual causes (tax row, funding row, pollution) with plain sentences, and tints streets/yards by local approval [Obs]. Implement `approvalBreakdown()` returning sorted contributors.
- **Pollution has a wind direction** [Obs "smoke drifts east"]: smog from factories and CHP plants drifts along a global wind vector; shown as "N of M homes in smog" and pins on the dirtiest spots. Water pollution depends on sewage method (outfall dirty, treatment plant clean) and on whether the river is "clean enough to swim in" [Obs].
- **Garbage:** households produce t/day; landfills have capacity ("81 % full, first to fill ~4 days left"); trucks drive roads and **cannot cross a river without a bridge** [Obs]; piles lower land value and anger residents.
- **Slope rules** for buildings [Obs]: ≤ 8 % as flat; 8–20 % house on a plinth (costlier); 20–35 % house with lower floor (costly); > 35 % not buildable. Contours every 5 m (bold 25 m).
- **Era and heritage:** buildings have a build year and era (Turn of the Century 1900–19, Interwar 1920–44, Postwar 1945–64, Concrete Age …); eras and counts show in a layer and the Chronicle; an "Historic District" action on an old building protects it [Obs label, effect Unknown; our rule: protected buildings cannot be bulldozed or replaced and give a small land-value bonus].
- **Auto bridge:** a road dragged over water becomes a bridge with no extra step [Obs].
- **Duplicate-ignite guard:** igniting a burning building shows "Already burning: <name>" [Obs]. With full fire coverage fires end within about 15 game minutes without visible spread [Obs]; our spread rule in 5.10 applies when coverage is low.
- **Profile and badges (meta-progression):** Mayor Profile with name, career rank ladder (Village Head → Town Head → Mayor → Governor), minutes played, records, campaign stars, a 15-badge list with progress bars (first save, 500 / 2,000 / 10,000 residents, finish a campaign, three stars, ₡500,000 treasury, an hour played, districts in 7 styles, 3 maps, 100 days, large map, rank Mayor, rank Governor, co-op game) and a pen (style) collection [Obs]. Stored locally in v1 [Our].
- **Saves album:** one card per city with thumbnail, mode tag, size/map, residents, money, day, autosave time, Play / Clear / Export, plus Import from File and a storage meter (KB used of browser quota) [Obs].
- **Platform message:** the reference redirects phones to "play on a PC or laptop" and offers PWA install steps [Obs]. Our game targets phones as a differentiator, so we need a touch UI; the PWA install is shared.
- **Campaign completion:** objective card shows "Cleared ★★☆ … keep playing" and play continues [Obs].

## 6. UI specification

**Layout [Obs, our own art]:** top-left city card (name, stage, next threshold); top bar (population, money with net/day, approval, clock + weather/time panel, speed buttons, undo/redo); right top: resource meters (power, water, sewage, garbage) and the four demand bars H/S/I/O; left icon column (feed, advisors, region, quests, notifications); bottom category bar (Roads, Transport, Utilities, Zones, Housing, Shops, Offices, Industry, Services, Parks, Yard, Landmarks, Surfaces, Terrain, Bulldoze, More→Districts/Layers/Disasters); card panel above the bar with category sub-tabs and a search; objective card on the right for scenarios.

**Hotkeys [Obs list; implement all]:** T roads, Z zones, Y housing, U shops, O offices, J industry, C services, K parks, L utilities, `,` transport, N landmarks, X districts, `\` terrain, B bulldoze, I layers, V yard, G eyedropper/walk, `/` search, P pause, 1–3 speed (×1 ×2 ×4), Ctrl+Z/Y, Ctrl+1…9 style pens, WASD/QE/RF camera, Home, H hide UI, F1 help, `?` keys list, Esc = cancel tool first then pause.

**Interaction rules:** (1) two-step: pick card then place; ghost follows the pointer and shows a coloured footprint; tooltip shows size, cost, capacity, variant, and any blocker line; (2) a placed tool stays armed until Esc or right-click; (3) panels slide and fade 150–250 ms; (4) every warning has a **Show** button that flies the camera to it; (5) alerts for disasters have Show and Pause.

**Inspector (click a building):** header (name, class, level, footprint, style); Manage tab (stats, badges, upgrade with payback, switch off, bulldoze, Show/Orbit/Walk); Building tab (Stretch, One More, Move) [Obs].

**Panels to build:** Budget (treasury, income, expenses, money in/out lists, 7-day chart, bank/loan, taxes, funding, decrees); Townsfolk (population, jobs, mobility, demand, wealth, schooling); Chronicle; Advisors; Region (neighbours, deals, manager); Quests (seasonal); Layers; Districts (style brush); Weather & Time; Settings (graphics, sound, controls, game, interface, data) [Obs all].

**Settings to include [Obs]:** graphics quality Low/High/Ultra, shadows, frame scale, outline scale, MSAA, distance blur, FPS; sound master/music/effects; controls list; game mode, autosave every minute, pause time in menus, game speed, hints, tutorial restart, head bob, slow camera 50/25/10 %, hide UI; language, full screen, cursor style, UI scale 85–130 %; data (storage, album, reset, delete all).

**Tutorial "First Steps"** (10 steps, auto-advancing, each with Show): look around → lay a street → paint a residential zone → power → water & sewage → … → check the budget (click money: "raise a tax, switch off a building you don't need, or take a loan") → … [Obs steps 1–5, 9].

## 7. Feed, advisors, events (content engine)

- Feed card = persona, handle, in-game timestamp, text, likes, reposts [Obs]. Personas: advisor, city hall, utility board, foreman, citizens. Template triggers: first road, first zone, no power/water, construction ribbon, daily balance, speed change, stage change, disaster, deal request, approval drop, neighbour news [Obs].
- Rules: dedupe per trigger with cooldown; max 3 visible; unread badge; ticker line of rotating headlines [Obs].
- Advisors (5): Treasurer, Public Safety, Health & Schools, Transport, Power/Water/Sewage; each has thresholds → mood and a one-line comment using live numbers (e.g. "Police cover 0 % of homes") [Obs].
- Quests: seasonal (Halloween, Christmas) with rewards [Obs shell, content Unknown].

## 8. Scenarios

- **Campaign** = list of stages with goals, bonuses (stars), story popups, optional **fork** with two cards each defining new goals and rules [Obs "The Bank or the Residents"]. Difficulty Casual (hints, soft deadline) / Advanced (no hints, strict deadline, less money) [Obs]. Reward money and stars; progress "N of 20 completed, M of 120 ★" [Obs].
- Campaign list pattern: 6 story campaigns plus one per style (14) [Obs]; ship 3 at v1 [Our].
- **Challenge**: one rule or crisis; Daily Challenge changes at midnight, same for every player, leaderboard (local-only in v1), streak, replay last 6 days; goals + daily bonus + speed star [Obs].
- Scenario runner evaluates goals every game hour with `holdHours` timers ("holding… 4h to go") [Obs]; failed state when treasury < 0 breaks the hold timer [Inf].

## 9. Edge-case and failure catalogue (each gets a test)

| ID | Scenario | Expected result | Source |
| --- | --- | --- | --- |
| E-UTIL-01 | Zone painted, no power | Lot waits, warning post once/day with Show | Obs |
| E-UTIL-02 | Power OK, no water | Lot waits; foreman-style post | Obs |
| E-UTIL-03 | Water OK, no sewage | Building completes, red "sewage: none" badge | Obs |
| E-UTIL-04 | Supply < demand | Meter shows shortage; buildings warn; growth stops | Inf |
| E-PLACE-01 | Ghost overlaps buildings | Label "Blocked by X and N more", click does nothing | Obs |
| E-PLACE-02 | Service with no street | Warning "No access yet…", construction waits | Obs |
| E-PLACE-03 | Not enough money | Click refused with toast, no deduction | Inf |
| E-PLACE-04 | Paused game | Construction frozen until clock runs | Obs |
| E-ROAD-01 | Road meets road | Auto junction, crosswalks, lamps | Obs |
| E-ROAD-02 | Road crosses water | Auto bridge | Obs tip |
| E-ROAD-03 | Too steep | Refused unless override | Inf |
| E-BULL-01 | Bulldoze not-built-by-you | No refund, lot empty until tomorrow | Obs |
| E-BULL-02 | Bulldoze last power link | Dependents lose power, warnings | Inf |
| E-TERR-01 | Raise terrain under house/road | Blocked, label names blockers | Obs |
| E-TERR-02 | Terrain brush cost | Money drains per second | Obs |
| E-BUD-01 | Tax 30 % housing | Income ×7.5, −25 approval, slower growth | Obs |
| E-BUD-02 | Funding 0 % safety | −2/−1/−3 approval, coverage gone | Obs |
| E-BUD-03 | Treasury < 0 | "treasury's empty", goal hold breaks, failure ladder | Obs/Our |
| E-LOAN-01 | Pay off without funds | Button disabled with shortage text | Obs |
| E-LOAN-02 | Pay off with funds | Loan cleared, toast, next tier offered | Obs |
| E-LOAN-03 | Take Tier 2 | Credit at once, daily payment shown, 40 days | Obs |
| E-LOAN-04 | Refinance event | Principal +15k, new payment, goals change | Obs |
| E-LOAN-05 | Payment due, treasury short | Payment still taken; status worsens | Inf |
| E-DIS-01 | Tornado | Path preview, alert, ruins, population drop | Obs |
| E-DIS-02 | Earthquake | Radius preview, ruins, wrecked streets, fires | Obs |
| E-DIS-03 | Meteor | Shadow, crater, damage | Obs |
| E-DIS-04 | Fire, no fire service | Spread each hour; much worse | Our |
| E-DIS-05 | Clear rubble / repair streets | Live counts and prices; toast | Obs |
| E-DEAL-01 | Deal request | Help/Decline, deadline, capacity reserved | Obs |
| E-DEAL-02 | Deal expires unanswered | Request disappears; that neighbour's relationship drops (e.g. −5 / −13, shown as "a request left unanswered") | Obs (corrected after pass 6) |
| E-DEAL-03 | Accept without spare capacity | Help disabled with reason | Inf |
| E-SAVE-01 | New city on free tier | Confirm "will be erased" (our game: unlimited slots, no erase) | Obs |
| E-SAVE-02 | Leave with unsaved | "Save your city?" Cancel / Don't save / Save | Obs |
| E-SAVE-03 | Old save version | Migrated and loads | Our |
| E-UI-01 | Esc with tool armed | Cancels tool, does not pause | Obs |
| E-UI-02 | Esc with nothing armed | Opens pause menu | Obs |
| E-UI-03 | Panel toggled twice | Collapses; reopening works | Obs |

## 10. Test plan

1. **Unit (Vitest):** each rule in section 5 gets tests using the Balance numbers; schema validation for all JSON; tax curve, loan maths, payback, coverage, deal income.
2. **Scenario (headless engine):** scripted commands + seed; assert E-xxx outcomes above; **50-year sample city** stays inside sane bounds (money, population, demand, approval) and fails the build otherwise.
3. **UI smoke (Playwright):** First Steps tutorial to completion; place each category once; open every panel; each hotkey; each error message appears.
4. **Visual checks:** screenshot per scenario row saved to `/docs/screenshots/<ID>.png`; agent marks Done/Partial/Missing.
5. **Performance:** 4,000 buildings, 1,000 vehicles at 60 FPS; fail under 45 FPS in CI profile.

## 11. Phase plan (replaces the phase list in the main guide; prompts to paste)

Each phase ends with the Definition of Done from the Master instructions plus a row of ticked E-IDs.

| Phase | Goal | Key deliverables | E-IDs |
| --- | --- | --- | --- |
| 0 Setup | Shell and tool framework | Vite+React+TS+Three, lint/tests, title screen, hotkey registry, Esc rule, i18n loader, command/undo bus | E-UI-01..03 |
| 0.5 Look test | Approve art | Style scene A/B/C | — |
| 1 World | Terrain + camera + terrain tools | Height map, brushes with cost/blocked rules, water, trees, camera controls, Elevation view | E-TERR-01..02 |
| 2 Roads | Roads with junctions | Road catalogue, junctions, crosswalks, lamps, level stepper, bridges, steep refusal | E-ROAD-01..03 |
| 3 Zones & lots | Zones, stretchable buildings, construction | Zone brushes, lots, building defs, stretch, construction states, bulldoze rules, undo | E-PLACE-01..04, E-BULL-01 |
| 4 Utilities | Power/water/sewage/garbage | Sources, lines, pipes, solver, HUD meters, warnings, Layers | E-UTIL-01..04 |
| 5 Economy | Money, taxes, funding, budget panel, loans, approval | Budget UI, tax curve, funding, loans, decrees, daily close, failure ladder | E-BUD-01..03, E-LOAN-01..05 |
| 6 Services | Services with coverage, inspector, parking | Service defs, coverage overlay, inspector, extensions, switch off | E-PLACE-02 |
| 7 People & demand | Households, jobs, demand bars, Townsfolk, stages | Population sim, wealth, education, demand, stage labels and unlocks, Chronicle | — |
| 8 Feed & advisors | Content engine | Feed, personas, templates, advisors, ticker, quests shell | — |
| 9 Region & deals | Neighbours | Towns, commuters, deals panel, deal events | E-DEAL-01..03 |
| 10 Disasters | Disasters and aftermath | Tornado, earthquake, meteor, fire spread, aftermath tools | E-DIS-01..05 |
| 11 Traffic & transit | Vehicles | A*, congestion, buses, fares, control centre, parking effects | — |
| 12 Scenarios | Campaigns and challenges | Runner, goals, stages, fork, daily challenge, difficulty | — |
| 13 Styles & catalogue | Content scale | 3 styles then up to 14, ~44 housing / 43 shops / 22 industry / 13 offices / 18 services / 16 utilities / 21 landmarks each, surfaces, yard props | — |
| 14 Saves & modes | Persistence | IndexedDB, autosave 1 min, album, export/import, migrations, Sandbox/Career | E-SAVE-01..03 |
| 15 Polish | Tutorial, audio, settings, mobile (languages: English only until MVP; others post-MVP), accessibility, PWA | Everything in section 6 settings, First Steps full | — |
| 16 Release | Perf, privacy pages, analytics, crash reports | Budgets from section 2 met | — |

**Phase prompt template (paste per phase):**

```text
Read /docs/PROGRESS.md and "Agent Build Spec — Original City Builder.md".
We are on Phase N: <goal>.
1. Write /docs/features/phase-N.md with: scope, data schemas touched, UI states, the E-IDs you will cover,
   and acceptance tests. Show me a 5-line summary before coding.
2. Write failing tests first (unit for rules, scenario for E-IDs).
3. Implement in small commits. All numbers in /src/data/balance.json. All text via i18n keys (original wording).
4. Run lint, tests, the 50-year simulation test, and the game; fix console errors.
5. For each E-ID produce a screenshot in /docs/screenshots/ and mark Done/Partial/Missing.
6. Report: how to play, what was built, E-ID table, known issues, decisions needed.
Do not copy any name, art, text or data from other games.
```

**Parallel work for multiple agents** (after Phase 3, when engine commands exist): Agent A engine/rules, Agent B render/art pipeline, Agent C UI panels, Agent D content (JSON catalogue, feed templates in own wording). They meet at the command/event interface; never two agents edit the same file; merge by feature branches.

## 12. Model routing

Claude for: stretchable-lot mesh generation, road geometry and junctions, terrain-aware roads, traffic pathfinding, disaster/fire spread, 50-year balance tuning, final code review. Cheaper agents for: UI panels, settings, JSON catalogue entries, feed templates, i18n, tests of simple rules. Switch to Claude after two failed attempts at the same bug (as in the *AI Coding Tools & Models Plan*).

## 13. Content to write originally (the agent must not borrow)

Catalogue names and descriptions (use our own style names and building names), advisor personas and dialogue, feed templates, campaign stories, challenge rules, tips on loading screens, city-stage and era names, currency symbol, game name, UI art and icons, sounds and music.

## 14. Backlog (post-launch) and unknowns the agent must decide

- **Co-op [Obs shell]:** rooms with 8-character codes, shared treasury, first-come-first-built, own-actions undo, host controls time/taxes/saving. Needs a server; out of v1 scope.
- Daily Challenge global leaderboard (needs a server); ship local-only first.
- **Closed since the first version of this spec:** bridges over water are automatic; fire is contained by coverage within minutes; layers list and slope tiers are known; mobile redirect and PWA install exist; completion state "Cleared ★★☆" exists; Yard Decor has 8 named tabs (Leisure, Play & Sport, Water, Garden, Power, one more, Household, Fences & Paths).
- **Still Unknown (reference is Pass-gated or not visible):** Career rules and game-over, walk/drive/zombie modes, metro and bus-line logic, other 11 styles and 17 maps, challenge leaderboard rules, fire spread at low coverage, the Raise-Taxes fork branch, stages above 10,000 residents. See *CityRT Analysis and Recreation Guide.md* section 5 (G1–G12).
- **Unknown in the reference, decide and document in DECISIONS.md:** exact growth timing; fire spread rule; traffic model; crime and health effects; metro rules; Career game-over trigger; bridge auto-build rule; commute and parking penalties; wealth progression; how stages beyond "city" unlock; terrain edit cost formula (we use ₡ per metre-cell per second).
