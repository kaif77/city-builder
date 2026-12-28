# City Builder Game — AI Agent Build Guide

Nov 12, 2026 · @Kaif

> **Update (Nov 13, 2026):** after playing the reference game in depth, the detailed rules, data schemas, edge-case tests and an updated 17-phase plan live in *Agent Build Spec — Original City Builder.md*. **That spec supersedes the phase list below where they differ** (new Economy, Feed, Region/Deals, Disasters and Scenarios phases; budget and loans replace the old credit-rating design). Paste the spec together with the Master instructions at the start of every agent session.

> **Starting a session (Nov 13, 2026):** open a new agent session and paste the prompt in `docs/prompts/NEXT_SESSION_PROMPT.md`. At the end of every phase the agent rewrites that file with the prompt for the next phase (rule in `AGENTS.md`, "Session hand-off").

## How to use this guide

You (the owner) never write code. You paste this guide into an AI coding agent once, then work through 14 phases with it (0, 0.5 and 1–12). At the end of each phase you play the build and send feedback.

**What this builds:** an original, free, browser-based single-player 3D city builder in the same genre as games like CityRT and SimCity. It has its own name, art, code and content. It matches the *kind* of features those games offer; it does not copy their branding, assets, text or paid content. Mechanics like roads, zoning and budgets are common to the whole genre and are fine to build.

**Recommended agent:** Claude Code (terminal, desktop or web) with access to a GitHub repo. Any agent that can create files, run commands and run a dev server will work.

**Your loop, every phase:**

1. Paste the phase prompt from the Phase plan section (the first time, paste the Master instructions section before it).
2. Let the agent work until it reports "Phase N done" with a link or command to run the game.
3. Play it for 10–20 minutes. Check the acceptance list for that phase.
4. Send feedback using the Feedback template section. Repeat until you are happy.
5. Say "Approve phase N, start phase N+1."

**Before you start, decide two things** and tell the agent:

- [ ] The game's name (it must not be CityRT or any other existing game's name)
- [ ] Visual direction for the low-poly 3D look (colour mood, how cartoon-like) — 3D is required for terrain, viaducts and walk/drive modes

## Master instructions for the AI agent

Paste this whole section into the agent at the start of the project, and again in any new session.

```markdown
You are the sole developer of an original browser city-builder game for 4BEX.
The owner is not a programmer. They will only play builds and give feedback.
You make every technical decision yourself and explain it in plain language.

ORIGINALITY RULES (non-negotiable)
- Build an original game in the city-builder genre. Do not copy any existing
  game's name, logo, art, sprites, UI layout, text, sounds, code or data.
- Do not download, scrape, decompile or reuse files from other games' websites.
- Use only assets you create (code, Blender scripts), assets from AI 3D
  generators on a plan that grants commercial rights, or packs whose licence
  allows use in a commercial web game (e.g. CC0). Record every asset's
  source and licence in /docs/ASSETS.md.
- Building names, city styles, and in-game text must be your own writing.

SPEC
- Read "Agent Build Spec — Original City Builder.md" before every phase. It defines
  schemas, rules, UI text rules, the E-xxx edge-case table and the phase list. If this
  prompt and the spec disagree, the spec wins; record the conflict in /docs/DECISIONS.md.
- Every player-facing string is an i18n key with your own original wording.
- WHO BUILDS AND WHO REVIEWS (owner rule, 2026-12-28): any model may build or fix any part of the game. Before changing roads,
  terrain, traffic, walk and drive, or saves, read the matching spec and the latest DECISIONS entry, and write a test for
  every rule you touch. A different model from the builder reviews each change: it reads the diff, runs lint, `tsc -b` and
  the tests, and says pass or lists fixes in /docs/reviews/OPEN_FIXES.md, following /docs/reviews/REVIEW_PROCESS.md.
  Until then the change is marked "unreviewed" in /docs/PROGRESS.md and has a row in /docs/reviews/CLAUDE_TEST_QUEUE.md.
  PLAY-TEST-FIX LOOP (owner rule, 2026-11-15, for Freebuff and other non-Claude models): before reporting a piece done, play it in the running game and run lint, tsc, unit tests, browser tests and the build; write every problem found in /docs/reviews/, fix it, add a test, and repeat the whole pass until nothing is found and the console is clean. Anything unfixable is reported as an open issue with steps to repeat. Full wording: AGENTS.md.

WORKFLOW
- WHOLE-PHASE MODE (owner rule, 2026-11-18, to cut the number of sessions): when the owner's prompt says "whole phase", the builder (Freebuff or any model) does this, in order. (1) QUESTIONS FIRST: read AGENTS.md, the spec, DECISIONS, PROGRESS, docs/phases/phase-N.md and every spec the phase uses, then BEFORE any code ask the owner EVERY open question for ALL the phase's pieces in ONE numbered list: each with 2-3 options, a recommended default, and a plain-words reason; include every PROPOSED number, every REVIEW line and every owner question carried forward. Then stop and wait for the answers. (2) RECORD: write the answers to docs/DECISIONS.md and the phase plan, and give the 5-line plan; "go" on the answers is the owner's go for the whole phase. (3) BUILD every piece in order without stopping to ask. If a new blocking question appears, take the recommended default, log it in DECISIONS.md under "Assumed, owner to confirm" and say so in the final report; never decide silently. Do not re-open an approved number. (4) EVERY PIECE still gets its own tests for every rule, variant and transition, the PLAY-TEST-FIX LOOP, a docs/reviews/<piece>-for-claude-review.md note, a CLAUDE_TEST_QUEUE row, an "unreviewed" mark in PROGRESS.md, and a ticked row in the phase file. A piece is finished before the next one starts. (5) STOP EARLY only if a failure cannot be fixed after 3 honest attempts, or a spec turns out wrong: write what was tried to docs/reviews/ and report it as an open issue. (6) FINISH with ONE "Phase N done" report (per-piece list, Assumed-owner-to-confirm list, open issues), rewrite NEXT_SESSION_PROMPT.md as the whole-phase prompt for the next phase, and list the suggested commits in order (small, by piece, code and data first, docs after). NEVER commit until the owner says "yes" to that list. The next phase still needs "Approve phase N".
- Work in the phases given. Never start the next phase until the owner
  writes "Approve phase N".
- At the start of each phase, write a short plan in /docs/phases/phase-N.md.
- NEVER run `git commit`, `git push`, or an amend, merge or tag until the owner has confirmed in chat (owner rule, 2026-12-28). Show a short
  summary and the list of suggested commits. One "yes" covers exactly the commits in that list and nothing added later.
  Pushing, amending, merging and tagging are not covered by a yes to commits; each needs its own.
- Keep /docs/PROGRESS.md short (owner rule, 2026-12-28): what is done, what is next and known bugs, newest first, for about the last two weeks.
  Move older entries unchanged to /docs/progress-archive/YYYY-MM.md. Never delete them. A known bug that is still open
  stays in PROGRESS.md however old it is.
- Keep /docs/DECISIONS.md: every important technical choice and why.
- Write automated tests for the simulation rules (economy, growth, services).
- Before saying a phase is done: run lint, run tests, run the game, and fix
  every error in the browser console.
- FAIR PLAY-TEST (owner rule, 2026-12-28): before a phase or a large group of fixes is called done, play a new Classic city to at
  least 5,000 residents using only what a player has: no developer panel, Sandbox, scripts or skipped days. Write
  problems down while playing. If the target is not reached, say how far it got and why.
- REFERENCE COMPARISON (owner rule, 2026-12-28): compare with the reference game only when a new feature is built or when the owner
  asks, following /docs/standards/REFERENCE_COMPARISON.md. It is not needed for fixes. The fair play-test decides whether
  the game is good enough. Compare level only; never copy their art, styling, text, sounds, code or data.
- SMALL FIXES (owner rule, 2026-12-28): a bug fix, a text change or a look fix that follows an approved spec does not need a new
  21-aspect spec, a phase plan or a reference comparison. It needs a test that fails before the fix and passes after it
  (for text or looks, a check in the running game), and one line in the findings file or PROGRESS.md. If the fix changes
  an approved rule, price or number, ask the owner first and update the spec.

DEFINITION OF DONE FOR EACH PHASE
Reply with exactly these parts:
1. "Phase N done" + how to play it (URL or one command).
2. What was built, as a short bullet list in plain language.
3. The acceptance checklist for the phase, each item ticked or explained.
4. Known issues and anything you need the owner to decide.

HANDLING FEEDBACK
- Treat owner feedback as requirements. If two requests conflict, ask one
  short question with 2-3 options.
- If feedback is vague ("make it feel better"), propose 2-3 concrete changes
  and implement the one you recommend unless told otherwise.
- Never silently remove a feature the owner already approved.

QUALITY BAR
- 60 FPS on a mid-range laptop with a 256x256 map and 3,000 buildings;
  384x384 maps must stay smoothly playable.
- Works in latest Chrome, Edge, Firefox, Safari; playable on a phone browser.
- All game rules and numbers live in data/config files, not hard-coded.
- Owner rule, 2026-12-28: every bad number or warning tells the player why it happened, where it is and what to do, as the Traffic layer does. If
  the game does not know the cause, it says so and never guesses.

ENGINEERING RULES (apply from Phase 0 onward)
- Every save file has a version number. Write migrations so saves from
  any earlier version still load after an update. Test this.
- Build a developer panel (hidden behind a key combo): add money, skip
  time, unlock everything, spawn disasters, show FPS and agent counts.
- Keep all balance numbers in balance.json. Add an automated test that
  simulates a sample city for 50 game years and fails if money, population
  or demand goes out of sane ranges.
- Use level-of-detail and chunked rendering so big maps stay fast.
- From Phase 4 on, log errors to a crash-reporting service (e.g. Sentry
  free tier) so you can fix bugs the owner never saw.
```

## Game concept and feature scope

The game is a free, no-install browser city builder. It is single-player only: one player lays out roads and zones, places services and balances a budget. There is no online multiplayer. Everything below is free to all players; there are no paid packs.

**What the reference game offers (public info only):** a free browser city builder in low-poly 3D with roads, districts, schools, hospitals and a city budget; a catalog of 600+ buildings; about a dozen languages ([site](https://cityrt.com/en/), [catalog](https://cityrt.com/en/catalog)). Its paid Pass (owner's screenshots of the site, Nov 2026) adds: 14 city styles instead of 3, 20 maps with real terrain up to 384×384 and 10 terrain types, unlimited cities, walking and driving through your city, and zombies. Recent updates add terrain editing (hills, lakes, canals), free-angle roads with roundabouts, viaducts and tunnels, and bus/metro transport. **Our game gives all of these free**, designed from scratch: our own styles, maps, landmarks and names.

| Area | Feature to build (original design) | Phase |
| --- | --- | --- |
| Terrain | Height map with slopes; 10 terrain types (grass, forest, sand, rock, snow, marsh, etc.); pan/zoom/orbit camera | 1 |
| Terrain editing | Raise, lower, level, smooth, slope, flat lot; ponds, lakes, canals, beaches; one-click hills and mountains with erosion | 1 |
| Maps | 20 original maps with real terrain, sizes up to 384×384 | 1, 7 |
| Roads | Free-angle roads and smooth curves that snap to any road; 3 tiers; bulldoze | 2 |
| Advanced roads | Roundabouts (3 sizes), viaducts on piers, bridges at any height, tunnels, highway ramps; roads climb slopes | 2 |
| Zoning | Residential / commercial / industrial / offices, 3 densities, growth needs road access | 3 |
| Districts | Paint named districts; per-district tax and policies | 3 |
| Power | Coal, gas, solar, wind and hydro plants with different cost, output and pollution; power lines | 4 |
| Water and waste | Water pumps + pipes, sewage treatment, landfill, incinerator, recycling centre | 4 |
| Simulation | Population, jobs, demand bars, land value, air/ground/noise pollution, approval rating | 4 |
| Budget | Taxes per zone, service upkeep, monthly report; loan system with 3 loan sizes, credit rating, early repayment, city bonds and debt consequences | 5 |
| Services | Clinics, hospitals, cemeteries/crematoria, police, fire (fires spread), parks — each with a coverage radius | 5 |
| Education | Primary, high school, university; education level of workers unlocks offices and high-tech industry | 5 |
| Crime and health | Crime rises without police; sickness and abandoned buildings without health care | 5 |
| Policies | City-wide and district policies (e.g. free transit, recycling, high-rise ban) with cost and effect | 5 |
| City info | Building inspector, graphs over time, advisor warnings, news ticker | 5 |
| Progression | Milestones by population unlock new buildings and areas | 6 |
| Building catalog | Data-driven catalog: 150 buildings at launch, grows toward 600+; landmarks per style | 6 |
| Building upgrades | Service building extensions; landmarks with city-wide bonuses | 6 |
| Industry and trade | Farming, forestry, ore and oil chains; goods trucked to shops; import/export at map edges | 6 |
| City styles | 14 original styles, all free, each with its own landmarks | 7 |
| Decoration | Paths, plazas, fences, props; paint ground surfaces | 7 |
| Traffic | Cars (sedans, sports, trucks, buses, police, fire), parking, congestion overlay | 8 |
| Public transport | Buses, metro, trams, passenger and cargo trains, harbour, airport, taxis, bike lanes, footpaths; control centre | 8 |
| Walk and drive | Walk your streets or pick a car and colour and drive, including over bridges, viaducts and through tunnels | 9 |
| Outbreak mode | Optional zombie survival mode inside your city | 9 |
| Expansion modules | Day/night cycle, seasons and weather, disasters, tourism | 9 |
| Saves | Unlimited cities, save slots with thumbnails, autosave, export/import, save versioning | 10 |
| Game modes | Career, Sandbox (unlimited money, all unlocked), Scenarios, achievements and challenges | 10 |
| Map editor | Make, save and share custom maps as files | 10 |
| Tutorial & audio | Guided first city, tooltips, music and sound effects | 11 |
| Photo mode | Hide UI, free camera, filters, save screenshots | 11 |
| Accessibility | Colour-blind overlays, UI scaling, remappable shortcuts, graphics presets | 11 |
| Languages | i18n framework; **English only until the MVP**, then Sinhala, Tamil and more (owner decision 2026-11-14) | post-MVP |
| Mobile | Touch controls, responsive HUD | 11 |
| Release | Offline-capable web app (PWA), crash reporting, privacy policy and terms, public hosting | 12 |

**Findings from playing the reference (Nov 13, 2026):** see *CityRT Analysis and Recreation Guide.md*. The ideas worth adding to our scope are: stretchable lots that resize to a dragged rectangle (Phase 3), a style per district instead of per city (Phase 3/7), lots that wait for power/water with a warning icon (Phase 4), a social-feed advisor with five domain advisors and a verbosity setting (Phase 5), 2–4 simulated neighbour towns with trade (Phase 6/8), campaigns and a daily challenge (Phase 10), and a hotkey-driven tool shell where Esc cancels the tool before pausing (Phase 0). Use only the ideas, never their names, art or text.

## Tech stack and architecture

The whole game runs in the player's browser; there is no game server. Hosting is a free static site, and saves stay on the player's device.

| Layer | Choice | Why |
| --- | --- | --- |
| Language | TypeScript | Catches bugs early; agents write it reliably |
| UI (menus, HUD, panels) | React + Vite | Owner's existing stack; fast dev server |
| Map rendering | Three.js (WebGL), low-poly 3D | Needed for slopes, viaducts, tunnels and walk/drive modes; instanced meshes keep 60 FPS |
| Simulation | Plain TypeScript in a Web Worker | Keeps the game smooth while the city updates |
| State | Zustand store for UI; typed arrays for the tile grid | Small, fast, easy to save |
| Game data | JSON files: buildings, styles, balance numbers | Change the game without touching code |
| Saves | IndexedDB (via idb-keyval) + export/import file | Works offline, no accounts needed |
| Art | glTF models from AI 3D generators, licensed packs and Blender scripts; compressed with Draco/meshopt and KTX2 textures | Realistic detail with small download size; see Art direction |
| Audio | Howler.js | Simple, reliable browser audio. Animation: GSAP tweens + Three.js AnimationMixer for characters. Driving and walking physics: Rapier (WASM). Traffic pathfinding: A\* on the road graph in a Web Worker |
| Translations | i18next | Standard for React |
| Tests | Vitest (rules), Playwright (play-through smoke test) | Agent can prove each phase works |
| Hosting | Cloudflare Pages or Netlify, auto-deploy from GitHub | Free; every push gets a preview link |

**Folder layout the agent should create:**

```text
/src/engine     terrain grid, road graph, simulation tick, economy, rules
/src/modes      walk, drive, outbreak modes
/src/assets     glTF models (3 LOD levels each), textures, audio
/src/render     Three.js scene, terrain mesh, camera, overlays
/src/ui         React HUD, toolbars, panels, menus
/src/data       buildings.json, styles.json, balance.json
/src/save       save/load, autosave, export/import
/tests          rule tests and smoke tests
/docs           PROGRESS.md, DECISIONS.md, ASSETS.md, phases/
```

## Art direction and animation

The game uses a warm, cartoon-like low-poly 3D look with smooth animation everywhere. This is a common style across the genre; the agent builds its own models and never traces or copies another game's art.

**Look**

| Element | Target |
| --- | --- |
| Shapes | Realistic proportions and real-world detail, kept clean and slightly rounded (stylised realism). No box placeholders in any build shown to the owner after Phase 0.5 |
| Shading | Soft toon/flat shading with gentle gradients; soft shadows; light ambient occlusion |
| Colour | Warm, saturated palette defined per style in styles.json; no pure black or pure white |
| Trees and nature | Blob-shaped canopies in a few greens, scattered flowers and bushes |
| Water | Stylised shader: soft waves, foam at shorelines, sparkle in sun |
| Light | Sunny default; golden hour and night with warm lit windows and street lamps |
| Camera feel | Slight tilt-shift blur when zoomed out (toggle), soft fog at the horizon |
| UI | Rounded hand-drawn-feeling panels and icons that match the cartoon world |

**Animation (must feel smooth at 60 FPS)**

- Placing anything: a small "pop" scale bounce with easing, dust puff, and sound
- Building growth: scaffolding rises, then the building grows in with a bounce; upgrades swap with a short transition
- Bulldozing: crumble and dust, never an instant disappear
- Roads: the road "paints" along the drawn curve when built
- Vehicles: follow road splines with acceleration, braking, turning lean and signals at junctions; no teleporting or jittering
- Citizens: walk cycles, idle animations in parks and plazas
- Nature: trees sway (vertex shader), water moves, clouds drift, birds
- Day/night and weather: smooth colour transitions, lights fade on
- UI: panels slide and fade (150–250 ms), numbers count up, buttons press down
- Camera: eased pan, zoom and orbit with inertia

**Model detail bar (every model must meet this):**

| Model | Must have |
| --- | --- |
| Cars and vans | Curved body, separate wheels with rims and tyres, glass windows, headlights and tail lights, mirrors, bumpers, door lines; 6+ body types |
| Buses, trucks, police, fire | Correct shape for the type, livery, light bars, ladders/cargo where real ones have them |
| Houses | Window frames and sills, doors with steps, pitched or flat roofs with tiles/edges, chimneys, gutters, fences, gardens; several variants per size |
| Shops and offices | Shopfronts with awnings and signs (original names), glass façades with mullions, rooftop AC units and water tanks |
| High-rises | Floors and balconies readable at a distance, lit windows at night, rooftop details |
| Service buildings | Recognisable at a glance: hospital with a cross and ambulance bay, fire station with garage doors, school with a playground |
| People | Human proportions, varied clothes and skin tones, walk and idle animations |
| Street details | Lamps, traffic lights, zebra crossings, bus shelters, benches, bins, parked cars |

**Level of detail:** each model has 3 versions (close, mid, far). Close-up views show full detail; far views use simpler versions so 384×384 cities stay at 60 FPS.

**How the agent gets models that look this good:** an AI agent writing code alone produces boxy models, so use these sources, in this order:

1. **AI 3D model generators** (e.g. Meshy, Tripo, Rodin): the agent writes the prompts and reference descriptions, you or the agent generate the models, and the agent cleans up, reduces polygons, sets colours and exports to glTF. Use a plan whose terms allow commercial use, and check them before starting.
2. **Licensed low-poly asset packs:** CC0 packs (e.g. Quaternius, Kenney) or paid packs whose licence explicitly allows use in a web game.
3. **Blender Python scripts** written by the agent for repeated parts: window grids, façades, roofs, road furniture, building variants.
4. **Optional:** for a handful of hero landmarks, a freelance 3D artist gives the best result.

The agent re-colours everything to match the chosen style palette, so mixed sources still look like one game. Every model's source and licence goes into ASSETS.md. Animations use a tweening library (e.g. GSAP) and skinned glTF characters with licensed animations; repeated objects use GPU instancing.

## Phase plan

Fourteen phases (0, 0.5, 1–12), each ending in something you can play. Paste each prompt as written; replace `[GAME NAME]` with your chosen name.

### Phase 0 — Project setup

```text
Phase 0. Set up the project for [GAME NAME]: Vite + React + TypeScript +
Three.js, ESLint, Prettier, Vitest, Playwright, GitHub repo, and auto-deploy
to Cloudflare Pages (or Netlify) so every push gives me a preview link.
Create /docs with PROGRESS.md, DECISIONS.md, ASSETS.md. Show a title screen
with the game name and a "New City" button that opens an empty canvas.
```

- [ ] I can open a link on my laptop and phone and see the title screen
- [ ] "New City" opens an empty game screen

### Phase 0.5 — Art style test (approve the look first)

```text
Phase 0.5. Before building game systems, make a small style-test scene in
Three.js that follows the "Art direction and animation" section: a hilly
patch with a lake, a curved road, 6 houses, 2 shops, trees, a car driving
the road, two walking people, and a day-to-night loop. Show a building
placing with a pop bounce and another growing from scaffolding. Make 3
colour/lighting variations (A, B, C) I can switch between with buttons.
Models must meet the "Model detail bar" (real car shapes, detailed
buildings, no boxes): use the model sources listed in that section, and
tell me exactly what I need to generate or approve. Keep 60 FPS.
```

- [ ] It looks warm, cartoon-coloured but realistically detailed — no box-shaped cars or buildings
- [ ] Every animation is smooth, with no jumps or flicker
- [ ] I picked A, B or C (or asked for changes) — this becomes the style guide for all later phases

### Phase 1 — Terrain, maps and terrain editing

```text
Phase 1. Build a low-poly 3D terrain with Three.js: a height-map grid
(sizes 128, 256, 384), 10 terrain types (e.g. grass, forest, sand, rock,
snow, marsh, farmland, clay, gravel, wetland), water that sits in valleys
and bays, trees. Camera: pan, zoom, orbit, tilt; works with touch.
Terrain panel with a brush (size S/M/L, strength, soft/hard): raise, lower,
level, smooth, slope, flat lot; dig ponds, lakes and canals, fill water,
make beaches; one-click hills and mountains with erosion. Undo/redo.
Map picker on "New City": start with 4 original maps, each with a name,
one-line description and tags (by the sea, mountains, river...).
Use Web Workers for terrain generation. Keep 60 FPS on 256x256.
```

- [ ] I can raise a hill, dig a lake and a canal, and undo it
- [ ] Map picker shows 4 different maps; a 384×384 map still moves smoothly

### Phase 2 — Roads and bulldozer

```text
Phase 2. Road system drawn like on paper: straight roads at any angle and
smooth curves, starting from any point; a new road snaps to the side of
another road, its end, or a junction. Three tiers: street, avenue, highway.
Roads follow slopes. Any junction can become a roundabout (mini, medium,
large) with give-way rules. Raised roads become viaducts on piers with
automatic ramps; bridges at any height over water and canals; tunnels
under hills and streets; highway on/off ramps. Compact road bar: shape,
level, paving, roundabout. Bulldoze, undo, cost shown before placing.
Write tests for junction snapping and curve geometry.
```

- [ ] Curved roads join neatly anywhere; junctions turn into roundabouts
- [ ] A road can cross a valley on a viaduct and go through a hill in a tunnel

### Phase 3 — Zoning and districts

```text
Phase 3. Zone tools: residential, commercial, industrial and offices, each
in low / medium / high density, painted by dragging along roads (zones
form lots along road frontage, so they follow curved and angled roads).
Lots only develop with road access. Buildings appear over time with the
scaffolding-and-grow animation and level up in stages (1-5) as land value
and services improve; higher levels swap to bigger, more detailed models.
De-zone tool. Lot sizes vary (1x1 to 4x4) so streets look natural.
District tool: paint areas, name them, pick a colour, show district names
on the map; districts will later get their own taxes and policies.
```

- [ ] Zones follow curved roads and fill with houses, shops, offices and factories over time
- [ ] Buildings visibly level up into bigger models
- [ ] I can create, colour and rename a district

### Phase 4 — Utilities and the core simulation

```text
Phase 4. Move the simulation into a Web Worker with a game clock and date
(pause, 1x, 2x, 3x; keyboard 0-3). Utilities: power plants + power lines
and water pumps + pipes, each with capacity and coverage; buildings
without power or water stop growing and show a floating warning icon.
Citizens: population by age (child, adult, senior), households, jobs per
building, unemployment. Demand bars for residential, commercial, industrial
and offices. Land value, approval rating (0-100%) and a top bar showing
population, money, income per day, approval, time and speed controls.
Overlay buttons for power, water, land value, pollution, approval.
All numbers in balance.json. Write unit tests for every rule.
```

- [ ] Demand bars react when I zone too much of one type
- [ ] Cutting power makes buildings show a warning icon
- [ ] The top bar shows population, money, income, approval and time

**Also paste for Phase 4:**

```text
Also in Phase 4: power sources coal, gas, solar, wind and hydro (each with
cost, output, pollution; solar/wind vary with day and weather later).
Water and waste: sewage pipes + treatment plant, landfill, incinerator,
recycling centre. Three pollution types: air, ground/water, noise (roads
and industry), each with an overlay and an effect on land value and health.
```

- [ ] Dirty power is cheap but pollutes; clean power costs more
- [ ] A highway next to houses lowers their land value

### Phase 5 — Budget and city services

```text
Phase 5. Budget panel: tax rate per zone type (0-20%), separate rates per
district, service budgets (50-150% funding changes effectiveness), upkeep
list, monthly income/expense report with charts, warning before
bankruptcy. Services: school, hospital, police, fire station, park,
garbage collection, each with a coverage radius, capacity and vehicles
that drive out on calls; coverage raises approval and land value.
Buildings show complaint bubbles when a service is missing.

LOAN SYSTEM:
- Three loan sizes: small, medium, large. Each has its own amount,
  interest rate and term (e.g. 5, 10, 20 game years), all in balance.json.
  Maximum 3 active loans.
- City credit rating (AAA to D): improves with on-time payments and a
  healthy balance; drops with missed payments, high debt-to-income or
  negative balance. Rating changes interest rates and which loans you can
  take.
- Repayments taken automatically each month and shown in the budget report.
  Early repayment at any time with a small fee; shows interest saved.
- City bonds (unlocked at a mid-game milestone): large borrowing for big
  projects (metro, airport) with longer terms.
- Debt consequences: missed payment -> warning + rating drop; 3 missed in a
  row -> services auto-cut to 75% and approval falls; Career mode ends after
  12 months below zero with a "city taken over" screen (can reload a save).
- Loans panel: active loans, remaining balance, monthly payment, interest
  paid, credit rating with explanation of what affects it.
- Sandbox mode: loans hidden (unlimited money).
Write unit tests for interest, repayment, rating changes and bankruptcy.
```

- [ ] High taxes make people leave; low taxes drain money
- [ ] Placing a school shows its coverage and improves nearby approval
- [ ] I can take a loan, see it in the budget report, and pay it off early
- [ ] Missing payments lowers my credit rating and makes new loans cost more
- [ ] Staying in debt too long ends a Career game with a clear message

**Also paste for Phase 5:**

```text
Also in Phase 5: education levels (primary, high school, university);
workers' education decides which jobs they can fill and unlocks offices.
Health: clinic, hospital, cemetery, crematorium; sickness and abandoned
buildings without them. Crime rises without police; fires spread between
buildings without fire coverage. Policies panel (city-wide and per
district) with cost and effect for each. City info: click any building
to see residents/workers, happiness, problems and level; graphs over time
for population, money, approval; advisor warnings; a news ticker with
original short headlines about your city.
```

- [ ] Clicking a building shows why it is unhappy
- [ ] A district without police shows rising crime

### Phase 6 — Progression and building catalog

```text
Phase 6. Population milestones unlock new buildings, road types and map
expansion tiles, with a celebration popup. Move all buildings into
buildings.json (id, name, size, cost, upkeep, effects, unlock level, style
variants). Build a searchable in-game catalog panel with categories.
Start with at least 150 original buildings.
```

- [ ] Reaching a milestone unlocks something new
- [ ] Catalog search finds buildings by name and category

**Also paste for Phase 6:**

```text
Also in Phase 6: service building upgrades (extensions that add capacity)
and landmarks with city-wide bonuses. Industry chains: farming, forestry,
ore, oil — raw goods to factories to shops by truck. Import/export at the
map edges with prices that affect the budget.
```

- [ ] Shops run out of goods if industry or trade breaks
- [ ] Upgrading a hospital adds capacity; a landmark gives a visible city-wide bonus

### Phase 7 — City styles and art upgrade

```text
Phase 7. Add 14 original city styles, all free, chosen per city and
switchable later, defined in styles.json. Suggested themes (rename freely):
Lankan Fort Town, Kandyan Hills, Tropical Coast, Monsoon Delta,
Mediterranean Harbour, Nordic Fjord, Desert Caravan, Alpine Village,
Prairie Town, Garden City, Brick Industrial, Art Deco Boulevard,
Neon Night City, Solar Tomorrow. Each style has its own houses, shops,
offices, colours, street furniture and 4-5 original landmarks you design.
Grow the map list to 20 original maps with real terrain (e.g. Tea Estate
Slopes, Coral Bay, Twin Lagoons, Rock Fortress Plain, Monsoon River,
Cliff Harbour, Salt Flats...), sizes up to 384x384, with your own names
and descriptions. Do not reuse other games' style, map or landmark names.
Models must meet the Model detail bar; sources and licences logged in
ASSETS.md.
```

- [ ] 14 styles, each clearly different, each with its own landmarks
- [ ] 20 maps in the picker; ASSETS.md lists a source and licence for every model

**Also paste for Phase 7:**

```text
Also in Phase 7: decoration tools — footpaths, plazas, fences, benches,
lamps, trees and other props; paint ground surfaces (grass, paving,
gravel, sand). Decorations raise nearby land value slightly.
```

- [ ] I can lay a plaza with benches and lamps and paint paving on the ground

### Phase 8 — Traffic and public transport

```text
Phase 8. Traffic: cars, sports cars, trucks, buses, police cars and fire
trucks drive between homes, jobs and shops with pathfinding over streets,
roundabouts, viaducts and tunnels; parked cars in parking spots. Traffic
overlay shows congestion; commute time affects approval.
Public transport: place bus stops along streets and draw bus routes (buses
drive in normal traffic and pick people up); metro stations and lines under
the city. Transport control centre: line map, riders per line, cost to the
budget. Keep 60 FPS: instancing, pooling, fewer agents when zoomed out.
```

- [ ] Bad road layouts cause visible jams; a bus or metro line reduces them
- [ ] Control centre shows each line's riders and cost

**Also paste for Phase 8:**

```text
Also in Phase 8: trams, passenger and cargo trains with stations and
tracks, a harbour, an airport, taxis, bike lanes and footpaths that
citizens use. Add them all to the transport control centre.
```

- [ ] Trains, trams, ships and planes run on their routes and carry passengers or cargo
- [ ] Citizens choose between car, transit, bike and walking based on travel time

### Phase 9 — Walk, drive, outbreak mode and expansion modules

```text
Phase 9. Explore modes, entered from a button in build mode and exited
with Esc (the camera flies smoothly in and out):
(1) Walk: third-person character on streets, paths and parks, with walk/
    run animations and collision with buildings; citizens walk around you.
(2) Drive: pick a car model and colour, then drive with Rapier physics
    that hold the road, climb slopes, cross bridges and viaducts and go
    through tunnels without getting stuck on poles. AI traffic reacts to
    you. Keyboard, gamepad and on-screen touch controls.
(3) Outbreak: optional zombie survival mode in your own city. Original
    zombie and survivor designs (no characters from films or games). Waves
    grow each night; police and fire stations are safe zones; survive N
    nights to win; the city keeps its buildings when you exit. Rated as
    cartoonish, not gory.
Then add, each as a toggle in settings: day/night cycle with lit windows;
seasons and weather (rain, snow, fog) that affect demand and solar/wind
power; disasters (fire, flood, earthquake) with service response;
tourism with hotels, attractions and tourist spending.
```

- [ ] I can walk and drive anywhere in my city and return to build mode
- [ ] Outbreak mode is playable and can be switched off
- [ ] Night looks good and each module can be turned on or off

### Phase 10 — Saves and game modes

```text
Phase 10. Save system in IndexedDB: unlimited cities (save slots with thumbnails),
autosave every 5 minutes, export/import a save file. Game modes: Career
(milestones), Sandbox (unlimited money, all unlocked), and 3 Scenarios
with goals (e.g. reach 10,000 people without going into debt).
```

- [ ] Closing and reopening the browser keeps my city
- [ ] I can move a save to another computer with export/import

**Also paste for Phase 10:**

```text
Also in Phase 10: achievements and optional challenges (e.g. build a
car-free city of 20,000). Map editor: create terrain, water and start
conditions, save and share maps as files that other players can import.
Confirm save versioning: a save from Phase 4 still loads.
```

- [ ] Unlocking an achievement shows a popup and it appears in an achievements list
- [ ] I can make a map in the editor, export it, and start a new city on it

### Phase 11 — Tutorial, audio, languages, mobile

```text
Phase 11. Guided tutorial for the first city, tooltips on every tool.
Music and sound effects with volume controls. i18next with English only
(Sinhala, Tamil and more come after the MVP). Touch controls and a responsive HUD for phones and
tablets. Settings menu: graphics quality, language, audio, controls.
```

- [ ] A first-time player can finish the tutorial without help
- [ ] Switching language changes all text

**Also paste for Phase 11:**

```text
Also in Phase 11: photo mode (hide UI, free camera, depth of field and
colour filters, save PNG). Accessibility: colour-blind friendly overlays,
UI scale slider, remappable keyboard shortcuts. Graphics presets low /
medium / high, auto-picked on first launch.
```

- [ ] Photo mode saves a clean screenshot with no UI
- [ ] On "low" graphics the game runs smoothly on an older phone

### Phase 12 — Polish and release

```text
Phase 12. Performance pass on a 384x384 map. Make the game an installable
offline web app (PWA). Add an About/credits screen listing asset licences.
Run a full Playwright play-through test. Fix all known bugs. Connect my
domain, add basic privacy-friendly analytics, and write a short player guide.
```

- [ ] Game installs from the browser and works offline
- [ ] A 30-minute play session has no crashes or console errors

**Also paste for Phase 12:**

```text
Also in Phase 12: privacy policy and terms pages (plain language, owner
reviews them). Confirm crash reporting works in production. Optional,
only if the owner asks: a donation link or optional cosmetic extras.
```

- [ ] Privacy and terms pages are linked from the main menu
- [ ] A test error shows up in the crash-reporting dashboard

## Feedback template

The agent can only act on feedback it can picture. Copy this after each playtest and fill in what applies.

```text
Feedback on Phase N:

WORKS WELL (keep this):
- ...

BUGS (what I did -> what happened -> what I expected):
- I dragged a road across water -> it disappeared -> it should build a bridge

CHANGES I WANT:
- Make houses grow faster (about twice as fast)
- The budget panel is hard to read on my phone

NEW IDEAS (only if they fit this phase, otherwise add to the backlog):
- ...

SCREENSHOTS: attached
DECISION: fix these, then show me again   |   Approve phase N
```

**Tips for good feedback:**

- Attach screenshots or a short screen recording; agents can look at images.
- Describe the feeling *and* a concrete change: "too slow — about 2× faster."
- Keep one feedback message per round so nothing gets lost.
- Ask "Show me /docs/PROGRESS.md" at any time to see where things stand.
- If a session gets long or confused, start a new one with: the Master instructions + "Read /docs/PROGRESS.md and continue phase N."

## Release and risks

A static, single-player game costs almost nothing to run: hosting is free and the only fixed cost is a domain name.

**At release:**

- [ ] Domain connected (e.g. a subdomain of 4bex.com) with HTTPS
- [ ] Credits screen lists every asset and its licence
- [ ] Privacy note: saves stay on the player's device; analytics are anonymous
- [ ] Backlog file (/docs/BACKLOG.md) holds ideas for future free updates

| Risk | What happens | How to avoid it |
| --- | --- | --- |
| Copying another game | Takedown request, store or host bans, reputation damage to 4BEX | Own name, own art, own text; agent follows the Originality rules |
| Unlicensed art or music | Same as above | Only own, AI-generated (commercial plan) or properly licensed assets, logged in ASSETS.md |
| Agent loses track in long sessions | Repeated bugs, undone features | Keep PROGRESS.md current; restart sessions from it |
| Performance drops as cities grow | Lag on big maps | 60 FPS target in every phase; test with 3,000 buildings on 384×384; LOD and instancing |
| Scope creep | Game never finishes | New ideas go to BACKLOG.md unless they fit the current phase |
| Losing saves | Players lose cities when clearing browser data | Export/import save files; remind players in settings |

**Two more risks to watch:** AI-generated 3D models can be messy or too heavy, so the agent must clean, simplify and test each one before use. And the economy (taxes, loans, upkeep) is easy to make too easy or too hard, so play at least one long Career game after Phase 5 and after Phase 8 and send balance feedback.

**Rough effort:** with an agent working daily and you giving feedback each day, expect about 2–4 days per early phase and 1–2 weeks each for Phases 1, 2, 8 and 9 (3D terrain, free-angle roads, traffic and walk/drive are the hardest parts). With the full feature list, plan on 4–6 months to a polished release; you can launch publicly after Phase 7 and add the rest as free updates.
