# Decisions

## 2026-12-30 — Money that players see and care about (Claude Opus 5.6, unreviewed)

Players asked where their money is and did not mind when it went up or down. The owner chose: gold coin, Money first, its own tour stop, different good and bad days, the reason, days left, and what comes next. Step warnings are left out for now. No price, tax, rule or save changed.
- **"Lasts N days" shows from 60 days down** (`story.daysAheadMost`, the number the supplies already use). "Lasts 4,166 days" helps nobody. **Owner to confirm.**
- **Paying is not bad news.** The figure is red only when a day closed at a loss; a payment is white. It stays 3 seconds, not 1.6.
- **A new city is not told off** for its first road: no red, no sad sound, and the Money page explains it. Before, the button said "No income yet" and the page showed a red box.
- **In debt with a gain** the Money page said "Nothing needs you here". It now names the debt and about how many days it takes to pay off.
- **The day's money leads the headlines for 6 game hours** (`feed.moneyLeadHours`). Other midnight news stood before it, and at 4x its turn never came. Only serious news such as a fire goes first. **Owner to confirm.**
- **Download:** the work was 0.5 KB over the limit at first. The limit stays. Data files are now packed whole (`json.namedExports: false` in `vite.config.ts`), and about 40 English texts that nothing used are gone. About 2.8 KB is free.

## 2026-12-30 — Roads go where the player means (Claude Opus 5.6, unreviewed)

Players said roads were built in unexpected ways. Six faults were reproduced; the owner said yes to all six repairs, with the two changes to the L.
- **A slip of one tile is no corner** on a drag of 6 tiles or more (`roads.json` `snap.slipTiles`, `slipMinTiles`; 6 is **owner to confirm**). Straight only: Free keeps its angle, Shift its 15 degree steps.
- **A side street leaves the road where the player pressed**, so the shorter leg may go first. **Assumed, owner to confirm:** the same holds for a road the drag ends on; before, the street met that road at the corner, not where the player let go.
- **A street beside street ends moves one tile to join them** instead of slanting, or touching without a join. The preview shows the moved street before the player lets go. Being joined counts more than the exact row.
- **A join is never given up** to make a street straight. The old rules still decide each road; the new ones only choose which tiles they are asked about (`planRoadShape`, `planSquare`).
- **A road that runs up against another joins it or is refused** (owner, 2026-12-30, after a street in the owner's own city touched a road and was not joined). The reason is the one the join itself fails on, mostly "Too close to another junction"; the 16 m rule stays. This replaces "a join the junction rules refuse leaves the road as drawn". A street right beside a road and in line with it is still its own street.
- **Both halves of a wide road's end join straight** (owner, 2026-12-30). A wide road has one joining point, in one of its two rows; a player cannot see which. A road drawn from the other row moves over by that one tile, instead of slanting to the point or touching the end unjoined. A wide road drawn up to the end of a street does the same.
- **A wide road narrows into a small one** (owner's request, 2026-12-30: "connect like normal roads"; the 24 m and 40 % are proposed). `roadTaper.ts` holds the one rule; the road mesh and the car lanes both read it. Cars merge with the rule they already had where two lanes meet in one, only 24 m earlier. It is a look: tiles, price and capacity stay.
- **Lamps and crosswalks at tight junctions** (owner, 2026-12-30: "normal ones stay the same"). The 9 m clear space round a junction's middle stays; where two roads leave closer together than 75° (proposed), a lamp or tree is also left out when it would stand on the other road. The crosswalk's place is unchanged, so cars stop where they did; only its bars and stop line end at the kerb where the road narrows. Two wide roads meeting squarely have the same lamp fault and were left alone: that changes normal junctions, so the owner decides.
- **The bulldozer cuts a curve along the curve** (owner, 2026-12-30: one tile of a curved street taken away left a ring of road). It measured from the lower end of the map while the road ran the other way, and measured tiles along the straight line between the ends. Side effect: the refund for a tile of a curve is now for the true length. A leftover hidden inside another road of its junction goes with the cut. A piece keeps only tiles the road already had, so a cut can never put road under a building.
- **The 3D library's own messages are shortened in the published game** to the name of the part they come from (`trimThree.ts`), to stay within the 0.80 MB download limit. The limit was not raised. In development they are complete.
- **Joining the smoke haze and the roads went 1.3 KB over the download limit**; the limit stays. Left out of the build: the translation library's warnings, which only its debug mode shows (`trimI18n.ts`); more of the 3D library's messages; spaces in its shader building blocks, except the two blocks the game changes itself (`tightChunks`, guarded by a test); limits that only the tests read. 42 English texts nothing used are gone from `en.json`; texts with a Sinhala or Tamil draft stay. About 0.1 KB is left, so the next feature needs room first.
- **A second finger drops the road.** Only the road tool changed; zones, bulldozer and other drags still act when a second finger comes down.
- **The pencil reads every point the pointer passed**, not one per picture.

## 2026-12-30 — Smoke haze, a trial (Claude Opus 5.6, unreviewed)

Players asked why homes get smoke when the arrows point the other way. The owner chose a haze from moving sketches: 20 % in the normal game (raised to 30 % the same day, after seeing it in the game), a switch in Settings, clearer words. No rule, price or save changed.
- **Two see-through sheets, not clouds** (`smokeHaze.ts`): clouds on top of each other would pass the limit. How thick a spot is comes from the air grid; only the wisps drift.
- **Changed after seeing it in the game, owner to confirm:** the Air pollution view hides at most 40 %, not 62 % (that hid the arrows and the legend's colours); the brown is lighter than in the sketch (the dark one looked like bare ground); it is at its thickest from a smoke of 40, not 81.
- **Clearer wisps, same day (owner's request; the 30 % stays):** the haze looked like dry grass. In heavy smoke the wisps closed up into one sheet, and the two sheets had different patterns, so one filled the gaps of the other. Now both share one pattern, stretched along the wind, with real gaps (`pollution.json` → `haze`, `wisp…`). The colour is unchanged. In the Air pollution view the wisps changed too; its 40 % did not.
- **Off in the normal game only.** The Air pollution view always shows the haze. Other layers never do: it would spoil their colours.
- **The words of the Air pollution view** now say that some smoke goes against the wind and that homes belong well away on every side.
- **Download:** 0.8 KB over the limit at first. The limit stays. The build now takes comments and indents out of our own shader texts too (`vite.config.ts`), and 24 English texts that nothing used are gone from `en.json`. About 0.4 KB is left.
- **Reference look:** how other games show smoke was read about on the web only; no art, text or styling was taken.

## 2026-12-30 — Quick tour of the screen (Claude Opus 5.6, unreviewed)

The owner asked for a quick guide with Skip and approved `tutorial.md` §22.
- **The city waits** while the tour is open the same way it waits for the settings window; the speed the player chose is kept. Game keys do nothing meanwhile.
- **Finished and skipped are one flag** in the profile (`tutorial.tour`, profile version 4). Older profiles count as "not seen", so players from before get the tour once, in their next new city. "Restart the tutorial" brings back June Pell's ten steps only.
- **June Pell's card waits** until the tour ends.
- **If the late texts cannot load** there is no tour, and the city is not held up.
- **Browser tests** start as a player who has seen the tour (`playwright.config.ts`); `quick-tour.spec.ts` starts as a new one.

## 2026-12-30 — Living Map joined with the better look and the building signs (Claude Opus 5.6, unreviewed)

The owner asked to merge every branch and to update the published game.
- **Who shows a warning?** A problem at a building, a plant or a road is a sign over it (`building-signs.md` rule 5). "Something is missing" near a building may be a red Living Map label. The rest stands at the side. Never two at once. Labels for useful places stay, and make way for the words of a sign.
- **Download:** the two together were 3.7 KB over the limit. The limit stays. `trimThree.ts` now also leaves out the 3D library's reflections, shared uniform groups, morphing and five colour curves; `threeParts.test.ts` stops the game from using them. It keeps the library's slot for our own day colours (`sceneLook.ts`), which Living Map alone had left out. About 3.7 KB are free.
- **The maker's name is hidden for now** (owner, 2026-12-30): not on the title screen, in the legal pages or in the README. The contact line in Privacy and Terms shows only when `release.json` has an address; the old one was a made-up example. `makerName.test.ts` keeps it so. Working documents still name it.

## 2026-12-30 — The game is published on GitHub Pages (Claude Opus 5.6, unreviewed)

The owner asked to play the game on GitHub and made the repository public. This replaces "Cloudflare Pages later" (`pwa-release.md` §18, row 1).
- **Address:** `https://kaif77.github.io/city-builder/`, a sub-folder. `TERRA_NOVA_BASE` says which folder a build is for; without it the game sits at `/`, as before.
- **When:** every change of `main` builds and publishes (`.github/workflows/pages.yml`). Other branches do not, so `main` is what players see. Lint and the build must pass; the tests are run before a merge, not there.
- **Manifest:** its addresses are read from where it lies, and its `id` is left out, which means the start address: the same as before at `/`.
- Saved cities belong to one browser and one address, so they do not move to the new site.

## 2026-12-30 — Better look, step 4: roads (Claude Opus 5.6, unreviewed)

Looks only: no lane, price, rule or save field changed. Numbers in `roads.json` `look`; all of them **owner to confirm**.
- **Pavements** stand inside the road's own tiles, 14 cm high: 1 m on a street, 1.4 m on Main street and One-way, 1.5 m on an Avenue, 0.8 m beside parking bays, 0.75 m on Wide one-way, none on Motorway, Ramp and Walking street. The width is what the lanes leave free: a test checks that the widest vehicle (2.5 m) never touches one. People walk 0.5 m from the edge (0.75 before), on top of the pavement.
- **Asphalt is one dark grey** with only a hint of the road type's colour (it was the type's own colour: green, brown, red). The other five surfaces keep their tints and get a pattern.
- **Patterns are worked out by the graphics card**, no picture files; Low graphics has plain colours.
- **Paint:** solid line between two directions of two lanes, white side lines on fast roads, stop lines at crossings (not at roundabouts), arrows on one-way streets. None of it on gravel and dirt; zebras stay on every surface (`junctions.md`).
- **Medians** are grass with kerbs, stop before a crossing and a bend, and are left out where less than 9 m would remain.
- **Street trees:** every 12 m on both pavements of the Tree-lined street, every 16 m on the Boulevard's median. Not saved, no effect on approval or noise.
- **Lamps** moved to the back of the pavement (0.2 m from the edge, 0.6 before).

## 2026-12-30 — The guide's first step counts what the player does

"Look around" ticks on a drag of 6 pixels or more, a turn, a camera key, a pinch, a zoom or after Show me. The game moving the camera by itself never ticks it.
On a low window a panel the player opens lies over the guide card; only the card's own "Hide the guide?" question lies over the panel.

## 2026-12-29 — Better look, step 3: vehicles (Claude Opus 5.6, unreviewed)

Owner's order: "better vehicles". The numbers and colours are ours: **owner to confirm**. They are in `traffic.json` → `vehicles.look`; shapes in `src/render/vehicleMesh.ts`, drawing in `src/render/vehicleFleet.ts`.

| What | Choice | Why |
|---|---|---|
| Where the shapes come from | Built in our own code. No downloaded models, although free ones were suggested to the owner first | The credits say every shape is drawn by the game's own code, and only 0.01 MB of the first download is left |
| Bodies | One for each of the 11 kinds, the city bus, the tour bus and the player's pickup. Before, four shapes were shared by all | A police car, a hearse and a sports car could not be told apart |
| Sizes | Unchanged, except that the pickup is drawn as a pickup (6.6 m) inside the box of the truck it drives like | Traffic and driving rules read the sizes |
| Fire engine | Red. The number in the data was a purple by mistake | A look fix |
| Ambulance | A green first-aid sign, never a red cross | The red cross is an emblem protected by law |
| Private cars | Twelve quieter paints, picked by the car's number | Real streets are mostly white, grey and dark |
| Detail | Three levels by distance, sooner on Medium and Low; vehicles outside the picture are not drawn | `traffic.md` asks for 3 levels |
| Cars in the car parks of shops, offices and industry | The same cars, left out beyond 900 m (600 Medium, 300 Low) | One look |
| Cars that belong to the building models | The same bodies: car, patrol car, box truck, ambulance. School bus and fire engine models keep their own | One look |
| Lamps | Headlamps and tail lamps glow at night, brake lamps when braking. Beacons shine but do not flash | Flashing needs the reduced motion rule, so it is left for later |
| Cost | 1,000 vehicles and 3,000 parked cars: about 1.5 to 3.5 ms a frame, measured by themselves (High, the owner's M4) | A normal laptop has not been measured |

## 2026-12-29 — Better look, step 2: trees, bushes and flowers (Claude Opus 5.6, unreviewed)

Owner's order: "fuller trees with bushes and flowers". The numbers and colours are ours: **owner to confirm**. All in `nature.json`; drawn by `src/render/nature.ts`.

| What | Choice | Why |
|---|---|---|
| Where trees stand | Unchanged | Trees count for pollution, noise and industry, and are saved. Only their look is new |
| Kinds | Pine, broad and slim, a third each. Before, two thirds were pines | Leafy woods, from the `variant` every saved tree already has, so old cities change too |
| Bushes, flowers, tufts | Worked out from the tile. Not saved, free, in nobody's way; gone under a road, a building or paint, back when the tile is free | A look must not become a rule |
| Detail | All leaves close by, a simple crown further off, a speck far away; nearer limits on Medium and Low | Up to 16,000 trees on a map |
| Sorting | Trees are sorted again only after the camera has moved 6 % of its distance or turned a little | Sorting on every frame cost more than drawing |
| Garden trees, and the trees of simple parks | The same trees as in the woods. The Tree card is one tree now, not a green square with three | One look. Card pictures still show the old shapes |
| Cost | About 1 to 1.5 ms a frame more with the camera moving over 15,770 trees (384 map, High, the owner's M4, other programs running) | A normal laptop has not been measured |

## 2026-12-29 — Better look, step 1: light and ground (Claude Opus 5.6, unreviewed)

The owner approved the step ("better light, corner shading, calmer grass, zone colours only with the Zones tool"). The numbers are ours: **owner to confirm**.

| What | Choice | Why | Where to change it |
|---|---|---|---|
| Contrast | A gentle curve (0.45) and 10 % more colour by day, on every graphics setting; none at night | Black, middle grey and white stay as they were; the night must stay readable (play-test 20k) | `balance.json → light.look` |
| Corner shading | Our own small effect in `sceneLook.ts`, not the 3D library's | The download had 3 KB left | same |
| Who gets it | High only; it fades out between 450 and 700 m | It costs time on every frame. The automatic drop to a lower setting still guards slow computers | `quality.ts → cornerShade` |
| Cost | 13.6 ms a frame against 10.0 before, at 2600 × 1600 on the owner's M4 with a street of 31 buildings | A normal laptop has not been measured | - |
| Signs over buildings | Drawn after the shade | A wall behind a sign must not dirty it | `createSceneLook` |
| Farmland and clay | A calmer `ground` colour on the map; lists and swatches keep `color` | The orange patches were louder than the city. Building cost and tree growth are unchanged | `terrain.json → ground` |
| Zone colours | Only while the Zones panel is open or a zone brush is held. The pegs and marks of waiting plots stay | Over a finished street they hid gardens and pavements | `CityScene.tsx → syncZones` |

## 2026-12-29 — Living Map: the new frame around the city

The owner chose design 6, "Living Map. Build it as drawn, without Toy Town's colours or grades". Rules: `docs/specs/hud-toolbar.md` section 22. Unreviewed.

| Question | What was chosen | Why |
|---|---|---|
| The drawing has labels with street names ("happiest street") | "Happiest block" | Streets have no names in the game, and a made-up one would be a guess |
| What is a "good spot for homes"? | Empty, dry land without a zone, at most 3 tiles from a road, the nearest to where people live; only when homes are wanted 40% or more | It can be measured, so it is never a guess |
| A warning on the map and in the message column at once? | Only one of the two. No room for a label: it goes back to the column | Said twice is noise; not said at all is worse |
| Seven groups, but services and supplies had tabs of their own | Their tabs stand beside "All" in the same row | One row of tabs in every group |
| The loan rating has a letter (A, B, ...) | Kept | It was there before and is the owner's approved rule; "no grades" was said of the Toy Town design |
| Where do labels get their numbers? | Places are looked for once a day and after a change; the numbers are those of this moment | A label must never say something else than the ring |
| Reached the next stage, but the city moves up at midnight | The People ring stays at 100% until then | "0% to Town" at 1,014 people was wrong |
| "Utilities" or "Supplies"? | "Supplies" on the wheel, the panel and in the guide | One name for one thing |
| The guide card and an open panel on a small laptop | From 901 to 1500 pixels wide the panel ends below the guide | The Close button must stay in reach |
| Where does the "Fire!" card stand when a panel is open? | Under the guide, on the right | It covered the Close button of the panel |
| Texts of the old bars | 27 texts that nothing uses were removed; all others stay | They made the download bigger |
| Browser tests may use the graphics chip | `E2E_GPU=1`; without it nothing changes | About six times faster, and three groups can run side by side |
| The drawing uses the font Outfit | Not in the game yet: a similar font of the player's computer is used | It has to be downloaded, which needs the owner's yes |
| The new screens made the download 20 KB too large (limit 0.80 MB) | The limit stays. The 3D library's parts for headsets and for effects no model uses, the error reporter's own debug texts, and texts and styles of the old bars are left out (`scripts/trimThree.ts`) | The game draws the same. A new version of the library that looks different stops the build, and a test stops a model from using a part that is left out |

## 2026-12-29 — Building the approved designs: choices made while the owner was away

The owner asked for every part of `docs/prompts/build-approved-designs.md` without stopping, approved the specs written for it and lifted the
hold on the builder teams, the cat and goat, and the surprises. Everything here is unreviewed.

### Assumed, owner to confirm

| Part | Question | What was chosen | Why | Where to change it |
|---|---|---|---|---|
| 1 | How is a midnight under 0.1 seconds reached? | Less work first (each street walk and the service cover are worked out once and shared), then one piece of the day on each screen update from 2,000 residents. The clock waits, about a quarter of a second. | The day comes out exactly the same: 19 days of four cities were compared with the old code. | `balance.json → performance.spreadNightFrom` |
| 1 | Which computer counts as "normal"? | Only this Mac (Apple M4) could be measured, so a normal laptop and a phone are still open. | No other device was at hand. | - |
| 1 | What does the automatic speed test check? | All sums of one midnight at 50,000 residents under 700 ms and the longest piece under 200 ms in the test runner; 55 frames a second, 100 ms and 5 seconds in the browser script. | The test runner is about half as fast as the game and shares the computer. | `perf-budgets.json → bigCity` |
| 1 | The speed tests failed only beside 170 other test files. | `npm test` runs them after the others, alone. The limits are unchanged. | A speed test beside other work measures the other work. | `package.json` |
| 1b | What does a service building held over the map say? | How many people (or pupils of its level) it would serve who have nobody now, and how many it would only take over. Their homes light up: strong yellow for new, pale for already served. | One number answers "is this a good spot". | `src/engine/whoServed.ts` |
| 1b | Which reasons are given, and how many? | The main one first and at most one more, each with a button where the game can help: road, power, water, funding. | More than two is a wall of text. When the cause is not known, nothing is claimed. | `whoServed.ts`, texts `service.why.*` |
| 1b | How often is it worked out? | Only when the pointer enters a new tile: 11 to 14 ms in a city of 50,000. | It must not slow the picture. | `GameScreen.tsx` |
| 2 | Do months have 30 days or their real length? | Real length, no leap years. | The design says "18 February" for Day 49, and that is the real calendar. | `weather.json → monthDays` |
| 2 | How often does it snow? | 3 or 4 spells of 2 to 4 days each winter; 5 or 6 on a cold map; never on a tropical one. | "A few times each winter", and enough to plan for. | `weather.json → snowSpells` |
| 2 | How sure is the forecast? | Days 1 to 3 always come true. Day 4 is wrong 15 % and day 5 25 % of the time, and says "likely". | A promise must hold; "likely" must mean something. | `weather.json → forecast` |
| 2 | Is there time to build a plant after the warning? | Yes. Every plant takes one day and the warning comes up to three days before, so no quicker way is suggested. | Checked in the data. | `power.json → constructionDays` |
| 2 | What does each season ask for? | Spring: twice the rain. Summer: more clear days, no fog, 10 % more sun power and visitors. Autumn: twice the storms, three times the fog. Winter: snow, and 15 % less sun power. | Small enough never to ruin a city. | `weather.json → seasonWeights, seasonEffects` |
| 2 | Is everyone's Daily Challenge weather the same? | Yes, it comes from the date. All other new cities differ. | A shared challenge must be fair. | `LoadingScreen.tsx` |
| 2 | What does the calendar list as coming? | The next season, last loan payments, the day the cemeteries fill ("about"), a scenario deadline. | These are the dates the game really knows. | `src/engine/calendar.ts` |
| 2 | What happens in skipped days? | Each day is worked out in turn; before, a skipped week rolled once. | The forecast must come true. One older test was changed to the new rule. | `src/engine/weather.ts` |
| 3 | Missing police, clinics and cemeteries already cost approval through crime, illness and waiting bodies. Which counts? | The larger of the two, for each home, never both. | No double charge, and a safe town without police still hears it. | `cityNeeds.json → sharedWith` |
| 3 | When is a need amber, when green? | Green from 60 % of the people reached; under 10 % it counts as missing; between them amber, which costs nothing. | One small clinic for a big town is not an answer, but a partial one is not punished. | `cityNeeds.json → missingBelow, metFrom` |
| 3 | How fast does the loss grow from 1 to 4? | One point every 5 days, so 4 on day 25. | "Slowly". | `cityNeeds.json → daysPerPoint` |
| 3 | Can the player say no? | "Stop asking" in the list: no more talk or reminders, the approval loss stays. | "The player may refuse." | `NeedsTab.tsx` |
| 3 | Where is the list? | A third tab in the Approval card. | It is about approval, and it adds no button to a full bar. | `ApprovalPanel.tsx` |
| 3 | The old cemetery reminder at 2,000 residents | Replaced by the cemetery need (asked from day 1, reminded from day 5). | Two reminders for one thing. | `cityWarnings.ts` |
| 3 | Does low approval slow the Homes bar or moving in? | Moving in: how fast homes fill and how many start each night. The bar and its 10 % floor stay. | The bar says what people want; the pace says how many dare to come. | `buildings.ts` |
| 3 | What is "almost nobody"? | 5 % of the normal speed. | Never fully stopped, so a city can recover. | `cityNeeds.json → growth` |
| 3 | Which game is Casual? | The difficulty chosen in the wizard. A Tough city always uses the whole table. | Classic starts on Casual, so new players get the mild version. | `growthPace` |
| 4 | How much more rubbish does a level make? | 5 % more for each person per level. | A level already adds half as many people, who bring their own rubbish. | `growingCare.json → rubbish` |
| 4 | "A warning first, one trouble at a time" | The city counts days from 1,000 residents: tall buildings warned day 1, real day 6; rubbish warned day 11, real day 16. | Old big cities get the same time as new ones. | `growingCare.json` |
| 4 | Fire spread: near station only, or anywhere a station reaches? | As today: no spread wherever a station reaches. "Near" only halves the risk. | Making it stricter would be harsher than today. | `fire.ts` |
| 4 | How fast does a full plant wear, and what is full? | 1.5 times from 90 % use, 0.75 times below half. | Room to spare is worth building. | `wear.json → use` |
| 4 | What does automatic repair cost? | 10 % more. | The suggestion in the design. | `wear.json → automaticExtra` |
| 4 | Poor landfill | Takes in 25 % less a day, keeps its room. | Rubbish that is there cannot disappear. | `utilities.ts` |
| 4 | Is 60 days too late to matter? | Kept at 60. A busy plant gets there in 40, about 20 minutes at 4x. | The approved number; change it after a play-test. | `wear.json → wornFrom` |
| 4 | What may replace a plant? | The same kind, at least the same output and a higher price (gas after coal, treatment after an outfall). It costs only the difference, even for a broken one. | "For the difference in price." It can be cheaper than repairing a broken plant. | `wear.ts → replaceOptions` |
| 4 | Two plants built the same day | Up to 10 % apart, and 6 days between two breakdowns. | "Never all at once." | `wear.json` |
| 4 | What does Rebuild do now? | The same building goes up again, empty, at its old level. The button is on the ruin's own card. Before, only the plot was freed. | The design says "the same building". | `disasters.ts → buildAgain` |
| 4 | Which city decisions are there? | 13 questions with 39 answers, from 500 residents. | Small stories of our own, each with a good and a bad side. | `decisions.json` |
| 4 | A relaxed setting for decisions | Normal, Less often (12 to 14 days) or Never, on the card and in the messages panel. | Easy to find when it bothers you. | `decisions.json → everyDays` |
| 4 | Which districts want something? | Only districts the player painted, from 200 residents. | Nobody is punished for not using districts. | `decisions.json → neighbourhoods` |
| 5 | Which milestones bring a team? | 1,000, 4,000, 10,000 and 25,000 residents. | The four stages after the first village; with two yards that makes exactly 15. | `builders.json → milestones` |
| 5 | How can a new player never get stuck? | Below 100 residents helpers from the next town build everything at once. | Nothing to explain in the first minutes. | `builders.json → helpersBelowResidents` |
| 5 | Which small green places need no team? | Tree, field, pocket park, park, town square, playground. | The parks people walk into; filling an area with parks would block the line. | `builders.json → noTeamCards` |
| 5 | Private builders and the older pace of zones | Only the private builders count (10 sites, 1 more for every 1,000 residents). Free sites fill over half a day. | The plan says never both. Homes still appear a few at a time. In a test with endless demand the city had 4,100 residents on day 30 and 10,000 on day 60. | `builders.json → privateSites` |
| 5 | Builders' yard | Under Services with a tab of its own, 3 × 2 tiles, from 1,000 residents, needs a road. | No category goes over 5 cards. | `services.json → buildersYard` |
| 5 | How long do extensions and repairs take? | A day; a repair 0.25, 0.5 or 1 day. The building goes on as before meanwhile. | "Repairs from part 4 use the teams", without a second punishment. | `builders.json → upgradeDays, repairDays` |
| 5 | What goes first in line? | Repairs, plants being replaced, and rebuilt ruins. They may always be ordered, also with 10 waiting. | "Emergency repairs go first." | `builders.ts → urgent` |
| 5 | Teams in older cities | On, with the teams they have earned. Sites already begun are finished without a team. | "Old cities load without stopping work already begun." The Builders panel can switch teams off. | `builders.ts → applySavedBuilders` |
| 5 | Landmarks | Still stand at once; they become big projects in part 6. | One change instead of two. | part 6 |
| 5 | Truck and small workers | Come with part 7, where they can be clicked. | They are drawn once, with their jokes. | part 7 |
| 6 | Until when can the speed be chosen? | Until a quarter of the work is done. | The choice sits on the building's card, after placing; a second question before every click would slow building down. | `builders.json → speed.chooseUntil` |
| 6 | How much is "+1 land value close by", and its limit? | Within 3 tiles, at most +3 on any spot. | The plan asks for a limit, like parks have. | `builders.json → careful` |
| 6 | An addition: "build with care unless I choose otherwise" | A tick box in the Builders panel, off. | Saves a click for every building. | Builders panel |
| 6 | How do stars count with two teams, and on big projects? | With two teams the better one's stars count. On a big project each star saves a thirtieth, so three teams with 3 stars save 30 %. | Otherwise two good teams would always hit the limit of a third. | `builders.ts → workRate` |
| 6 | Three teams are not free at once | They come one by one and hold their place; work starts with the third. | Otherwise a busy city could never begin a landmark. | `builders.ts → syncBuilders` |
| 6 | What does an unfinished landmark bring? | Nothing: no approval, land value, visitors or tour bus. | It is a building site. | `landmarks.ts → standing` |
| 6 | Do all five landmarks count as big projects? | Yes, the small monument too. | The plan says "a landmark". It now needs 8 teams, so about 10,000 residents, or 1,000 with a yard. | `builders.json → project` |
| 6 | "Day 1" in the top bar | Hidden between 901 and 1360 pixels width; it is in the date's tooltip. | With the date from part 2 the bar took two lines on a small laptop and covered the map's top edge. | `styles.css`, "The date and the calendar" |
| 7 | Where do the figures and jokes live? | In their own part of the program (`src/fun/`), loaded after the start, with their own text file. | The first download stays small, and the cat, the goat and the surprises can use the same figures and speech bubbles. | `src/fun/` |
| 7 | How often do things happen? | See `fun.json`: a tea break about once in 4 minutes at a site, an oops once in 6. | "Rare enough to stay funny." | `fun.json → crew` |
| 7 | Which finished jobs unlock outfits? | 5, 15 and 40, all teams together. | The first after a few minutes, the last in a small town. | `builders.json → outfits` |
| 7 | Also on Low graphics? | Yes. | Everything together is two drawing steps. | `CityScene.tsx` |
| 8 | Do the show vehicles join the real traffic? | No. They drive real roads but do not queue, and nothing depends on them | The design says they must not change a rule | `src/fun/life.ts` |
| 8 | How big must a site be for a crane? | 4 tiles or 3 floors | A crane over every small house would fill the map | `motion.json`, `life.crane` |
| 8 | How long do animations last? | Building effects under 1 second; floating money 1.5 seconds so it can be read | "Short and calm" | `motion.json`, `life` |
| 8 | What happens to lights without power? | Kept as it was: dark windows, no flicker | Fast flashing can harm people | `nightLights.ts` |
| 8 | How often does a big city redraw buildings that finish by themselves? | At most every 2 seconds above 2,000 people; what you build shows at once | It cost a tenth of the frames since builders finish sites all day | `balance.json`, `performance.rebuildEveryMs` |
| 9 | What do the cemetery's choices cost? | More ground: 2,500 for 15 spaces, at most 3 times. Another cemetery and a crematorium as before | Cheaper than a new one, but not for ever | `balance.json`, `deathcare` |
| 9 | What happens to a cemetery from an older save that holds more than 20? | It gets 20 free spaces on top of what it holds | It must not complain the moment the city loads | `balance.json`, `deathcare.oldSaveSpare` |
| 9 | Does a crematorium stop the warning? | Yes. It takes over when the cemeteries are full | Then nobody has to wait | `cityWarnings.ts` |
| 9 | Power for snowy days: a building or an add-on? | An add-on on any power plant: 30 % of its price, gives up to 40 % of its output for about 48 hours, fills with spare power | The power tab already has its 5 buildings | `buildingIdeas.json`, `powerStore` |
| 9 | Bigger classes: how much? | 30 % more places, every school year a third longer, 10 % of the school's price once, back for free | Cheap but slower, as designed | `buildingIdeas.json`, `biggerClasses` |
| 9 | How do the other ideas appear? | As six new questions in "People ask you to decide", so never all at once, and only in their season or when it applies. No answer changes nothing but the usual small no | The design asks for "now and then, never all at once" | `decisions.json` |
| 9 | Safety visits: which district? | The streets around the building most likely to burn, whether or not you painted a district | Many cities have no painted districts | `decisions.ts`, `placeFor` |
| 9 | What does a full landfill become? | A town square on the same ground for 40 % of its price | Same size, 3 by 3 | `buildingIdeas.json`, `landfillPark` |
| 9 | The texts of all questions load after the start | They moved out of the main language file, which has a 200 KB limit | The limit stays as it is | `src/fun/decisions.en.json` |
| 9 | Built for current browsers only (es2022) | Yes: Safari 16.4 and newer, Chrome and Edge 94, Firefox 93 | A smaller download, the 0.80 MB limit stays | `vite.config.ts` |
| 9 | A click on a small worker seen from far away | Goes to the building; the worker answers only when it is big enough on screen | On a phone the workers took the clicks meant for the site | `fun.json`, `clickMeters` |
| 10 | Which 12 places does the album have? | Tree, water, park, roof, porch, bus shelter, fire station, library steps, school gate, shop window, chimney, power plant | The four from the plan and eight every growing city gets | `animals.json`, `cat.kinds` |
| 10 | Easy first, harder later: how? | The first 3 finds: nearest to the city's middle, and the hint can show the place. Then hints only in words. After 8 finds a hint for half of the naps | No arrows or timers needed | `animals.json`, `cat` |
| 10 | Shortest real time between two escapes | 15 minutes | At 4x a goat every 5 minutes would be a nuisance | `animals.json`, `goat.restSeconds` |
| 10 | How rare is the secret? | 3 % of escapes | "Very rarely" | `animals.json`, `goat.secretChance` |
| 10 | Where is the album? | A third tab, "Album", in the City panel. The first find opens it to ask for the name | No new button on the full bar | `CatAlbum.tsx` |
| 10 | Can the goat's prize be undone? | No, like a quest's prize | It is a gift, not a purchase | `animals.ts` |
| 10 | On "Quiet" | No hints, and no news about the goat | The plan asks for it | `GameScreen.tsx` |
| 10 | Sinhala and Tamil texts are left out of the finished build | Yes. The files stay; they come back when those languages are offered | They cannot be chosen yet and cost every player 4 KB | `src/i18n/index.ts` |
| 11 | How often is a joke told? | At most one a day, with 4 to 7 days between two; the one told least comes first | "Keep them rare" | `surprises.json`, `gapFrom`, `gapTo` |
| 11 | What is the statue? | A free yard piece beside a road near the middle of the city: its card moves it, the bulldozer takes it away, both with undo. No land value | Moving, undo and saves work as for everything else | `surprises.ts`, `decor.json` |
| 11 | Pigeon and cone together? | The cone is on the hat, the pigeon on the cone | The plan asked to decide | `src/fun/surprises.ts` |
| 11 | When does the duck come? | From the second bench on, 40 % for each bench, at most every 120 days. The bench always comes too. "Send it back" on its card, or keep it | Rare, free, and never a fault | `surprises.json`, `duck` |
| 11 | Which house moves? | Only a small house you placed yourself, to the free other side of its own street, at most every 60 days. It is an ordinary step: Undo puts it back. Not while a Redo is waiting | A grown house belongs to its zone, which must not change | `surprises.ts`, `houseMove` |
| 11 | The rival and the door: "every year" | The first time soon after 1,000 and 500 residents, then every 365 days. Flat land has no door | A game year is long | `surprises.json` |
| 11 | Upside-down day | 1 April. Only the headline line; warnings stay the right way up | They must stay readable | `surprises.json`, `upsideDown` |
| 11 | When does the big one happen? | When Gary, the cone and the pigeon were each told 3 times, the rival ran once, and there is a roundabout and the statue. For 2 days | It needs the other jokes to have been seen | `surprises.json`, `big` |
| 11 | A city without a roundabout or without the statue? | The big one waits, and nothing is said about it | Never explain the joke | `surprises.ts`, `bigReady` |
| 11 | On "Quiet" | No jokes in the news; what stands on the map stays | As for the goat | `GameScreen.tsx` |
| 11 | The map helper carries only what it uses; shader texts without their explanations | Yes, 6 KB smaller | The 0.80 MB limit stays | `vite.config.ts` |
| Fair play | How many signs for homes in smoke? | One for each neighbourhood of 24 by 24 tiles, with the number of homes. A click opens the nearest of them. Before: one for each small group, about 60 in a town of 1,000 | They hid the town and the more important signs | `growingCare.json`, `smoke.pinTiles` |
| 11 | From when may a house move? | From 500 residents, and only a home people live in | In a new city the only house moving looked like a fault | `surprises.json`, `house.residents` |
| Fair play | Keys while the pause menu is open | Only Esc works. Esc also closes the Approval card first | Panels opened behind the menu | `GameScreen.tsx` |
| Fair play | How often does a resting cat move? | 8 small steps a second | A city where nothing else moves was drawn at full speed for it, which costs battery | `fun.json`, `restSteps` |

## 2026-12-29 — Notifications stand on their building: sign first, then words (spec approved 2026-12-29)

Owner request: "Notifications should show top of the relevant building." The owner chose, out of three ways, a small sign that stays over the building
and a short bubble that says what is wrong. Not chosen: the full message box over the roof (hides the town) and signs without words. City-wide news stays
at the side. Spec: `docs/specs/building-signs.md`, approved with all four recommendations. For a building, the sign now stays and the words close by themselves: this
replaces "serious warnings stay until closed or fixed" there. A new level and a finished landmark stage also get a short green bubble.

Choices made while building it. **Assumed, owner to confirm:**
- News of the day about one building (went downhill, stands empty, a plant broke, people left) goes to City talk instead of a pop-up, because the building's sign says it. If the sign part cannot be loaded, the old side messages come back.
- "People left because they were ill" is an event, not a state. Its sign stays until somebody treats that home, and is gone after the city is loaded again.
- Clicking an arrow only flies there; the words open on arrival if they were not read yet.
- An arrow points to the nearest place out of view of each serious kind, also when another place of that kind is in view.
- Words that a tool cuts off do not come back; the sign can be read again with the mouse or a finger.
- When there is no room above a sign the words stand under it, over the building, until they close.

Technical: the crash-report library is left out of the build while `release.json` has no key for it (`vite.config.ts`). It never ran without a key. This saved 24 KB and pays for the signs:
0.78 of the approved 0.80 MB. **When the owner adds a key it comes back and the build is about 7 KB over the limit**, so 7 KB must be saved then, or the owner raises the limit. `playwright.config.ts` got the option `E2E_GPU=1` from the branch `living-map`.

## 2026-12-29 — Rebuilding never waits for utilities, has its own builders, and all work is in one list (owner decisions)

- **Owner rule: builders do not care whether power, water or sewage is available.** Homes painted with another density are rebuilt anyway. This replaces the rule of 2026-12-28
  that rebuilding to a higher density waits while a utility is 85 % full. A finished home without power or water stays empty until it is supplied, as every building does. The home's card says what is nearly full.
- **Owner approved: rebuilding has builders of its own.** Its sites no longer count against the private builders of the zones. Measured with 511 homes repainted: 89 empty plots started in 4 days, the same
  as without a repaint; before, none. The pace of 10 % of the painted homes each night stays the only limit on rebuilding.
- **Owner approved: a message says why rebuilding stopped.** Four reasons are left: homes demand under 20 %, a high-rise ban, growth paused by the player, no road to the new plot.
- **Owner asked for all work in the Builders panel.** Three parts: Working now, Waiting, Stopped. Alike things share a row, "Show" goes from place to place, "See what to do" opens the right panel.
  Assumed, owner to confirm: the three headings, one row for each zone type and density, and that a pause made by the player is listed but does not raise a new alarm.

- **Owner approved: progress for zones; zone builders stay separate from the teams, so zones keep their speed.** Zone sites have the same filling ring as the teams' sites, homes that wait to be rebuilt an
  hourglass, and the Builders panel a bar for each team and row, with "Begun: 40 of 120" for a repaint. "Private builders" are called "Zone builders" now.
  Assumed, owner to confirm (`builders.json`, `zoneSigns`): one sign each from close by; from further away one for each 8 by 8 tiles (sites) or 16 by 16 tiles (waiting homes), with a number; always joined above 150.
  The signs stay when the teams are switched off.

## 2026-12-28 — Fixing the 20,000-resident play-test: choices made while the owner was away

The owner answered all 18 questions of `docs/prompts/fix-play-test-20k.md` with "all recommended" and left every open number
and detail to the builder. The answers themselves are approved. The table lists what the builder chose on top of them.

### Assumed, owner to confirm

| Group | What was chosen | Why | Where to change it |
|---|---|---|---|
| 1 | Services count residents only; schools count pupils of their own level. Each home takes one place per service, in the nearest building with room. | "Covered + not covered" now always equals the population. A second clinic beside a full one helps. | `src/engine/services.ts` |
| 1 | Workers are not ill at work; crime is averaged over residents. | Same reason: a job is not a person. | `health.ts`, `crime.ts` |
| 1 | A cemetery serves 10,000 people and a crematorium 30,000. Plots (3,000) and cremations (40 a day) are unchanged. | "Reach" and "plots" were one number for two things. 30,000 keeps the crematorium's old size against a cemetery. | `services.json`, `covers` |
| 1 | 8 % of new adults arrive with schooling. Office demand is half a percent for each of them without an office job, at most 25 %. They take other work meanwhile. | A small office quarter early, and much more once a high school has pupils. | `balance.json`: `schooledNewcomerShare`, `offices.newcomerWeight`, `newcomerMax` |
| 1 | A lasting problem (no power, no school place, jams) is a headline while it is true, with the number of this hour. Other news leaves after 12 game hours. | Old news was the most repeated complaint. | `balance.json`: `feed.tickerHours` |
| 1 | A fall in approval names a cause only if one line lost at least 1 point that day. | The game must not guess. | `balance.json`: `approval.causeFallPoints` |
| 1 | Free transit, Smoke detectors and Pet-friendly parks are switched on with the numbers of the approved policies spec. Free transit replaces the fare rule while it is on. | The systems they waited for exist. | `policies.json` |
| 1 | The key P pauses. The menu opens from its button or Esc. | The list of keys already said so. | `keymap` |
| 2 | Smoke is explained by source: each plant by name, factories in one 16-tile square together, loud roads and car fumes apart. The Approval card shows the 3 worst, with Show. | One list of 60 factories helps nobody. | `pollution.json`: `sourceBlockTiles` |
| 2 | The Air layer has one fixed scale. Half of it is where people are fully annoyed. Light haze starts at 10 %, noticeable at 50 %, heavy at 100 %, worst at 200 % of that line. | It used to compare with the worst spot of the map, so a faint haze looked like heavy smog. | `pollution.json`: `air.bands` |
| 2 | Smoke goes the moment its source goes; the game now says so, and that an unzoned factory works 7 more days and rain halves smoke. The rule itself did not change. | Findings 83, 108 and 114 came from not knowing this. | text `approval.smoke.clearing` |
| 2 | A park or tree the player plants takes 10 % off nearby smoke, once per spot however many there are. | The approved pollution spec says so, but only trees that came with the map counted. Once, or a row of 18-Coin trees would erase a coal plant. | `pollution.json`: `treeAbsorbPercent`, `treeReachMeters` |
| 2 | Illness keeps parts of a person per building and rounds only the totals. Only a building with at least half a person ill can lose people after 7 days without a clinic. | Rounding each small home gave 0 ill people in a street of 200, and halving would have rounded most illness away. | `health.ts` |
| 2 | Out of work people are named in the Approval card, with the fact that they do not lower approval. | No approved rule links jobs to approval (finding 31). | text `approval.noJobs` |
| 2 | A tip gain is small under 2 points, medium from 2, large from 5; under 0.3 there is no tip. A tip offers up to 3 ways, each with its good and bad side. | Taken from the size of real approval lines (up to 15). | `approvalTips.json` |
| 2 | A finished tip stays for 3 game days and shows how much its own approval line really rose. Two finished tips on one line share it by size. This memory is not saved with the city. | Several things can change on one day, and crime and illness fall slowly. | `approvalTips.json`: `keepDays` |
| 2 | Tips on a long drive use estimates: a wider road takes 15 % off, a bus line 10 %, jobs near homes 25 %. | Only the size word is shown, and the game cannot know the exact result. | `approvalTips.json`: `driveCut` |
| 2 | The approval score is shown on phones too. | It was hidden there, so nobody on a phone could open the card. | `styles.css` |
| 3 | The demand bars walk to their new place at 3 points a game hour (72 a day) and stand still while paused. The formula itself is unchanged, and plots grow by the bar the player sees. | One open job moved Homes by 6 points, so the bar jumped from 100 to 19 within hours (35, 65, 111). A slow bar can be planned by; a fast one cannot. | `balance.json → demand.pacePerHour` |
| 3 | A road is called nearly full at 90 % of its cars an hour in clear weather, and again only after it has dropped below 75 %. Roads with fewer than 200 cars an hour are left out. | The jam that cost 12 approval in a day (93) was visible days before. Measured in clear weather so a shower does not cry wolf. | `traffic.json → warning` |
| 3 | Tomorrow's weather is known a day ahead and always right. A warning comes only when tomorrow's power is too little; with enough power the player reads one short line. | Snow keeps its +10 % (question 10); the unfair part was that nobody said it was coming (120). | `src/engine/weather.ts → weatherTomorrow` |
| 3 | What zoned land will want counts the empty plots one by one, and the stroke in hand as one plot per 5 tiles. | A close estimate before the click is worth more than an exact number after it (38). | `zones.json → zoneNeeds.tilesPerLot` |
| 3 | Plants, dams and stations move one tile when that makes them touch a road; riverside plants up to two. A spot that already works never moves. | From the normal zoom one tile is too small to see (74). | `src/engine/placeSnap.ts` |
| 3 | A slanted road, an L and a free line now join a road they end right beside. An end that stops up to 2 empty tiles short says so before and after building. | Only straight, arc and pencil roads joined before (96). | `roads.json → snap.looseEndTiles` |
| 3 | A city of 2,000 without a cemetery is told so; closed, that reminder returns after 10 days, an urgent warning after 2. | The game never mentioned cemeteries up to 27,000 people (109). | `balance.json → deathcare.remindFromResidents`, `game.warningReturnDays` |
| 3 | On a phone, a tool in hand leaves only money, speed and undo on the top bar and hides the guide; touching the map replaces the panel with a slim strip (Options, Done). | Found while playing: with a tool picked, the whole map was covered on a 375-pixel phone. | `src/styles.css` (last section), `src/ui/HandStrip.tsx` |
| 3 | The notes inside the data files and the unused parts of the crash-report library are left out of the download. | The build had reached the approved 0.80 MB limit. It is 0.72 MB now and the limit is unchanged. | `vite.config.ts`, `src/release/sentryParts.ts` |
| 4 | Rebuilding homes waits when homes demand is under 20 %, or (only when going denser) when power, water or sewage is at least 85 % full | The design said "low" and "nearly full" without numbers; 85 % is the number the supply warning already uses | `src/data/zones.json` → `rebuild`, `balance.json` → supply warning |
| 4 | A zone stroke paints every tile that may be painted and says how many it left out; it is refused only when nothing fits | Finding 24 and 58. An older test expected one far corner to refuse the whole stroke; it now expects the valid part to be painted | `src/engine/zones.ts`, `rebuild.ts` |
| 4 | Pop-ups: 6 s, long ones 10 s from 90 letters; 3 warnings on the map, 1 on a phone; fixed ones stay in the list for 24 game hours; money warning at 5 days of cash left; approval warning at a fall of 8 points | The design left the length and these limits to the builder | `src/data/messages.json` |
| 4 | A bulldozer box always asks once when it touches a building, and leaves the roads unless the player ticks them. Power lines and protected buildings stay | Finding 112: a street was lost by a near miss. The safest default is to keep it | `src/engine/bulldoze.ts` |
| 4 | After removing a building, a click that lands on a road asks once | The same finding. Road after road is still one click each | `GameScreen.tsx` → `bulldozeSingle` |
| 4 | A new free city stands still until the first thing is built, or a speed is pressed | Finding 1. Looking around costs no time | `GameScreen.tsx` → `waitingRef` |
| 4 | "Skip this step" is new; "Hide the guide" asks once and names Settings | Finding 4 | `TutorialCard.tsx` |
| 4 | Centre keeps the height and the angle | Finding 30 | `CityScene.tsx` → `goHome` |
| 4 | After a flick the map glides on for at most 0.6 of the way the hand moved | Finding 29: it went about 5.5 times as far | `balance.json` → `camera.glideShare` |
| 4 | A road let go within 2 tiles of the bank ends on the bank; a bridge that stops further out is still allowed and says so before and after paying | Finding 59, without taking away bridges built in parts | `roads.json` → `snap.bankTiles` |
| 4 | A road wider than one tile that is refused for want of room tries the lines one tile beside it, and the preview shows the one that fits | Finding 98 | `roads.json` → `snap.nudgeTiles` |
| 4 | A bus stop snaps to a road 1 tile away; while making a line, a click within 3 tiles of a stop means that stop | Finding 53 | `transit.json` → `pick` |
| 4 | Each panel has one fixed height; more text scrolls inside. A panel folded by hand stays folded until the page is closed | Findings 5, 6, 13, 27, 43, 54, 57, 61 | end of `src/styles.css`, `panelFold.ts` |
| 5 | City bond: when it is smaller than the 300,000 loan it is still offered, with its real amount and the line "20 days of your income, now X a day. At most 1,000,000". Amounts are rounded down to 1,000. No income means no bond. | An honest small bond is cheaper than a loan, so hiding it would hurt the player. | `loans.json → bondRules` |
| 5 | Homes tax moves approval by 2 points for each percent up to 14 %: +14 at 0 %, +4 at the default 5 %, 0 at 7 %, −14 at 14 %, −28 at 20 %, −45 at 30 %. | At one point for three times the money, low tax was never worth it (115). The default keeps its +4, so running cities do not jump. | `budget.json → taxes.approvalCurve` |
| 5 | Tax on shops, offices and industry above the default costs 3 points of demand for each percent (homes keep 2). It no longer touches approval. | Work leaves sooner than families do, and it needs a price of its own. | `balance.json → demand.taxWeight` |
| 5 | A card before placing promises only the normal tax and adds "more on good land". The home's own card shows the extra percent. | The game cannot promise land value that may change. | `budget.json → goodArea` |
| 5 | New homes fill in 1 day (low), 2 days (medium), 4 days (high). | A tower brings as many people as ten houses; 4 days leave time to react at 4x. | `buildings.json → homesMoveInDays` |
| 5 | Pause growth stops new buildings, level-ups and rebuilding in one district. What is already going up is finished and filled, and nobody leaves. | A pause that empties homes would punish the player for using it. | `districts.ts → setPauseGrowth` |
| 5 | Waterworks: 200 thousand m3 (was 100) and 240 a day (was 200), same price. | 130 Coins a unit against 163 for the intake, and less upkeep a unit. | `water.json` |
| 5 | Pocket park, park, town square and playground may stand up to 8 tiles from a street, over dry land. The walk counts towards their reach, and their power and water come from those streets. | 8 tiles reach the middle of a 16 x 16 block. | `services.json → walkIn`, `walkInTiles` |
| 5 | A dam may cover water if one tile stays on dry land. In the river it is drawn at the water; on land every plant stands on its highest ground with a concrete foot. | Findings 55, 76 and 121 are one problem. | `power.json → inWater`, `src/render/plantBase.ts` |
| 5 | A building reached by police, health care, a school and a park gets 21 more land value, on top of the +40 cap. Beside water the bonus is left out. | Street noise takes about 6 points everywhere, so 14 was not enough. Level 5 stays as hard as before. | `balance.json → landValue.wellServed` |
| 5 | Road forecast: the busiest road is noted every midnight. The player is told when it stands at 50 % or more and will be full within 4 days at the pace of the last 3 days. It goes away once the road is 3 percent emptier. | Early enough to act, late enough to be true. | `traffic.json → warning.forecast` |
| 5 | Every approval tip has at least two ways. A second way may be small (from 0.05 points) when the first is worth a tip. After a disaster at 0 % homes tax only waiting is left. | Part 1 of 131. | `approvalTips.json → minOption` |
| 6 | Night has a sun strength of 1.25 (was 0.55) and a sky of 1.35 (was 0.62); wet asphalt is tinted light grey instead of dark. | Players build at night too; the picture must stay readable. | `balance.json`: `light` |
| 6 | Served streets and served buildings share one green in the power, water and sewage layers; collected rubbish too. | Two greens and two yellows had the same word. Three states need three colours. | `layers.json`, `layers.ts` |
| 6 | The high school uses the campus hall in grey brick; the medical centre, police station, fire station and primary school use the second colours of their model. | No new art was needed, and neighbours in a tab no longer look the same. | `cardModels.json`: `variants` |
| 6 | New small model "Boiler House" for the 1x1 plots of high-density industry. Its look waits for your approval, like the other zone models. | The only 1x1 factory looked like a cottage. | `zoneModels.json`, `infillWork.ts` |
| 7 | City talk has two numbers: a red round one for problems open now, and a blue square one for news not read yet. Opening the list clears the blue one only. New cards in the search button are green. | The two must not look alike. | `LeftRail.tsx`, `styles.css` |
| 7 | On Quiet a resident speaks every 90 seconds and only to complain, with no thank-yous; every 30 on "To the point", every 15 on Chatty. Residents' posts do not count as unread. | Quiet stays about what is wrong, and the unread number would never rest. | `residents.json`: `seconds` |
| 7 | 24 residents in three manners of speaking, with two lines for each of 18 topics and a thank-you for six kinds of fixed problems. A topic is said once in 24 game hours; after that the old post gets the new number of people and moves up. | Every line is true for the home it comes from. Lines and names are ours to change. | `residents.json`, `en.json`: `voices` |
| 7 | Finished buildings, first levels, graduates, a repaid loan and a better credit rating go to the list only. Decline, empty buildings, illness, an empty treasury, a worse rating and lots that go back to unzoned still pop up. | Bad news needs an answer; good news can wait. | `GameScreen.tsx`: `smallNews`, `tellNews` |
| 7 | Show steps through at most 20 places. | Nobody clicks through 200 homes. | `messages.json`: `placesToShow` |
| 7 | On a phone the guide's card steps aside while a message shows. | It filled the screen, so no message was ever seen there during the tutorial. | `MessageStack.tsx` |
| 7 | On a wide screen messages stand at the side, never over the middle 40 % of the map, and stay where they are until the pile is empty or something covers them. On a phone they stay at the top middle. | The player builds in the middle and "Show" puts its place there. A message that slid in under the mouse, or a pile that jumped, took the click (fair play-test). | `messages.json`: `middleFreeShare`, `middleFreeFromWidth` |
| 7 | Weather and new seasons go to the news list only. Tomorrow's snow still pops up, since it can cost power. | Everyday weather asks nothing of the player. | `GameScreen.tsx` |
| all | The game never lowers the graphics by itself while a mouse button or finger is held. | Lowering draws the map anew, and that silently lost the road or zone being dragged. | `pointerHeldRef` in `GameScreen.tsx` |
| all | A drag that ends over a panel, or on a road that is already there, says so. | Silence looks like a broken game. | texts `toast.letGoOverPanel`, `road.preview.already` |
| 4 | Every panel that puts a tool in your hand can be folded: Disasters, Districts, Landmarks, Surfaces, Terrain, Transport and Yard now too. | Closing a panel puts its tool away since finding 84, so without a fold a tall panel hid the ground the tool needs. | `FoldButton.tsx` |
| 4 | A panel folded by hand opens whole when a message, a tip, the checklist or the guide sends you to it. | "Add water" opened a folded bar with nothing to pick (fair play-test). | `unfoldPanel` in `panelFold.ts` |
| 7 | When no fire station can reach a fire, residents say so and name the cure. The same for a building that burned down. | "Engines are on their way" was untrue in a city without a fire station. | `engineReaches` in `fire.ts`, `feed-templates.json`: `noEngine` |
| 7 | The same answer given twice comes in again, with its short movement. | A second refused road looked as if nothing had happened. | keys in `GameScreen.tsx`, message stack |
| 7 | The guide's card makes room for messages on phones only. On a short laptop window it is wider, so its buttons fit in one row above the road panel. | On a wide screen the card is small and may be being read; the road panel covered "Hide the guide". | `MessageStack.tsx`, `.tutorial-card` in `styles.css` |
| 5 | The money headline is what the treasury did: income less costs less loan payments. If only the loans made it a loss, it says so. | "3,868 more" stood there while the treasury fell by 145. | `dayHeadline` in `budget.ts`, `feed-templates.json`: `dailyLoanLoss` |
| 3 | A zone type opens with its easiest density. Picking a type whose density in hand is still locked takes the densest one that is open. | With High in hand, Offices looked locked until 10,000 residents, though Low opens at 1,000. | `zoneTypeUnlock`, `openDensity` in `zones.ts` |
| 4 | Another tab in the Parks panel moves the player to Services. | The other tabs did nothing there. | `chooseService` in `GameScreen.tsx` |
| 7 | Messages keep their place while they are read, but look for it afresh when the window changes size. | They stayed a third of the way down after a phone was turned. | `MessageStack.tsx` |


## 2026-12-28 — Seasons you can plan for (built 2026-12-29, unreviewed)

Owner request: snow falls from time to time and there is no calendar. The game knows the month and season, and snow falls only in
December, January and February, but the player sees only a day number. In the play-test the first snow (Day 49) left 31 buildings
dark with no warning (finding 120). No code changed yet.

**Approved by the owner**

- **A new city starts on 1 March**, not 1 January, so a new player gets nine calm months before the first winter.
- **The forecast looks 5 days ahead.**
- **Build order:** the date, the forecast and the warning first; then the calendar and the snow spells.

**The rest of the approved design**

1. **A real date** in the top bar: "18 February, winter", not only "Day 49".
2. **A small calendar**, opened from the date: the year, the four seasons, and what is coming (events, loan payments, cemetery space).
3. **The forecast says what it means:** "Snow in 2 days: homes will need about 70 MW more, and you have 45 spare." The last two of the
   five days say "likely".
4. **Snow comes in spells** of two to four days, a few times each winter, not as single odd days.
5. **Every season asks for something.** Winter: more power use and slow roads. Spring: rain that clears smoke. Summer: more visitors
   and sun. Autumn: storms and fog.
6. **Different weather in every new city.** Today `defaultWeather` gives every city the same seed (12345).

Every number (start date, days ahead, length and number of spells, season effects) goes in the data files with a short note.

**Tests needed:** the date on the first and last day of each month and over a new year; a forecast that comes true; "likely" days that
may change; the warning with and without enough spare power; spells only in winter and never on a tropical map; two new cities with
different weather; the same city with the same weather after a reload; weather switched to "only a look"; old saves; and phone width.

**For the builder to settle first**

- Old cities keep their own day and season. Only new ones start on 1 March.
- Loans, scenarios, seasonal goals and the day number in messages count from Day 1. Check each before moving the start.
- Whether 5 days is long enough to build each power plant. If not, the warning should suggest something quicker.
- Skipping several days rolls the weather once today; a forecast that has been shown must still come true then.
- The season effects in point 5 that do not exist yet need numbers approved by the owner.

## 2026-12-28 — Smooth up to 50,000 residents (built 2026-12-29, unreviewed)

Owner request: the game must stay fast up to 50,000 residents. The present bar is 3,000 buildings and says nothing about residents.
The play-test city reached 31,183 with no slowdown noted, but its speed was not measured. No code changed yet.

**Approved by the owner**

- **50,000 is a promise, not a limit.** A city may grow past it; smooth play is only promised up to there.
- **Phones are promised 25,000.**
- **Measure right after the service-building click bug**, before the new designs, so there are numbers to compare with.

**The targets**

| What | Target |
|---|---|
| Cities to test | 10,000, 25,000 and 50,000 residents |
| Kinds | one mostly high-rise, one mixed with about 5,000 buildings |
| Normal laptop | 60 frames a second |
| Phone, simpler graphics | 30 frames a second, up to 25,000 |
| The midnight pause | under 0.1 seconds |
| Opening a saved city | under 5 seconds |

**The order of work:** measure; fix the repeated searches; spread the midnight work over several moments if it is still slow; add an
automatic test, which every later design has to pass (wear, fire, animations and messages all add work).

**A likely cause, read from the code and not measured:** the daily sums look a building up with `world.buildings.find` once for every
home (`education.ts`, `population.ts`), and `sickInBuilding` in `health.ts` searches the health list the same way. Twice the buildings
can then be about four times the work.

**For the builder to settle first**

- `perf-budgets.json` allows a day's work 300 ms on a 256 map and 450 ms on 384, with 3,000 buildings. 0.1 seconds is much stricter:
  say how it is reached (less work, or split up) before changing those numbers.
- Which map the 5,000-building city stands on, and which computer and phone count as "normal".
- The results of a day must not change when its work is split up or made faster. Compare a city day by day, before and after.

## 2026-12-28 — Animations that tell you something (design approved, built 2026-12-29 as part 8)

Owner request: improve the animations, and keep the numbers easy to change. The game already has walkers, cars, chimney smoke, sway,
demolition dust and turning wind turbines. No code changed yet.

**Approved by the owner**

- **Group 1 first**, buildings that react; then groups 2 and 3.
- **Short and calm:** under about 1 second for a building, so a big city does not flash everywhere.
- **Animations keep their normal speed at 4x.**
- **Every number is easy to change later:** all in `src/data/motion.json` with a short note.

**The groups**

1. **Buildings that react.** Going up: a crane and rising floors, then a small bounce. Levelling up: a short sparkle and a new floor
   sliding in. In trouble: lights dim without power, and a closed building goes dark.
2. **Services at work.** A fire engine drives to the fire and sprays water; an ambulance collects ill people; a rubbish truck stops at
   homes; children walk to school in the morning; a small, quiet procession goes to the cemetery.
3. **A city that feels alive.** People gather in parks and at events; shops are busy by day; windows light up one by one in the
   evening; money and approval changes float up briefly where they happen.

**Keeping it smooth:** far-away animations switch off, a limit on how many run at once, less on Low graphics, off with Reduced motion.
Everything drawn is our own and recorded in `docs/ASSETS.md`.

**Tests needed:** each one starts and ends; many at once stay inside the limit; pause; 4x; a building removed halfway through; Low
graphics and Reduced motion; loading a city must not replay them all; and the frame rate with 3,000 buildings (60 a second).

**For the builder to settle first**

- "Lights flicker" was suggested to the owner. Make it a slow dimming: fast flashing can harm people with photosensitive epilepsy.
- A building can finish in under a minute at 4x, so the crane must also look right when it is cut short.
- Vehicles in group 2 are for show. They must not change when a fire is reached or how full a service is.
- Check what `docs/specs/buildings.md` §6 already asks for and what of it is built, before adding anything.

## 2026-12-28 — Each building gets its own idea, cemetery first (design approved, built 2026-12-29 as part 9)

Owner idea: a cemetery has limited space, new space comes with time, and the player is told when it runs short. The owner asked for one
idea of its own for every kind of building. No code changed yet.

**Approved by the owner**

- **A cemetery starts with 20 spaces and gains one every 5 days.** This replaces the 3,000 plots. Tune it after a play-test.
- **Build cemetery, power and school first.** The rest wait and are added one at a time.
- **Every number must be easy to change later:** all of them in the data files with a short note, none in code.

**The cemetery**

- At the present death rate (0.8 % a year) this keeps up with about 9,000 people; in a bigger city it slowly fills.
- At 5 spaces left it warns, with the days left at the present pace. When full it stays under "Needs you now".
- Choices: build another, extend it, add a crematorium, or close it as a memorial park (already in the game).

**The other ideas**

| Building | Idea |
|---|---|
| Power (first group) | store spare power for snowy days |
| School (first group) | classes fill up: bigger classes, cheap but slower, or a new school |
| Clinic, hospital | winter flu: pay for extra staff or accept longer waits |
| Police | choose the focus: homes, shops or factories |
| Fire station | safety visits: one district has fewer fires this month |
| Park | hold an event: happier neighbours, but noise and traffic that day |
| Bus line | crowded at rush hour: add buses or raise the fare |
| Water | dry summers lower the river: save water or build wells |
| Rubbish | a full landfill can become a park, but a new one is needed |

- They appear now and then, never all at once. Ignoring one leaves the building working as today. A full cemetery is the exception:
  it takes nobody until there is space.

**Tests needed for the cemetery:** filling, a space opening, the warning at 5, full, each of the four choices, two cemeteries sharing,
a closed one, old saves with more than 20 used plots, save and load, and the 50-year city test.

**For the builder to settle first**

- Spaces and cover are two numbers now: "serves about 10,000" (City needs) is how many people it reaches, 20 is its space.
- Old saves: a cemetery that already holds more than 20 must not be full and complaining the moment the city loads.
- Power storage was left out of version 1 (`power.md`). The owner has now chosen it, so that spec needs updating before it is built.
- Power and school need their own full rules and numbers, approved by the owner, before they are built.

## 2026-12-28 — City needs: people ask for the necessary buildings (built 2026-12-29, unreviewed)

Owner request, after play-test finding 109: a city of 27,000 had no cemetery, it cost 0.2 approval, and nothing had asked for one. No
code changed yet.

**Approved by the owner**

- **People ask, the game never forces.** The player may refuse and live with lower approval.
- **At most 4 approval points for each missing need, and 10 in total.**
- **A cemetery serves about 10,000 people** (now about 3,000), so it is a decision and not a chore.

**The rest of the approved design**

- A **City needs** list, green, amber or red, each row with a Show button. Asked for from:

| Need | Residents |
|---|---|
| School, clinic | 500 |
| Police, fire | 1,000 |
| Cemetery, park | 2,000 |
| High school | 3,000 |
| Bus line | 5,000 |

- **Pressure rises slowly:** first a resident asks in City talk; after 5 days it is under "Needs you now"; after 10 days approval falls
  by 1, then slowly to 4. Once built, the loss goes over 2 days and a resident says thank you.
- **Each need should be worth having**, not only a way to avoid a loss.

**Tests needed:** each need just below and at its size; each step of the pressure; the limit of 4 and of 10; building it, and losing it
again; one that exists but does not reach the homes; refusing for a long time; old saves, which must start at the first step; the
10,000 cemetery places; save and load; and the 50-year city test.

**For the builder to settle first**

- **No double charge.** Missing police and clinics already lower approval through crime and illness. Decide which of the two counts.
- What makes a row amber: how much of the city has to be reached.
- The cemetery card says 3,000 plots, which is also what it covers. Raising it changes how long it takes to fill.

## 2026-12-28 — Low approval slows growth (built 2026-12-29, unreviewed)

Owner request: past about 7,000 residents the game felt like only building and decorating. Partly a repair: `approval.md` §1 says
approval "drives growth", but the homes demand sum in `population.ts` never reads it. No code changed yet.

**Approved by the owner**

| Approval | New people moving in |
|---|---|
| 60 % or more | 10 % faster |
| 45 to 59 % | normal |
| 35 to 44 % | half speed |
| 25 to 34 % | quarter speed |
| below 25 % | almost nobody |

- **45 % is the line** where growth slows.
- **Casual is milder:** never below half speed. The other difficulties use the whole table.

**The rest of the approved design**

- It starts at 2,000 residents.
- Nobody is forced to leave, so a city can always recover.
- It reads a 3-day average, so one bad day changes nothing.
- The game says it: "Growth is at half speed because approval is 42 %", with a link to the "Raise your approval" list.

**Tests needed:** each row and both sides of each line; 1,999 and 2,000 residents; Casual at 20 %; one bad day; a slow city that
recovers; the message and its link; save and load (the average must survive); and the 50-year city test.

**For the builder to settle first:** whether it slows the homes demand bar or the moving-in itself, not both; and how "almost nobody"
fits the approved 10 % floor on homes demand, which stays.

## 2026-12-28 — A City bond that fits the city (built 2026-12-28, unreviewed)

Owner request, same reason. Play-test findings 66, 70 and 71: one click gave 1,000,000 Coins at 10,000 residents and ended every
money decision, and up to three bonds could be open. No code changed yet.

**Approved by the owner**

- **The bond lends 20 days of income**, up to 1,000,000 (now always 1,000,000).

**The rest of the approved design**

- Paid back over 120 days (now 365), at the same 6 %.
- One bond at a time. The three smaller loans do not change.
- Income is the 7-day average, so one lucky day does not count.
- Bonds already open in a saved city keep their own terms.
- Borrowed money does not earn the "Deep Pockets" badge.
- The same on every difficulty; Tough keeps its two extra interest points.

**What to expect (worked out, not measured):** the play-test city could have borrowed at least about 350,000 at 10,000 residents and
paid about 3,100 a day; 1,000,000 needs an income of about 50,000 a day.

**Tests needed:** the amount from a steady and a jumping income; the limit; a second bond refused with a reason; an old save with one
and with three bonds; the daily payment; the badge with and without debt; Tough; and the 50-year city test.

**For the builder to settle first:** a small income could make the bond smaller than the 300,000 loan, so say what the card shows then.

## 2026-12-28 — Utilities wear out: repair or replace (built 2026-12-29, unreviewed)

Owner request: when a utility fails, the player repairs or rebuilds it. Nothing in the utilities wears out today. No code changed yet.

**Approved by the owner**

| Condition | From about | Effect | Repair costs |
|---|---|---|---|
| Good | new | works fully | nothing |
| Worn | 60 days | works fully, small sign | 10 % of its price |
| Poor | 90 days | makes 25 % less | 25 % |
| Broken | 120 days | stops | 50 %, or rebuild |

- These times and prices are the starting values, to be tuned after a play-test.
- **Automatic repair is off at the start.** The game offers it at the first repair. It costs a little more.
- **Only utilities wear out**: power plants, water, treatment plants and landfills. Not roads, services, homes or workplaces.

**The rest of the approved design**

- Running nearly full wears a plant faster; room to spare makes it last longer.
- **Repair or replace:** a better plant can go on the same spot for the difference in price, if it fits.
- **Repair all worn**, one button, with the total price shown first.
- Plants never all break at once, and nothing wears out below 1,000 residents.
- After a fire or disaster, one **Rebuild** button puts the same building back for half its price (`disasters.json`, `rebuildShare`
  already holds that half; grown buildings have their own price there).
- The signs and the Broken warning use the approved message design ("Needs you now", then "Fixed today").

**Tests needed:** each condition and what it does; wear at low and high use; repair at each step; replace that fits, does not fit or
cannot be paid; repair all; automatic repair on, off and without money; two plants built the same day; under 1,000 residents; old
saves, whose plants must not all be old at once; undo; save and load; Rebuild after a fire; and the 50-year city test.

**For the builder to settle first:** what automatic repair adds to the price (10 % suggested), how much faster a full plant wears,
and whether a landfill loses space or only daily intake when Poor. 60 days are about 2 real hours at 1x and 30 minutes at 4x, so
the 52-day play-test city would have seen no wear at all. Check that this is not too late to matter.

## 2026-12-28 — Growing cities need more care (built 2026-12-29, unreviewed)

Owner request: smoke should make people ill, higher levels should raise fire risk and need more fire stations nearby, without making
the game too hard. No code changed yet.

**Approved by the owner**

- **Fire risk rises with level:** x1 / 1.15 / 1.3 / 1.5 / 1.7 for levels 1 to 5. Today level makes no difference.
- **A fire station near halves the risk.** So a covered building is at 0.5 / 0.58 / 0.65 / 0.75 / 0.85 of today's risk, never above it.
- **Extra troubles for now: rubbish and crime only.** Traffic from busy shops is left out.

**The rest of the approved design**

- "Near" is about 1 km. It is not the station's whole reach (2 to 3 km), so a big city needs stations spread out.
- **Smoke and illness:** the strength stays. A home in smoke gets a sign, and its card names the cause.
- **Rubbish:** higher levels make more of it, so trucks need planning.
- **Crime:** unemployment already raises it (`crime.json`, weight 35). Do not add it twice; say it plainly in the Police panel and tips.
- **Never too harsh:** nothing new below 1,000 residents, a warning first with time to act, one new kind of trouble at a time, a cheap
  fix for each, and fire does not spread from building to building where a station is near.

**Tests needed:** fire risk at each level with and without a near station; a station inside its reach but not near; no spread where
covered; nothing new below 1,000 residents; rubbish per level; and the 50-year city test.

**For the builder to settle first:** how much more rubbish a level makes. A higher level already holds more people, who already make
more, so check what a level adds today before adding to it. The present spread rule is in `fire.md` §2.

## 2026-12-28 — Choices that make the player think (parts 1 and 3 built 2026-12-28, parts 2 and 4 built 2026-12-29, unreviewed)

Owner request: players should have to think and pay attention, or the game is only clicking. Related: play-test finding 115 (low
taxes are never worth it, so the trade is not felt). No code changed yet.

**Approved by the owner**

- **Order: parts 1 and 3 first**, then 2, and 4 last because it is the biggest.
- **Tips show the gain as small, medium or large**, not as a number. This changes the "Raise your approval" list below.
- **Ignoring a city decision has a mild result**, after 3 game days.

**The rest of the approved design**

1. **Tips give choices.** A tip explains the problem and offers two or three ways to fix it, each with its good and bad side. Example,
   a jammed avenue: widen the road (quick, dear, some homes go), add a bus line (cheap to build, costs every day), or shops near
   homes (fixes the cause, slow, needs land).
2. **City decisions.** Every 5 to 7 game days somebody asks for something with no perfect answer, and the results come days later.
3. **Problems seen coming.** "This avenue will be full in about 3 days." Acting early is cheap, waiting costs more.
4. **Districts that want different things.** Families want schools and quiet, workers short drives, richer residents parks.

**Fairness:** the main effects are shown before the choice, no single click ruins a city, and a relaxed setting makes decisions rarer.

**Tests needed:** every tip has at least two real options where the game has them; each option's stated good and bad side really
happens; a forecast that comes true and one the player prevents; each answer to a decision, and no answer; save and load with a
decision open; the relaxed setting; and the 50-year city test.

**For the builder to settle first:** where small, medium and large begin; and the 3 days, which are about 6 real minutes at 1x but
only 90 seconds at 4x, so an open decision must be hard to miss. Parts 2 and 4 need their own full specs before they are built.

## 2026-12-28 — Health cover lowers illness (built 2026-12-28, unreviewed)

Owner decision, after play-test finding 124: hospitals never made anyone better. It replaces the Phase 6 decision "Treatment is
coverage, not a cure". The approved spec already says clinics keep people healthy (`health.md` §1) and that treated people recover.
No code changed yet.

**Approved by the owner**

- **Cover halves illness** in a building: the ill share is multiplied by 0.5, worked out before the 25 % limit.
- **Clinic, medical centre and hospital treat equally well.** Bigger ones only reach more people.
- **No extra approval bonus for being treated.** Fewer ill people already raises approval.

**The rest of the approved design**

- Covered people recover twice as fast (10 % of a building's people a day instead of 5 %). Falling ill keeps its speed.
- It never removes illness, so smoke, dirty water and rubbish are still worth fixing.
- Only buildings with a place are treated; a full clinic misses the farthest first. A clinic that is closed or without power or
  water treats nobody, and low funding means fewer places. All of this is the shared cover rule, not a new one.
- Buildings without cover do not change, and the 7-day leaving rule stays.
- The health panel says how many are ill, how many are being treated, and the main cause.
- Both numbers (0.5 and the recovery speed) belong in the data files.

**What to expect:** about +1 approval in a city with 7 % ill (worked out, not measured). The approval tip should call it a small
gain and name the cause first.

**Tests needed:** each cause with and without cover, the 25 % limit, a full clinic, one without power, low funding, recovery speed,
save and load, and the 50-year city test.

**For the builder to settle first:** ill people are rounded per building, so half of a small number in a small home may not show.

## 2026-12-28 — A "Raise your approval" list (built 2026-12-28, unreviewed)

Owner request: put every recommendation for raising approval in one list, so players know what they can do. Today the Approval card
has one fixed line per reason (`en.json`, `approval.fix`), whatever the city's real cause. No code changed yet.

**Approved by the owner**

- **It lives in the Approval card**, with a link from City talk.
- **A tip never does the work.** It shows the place and opens the right tool or tab; the player builds.
- **Each tip shows its cost and expected gain.** Changed the same day: the gain is small, medium or large, not a number, and a tip
  offers choices (see "Choices that make the player think").

**The rest of the approved design**

- Biggest gain first, at most 5, then "See all".
- Tips come from the city's real cause and name the place: illness from smoke says "clear the smoke", not "build a clinic".
- Only what the player can do now. Something locked says when it unlocks.
- A cost that cannot be known says "varies".
- A finished tip turns green and shows the real gain as a number ("Done: +6"), so the player learns what worked.
- When nothing is wrong, it says so and suggests one thing to improve next.

**Fix with it:** the illness line says "Build a clinic", but health cover does not lower illness (play-test finding 124). The owner
chose to change the health rule: see "Health cover lowers illness".

**Tests needed:** one tip per approval reason, with its real cause; the order; the limit of 5; a locked item; the gain shown against
the gain measured after doing it; a finished tip; a city with no complaints; and phone size.

**For the builder to settle first:** how the gain is worked out (it should reuse the approval sum, not a second copy), and how a
real gain is measured when several things change on the same day.

## 2026-12-28 — Messages a player can keep up with (parts 1 and 3 built 2026-12-28, unreviewed; parts 2 and 4 NOT built)

Owner request: there are too many notifications and they go too fast to read. Partly a repair: `city-info-feed.md` already asks
for 20 seconds a card and for extra cards to wait their turn. Today a card's time runs on the game clock (about 5 seconds at 4x),
only the newest 3 are shown, and a new pop-up replaces the last one. No code changed yet.

**Approved by the owner**

- **News cards stay 20 real seconds and pop-ups 6** (long ones up to 10), at every game speed.
- **Serious warnings do not slow the game** by default. A setting, off at first, drops it to 1x.
- **Build parts 1 and 3 first**, then 2 and 4.

**The rest of the approved design**

1. **Real clock.** The timer stops while the game is paused or the mouse is over the message.
2. **Queue and combine.** A pop-up waits for the current one, up to 5 in line; past that the oldest small ones go to the news list.
   The same problem in several places is one message ("3 homes have no water") whose Show button steps through them. Replies to the
   player's own click appear at once.
3. **Serious warnings stay** until closed or fixed, and clear themselves when fixed. At most 3 show, worst first, then "2 more". One
   that was closed returns after 2 game days if the problem is still there. Serious means: no power, water or sewage, people leaving,
   fire or disaster, running out of money, a sudden approval drop.
4. **Small news goes straight to the list**, with only a number on the news button. It counts unread posts; opening the list clears it.

For all four: a message never covers an open panel and never blocks a click on the map. Every number belongs in the data files.

**Tests needed:** reading time at 1x and 4x, pause and mouse-over, ten messages at once, combining repeats, a warning that clears
when fixed and one that returns, the unread number, the 1x setting, clicks beside a message, and phone size.

**For the builder to settle first:** how long a pop-up's text must be to earn more than 6 seconds.

### Addition, same day: one sorted panel, "City talk" (built 2026-12-28, unreviewed)

Owner request: sort the messages well, show fixed problems as resolved, and make what residents say pleasant to read. It adds to
the four parts above and changes none of them. The panel has three parts, in this order.

**Approved by the owner**

- **Drawn faces for residents** instead of initials: simple, original, recorded in `docs/ASSETS.md`.
- **About one resident post every 30 real seconds**, fewer on Quiet and more on Chatty.
- **It starts as a small button** with a red number for open problems, and opens on a click.

**The rest of the approved design**

1. **Needs you now.** Worst first, then the longest-lasting. One row per problem, with how to fix it and a Show button.
2. **People are saying.** Newest first, happy and unhappy posts mixed. Posts come only from things that really happened, and say
   where the person lives or works. Similar posts fold into one ("60 people feel the same"). At least 20 residents, each with several
   ways of saying things; today there are 3.
3. **Fixed today.** A solved problem turns green, says "Resolved" with the time, and moves here. It leaves after one game day but
   stays in the history. Only a real fix counts: closing a warning does not. A resident sometimes says thank you.

**Build order:** parts 1 and 3 of this panel first, then the residents. It goes with the first half of the message work.

**Tests needed:** the sort order, one row per problem, a fix that moves the row and one that comes undone, closing without fixing,
the day limit, the red number, posting pace at 1x and 4x and on each setting, folding similar posts, an empty panel, and phone size.

**For the builder to settle first:** the unread number (part 4 above) and the red problem number must not look alike, and what
Quiet does to resident posts, since `city-info-feed.md` says Quiet shows only warnings.

## 2026-12-28 — Homes on better land pay more tax (built 2026-12-28, unreviewed)

Owner decision, after finding that buildings and decorations never let the city earn more per person. The approved specs already
ask for it (`population-demand.md` §19, `land-value.md` §2), but `budget.ts` never reads the wealth band. No code changed yet.

**Approved by the owner**

- **A smooth rise, not steps.** Homes tax is multiplied by 1.0 up to land value 40, rising in a straight line to 1.2 at 86 and
  above (50: +4 %, 63: +10 %, 70: +13 %). It replaces the 1.0 / 1.1 / 1.2 steps for tax only; the Townsfolk bands stay. Reason: the
  first step starts at 70, and a home away from water usually reaches about 63.
- **+20 % is the most**, the number already approved.
- **Decorations keep their land value** (+5 at most, about 2 % more tax). Look at it again after a play-test.

**The rest of the approved design**

- Homes only. Shops, offices and industry do not change. It never goes below the normal tax.
- Approval still reads the tax rate alone, so the bonus costs no approval.
- It follows the daily land value, so smoke, crime and rubbish lower it.
- The home's card shows it ("Good area: +10 % tax") and the Budget shows the day's total. Card and books use the same sum (`taxOf`).
- The three numbers (40, 86, 1.2) belong in the data files.

**Tests needed:** each land value above, below 40 and over 86; the bonus falling when smoke arrives; card and Budget agreeing;
other zones unchanged; and the 50-year city test, because every city earns a little more.

**For the builder to settle first:** what a building card promises before it is placed (`expectedEarnings` has no land value yet).

## 2026-12-28 — Rezoning lived-in homes rebuilds them in place (built 2026-12-28, unreviewed)

Owner decision, after having to bulldoze homes by hand to get a higher density. It replaces the 2026-11-16 rule
("wrong zone" is abandoned after 7 days) **only for homes painted with another homes density**. No code changed yet.

**Approved by the owner**

- **Residents leave the city when work starts on their own home**; new people arrive later through the usual move-in.
- **It is free**, like all zoning.
- **10 % of the marked homes start a day**, at least 1. Count it from the homes marked in that stroke, rounded up, so 24
  homes start over 8 days. The number belongs in the data files.

**The rest of the approved design**

- A marked home keeps its people, tax and services and shows "waiting to be rebuilt". It does not decline or get abandoned.
- Before the click, the label gives the homes to rebuild, the people who will move out, and the room before and after.
- Rebuilding waits, and the card says why, when homes demand is low or power, water or sewage is nearly full. (Changed 2026-12-29 by the owner: utilities never stop it.)
- A new building that needs a bigger plot waits until the marked neighbours on that plot can go too.
- Painting the old density back, or undo, frees every home that has not started.
- Going denser, a home that already holds as many people as the new one would at level 1 is left alone.
- High to low works the same way, with a warning that room will be lost.
- Homes to another zone type, and de-zoning, keep the 7-day rule, but warn before the click.

**Tests needed:** every density change, waiting on demand and on each utility, bigger plots, painting back, undo, and save
and reload halfway through.

**For the builder to settle first:** what counts as "low" demand, and what zone a home that is left alone stands on, so it
is not marked again.

## 2026-12-28 — Seven working rules changed (AGENTS.md)

Owner: "Approve all seven". What each one replaces and gives up: `docs/plans/agents-rules-draft.md`.

- **Any model may build; a different model reviews.** Ends the Claude-only phases and their exceptions. Older specs, plans and
  prompts that still say "Claude-only" are out of date on that point.
- **Small fixes** need a failing-then-passing test and one line of notes, not a new spec.
- **One "yes" covers a listed group of commits.** Push, amend, merge and tag each need their own.
- **A fair play-test** to 5,000 residents, without the developer panel, before a phase or large group of fixes is done.
- **PROGRESS.md keeps about two weeks.** Older entries go to `docs/progress-archive/`. Not moved yet.
- **Reference comparison** only for new features or when the owner asks.
- **Every bad number says why, where and what to do.**

## 2026-12-28 — Zones grow the catalogue's own buildings

Owner request: "the zone building looks like boxes ... compare the zone buildings in cityrt and check do they build the existing design or
new for zones ... and do the same for our game". Replaces the "own light shapes" part of the entry "Zoned homes get porches" below.

- **The reference reuses its catalogue.** Four buildings checked, all ordinary Housing cards (`docs/reviews/zoning-growth-vs-reference.md`).
- **Ours now does too.** `src/data/zoneModels.json` lists which models grow on each zone and density, 31 in all: 20 approved
  ones and 11 new. `homeShapes.ts` and `workShapes.ts` are gone.
- **A plot is filled along its street**, model beside model, because plots run from 1×1 to 4×4 and models come in a few sizes. The ground
  behind is a garden for homes and a marked car park for the rest (`zoneModels.ts`).
- **11 new small and mid-size models**, needed so that every plot can be filled: `infillHomes.ts`, `infillWork.ts`. **Not approved yet, owner to confirm**
  from `docs/reviews/img/zone-models-sheet.png` and `zone-models-sheet-2.png` (`building-catalog.md` asks for a sheet per model). They have no card, so they grow but cannot be placed by hand.
- **Colours change per building**, picked by its id, so nothing is saved and old cities change their looks on loading. Other city styles
  move them half way to their own colours (`styleShare`, assumed).
- **Drawn as shared copies in four detail levels** (`cityModels.ts`). Far or crowded views use lighter versions; no building is left out. Limits per graphics
  preset are in `zoneModels.json → detail` (assumed). 2,841 buildings (5,040 models): 60 frames a second at every zoom tried on the owner's Mac.
- **Levels keep their additions** (`levelLook.ts`), now standing on the largest model of the plot.
- **Stretched or re-floored hand-placed buildings still use the simple shape.** Unchanged, not part of this request.

## 2026-12-28 — Upgrades switched on, automatic

Owner: "Switch on automatic", with the balance retested and each level looking different. Replaces the decision of 2026-11-20.

- **Zoned buildings only.** A placed building keeps the model and capacity its card promised.
- **A few days apart.** A level takes 3 days plus 0 to 6 of the building's own (`growthSpreadDays`), so a street does not change at once.
- **Levels can be lost** after 14 days without the building's needs, and now also after 14 days on ground too poor for the level
  (`buildings.md` §20).
- **Industry follows its own rule.** Its smoke takes its land value to 0, so it could never pass level 2. As `buildings.md` §19 says, level 3
  asks for a highway within 1 km (`industryHighwayMeters`).
- **Not built from the §19 table:** separate needs for schools, parks, transit, customers and educated workers. They count only through
  land value. Buying an upgrade early is not built either.
- **Looks** (`src/render/levelLook.ts`): 2 painted corners and flower beds, plus a sign, roof garden or vents; 3 stone foot, lamps, and a
  balcony, solar panels, flags or water tower; 4 (homes) turret or top storey; 5 (homes) second turret, or crown and mast.
- **Told once.** The notice appears the first time the city reaches a level. A building's card shows its level and what it waits for.
- **Balance, 50 years, sample city:** 1,320 people and 7,745 a day (all level 2), against 825 and 5,949 with upgrades off. Steady from about day 30.
  With every home at level 5: 2,475 people and 6,400 a day. More people need more power, water, sewage and garbage room.
- **`hash01` has its own file:** the new shapes had joined an old import loop, and the built game stopped at start-up. Unit tests did not see it.

## 2026-12-28 — The detached house lights its back and side windows

Owner request: "back and side windows of the detached house only, varied per house". From behind, a full and powered house looked dark.

- **Each placed detached house lights its own mix** of its ten back and side windows, about half of them, one by one after dusk.
  The mix is worked out from the house's id, so it is the same every night and nothing is saved.
- **Every one of those three walls has at least one lit window.** The front and the porch lamp are unchanged.
- **Empty, abandoned or unpowered houses stay dark**, as before. Other placed buildings are unchanged.
- A wall in a model is marked with `userData.variedLights`; `houseWindow` in `nightLights.ts` decides. `buildingModels.ts` may import
  only types from `nightLights.ts`: a real import makes a loop that crashes the game while it loads, and unit tests do not see it.

## 2026-12-28 — Zoned homes get porches, doors, garages and gardens

Owner request: "make the zoned homes look better like the placed ones and enable upgrade options later".

- **(Replaced the same day, see "Zones grow the catalogue's own buildings".) Our own light shapes, not the placed models** (`src/render/homeShapes.ts`). A placed model has 2,400 to 4,500 triangles and fits
  two plot sizes; a grown home has about 215 to 250 and fits every plot from 1×1 to 4×4. The home's own number picks its look.
- **A finished home is kept, not worked out again** on every change in the city. Redrawing 3,000 buildings takes 0.19 s, was 0.77 s.
- **A plot faces its own street** (`lots.ts → frontageOf`). A road tile at the plot's corner used to win, so homes on north–south
  streets were turned sideways. Homes in older saves are turned when the city loads; hand-placed ones keep their side.
- **Marker and pegs go when the builders come.** They used to stay, hidden inside the box houses.
- **Steep plots** (more than 1.2 m from corner to corner) get a foundation but no garden.
- **Shops, offices and industry too** (same day, owner: "make the zoned shops, offices and factories look better too";
  `src/render/workShapes.ts`): shops with awnings, malls with a glass entrance, office blocks with fins, stepped towers, workshops
  with roller doors, factories with ridged roofs, chimneys and tanks. Signs stay blank. Under 420 triangles each. Redrawing
  3,000 buildings: 0.06 s, was 0.48 s in the same run; the first drawing after loading a city is slower, 1.0 s, was 0.5 s.
- **Upgrades stay off** (owner decision 2026-11-20, `balance.json → buildings.levels.enabled`); the owner wants them later.

## 2026-12-28 — Homes appear a few at a time, and zoning stays free

Owner request: "make the homes appear gradually". Every ready plot used to start building at the same moment.

- **Each zone type starts a few plots a day**: (8 + half of the waiting plots), times 0.4 at no demand up to 1 at full demand
  (`buildings.json → startPace`; numbers assumed, owner to confirm). Shops, offices and industry follow the same rule.
- **The first plot starts at once**, so the player sees that zoning worked. Waiting never saves up starts.
- **Order:** the street side first, then the plots nearest the city's start, slightly mixed. The same city always gives the same order.
- **Nothing is saved.** Loading a city only means its next plot starts straight away. Old saves need no change.
- **Waiting plots are staked out** with pegs and string next to the existing marker, until their builders come.
- **Zoning and grown buildings stay free.** Checked in the reference's money mode, played with the owner's agreement: painting
  cost nothing, two houses then grew and nothing was charged; only things placed by hand were paid for. Notes:
  `docs/reviews/zoning-growth-vs-reference.md`. **Kept different on purpose:** there a plot waits for power and water before it
  is built; ours is built first and stands empty (owner decision 2026-11-17).

## 2026-12-28 — A broken road is plain to see, and the supply cards name it

Owner request: "Draw breaks clearly and make the power message name and show the break." In the owner's city one missing street
tile left seven houses dark while the plant made 64 MW of the 4 needed; the road looked whole and the card blamed the distance.

- **A road is never drawn outside the tiles it claims.** A loose end was always drawn half a tile longer, which closed a
  one-tile hole from both sides. A road that ends mid-tile still reaches the far edge of its tile.
- **A gap is up to 3 missing tiles** (`buildings.json → roadGap.maxTiles`; assumed, owner to confirm) in front of a loose road
  end, on free dry ground, where joining brings the utility. Streets that only run side by side are not a break.
- **Power, water and garbage use it.** Sewage does not need a road to reach a building, so it is never blamed on one.
- **The card offers "Show the gap" instead of "Build"**: another plant would not help. When the plants are also full, the
  checklist says that first. With two gaps in a row, the one nearer the building is named first.
- **A red pin stands over the hole** while it leaves a building without something. On a phone the card closes to show it.

## 2026-12-28 — The budget says how many, and which

Owner: the budget "only shows the total and not from how many". Approved: counts, lists that open with Show, a Services line.

- **Every Overview line shows its count**, and a click opens the list behind it, biggest first (`engine/budgetLines.ts`).
  Amounts come from the functions the books use, so a list adds up to its line; a test checks this at full and half funding.
- **What pays or costs nothing is listed apart with the reason**: empty, abandoned, being built, no street, switched off.
- **Show flies to the next one and lights up its tiles.** On a wide screen the budget stays open beside it; on a phone it closes.
- **Services were charged but had no line.** They have one now. No price or tax changed.
- Tourism, trade and the grant stay plain lines: no single building stands behind them.

## 2026-12-28 — Fair supply, map pins, cards that help, early money

Owner request: "Build all four. Fair supply first, then map pins, better cards and early money." The comparison behind it is
`docs/reviews/first-hour-help-vs-reference.md`. **Conflict with the spec:** `power.md` §2 and `water.md` said the farthest
building loses supply first; the owner's request wins and the specs are updated.

- **The oldest buildings are served first, the newest wait**, for power, water, sewage and garbage. The queue is strict: once
  one building waits, every newer one waits too, so adding a plant never darkens anything.
- **Power use is a third of what it was** (0.02 MW a resident, 0.017 a job). One turbine carries about 33 houses, was 11.
- **A plant costs upkeep only while it runs.** Turbine 40 to 25 a day, water tower 30 to 20.
- **Taxes count double in a small Casual town**, up to 1,000 people, fading to normal at 3,000. Not in Advanced or scenarios.
- **Pins replace the tiny red mark.** One pin shows the first thing to fix; close pins join and show a number.
- **Four meters join the one counter** (owner rule 2026-11-17: one counter). The counter stays, and now includes garbage.
- **A warning comes at 85 % used**, again only after use fell below 80 %. It also comes when the worst weather would leave
  too little. Weather numbers are unchanged: fog still cuts turbines to 60 %.
- **A plain click on your own building opens its card** even with a housing card in hand. Only a drag resizes.

## 2026-12-28 — Cars drive in lanes, queue and obey lights

Owner request: "Cars stop, queue and use every lane, with changing lights; money rules stay the same."

- **Visible cars drive on a lane network** (`engine/laneNet.ts`) built from the road graph, not from tile to tile. Before,
  a car on a two-tile road could be on either row, so on the wrong side. Rules, commute, money and approval still use
  `traffic.ts`, tile by tile, and are unchanged. Nothing new is saved.
- **Stop lines come from the painted crosswalk** (`engine/junctionArms.ts`, shared by the road art and the cars).
- **Right of way:** a light; else a stop or give-way sign; else the higher road (`junctions.json` rank); then straight on
  before left. A car that has waited 8 seconds is let out, so nobody waits for ever.
- **Lights:** the approved fixed 30 s cycle, half each way, now with 2.5 s amber and 1.5 s all red (**PROPOSED**). Only
  junctions where the player placed a signal have lights. A junction starts its cycle at its own moment.
- **One-way roads run the way they were drawn.** Cars obey it; the traffic counts still ignore the direction, as before.
- **Fewer cars at most:** one per 20 m of lane (**PROPOSED**), because cars that no longer overlap need room. The cap of
  1,000 stays. On a jammed road cars go at least 40 % of its speed (was 15 %); the queue now shows the jam.
- **Bug fixed on the way:** undoing a traffic sign could leave the traffic counts as if it were still there.
- All driving numbers are in `traffic.json` `vehicles.driving` and are **PROPOSED**.

## 2026-12-27 — Unusual roads, to the reference's level

The owner asked for roads that behave like the reference on unusual paths. Compared in
`docs/reviews/roads-unusual-vs-reference.md`.

- **Any road can cross or join any other**, bends included (`engine/roadCross.ts`). A bend that is cut becomes two arcs of
  the same circle, so the old road does not move. This replaces "an arc that only crosses a road is refused".
- **One drag is planned stretch by stretch on a scratch copy of the roads**, then folded into one change: one price, one
  undo. That is what allows weaving over a road twice, loops and closed rings. **Conflict with the spec:** `roads.md` §15
  refused lines that cross themselves; the owner's request wins and the spec is updated.
- **A pencil corner tighter than the road can turn is rounded**, moving the line at most 24 m (`roads.json`
  `pencil.roundMeters`, **PROPOSED**). A bend that would need more is still refused.
- **Pencil lines are smoothed 6 times instead of 2** (`pencil.smoothPasses`, **PROPOSED**), and rings all the way round.
- **A viaduct or tunnel never joins a road it only passes** over or under, and may run along above one with 5 m of room.
- **Close and very flat crossings merge into one junction (owner decision: "Merge both. Close and very flat crossings
  become one junction; hairpins and 6 arms stay").** A drag refused for a crossing under 16 m from a junction, or flatter
  than 20 degrees, is bent so that it goes through one shared junction (`engine/roadMerge.ts`). The bent road must pass
  every normal rule, so the 20 degrees, 16 m, 6 arms and smallest turn still hold on what is built. The old refusal stays
  where no bend fits: no junction to share (two streets side by side), no room, a building in the way, or a 7th arm. The
  numbers (`roads.json` `merge`: turn-in angles, distances) are **PROPOSED**.
- **Unchanged:** 6 arms at most, and each road's smallest turn.

## 2026-12-27 — The last six points of the improvement plan

- **Homes demand counts only jobs the city cannot fill itself** (open jobs minus people out of work), and unemployment
  weighs 40 instead of 20 (`balance.json`). The played city read 100 % with two thirds of its workers idle; it reads 17 %.
  The bar is advice: growth still needs only demand above zero, so no city slows down because of this.
- **A drag along a road may end one tile past its end.** The empty tile used to snap back onto the road's own end. A
  one-tile gap between two roads in line still joins both.
- **"Now open" card** for everything a city earns, landmarks included. It waits behind the stage card. A card that an
  update adds under a gate already passed is unlocked quietly. Landmarks now stay unlocked too when a city shrinks.
- **People on pavements are decoration**, never saved or counted. At most 90, on straight ground-level streets, hidden
  with Reduced motion, on Low graphics, from far away, and in Walk and Drive.
- **The reach glow shows the real coverage**: the cells the coverage rule reaches, not a circle. Reduced motion shows it
  still.
- **The Services panel keeps its building list shut**, and its button says how many are not working. Prices show one
  coin sign instead of two.

## 2026-12-27 — Rules changed after playing Green Valley to 10,000 people

The owner gave full freedom to change rules that make the game better to play ("All the game rules can be override at
anypoint if needed"). Evidence for each is in `docs/plans/GAME_IMPROVEMENT_PLAN.md`. Every number is in `src/data`.

- **Empty places fill again.** A finished, supplied building takes in 8 % of its places a day while its kind is in
  demand (`buildings.json`). Before, people who left never came back and a city shrank with homes demand at 100 %.
- **Garbage reach is 60 tiles for the landfill and recycling centre, 80 for the incinerator** (was 6, 8 and 10; overrides
  `garbage.md`). A road is still needed, and tonnes a day are the real limit.
- **Casual starter grant:** 400 coins a day from the first resident, fading from 600 people to nothing at 1,000
  (`budget.json`). It is not counted as income for the credit rating. Advanced, Sandbox and scenarios get none.
- **An unlock holds on the map too.** Tools compare their lock with `gateResidents`, the biggest gate ever passed.
- **Raw industry may stand near its resource:** rock within 6 tiles for a mine; 4 trees within 2 tiles for managed wood
  (`trade.json`, overrides `industry-trade.md`). No tile of Green Valley could take either.
- **A placement with no spare power or water is allowed with a warning.** It is not refused, so building first and
  connecting after still works.
- **Exception to the hover-preview rule:** on the tile where something was just built, nothing is drawn until the
  pointer moves. Red "Blocked by" the thing just placed read as an error.
- **The sun stands on the starting camera's side, and night is moonlit.** Daytime windows are drawn in the shader, so they
  add no triangles. Only grown buildings vary in height and colour; a placed building keeps its card's look.
- **Continue opens the last city played**; Load Game opens the album. Leaving asks to save only when something changed.

## 2026-11-21 — Phase 16 built: budgets from measured reality, a rollback that clears rather than restores

- **All 25 Phase 16 recommendations taken** (owner message of 2026-11-21), recorded in `pwa-release.md` §18. Hosting is
  Freebuff Sites now with Cloudflare Pages later; the domain is deferred; 1.0.0 is the number at MVP approval.
- **The budgets are regression guards measured from the engine, not targets.** A real 3,000-building city costs
  206 ms (256) and 290 ms (384) for a day, so the lines are 300/450 ms; the small numbers (walk frame, tour route) were
  measured for the first time here. This replaces the Phase 0 harness, which timed arithmetic.
- **The rollback cannot restore an older release.** A static host only serves the newest build, so the approved
  "two failed boots → rollback" is implemented as: drop this build's cache, unregister the worker, reload a clean copy.
  It is the recovery for a poisoned or interrupted cache, not for a broken release (that needs a fixed build or Reset).
  Skipped when offline, so a working offline copy is never thrown away. Player-facing wording says "the saved offline
  copy was cleared".
- **Cache lookups ignore `Vary`.** `vite preview` (and possibly the host) sends `Vary: Origin`; a module-script fetch
  carries an `Origin` header, so exact-request matching missed every asset and offline reload broke. The worker only
  handles same-origin GETs, so `ignoreVary` is safe and makes the cache independent of header noise.
- **The service worker exists only in production builds.** Under the dev server it would cache hot-reload output and
  hide edits; `serviceWorkerUsable()` is the single gate, unit-tested.
- **Sentry is in the bundle but never fetched without a DSN.** The chunk is 114 KB gzipped, downloaded only when
  `crash.dsn` is set; the local 20-entry buffer is the whole mechanism until the owner's key arrives.
- **The download budget fails the build.** `scripts/check-size.mjs` runs inside `npm run build` and exits non-zero over
  3 MB raw / 0.8 MB gz shell or 6 MB cached, so the line is enforced rather than agreed.


## 2026-11-21 — Phase 16 spec pass: the release layer is a draft, and the performance spec has two targets

- **The phase stops at the spec, not at the code.** `pwa-release.md` was a draft in `docs/specs/README.md`, so per
  `AGENTS.md` nothing under `src/` or `tests/` was written. The draft is now complete (21/21) and checked against the
  engine, every added number is **PROPOSED**, and six rows carry **REVIEW** with the reason. The 25 owner questions
  are in `docs/reviews/phase-16-spec-pass.md`; the answers become this phase's approval.
- **Target conflict recorded.** `performance.md` §2/§19 ask for 60 FPS at 384×384 with 3,000 buildings; `AGENTS.md`'s
  quality bar asks for 60 FPS at 256×256 with 3,000 and 384×384 "smoothly playable". `AGENTS.md` says the spec wins
  when they disagree, so the spec's number is the authority and the plan is to **measure and report both** — the
  `AGENTS.md` bar is the pass line for a mid laptop, the spec's 384 target is the stretch line. PROPOSED until the
  owner answers question 21.
- **The performance harness is not evidence.** `src/perf/budget.ts` times a loop of arithmetic, not a city, so the
  "tested (Phase 0 slice)" row means the budget file and the pass/fail helper work, not that the engine meets a
  budget. Phase 16 replaces it with a real deterministic 3,000-building city (question 22).
- **Crash reporting is a Phase 16 debt, not a Phase 4 feature.** `AGENTS.md` has required it since Phase 4 and no
  handler or service exists; it lands here with an error boundary, a lazy Sentry client (no personal data) when the
  owner's key exists, and a local error buffer so a report is possible with no account.
- **No release layer exists today** (no service worker, manifest, icons, favicon, analytics). The proposed shape is
  a hand-written service worker registered only in production builds, everything precached (3.0 MB), a waiting-worker
  update with save-before-reload, and a two-failed-boot rollback plus a Reset button that never touches the album.
- **Assumed, owner to confirm:** none yet — the spec pass made no build decision. Every proposed number is listed
  as a question.

## 2026-11-21 — Phase 15B steps 3 and 4: walk mode and drive mode (Claude)

- **Two separate modes, one engine file.** `src/engine/explore.ts` holds every rule in map metres and touches no
  simulation state; `src/data/explore.json` holds every number. The scene only draws and calls it. No save field,
  no migration: choices live in their own small preference file (`terra-nova.explore`) so a failure there can never
  lose the keymap or volumes.
- **The city clock pauses for the whole session** (owner answer 2026-11-19) by one check in the 250 ms timer. That
  also pauses scenario timers, as the spec's "paused instead" says. The car picker does **not** pause the clock; the
  pause starts when the drive does.
- **Drive is kinematic and cell-held.** The car may only be where `carRoad` allows (centre plus a nose probe). It
  takes its height from the road edge, so bridges, viaducts and tunnels work; a road removed under it drops it for
  3 s and returns it to the last safe road. No physics engine, no new dependency (Rapier stays unapproved).
- **Mouse look is a drag, not pointer lock** (changed from the 5-line plan): pointer lock needs a second Esc to
  leave and does not exist on touch; a drag works the same with a mouse and a finger.
- **Keys:** F3 walks, F4 drives, both remappable; WASD / arrows come from the camera actions (so remapping works);
  Shift runs; Space brakes; R resets and C changes the view are fixed while driving; Esc or the entry key leaves.
- **Speeds:** the spec's 130–240 km/h are shown on the speedometer, but the car moves at half that (`speedScale` 0.5)
  because the map is small: 240 still crosses a 256 map in about a minute.
- **Cells under a bridge or viaduct count as the deck.** The road graph claims them and the engine has no separate
  ground layer to stand on. Recorded as a limit, not a rule.
- **Assumed, owner to confirm:** (1) F4 for drive and the two top-bar buttons; (2) a walker may walk on any open
  ground, not only streets (entering needs a street or a painted path); (3) the stuck teleport goes to the nearest
  street cell centre, because the engine has no sidewalk geometry; (4) steering help is off by default and in
  Settings; (5) traffic "reacts" by a visible car within 14 m nearly stopping; (6) the four walker looks are
  chosen on the walk card, the six cars and eight colours in the picker; (7) no tyre sounds in v1.
- **Walk ↔ drive switch stays cut** (owner answer). Gamepad stays later.

## 2026-11-21 — Tour buses are pictures on the vehicle stream, not a new system

- **They reuse the line-bus path in `vehicles.ts`.** A tour bus is a `Vehicle` with
  `lineId: TOUR_LINE` (`'tour'`), so it inherits exactly the behaviour the picture needs: never
  counted against the car cap, never trimmed, never parking at the end of its route (it wraps),
  waiting when a road under it is removed. Nothing is saved; like every other vehicle it is rebuilt
  from the landmarks and the roads (`traffic.md` §10).
- **One loop through the landmarks, shared by the buses.** `tourBuses.ts` takes the drivable road
  cell beside each landmark, joins them with `roadPath` into one closed loop and spaces
  `min(landmarks, max)` buses round it. One landmark has no loop to make, so its bus rides the
  street out and back. A landmark with no road beside it, or on a road network the loop cannot
  reach, is skipped rather than making the whole picture disappear.
- **The switch and the rebuild trigger.** The loop is read only when the visible traffic is rebuilt,
  from `world.tourism.enabled` (not the visitor solve, which is expensive). The vehicle key gains
  the landmark revision, the landmark count and the module flag, so building a landmark or turning
  the module off updates the buses on the next frame.
- **Its own sightseeing body, in code rather than a new asset file** (decided 2026-11-21, replacing
  the first cut, which shared the transit bus body). `vehicleMesh.ts` has a `tour` shape: a
  waist-high lower deck with the window band, an open top deck inside a parapet, a pale rail capping
  the parapet, three seat rows on the deck, a cream destination signboard on the front and a pale
  band round the waist — all our own geometry. The pale parts are a separate `trimGeometry` drawn on
  their own instanced mesh, because the body is painted with the vehicle's instance colour and could
  not carry a second one; only the tour bus allocates that mesh, so bus lines and cars are unchanged.
  The three liveries stay in `tourism.json`. Numbers (cap 3, leg 256 cells, loop 600 cells,
  out-and-back 12 cells, body 10.5 × 2.5 × 3.2 m) are all in the data file.

## 2026-11-20 — Weather matches its approved spec: the switch is in Settings, and the sky is drawn in the scene

- **The effects switch moved from the Weather & Time panel to Settings → Graphics**, which is where §2 puts it. It is
  shown only inside a running city: the flag lives on the world's weather block (it saves with the city), so the title
  screen's Settings has nothing to switch. The label reads as the positive ("Weather affects the city"), on by
  default; off means cosmetics only, and the visuals stay either way.
- **Rain and snow are drawn in the 3D scene, not as a CSS wash.** `src/render/weatherLook.ts` is the one pure table
  (§6, §12) that every view reads: what falls, how many particles, whether roads are wet, how much snow lies. The
  scene turns that into a capped `THREE.Points` field that rides with the camera, glossy darker road material while
  it rains, and a fragment-shader cap on every up-facing building surface for snow on roofs.
- **Low graphics and reduced motion keep the tint only** (§12): no points, no wet roads, no roof snow. The CSS layer
  is the tint in both modes; in full mode it drops to half opacity, because the scene carries the weather.
- **Snow's heating load now reaches power demand** (§19's "heating demand +10 % power"), applied per consumer in
  `solveKind` so both the reported demand and the farthest-first shortfall use it.
- **Found and fixed in the review pass: both the utilities and the traffic solves cached without the weather.** Their
  cache keys did not include the weather state, so a panel change (or a day-tick roll) left the old solar output and
  road capacity in place until something else changed. The state, the season and the cosmetics flag are now part of
  both keys.
- **Particle size and count are data-shaped choices, not physics**: the field spans 1,040 m across and 260 m high,
  with 1,100 drops (1,600 in a storm) and 900 flakes, so it reads at the ordinary 300 m zoom without covering the map
  when zoomed in.

## 2026-11-20 — Day-night §2: the night lights are a second merged buffer with a switch-on threshold

- **Every city mesh is one merged, vertex-coloured buffer lit by the sun, so a lamp head cannot become emissive.**
  The road, decor and building builders now write the panels that should glow into a second buffer
  (`src/render/nightLights.ts`), and the scene draws it with one unlit `MeshBasicMaterial` whose strength follows
  the clock. Three meshes (road, decor, buildings) share that material, so the night is still three draw calls.
- **Each panel carries its own switch-on point in a per-vertex `aGlow` attribute.** Street lamps and lamp posts use
  0 (all on at dusk); windows take a hash of the building and pane, spread over 0.06–0.76, and a pane fades in once
  the clock's strength passes its own number. That is what makes them light one by one through dusk instead of as
  one switch (§2, §12's "window lights via instance attribute"), and rooms whose hash says so stay dark all night.
- **The strength is a clock curve, not a boolean.** `glowStrength` is 0 by day, rises through the two-hour dusk
  (18:30–20:30), stays 1 all night, and fades out over the first hour after dawn (05:30–06:30). A fixed preset pins
  it (Night 1, Evening 0.6, Morning and Afternoon 0), so the presets now show lit lamps too.
- **Placed card models bring their own lights.** The model bake keeps a second copy of the triangles whose material
  has `nightGlow`, in the material's emissive colour, and `appendBakedGlow` puts them under the same transform as the
  body. Facade materials that light their windows from an **emissive map** are skipped: the merged buffer has no
  textures, and glowing a whole brick wall instead of its lit panes would be worse than leaving it dark.
- **The glow buffer is in the scene's centred space, like every other mesh.** The first build wrote the lamp panels
  in map metres and they stood half a map away; the road test now pins every panel inside the map and over the
  street, which is what caught it.
- **The lights rise with the walls.** A finished building grows up for 1.2 s inside a footprint the shader squashes, so
  the building's night material carries the same rise (one function for both, with the box 0.25 m wider because a pane
  stands 5 cm proud of its wall). The road and decor lights do not rise. Both night materials come from one function,
  and three caches a program by `onBeforeCompile.toString()`, so they also set `customProgramCacheKey` — without it the
  second material silently reused the first compiled program and the panes hung above a half-built building.
- **Not in this step:** light pools on the ground, the night ambience change (§6), and the service / utility / landmark
  meshes, which keep their plain vertex colours at night.

## 2026-11-20 — Phase 15A step 5: the filter is one pixel pass, and photo mode owns the screen

- **Filters are data plus one function.** `photo.json` holds each filter's tint, saturation, vignette, grain and
  blur; the live view gets the part CSS can do (`saturate`, a tint layer, a vignette gradient) and the saved PNG gets
  `applyFilter`, a single pass over the copied pixels. Grain is a hash of the pixel position, so the same frame saves
  the same picture twice. No LUT files (the approved answer).
- **The capture re-renders before it reads.** The WebGL canvas is created without `preserveDrawingBuffer`; the
  scene's `captureRef` draws one frame and hands the canvas back in the same task, so no per-frame capture flag is
  needed.
- **Photo mode is a screen state, not a simulation state.** It pauses the clock through the same `shouldClockRun`
  gate, hides the HUD with one root attribute and a CSS rule, and gives the scene a clock built from the slider, so
  the city's own time never moves and nothing is saved.
- **Hiding the HUD is CSS, not a second render tree.** `data-ui-hidden` on the game root hides every child except the
  canvas and the photo panel; H uses the same switch, so the two cannot drift.
- **Reduced motion is one root flag plus one scene prop.** CSS ends animations and transitions; the scene snaps
  camera flights and drops the pan inertia. Screen shake and head bob do not exist, so the spec's other two effects
  have nothing to turn off yet.
- **The time-of-day options went where the spec puts them.** The top bar's time button opens the cycle switch and the
  four presets; the clock engine already had `setCycle`/`setPreset` and the scene already read them.
- **Not in this step:** the night window lights and street lamps of day-night §2 (new mesh work and art), the night
  ambience change, and the map editor's own palette.

## 2026-11-20 — Phase 15A step 4 reviewed: the key map reaches the road tool and the camera

**Why:** the owner played step 4 and found the promise half-kept. With a road tool armed, V cycled the height profile
and the Budget key cycled the side treatment whatever the player had bound, and the 3D camera still read the letters
W/S/A/D/Q/E/R/F. A key map that only some code paths read is worse than none, because the Settings list says it works.

**What changed:**

1. **The road's shared keys come from the map.** `hotkeys.ts → roadToolIntent(event)` compares the pressed key with
   the current `road.profile` and `road.side`/`road.sideShift` bindings before the general lookup, and GameScreen runs
   it whenever a road tool is armed. No letter is hard-coded any more. The consequence is deliberate: remap the
   height profile off V and V becomes the Yard panel's key again (it arms the Yard tool), the same for M and Budget.
   The defaults still collide, so with the default map V and M mean the road while a road tool is armed — the old
   behaviour, now driven by data instead of a compare against `'v'`.
2. **The camera reads the map too.** `cameraAxes()` returns the key each `camera.*` action currently holds and the
   pan loop uses it. It matches the **key alone, without modifiers**, because Shift+W must still pan while Shift is
   held for a straight road drag; a player who binds `shift+w` deliberately gets W as well, which is the price of
   keeping the old modifier behaviour.
3. **Modifier combinations can be captured.** Settings used to end a capture on the first keydown, so Ctrl+Z was
   impossible: pressing Ctrl alone ended it. A bare modifier (`Shift`, `Control`, `Alt`, `Meta`, …) now leaves the
   capture open for the key that completes it.
4. **The swap question gives focus back.** After Swap or Keep mine the focus returns to the key row that started the
   capture. Before, the conflict box unmounted and focus fell to `<body>`, so the next Tab jumped to the top of a
   53-row list. The 3 px focus ring and the dialog trap were already right.

**Kept as it was:** Ctrl+S save, Ctrl+Shift+D developer panel, Ctrl+1…9 style pens, the building card's `[ ] R Tab`,
Shift+R/F/P zone brushes and the Shift straight-line snap. None is a `hotkeys.json` entry, so the approved rule does
not cover them; a remap can still collide with one of them, which is recorded as a known limitation rather than
hidden. Reduced motion, the map editor's palette and the legend's missing `warn` chip are reported to the owner, not
quietly changed.

**Checks:** `tsc -b` and eslint clean, unit suite **2,096 passed in 126 files** (+6), browser **10 passed** — the five
step-1…4 cases in `phase15a.spec.ts`, the new one saving a map with `road.profile: 8`, `road.side: 9` and
`camera.forward: arrowup` before the first frame and proving 8/9 move the road, ArrowUp pans, W no longer does, and M
opens Budget, plus `phase1`'s two camera cases and `phase2`'s three default-key cases.

## 2026-11-19 — Phase 14 built: the saves, the album, the ending and the badges; the map editor carried to 14B

**Owner:** "Approve Phase 13, go" — the two words the stop rule was waiting for. The eleven PROPOSED numbers in
`achievements.md` and `map-editor.md` were waiting for "a yes with the spec"; this "go" is taken as that yes, and
is listed under **Assumed, owner to confirm** below so nothing is decided silently.

**Built this session (P-14.1 to P-14.6):**

1. **The ground is in the save (version 24).** `world` now stores `heights` (16-bit corner heights in cm), `types`
   (a byte a cell), `water` (16-bit levels, `-32768` = none), `start`, the trees still standing and the scenery, plus
   `customMap` reserved for 14B. The arrays are base64 of little-endian bytes (`src/save/bytes.ts`), so a cell costs
   5 bytes on disk as `map-editor.md` §10 says. Migration 23 → 24 regenerates the ground of a `{seed}`-only save,
   which is correct because nothing was ever stored before. Tests read `CURRENT_SAVE_VERSION`.
2. **A live world from a save.** `captureSave(world, clock)` writes every subsystem; `worldFromSave(save)` rebuilds
   the ground, roads, zones, districts, utilities, services, buildings and all twelve later blocks, in dependency
   order. Before this nothing built a world from a `SaveData` at all.
3. **The album** (`src/save/album.ts`): one IndexedDB database, cards (thumbnail, name, mode, map, people, money,
   day), Play / Rename / Duplicate / Export / Delete, a storage meter, an in-memory fallback when IndexedDB is
   missing, and last-3 autosaves per city.
4. **Autosave and the safety net** (`src/ui/useCitySave.ts`): every real minute while dirty, on `pagehide`, Ctrl/⌘+S,
   a "saved just now" chip, the unsaved-changes prompt on leaving, a two-tab write lock with a read-only banner
   (`src/save/tabLock.ts`), and a 256 × 160 top-down thumbnail drawn at save time.
5. **`.city` export/import** (`src/save/cityFile.ts`): gzipped when the browser can, plain JSON otherwise; a duplicate
   import always gets a new id; `badFile` and `tooNew` refuse the rest.
6. **The ending** (`src/engine/cityEnding.ts`): approval below `modes.json → failureApproval` (35) on a month's last
   day counts; 12 in Classic, 6 in Tough; the takeover screen offers Main menu or Sandbox. The run of months is
   saved (`approvalRun`). Sandbox, scenarios and an empty city can never end this way.
7. **Achievements** (`src/data/achievements.json`, `src/engine/achievements.ts`, profile v2): 14 badges, one pure
   evaluation pass, progress that never falls, ranks at 0 / 5 / 10 / 13, the popup (silent, `soundKey` in data), the
   feed post, the Profile screen, and the sandbox rule. The Car-free target sits inside the engine's share cap, which
   moved from a hard-coded 0.5 into `traffic.json → shareCap` so the rule lives in data.

**Not built — Phase 14B: the map editor (`map-editor.md`).** It is a screen of its own on the terrain engine with a
`.map` format, a 50-map library, edge links, a start cell, test play, city → map and the wizard's Custom section: a
full session at this bar, like 13B and 11B before it. The phase file carries its step list. Nothing of it was
half-built.

**Assumed, owner to confirm (recorded, not asked again):**

- The owner's "go" also signs the **eleven PROPOSED numbers** (Hour Planner's one-minute counter, Debt Free counting
  early payoffs only, the 5-second popup, the 128-cell default map, resize keeping the middle, cut cells not
  undoable, the 100-step undo, map edits affecting only new cities, no `startBonus` on custom maps, custom maps
  counting for badges, the four map sources).
- **Main menu → Continue opens the album** with the newest city first, rather than jumping straight into the last
  city. It is one click more and never plays the wrong city.
- **A Sandbox city never raises the numbers stats** (population, treasury, transit share) rather than raising them and
  hiding the badge afterwards. The effect the spec asks for is the same; this is harder to exploit by hand.
- **The album's thumbnail is a top-down map drawing** (ground, water, roads, buildings), not a perspective render of
  the 3D scene: it is cheap, deterministic, and ours.
- **`approvalRun` and `ending` live at the top level of the save**, not inside the world block, because they are the
  city's state rather than its ground.
- **The city is taken over at most once**; choosing Sandbox clears the ending and the run so the city can continue.

## 2026-11-19 — Phase 14 spec pass: two spec corrections and all 16 answers (recommended)

**Owner:** "Fix the two spec problems and then take 'all recommended' for the 16 Phase 14 questions … Don't build
until I write 'Approve phase 13'."

No approved number is re-opened. `saves` and `game-modes` stay approved and untouched apart from the terrain note;
`achievements` and `map-editor` were drafts, were completed to 21 aspects the same day, and every question below is
answered. Nothing is built until "Approve phase 13" and "go".

**Two spec corrections (owner-requested):**

1. **Map file sizes were overstated** in `map-editor.md` by four to six times. A cell costs 5 bytes on disk (height
   2 + type 1 + water 2): 80 KB / 320 KB / 720 KB raw at 128 / 256 / 384, about 0.1 / 0.4 / 0.9 MB as base64 JSON,
   less gzipped. The 1 / 3 / 6 MB caps stay as ceilings (answer 5). The editor's **memory** figure was right and is
   now labelled as memory (32-bit arrays, about 1.3 MB at 384²).
2. **`saves.md` gained the terrain-storage note**: `world` stores the city's own heights, types and water (16-bit)
   from Phase 14 on, plus `customMap` for a player-made map, because the seed alone loses terraforming. A v23 save
   with only `{seed}` regenerates its ground exactly as today, which is correct because nothing was ever stored
   before. The 3 MB budget covers 0.7 MB of terrain at 384², and the round-trip test now names the ground.

| # | Answer (owner, 2026-11-19) | Why / effect |
| --- | --- | --- |
| 1 | **1a — a city can become a map**: heights, ground types and water only; roads, buildings, districts and money dropped; edges guessed from the roads that touch the border; the city's own start cell is the new map's start. | Reuses a city the player likes, and costs almost nothing because the editor already draws those three arrays. |
| 2 | **2a — resources are ground types**, not a second layer: farmland → `farmland`, forest → `forest-floor`, ore → `rock`, oil → `gravel`. | `trade.json` already maps them that way and `industry.ts` already refuses a raw card off its ground, so a resource layer would duplicate a rule that works. |
| 3 | **3a — a custom map travels inside the city save** (`world.customMap`). | Deleting a map from the library can never break a city, and an exported city brings its ground with it. |
| 4 | **4a — start money in the editor**, clamped to 20,000–200,000 ◉ for Classic and Tough; empty uses the mode's base; Sandbox ignores it. | Lets a hard map be hard for its own reason without handing out a free economy. |
| 5 | **5a — map file caps stay 1 / 3 / 6 MB** for 128 / 256 / 384. | Real files are 0.1 / 0.4 / 0.9 MB, so the caps are a safety net, not a limit the player meets. |
| 6 | **6a — the map library holds 50 maps**, and a map a city is playing cannot be deleted (`msg.editor.mapInUse`, naming the city). | Keeps the list light; deleting the ground under a city is the one unrecoverable mistake here. |
| 7 | **7a — Test play is a throwaway Sandbox city**, discarded when you go back to the editor. | Keeps the editor's own state clean; a test that leaves a save behind would clutter the album. |
| 8 | **8a — a one-minute draft of unsaved editor work**, offered on the next visit ("Continue your unsaved map?"). | A closed tab costs at most a minute, the same promise the city autosave makes. |
| 9 | **9a — Sandbox earns only the "made it" badges**: First Plan, Hour Planner, World Traveller, Big Map, Many Pens. Population, treasury, car-free and campaign rows do not count. | A free-money Sandbox city must not earn the numbers badges; a Sandbox player still keeps a record of what they built. One `sandbox` flag per badge in `achievements.json`. |
| 10 | **10a — Many Pens targets 3 styles**, down from 7. | Only four styles exist (`styles.json`); the ten later ones are Phase 15 art. Seven could never be reached. The target can be raised in data later. |
| 11 | **11a — Car-free targets 40 % transit share at 20,000 people**, down from 60 %. | `traffic.ts` caps the bus share at 0.5, so 60 % was impossible without changing approved Phase 11 balance. 40 % is hard and reachable. |
| 12 | **12a — ranks by badges earned**: Councillor 0, Deputy Mayor 5, Mayor 10, Governor 13, in `achievements.json → ranks`. | Simple, visible progress, retunable in data without code. |
| 13 | **13a — Survivor is deferred** to after v1 with outbreak mode; the MVP ships **14 badges**. | Outbreak mode is out of the MVP (DECISIONS 2026-11-17); a badge nobody can earn would be a false promise. |
| 14 | **14a — badge popups are silent in Phase 14**, with a `soundKey` in data for Phase 15's audio. | There is no audio system yet; a `soundKey` means the sound lands later without touching the engine. |
| 15 | **15a — badges are checked every game day, on save and when a scenario ends.** | No per-frame cost, and no badge the player would notice being late. |
| 16 | **16a — a Classic or Tough city ends when approval is below 35 % on a month's last day for 12 months in a row (Classic) or 6 (Tough).** The screen names the reason and offers Main menu or Classic → Sandbox. | `failureMonths` has been data since Phase 5 and never read; 35 % sits on the existing warning ladder, so a struggling player sees it coming. |

**Assumed, owner to confirm (recorded, not asked again):** a custom map counts for badges exactly like a built-in
map of the same size; editing a map after a city started affects only new cities; a city's map is copied into its
save at creation, not re-read on load. All three follow from answers 3 and 7 and are written in the two specs.

**Still PROPOSED, not part of the 16** (listed at the end of each spec's Open questions and in
`docs/phases/phase-14.md`, for a one-line sign-off with the spec): Hour Planner's one-minute counter; Debt Free
counting early payoffs only; the badge popup's 5 seconds; the 128-cell default map; resize keeping the middle;
cut cells not being undoable; the 100-step undo; map edits affecting only new cities; no `startBonus` on custom
maps; custom maps counting for badges; and the four map sources.

## 2026-11-19 — Phase 13B player-facing half: six answers, a smaller manager and no decor rotation

**Owner:** "Answer every Phase 13B question with the recommended option (1a through 6a), but take 5c so the
manager only buys the shortfall and takes its fee, and skip storing decor rotation in v1."

These settle the questions the player-facing half raised; no approved Phase 13B number is re-opened.

| # | Answer (owner, 2026-11-19) | Why / effect |
| --- | --- | --- |
| 1 | **1a — surfaces paint the material's first colour only in v1.** The card shows that one colour; choosing among the three colours waits for 13C, with the extra saved number per cell it needs. | Keeps the save at one number per cell, as 19a approved, and never shows a swatch the player cannot use. |
| 2 | **2a — decor v1 is single placement on the grid, with bulldoze removal.** Row, scatter, copy, eyedropper, size and height move to 13C. | The common case lands now; the second editor gets its own session and tests. |
| 3 | **3a — the New badge covers every 13B card**: 5 landmarks, 32 decor items and 8 surfaces. A badge clears when its panel opens or the card is placed. | A badge means "new in your game", and the decor tabs are new too. |
| 4 | **4a — the manager is hired in Region → Manager**, which already exists with its 6,000-resident note. | All the city's money stays in one panel. |
| 5 | **5c — the manager buys the district's power/water shortfall and takes its fee; it does not promise funding.** The card and the manager screen say only what the map does. | City funding is per service, not per district; a faithful per-district pass was the biggest item on the list, so it is dropped rather than half-built. This overrides 16a's funding sentence. |
| 6 | **6a — `/` searches name and category over every card**; no Stretchable / Ready-made / Auto filters, because no card in the game carries those traits yet. | Three switches that filter nothing would be the same false promise as a fake bonus. |

**Assumed, owner to confirm (recorded, not asked again):** decor **rotation is not stored in v1** (owner's
words), so Q/E rotation waits for 13C with the rest of the decor editor. Because of that the save keeps the
version-23 decor record exactly as built (`{id, cardId, x, z}`) and needs no 24th version.

## 2026-11-19 — Phase 13B: every answer 1a–19a, and the go for the whole phase

**Owner:** "Answer every Phase 13B question with the recommended option (1a through 19a), record the answers in
DECISIONS.md and docs/phases/phase-13.md, give me the 5-line plan, then take that as my go for the whole phase."

No approved Phase 13 number is re-opened. The two approved specs (`building-catalog.md`,
`decoration-surfaces.md`) already carry their numbers; these answers settle only what the build had to choose.

| # | Answer (owner, 2026-11-19) | Why / effect |
| --- | --- | --- |
| 1 | **1a — landmark cards show approval and shop-income bonuses, not tourism.** | No tourism engine exists. A card that promises tourists would be a lie on screen. |
| 2 | **2a — one of each landmark per city.** | A monument is a city's monument; a second copy is refused with `msg.landmarks.onlyOne`. |
| 3 | **3a — a Landmarks tab of its own on the bar, with the five cards.** | `categories.json` already carries the unused `landmarks` row; the cards need their own shelf. |
| 4 | **4a — `/` opens one search overlay over every card in the game.** | The player learns one search, not eight filters. Esc closes it. |
| 5 | **5a — the "New" badge reads a saved seen list** (`world.catalogueSeen`), marked read when the card is opened or placed. | A badge that resets every session is decoration; a saved one tells the player what changed in their city. |
| 6 | **6a — the variant row stays a stepper and gains a swatch strip of the card's own looks.** | The existing `place-variant-*` behaviour is kept; the swatches make the looks visible before placing. |
| 7 | **7a — post-MVP cards are data only and reuse the approved American models or their parametric form.** | AGENTS.md and the brief: no new 3D models without an owner-approved preview sheet. |
| 8 | **8a — catalogue prices and sizes read the existing card functions** (`placedPrice`, `serviceCard.cost`, `decor` item price, surface price per tile). | The search can never quote a price the command does not charge. |
| 9 | **9a — landmark unlocks follow the tabled ladder** (6,000 / 8,000 / 9,000 / 12,000 / 15,000 residents). | Keeps landmarks as a mid-game decision, not a day-one purchase. |
| 10 | **10a — decor snaps to the tile grid, one item per cell**, as `decoration-surfaces.md` §18 says, overriding §2's older free-placement sentence. | One rule for the brush, the preview and the save; the spec's §2 line is corrected to match. |
| 11 | **11a — decor is worth +0.5 land value per item within 32 m, capped at +5 per cell.** | The approved number, on the already-built 32 m radius. |
| 12 | **12a — 32 starter items across 7 tabs at the tabled prices.** | Roughly four a tab as the brief asks; 32 rather than 35 because three suggested items duplicated park cards already in the game. |
| 13 | **13a — 8 surface materials, 3 colours each, one price per tile as tabled.** | Lawn 10 · Sand 15 · Asphalt 20 · Brick 30 · Tiles 35 · Decking 35 · Stone 40 · Sports 60. |
| 14 | **14a — the surface tools are brush, rectangle and fill only.** | The approved §18 list; a line tool would be a fourth thing nobody asked for. |
| 15 | **15a — surfaces are cosmetic: they never change land value or the economy.** | The spec gives them no bonus; decor is where the bonus lives. |
| 16 | **16a — the district manager costs 2 % of that district's taxes every 30 days (minimum 200), buys its power/water shortfall at the market price, holds the district's service funding at 100 %, and can be taken back at any time.** | `districts.json → manager` already holds the unlock and the fee; the rest is a convenience, not a second economy. |
| 17 | **17a — the three policy effects act inside their own district**: high-rise ban +5 land value and no high-density growth; neighbourhood watch −15 % crime; night shop hours +10 % shop income and +10 % noise. | A district policy that changed the whole city would make the district boundary meaningless. |
| 18 | **18a — district names are drawn as sprites above the ground, at most 64, shown from the medium zoom and switched in the Layers panel.** | `districts.md` §12's own limit; sprites keep 64 labels cheap. |
| 19 | **19a — save version 23 carries decor, surfaces, landmarks, the manager and the seen list in one migration.** | One bump for one phase, as every earlier phase did; a version 22 city loads with none of the five and nothing it built changes. |

**Go:** the owner's message above is the go for the whole phase (catalogue, decor & surfaces, manager, the three policy hooks,
district labels). Build order: catalogue → decor & surfaces → manager → policy hooks → labels.

## 2026-11-19 — Phase 12 verification: the purse rule, and what a finished run leaves behind

**Why this entry exists.** The verification pass (see `docs/reviews/2026-11-19-phase-12-cleared-and-daily-verify.md`)
found one rule the wizard was getting wrong and one question this pass could not settle alone.

1. **A map's hard-map start bonus is a free-play rule.** The wizard's summary briefly showed the mode's base
   purse on maps that pay a bonus (Tough on Twin Lakes read ◉ 50,000 while the city really started with
   55,000). Fixed: free play adds `map.startBonus`; a scenario shows and starts with its own purse, because a
   campaign's money is part of its difficulty. Not a new number — restoring the rule `startMoneyWithBonus`
   already had, and the test is `wizardScenario.test.ts` "free play keeps the map's start bonus".
2. **"Keep playing" after a clear: open.** The city carries on and the card goes away, but `world.meta.mode`
   still reads `scenario`. Nothing breaks (that row has no failure rule and Classic's economy), yet the Budget
   panel's mode line no longer describes the city. Two options for the owner: leave it (a finished story is
   still a story) or switch the mode to `classic` on "Keep playing". **Assumed for now: leave it**, because the
   change would alter what the Budget panel says about a city the owner may still think of as the campaign's.
3. **A saved scenario is not loaded into play.** `applySavedScenario` exists and is tested, but no code builds
   a live `TerrainWorld` from a `SaveData` yet — that is the Save/Load work of Phase 14 — so spec §15's
   "unknown scenario id shows a notice" cannot happen until then. Recorded, not built.

Important choices and why, newest first.

## 2026-11-19 — Phase 13 (part): styles and districts approved, and every answer

**Owner:** "All recommended — that's my approval of the three draft specs and my go for the whole phase.
First tell me in plain words whether all four pieces are realistic in one session and what to cut or move
to a Phase 13B if not, then record everything and build without stopping."

**Plain answer given:** all four in one session is not realistic at this project's bar; styles + districts
were built now, and the building catalogue + decoration/surfaces moved to **Phase 13B**. Details in
`docs/phases/phase-13.md`.

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **`districts`, `building-catalog` and `decoration-surfaces` are approved (2026-11-19)**, and every `PROPOSED` number in them is signed off with them. | AGENTS.md forbids building on a draft; `city-styles` was already approved. |
| 2 | **Four looks free at the start** (American Hometown, Garden City, Lankan Fort Town, Tropical Coast); every style added after them unlocks **2,000 residents** further on. | `styles.json → ladder`. Proved by `styles.test.ts` with a gated pen, because no shipped style is locked today. |
| 3 | **Per-district taxes move within ±5 points of the city rate**, and the district rate is still capped by `budget.json → taxes.maxRate`. | `districts.ts → effectiveTaxRate`; `collectTaxes` calls it, so the panel and the charge share one function. |
| 4 | **Heritage: 30-year rule, +5 % land value to its buildings, −3 approval for the whole of the day after a revocation, buildings inside cannot be bulldozed.** | `heritage.ts` (read by land value, the bulldozer and the panel), `districts.ts` for the lifecycle, `approval.ts` for the hit. |
| 5 | **Rebuild now costs 10 % of each building's price and takes 7 game days**; Sandbox is free. | `rebuildNow` marks each building `restyleTo`; `advanceDistrictDays` applies it on the daily pass. |
| 6 | **The district manager is designed, not built** (2 % fee, 6,000 residents). | It is a convenience robot, not core; it waits in Phase 13B with its own session. |
| 7 | **District policies are stored and switchable, with their effects waiting.** `highRiseBan`, `neighbourhoodWatch` and `nightShopHours` stay `built: false`. | Their effects need the land-value, crime and shop-income hooks; a policy that promises something the map does not do is a lie on screen (`policies.ts` header rule). |
| 8 | **Save version 22** stores the districts block (`districts[]`, `nextId`, cells as `index, id` pairs). A version 21 city loads with the City's own land and nothing else changed. | `schema.ts`, `migrations.ts`, `districts.test.ts`. Cells are packed, so a 384² map stays a small file. |
| 9 | **A grown building takes the style pen of the district it was started in**; a player-placed building keeps the card variant it was given. | `startBuilding` reads `world.districtCells` directly (no import circle), `buildingMesh.ts → lookFor`. Style changes therefore never repaint a finished building; only Rebuild now does. |
| 10 | **The district brush is a press-and-release square** of 1, 3 or 5 cells, one undo step each, and paints over any land (roads, water and buildings included — a district is a boundary, not a footprint). | Same input path as the zone brush, so Esc, right-click and the hover preview behave as every other tool. |
| 11 | **Two districts renamed to the same name are refused** (`msg.districts.nameTaken`) and merged only through `mergeDistricts`, which the panel reaches by renaming into an existing name after the owner's confirmation. | Spec §21 allows a merge; refusing first keeps a typo from deleting a neighbourhood. |
| 12 | **The district panel scrolls inside itself on a phone** (`max-height: calc(100vh - 8.6rem)`). | Play-test found the panel's lower buttons unreachable at 375 px — a real bug, fixed and re-tested. |

### Assumed, owner to confirm (Phase 13)

1. **The heritage penalty covers one whole day** (`revokedOn` holds the day of the revocation and the
   daily pass clears it once the day after has begun), because approval has no clock of its own.
2. **District painting is free** — the spec gives the brush no price, so none was invented.
3. **A style's palette reaches grown buildings only**; plazas, kerbs and street furniture keep their
   Phase 2.5 colours until the art pass in Phase 15.
4. **The 64-district cap counts districts, not cells**, and a deleted district's number is never reused.

## 2026-11-19 — Phase 12: game-modes approved, and every answer (scenarios)

**Owner:** "Approve game-modes.md, but first write the missing star, failure and daily-score rules from
questions 6, 7 and 9 into the spec as PROPOSED so the approved spec is complete. Then use the recommended
option for every question, record it all, and take that as my go for the whole phase."

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **`game-modes.md` is approved (2026-11-19)**, after the star, failure and daily-score rules were written into §2 as PROPOSED and signed off with the spec. | The header said draft and AGENTS.md forbids building on a draft. The three rules are now §2's own headings; the spec is marked tested in `docs/specs/README.md`. |
| 2 | **Classic → Sandbox is allowed, one way, with a confirmation**; the city is then marked Sandbox. Sandbox → Classic is refused with `msg.modes.noDowngrade`. | `canSwitchMode` in `wizard.ts`; the Budget panel offers the switch only in Classic, twice-pressed, and sets `treasury = null`. |
| 3 | **3 campaigns of 3 stages, each with one fork; 4 challenges; one Daily Challenge.** | `scenarios.json`. Start money 60,000 (River Bend), 90,000 (Harbour Watch), 120,000 (High Plains). |
| 4 | **Advanced = build prices ×0.7, no hints, strict deadlines.** Casual never fails. | `scenarios.json → difficulties`. A missed Casual deadline costs the par mark and the third star, nothing else. |
| 5 | **Stars: ★ clear, ★★ every bonus goal, ★★★ every stage inside its `parHours`.** | `starsOf`. Each stage carries its own par hours, so "quick" is measured per stage. |
| 6 | **The daily score is 100 a goal + 50 a bonus + population ÷ 10 + 2 an hour left + treasury ÷ 1,000 + 250 a star**, rounded down, never negative. | `scenarios.json → scoring`; `scoreOf` is the only place it is computed. |
| 7 | **The daily seeds from the UTC date**, so every player gets the same city today; the reset is shown as the player's own date. Replays of the last six days raise that day's local best and never the streak; a streak counts a finished run on the day itself. | `utcDateOf`, `seedFromDate`, `profile.ts`. The alternative (local date) would give two players in different time zones different cities, which the spec forbids. |
| 8 | **The Daily Challenge is the same for everyone in its goals, and it is Casual** (soft deadline) because it is one attempt a day. | `scenarios.json → daily`. |
| 9 | **Scenario rules change other systems by name, not by a copy of their numbers.** `noLoans` refuses every loan in `planLoan`; `taxCap` clamps `setTaxRate`; `forcedDisasters` asks the screen to run one every N hours; `jamWatch` is the goal only. | `src/engine/scenarioRules.ts` imports nothing but the data, so `loans.ts` and `budget.ts` can read it without a cycle. |
| 10 | **The runner borrows five city readings instead of importing them.** `GameScreen` hands `scenarios.ts` the approval, net, traffic, coverage and utility functions once, at module load (`setApprovalReader` …). | traffic → pollution → traffic and coverage → services → … would be circles. The runner stays a leaf a unit test drives on its own (all 29 cases do). |
| 11 | **The runner is called once per game hour**, so "holding… 4 h to go" is game hours and a paused clock cannot lose a stage. | The effect keys on `clock.day * 24 + floor(minute / 60)` and catches up at most 48 hours per call. |
| 12 | **The fork is offered after `fork.stage` and patches the stage that follows**, keeps its money, and cannot be chosen twice. | `chooseFork`; the branch's `stagePatch` replaces the default stage id and intro. |
| 13 | **The quests shell is finished**: one season every 30 days, the active quest's reward paid once, a season that turned unpaid reads Expired. | `quests.ts`; `quests.json` is now `enabled: true` with `goalType`/`goalValue`. The Phase 8 shell test was replaced by the engine's own 7 cases. |
| 14 | **Campaign and challenge records live in browser storage, not the city save.** | `profile.ts` (`terranova.profile.v1`): stars, clears, daily bests (last six days) and the streak. A city save carries only the runner itself. |
| 15 | **Save version 21** stores `scenario` and `quests`; a version 20 file loads as free play with nothing paid. | `schema.ts`, `migrations.ts`, `scenarioSave.test.ts`. An unknown scenario id on load leaves the city as Classic (spec §15). |
| 16 | **The wizard has three tabs** (Free play / Scenarios / Challenges); picking a scenario fixes map, size, difficulty and money, and hides the free-play modes. | `wizard.ts` (`setTab`, `selectScenario`, `selectDaily`, `startMoneyOf`), `NewCityWizard.tsx`. |
| 17 | **A scenario city keeps `meta.mode = 'scenario'`**; Classic rules apply to its money (no Sandbox freebies, loans and funding as usual) and only the runner's own rule changes anything else. | `ModeId` gained `'scenario'`; `modes.json` gained its row; `startMoneyForMode` still answers Classic, and `startScenario` replaces the purse. |
| 18 | **Below 720 px the objective card sits above the bottom bar** (`bottom: 6.2rem`), measured at 740 px tall. | Play-test found an 11 px overlap with the bottom bar at 375 px; fixed and re-measured (card bottom 641, bar top 655). |

### Assumed, owner to confirm (Phase 12)

1. **A scenario's heart is its money rule, not a second economy**: a campaign uses Classic's taxes, funding
   and loans unless its rule says otherwise, and only its purse and goals differ.
2. **The Daily Challenge's goal set is one fixed list** (`scenarios.json → daily.goals`) rather than a
   rotating list of goals per day; only the map seed changes with the date. This keeps today's page honest
   about what the day asks for, and a rotating goal list can come in Phase 14 with the modes polish.
3. **A cleared campaign's city keeps playing as free play when the player chooses "Keep playing"**, and its
   profile record keeps the best stars ever earned.
4. **Par hours are hard numbers in data** (72 / 132 / 192 for River Bend and so on) rather than a formula on
   the stage's deadline, so a designer can tune one stage without touching the others.

## 2026-11-19 — Phase 11 v1, the playable half (P-11.2 … P-11.6)

Built on the approved specs and the 1a–16a answers; no new owner question was needed. These are the choices the
specs did not spell out, recorded so Claude's review and the owner both see them.

| # | Choice | Why |
| --- | --- | --- |
| 1 | **Vehicles are a window, not a second simulation.** `src/engine/vehicles.ts` samples the flows `traffic.ts` already works out, gives each car a short random route along the road cells, and moves it in **real seconds**, whatever the game speed. | The player must see a jam even when the clock is paused or at 4×; the numbers the economy uses still come from the traffic model only. A route that loses its road is dropped (traffic.md §4). |
| 2 | **Cars are two instanced boxes** (body and cabin), buses the same box in their line's colour. No models, wheels or glass in v1. | One draw call for a thousand vehicles keeps the 60 FPS bar; the detailed three-LOD models are art work for Phase 13. Recorded in ASSETS.md. |
| 3 | **The car kind list is filtered by what the city owns**: fire engines only with a fire station, police cars with a police post, ambulances with a clinic, hearses with a deathcare building, garbage trucks only with a landfill, vans and trucks only where there are shops or industry. | Otherwise a village draws an ambulance it has never built. The weights themselves stay exactly as `traffic.json` has them. |
| 4 | **Traffic control changes capacity, not a timetable.** This is the P-11.1 assumption confirmed in play: a signal multiplies the junction cell's capacity by 1.35 per arm, a stop sign by 0.75, a give-way by 0.85 and a no-left-turn by 0.8, floored at 0.2. The card and the preview read the same `planControl` refusals. | One model, no second clock, and the traffic layer shows the difference at once. A real 30 s green/red cycle remains the alternative Claude may prefer. |
| 5 | **Controls cost their `junctions.md` §19 prices — signal 800◉, each sign 50◉ — and Remove refunds the arm's own price in full.** Signals and no-left-turns unlock at 1,000 residents; Sandbox is free. | Owner asked for the prices on 2026-11-19, after the v1 report. `traffic.json → controls.costs / unlocks` holds the numbers; `planControl` refuses with `msg.place.money` or `msg.lock.population`; `controlCommand` charges on Set, refunds on Remove and is one undo step, with undo/redo restoring the exact treasury. |
| 6 | **Bus stops and lines are one undo step each** (`transitEditCommand` snapshots the transit state and the treasury), including vehicle/fare steppers, pause and delete. | public-transport.md §11 asks for undoable line edits; the generic command keeps them exact. |
| 7 | **The new-line flow is "New line → click stops in order → Finish"**, shown as numbered chips in the panel. A stop already on the draft, or a cell with no stop, is refused with the spec's own message. | Matches the spec's §5 and fits 375 px without a map overlay. |
| 8 | **Traffic noise and exhaust are read through `congestionState`.** The traffic solve publishes each cell's BPR factor into a WeakMap; the pollution pass reads it. | Importing `traffic.ts` from `utilities.ts` would be a circle (traffic → population → pollution → traffic). The cost is one day's lag at most: the noise term follows the last solve. |
| 9 | **Service response times are displayed, not enforced.** The Transport panel's Controls tab shows the average congested drive (fire, police, ambulance, garbage) from `serviceVehicleReport`; the fire/police/health rules themselves still use road reach as before. Garbage pickup time is reported the same way. | Reading `travelMinutes` inside `fire.ts` would add a traffic import to the service rules and a second source of refusal; the visible number satisfies P-11.5 without changing a balance the owner has played. |
| 10 | **The traffic layer is an eighth layer** (road cells tinted clear → jammed, a commute headline, the advice line from `traffic.adviceKey`, and a build button that opens Transport). | map-layers.md's shape was already in `layers.json`; the advice line is the layer's own row from traffic.md §2. |
| 11 | **Feed posts:** one on a new bus line, one on the first day a jam exists, one when a home has no street. Daily, through the Phase 8 rules (cooldowns 1 / 5 / 5 days). | traffic.md §4 and §6 ask for the disconnected post; the jam post is the layer's advice made social. |

## 2026-11-19 — Phase 11 specs approved, and Phase 11 scope

**Owner:** "Before I approve the three Phase 11 specs, tell me in plain words whether this whole phase is
realistic as one piece, and if not what to cut for v1. Then approve them as written (or as we agree), record it in
DECISIONS.md and docs/specs/README.md, and give me every Phase 11 question in one numbered list."

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **`traffic.md`, `public-transport.md` and `external-transport.md` are approved as written (2026-11-19).** Every PROPOSED number in the three specs is signed off with them (list in `docs/specs/README.md`, Phase 11 note). The specs are marked approved in their headers, their §18 and the index. | The spec headers said draft and AGENTS.md forbids building on a draft spec; nothing else was blocking Phase 11. Approving "as written" does not approve a schedule, so nothing is silently dropped. |
| 2 | **The phase is too big for one build, so it is split: Phase 11 v1 and Phase 11B.** v1 = the traffic model and the travel time every other system reads, visible vehicles and parking, traffic control (signals, stop, give-way, no-left-turn), buses, service vehicles, the traffic layer, the save, feed and tests. **Phase 11B** = tram, metro, rail, harbour, airport, taxis, bikes and footpaths. | Phase 9 and Phase 10 each took six pieces; Phase 11 as written is roughly three of those, and the last third (external transport) depends on art and edge connections that nothing else is waiting for. The cut is question 1 of the 2026-11-19 list and the owner's answer replaces this row. |
| 3 | **The commute becomes real, and the free-flow model stays the one that decides jobs.** `population.ts` keeps its 60-minute, one-cell-a-minute check for *which* job a person can reach; the reported commute that approval, the advisor, the Townsfolk panel and the feed read becomes the congested travel time from the traffic model. | A jam that appeared at 8 a.m. must not put half the city out of work at 9 a.m.; that would be a city-ending spiral from a number the player cannot fix quickly. Marked as the recommended default until the owner answers question 5. |

### Answers (owner, 2026-11-19): every question answered with the recommended option, 1a through 16a

| # | Answer | Effect |
| --- | --- | --- |
| 1 | **1a — split the phase.** v1 = traffic, vehicles, traffic control, buses; Phase 11B = tram, metro, rail, harbour, airport, taxis, bikes, footpaths | The specs stay approved in full; only the build schedule moves. |
| 2 | **2a — 1,000 vehicles near, fewer zoomed out**, the cap in data | Keeps the 60 FPS bar settable without a code change. |
| 3 | **3a — BPR, time × (1 + 0.15 (flow/cap)⁴)** | The approved curve; jams stay mild until a road really fills. |
| 4 | **4a — a jam does not cost anyone a job.** Jobs keep using free-flow distance; the reported commute uses congested time | No city-ending spiral from one bad morning. |
| 5 | **5a — speeds in data:** street 40, one-way 50, avenue/boulevard 60, four-lane 60, highway 90 km/h | Bigger roads feel worth their price. |
| 6 | **6a — curbside spaces per road type plus lots; a shortage adds walking minutes and a small approval dip** | The spec's rule, cheapest version. |
| 7 | **7a — fixed 30 s signal cycle in game time, on any junction with 3+ arms** | Approved number, no hidden adaptive logic. |
| 8 | **8a — no junction on a bridge span in v1** (closes the Phase 2 REVIEW line) | One rule the player can see. |
| 9 | **9a — click a junction, one card lists its arms with toggles** (signal / stop / give-way / no-left-turn) plus Remove | One place to learn, fits 375 px. |
| 10 | **10a — bus stop 350 ◉, 80 ◉ a day a bus, 60 riders, unlock 1,000 residents, bus lanes pass queues** | As written. |
| 11 | **11a — fare 2 ◉ a ride; +10 % fare ≈ −4 % riders** | Makes the fare stepper meaningful. |
| 12 | **12a — Transport panel with Bus and Lines, a full line card; no separate Control-centre screen in v1** | The card is where the game happens. |
| 13 | **13a — service vehicles appear (garbage trucks, and fire / police / ambulance response times read travel time)** | Traffic must hurt something visible. |
| 14 | **14a — busy streets add a small noise and exhaust term to the existing layers** | A jam costs happiness, not only time. |
| 15 | **15a — Tough trips × 1.2 as written, and short trips walk** | Small cities do not look like car parks. |
| 16 | **16a — save version 20 stores parking counts and bus lines; flows are recomputed hourly; traffic is an 8th map layer; clicking a car shows its route** | Matches the spec's own wording. |

**Go:** "take that as my go for the whole phase" (owner, 2026-11-19) — every piece P-11.1 … P-11.6 builds without
further questions.

### Assumed, owner to confirm (engine half, 2026-11-19)

- **A street cell is one free-flow minute and a faster road costs proportionally less** (`cellMinutes =
  40 ÷ speed`), so a highway cell is 0.44 min. It keeps the approved 60-minute limit and the approval table
  working unchanged; the alternative was absolute kilometres, which would have made every commute 12 minutes and
  the −10 end of the table unreachable.
- **Speeds per type** follow answer 5a as: one-way 45/50, main street 50, boulevard/four-lane 60, avenue 70,
  highway 90, ramp 60, the people-only paving 4 and closed to cars.
- **A signal raises a junction's throughput instead of running a timetable** (× 1.35 per arm), a stop sign lowers
  it (× 0.75), a give-way sign × 0.85 and a no-left-turn × 0.8, floored at 0.2. This is how "traffic obeys the
  control" was implemented in the flow model; a real 30-second green/red cycle would be the alternative and is
  not built.
- **Every car commuter needs one kerb space.** Parking turns a shortage into up to 10 walking minutes and a
  2-point approval dip in the report; nothing reads that dip yet (P-11.5 will).
- **Bus market numbers**: 35 % of the people near a line ride it, a bus does 10 loaded runs a day, a stop costs
  10 a day to keep, fare elasticity −4 % riders per +10 % fare (answer 11a). Every one is in `transit.json`.
- **A trip of 12 cells or less is walked** (about 100 m), so a corner shop never draws a car.

## 2026-11-18 — Phase 10 answers and build (disasters)

**Owner:** "Answer every Phase 10 question with the recommended option (1a through 20a) … take this as my go for the
whole phase and build every piece without stopping to ask." Every recommended default below is approved; no approved
number was re-opened.

| # | Answer (owner, 2026-11-18) | Why / effect |
| --- | --- | --- |
| 1 | **A new left-rail button "Disasters" with its own panel.** | A disaster is neither money nor a service; the rail had room. `DisasterPanel.tsx`, rail glyph **D**. |
| 2 | **The manual tool is free.** | A Sandbox tester must never be blocked; the damage is the cost. |
| 3 | **Classic: random disasters off by default**, with a switch in the panel. | The spec's §9 table. Saved per city (`classicRandom`). |
| 4 | **Tough: one 50 % roll a year** (`toughPerYear` 0.5), so about one disaster every two years. | The spec's §8 ceiling. |
| 5 | **No random disaster starts while a meteor warning is live**; manual ones may overlap. | Keeps a Tough city survivable; the spec's §4 still allows two at once when the player asks. |
| 6 | **Flood is in v1** and only fires where water is within 96 m. | It is in the approved §19 table and Green Valley has a river. |
| 7 | **Earthquake: 35 % ruin chance inside 300 m, one street tile in four wrecked, 2 secondary fires.** | Big and visible, most of the city standing. All in `disasters.json`. |
| 8 | **Meteor: everything inside 40 m is ruined.** | The spec's crater; a bare crater is ground again once cleared. |
| 9 | **Tornado: the player drags the path; a click walks 32 m east; half of what it crosses is ruined.** | The spec's §19 row, with the approved wind as the default direction. |
| 10 | **A wrecked street tile is closed**: road walks, coverage and fire-engine routes go round it until it is repaired. | Makes the repair worth its price; `services.roadDistances` skips `world.wreckedCells`. |
| 11 | **Prices: 400 ◉ per ruin cleared, 60 ◉ per wrecked tile, rebuilding one ruin at 50 % of what it cost (1,000 for a grown one).** | Cheap enough to recover, dear enough to feel. |
| 12 | **Only a ruin on a zoned lot comes back by itself**, through Phase 3's ordinary growth after the lot is cleared; nothing else clears itself. | Reuses the growth rules instead of adding a second one. |
| 13 | **The heritage-district 50 % restore is deferred to Phase 13** and marked REVIEW in `disasters.md` §4. | Districts do not exist yet. |
| 14 | **Sandbox keeps the one-game-hour restore** (one snapshot per disaster, taken before it runs). | It is the only undo a disaster gets. |
| 15 | **Fire spreads with the wind:** east 100 % of the approved rate, north/south 65 %, west 35 %. | The pollution wind already blows east; a direction the player can see without relearning the rule. |
| 16 | **A burning building lights at most 2 neighbours an hour**; the 50-fire cap stays. | Stops one match taking a whole city. |
| 17 | **One severity-2 feed card per disaster with Show, plus a "recovered" card when the last ruin goes; the alert card pauses the game on its Pause button.** | Phase 8's feed rules; the alert carries Show, Pause and Dismiss. |
| 18 | **Developer panel (Ctrl+Shift+D): add 10,000 ◉, skip a day, spawn any of the five, next random now, unlock everything, live ruins/wrecked/fires/FPS.** | The spec's §16/§17 testing needs, plus AGENTS.md's own dev-panel rule. |
| 19 | **Disaster posts live in `feed-templates.json`** at severity 2 and a 10-day cooldown, with their own `disasters.json → feed` numbers. | The same data-driven rule every Phase 8 post follows. |
| 20 | **Save version 19** holds `disasters` (active warnings, wrecked tiles, closed homes, the dip, the random day and the Classic switch); version 18 loads with an empty block. | One migration; tested with a v18 fixture. |

| # | Assumed, owner to confirm | Why |
| --- | --- | --- |
| 1 | The crater is visual damage only: once the rubble is cleared the ground can be built on again. Nothing is permanently blocked. | Blocking every planner was out of proportion for one disaster; the cleared lot matches §21. |
| 2 | A meteor warning saved mid-shadow lands on the first day played after a reload. | Ten real seconds cannot survive a reload; landing at once is the honest reading. |
| 3 | The Sandbox restore rewrites the whole building list from its snapshot, so anything built inside that hour is put back too. | It is a one-hour "as it was", not a selective undo. |
| 4 | A tornado's death toll is `tornado.ruinChance` 0.5, its road damage `wreckChance` 0.25. | The spec says "ruins along a path" without a share. |

## 2026-11-18 — Disasters approved; Phase 10 starts (whole-phase mode)

**Owner:** "Approve docs/specs/disasters.md as written, record it in DECISIONS.md and mark it approved in the spec
file and docs/specs/README.md, then give me every Phase 10 question in one numbered list … and stop for my go."

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **`disasters.md` is approved as written (2026-11-18).** Every number it marks PROPOSED is signed off with it: tornado 32 m, earthquake radius 300 m, meteor crater 40 m with a 10 s shadow, flood's 3 closed days, approval −10 for 3 days, the Sandbox 1-hour restore, and "some ruins rebuild by themselves". | The spec was the only thing blocking Phase 10 (its 21 aspects were already filled). Marked approved in the spec header, its §18 and the index. |
| 2 | **`fire.md` needs no new approval.** It was approved as written 2026-11-17 and its Phase 6 slice is built; Phase 10 only adds the half the spec keeps for it — spread, the disaster tool and ruin cleanup — at the approved 8 m / 30 %-an-hour / 3-hour-ruin numbers. | Avoids re-opening a number the owner already signed, which AGENTS.md forbids. Any change to those numbers would need a new answer, so they are listed as confirmations, not questions. |
| 3 | **No code is written until the owner answers the Phase 10 question list and says "go".** The list covers every PROPOSED number the build still needs (disaster prices, damage shares, random rates), both open questions in `disasters.md`, the wind direction for spread, and the aftermath and developer-panel rules. | Whole-phase mode, step 1: every open question in one list, then one "go" covers all pieces. Answers are recorded here and in `docs/phases/phase-10.md` before building. |

## 2026-11-18 — Phase 9 follow-up (joint projects, the Deals tab and the review)

**Owner:** "Finish the joint-project rule so both city growth targets actually rise, and make the Deals tab usable
by a young city instead of only showing disabled buttons. Then review the whole Phase 9 change with fresh eyes for
simplification and any gaps in the money and save rules." Nothing committed, no approved number changed.

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **A joint project now raises both growth targets.** The town's target rises on Chip in (as before) and our own homes demand rises by the same `jointProject.growthPercent` (10 %) while the project is running or built, read through `jointGrowthPercent` in `population.ts → demandFrom`. | The spec's §17 test says "both growth targets rise"; before this only the town's did. Ours is the homes demand bar, so the effect is visible where the player already reads growth, and it is derived from the towns, so no save field was added. |
| 2 | **A town deal needs no map-edge connection.** `acceptDeal` no longer refuses with `msg.trade.noConnection`; only the goods sold and imported across the edge need a road, railway or port. | A neighbour is next door, not overseas — and a young city almost never has an edge road yet, so the Deals tab was dead on day one. `cityLink` still gates goods exports and imports. |
| 3 | **Sell is capped by spare, Hand over by the shortage.** `SpareRow` gained `shortage`; `available` is now `min(spare, 30 % of supply) − running deals − open sell contracts`, and `setContract` clamps a negative amount to the shortage it covers. Both rooms round down to whole units. | Three money bugs in one rule: a sale could promise more than the spare itself, two sell contracts could double-book the same capacity, and the Hand over button was disabled exactly when the city had a shortage to hand over. A young city with demand and no plant can now sign a Hand over contract. |
| 4 | **The edge takes the goods out of the warehouse once, at the close.** `tradeNet` still quotes the sale, and the new `exportSurplus` (called by `closeDay` only) removes it from `industry.stock`. | Before this the same stock was paid for every day and never left the shelf. Reports stay pure quotes; the midnight close is still the only place money and stock move. |
| 5 | **Raw imports are charged even without an edge link**, because the processors already run on them at half output. Exports stay edge-gated. | The alternative was free imported raw for a landlocked city, or a second link rule inside `industry.ts` that would import `region.ts` back and make a cycle. Recorded as a known simplification. |
| 6 | **A declined project leaves the card empty** (`project: null`) and waits the usual 60 days for the next offer, instead of sitting on "Built" forever. | Before this a town that had ever offered a project could never offer another, and the card lied about it. |
| 7 | **Save version 17 → 18 with a migration.** `trade` keeps only `contracts` and `outfallNoticed` (the unused `balance`/`lastDay` are gone, and the outfall flag is no longer a cast); migration 17 → 18 drops the two dead fields and turns a junk trade block into `null`, so a version 17 file still loads. `applySavedTrade` keeps one whole-number contract per resource; `applySavedTowns` sanitises reasons, events and projects, keeps a target at least as large as its people, and starts `nextDeal` after the highest id already saved. | The Phase 9 blocks were written under version 17, so changing their shape without a step would leave any file already written in the old shape depending on a lenient loader. A migration is the rule in AGENTS.md and is tested with an old-shape fixture. |
| 9 | **The utility solver still ignores deals and contracts.** A sell contract reserves capacity and is paid, but the power/water/sewage/garbage report still shows the full supply; a hand-over is paid but does not shrink the shortage it was capped by. | The money is counted once, but this is a real gap against the spec's §17 acceptance ("Sell 13 MW … supply drops by 13 MW"). Fixing it means threading the ledger into `solveUtilities`, which imports the other way; recorded as the main open issue rather than a half-fix. |
| 8 | **Assumed, owner to confirm:** our city's project benefit is the homes demand bar, not a new stored growth counter; deals and contracts with towns do not need the edge road; hand-over capacity is the raw shortage, uncapped beyond it. | Each is a rule the approved spec left open. Tuning stays in `trade.json`. |

## 2026-11-18 — Phase 9 built (industry, trade and the neighbour towns)

**Owner:** "go" on the twenty-two-question list, so every recommended default below is approved and no approved
number was re-opened. Phase 9 is built; nothing is committed and the owner still writes "Approve phase 9".

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **All four chains plus a general factory:** farming (fields → food plant), forestry (managed wood → sawmill), ore (mine → steel works), oil (well → refinery) and the general factory on imports. Nine new placed cards in the industry category. | The spec's §19 table and the owner's answer 1. A raw card is refused off its resource (`msg.industry.noResource`); a processor never is. |
| 2 | **Oil yields half and imports the rest.** No map has an oil deposit, so `trade.json → resources.oil.halfOutput` makes a well on gravel produce half and buy the other half. | Owner answer 2: a half-output well rather than new map data. Ore and oil stop producing after **20 years** and their processors run on imports (approved number). |
| 3 | **One warehouse of goods.** Shops pull `goods.shopPerDay` (2) a day; an empty shelf halves shop tax income exactly (`emptyShelfIncomePercent` 50) and the new `shelvesEmpty` feed post says so once per cooldown. | The approved −50 % rule. One pool keeps the model readable for a player and testable in one place. |
| 4 | **`trade.json` holds every Phase 9 number:** chain outputs, goods prices, the deal base prices 30 / 4 / 4 / 2, the 2× multiplier, the 30 % reserved cap, the Tough × 1.3 on purchases, +15 / −5 / −13, the 0 / 30 mood lines, offers every 15 days with a 3-day deadline, the joint project 15,000 ◉ / +10 / −5 % / +10 %, and the 20-year depletion. | AGENTS.md's rule that every number lives in data. |
| 5 | **Three towns, seeded from the map seed** in the 2–4 range and named by us (Willowbrook, Ashford, Millvale, Northgate). Commuters are a counter only and are never taxed. | Owner answers 8 and 11. |
| 6 | **Competition is demand-only.** A friendly town adds 8 % to homes demand; a hostile one takes 2 % away. Nothing moves population directly. | Owner answer 12 and the spec's "life's nicer there right now". A player can see it in the demand bar. |
| 7 | **The Region screen is the rail's R button**, with four tabs: Towns, Deals, Industry and Manager. The Industry tab lives in the Region panel rather than a separate Industry panel. | The spec names an Industry panel and a Region panel; one panel with an Industry tab keeps the rail and the phone layout unchanged. Recorded as a difference from the spec's §5 wording. |
| 8 | **The Deals tab uses ±1 and ±10 steppers at the 2× base price, capped by the 30 % rule; Sell and Hand over are shortcuts of one step.** A contract runs until the player changes it; a town's deal ends when its mood turns unfriendly. | Owner answers 14, 16 and 19. |
| 9 | **Trade is a ledger line at the midnight close.** Deals, contracts and goods sold over the edge are income; raw imports are a cost. The Budget overview got a Trade line (positive or negative) and `DayRecord.trade` is optional, so older records load untouched. | The spec asks for a trade summary in Budget; one function (`tradeNet`) quotes the day so the panel and the close can never disagree. |
| 10 | **Save version 17** holds `industry`, `trade` and `towns`. A version 16 city loads with an empty warehouse, an empty ledger and its neighbours met on the first day played. | One migration for the three new blocks, as the spec's §10 predicted. |
| 11 | **The outfall's −8 lands once**, when a sewage outfall at the map edge is first noticed, for every town. | Phase 4's carried-over "deal penalty" and owner answer 21. |
| 12 | **Assumed, owner to confirm (all in data):** the import multiplier 1.5 and export multiplier 0.9; goods sell once the warehouse is over a quarter full; shops need 2 goods a day; chain raw and goods outputs (40 / 30 / 20 / 20 and their processors); town targets 2,500–14,500 people and 4–9 % tax; a news event every 45 days for 5 days at +40 % price; a joint project offered every 60 days above score 15 and lasting 30 days; commuters 3 % of a town's people; the manager tab's 6,000 lock. | Each is a starting value with no approved number behind it. Tuning is a JSON edit, not a code change. |
| 13 | **REVIEW for the next phase:** chain cards use the existing parametric model shapes and the approved American models already in the catalogue (`us-machine-shop`, `us-freight-warehouse`), not new farm/sawmill/refinery art. The spec's §16 art list is therefore met at a stand-in level; Phase 13 owns the real models. | Phase 3's precedent: parametric art until the art phase. Recorded so nobody thinks the art is final. |

## 2026-11-18 — Industry-trade spec approved (Phase 9)

**Owner:** "Approve industry-trade as written." `industry-trade.md` is approved **as written**, which approves every
number it marks PROPOSED and closes its four open questions: **all four chains in v1** (farming, forestry, ore, oil),
**2–4 neighbour towns** as written, **relationship +15 for help and −5 to −13 for ignoring**, and **joint projects in
v1**. No game code changed with this decision; the spec's own text is untouched apart from the status lines, the
pointer notes and the answer lines under "Open questions".

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **The approval also approves the balance numbers the spec lists as PROPOSED:** deals at about 2× base price (power 30, water 4, sewage 4, garbage 2 per unit per day), reserved capacity capped at **30 %** of supply, **Tough import prices ×1.3**, ore and oil **deplete after 20 years**, shop income **−50 %** when shelves are empty. | The phase prompt's rule is that approving "as written" approves every PROPOSED answer; recording them here means no later piece has to ask again. All of them live in data, so tuning after a play-test is an edit, not a re-approval. |
| 2 | **`trade.json` is a new file and the four save blocks are new** — `industry{chains}`, `trade{balance}`, `towns[]`, `deals[]` exist nowhere in the code today. The spec now says so in §2 and §10. | The Phase 7 precedent: a spec that points at a file the code does not have sends the next piece hunting. The save version stays **16** until the first piece that actually stores one of the four blocks, then rises to **17** once. |
| 3 | **The "is the city linked?" check is already built.** `src/engine/cityLink.ts` follows roads through junctions and roundabouts to the map edge, and every map has one `road` edge connection (`map.edge.countryRoad`) beside its water ones. Phase 9 reuses it for `msg.trade.noConnection` instead of inventing a second rule. | The spec's §3 refusal and §17 test need an edge-connection answer; it exists, so the piece should read it rather than write one. |
| 4 | **The three industry chain buildings do not exist yet.** Today's industry is the three zoned types only (workshop 8 jobs, factory 40, plant 130). Fields, food plants, forests, sawmills, mines, steel works, wells and refineries are new placed cards, so the chains are new content, not a reading of what is there. | Recorded so the build order puts the cards before the goods flows, and so nobody reads "industry exists" as "chains exist". |
| 5 | **The four player strings the spec's §3 table names are not in `en.json` yet** (`msg.industry.noResource`, `msg.deals.noSpare`, `msg.trade.noConnection`, and the "Shelves are empty" post), and neither are the two feed keys' triggers. | Marked REVIEW in §18 of the spec and written with the pieces that raise them, as P-7.4 did with `msg.lock.reward`. |
| 6 | **The Phase 8 hand-overs Phase 9 inherits:** `feed-templates.json` holds `dealRequest` and `neighbourNews` marked `built: false` with keys and vars ready — Phase 9 turns them on; the left rail's **Region** button is greyed ("Arrives in a later phase") and this phase owns that screen; the approval graph starts on the first day played after Phase 8; and Phase 4's sewage outfall-at-the-map-edge complaint ("deal penalty") lands here as a relationship cost. | Each was written down in Phase 8's report as Phase 9's, so none is dropped silently. The two Phase 7 leftovers stay open and are **not** this phase's: the commute's free end paying +3, and the elite land-value band (86) needing water, a park and three services on one cell. |

## 2026-11-18 — Phase 8 built (feed, advisors, graphs, chronicle, quests)

**Owner:** *“recommended for all”* — every first option in the twenty-question list, so no approved Phase 7 number was
re-opened and nothing in `city-info-feed.md` changed. The answers are recorded row by row in
`docs/phases/phase-8.md`; this entry records only the choices the answers left to the builder.

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **Fires and stage changes are announced once, in the feed.** Their toasts are gone: a fire is a severity-2 card with **Show** on it, and a stage is a City Hall card beside the celebration card. The daily close's balance also moved from a toast to City Hall's post. The Phase 5 and Phase 6 browser cases now read the feed instead of the toast. | The owner's answer to question 2: *“the feed takes over world-event announcements so fires aren't announced twice.”* Player-action toasts (built, undone, refused, loan taken, a decree used) stay, because those answer a click rather than announcing the world. |
| 2 | **A new city starts at Chatty verbosity**, so the Guide's two starter tips are heard at the default. To the point and Quiet are one click away in the feed panel, and the level is saved. | The Guide writes exactly two tips (question 12) and both are severity 0, which To the point filters out; a tutorial nobody sees is not a tutorial. The spec does not fix a default, so this is a starting value the owner can change. |
| 3 | **`closeDay` takes the mood as an argument** (`closeDay(world, day, approval)`) instead of `budget.ts` importing `approval.ts`. | `approval.ts` already imports `taxApproval`/`taxZoneOf` from `budget.ts`, so the other direction would make a cycle between the money engine and the mood. Passing the number in keeps the import graph a tree and still writes the field in `budget.ts`. |
| 4 | **The card window is game time, not real time:** a card stays on the stack for `feed.cardMinutes` (240 game minutes ≈ the spec's 20 real seconds at the default speed). | A real-time window would drift with the speed buttons, freeze while paused, and be untestable. Game minutes are the same clock every other rule uses. |
| 5 | **Advisor lines live in the advisors panel and the ticker; their domains get separate feed templates** (`noPower`, `garbage`, `unemployment`, `commute`, `schooling`, `approvalDrop`). | The spec asks for five advisors with a mood and a one-line comment *and* for trigger templates. Emitting an advisor post for every incident as well would double every warning; one voice per incident, five voices for the summary. |
| 6 | **The left rail is Feed, Advisors, Quests and City; Region is shown greyed and disabled.** | The spec's list includes the region, which is Phase 9's screen. A dead button with a plain tooltip is honest; inventing a region panel now would be a second, unapproved feature. |
| 7 | **The Chronicle screen reads each building's own `builtDay`** for eras, residents by decade, homes by era and old-timers, so no new save field was needed. | Phase 7 left the screen unbuilt and no approved piece owned it; the request said build it from data the game already has. |
| 8 | **Save version 16 holds `feed`** (the last 100 posts, their cooldowns, the read marker and the verbosity). A version 15 city loads with an empty feed. `DayRecord.approval` stays optional, so the approval field itself needed no bump. | The owner's answer to question 4: the feed is saved. One migration for the one real new block, the Phase 6/7 precedent. |
| 9 | **Assumed, owner to confirm:** Chatty as the default; 240 game minutes per card; a 7-second ticker; old-timers after 20 years; 30-day quest seasons; the five advisor thresholds in `balance.json → advisors`; the Guide's two tips being “Welcome” and “Start with a street” (the third tip in the data is never emitted). | Each is a starting value with no approved number behind it. All live in `balance.json` or `feed-templates.json`, so tuning is a data edit. |

## 2026-11-18 — Feed spec approved by the owner

**Owner:** "Fix 1a/2a and approve, and go with 3a for the persona names" — `city-info-feed.md` is approved as
written with three answers. No game code changed with this decision.

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **Approval is added to the day record** (`DayRecord.approval`, optional) and **the save version does not change.** Population and money graphs keep reading `budget.economy.history[]`; the approval graph reads the new field. Approval itself stays derived; the record keeps only the day's closing value. | The spec asked for an approval graph but approval is not stored anywhere, so there was no history to draw. Making the field optional means an older city's history loads untouched and the graph simply starts on the first day played after Phase 8 — a version bump would have cost a migration for one drawn line. |
| 2 | **The five advisors stay five:** money, safety, health & schools, transport, utilities. Transport is not folded into growth or dropped. | The phase prompt said four; the spec says five and the owner chose the spec. Utilities and transport are the two domains a player most often cannot see going wrong (power, water, commute), so each keeps its own voice and its own numbers. |
| 3 | **The builder writes the persona names and handles in `src/data/personas.json`; the owner may rename any later without a code change.** The first set is in the spec's §19 table (June Pell, City Hall, Water & Power Board, Hal Brennan, three citizens, and the five advisors: Marta Finch, Chief Ray Alvarez, Dr. Imani Rhodes, Owen Brady, Nadia Osei). | Names are content, not code: keeping them in data means a rename is one JSON edit and no i18n or component change. Handles are original to us, as the spec's "our own wording" rule requires. |

## 2026-11-18 — Phase 7 approved by the owner

**Owner:** "Approve Phase 7" — the six Phase 7 pieces (P-7.1 to P-7.6) are accepted as built. **No game code changed
with this decision** and no Phase 7 number was re-opened; the three approved specs stay approved and tested.

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **The phase is approved as reported in `docs/PROGRESS.md`.** Nothing is committed yet; P-7.1 … P-7.6 stay in the Claude test queue and are still marked "unreviewed by Claude" until the week's test. | Approval is the owner's play-and-accept, not a code review. The commits wait for their own "yes", as AGENTS.md requires. |
| 2 | **The three carried-over items stay open and move into Phase 8's report**: the full chronicle screen (eras, residents by decade, homes by era, old-timers), the commute's free end paying +3 to any city with employment, and the elite land-value band needing water + a park + all three services on one cell. | The owner approved the phase without changing them; they are recorded so Phase 8 either owns them or proposes them, and never drops them silently. |

## 2026-11-18 — P-7.1 people, jobs and the four demand bars

**Owner:** "go — start P-7.1". The Phase 3 demand stand-in is replaced by the approved model
(`population-demand.md` §2), the numbers moved from `buildings.json → demand` to `balance.json → demand`, and the
HUD gained the four bars plus the Townsfolk panel. No approved rule was re-opened and no number in the phase file
changed; the numbers below are **new starting values the owner can tune**.

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **P-7.1 stores nothing, so there is no save version change.** Every per-building counter (residents, workers, ages, schooling, wealth) is derived from `building.residents`, `building.capacity` and the education block. | The plan's own rule is that version 15 arrives with the first piece that genuinely stores state; this piece does not, so a version 14 city loads with no migration and v15 moves to levels (P-7.3) or `progression{}` (P-7.4). |
| 2 | **The four bars and their terms are data (`balance.json → demand`):** homes 10 floor + 55 base + 6 per open job − 20 × unemployment share − 2 per tax point above the 5 % default − 15 × pollution share; shops 15 + 2 per resident-per-shop-job (cap 20) − 30 × oversupply; industry 45 + 0.5 per unemployed low-education worker (cap 40) + 0 trade; offices 10 + 0.6 per educated unemployed worker (cap 40), × (1 + the P-6.7 graduate boost), and **0 without a high school covering the city**. | The approved spec's own sentence for each bar, kept close to the old bars' numbers so the first house still appears within three days. The tax term is homes only, because the spec only gives it there. |
| 3 | **One road cell is one minute of commute** (`demand.metersPerMinute` 8 = the 8 m cell), so the approved 60 minutes is 60 cells of street. The distance is measured between the road cells the two buildings touch, not through their doors. | Without a conversion the 60-minute cap would cover a whole map and mean nothing. The test pins 59, exactly 60 and 61 minutes. |
| 4 | **Jobs are matched in passes, nearest-with-room first, best-schooled first.** A pass rebuilds the commute field from the workplaces that still have room and sends each home's remaining workers to their nearest one; passes stop when nobody can move (12 is the cap). | The single-nearest cut left 436 of 660 workers unemployed beside 1,674 open jobs in the 50-year sample — a whole street queued behind the shop that filled first. Passes bring that to 520 employed, the rest genuinely without a job of their tier inside the commute. |
| 5 | **`pollutionGrids` is memoised** on what the grids read (industry footprints, road cells and their types, trees, plants, terrain revision, rain), not on every building change. | It costs ~12 ms per call on a 64 map and the daily demand pass reads it; the 50-year test went past 280 s without finishing. The 50-year run is now 4.2 s, and the approval HUD gets the same memo. |
| 6 | **Age and schooling are read from what the game already knows:** children are a home's kindergarten and primary pupils, seniors are `population.seniorShare` (12 %) of its people, and a pupil who has started high school counts as old enough to work; a worker's credential is the highest level they finished. Wealth reads land value, so every home is modest until P-7.2. | The education model keeps school levels, not ages, and there is no ageing pass until P-7.5; deriving everything means no new save block and no counter that can drift. |
| 7 | **The education test that expected graduates alone to raise office demand now expects the approved rule** (offices 0 until a high school covers the city); the graduate boost itself is still tested. | The old assertion pinned the Phase 3 stand-in, not the approved §4 rule. Changing the test follows the rule; it does not weaken it. |
| 8 | **Travel mode share, commuters to neighbour towns, births, deaths and ageing are not built in this piece**, and the Townsfolk panel shows no mobility row rather than one full of zeros. | Traffic is Phase 11 and neighbours Phase 9; a row of zeros would claim a feature the game does not have. |

## 2026-11-18 — Phase 7 approved; the three specs' references checked

**Owner:** "treat the specs as approved, mark them approved, and start Phase 7" — `population-demand`,
`land-value` and `progression` are approved **as written**, which approves every answer they mark PROPOSED
(commute 60 minutes; homes-demand floor 10 %; unemployment −10 approval, 0.25 % of people leaving a day and a
1 % home-loss cap; bands 0–39 / 40–69 / 70–85 / 86–100; seven stages at 0 / 100 / 1,000 / 4,000 / 10,000 /
25,000 / 60,000; no land-buying in v1; Tough thresholds × 1.25; a memorial park worth 2.5 once; park cap +12;
the 32 m decoration radius). No game code changed with this decision.

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **Every spec-vs-code reference in the three specs was checked before approval. Eight were wrong or pointed at nothing yet, and are fixed in the specs.** (a) `balance.json → demand` does not exist — today's demand numbers are `buildings.json → demand` (`max`, `sandbox`, `classic`), and Phase 7 adds the new block, so the spec now says which is which. (b) `balance.json → landValue` does not exist either — Phase 7 creates it; the numbers that already exist are each park card's own value, `balance.json → parks.landValueCap` (12), `parks.memorialBonus` (2.5) and `deathcare.landValue` (−5 / +5). (c) `stats.history[]` never existed — the daily graph record is `budget.economy.history[]` (P-5.7, one record per close, kept `budget.json → history.days` = 365). (d) `msg.lock.reward` is not in `en.json` — marked as a new string to add with P-7.4. (e) `progression.json` is a new file in `src/data` — marked as new. (f) `unlock{population\|stage\|reward}` is not a field — every card, road type and policy carries `unlockResidents`, which stays the only gate, and `unlockReward` is new. (g) The 32 m tree and field radius was credited to `parks.md` §2 — it is `balance.json → parks.decorRadiusMeters` (P-6.9 #3), and "cover nobody" is `parks.md` §19's empty "Serves" column. (h) The memorial-park line cited an owner confirmation of "2.5, not 7.5" made "in chat" that is not recorded anywhere — the real record is DECISIONS 2026-11-18 — P-6.9 #4, "a memorial park gives 2.5, not a park's 5". | A spec that points at a file or field the code does not have sends the next piece hunting. Every corrected pointer now names a real path, or says plainly that the thing arrives with Phase 7. |
| 2 | **Five more pointers were made precise rather than corrected:** `parks.landValueCap` → `balance.json → parks.landValueCap`; "one law for who a park helps" → DECISIONS 2026-11-17 — P-6.4 crime #3; "P-6.9 left approval out" → P-6.9 #8; `roadDistances` → `src/engine/services.ts → roadDistances`; and the card gates' range in `progression.md` now reads 0–6,000 services, 0–10,000 roads and zones, 0–2,000 policies, across the six panels that actually grey a card. | The same "point at the real place" rule, for references that existed but left the reader guessing. |
| 3 | **No number and no rule changed in this check.** The only additions are two REVIEW lines: `land-value.md` §6's "Prices are rising in {district}" cannot name a district before Phase 13, so Phase 7 posts it without one; `population-demand.md` §10's "kept 365 days, then weekly" is not built and the 365-day cap stays as P-5.7 set it. | Correcting a pointer must not quietly rewrite an approved rule; the two doubts are visible in the specs for the owner to answer. |
| 4 | **Phase 7 is proposed as six pieces, P-7.1 to P-7.6** (the agent's proposal — the owner approved the *specs*, not this split), one per session, in the order in `docs/phases/phase-7.md`: people and the bars, the land-value grid, levels and decline, stages and unlocks, chronicle and approval, then the phase finish. | Same shape as Phase 5 and Phase 6: a piece is small enough to play and test in one session, and the shared rules land before the screens that show them. |
| 5 | **Save version 15 arrives with the first piece that genuinely stores new state** (per-building counters or a level), and `progression{stage, unlocked[], rewards[]}` is added inside that same block later in the phase, so there is one migration from 14, not two. The migration seeds `unlocked[]` from the loading city's population. | The Phase 6 precedent (one bump per real change, fields added inside a block afterwards) keeps the migration chain short and the "old saves still load" test cheap. |
| 6 | **Stages stay milestones, not a second lock.** Every panel asks "is it in `unlocked[]`?", and `unlocked[]` is seeded from what the city could already build, so nothing the owner can build today disappears on load. | `progression.md`'s own conflict note; approving the stage table must move nothing the player already has. |

## 2026-11-18 — Services panel UI brought in line with Buildings

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **The Services panel is now a wide bar docked above the toolbar**, like Homes / Shops / Offices / Industry and Utilities, and every service card carries a thumbnail baked from the game's own procedural service art. | The owner asked for the "toolbar UI issue in the service tab" to look the same as the Buildings fix. No game rule, price, save or undo behaviour changed. |
| 2 | **Service tabs gained the same plain glyphs as the Buildings category chips**, drawn from our own shapes; no hotkey chip because a service tab is not a hotkey. | Visual parity without inventing shortcuts that do not exist. |
| 3 | **While "Fill an area" is armed the card strip, coverage line and placed list fold away**, leaving the header, the button and the live line. | The wider, taller panel covered the map point where the 4×4 drag ends; the Phase 6 area-generator browser case failed until the panel folded, exactly as the Road panel folds for the roundabout tool. |

## 2026-11-18 — P-6.9 parks, land value and the area generator

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **The eleven park items stay ordinary service cards**; walking reach, capacity and crowding come from the shared solve unchanged. | `parks.md` §2 asks for exactly the coverage the solve already does, and P-6.7/P-6.8 already proved the farthest-first rule. No second coverage model to keep in step. |
| 2 | **Land value is a derived per-building number** (`parkLandValue`), capped at **12** (PROPOSED), because the grid arrives with Phase 7. A park adds its card value to every home it covers; the cap stops park spam (`parks.md` §8). | The pattern P-6.6/P-6.7/P-6.8 used. Nothing is stored, so Phase 7 can read the function and later own the grid without a migration. |
| 3 | **Trees and fields add their own card value within 32 m** and cover nobody (`decoration-surfaces.md` §2's radius). | The §19 table gives them a land value and no places; this keeps field and tree placement meaningful without inventing coverage they do not have. |
| 4 | **A memorial park gives 2.5, not a park's 5** (owner decision 2026-11-18) and keeps its +5 from `deathcareLandValue`. **Phase 7 must not credit the +5 twice.** | Smaller than a real park, as the owner asked, and one effect instead of two when the grid arrives. |
| 5 | **The generator fills whole 2×2 blocks** of the drawn area, each a Park card, as one charge and one undo step; a drawn area smaller than 2×2 is refused with `msg.parks.tooSmall`. | `parks.md` §2/§3 gives the words and the size; whole blocks keep every park a legal card footprint, and one command keeps the stroke one undo step. An odd row or column of the drawn area stays empty — noted as a limit. |
| 6 | **The generator is a drag tool of its own** (`PARK_AREA_TOOL`), armed by a **Fill an area** button in the parks tab, and added to the 3D scene's stroke list. | The zone brush's machinery is the only drag system we have; the scene's hard-coded tool list had to learn the new tool or the drag never started (found by the browser case). |
| 7 | **A single click with the generator armed says “That area is too small for a park.”** and a click fired by a drag's release is swallowed. | The browser fires a click after every drag; without swallowing it, the click re-planned a 1×1 area and overwrote the real toast. |
| 8 | **Parks do not affect approval yet.** | `parks.md` §7 lists approval through land value, but approval is derived from its own inputs and the land-value grid is Phase 7's; adding a park approval term now would duplicate a number Phase 7 will own. Recorded here as a deliberate gap. |
| 9 | **Save stays at version 14.** | Parks are ordinary service records; the land-value bonus is derived. Nothing new to store, so no migration. |

## 2026-11-18 — P-6.8 deathcare, plots and the memorial park

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **Deaths are a share of the residents a year** (`balance.json → deathcare.deathsPerYear`, **0.8 % — approved by the owner 2026-11-18**, close to real-world rates) with a fractional carry between days. About one burial every 15 game days in a 3,000-person town (≈30 real minutes at ×1, ≈8 at ×4), visible without being constant. **If cemeteries rarely fill, tune their capacity later — do not inflate deaths to force it.** | `deathcare.md` §2 names a `population.deathRate` that does not exist in the data; the share lives with the other balance numbers and the carry is what lets a 1,200-person town see a burial at all. |
| 2 | **A cemetery spends its card's 3,000 plots; a crematorium reads its 40 as bodies a day.** Collection checks reach, road, power and water, but not the people-counting capacity. | The shared solve counts people, and a home of 4,000 residents would never fit in a 40-place building. The card's `capacityUnit` already says `perDay`; this reads it honestly. |
| 3 | **Three uncollected days cost 15 happiness as a derived approval complaint** (`approval.deathcare`), never a stored number. | `deathcare.md` §2 and `approval.md` §19; a complaint is the one thing the mood already knows how to show and to explain. |
| 4 | **A full cemetery stops accepting but keeps standing; a player closes it from the inspector.** A closed cemetery keeps its upkeep and stops collecting. | `deathcare.md` §20 (Open → Full → Closed). Closing is a setting like the switch, so it is not an undo step; the upkeep stays because a memorial park is still maintained. |
| 5 | **The flat-ground refusal is the cemetery card's own** (`maxSlopePercent: 8` plus a new `slopeMessageKey: msg.deathcare.flat`). | The number was already in the services data from P-6.1; the placement path needed one optional key instead of a special case for one service. |
| 6 | **Land value is a derived sum** (−5 per working cemetery, +5 per memorial park) and does not touch approval. | `deathcare.md` §7 asks for it, but there is no land-value grid before Phase 7; the function is ready for that grid and nothing stores it. |
| 7 | **There is no Deathcare layer.** | `map-layers.md` lists 19 layers and none is deathcare; the inspector's plots line and the approval complaint are the feedback. Adding a layer would have contradicted the approved layer list. |
| 8 | **A memorial park counts as a park from P-6.9** (owner decision 2026-11-18): a closed cemetery is a park with a **smaller** bonus than a real park, and it keeps its **+5** land value. **Phase 7 note: land value must not be credited twice** — the closed cemetery's +5 and the parks coverage bonus are one effect, not two. | 
| 9 | **Save version 14**: `deathcare: { waiting[], carried }`, with plots and the park flag inside the existing service records. | Bodies are simulation state and must survive a reload; plots belong to the building, so the services block already carries them. A version 13 city loads with nobody waiting. |

## 2026-11-18 — P-6.7 follow-up: the term pace the owner approved

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **A school term is 30 game days and a university course 60** (`balance.json → education.levels[].termDays`), replacing the PROPOSED 365/730. Tough still ×1.5 (45 / 90). | Owner decision 2026-11-18: one game day is two real minutes (30 s at ×4), so a 365-day term was a 12-hour wait and nobody would ever see a graduation. Thirty days is under an hour at ×4, and four levels still take a while. Written into `education.md` §2 as approved. |
| 2 | **`pupilShare` 0.5 is approved as written**, not just PROPOSED. | Owner decision 2026-11-18: it is a game number and the §19 capacities and the tests are tuned around it. |

## 2026-11-18 — P-6.7 education, terms and the Education layer

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **The numbers live in `balance.json → education`**, not a new data file. | `education.md` §2 leaves the term lengths open (PROPOSED) and the other two per-day engines (`health`, `fire`) keep their numbers there; one place for balance numbers, as AGENTS.md asks. |
| 2 | **Half of every home's people are pupils** (`pupilShare` 0.5, PROPOSED), and every pupil starts at kindergarten. | The spec gives a share of no kind. Starting all pupils at kindergarten is the literal reading of §4 ("no skipping levels"), so a high school alone produces no high-school pupils — which is the exploit §8 wants to avoid. |
| 3 | **Each level runs the shared coverage solve with its own pupils as the “people”.** `serviceCoverage` gained one optional `places` input for this; schools stay foot reach, the library and university stay road reach. | The phase's rule is to reuse the farthest-first solve rather than write a second one; passing pupils in keeps capacity, funding, supply, parking and equip identical to every other service. |
| 4 | **A term is 30 days (60 for university) and a whole cohort moves together.** The lengths were PROPOSED in the spec and the owner approved these shorter ones on 2026-11-18 (365/730 made a graduation invisible in a session). Counts, not children, is enough for an aggregate model and makes every rule testable in milliseconds; a mixed cohort that joins a level already in progress shares its progress, which is the one simplification. |
| 5 | **Tough lengthens the term ×1.5; a library covering the home speeds it ×1.1.** | §9 and §21. Speed multiplies the days credited, so the library is a real head start without a second progress bar. |
| 6 | **Graduates (university finished) feed office demand and a derived approval lift**, both read from `graduates ÷ (population × 0.25)` and both capped. | §2 and §7. They are read, never stored: approval stays derived and `demandFor` keeps the Phase 3 shape for Phase 7 to replace. Land value (+) waits for Phase 7's grid. |
| 7 | **The university's 6,000-resident lock is the card's existing `unlockResidents`.** | `planServicePlacement` already refuses with `msg.lock.population`; adding a second lock would have split the one unlock rule. |
| 8 | **Save version 13**: `education: { buildings[] }` with `at[4]`, `progress[4]` and `graduated`; a version 12 city loads with nobody enrolled. | Pupils are simulation state (never undo steps) and belong in the file. The migration is a `null`, the honest reading of a town whose schools were never simulated. |

## 2026-11-18 — P-6.6 illness, treatment and the Health layer

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **Sickness is a share of a building's people** (target = people × share), capped at 25 %, and it walks towards that target over days rather than jumping. | `health.md` §2 gives rates, not counts; a share makes a tower and a cottage age alike while differing in people, and the slow walk is what makes a clinic worth building before a street is empty. |
| 2 | **The numbers live in `balance.json → health`** and the smog and dirty-water inputs come from the Phase 4 pollution grids at the building's centre. | `health.md` §2 names that file, and the grids already carry the smog threshold the air layer uses; one law for what “in smog” means. |
| 3 | *(To be replaced: see 2026-12-28, "Health cover lowers illness".)* **Treatment is coverage, not a cure**: a covered building keeps its people and its sick count falls back towards the target; it is the seven *uncovered* days that cost a tenth of them, once, then the counter resets. | `health.md` §2 and §20; it gives the player one thing to fix (cover the street) instead of a hidden timer. |
| 4 | **Approval reads each building's own sick share**, charged up to −8 when a quarter of its people are ill. | The spec gives the component and not the number (PROPOSED); reading the door matches crime, so a sick street and a healthy one feel different. |
| 5 | **Illness steps once a game day**, in one shared `advanceHealth` used by the clock and the test hook. | The coverage solve is the expensive part, a day is the spec's own unit, and sharing the path is what makes the leaving alert always accompany the drop (found while testing). |
| 6 | **A clinic's `capacityUnit: 'perDay'` is read as people covered today**, like every other service card. | The shared solve counts people; inventing a second capacity currency for health would have split the one coverage law. Flagged for Claude in the review note. |
| 7 | **The queue line is one alert at 95 % load**, not a post per building per day. | `health.md` §6 asks for the post; one alert keeps the toast honest and readable. |
| 8 | **Save version 12** keeps the sick and their uncovered days per building; a version 11 city loads with nobody ill. | Illness is simulation state, so it belongs in the file; the migration is a `null`, because nobody was ever counted before. |

## 2026-11-18 — P-6.5 fire, engines and the Firefighters layer

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **The fire numbers live in `balance.json → fire`**, not a data file of their own. | `fire.md` §2 names that file, and the AGENTS rule says balance numbers go there; crime's own file stays as it is. |
| 2 | **A ruin removes the building and leaves a scorched record** (footprint + day + name); the lot and its zone stay free to grow again. | `fire.md` §20 wants residents gone and the lot cleared; Phase 7 can give ruins a lifetime without re-deriving anything. The renderer draws the footprint as a burnt pad with two broken walls. |
| 3 | **Engine response is read from each station's own reach and roads**, not from the coverage solve's `coveredBy`. | A burning building has no people left, so it is not a "place" the solve can cover — the station's reach plus `roadDistances` is the honest source, and the road-time rule stays in one place. |
| 4 | **Water for hydrants is the Phase 4 network's answer**: no tower at all means nobody has water, so the douse doubles. | Water coverage is city-wide once one tower exists; the rule is tested through `douseMinutesFor` instead of a contrived street of dry houses. |
| 5 | **Fire time burns in slices of at most the douse length (15 minutes).** | Found while playing: one long jump (a whole day in a test, a paused tab) ruined buildings the engines would have saved. Slices keep the order of arrival, douse and ruin correct. |
| 6 | **The fire-safety policy is read in the risk roll** (`policies.json → effects.fireRisk`, −30 %). | The decree already promised it; leaving it unread would have been a silent lie. |
| 7 | **A fire is announced as a toast with one action (Show), not a feed panel.** | The game has no feed yet; the toast reuses the Home button's flying camera through a new `focus` prop, so Show really goes there. Phase 10's disasters can grow the same alert. |
| 8 | **`fire.abandonedRisk` stays unbuilt** until Phase 7 gives buildings an abandoned state. | Same "Not built yet" rule as the crime data's abandoned weight. |
| 9 | **Save version 11** keeps `fires` and `ruins` in one block; a version 10 save loads with nothing burning. | A fire is an event, so its state is a list of records, not a building flag: nothing else in a save changes. |

## 2026-11-17 — P-6.4 crime, the police's reach and the Police layer

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **Crime has its own module and data file** (`src/engine/crime.ts`, `src/data/crime.json`), not a section of `services.ts`. | It owns a grid, a daily clock and a save block of its own, and `services.ts` is already the shared coverage engine every service reads. The phase plan's row is updated to match. |
| 2 | **Abandoned buildings are not a crime source yet.** The weight sits in `crime.json` marked unbuilt. | `police.md` §2 lists them, but a building cannot be abandoned until Phase 7 gives it that state; the P-5.3/P-5.6 "Not built yet" precedent keeps the number in data instead of inventing a rule now. |
| 3 | **Land value is read from parks coverage**: a place a park covers gains less crime. | There is no land-value grid until Phase 7, and the parks' own `landValue` numbers already exist; using the shared solve means one law for who a park helps. |
| 4 | **Crime moves on the daily tick by at most `risePerDay` (15, i.e. 100 ÷ 7) or `fallPerDay` (9).** | That is exactly `police.md` §4's "rises over 7 days, not instantly" without a second timer, and a cut police budget slows the fall as well. |
| 5 | **Tough multiplies the crime target × 1.3, not the step.** | §9 says crime *grows* faster in Tough; a higher target is where a Tough city settles, and the step limit keeps the pace readable. |
| 6 | **Approval samples the grid at each building's door** and charges a straight line to −10. | `approval.md` §19 gives the range, not the shape; sampling per building is what makes a rough street and a safe one feel different, and the existing gripe list carries the sentence. |
| 7 | **The crime layer's button opens Services on its police tab, and `layers.json` gained `buildTab`/`buildLabelKey`.** | The layer has to say what it wants built ("Build police…"), and the utilities' generic "Build a utility" would have sent the player to the wrong panel. |
| 8 | **A police station still being built holds no crime down.** | The shared solve treats an unfinished building as covering nobody; a station that has not opened cannot patrol. |
| 9 | **Save version 10** stores the grid as `{res, cells[]}` whole numbers; a version 9 save loads with none. | 128 × 128 is 16,384 small integers — the honest shape for a coarse grid, and the migration needs no per-cell work. |

## 2026-11-17 — P-6.3 extensions, parking and the inspector

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **An extension costs 40 % of the card's own price and adds 20 % to its upkeep, per step; both are data.** | No approved spec gives an extension a price (`services.md` §2 only says `+upkeep`), and a flat price for everything would make extending a park cost as much as extending a hospital. `services.json → rules.equip.steps` holds `costPercent` and `upkeepPercent`, so the owner can tune them after playing. |
| 2 | **Parking goes live in the coverage solve.** Spaces = the plot's tiles × 3, needs = one per member of staff; a shortfall cuts the reach by the data file's 10 %. | The rule and its 10 % were already data (P-6.1 decision #6) but nothing applied them, and the P-6.3 inspector would then print a cut the game did not make. This changes the reach of the three biggest buildings (hospital, university, police HQ), which the review note flags for Claude. |
| 3 | **Visitor cars are not counted yet; parking is staff-only today.** | They arrive with Phase 11's traffic; a visitor number without traffic would be invented. The data file's note says so. |
| 4 | **The third extension is a disabled button reading "This building is fully equipped."** | The refusal is visible before the click instead of only after it, while the engine still refuses with `msg.services.maxEquip` for any caller. |
| 5 | **The inspector is a panel in the same stack as every other panel**, replacing the Services panel while it is open; Esc returns to the Services panel. | One Esc order, one place panels live, and no second overlay to keep in front of the toolbar on a phone. |
| 6 | **The inspect tool has no hotkey.** | Every free letter is taken and the panel's own button is one click away; adding a key here would collide with a later phase's tool. |
| 7 | **A service building's extension is recorded on the existing `equipLevel` field, so the save stays version 9.** | P-6.2 already stores the level; this piece only starts moving it, and the undo record keeps money and level together without a new migration. |

## 2026-11-17 — P-6.2 placing service buildings, the panel, the switch and the save

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **A service building is a world record in `world.services`**, placed and bulldozed by their own commands, with the same money path, one undo step and the utilities' refund rule (everything back the day it was built, half after). | One model for every build tool: the player learns the utilities' behaviour once. Save version 9 stores the records; the cells come back on load. |
| 2 | **Power and water for a service building are the simple rule**: a running plant of that category covers the building's centre, or a pylon line runs beside it. | The utility solver's demand is typed on `BuildingRecord`, so making service buildings demand nodes means touching `solveKind`. This ships the rule the specs ask for without rewriting Phase 4's solver; the honest full join is a follow-up. Recorded as the first cut in the review note. |
| 3 | **The five Phase 6 funding rows are live** (`built: true`): a police, fire, health, education or parks budget can be cut before its first building stands, and its charge is 0 until then. Deathcare still has no row (P-6.8). | Phase 5's `built: false` was a stopgap for "the service's own buildings do not exist yet". They exist now, so the panel and the grumble rule follow the spec instead of a placeholder. |
| 4 | **The kill switch is a setting, not an undo step.** Switching a building off removes its coverage and its upkeep at once; the last building of a service warns in a toast. | The specs list "switch off" beside funding and tax rates, not beside building actions; a player who cuts a service to save money expects it to stay cut, not to be undone with the next Ctrl+Z. |
| 5 | **The Parks bottom-bar button opens the Services panel on its parks tab**, not a panel of its own. | Parks are one of the six services and share the same rules; one panel with six tabs is what the plan and the owner's "Services (C)" ask for. |
| 6 | **Service buildings are drawn as our own boxes** in one merged mesh (a park pad with a path and two trees, a cemetery with stones, a block with a belfry / cross / tower / red door). | Phase 13 brings the catalogue models. The shapes say which service a building is from the camera's height, and the mesh is one draw call like the utilities. |

## 2026-11-17 — P-6.1 how service coverage is worked out

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **Service buildings are records handed to the engine (`ServiceRecord[]`), not world state yet.** | P-6.1 is rules and data only; handing the records in keeps save version at 8. P-6.2 puts them in `world.services` with the 8 → 9 migration and passes them where this piece takes a list. |
| 2 | **Reach is measured along the road network from the road cells beside the building**, one cell at a time, and stops at the reach; a straight line only for `radius` cards. | `services.md` §19 gives three modes and §12 asks for a road pass. The vehicles cannot start inside the building's plot, so the search starts on the street (my first cut started on the footprint and found nothing — the tests now cover a cut street). |
| 3 | **Drive *time* is road *distance* until Phase 11.** | Traffic is Phase 11's system; a distance proxy is honest, testable now, and the reach numbers are metres in every spec. The change is one function when traffic lands. |
| 4 | **"The farthest lose coverage first" is implemented as "serve the nearest first".** | The spec says who loses, not the loop order. Serving farthest-first admitted the edge of the reach and dropped the nearest people — the §17 case caught it. A place that does not fit is skipped, not a stop, exactly as the utility solver treats a shortfall. |
| 5 | **Every service's demand is residents plus jobs today.** | Pupils (P-6.7), patients (P-6.6) and plots (P-6.8) need their own models; counting people keeps one honest number per service until then. |
| 6 | **Equip is two steps (reach +9 %/+18 %, capacity +15 %/+30 %), parking costs 10 % of reach, and each building's staff and size are PROPOSED.** | None of these are in the approved tables. They are data in `services.json` so the owner can tune them after playing, and the tests read the data rather than literals. |
| 7 | **Power and water arrive as a `supplied` callback; `serviceEffects()` returns zeroes for now.** | Service buildings join the utility solve in P-6.2, and crime/sickness/land value belong to P-6.4, P-6.6 and P-6.9. The seams and their tests exist so approval is not re-plumbed later. |
| 8 | **Cemeteries and crematoria are fully funded until P-6.8** adds the deathcare row to the budget's funding list. | Phase 5 built seven funding rows; `budget-taxes` §2 does list deathcare, so the row comes with the piece that gives it something to fund, and that piece updates the funding panel's row-count test. |

## 2026-11-17 — Phase 6 approved; how it is split and built

**Owner:** "approve phase 6" — all eight Phase 6 specs approved as written and signed in one go.

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **Every Phase 6 service building and every shared number lives in one `services.json`, solved by one `services.ts`.** | The eight specs already inherit their rules from `services.md`, so seven modules would copy one coverage solver seven times. One data file also means the funding rows, the panel and the layers all read the same table (the Phase 4 utility table is the precedent). |
| 2 | **Coverage is solved farthest-first, exactly like the utility solver, and a building needs road, power and water to operate.** | `services.md` §2 puts both rules in the shared spec; reusing the Phase 4 shape keeps one mental model for the player ("the edge of the circle loses first") across plants and services. |
| 3 | **The phase is ten pieces (P-6.1 to P-6.10), one per session, in the order in `docs/phases/phase-6.md`.** | The specs are six services plus a shared engine; doing them at once would be a single unreviewable session. The shared rules land first so each service piece is small. |
| 4 | **Save version 9 arrives with P-6.2**, the first piece that actually stores service state (equip level, switched off, plots, grids). | P-6.1 is rules and data only, so it needs no file change. One migration per real change keeps the chain short. |
| 5 | **Fire spread over a whole city and the disaster Fire tool stay in Phase 10.** Phase 6 builds the daily risk roll, the burning state, engines by road time, the extinguish and the ruin. | `fire.md` is explicitly "Phase 6 (service), 10 (spread)"; the disasters spec owns the tool, the storms and the ruin cleanup. |
| 6 | **The inspector is a Phase 6 slice that shows service numbers only.** | Phase 3's approval postponed the Phase 8 inspector; this phase's goal and the owner's prompt ask for "the inspector that explains one building's numbers", so the slice is limited to jobs, served, reach, load, parking, cost, upkeep and badges — no Phase 8 content. |
| 7 | **Equip is per building and lives in the save; the third equip is refused with `msg.services.maxEquip`.** | `services.md` §2 and §21 give one or two extensions and §17 tests the refusal; storing the level beside `switchedOff` keeps both on the building's own record. |
| 8 | **Crime, sickness and land value join approval as real components, with their caps from the specs.** | P-5.4 left them at 0 on purpose ("their phases own the data"). This is that phase, so the placeholders are replaced rather than left beside the new numbers. |

## 2026-11-17 — Phase 5 approved by the owner

**Owner:** "approve phase 5" — after playing the build, with P-5.8 committed (`4c155d0` code and tests, `cf7330b`
docs).

- The phase is approved as built: the money engine and daily close, the four tax sliders, service funding,
  approval and happiness, loans and credit, policies and decrees, the budget panel with its charts, and the
  failure ladder with the 50-year balance test.
- The four Phase 5 specs stay marked **tested** in `docs/specs/README.md`.
- **Nothing is reviewed by Claude yet**; every Phase 5 piece is in `docs/reviews/CLAUDE_TEST_QUEUE.md` for the
  week's test pass.
- Open points the owner has not answered are carried forward rather than closed: the phone Approval stat, the
  approval base and noise feel, "debt/income > 3" as years or days, the greyed policy rows, the bank on the
  Overview, a red treasury in the top bar, and the 50-year finding that a built-out small city banks far more
  money than it can spend.
- **Phase 6 (Services) is next, and none of its eight specs is approved yet** — they are all drafts, so no Phase 6
  code is written until the owner approves them.

## 2026-11-17 — P-5.8 how the failure ladder behaves

The owner's 2026-11-17 decision (below, "two warnings, then the existing takeover") is now built.

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **The ladder lives in `src/engine/ladder.ts`, and the build check reads it from there.** | `roads.ts` and `utilities.ts` must ask the ladder before they charge, and `budget.ts` already imports `roads.ts`; a separate module keeps the import graph a tree (no cycle between the money engine and the road planner). |
| 2 | **A refused build returns `msg.money.inTheRed` in place of `msg.money.notEnough`, inside the plan.** | The refusal has to happen before a command exists, or a refused build could still charge. One function (`buildRefusal`) decides, so every tool refuses with the same line and the hover pill already says it. |
| 3 | **A cost of zero is never refused by the ladder.** | Dragging over a road that is already there, a free Sandbox action and a bulldoze refund are not "new builds"; refusing them would break undo and the no-op drag. |
| 4 | **The ladder counts consecutive red closes, and warning 2 lands on the tenth.** | `secondWarningDays` is 10 and the first red close is day 1, so "still below zero after 10 days" is the tenth close. The engine test pins it; if the owner means the eleventh, it is a one-line change in `advanceWarning`. |
| 5 | **The second warning's −3 approval is a flat component, not a gripe line.** | Same shape as a policy bonus (P-5.6): it is a state of the city, not a complaint with a system behind it, so `approvalBreakdown()`'s top three gripes stay real. It lifts by itself on the recovery close because it reads the budget's stage. |
| 6 | **The credit step is skipped when the bank already docked the rating that day.** | P-5.5's rule is one step a day at most; a missed payment and the ladder's own step are two reasons for one bad day. City hall yields to the bank. |
| 7 | **Recovery happens on the close, not on the purchase that brings the money back.** | The decision says "a close back at 0 or above clears both"; a loan taken at noon stops the bleeding but the block lifts at midnight with the books. The panel banner is the only thing that disappears then, so nothing surprising moves. |
| 8 | **The takeover months are data in `modes.json` (`failureMonths`: 12 Classic, 6 Tough, null Sandbox) and nothing reads them yet.** | `game-modes.md` gives the numbers and the prompt requires them to be data, but the ending (12/6 months of low approval) belongs to Phase 12/14. Holding them now keeps money free of literals and gives that phase one place to read. |
| 9 | **The 50-year test's ranges live in `balance.json → simulation`.** | AGENTS.md says balance numbers live in the data file; the sample's map size, years, and money / population / demand bounds are tuning, not code. The money ceiling is 1e9 (a runaway detector); the observed behaviour is recorded in `p-5.8-for-claude-review.md` as a balance finding. |
| 10 | **Save version stays 8.** | `warning` and `warningDays` were written into `economy` by the 7 → 8 migration in P-5.1; this piece only starts moving them. An old or junk stage loads as `'none'`, and a cleared ladder loads with no days. |

## 2026-11-17 — P-5.7 how the budget panel, its history and its charts work

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **The panel has exactly four tabs — Overview, Taxes, Funding, Policies — and the bank is a block on the Overview.** | `budget-taxes` §5 lists four sections and `phase-5.md` names the same four; the P-5.5 Loans tab would have made five. Every loan control and test id is unchanged, so nothing was lost in the move. |
| 2 | **Every Overview figure comes from `budgetOverview()`**, which calls `collectTaxes`, `payUpkeep`, `policiesDailyCost` and `paymentOf`. | §5 asks for the same money the close pays; a second formula in the panel is how a screen starts lying a day later. |
| 3 | **The panel's net includes the loan payment; `closeDay().net` and the posted balance do not.** | The toast is P-5.5 behaviour and changing it silently would rewrite an approved piece; the panel has to show what really leaves the treasury, or the chart would disagree with the balance it draws. Both figures are named in the code. |
| 4 | **The history is one record per close, in `budget.economy.history`, trimmed to `budget.json → history.days` (365).** | §10 asks for `history[]` in the budget block. One record a day is the smallest thing that draws both charts; the cap keeps the save small (a year of four numbers) and the load cheap. |
| 5 | **A month is 30 days counted from day 1, and the chart keeps the last 12.** | §2 says "12-month history" and the game has no calendar beyond its 365-day year, so fixed blocks are the honest reading. `daysPerMonth` and `months` are data, so the owner can change the rhythm later. |
| 6 | **The charts are inline SVG in our own colours (green in, red out), with a native `<title>` per point.** | No chart library, no asset and no network request — the spec's art rule and the 60 fps bar both favour drawing two polylines ourselves. A browser tooltip is enough for exact numbers; a custom popover is not asked for. |
| 7 | **Before seven closed days the chart says "N of 7 so far" rather than drawing an empty box**; before a month closes the year chart says so too. | §2 says the chart appears "after a week". An empty axis reads as broken; a sentence tells the player the game is still counting. |
| 8 | **The budget panel gets a max height and scrolls, with its header and tabs sticky.** | With the summary and charts the panel no longer fitted a laptop or a phone and pushed its own Close button off the top (found in the browser test: "outside of the viewport"). A player could not have closed it. |
| 9 | **Save version stays 8; the history loads empty from an older file and junk records are dropped.** | Same chain as P-5.5 and P-5.6: the 7 → 8 migration already creates `economy`, and a v8 save written before this piece simply has no days to draw. |

## 2026-11-17 — P-5.6 how policies and decrees behave

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **Only the effects whose systems exist today are wired: approval, tax points and garbage.** The other six rows carry `built: false` and a `laterKey` note, and cannot be switched on. | The spec's §19 gives every row an effect in a system that arrives in Phase 6, 7 or 11. Turning a switch on and changing nothing is a broken promise on the player's screen; this is the P-5.3 "Not built yet" precedent, and the numbers stay in the data for the day their system lands. |
| 2 | **A policy's daily cost is charged at the midnight close, inside the day's expenses; a decree is paid once when it is used.** Neither is an undo step. | `policies.md` §2 charges policies daily, and §11 says toggles are settings and decrees cannot be taken back. Adding the cost to `expenses` also means the forecast and P-5.7's charts read the right total without a second formula. |
| 3 | **A decree's one day ends at that day's close** (`active[]` is emptied at the close), and its 30-day cooldown counts from the day it was used. | §20's Ready ─▶ Active (1 day) ─▶ Cooldown (30 days) ─▶ Ready. Used on day 1, it is refused on day 30 and ready on day 31 — the piece's own test. |
| 4 | **A running decree's approval is a flat bonus, not a complaint line.** | Refusal and praise are different things: the gripe list only ever shows negatives, so a +4 mood cannot live there. It is added to every building's happiness, so the HUD number and the per-building tooltip always agree. |
| 5 | **A Tax Holiday's 4 points are money only; they do not move the approval tax curve.** | The decree already carries its own +6 approval (§19). Feeding the shifted rate into the curve as well would charge the same day's mood twice. |
| 6 | **Recycling scales what each building puts out, not the landfill's capacity.** | The spec says "garbage −25 %"; cutting it at the source makes the landfill last longer *and* frees collection capacity, which is what a recycling programme does. `solveGarbage` reads the same share for production and for each building's need, so the two can never disagree. |
| 7 | **The conflict check is data-driven and takes any id, not only policy ids.** | §3's example is a high-rise ban against high-density zoning — a zone, not a policy. `conflictsAmong(ids)` reports a pair whenever both ids are present, so Phase 7 can pass zone-density state in; `policyConflicts` (the live check) is asserted empty today so no false warning can appear. |
| 8 | **District policies are in the data but not in the panel**, which says districts arrive later. | The prompt's rule: district rows hidden until Phase 7. Their numbers are kept, so Phase 7 only has to unhide them. |
| 9 | **The policy block lives in `budget.economy.policies` and save version stays 8.** | Same reasoning as P-5.5: the 7 → 8 migration already builds `economy`, a v8 save written before this piece loads with no policies, and no new version means no new migration chain. Unknown ids are dropped on load (§15) rather than kept as rules nothing can run. |
| 10 | **Sandbox has no Policies tab.** | §9: Sandbox is free and unpoliced. Hiding the tab is the same rule as the Loans tab, and `policiesDailyCost` returns 0 there so nothing can be charged through a path that forgot the check. |

## 2026-11-17 — P-5.5 how loans and the credit rating behave

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **A loan's `remaining` is amount plus flat interest, and the daily payment is `remaining ÷ daysLeft`.** | Both numbers the spec states come out exactly: the payment is `(amount × (1+interest)) ÷ term` on day one, and the last payment is whatever is left, so a loan can never be left with a stray coin. Interest already paid is tracked per payment for the panel. |
| 2 | **Early payoff charges the principal still owed plus the 2 % fee; the interest not yet charged is what the player saves.** | `loans-credit` §2 promises "shows interest saved", which is only true if settling stops the remaining interest. Interest is spread evenly over the term, so the share saved is `interest × daysLeft ÷ termDays`. |
| 3 | **The rating rises one step after 30 days of on-time payments and falls one step on the first close that ends in the red, at most one step per day.** | §19 and §8 give the direction and the 30-day exploit guard but not the fall rate; one step per day keeps a single bad afternoon from emptying the ladder, and the miss counter still records every miss. |
| 4 | **"Debt over income 3" is read as three years of tax income (365 days × the day's income).** | Measured per day, a 25,000 starter loan would be "reckless" for the first weeks of every city and the ladder would bottom out before the player could grow. Three years of income is the smallest reading that still punishes runaway borrowing (a 1,000,000 bond against a small city's tax base). |
| 5 | **A missed payment is a close that ends below zero with a loan open; the payment is taken anyway and the shortfall goes to `arrears`, cleared on the first close in the black.** | §4 and the lifecycle say the payment is taken and the miss counted; the arrears figure is what the ladder (P-5.8) and the panel will read. |
| 6 | **Taking a loan is one undo step, refused once the treasury has fallen below what it held after the loan.** | §11 asks for "undoable the same game hour if no money was spent since"; the treasury is the game's own record of spending, so no extra flag is needed and nothing has to be saved. |
| 7 | **The live loans and the rating live in `budget.economy` (`loans`, `credit`), and save version stays 8.** | The phase plan says the economy block carries them; no version bump is needed because the 7 → 8 migration already builds that block, and a v8 save written before this piece loads with an empty list and the starting rating. The old top-level `loans: []` in the save shape is kept as an empty legacy field so older files still pass the shape check. |
| 8 | **The Bank tab does not exist in Sandbox, and the bond counts as one of the three loans.** | `loans-credit` §9 hides loans in Sandbox; the spec's "max 3 active loans" is about debt, and a bond is debt — the alternative would let a city hold a million-coin bond beside three loans. |
| 9 | **The rating is not part of approval in P-5.5.** | The approval spec lists no credit component; the ladder's own approval hit (−3 at the second warning) arrives with P-5.8. |

## 2026-11-17 — Phase 5 specs approved · P-5.4 how approval is worked out

**Owner approved all four Phase 5 specs as written** (`budget-taxes`, `loans-credit`, `approval`, `policies`).
P-5.4 then needed choices the spec leaves open:

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **A building's happiness = base 50 + its components, clamped 0–100; approval is that averaged by residents and jobs.** | `approval.md` §2 says "weighted average of building happiness" and §19 lists the components and their ranges, but gives no base. 50 makes a plain 9 % city read 50, a 5 % city 54, and a 30 % city with everything cut to 25 — all inside the spec's ranges without any component being rescaled. |
| 2 | **Taxes and funding are charged per building, not once for the city.** | A shop pays its own zone's slider and its people feel it; the funding penalty is city-wide because the sliders are. Averaging then happens naturally, so the spec's "weighted average" is literally what the code does. |
| 3 | **Sewage's −10 happiness (`sewage.md`) is one of the components.** | Phase 4 promised it; without it the number would ignore a rule the player is already told about. A brand-new city with homes and no works reads 44 % (50 + 4 tax − 10), and the tooltip says "Sewage is not treated". |
| 4 | **Pollution is the worse of the air and noise grids, charged once, with a noise annoyance line (8).** | `approval.md` gives one "pollution 0 … −15" line, not two. A street's noise (4) must not cost points or every city would be permanently unhappy; a boulevard (8) is the line, a highway (12) is a third of the way down. Air full cost is reached at the existing smog threshold, so the map layer and the mood agree. |
| 5 | **The base and the noise line are PROPOSED numbers in `balance.json`.** | They are not in any approved spec; they sit beside the other balance numbers so the owner can tune them after playing. |
| 6 | **Approval is cached per change (world revision, buildings, population, sliders).** | The HUD asks four times a second and the pollution grid is not free; the spec's "hourly, ≤ 1 ms" budget only works with a memo. Any slider or growth invalidates it. |
| 7 | **Gripes are the averaged component values, worst first, three at most.** | `approval.md` §2 asks for "the top 3 gripes in plain sentences"; sorting the same numbers the mood is built from means the sentence can never disagree with the percentage. |
| 8 | **An empty city shows "—" and no gripes.** | `approval.md` §4. The HUD used to print a fixed 100; that is now impossible to mistake for a real mood. |

Not built on purpose: commute, crime, health, land value, coverage bonuses, decrees and disaster aftermath. Their
phases own the data; until then they contribute 0 rather than a guessed number.

## 2026-11-17 — Buildings panel UI improvement approved (plan only, not built)

**Owner approved the plan in `docs/plans/buildings-panel-ui.md` and answered its four questions.**

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | Card thumbnails are **UI polish now**, pulled forward from Phase 13. | Pictures of our own already-approved models; no catalogue work duplicated. Plan only — no game code yet. |
| 2 | Filter chips / search are **later**, not in this piece. | Only 3 cards per category today, so filters would add clutter without benefit. |
| 3 | Thumbnails are **faithful small renders of the approved models**, not icons or other art. | Matches the reference and uses art we already own; generated once as images, no live 3D in the panel (60 FPS). |
| 4 | The panel becomes a **wide bar docked above the toolbar**. | Leaves more map visible than the current centred popup. |

No game code changed by these decisions. The builder now waits for the owner's "go".

## 2026-11-17 — P-5.3 how service funding behaves

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **Every service starts at 100 % funding.** | A new city already pays its plants and roads through upkeep; starting below 100 % would greet the player with a grumble they never caused. |
| 2 | **Only plants and roads scale their charge today; general building upkeep never does.** | A home's upkeep is not a service budget. Police, fire, health, education and parks have no buildings yet, so their charge is 0 until Phase 6 — the row still exists so the level is saved and the penalties are already right. |
| 3 | **A cut scales the plant's output, not its circle.** | "Coverage shrinks" from `services.md` §2 is met by putting out less at the source: the solver's existing rule then drops the farthest buildings first, and the player sees exactly which ones in the utility panel. A smaller circle would have moved the edge of coverage in a way the spec does not describe. |
| 4 | **The approval penalty slides: 0 at 70 %, the full spec value at 0 %.** | `approval.md` only gives the 0 % numbers (police −2, fire −1, health −3, education −3, parks −2), so a straight line between "grumble" and "0 %" is the smallest reading of it; P-5.4 folds the sum into real approval. Utilities and roads have no penalty in any spec — their cost is lost coverage — so they show no approval figure. |
| 5 | **A service with no buildings gets a disabled row that says "Not built yet".** | The slider cannot be moved into a state the game cannot honour; the rules are already there for the day Phase 6's stations arrive. |

## 2026-11-17 — P-5.2 where taxes live

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **The Budget panel opens from the treasury stat and from M.** | The number the player wants to change is the one they are looking at; a bottom-bar category would have to be squeezed into a phone-width row. |
| 2 | **Each slider row shows the money it earns today and its approval cost**, both read from the engine, not recomputed in the UI. | A slider that promises more than the close pays is a lie the player will notice a day later. |
| 3 | **The panel shows whole approval points; the engine keeps the exact curve value.** | `approval.md` interpolates smoothly (e.g. 12 % = −2.4), which is right for the simulation but noise in a row of text. |
| 4 | **A rate over 14 % turns its row red and raises one line** ("Residents are getting angry"). | The spec's anger line is the only feedback a rate needs before the real approval system lands in P-5.4. |

## 2026-11-17 — P-5.1 money model

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **Tax base is one number (0.21) times a zone wealth multiplier** (homes 1, shops 1.2, offices 1.35, industry 1.1). | `budget-taxes.md` gives one base per resident per point; the multipliers are the spec's own "wealth factor" made explicit and data-driven, so a shop with 4 jobs pays more than 4 homes' residents. |
| 2 | **Upkeep is per resident, per job, a small per-building base, the plant's own `upkeep`, and each road edge's `upkeepPerTile` × its cells.** | Every number already existed in data for plants and roads; residents and jobs are what actually grow, so tying upkeep to them keeps a big city expensive without a per-card table of 40 values. |
| 3 | **The close runs when `clock.day` changes**, once per elapsed day, and posts one balance line. | The clock is the only true "midnight"; a paused clock closes nothing, and several missed days close in order so the treasury never skips a day. |
| 4 | **The close is not an undoable command.** | `budget-taxes.md` §11 says undo never refunds taxes or upkeep; money moved outside the command bus keeps the undo history honest. |
| 5 | **Sandbox closes nothing** (`treasury === null`). | Sandbox is a design toy: no taxes, no upkeep, no warnings, and the HUD keeps saying "Sandbox". |
| 6 | **The money block lives in the save as `budget.economy` (version 8).** | One migration seeds the 5 % rates and the empty funding record; P-5.2, P-5.3, P-5.5 and P-5.8 fill fields that are already there instead of bumping the version again. |

## 2026-11-17 — Phase 5 failure ladder: two warnings, then the mode takeover

**Owner:** "Go with two warnings then the existing takeover." Money never ends a Classic or Tough game by itself.

| Step | When | Effect |
| --- | --- | --- |
| Warning 1 | treasury first goes below 0 | feed post "The treasury is empty — take a loan, raise taxes or cut spending"; **new builds refused** (`msg.money.inTheRed`) and nothing charged; bulldoze, undo and panel changes still work |
| Warning 2 | still below 0 after `budget.failure.secondWarningDays` (PROPOSED 10 game days) | sterner post, approval −3, credit rating −1, once only |
| Recovery | treasury ≥ 0 at a close | both warnings clear, the build block lifts |
| The end | never from money | the existing mode rule only: voted out / taken over after 12 months of low approval in Classic, 6 months in Tough (`game-modes.md`) |

Why: `budget-taxes.md` already puts a negative treasury on a ladder and `game-modes.md` already ends a game on
approval, so this adds warnings without a second ending rule. Sandbox keeps no warnings and no block. Written into
`docs/phases/phase-5.md` (pieces P-5.1 and P-5.8 and the rules to test).

## 2026-11-17 — Phase 5 starter tax rate

**Owner:** "5% tax" — a new city starts with all four tax sliders (homes, shops, offices, industry) at **5 %**, not
the 9 % the approval curve calls neutral. Reason: a friendlier first hour; the player raises the rates once the
first service bill arrives. Written into `docs/phases/phase-5.md`; the tax curve itself is unchanged.

## 2026-11-17 — Phase 4 build choices (Freebuff, unreviewed by Claude)

Choices made while building P-4.1 … P-4.6 that the specs did not settle.

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **Utilities are their own records** (`world.utilities`, `world.powerLines`), not `BuildingRecord`s. | Phase 4 stays independent of the placed-building stretch/lot machinery that Phase 3 built, and the solver only has to read one small record per plant. |
| 2 | **Sewage is one city-wide capacity pool.** | `sewage.md` gives treatment works no radius, so the honest reading is a pool: every home counts against the works' daily capacity and nothing is spatial. A pipeline layer can come later without moving the number. |
| 3 | **Power lines are a drag (stroke) tool** reusing the road/zone stroke plumbing, priced per tile. | One press, one release, one undo step, and Esc / right-click / release-over-a-panel already drop it. |
| 4 | **Buildings go inactive, nobody is evicted.** | Owner rule 1 says a building without power or water never takes residents; taking residents *away* is decline, which Phase 7 owns. A district that loses power keeps the people it already has until then (recorded as a Phase 7 to-do). |
| 5 | **Every utility building must have a street within one tile to run** (`waitingRoad`) — settled 2026-11-17: kept, and made visible. | Keeps plants tied to the street network and stops one tower dropped in a field from serving the whole map. The owner asked for the rule to be picked a side on, so it is now written in `power.md`, `water.md`, `sewage.md` and `garbage.md`, and the game says it twice: a feed note when a plant finishes with no road, and a count in the Utilities panel (`utility.waitingRoad`). |
| 6 | **Garbage coverage and noise are coverage-only numbers in Phase 4.** | Owner rule 4 and 5: inside a facility circle plus a road route; noise from road type and industry. No vehicles, no traffic counts. |
| 7 | **Dirty water is a grid plus a layer headline**, with no health effect yet. | `sewage.md` puts sickness in Phase 6; the number and the layer exist now so the outfall already has a visible consequence. |
| 8 | **Utility art is flat own-geometry boxes** (`utilityMesh.ts`), one merged colour buffer, plus a red badge for a building with no supply. | Phase 13 brings the model set; boxes keep the draw cost at one mesh and read clearly at city zoom. Recorded in `docs/ASSETS.md`. |
| 9 | **The save moved to version 7** with a 6 → 7 migration (`utilities`, `powerLines`, `noSewageDays: 0`). | A save from Phase 3 loads with no plants, no lines and no sewage clock, which is exactly what those cities had. |

## 2026-11-17 — Phase 4 specs approved; utilities block use, not building

**Owner:** "I approve all six Phase 4 specs" (power, water, sewage, garbage, pollution, map-layers), then gave the
rules below. All six are marked approved ☑ 2026-11-17 in the specs and in `docs/specs/README.md`.

| # | Decision | Why / effect |
| --- | --- | --- |
| 1 | **Power, water and sewage never block building.** They block **use**. | A build with no utility is placed, built and paid normally, then sits inactive (no residents, jobs, tax or production) and activates by itself when supply arrives. A half-built site never pauses; a completed building is never deleted. Matches Phase 3's "no road is a warning" rule, which now covers all four. Written into `power.md` §1 / §20a, `water.md` §1 / §20a, `sewage.md` §2, `buildings.md` and `zoning.md`. |
| 2 | **One HUD counter for all three utilities.** | One live number of buildings missing power, water or sewage, refreshed on every network solve, with a red badge on each building and a feed note; must fit at 375 px. Three separate meters would not fit a phone. |
| 3 | **Sewage is the delayed utility:** −10 happiness and homes empty after 14 days, never a refusal. | Gives sewage a consequence without making placement rules inconsistent with the other utilities. |
| 4 | **Garbage collection is coverage only in Phase 4.** Served = inside a facility circle AND a road route exists. | Trucks and routing belong to traffic (Phase 11); a coverage solve is testable now and cannot lie about vehicles that do not exist yet. |
| 5 | **Noise from roads by type and industry only** in Phase 4. | Traffic-derived noise and exhaust, and airport/rail noise, need the Phase 11 traffic system. |
| 6 | **Hydrants/traffic exhaust move out:** traffic exhaust → Phase 11, airport/rail noise → Phase 11, weather wind → Phase 15. | Listed per spec under "Moved to a later phase" and in `docs/phases/phase-4.md`. |
| 7 | **No storage batteries in v1.** | Power spec Q1 answered no; batteries remain a post-MVP idea. |
| 8 | **Power plant table approved as written** (costs, MW, upkeep, radii, unlocks, line price). | Spec Q2 answered yes; values are starting values the owner can tune later. |
| 9 | **Drought is Tough-only** (−30 % intakes and wells). | Spec `water.md` Q1 answered yes; Classic and Sandbox see no drought output loss. |
| 10 | **Landfill → park conversion approved at 5,000 ◉**, and the six utility layers are the Phase 4 slice of the 19-layer list. | Garbage spec Q1 answered yes; the other thirteen layers stay with Phases 6, 7, 11 and 13. |
| 11 | **Wind is fixed east by default, per map.** | Spec `pollution.md` Q1 answered; weather-driven wind waits for Phase 15. |

No game code changed by these decisions; the spec wording was corrected where it said utilities were "needed to be
built" or that construction pauses.

## 2026-11-17 — Phase 3 approved; P-3.6 finish work stays uncommitted

- The owner approved **Phase 3** (zones, lots and buildings, P-3.1 … P-3.7) and accepted the finish
  recommendations: keep each model's own height (no stretching; revisit in Phase 13), keep **move-only** for a
  full building until Phase 7's decline/eviction work, and do not pull zone thumbnails (Phase 13 art) or the
  building inspector (Phase 8) forward.
- The owner said **"don't commit yet"** for the P-3.6 finish work. It stays uncommitted; a separate chat
  confirmation is needed before any commit.
- Phase 4 start-up check: all six Phase 4 specs (`power`, `water`, `sewage`, `garbage`, `pollution`,
  `map-layers`) are still **draft** with empty owner sign-off boxes, so no Phase 4 code is built until they
  are approved.

## 2026-11-17 — Outbreak (zombie) mode is out of the MVP (owner instruction)

**Owner:** "i dont wont zombie for mvp exlcude it".

- Outbreak mode — the optional cartoon zombie-survival mode — is **excluded from the MVP** (v1). It is a
  post-MVP idea only. This locks in the 2026-11-13 decision already recorded in `outbreak-mode.md`, the
  specs index and `phase-15.md`.
- Do not build it in any MVP phase (Phase 0–16), Phase 15 included: no code, data, UI, i18n keys, art or
  tests for it belong in the MVP. The spec stays in the repo as a draft for a possible free update after v1.
- The mode is already out of scope in `disasters.md` ("Zombie disaster"). One leftover in an active spec was
  found and marked rather than deleted: the **Survivor** badge in `achievements.md` ("survive 5 outbreak
  nights") cannot be earned without the mode, so it is deferred to after v1 with the rest of the feature.
- No game code changed by this decision.

## 2026-11-16 — The top bar wraps instead of scrolling (P-3.6, unreviewed)

- **Under 820 px the top bar wraps onto a second row.** It used to scroll sideways (bug B-08), which hid
  Undo / Redo / Home on a phone; wrapping keeps every control reachable without hiding the map behind a menu.
  Under 480 px the approval score (100 % until Phase 5) is hidden to leave room for the history buttons.
- **The toast sits below the bar at 7 rem when the bar wraps**, and is never wider than the screen, so a message can
  never cover Pause / speed buttons. Both are pinned by browser assertions in `tests/e2e/p36-hunt.spec.ts`.

## 2026-11-16 — The first approved models in the city (P-3.7, unreviewed)

- **One model per card, only at the card's default size and floors.** A placed building whose footprint equals its
  card's `default` and whose floors equal `card.floors.default` draws that card's approved model; stretched, winged,
  re-floored and grown buildings keep the parametric shape. The map lives in `placedBuildings.json → cardModels` (data,
  not code) and a test fails when a card has no model, an id is not in `americanModels.json`, or the model is not
  approved.
- **Models are baked into the merged buffer, not added as objects.** `src/render/buildingModels.ts` builds each model
  once, copies its LOD0 triangles (positions, normals, per-material colours) into the same vertex-coloured buffers the
  parametric buildings use, and the materials are dropped. One draw call, one buffer, no textures, no per-frame model
  objects; the bake is cached for the life of the page, so a redraw never rebuilds a model.
- **Colour comes from the material, or the average of its canvas texture.** The merged shader has no UVs or samplers
  yet, so a textured material is baked to the average of its 8 × 8 down-sampled canvas. The result is the model's
  silhouette and palette, **not** its detail; the Phase 13 atlas work replaces this.
- **A model drawn for a bigger lot is shrunk to fit, never grown.** The scale is the smallest of 1 and the two lot
  ratios, so a 4 × 2 model on a 3 × 2 card sits inside the lot (rules: `buildingModels.test.ts`). Models keep their own
  proportions; the lot may have a little empty ground on one side.
- **The model replaces the parametric look, its colours, and the front door.** The card's look colours (Tab) and the
  drawn door do not appear on model buildings; the model brings its own front, turned to face the front the plan chose.
  That is why the panel now says the model is used at the card's own size and floors.
## 2026-11-16 — Wing, cut and move: three gestures, one price rule (P-3.5 step 4, unreviewed)

- **A wing and a cut use the drag distance, not the pointer cell.** With a card armed, **Shift+drag** a
  placed building outward and it gains that many cells on the side the drag went; **Ctrl+drag** inward
  and it loses that many from the edge it moved away from. The opposite edge never moves, so the
  building stays where it stands. The corner stretch (plain drag) is unchanged: the corner nearest the
  press stays put.
- **Move is two clicks from the panel.** A `Move` button puts the tool into "pick up": click one of
  your own placed buildings, then click an empty spot to put it down at that cell (its top-left corner),
  keeping its card, size, floors, look and front. `Esc` or the button again puts it back. A panel button
  rather than a key, because every free letter is taken.
- **The move fee is 25 % of the building's price, and only after people have moved in** (spec aspect 21,
  owner-approved). It lives in `placedBuildings.json` as `moveFeePercent`, not in code. Moving an empty
  or half-built building is free. Sandbox moves are free.
- **Resizing and moving follow different rules on purpose.** A building with residents or jobs may not
  be stretched, winged or cut (there is no eviction rule), but it may be **moved** for the fee. That is
  the spec's own split: stretch while empty or under construction, Move costs 25 % after move-in.
- **Wing, cut and move reuse the stretch planner and command.** `buildStretchPlan` prices
  `placedPrice(new size) − paid + fee`, checks water, slope, a blocker (a cell the building already
  holds is its own), the card limits and the money, and `stretchCommand` is one undo step whatever the
  gesture was. Its `labelKey` follows the gesture (Wing / Cut / Move / Stretch), so Undo names what it
  takes back.
- **A move that changes nothing is a silent no-op** rather than a toast and an undo step.

## 2026-11-16 — Models move into the game in two steps, not one (owner request, P-3.7)

**Owner:** "when will the actual implementation happen using models what i made for buildings" and then "record the
model hookup slice as P-3.7 (one approved model per card at its default size) with the reasoning".

**The models exist; the game does not use them.** All 40 American Hometown models are built, owner-approved and
reviewed on `/model-preview.html` (`src/models/american/**`, list in `src/data/americanModels.json`). Phase 3 draws
its own parametric house / shop / office / workshop (`src/render/buildingMesh.ts`) because that module is one merged
vertex buffer for the whole city: positions, normals, colours and indices, **one draw call**, no materials, no
textures.

**Why they cannot simply drop in today (the risks the owner asked about):**

1. **Different rendering shape.** `americanModels` returns `THREE.Group`s of meshes with their own
   `MeshStandardMaterial`s and canvas textures. One group per building means thousands of draw calls and material
   switches; the approved `performance.md` bar is 60 FPS at 3,000 buildings. (Not yet measured in the city renderer —
   this is a design risk, not a benchmark.)
2. **Footprints do not match.** Models have fixed sizes (2×2, 2×1, 1×1); a Phase 3 card stretches 1×1 → 4×4 and
   sets 1–16 floors. A fixed mesh cannot stretch without distorting, so a card needs a model ladder by size/floors —
   a catalogue decision, not an art swap.
3. **No hooks for the game's states.** Construction scaffolds, the red wrong-zone band, ground-snapping and night
   lights have no place on a model; the merged mesh has no day/night switch.
4. **Spec gate.** `docs/specs/building-catalog.md` is still **draft** (only the 40-name MVP list is approved), so the
   full catalogue cannot be built under `AGENTS.md`'s "spec approved before building" rule.
5. **Review blast radius.** Mixing a renderer rewrite into the middle of a rules phase makes failures ambiguous and
   lands more unreviewed work in the Claude queue.

**Decision:** split it. **P-3.7** (owner request; runs after P-3.5 and before the P-3.6 phase finish) hooks **one approved model per card, at the card's
**default** size and floors**, for hand-placed buildings only; stretched outlines, other floors and grown lots keep the
parametric form until Phase 13. **Phase 13** keeps the full catalogue: model ladders by size and floors, LOD switching
by distance (`lodDistances` 0/140/320 m), colour variants, thumbnails, upgrades, instancing and merged chunks.
**Phase 16** measures the 3,000-building target. The adapter bakes LOD0 into vertex colours and the same merged
buffer, so P-3.7 adds no draw calls and no materials; it must not edit anything under `src/models/**`.

## 2026-11-16 — Placed buildings: front, variant, floors and stretch rules (P-3.5 step 3, unreviewed)

- **The front defaults to the nearest street and R turns it.** A placed building stores `front` as `N/E/S/W`
  (`LotEdge`, the same type a grown lot uses). `planPlacement` works the default out from the nearest road within
  4 cells (N, S, W, E in that order on a tie), the player's R (or the panel's Front button) overrides it for the
  next placement, and the renderer puts the door and step on that face. This is the reference's "front turns to face
  the street, R rotates", done with our own numbers. R is free because camera tilt is already switched off whenever
  a tool is armed (`CityScene`: `noTool ? tilt : 0`).
- **Variant is a colour look per card, from data.** `placedBuildings.json` gains a `looks` list per card (2–3 wall /
  roof / accent colours, our own). Tab (or ◀ ▶ in the panel) cycles it, the chosen index is saved on the building
  (`variant`, already in save version 5) and `buildingMesh` reads `looks[variant % looks.length]`.
- **Floors: `[` and `]`, clamped, and the box says why.** `[`/`]` are also the terrain brush keys, so the place tool
  intercepts them only while it is armed; beyond the card's min/max the toast is `msg.place.floorLimit` and nothing
  changes. Price and people recompute from the same `placedPrice` / `placedCapacity` the pill uses.
- **Stretching an existing placed building: press it and drag.** With a card armed, pressing one of **your own placed**
  buildings starts a stretch instead of a placement (you could not place there anyway). The corner nearest the press
  stays put and the opposite corner follows the pointer, clamped to the card's min/max; the green/red preview shows
  the new footprint and the price **difference**. Water, slope, a blocker or money refuse exactly as they do for a
  placement, but only the **added** cells are checked (the existing ones already hold this building). One release is
  one charge/refund and **one undo step**, which restores the old rectangle, capacity and paid amount.
- **Stretch is size-only money, so it cannot be farmed.** The difference is `placedPrice(new) − paid`, paid
  immediately, with no same-day rule: shrinking then growing nets to zero, so there is no refund loop (the bulldoze
  same-day rule exists because a building goes away; here it does not).
- **Stretch stops once people have moved in.** Spec aspect 21 allows stretching while empty or under construction and
  prices a **Move** after move-in at 25 %; it says nothing about stretching a full building, and shrinking a
  landlord's house under its tenants would need an eviction rule. So `msg.place.stretchMoved` says
  "People have moved in. Bulldoze it and place a new one to change its size." (REVIEW: if the owner wants a paid
  stretch after move-in, that belongs with the Phase 7 occupancy work.)
- **No save change.** `cardId`, `variant`, `front` and `paid` were already saved in version 5; P-3.5 only starts
  writing real values into them.

## 2026-11-16 — The calendar is tuned so a house appears while you watch (owner pacing report, P-3.4)

- **The problem was the calendar, not the building.** A game day was **24 real minutes at x1** (`time.minutesPerDay` 24,
  slider 6–60), and growth only ran when a day rolled over, so a new lot waited up to 24 minutes for its site and
  the first residents took well over an hour.
- **A game day is now 2 real minutes at x1** (`minutesPerDay` 2, clamped to 1–10; the day-length control the day-night spec
describes is not in the Settings modal yet, so today this is a data value). Every day-based rule rides the same
  dial: the 60-day idle decay is now an hour of play, a 7-day decline a few minutes, a 365-day year about 12 hours.
  `day-night.md` §2 records the new default and the reason.
- **Growth follows the clock, not the roll of a day.** The `clock.day` effect used to drive it; now the fraction of
  the day that has passed does, so a site appears as soon as a lot has road and demand and a half-day build really
  takes half a day.
- **People and jobs arrive during the move-in day** instead of in one jump at the end: a finished house fills up
  from empty to full over its `moveInDays`, and each arrival is added to the population as it happens.
- **A rounding bug froze construction, found while measuring.** The remaining days were rounded to two decimals on
  every tick; the clock ticks many times a day, so each tiny step rounded straight back and `daysLeft` never moved
  (the site sat at 0.5 for ever). The remainder is no longer rounded.
- **Measured on a real (foreground) browser, 3 lots, Sandbox:** at **x1** the site appears 0.5 s after zoning, the
  house is finished at **60.4 s** and the first residents arrive at **72.4 s**; at **x4** those are 0.9 s, **15.9 s**
  and **18.9 s**. Before the tune the same first house was 24+ minutes at x1.

## 2026-11-16 — Buildings are saved as a rectangle and a state, and grow only on the clock (P-3.4, unreviewed)

- **A building is a record in `world.buildings`, saved by rectangle.** The cells it occupies and the zone
  it belongs to are worked out again on load (`buildingsToSave` / `applySavedBuildings`). Save version 4 → 5,
  one migration that fills an empty list for older saves.
- **Growth runs on game days, not real seconds.** The clock is the only thing that can pass a day, so a
  paused game cannot finish a building; the same day tick also drives the 60-day lot decay. Growth is
  simulation, so it writes **no undo record** — but a bulldoze of a grown building is one.
- **A grown building pays nothing to build and refunds nothing to bulldoze.** The approved buildings spec
  says grown buildings give no refund; the price of a grown building is zero, so the bulldoze refund is zero
  too and the empty lot keeps its zone.
- **Demand is a named stand-in until Phase 7.** `demandFor(world, mode)` is the single seam: Sandbox returns
  100 for every type, Classic uses one small rule per type from `buildings.json`. Phase 7 replaces that one
  function and nothing that reads it changes.
- **Density is a size ladder in Phase 3.** The approved variants table lists buildings by level; with only L1
  built, a zone's density picks the form (low = house, medium = townhouse row, high = apartment block) and its
  residents or jobs. The numbers are the spec's own L1–L3 values, PROPOSED as a starting balance.
- **"Wrong zone" is read from the zone bytes, never stored.** `buildingWrongZone` compares each cell's zone
  with the zone the building was grown for, so painting, undo and loading can never leave a stale mark. The
  building keeps running; the 7-day abandonment belongs with the Phase 7 decline rules.
- **Every zone brush paints the cells under a building — one rule, both spec sections (settled 2026-11-16).**
  `zoning.md` §3 said those cells are skipped silently, while §21 (and this piece's brief) needs painting over a
  building to make the wrong-zone mark; those two cannot both hold, and the mark is the reason the brush exists.
  Rectangle, fill and paint now all write a building's cells, so a Fill over a block marks every building in it;
  roads, scenery and water still stop a brush and roads and scenery are still counted as skipped. The fill
  refusal text no longer mentions buildings. §3, §4, §17 and §21 of `zoning.md` were updated to this rule, and
  `zones.test.ts` holds one case per brush plus a road-is-never-painted case.
- **Small buildings keep a yard.** A 4-cell lot drew wall to wall and read as a barn, so houses and rows draw
  at most 2 cells each way and shops at most 3; taller forms fill the lot. Look only — the footprint the
  game uses for placement, occupancy and saving is unchanged.
- **Growth cuts the trees on its lot.** Roads already do this; a building on a tree looked broken. Growth has
  no undo record, so those trees are gone for good (noted in the review file).

## 2026-11-16 — Lots are worked out from the zones, not saved (P-3.3, unreviewed)

- **No new save field.** A lot is a pure function of the zone bytes and the city seed, so
  `lots.ts` rebuilds them on load and the save version stays as it is — the same reasoning that let
  P-3.1 reuse the existing `zones` field. Nothing can go stale or disagree with the zones.
- **Shapes come from the city seed.** Each lot's width and height are hashed from the seed, the cell
  and the zone byte, then cut short where the zone changes, so the same city always groups the same
  way and a re-group is deterministic (needed for undo to restore the same lots).
- **A lot remembers the road cell it faces and the side it is on.** The frontage is found by walking
  out from the lot to the 4-cell reach; `N`/`S`/`E`/`W` is what P-3.4 will use to face a building.
- **A lot that loses its road keeps its zone.** It becomes `noAccess` (red marker, not buildable) and
  is restored by a new road. Only *waiting* lots count idle days, so a bulldozed street does not
  quietly delete the player's zoning.
- **Idle decay is one undo step for all lots that pass 60 days on the same day.** Ages are keyed by
  the lot's rectangle, so a re-grouped lot starts again; the undo restores the cells and the lots
  come back with them.
- **Lot markers are two crossed standing panels, merged into one mesh.** A flat diamond on the
  ground was unreadable at the normal zoom.

## 2026-11-16 — Zone brushes: what a block is, one cell wide paint, Shift for brush keys (P-3.2, unreviewed)

- **A block ends at roads, buildings, scenery and water — not at the map edge.** Land that also
  reaches the edge counts as **open**, so Fill refuses it with a reason. With the edge closing a
  block, every click on dry land would always be a closed block and the "open" case could never
  happen; this keeps the refusal meaningful and stops one click from zoning half the map.
- **All three brushes share one rule function** (`planZoneCells`), so green/red, the frontage and
  slope rules, skipping occupied cells and the cost can never drift between them. Rectangle and
  paint differ only in the cell list; fill differs only in how that list is found (`enclosedBlock`).
- **The paint strip is one cell wide**, matching the owner's "cell by cell" wording; a trail that
  crosses itself writes each cell once and undoes as one stroke.
- **De-zone uses the same brushes** (a whole block or a strip can be cleared at once). The spec lists
  the brushes for zoning only; this is the natural extension and costs one line.
- **Brush keys are Shift+R / Shift+F / Shift+P while the Zones panel is open.** The approved spec
  asks for plain R and F, but those tilt the camera today; the plan's way out is to move the camera
  bindings first, which nobody has asked for yet.
- **Fill spreads across steep cells without stopping at them**: they belong to the block, and the
  per-cell rule leaves them unpainted. A hill inside a block is drawn around, not walled off.

## 2026-11-16 — Zones: one byte per cell, a square frontage, and a plain overlay (P-3.1, unreviewed)

- **One byte per cell, not a record.** `TerrainWorld.zones` stores `(typeIndex + 1) << 4 | densityIndex`
  (0 = unzoned). A whole 384 map is 147 KB, saving is a flat `index, value` list, and the renderer walks
  one array. The save shape already had a `zones` field since version 2, so no migration was needed.
- **Frontage is measured as a square (Chebyshev), 4 cells in every direction from a road tile.** The
  approved spec says "within 4 cells" without a measure; a square gives blocks zoned as deep as they are
  wide, which is what the player draws. The rule lives in one function (`frontageDistance`).
- **A rectangle's colour comes from the cell under the pointer.** Water, a slope over 35 % or a missing
  frontage there refuses the whole stroke with one reason; cells merely occupied by a road, building or
  scenery are skipped and counted. Repainting the same type and density is a green "Already zoned"
  no-op, not a refusal (found while playing).
- **The overlay is one merged, see-through mesh in the map's own colours, rebuilt only when the world
  changes.** The spec's "one texture" wanted a single draw call; the merged mesh gives that with less
  code, and `zoneMesh.ts` can be swapped for a texture later without touching the rules.
- **Power and water stay off in Phase 3.** The panel says so in a line of its own, and the flag
  `requiresUtilities` in `zones.json` is what Phase 4 turns on.

## 2026-11-16 — Phase 3 specs approved, with utilities behind a data flag until Phase 4

- **Owner sign-off.** `zoning.md` and `buildings.md` are **approved as written** (2026-11-16): zoning is free,
  idle lots decay after 60 days, a "wrong zone" building is abandoned after 7 days, the 14-row level table is
  the starting balance, decline runs 7 / 14 / 30 days, a move after move-in costs 25 %, construction takes
  about 0.5–2 days. Their "Open questions" sections are closed rather than left open.
- **Power and water arrive in Phase 4, so Phase 3 cannot wait for them.** Both specs say a lot needs road,
  power and water to start building; taken literally, every Phase 3 city would sit frozen. The requirement now
  lives behind one data flag (`requiresUtilities`), **off** in Phase 3, so a lot needs **road access + demand
  only**; Phase 4 turns the flag on and the same rules apply without a rewrite. This is a sequencing decision,
  not a change to the rules.
- **Phase 3 brings its own minimal demand.** The approved model is `population-demand.md` (Phase 7), so Phase 3
  grows buildings on a simple stand-in (sandbox: demand on; classic: a small rule) behind the same interface the
  real model will implement. The stand-in is named in the phase plan so it cannot be mistaken for the real one.
- **Buildings use our own simple parametric forms until the catalogue.** Phase 3 must not touch the American
  Hometown models (`src/models/**`, `src/data/americanModels.json`); it draws its own parametric house / shop /
  office / factory shapes, and Phase 13 replaces them with catalogue detail.
- **Phase 3 is split into six one-session pieces** (P-3.1 zone data and the rectangle brush → P-3.2 the other
  brushes and zone rules → P-3.3 lots → P-3.4 grown buildings → P-3.5 placed buildings → P-3.6 phase finish),
  listed in `docs/phases/phase-3.md`.

## 2026-11-16 — Roundabout arms get their crosswalks, and the wide-road junction offset stays a road-shape question (C-2.6b, unreviewed)

- **The spec wins over the old paint rule.** `junctions.md` says "crosswalks on every arm except
  highways", and a roundabout is still a junction; the earlier C-2.3 test that asserted *no* paint on a
  roundabout was removed with its reason. Every non-highway arm of a roundabout now gets a zebra that
  starts outside the ring (radius + 0.5 m), shifted with the arm's drawn band exactly as a plain
  junction's is. A large roundabout on short arms can show none: there is no room outside the circle.
- **The junction asphalt offset for a two-cell road is not a paint bug, and is left alone.** A
  two-cell road covers exactly the two cells it claims, which sit on one side of the graph line, so
  `edgePath` draws its band half a cell (4 m) off the node line; two wide roads therefore cross at the
  corner of their bands. The only honest fix is to recentre the drawn band on the graph line, which
  would move every two-cell road off the cells it claims and put asphalt over blocked cells — a
  road-shape decision with a save-format cost, not a paint fix. Recorded with pictures in
  `docs/reviews/f-2.6b-for-claude-review.md` §2 for the owner to decide in a later phase.
- **"Tested (Phase 2 slice)" means the phase's own rules, with the rest named.** The four Phase 2 specs
  are marked tested; rows that belong to a later phase (wear, Wrecked, traffic control, grown-building
  refunds) are listed in `docs/specs/README.md` so nothing is silently missing. One rule is not
  enforced at all and is marked REVIEW in the spec: `msg.junctions.onBridge` — a junction on a bridge
  deck builds like any other; it belongs with Phase 11 traffic.
- **The 60 fps bar is measured on hardware, not in the hidden preview pane.** When the app's preview
  tab is not in front, the browser reports the page hidden and pauses `requestAnimationFrame`, so a
  sample never finishes there. A headed Chromium on the same machine and GPU is a real hardware
  render and is used instead (Apple M4, 384 map, high quality: 60 fps, the vsync cap).

## 2026-11-16 — A drag's own options carry the steep override, and a roundabout clears lamps by its radius (F-2.6 fixes, unreviewed)

- **The steep override belongs to the drag, not only to a height design.** Shift+V is a choice about the whole
  stretch being drawn, so it now lives on `RoadPlanOptions`; the grade check accepts it from the drag's options
  **or** from the height design. Before this, the default "follow ground" profile produced no design line at all,
  so the override silently did nothing and a legal-to-override road was refused as too steep. The override limit
  (15 %, ×2 price) and every refusal text are unchanged.
- **A roundabout's clear space is its own radius.** Street lamps were kept 9 m from a junction centre, which is
  fine for a plain crossing and far too small for a 28 m roundabout; lamps stood on its carriageway and island.
  A node with a roundabout record now refuses lamps within that size's radius (plain junctions keep 9 m).
- **Player feedback never covers the panel it belongs to.** The undo/build toast and the > 10-tile bulldoze
  confirm bar were drawn over the open tool panel (the toast covered the confirm buttons). Both now sit at the
  top centre, under the HUD: toast 4.6 rem, confirm bar 8.4 rem. This is a layout rule, not a per-screen fix.
- **The Bulldoze panel describes the tool it has.** Its hint and armed line now name roads and the drag box as
  well as buildings; the English text changed, Sinhala and Tamil stay as they are until the MVP.
- **The browser suite must not test an old build.** `playwright.config.ts` builds and serves `vite preview` with
  `reuseExistingServer: true`; a server left by an earlier session keeps serving the previous build and turns
  correct code into red tests. Stop the port's server before the final gate. Left as a note for C-2.6b (changing
  the config is a review decision, not part of this piece).

## 2026-11-16 — Link to the city (Q5 follow-up): one road entrance per map, and a warning that never refuses (owner answer in chat, 2026-11-16; built by Freebuff, unreviewed)

- **Owner's answer to the question the spec left open.** The 2026-11-15 decision says "new cities start with a
  road built from the map's `edgeConnections`", but every map's connections were **water only**, so there was
  no road to start from. Asked with three options, the owner chose: **add one road entrance per map** — placed
  on the map edge nearest `startHint`, with our own label (`map.edge.countryRoad`, "country road"), and build
  the starting street from it to the start cell.
- **The entrance says WHICH edge; the road leaves on the start cell's row.** A straight run along the grid is
  what a new city should look like, so the starting road leaves the named edge on the start's own row (or
  column) rather than at the entrance's exact fraction.
- **If that edge cannot reach the start, the nearest edge that can is used.** Checked in play, three of the
  four maps have a *cliff* (tea-slopes) or a *lake/sea wide enough that no bridge fits* (twin-lakes,
  coral-bay) between their named entrance and the start. A city that started unlinked would be stuck with the
  warning for ever, so the road comes in on the nearest edge it can; the named entrance is always tried
  first. The chosen edge is not stored — the road's own nodes show where it comes in.
- **"Linked" is read from the live graph, never stored.** A road is linked when it can be walked through the
  graph to a road with a node on the map's outer ring; junctions and roundabouts carry the walk (every arm
  meets at the node). Bulldozing the only link unlinks the rest on the next look, and a loaded save answers
  exactly as the city it was saved from did (the road is an ordinary edge, so **no save version change**).
- **The warning is a warning.** `msg.roads.notLinked` ("Not linked to the city yet") sits in the pill beside
  the length and price, while hovering and while dragging; the road still builds and pays as usual, and the
  text goes as soon as the road touches the linked network. An empty city has nothing to link to, so it never
  warns.
- **The starting road is the map's, not the player's action:** one ordinary edge of `roads.json`'s
  `startingRoad.typeId` (street), free, not an undo step, and it cuts the trees under it like any road.

## 2026-11-16 — A road end is the road's own width (owner decision; built by Freebuff, unreviewed)

- **No pads at the sides of a road end.** The owner first asked for a paved end and then, seeing it in play,
  asked for the side pads to go ("it makes the road seem unusual"). A free end is now closed by a kerb strip
  across the road, exactly its own width: kerb top, a face down to the grass, and nothing wider.
- **The turning head and its data are deleted**, not hidden: `turningHeadOutline` in `roadLook.ts`, the head
  loop in `roadMesh.ts`, and `turning.headLengthMeters / noseMeters`, `look.turningLook` from `roads.json`.
  Dead look data is a trap for the next session.
- **The C-2.5 turning-circle rule stays.** `turningCircles` still gives every dead end its radius (a U-turn
  needs the room); nothing visual uses it any more, and the unit tests keep it honest.
- **No dark line across an end.** It read as a black bar in play; the kerb alone closes the end.

## 2026-11-16 — Every flat or walled strip is wound to the way it should face (owner report; built by Freebuff, unreviewed)

- **A face's winding, not its normal, decides its light.** The road is one merged mesh drawn with
  `THREE.DoubleSide`, and three.js turns a back-facing triangle's normal over in the shader. A strip pushed
  with one fixed index order therefore gets lit as if it faced **down** on one side of the road: that is why
  the kerb was cream on one edge and black on the other (owner report 2026-11-16).
- **`facingTriangle(a, b, c, nx, ny, nz)` is the rule now** for anything built by hand: it winds the triangle
  so its face points along the normal the data wants (up for a kerb top, the inward normal for a kerb wall),
  whichever way the points came in. Kerbs, kerb walls and the pad's kerb ring use it. Zero-area triangles are
  dropped rather than pushed with a meaningless winding.
- **A dead-end pad is built on the asphalt as drawn, not on the graph line.** A two-cell road's band sits
  half a cell (4 m) to one side of its node line (`edgePath`), so a pad on the line left a wedge of apron on
  one side and none on the other. The pad now takes its centre and direction from `edgePath`, the same line
  the band uses, so the two can never disagree. One-cell roads are unaffected.

## 2026-11-16 — A dead end is a kerbed head with a paved apron (owner report; built by Freebuff, unreviewed)

- **The owner asked for the reference picture's road end**: a wide, kerbed, stone-paved pad instead of a road
  that just stops. The plain asphalt disc (F-2.5 bulb) became a **head**: it flares out from the road's own
  half width over `turning.headLengthMeters` (6 m, **PROPOSED**) and rounds off past the end point.
- **The outline is anchored to the road, never across it.** The flare starts at exactly the road's half width
  and widens forward, so the head can never cut a road in two, and its length is clamped to the road's own
  length minus the radius, so two heads on a very short road cannot reach each other.
- **The end is square** (owner decision, 2026-11-16, after seeing the first round nose). The pad flares out
  and then runs straight on for `turning.noseMeters` (4.5 m, **PROPOSED**) and closes with a square front; it
  is still as wide as the turning circle, so a U-turn still fits at the widest part.
- **A stone apron sits inside the kerb** (`look.turningLook.pavingWidthMeters` 1.5 m, `pavingColor`,
  `pavingMix` 0.6), with a dark edge line where it meets the asphalt: that is what makes the end read as a
  paved place. All of these are **PROPOSED** look numbers; nothing about price, graph or saves changed.
- **Still derived from the live graph, still laid on the ground.** The head comes from `turningCircles` like
  before (no stored state), and its asphalt and kerb follow the ground under each of their own points, so the
  F-2.5 hillside fix holds. It is merged into the one road mesh: no new draw call, no per-frame work.

## 2026-11-16 — The road's own look (F-2.5), and the turning-circle bulb on a hillside (owner report; built by Freebuff, unreviewed)

- **All look numbers live in `roads.json` `look`.** Lamp spacing (24 m, the spec's number), lamp sizes and
  colours, kerb width and height, paint widths and colours, the bay ticks and the far-zoom edge colour are
  data. The lamp, kerb and paint sizes are **PROPOSED** look values; only the 24 m spacing comes from the spec.
- **The furniture is merged into the one road mesh.** No instanced meshes, no second draw call and no
  per-frame work: a lamp is a handful of quads in the same buffer as the asphalt. `?quality=low` drops the
  lamp arms and heads, the kerb walls and the bay ticks, because the spec asks for a cheaper low quality.
- **A surface only tints its road's own colour.** Asphalt leaves the type colour untouched; the other five
  pull it towards their own colour by a data `mix`, so two types of the same surface still differ. Cosmetics
  only, no price — the roads spec calls the surface a cosmetic option. **Repaint of an existing road is not
  built**: the spec says "with Repaint for existing roads" but gives no rule for an edge the upgrade and
  bulldoze paths also touch, so it was not guessed (question in `docs/reviews/f-2.5-for-claude-review.md` §6).
- **Lamps stay off structures and out of water and junctions.** A bridge and a viaduct already carry a
  railing; a lamp on one raised geometry above the deck and broke the F-2.4 look tests. The spec's rule is
  that a lamp must not float over water, so the check is `lampSpotAllowed` with a 9 m junction clearance.
- **"Undone: Road" is our wording** (`toast.undone` = `Undone: {name}`, the name from the command's own
  label key). The phase row wrote "Undone: road"; the command label is capitalised, so the toast is too.
- **The turning-circle bulb follows the ground, not the highest point under it (owner report 2026-11-16).**
  The first version drew one flat disc at the highest ground under the whole bulb, so on a hillside the
  downhill half hung in the air; its rim was also flat paint raised by the kerb height with no wall. The
  bulb now uses the same rule as the road band — each of its own points takes the ground under it — and sits
  at the deck height on a level or constant-grade road. It has a kerb ring, an inner kerb wall on High and
  an outer face down to the grass, so it reads as a paved road end rather than a floating ring. This is a
  **look** change only: the C-2.5 geometry (radius, which nodes get one) is untouched. The 2.5 m extra
  radius is still **PROPOSED**.

## 2026-11-16 — Bulldozing with a box, and what a roundabout's centre means (C-2.5; built by Freebuff, unreviewed)

- **One removal core for a click and a box.** `planRoadRemoval` in `src/engine/roads.ts` takes the set of
  cells to clear, cuts every road that crosses them, rebuilds the kept pieces (structure and levels kept),
  prices the removed stretch, applies the road refund rule (100 % same day, 50 % later, none in Sandbox),
  and returns the whole edit as one plan. The single click and the C-2.5 drag box both go through it, so
  the two can never disagree, and one box is one undo record.
- **A box that contains a building or scenery is refused as a whole** (`msg.place.blocked`), not skipped
  over. The spec does not say what a box over a house should do; leaving a house standing in a hole that
  the player asked to clear felt worse than refusing, and a bulldozer that quietly spares things is how
  players lose trust in it. Open for the owner to change.
- **More than 10 road tiles asks once.** The spec's "confirm for drag-box over > 10 items" is applied to
  the road tiles the box will actually remove (`BULLDOZE_CONFIRM_TILES`), shown with the total refund.
- **A roundabout's centre cell is not cut when the bulldozer takes the roundabout.** The record is what a
  roundabout *is*; the arms meeting there run over the centre cell. Removing the record must leave the
  arms joined at a plain junction (exactly what the roundabout tool's own Remove does), so that cell is
  skipped by the cut and the refund is the roundabout's own `builtCost` plus nothing for road tiles.
  Found while playing: the first build cut all four arms and left the picture looking fine with a broken
  graph underneath.
- **Turning circles are derived from the live graph, never stored.** `turningCircles(world)` lists every
  node with exactly one edge and its radius (half the road's width + `roads.json` `turning.extraRadiusMeters`).
  A removal therefore can never leave a floating circle, and a new dead end always gets one. The radius
  **2.5 m is PROPOSED**; F-2.5 draws the bulb and the owner can judge the size then.
- **Replace / Repaint is not built, on purpose.** The approved `bulldoze-undo.md` has no rule for a box
  that covers only part of another road type, so nothing was guessed; the question is in
  `docs/reviews/c-2.5-for-claude-review.md` §6 for the owner.

## 2026-11-16 — A crosswalk starts at the asphalt, not at "half the widest road" (owner report; built by Freebuff, unreviewed)

- **The complaint:** white stripes inside the crossing, stripes floating off it, and a tilted band where a
  curved road joined another (owner screenshot of three junctions).
- **Cause:** the walk began at half the widest road's width from the **node line**. A two-cell road is drawn
  half a cell to one side of that line, so its asphalt reaches 4 m further on one side than the other; and a
  curved arm's band used the straight line to its far end instead of its tangent.
- **Rule now:** each arm's walk begins past the **drawn band of every other arm** (sampled across the arm's
  full width) plus `crosswalk.startMeters`, and follows the **tangent** at the node. Paint only — no junction,
  price or save rule moved.
- **Consequence accepted:** the junction's asphalt is itself offset when a two-cell road meets it (the F-2.2
  half-cell band shift), so the four walks frame an offset rectangle. Fixing that means moving the asphalt,
  not the paint, so it is left for the owner to judge in play (`REVIEW:` in
  `docs/reviews/crosswalk-placement-fix.md`).

## 2026-11-16 — Two decks must clear each other by 6 m (owner report: bridges colliding)

- **What the owner saw:** two bridges built across the same water crossed in one spot, with both decks and
  their railings cutting through each other (a jumble of torn triangles at the crossing).
- **Cause:** the C-2.4 check refused two structures only when their decks were within **1 m** of each other.
  A second bridge held **between 1 m and 6 m** above the first was therefore allowed, and the upper deck,
  its fascia and its railing ran straight through the lower one. The check also only looked where the two
  straight centre lines crossed, so an **L corner** landing on another bridge (and the arc piece of an L,
  which skips the check) went unnoticed.
- **The rule now:** any deck may cross another only when the surfaces are at least **6 m** apart — the bridge
  clearance in `structures.json`, the larger of the two structure clearances. Between 0.5 m and 6 m the drag
  is refused with the new `msg.structures.bridgeClearance` ("Two decks need {metres} m between them to
  cross. Raise one of them, or leave a gap."); within 0.5 m it is the old `msg.structures.sameLevel`.
  A **join** at another structure's end node is not a collision, so a bridge can still grow from a bridge's
  end, and dragging along a bridge (the replacement path) now runs the same check.
- **Where it is checked:** on the **cells the road claims**, not on the two centre lines, so every shape
  (straight, L, arc, pencil) and every gesture (a corner landing on a deck) is covered by one rule.
- **Not changed:** prices, the save format and the renderer. An **existing** city that already has two decks
  cutting through each other keeps them; bulldozing one tile of either bridge and redrawing it is the way out,
  because drawing at two nearly the same heights is now refused.

## 2026-11-16 — A corner tighter than the road is wide is a square corner (owner report; built by Freebuff, unreviewed)

- **The complaint:** wide roads ended in a circle. The cause was not art: a "Straight (L)" drag that ends one cell off its line rounded its corner with a radius shrunk to fit the 8 m leg, so a 16 m road curled through an 8 m arc and closed on itself.
- **Rule:** the corner is rounded only when the radius is at least the road's own width. Below that the two legs run straight into the corner and meet there (the same path a corner that lands on another road already takes). Data-driven: no new number, it uses `widthCells × cell size`.
- **Rejected: refusing short-legged Ls.** A drag that ends a cell off is normal play; it should build, and a square corner is honest about what the two legs are.
- **The join patch is now the outline of the roads' own end corners** (convex hull) instead of a disc of the road's half width, which stuck out past a bend. No rule depends on it.

## 2026-11-16 — The road hover outline follows the footprint, not the cursor (owner report; built by Freebuff, unreviewed)

- **The complaint:** a wide road's green square looked off-centre, and a two-cell road can never be centred on the cursor — it claims whole cells, so the cursor always sits on one corner of its 2 x 2 block.
- **The fix is the outline, not the rules.** The faint grid is now the marker grown by one cell on every side: 3 x 3 around a one-cell road, 4 x 4 around a two-cell one. Drawn that way the marker is always in the middle of it, and the owner's earlier rule (wide roads sit on a 2-tile block, `roadBlockStart`) is untouched.
- **Rejected: moving wide roads to follow the cursor.** It would let a 4-lane road sit between the tiles of 1 x 1 roads, and it would have to change what the press builds, not just what is drawn.

## 2026-11-16 — Piece F-2.4: the look of a bridge, a pier and a portal (built by Freebuff, unreviewed)

- **The renderer reads the style, it never chooses it.** `roadMesh` calls `waterRunAlong` and `bridgeStyleForSpan` from `src/engine/structures.ts` — the same two calls the planner makes — so a beam, arch or cable bridge can never disagree with what the pill says.
- **An arch is drawn as an arch under the deck.** Two ribs spring from the water at the banks, rise to 0.9 m below the deck at midspan and carry it on posts every 16 m. Trying to show an arch *above* the deck would be a different bridge type; from the game's 3/4 camera the ribs read as a low arc, which is honest.
- **Cable-stayed spans get two pylons at a third and two thirds**, 18 m tall, with cables every 12 m within 72 m of each tower. Both numbers are art data in `structures.json`, not rules.
- **A portal is a frame plus a dark mouth and two wing walls.** Nothing is cut into the terrain, so the mouth is a shaded face; that keeps the tunnel rule (deck below ground) untouched while still reading as an entrance.
- **A pier is a shaft with a wider cap and footing.** Simple boxes; no chamfer at this art budget.
- **A two-cell road's drawn band is half a cell off its line** — so the renderer now tests water across the road's whole width, not just under the line. This fixed a real C-2.4 bug: a boulevard bridge was drawn following the ground, with no level deck. Rules, prices and saves are unchanged.

## 2026-11-16 — Piece C-2.4: bridges, viaducts and tunnels (built by Freebuff, unreviewed)

- **A structure is a property of the road edge, not a separate object.** `RoadEdge.structure` holds `bridge`, `viaduct` or `tunnel` (null for a plain road); the deck height lives in the existing `levels` array as `profile: 'level'` with both ends equal. One command builds it, one undo removes it, and the save only gains that one field (version 3 → 4, migration fills null).
- **Choice order is fixed and lives in `planBetween`:** below ground and level ⇒ tunnel (and water below ground is still `tunnelWater`, never a bridge); water ⇒ bridge; a level fill of 4 m or more ⇒ viaduct. That order is why a tunnel under a river is refused instead of silently becoming a bridge, and why a level road over water is a raised bridge rather than a viaduct.
- **Bridge style follows the span, not the road type.** Beam up to 64 m, arch up to 128 m (1,000 residents), cable-stayed up to 256 m (10,000 residents); the longest run of water under the drag is measured every 2 m and compared with the road type's own maximum, which still refuses with `msg.roads.spanTooLong`. Art for arch and cable shapes is F-2.4.
- **Prices:** a structure pays the normal price, then × 3 (bridge, `structures.json`) on its water tiles only, or × 4 (viaduct) and × 6 (tunnel) on every tile. Grade counts as 0 for a structure, because a deck is level by definition — so a bridge is never charged for climbing.
- **Structures do not make junctions.** Roads passing over or under each other skip the junction pass entirely; two structures meeting at the same height are refused with `msg.structures.sameLevel`, and a road may build through cells that only a structure claims (it passes underneath).
- **Clearance 6 m, navigable 12 m unused.** The spec's 12 m navigable clearance is in data with no reader yet, because the game has no navigable channels; the harbour step will read it.
- **Replacing a bridge is one drag, one command, one undo.** Dragging along an existing bridge keeps the road type, replaces the span, and charges only the difference (nothing when the span is unchanged).

## 2026-11-15 — The road surface: a full-width band, joined at the point (supersedes the cell version below)

- **Why it changed twice in one day:** the owner first asked for the road to fill the tiles it occupies (it was a narrow ribbon half a cell off the grid), then asked for bends and diagonals to stop looking like stairs. Those two cannot both be true — a surface that fills whole tiles *is* a staircase on a diagonal — so the build keeps the band and makes it line up with the tiles instead.
- **What the band does now:** it runs down the middle of the claimed cells and is **exactly as wide as them** (8 m for a one-cell road, 16 m for a two-cell road, where it used to be 1.2 m narrower). On a straight road the drawn edge is therefore the tile edge. Curves and diagonals stay smooth.
- **The end extension follows the drawn line, not `from`/`to`.** `edgePath` samples an edge from its low end to its high end, which is not always the order the edge was built in; the first version matched the free/joined test to `edge.from` and `edge.to`, so half a cell of road was added at a joined end and missing at a free one (found by the owner's 3 x 3 ring: the fill road stopped in the middle of the hole). The band now works out which end of the sampled path belongs to which point and extends only the free one.
- **Free ends reach the tile edge.** A road end with no other road on it is extended half a cell along its own direction, so the surface covers the whole end tile instead of stopping at its middle (the old "ends look half a tile short" finding). A joined end is not extended — the join patch covers that area instead, so nothing spills onto a neighbouring tile.
- **Joins are a round patch at the point.** Where two or more roads meet, the best road there draws a disc of its own width over the point. This closes the corner at any angle and replaces the old cap that was drawn at both ends of every edge and flickered as a black disc (RT-09); it is also drawn only once per point, not once per road.
- **Owner decision, 2026-11-15: smooth roads.** Both looks were built and shown side by side; the whole-tile surface reads as stairs on a diagonal, so it was dropped. The known cost of the choice: on a diagonal or a curve the band covers the claimed tiles only partly, and a little grass shows at the steps. Kerbs and corner art in 2.5 can soften the band further without changing this decision.
- **Not changed:** which cells a road claims, prices, refusals, the graph, the save format, the hover preview.

## 2026-11-15 — The road surface was drawn from the cells it claims (FIRST ATTEMPT, replaced above)

- **What the owner saw:** the road "is not in with the tile", and where it curved "the tile is filled half only", so the claim and hover squares read as half filled. The surface was a ribbon on the centre line: half a cell off the grid, starting and ending at the middle of the end tiles, and narrower than the cells it owns.
- **What it is now:** one **full-cell quad per claimed cell**, coloured by the best road at that cell, so the drawn road and the tiles are the same thing. The quad splits on the same diagonal as the ground mesh, which keeps the surface parallel to the terrain triangles under it (RT-10) and means hills cannot poke through.
- **Junctions:** a cell claimed by two roads is drawn once (higher `upgradeRank` wins, then the lower edge id). The round end caps and their `CAP_SIDES` fan are gone, so the flat black disc at joins (RT-09) cannot come back, and a free road end now reaches the edge of its tile instead of stopping at its centre.
- **Raised roads:** a level or constant-grade road is drawn at its deck height and gets a plain bank from the deck down to the ground on every side that faces open ground; between two raised cells no wall is drawn. Wall and bank art is still 2.5.
- **Consequence to accept:** a diagonal or curved road is a **staircase of whole tiles**, not a smooth band. That is the price of the surface matching the grid the player sees (claims, refusals, hover square); kerbs and corner art in 2.5 can round the look without moving any cell.
- **Not changed:** which cells a road claims, prices, refusals, the graph, the save format, and the hover preview (it already drew the claimed cells). No number moved.

## 2026-11-15 — Piece F-2.2: the road panel's settings row (built by Freebuff, unreviewed)

- **One row, four groups, the same for every shape.** Shape (4 buttons), height profile (3 buttons), the level stepper and the sides sit in the panel's existing settings row (`.road-settings`, `data-testid="road-settings"`), styled like the terrain panel's Size / Strength / Edge row. The row's groups wrap, so at 375 px the panel stays inside the screen (checked by a browser test).
- **Buttons, not more cycling keys.** C-2.2.4 made the keys cycle; the panel shows the three shapes / profiles / sides at once with the current one pressed (`aria-pressed`), because a cycle button cannot tell you what the other choices are. **G**, **V**, **M** and **Shift+M** are unchanged and now keep the pressed button in step, since both read the same state.
- **The group keeps the old test id.** The row used to hold one button with `data-testid="road-shape"`; the group now carries that id and each shape button has `road-shape-<id>`. The older browser tests look for the text inside the group, so they still pass without being rewritten.
- **The stepper stays shut outside Level.** It reads the profile and is disabled in Follow ground and Constant grade with a tooltip saying why, instead of silently doing nothing (that is C-2.2.4's rule, not a new one). The click modifiers are read from the button event, so a click is 5.4 m, Shift 1 m, Alt+Shift 0.5 m — the same three steps as PgUp / PgDn, Shift and Alt+Shift.
- **The stepper shows the offset, not the absolute height.** "+5.4 m" is what the buttons change (the level height relative to the ground under the drag's start). The absolute height is already in the pill ("level 12.6 m"), and only the plan knows the ground under the start, so the panel does not compute it.
- **The side view is a picture of numbers the plan already sends.** `RoadProfileSketch` draws two paths in a 96 × 32 box: the road line (flat for Level, leaning by `gradePercent` for Constant grade) and a dashed ground line that leans the other way by `cutMeters` / `fillMeters`, so a level road cut into a hillside reads as one. It appears only when the plan actually reports a cut, a fill or a grade over 1 % — a bare line on flat ground read as a divider while playing, so it is hidden there. It is capped (8 px of cut/fill, 8 px of lean) so the little sketch never draws outside its box, and it invents no rule — no geometry, no prices, no heights.
- **The panel is wired, not given rules.** `GameScreen` gained `chooseRoadProfile` / `chooseRoadSide` / `setLevelExact` beside the existing cycling callbacks and passes them down; `window.__terraRoad` gained `setProfile` / `setLevelOffset` / `setSide` next to the getters C-2.2.4 added. No file under `src/engine` changed, and no road is planned, priced or saved differently.
- **A road end one cell away is still a join (F-2.2-B03, engine change, after the owner played it).** `snapAtPoint` only looked at roads on the pointer's own cell, so a drag that started on the empty cell *between* two road ends found nothing and the "fill" it built touched neither road — the owner's report that the gap could not be closed in the same direction. It now also accepts a road point on an **adjacent** cell within one cell + 0.5 m (`touchingNode`); a point two cells away is never taken, so roads are still joined by drawing to them, not by drawing near them. When both ends of a drag snap to the **same** point (pressing in a gap, then dragging onto one of the two ends) `planRoad` gives the start the other end it touches, because the drag would otherwise be 0 m long and refused as "too short". Numbers, prices, the 8 m minimum and the save format are untouched.
- **Not built, on purpose:** the surface picker (2.5); wall and bank art (2.5); an undo record for a profile or side change (the profile is only read when a road is drawn, so there is nothing to undo); bridges, viaducts, tunnels (2.4); junctions (2.3).

## 2026-11-15 — Piece C-2.2.4: Height profile, level stepper, steep override, side treatment (built by Freebuff, unreviewed)

- **One design line per drag.** The profile is chosen once per drag, not per stretch: `planRoadShape` works out where the whole drag would run, and every piece (a straight leg, the corner arc, each pencil stretch) is then planned against that line. `follow` is the old path exactly — the design line is `null` and nothing below runs — which is why follow-ground roads behave and cost as before.
- **Level = ground under the drag's start + the stepper.** Absolute metres above sea level, written to `RoadEdge.levels` as `[from, to]` (equal for a level road). This is what the stepper moves, so a level road's height no longer depends on the terrain along it: the pill says "cut N m · fill N m" instead.
- **Constant grade = one tilted plane between the drag's two ends' ground heights.** Over an L or a pencil the ends are still the drag's ends, so the legs carry different grades and the steepest leg is the one the limit and the override apply to. The alternative (a constant grade measured along the path) was rejected: it needs the pieces' lengths before the pieces exist, and it would make an L's grade disagree with the two points the player picked.
- **A cut is refused; a fill is allowed.** A design more than 0.3 m below the terrain is `msg.roads.belowGround` with the offending cells red — cutting and tunnels are step 2.4. Filling is built and drawn: the mesh puts a plain bank from the deck down to the ground on both sides so a 5.4 m level road does not float. Consequence the owner should know: on a hillside a level road can go downhill only until 2.4 arrives.
- **The steep override (Shift+V) raises the limit for every type and costs ×2 — but only above the type's own limit.** A flat road with the override on costs exactly the same as without it, and the multiplier is applied after the existing slope-cost table, so the price never depends on which was applied first. Both numbers live in `roads.json` (`steepOverridePercent` 15, `steepOverrideCostMult` 2).
- **V is taken by the armed road tool.** `tools.yard` already owns V and the first binding wins, so the profile cycle cannot live in `hotkeys.json`; the keydown handler intercepts V before the action lookup, only while a road tool is armed, and hands it back to the Yard panel everywhere else. `road.profile` stays in `hotkeys.json` for display only.
- **Side treatment is data, not art.** `M` / `Shift+M` write `slope` / `wall` to both `sideL` and `sideR` of every edge of the drag, so the choice is saved and a later update can draw it. `auto` writes nothing, which keeps old saves and existing roads spelled the same. The mesh bank is deliberately identical for all three choices.
- **Stepper steps are the owner's:** 5.4 m (one floor of a building), Shift 1 m, Alt+Shift 0.5 m, clamped to ±7 steps each way (`maxLevelSteps`), the same 7 levels the viaduct notes use. In grade or follow profile the stepper does not move anything and says so in the pill (`road.preview.levelOnly`) rather than silently doing nothing.
- **Save format unchanged.** `profile`, `levels`, `sideL` and `sideR` were already in the saved edge; no version bump, and old saves load with `follow` / `auto`.
- **Not built, on purpose:** cutting, bridges, viaducts and tunnels (2.4); crossings and junctions (2.3); the panel's shape/profile/level buttons and a side-view drawing in the pill (F-2.2 — the state is exposed on `window.__terraRoad` for those buttons); wall and bank art (2.5); undo of a profile change (the profile is only read when a road is drawn).

## 2026-11-15 — Piece C-2.2.3: Pencil Curve (built by Freebuff, reviewed by Claude)

- **The trail is the road.** Pencil Curve is the fourth shape (**G** cycles Straight → Free → Arc → Curve). Press, drag freely, let go; what you dragged becomes one road. Before it becomes a road the trail is tidied: points closer than one cell are dropped, it gets two gentle averaging passes with both ends held exactly where you pressed and let go, then it is cut into stretches of about 16 m. Each stretch is a straight line when the trail is straight there, otherwise an arc through the point in the middle of the stretch. A stretch that strays more than 2 m from its line or arc is split in half and refitted, so a real corner gets its own small stretch instead of being smoothed away. All the numbers live in `roads.json` under `pencil`.
- **The road is a chain of ordinary edges.** Each stretch goes through the existing `planBetween` (so house, water, steep, 8 m minimum, money, off the map, snapping and the "already there" rule behave exactly as for straight roads) and the stretches are joined with `combinePlans` (one price, one undo step, redo, trees counted once). `RoadEdge.curve` is still a point ON the arc, so **the save format is unchanged** and older saves load as before.
- **The minimum radius is judged on the trail itself, not only on the fitted arcs.** Reason: a 90° corner drawn at one-cell steps would otherwise be built as two straight edges meeting at a sharp point, and no radius check would ever see it. The rule now measures the smallest circle through three points in a row of the smoothed trail and refuses with `msg.roads.tooSharp`, with the tight bend the only red cell. The fitted arcs are checked again by `planBetween` as a second guard. Consequence to know: **smoothing widens a bend slightly**, so a trail drawn just under the limit can pass.
- **A self-crossing trail is refused** (`msg.roads.invalidShape`, red at the crossing). This includes a trail that comes back to where it started: the closing move counts as running into itself. Drawing out and straight back along the same line is refused too. If the owner wants "out and back" to build the first half, that is a later decision, not a guess made here.
- **Only the two ends of a trail join the road network.** The joints between stretches stay free points, because a road is only cut by a junction (step 2.3). So a pencil road can start and end on existing roads, but crossing a road mid-trail is still the interim "a road is in the way" refusal.
- **What the player sees.** The pill during a drag reads like an arc's: metres, price, "turn N° · radius N m". A refused trail keeps its metres and price (F-01), with red only where the fault is. The price of a trail whose stretches could not be priced is estimated from its fitted length, so the pill never goes blank.
- **Every fitted stretch is at least as long as the smallest road (8 m).** Smoothing pulls the last trail point toward its neighbour, so the final stretch could come out at 6 m, and the 8 m minimum would then refuse the whole drag (Claude review F1). The fitter now drops the anchor before the last one while that would happen, so the last stretch takes the stub in. Proven by test: with the rule switched off the review's 11-tile staircase trail builds nothing; with it the road builds.
- **Guard rails.** The trail stops growing at 512 points (about 4 km) so a runaway drag cannot slow the game; it refuses nothing, the road just stops following the pointer. Shift does nothing in pencil mode (it still snaps the other shapes to 15°).
- **Pencil corners must be rounded.** A corner drawn as two straight runs is refused as `tooSharp` (its trail bend is 8.6 m against a Street's 12 m). This matches the rule rather than being a bug; rounding such corners automatically is offered as a follow-up, not built.
- **Not changed:** no road price, catalogue number, save version, or spec text. `roads.md` aspect 5's "Curve is a pencil tool" line is built but not yet marked "built/tested"; that happens at step 2.6 like the other aspects.
 Plain language.

## 2026-11-15 — Piece C-2.2.2: Arc, minimum radius, rounded L corner, and the C-2.2.1 fixes (Claude)

- **Arc = three points.** Click the start, click a point the curve passes through, click the end (a drag also works for any click). The road is the circle through the three points (`src/engine/roadCurve.ts`). `RoadEdge.curve` holds that middle point (`{cx, cz}` = a point ON the arc), so the save format did not change and old saves with `curve: null` load as before. Esc or right-click goes back one point (middle point, then start); only then does the next Esc put the tool away. Before the middle point is picked the ghost is a straight guide line. Three points in a line make a straight road.
- **Refusals.** Radius below the type's `minRadiusMeters` → `msg.roads.tooSharp` ("needs a turn at least N m wide"); the whole drag is red because the fault is the whole bend. A bend turning more than 270° → `msg.roads.invalidShape`, bad cells are those near the two ends where the arc folds back on itself. A 3-point arc cannot cross itself in any other way. Every other rule (house, water, steep, money, off the map) works along the curve.
- **Rounded L corner.** Straight mode's L is now straight stub + arc + straight stub (up to 3 edges, 4 nodes, one undo step). The corner radius is the type's `minRadiusMeters`, shrunk when a leg is short (`cornerCut`): it never refuses an L on its own, and a stub that would be left shorter than the 8 m minimum is dropped instead. The corner arc is validated like any other piece, so a house tucked inside the corner is now free while one on the arc is red. The pill still shows the two legs ("64 + 24 m (86 m in all)"); the total is the real built length, a little less than the legs' sum because the corner is cut.
- **Wide roads (F-03).** A wide road now claims the thin walk along its line plus every cell whose centre is under the drawn 16 m ribbon. The ribbon sits half a cell to the left of the centre line (looking from the lower end), as a true perpendicular offset, the same for lines and arcs. Test at 0°, 27°, 45°, 60°.
- **Numbers on refusals (F-01/F-02/F-06/F-08).** A refused road carries the whole drag's length, price, trees and worst grade; the pill reads "{reason} · 64 m · ◉ 675". Pieces of one road are summed once and a tree on a joint is priced once.
- **Shape is visible (F-05, owner choice).** Straight stays the default. The road panel's settings row shows "Shape: Straight (L) · G" (a button), and **G** cycles Straight → Free angle → Arc. Changing shape drops a half-drawn road.
- **Shift (F-07).** The preview is redrawn the moment Shift goes down or up, and when the window loses or regains focus.
- **Mesh (F-04).** Ribbons follow the curve and the ground. The cap that fills a joint was wound face-down; now face-up. Only the best road at a node draws the cap (no two greys), and two roads meeting in a straight line (a rounded corner) get no cap at all.
- **Limits, on purpose, until junctions (2.3):** a curved road cannot be joined on its side (only at its ends); a drag along an existing curve can only be "already there" if every cell is covered; the wide-road ribbon of a straight stub and the arc beside it can sit on different sides of the centre line at a corner (the side comes from each piece's direction): look at it in the wide-L review picture before 2.3.
- **Docs.** `docs/specs/terrain.md` now says Tough is × 1.25 (one shared `buildCostMult`), as the owner decided on 2026-11-15, instead of × 1.5 with the removed key. F-10 (toast over the live line) is carried.

## 2026-11-15 — Step C-2.2a: refused drags mark only the bad cells; two-step Esc; click message; local grid (Claude)

- **Red cells only where the fault is.** `planRoad` now returns `badTiles` for refusals that sit in particular cells: a building or scenery, water, a road in the way, a stretch that is too steep. The whole drag stays on screen in neutral grey; only `badTiles` are red and hatched (a second footprint layer in `CityScene`). Refusals about the whole drag (not enough money, off the map, too short) keep the whole footprint red. Every stretch of a drag is now checked, so all offending cells show, not just the first one; the reason text comes from the first refusal and the red cells are all stretches refused for that same reason. The pill keeps length and price beside the reason (unchanged label code).
- **Crossing a road (interim, until C-2.3):** the reason is `msg.roads.crossingLater` ("A road is in the way. Crossing roads arrives in the next update."), with the crossed cells red. If a building is also in the way, the building is named instead.
- **Two-step Esc (C16):** with a road drag in progress, the first Esc drops only the drag; the next Esc (or a right-click with no drag, already working) puts the tool away. The hint "press Esc to put it away" stays true.
- **Click without a drag (C8):** the pill shows `msg.roads.tooShort` in red for 2 seconds (`pillNote` in `GameScreen`); starting a new drag clears it. Pointer-up after a real but too-short drag still uses the toast as before.
- **Faint local grid (C7):** 5 x 5 cells of thin white lines draped on the ground around the hover tile while a road tool is armed (`CityScene` `localGrid`). Fixed size, cheap (60 line segments, rebuilt only when the tile changes).
- **Not changed:** steep refusals mark the whole stretch (grade is measured per stretch, not per cell); the terrain-panel chip hover bug stays for a HUD pass. `docs/specs/roads.md` aspect 19 now lists the new prices.

## 2026-11-15 — Step 2.2a: our own road prices, our own tab names (F-2.2a, built by Freebuff)

Owner answer Q6 ([`reviews/phase-2-roads-vs-cityrt-live.md`](reviews/phase-2-roads-vs-cityrt-live.md) section 6). Our 12 prices used to be another game's list, and so did the four tab names. Both are now our own writing. Data and text only: no road rule, shape, check or save format changed.

**The price rule in plain words.** A tile's price starts at a base of **45 Coins** for one plain lane on one cell of ground. Three things multiply it:

1. **Lanes:** 1 lane ×1.00, 2 lanes ×1.45, 4 lanes ×2.55. A people-only street counts as 1 lane.
2. **Width:** a 1-cell road ×1.00, a 2-cell (wide) road ×1.10 — a wide road pays for the extra strip of land and kerb.
3. **Class mark-up:** what the road is for and how much finishing it carries — plain local street ×1.00, a one-way pair ×1.20, a paved people street ×2.30, a kerb-side street ×2.35–2.68 (trees, parking bays, sidewalks, a named main street), a motorway-class road ×1.55–2.35, and a motorway ramp ×4.75 (it is short but every tile of it carries merge lanes, barriers and signs).

The result is rounded to the nearest multiple of **5 Coins**, so no price looks like a copied exact figure and every price is easy to read at a glance. Upkeep per tile was **not** changed: the money balance and the upkeep side of the economy stay exactly where the owner approved them.

**The checks the rule had to pass** (all are automated tests in `src/ui/RoadPanel.test.tsx`):
- no type keeps its old number, and no type takes any number from the old list;
- every price stays within **±25 %** of its old price, so the game's money balance is unchanged in practice;
- the **order** is kept — a walking street and the one-lane one-way stay the cheapest, the highway stays the dearest, and every step between them is in the same place as before;
- every price is a whole multiple of 5.

**Old → new price per tile (Coins):**

| Type | Old | New | Change |
| --- | --- | --- | --- |
| One-way street (1 lane) | 50 | **45** | −10 % |
| Street | 60 | **65** | +8 % |
| Wide one-way street | 70 | **80** | +14 % |
| Walking street | 90 | **105** | +17 % |
| Boulevard | 140 | **125** | −11 % |
| Tree-lined street | 150 | **155** | +3 % |
| Street with parking | 160 | **170** | +6 % |
| Main street | 165 | **175** | +6 % |
| Four-lane road | 180 | **195** | +8 % |
| Highway ramp | 200 | **215** | +8 % |
| Avenue | 240 | **235** | −2 % |
| Highway | 320 | **295** | −8 % |

**Why these numbers and not a rounder set:** the old list itself rises in steps that a pure lane/width formula cannot follow (a ramp cost four one-way streets, and a boulevard cost less than a four-lane road). Since the owner asked to keep every price within ±25 % of today's, the class mark-up column is how the curve keeps its shape while the exact figures become ours. The mark-ups are our own choice and can be tuned later without touching any rule.

**Tab names (English only; ids and test ids unchanged):**

| id | Old label | New label |
| --- | --- | --- |
| `streets` | Streets | **Local** |
| `curbside` | Curbside | **Kerbside** |
| `wide` | Wide | **Main roads** |
| `highway` | Highway | **Motorway** |

The type names inside the tabs were already our own writing and did not change. `docs/specs/roads.md` aspect 5 now lists the new names.

## 2026-11-15 — Phase 2 work split: Freebuff builds the low-risk parts ("Option B")

**Owner rule (chat, 2026-11-15):** to save Claude tokens, Freebuff may now build Phase 2's data and text (prices, names, English strings), panel UI with no road rules, art and looks (lamps, markings, kerbs, bridge decks, pillars, portals, roundabout islands, far-zoom colour), and tests, bug hunts and reference comparisons. Road shapes, the road graph, placement checks and refusal logic, structures placement, junction/roundabout placement, drag input, undo, saves and the city-link check stay Claude-only. **Why:** most remaining Phase 2 sessions are looks, panel and data work; the hard logic is a small set of files. **Safety:** each Freebuff piece names its allowed files, stops and writes a "needs-claude" note when it hits Claude-only code, and is reviewed by Claude (diff + tests) before the owner commits. Written into AGENTS.md ("PHASE 2 EXCEPTION") and the build guide's master instructions; the work-split table (F-/C- pieces) is in `docs/phases/phase-2.md`. The build guide was also missing the 2026-11-14 Claude-only rule; that bullet was added with this change.

## 2026-11-15 — Roads: owner answers after the live play test vs the reference

Source: [`docs/reviews/phase-2-roads-vs-cityrt-live.md`](reviews/phase-2-roads-vs-cityrt-live.md) section 6. The owner picked the recommended option for all six questions in chat.

- **L-shape roads (Q1):** the Straight tool gets an L-shape mode — one drag lays two grid legs joined by a rounded corner. The Free tool keeps one straight line at any angle. **Why:** fastest way to lay a city block; the reference's main road gesture. Built in step 2.2.
- **Pencil curve (Q2):** "Curve" becomes a pencil tool (the road follows the pointer trail, smoothed, checked against `minRadiusMeters`). The approved 3-point curve becomes the "Arc" tool. **Why:** freer drawing without losing the precise tool. Step 2.2. Changes `roads.md` aspect 5 toolbar meaning (owner approved).
- **Click and dead ends (Q3):** a click without a drag shows `msg.roads.tooShort` ("That road is too short."), so a click is never silent. **Every** dead end gets a turning circle, replacing the "> 64 m" rule in `roads.md` aspect 4. Message in step 2.2a, turning circle in step 2.5.
- **Roundabout options (Q4):** 2 sizes and 3 centre islands (grass, tree, fountain; our own designs). Clicking an existing roundabout offers removal. This replaces the three sizes (mini / medium / large) in `junctions.md`; sizes are PROPOSED as small = 16 m and large = 28 m radius (the old medium and large). Step 2.3.
- **Link to the city (Q5):** new cities start with a road built from the map's `edgeConnections`; a new road not joined to that network shows a "not linked to the city" warning in the pill but still builds. Step 2.6.
- **Originality (Q6):** our road prices and tab names matched the reference exactly (from `CityRT Catalog Data.md`). Step 2.2a replaces them with our own price curve in `roads.json` and our own tab names. **Why:** AGENTS.md forbids copying another game's data or text.
- **Also added:** step **2.2a** (quick fixes inside the 2.1 scope) to the Phase 2 plan, before 2.2.

## 2026-11-15 — Step 2.1 bug-hunt fixes: choices Claude made

- **Trees (P2-B-03):** built to the owner rules of 2026-11-14 (`treeClearCost` ◉ 25 PROPOSED, cut on build, restored on undo, dropped again on load).
- **Overlap (P2-B-04):** built with `upgradeRank` per type (order from `junctions.md`: pedestrian < one-way < street < curbside/main street < boulevard < four-lane < avenue < highway; ramp ranks with the wide one-way). Open point 2 of the brief kept as recommended: a drag that crosses a road without a node there stays refused until 2.3. Overlap is handled when the drag runs along existing roads between nodes; a partly-overlapped road without a node is not split.
- **Wide hover square (P2-B-02):** direction is unknown before the drag, so the square shows a 2×2 block (one cell east and south) and is red if any of those cells is blocked. This can be stricter than the finished road; refine in 2.2 when the shape tools exist.
- **Money (P2-B-07, P2-B-08):** the hover refuses only below the cheapest possible road of the type (cost × cheapest ground × mode), the same number in pill and toast. All road prices are whole coins.
- **Terrain over road (P2-B-06):** a brush centred on a road cell is red. A brush beside a road stays green (the ground beside it does change); a brush over a building keeps its older behaviour.
- **Pressed without moving (P2-B-10), RMB cancel (P2-B-01), release over a panel cancels (P2-B-09), off-map red pill (P2-B-05), label flips at edges (P2-B-15), round caps at joins (P2-B-14).**
- **P2-B-11 left alone:** the Phase 0 e2e test asserts hidden bottom-bar labels at 375 px. Changing it is a HUD decision, not a road bug.

## 2026-11-14 — PROPOSED (needs owner OK): Build panels share the terrain panel's tile layout

**What:** every build panel in the game (Roads, Zones, Utilities, Services, Parks, Landmarks, Surfaces, Bulldoze, Terrain) uses one layout: header + Close, tabs, small uppercase group headings, the same small square tile (icon on top, short name, one short line with the number a player compares — usually the price), one settings row for panel-wide controls, and one live strip. Numbers that do not fit on the tile go in the tooltip and the live strip, never in a third faded line on the tile. No panel invents its own tile size, type scale, locked look or live strip.

**Why:** the terrain panel (key `\`) has small tiles with icons, a settings row and a live strip; the road panel (key `T`) ended up with wide info cards, a flat colour bar where an icon should be, three lines of 9.9 px faded text and no settings row. The owner read the two panels as two different games. Nothing in the spec or the feature standard said panels must match, so the road panel drifted while it was being built. One written rule stops the same drift in Zones, Utilities and Services, which are built by cheaper models and will be the next panels after roads.

**Scope:** it fixes the look, not the rules. Road costs, lanes, speeds, capacity, unlocks and validation are untouched; the road panel keeps its tabs and its test ids. It also closes **P2-B-12** (capacity now shown in the tooltip and live strip; the numbers already exist in `roads.json`) and **P2-B-13** (price always shown, with a "Free" tag in Sandbox).

**Built 2026-11-15 (Claude, step 2.1 panel work):** the road panel now uses the terrain tile layout with Freebuff's three recommended answers unchanged (the owner did not contradict them): short tile names, price on every tile plus a "Free" tag in Sandbox, capacity as "{n} veh/h". Tiles are 66–81 px wide and 56 px tall (70 px when locked, because of the "500 people" line) — the prep note guessed 62 px; the real height follows from the glyph + two 0.72rem lines. Icons come from `roads.json` (`icon.surface`, `icon.marks`, plus `group` in Streets) via `src/ui/roadGlyphSpec.ts` / `RoadGlyph.tsx`. Highway and four-lane roads look the same in the glyph (the data does not tell them apart except by colour); add a mark if the owner wants them distinct. The shared rule for ALL panels is still waiting for the owner's OK and `FEATURE_STANDARD.md` is not edited. Earlier text of this entry follows.

**Not built, not approved (as written before the build):** Phase 2 is Claude-only, so this entry records the proposal only; the notes, measurements, an acceptance checklist and a 5-step plan for Claude are in `docs/reviews/road-panel-ui-prep.md`, and the spec text is in `docs/specs/roads.md` aspect 5 (marked PROPOSED). The copy-ready paragraph for `docs/standards/FEATURE_STANDARD.md` is in that review file, section 11 — the standard was not edited. The three questions were answered on 2026-11-14 with the recommended options — short tile names, price on every tile (with a "Free" tag in Sandbox), capacity as "{n} veh/h" — written in on the owner's instruction to "write them in". Because the owner did not name an option, these are recorded as Freebuff's recommended answers applied on request, not as the owner's own choice; if the owner picks a different option, only the tile names, the price line and the capacity string change. The paste-ready Claude prompt is `docs/prompts/claude-road-panel-ui.md`.

**Out of scope:** P2-B-11 (bottom-bar labels hidden below 900 px) and B-08 (top-bar overflow) are separate HUD fixes; this layout change must not make them worse and does not attempt to fix them.

## 2026-11-14 — Owner rules after the 2.1 play test: trees on the route, and drawing over a road

Owner decisions given in chat after reading `docs/reviews/phase-2-step-2.1-bug-hunt.md` (they close **P2-B-03** and **P2-B-04**). Written up for Claude in `docs/reviews/phase-2-step-2.1-owner-fixes-brief.md`. **Not built:** steps 2.1+ are Claude-only, so Freebuff recorded the rules and wrote no code.

- **Trees and woods (P2-B-03):** a road through trees is **built**, and the trees in its path are **cleared automatically**. Charge a small clearing price per tree — `treeClearCost` = **◉ 25 per tree (PROPOSED** until the owner sees it in play**)**, in `roads.json`. The hover stays **green** and the label says how many trees go, e.g. `Street · 64 m · ◉ 480 · clears 7 trees`. **Undo puts the trees back** and refunds the clearing price. Scenery buildings (stone barn, fishing shed) still block: red square, same reason as today.
- **Drawing the same road over itself (P2-B-04):** it is **free and not an error**. Charge only the part of the drag that is new road. If the whole drag already lies on the same type, build nothing, charge nothing, and the label reads **“Already a Street here” in neutral grey** (a third preview state, not red). A **cheaper** type drawn over a better road keeps the better road and charges nothing. A **better** type drawn over a cheaper one is an **upgrade** and costs only the **difference** in price.
- Because these change behaviour, `roads.md` must gain these lines (aspects 3, 4, 6, 19 and 21) as part of the step, and `junctions.md` needs a type order for “better/worse” covering all 12 types (prep gap **J-06**).
- Freebuff may re-test the result afterwards (a read-only play test), but the code, the spec edits and the tests are Claude's.

## 2026-11-14 — Step 2.1 built: road graph, straight roads (Claude choices)

- **Graph, not tiles:** roads are nodes + edges in metres (`roadGraph.ts`); `world.roadCells` stays as the fast lock for terrain and is kept in step by the graph (a cell can belong to several roads). One undo step = one `RoadChange` (nodes and edges added or removed), so a split road restores exactly.
- **Save version 2** (`roads: {nodes, edges, nextNode, nextEdge}`); migration 1 → 2 turns an old tile list into one short street per tile. Edge cells are not saved; they are rebuilt from the shape on load.
- **Numbers in `roads.json`** (spec said "roads.json" but none existed): catalogue from roads.md aspect 19, snap 6 m, min length 8 m, `joinReachMeters` 24 (PROPOSED: how far a new road may overlap the road it joins), `gradeSampleMeters` 8, slope cost table 0–3 % x1, 3–6 % x1.15, 6–10 % x1.35, above x1.6 (PROPOSED, gap R-05).
- **Wide roads (owner Q1 = b):** the road claims the cells near its centre line plus one extra row on one side (same side whichever way it is drawn). PROPOSED until seen in play; refined with curves in 2.2.
- **Messages:** off-map reuses `msg.place.outOfBounds` ("Outside the map"; the spec's `msg.place.outside` does not exist). "Blocked by {name} and {n} more." is a new key `msg.place.blockedMore`, so the terrain wording is untouched. Water under a road uses `msg.place.water` until bridges (2.4).
- **Road tool id** is `road` (the bottom-bar category is `roads`); opening the Roads panel arms the tool, closing it disarms.
- **Tough mode:** roads x1.25 (roads spec) while terrain is x1.5 — left as is, one shared number to decide later (prep gap R-13).
- **Not copied:** screenshots 10 and 115 were used for behaviour only (panel with type cards, red blocked square). No reference art, text or styling.

## 2026-11-14 — Phase 2 road questions answered (owner chose the options)

Freebuff's prep (`docs/reviews/phase-2-prep.md`, section 6) asked 5 questions. Claude checked the prep against the code and recommended the answers; the owner accepted them.

| # | Question | Decision |
| --- | --- | --- |
| Q1 | Road width on the 8 m grid | **(b)** Narrow types (streets, one-way, pedestrian, curbside, main street, ramps) claim 1 cell. Wide types (4-lane, avenue, boulevard, highway) claim 2 cells. Claude chose (b) over Freebuff's (a) because a 6-lane highway squeezed into 8 m looks wrong, and zones/buildings in Phase 3 line up along the road edge, so the footprint must be honest. The exact cell count per type goes into `roads.json` in step 2.1 as a data value (PROPOSED until the owner sees it in play). |
| Q2 | 12 m / 8 m minimum curve radius on an 8 m grid | **(a)** Keep the spec's radii. Curves are smooth splines; the road claims every cell its width passes through. Radius is a shape rule, not a tile rule. |
| Q3 | Who sets the bridge span limit | **(a)** The road type's max span wins (street 64 m). Arch and cable styles apply only to road types whose span limit reaches them. |
| Q4 | Bulldoze confirm on a drag-box of road tiles | **(a)** Roads never ask (roads spec wins). Other things still confirm over 10 items. |
| Q5 | Which lifecycle rows count as "tested" in Phase 2 | **(a)** Test Preview → Built, Preview → none, Built → upgrade, Built → bulldozed, and undo/redo. Worn, Wrecked and repair rows are marked "later phase" in the specs and not counted for Phase 2. |

**Why:** Q1 and Q4–Q5 shape step 2.1's data model and tests; Q2–Q3 shape steps 2.2 and 2.4. Deciding now stops each Claude session from re-asking.

## 2026-11-14 — Claude-only phases: token-saving workflow (owner request)

The owner is running short on Claude tokens and also has Freebuff (DeepSeek). Options considered: (1) keep Claude but work more cheaply, (2) let Freebuff do the no-code prep, (3) let Freebuff write part of the road code. Chosen: **1 + 2**. Roads are the base for traffic (Phase 11), so road code stays Claude-only.

- Other models may do **prep and check work with no code** in a Claude-only phase: spec-gap lists, test checklists, bug/risk lists, docs. Prompt: `docs/prompts/freebuff-phase-2-prep.md` → `docs/reviews/phase-2-prep.md`.
- Claude works the phase in **small steps, one session each** (Phase 2 steps 2.1–2.6 in `docs/phases/phase-2.md`). Sonnet for routine steps, Opus for curves/height, junctions and bridges. Short sessions are cheaper because every message re-reads the whole history.
- Read only the spec sections a step needs; use text page reads and take one screenshot for the final proof.
- `NEXT_SESSION_PROMPT.md` is rewritten after every **step**, not only every phase. The old single-session Phase 2 prompt is in `docs/prompts/old/2026-11-14-phase-2.md`.

## 2026-11-14 — "Fill water" renamed to "Drain water" (owner request)

After the bug hunt the owner pointed out that "Fill water" reads as "add water" when the tool does the opposite: it removes a water body and leaves its bed. Renamed in the English label (`terrain.tool.fillWater` = "Drain water"), the refusal message ("There's no water here to drain."), the spec (`terrain.md` aspects 2 and 19) and `PROGRESS.md`. Internal ids (`fill-water`, cost rule `fill`, key `fillWater`) and all rules/costs are unchanged, so no test or save format is affected.

## 2026-11-14 — Water tool rules after the play-test bug hunt (owner chose the options)

Fixes for `docs/reviews/phase-1-bug-hunt.md` B-01 to B-07 and B-09 (B-08, the top bar, is Phase 0 HUD work and is left for another agent).

- **One water body, one level** (spec aspect 2 and 21). Pond, Lake and Canal next to or on existing water take that water's level instead of making a new one from the ground. If new water links two bodies at different levels, the whole body drops to the lower level (cells left above it go dry); water on the map edge (the sea, rivers) always keeps its level. The hover warns: "This joins two waters: the higher one drops to the lower level".
- **Pond / Lake / Canal on existing water does nothing and costs nothing** (owner choice). The hover is red: "This spot is already water." Cells that are already water are never dug deeper or charged again. A Lake or Canal may still start on water and drag onto land.
- **The sea can't be drained** (owner choice). Fill water is refused on any body that reaches the map edge (sea, and rivers that leave the map): "The sea and rivers that leave the map can't be drained." The Fill water label now counts the whole body it will remove, not the 1 cell under the pointer.
- **Raising ground over water drains it** (owner choice). After any stroke, cells whose ground is now at or above their water are cleared in the same undo step, so no hidden water is left behind. Undo brings it back.
- **Cost label = real charge.** The Raise/Lower/Smooth "per second" price now counts the corners the editor really moves (the same rule as the charge), so 1 s of holding costs what the label says. Pond and Beach are charged per cell painted, so their labels show a price, not "/s". Level shows its target height ("Level to 12.4 m"). "1 cell" / "5 cells" plurals; "Free in Sandbox" no longer gets "/s" stuck on.
- Saves do not store water yet (Phase 14), so no old save can carry the mixed levels older builds made.

## 2026-11-14 — Phase 1 technical choices (terrain, maps, camera)

- **Units:** the 3D scene uses metres (1 cell = 8 m, `balance.json → terrain.cellMeters`); heights are metres. Camera limits in `balance.json → camera` now mean real metres.
- **Height grid and chunks:** one height per cell corner; the ground is drawn as 32 × 32-cell chunks (`terrain.canvas.chunkCells`) and only chunks a stroke touched are rebuilt. Picking uses our own ray march over the height grid instead of GPU picking, so it is exact and cheap.
- **Corners next to buildings are locked:** a brush never moves a corner that touches a building, road or scenery cell, so buildings stay level (spec: "cells under any building are locked"). The retaining-wall visual comes with player buildings.
- **Money for strokes** is charged from the ground actually moved each frame (each corner = one cell of ground), never from an estimate, so undo refunds exactly what was paid. A stroke that moves nothing makes no undo step.
- **Raise rate:** `terrain.brush.heightPerSecond` (2.6) is the rate at the default 50 % strength, matching the spec label "Raise +2.6 m … 50 %"; 100 % is 5.2 m/s.
- **Brush shape:** square and tile-snapped only (no round/square switch as the reference has). Our placement rule needs a tile-snapped footprint, and every cost is per cell.
- **Hill and Mountain sizes** follow spec aspect 19 (hill 64–128 m, mountain 128–256 m): PROPOSED 12 cells / 20 m high and 24 cells / 60 m high (`terrain.forms`). The previous draft numbers (4 and 8 cells) were below the spec range.
- **Tool size limits** in `terrain.json`: Pond and Beach stop at L (24 m), Erosion starts at M (16 m), per spec aspect 19.
- **Fill water** on dry ground is refused with "There's no water here to fill." (new message) rather than showing green for an action that does nothing.
- **Start money bonus** for hard maps (spec aspect 8 / variants table: Tea Slopes +20 %, Coral Bay and Twin Lakes +10 %) is applied on top of the mode's start money.
- **Map thumbnails** are drawn at runtime from the generated land (a paper-tinted top view) instead of pre-rendered image files: no extra files to ship, and they always match the land.
- **Graphics level:** software renderers and phones get "low" automatically (no shadows, redraw only on change, ~4 redraws a second when idle); `?quality=high|low` overrides. Real graphics cards get sun shadows at 60 fps.
- **Test hook:** the scene exposes `window.__terra` (project a cell to the screen, read the world, centre the camera). Browser tests use it to hover exact cells; it holds no secrets. Remove or hide behind the developer panel before release.
- **Test port:** `playwright.config.ts` reads `E2E_PORT` (default 4173) so a run can avoid a dev server another session already has open.
- **Scenery and bulldoze:** map scenery is not player-built (owner choice A); bulldozing it gives no refund and can be undone. The Phase 0 "protected" refusal is kept for buildings marked protected.

**Differences from the reference (on purpose):** 3 wizard steps (our spec) instead of 2; 4 maps for v1 (our spec); Erosion instead of a Flood tool (our spec); the map is a finished block with earth walls rather than land to the horizon. See `docs/reviews/phase-1-vs-reference.md`.

## 2026-11-14 — Reference comparison before every "phase done"

**Owner:** when Freebuff (or any agent) finishes development, compare it with cityrt.com to make sure it is up to that level. **Decision:** a new standard, `docs/standards/REFERENCE_COMPARISON.md`, and a rule in AGENTS.md. Before the done report, the agent compares completeness, behaviour, feel, visual quality and robustness feature by feature, writes `docs/reviews/phase-N-vs-reference.md`, and fixes every "below" row inside the approved specs. **Why:** cheaper models tend to stop at "it works"; a written side-by-side check keeps quality up. **Limits:** this compares level only. The originality rules are unchanged: no downloading, scraping or copying of their files, art, styling or text; reference screenshots stay private in `/screenshots`.

## 2026-11-14 — Hard phases are Claude-only

**Decision:** Phase 1 (terrain), Phase 2 (roads), Phase 11 (traffic and transit) and the walk/drive modes in Phase 15 may only be built or changed by a Claude model. Other models must stop and tell the owner. Everything else may use cheaper models. These are the "Hard" phases of the tools plan, mapped to the current phase numbers (the plan file still uses the older numbering: its 1, 2, 8, 9 are our 1, 2, 11 and 15).

**Why:** these phases need 3D maths, pathfinding and physics where free models fail repeatedly and break working features.

**Note:** this is an instruction in AGENTS.md; it cannot technically stop a tool, so check which model is running before you start these phases. The Agent Build Spec also lists other Claude-preferred work (stretchable lot meshes, fire spread, 50-year balance tuning, final review); those are not yet locked. Say so if you want them added.

## 2026-11-14 — All 40 MVP buildings approved

**Owner:** "Approve parks". Pocket Park, Playground, Town Green, Picnic Grove and Ball Field are approved, so every MVP building (8 categories × 5) is owner-approved. Still to do before they appear in the game: placement on lots, detail-level switching, animation of moving parts, and mesh merging/instancing for the speed target. Phase 1 is still unfinished.

## 2026-11-14 — All MVP landmarks approved; parks next (last category)

**Owner:** "Approve, do parks". Founders' Monument, Clock Dome Courthouse, Rail Depot, Marquee Theater and Hometown Stadium are approved. Next and last: the five MVP parks (5,000-triangle budget, same as buildings).

## 2026-11-14 — All MVP utilities approved; landmarks next

**Owner:** "Approve, do landmarks". Gas Power Plant, Wind Turbine, Sewage Plant and County Landfill are approved (all five utilities now done). Next: the five MVP landmarks, with the 15,000-triangle landmark budget from the quality bar. Signs on landmarks carry no letters; the monument shows no real person.

## 2026-11-14 — All five MVP services approved; utilities next

**Owner:** "Approve, do utilities". Town Hall, Engine House No. 1, Sheriff's Office, Family Clinic and Elementary School are approved. Next: the four remaining MVP utilities. **Rule added:** a model may list parts that overhang in the air (`overhang` in `americanModels.json`, e.g. wind-turbine blades); the lot check ignores those parts, everything on the ground must still fit the lot.

## 2026-11-14 — All five MVP industry buildings approved; services next

**Owner:** "Approve, do services". Machine Shop, Farm Silos, Freight Warehouse, Cannery and Steel Mill are approved. Next: the five MVP services. Service vehicles (fire engine, patrol car, ambulance, school bus) are generic shapes with plain colour stripes and light bars: no lettering, badges or real-agency markings. The clinic uses a plain cross; it is not the protected Red Cross emblem (we use green/teal, not red on white).

## 2026-11-14 — All five MVP offices approved; industry next

**Owner:** "Approve, do industry next". Main Street Office, Savings Bank, Brick Mid-Rise, Office Park Building and Skyline Office Tower are approved. Next: the five MVP industry buildings.

## 2026-11-14 — All five MVP shops approved; offices next

**Owner:** "Approve, do offices next". Corner Dry Goods, Filling Station, Fresh Market and Roadside Plaza are approved. Next: the five MVP offices. Offices get 2 colour versions too (not required by the quality bar, but cheap and they stop streets repeating).

## 2026-11-14 — All five MVP homes approved; shops next

**Owner:** "Approve, do shops next". Ranch Bungalow, Side-by-Side Twin House, Stacked Flats and Downtown Apartment Tower are approved (with their colour versions and detail levels). Next: the four remaining MVP shops.

## 2026-11-14 — Test buildings approved; keep building the catalogue now

**Owner:** "Approve, build more". The Clapboard Family Home, Corner Diner and Hilltop Water Tank are approved as the quality level for American Hometown. The owner asked to carry on building catalogue models now, ahead of Phase 13 (Phase 1 is still unfinished); recorded as the owner's choice. Next batch: detail levels and colour versions for the three, then the other four homes. Built models are listed in `src/data/americanModels.json` with their approval date.

## 2026-11-14 — Buildings are built in code by the AI agent

**Owner:** the models must be developed by AI agents, for free (Build Guide source 3: agent-written scripts); no paid AI 3D service. **Decision:** the agent builds each building in TypeScript with Three.js from a shared parts kit (`src/models/kit.ts`): bevelled walls, framed windows with sills and shutters, panelled doors, real roofs with gutters and rake boards, porches, fences, props, night lights, and textures drawn in code at real-world scale. **Why not Blender scripts:** Blender is not installed here, and Three.js code needs no install, runs in the game directly, and is easy to test. If an install is wanted later, Blender scripts can export the same designs to glTF.

**Test result (3 buildings):** Clapboard Family Home 4,492 triangles, Corner Diner 3,252, Hilltop Water Tank 3,074 (budget 5,000 each); all fit their lots and have textures and night lights. Shown on `/model-preview.html` (day, night, close, far, street view). Still to do after owner approval: 3 detail levels per model, colour variants.

## 2026-11-14 — Art quality bar for buildings (PROPOSED numbers)

**Owner request:** buildings must have a real 3D effect at the quality players expect, not plain boxes. The owner clarified this is about quality level, not copying another game's models. **Decision:** a minimum-detail checklist (depth in walls, shape breaks, real roofs, readable materials, bevels and baked shading, lots with props, night lights, colour variants), triangle and LOD limits, and a preview-sheet approval by the owner for every building. Written in `docs/specs/building-catalog.md` (section 16, "Art quality bar"). **Why:** code-only geometry tends to look boxy; a written bar plus owner sign-off keeps quality up. The AGENTS.md originality rules stay unchanged. **Open:** owner OK for a paid AI 3D generator plan (needed for commercial rights) to run a 3-building test.

## 2026-11-14 — Reference American catalogue checked; 11 MVP names changed

**Owner request:** screenshots of the reference game's American catalogue. Taken from its public catalogue page (no login) as screenshots 124–127, kept in the git-ignored `/screenshots` folder, used for behaviour and layout only (notes in the CityRT Analysis guide, section 3h). Their building art is not used to design ours.

**Name check:** some approved MVP names matched or came close to the reference names, so we renamed them (buildings, sizes and numbers unchanged): Porch House → Clapboard Family Home, Side-by-Side Duplex → Side-by-Side Twin House, Three-Flat Apartments → Stacked Flats, Main Street Store → Corner Dry Goods, Grocery Market → Fresh Market, Strip Plaza → Roadside Plaza, Glass Office Tower → Skyline Office Tower, Fire House → Engine House No. 1, Water Tower → Hilltop Water Tank (also the look-test landmark text), County Courthouse → Clock Dome Courthouse, Hometown Ballpark → Hometown Stadium. **Why:** our rules say building names must be our own writing.

**Different from the reference:** our catalogue cards will also show size, cost and capacity, which the reference page leaves out.

## 2026-11-14 — MVP catalogue: at most 5 buildings per category (approved)

**Owner idea:** keep the first catalogue small, at most 5 buildings per category, and add more after the MVP. **Agent draft:** 40 buildings across homes, shops, offices, industry, services, utilities, landmarks and parks, all American Hometown, listed in `docs/specs/building-catalog.md` section 19. **Different from the owner's wording:** the owner suggested screenshots of each building type from the reference catalogue. We use a written list instead and design each building from real-world US towns, because our rules forbid using the reference game's art as a source. Status: **approved by the owner 2026-11-14** ("Approve the list"). Numbers are starting values to tune in `balance.json`. The rest of the building-catalog spec (search panel, upgrades, thumbnails) is still draft. Still open (REVIEW in the spec): water tower as utility vs look-test landmark; MVP yard-decor list.

## 2026-11-14 — American Hometown is the main look (replaces Tropical Coast as main)

**Owner decision:** for now the owner wants to develop one style only, an American town look (pointed at the reference game's "American" style as the kind of city wanted). Asked about the three earlier looks, the owner chose **keep them as extras**; asked for a name, the owner chose **American Hometown**.

**What this means:** American Hometown (`american-hometown`) is the default style for new cities and the only look we design new buildings, street furniture and landmarks for until the owner says otherwise. Garden City, Lankan Fort Town and Tropical Coast stay in the game as pickable alternatives but get no new content. Any later phase needing a default `styleId` uses `american-hometown`. The 3-at-start / +1 per 2,000 residents unlock rule is unchanged; the look test now shows four looks.

**The look (our own design):** painted clapboard houses with front porches and shutters, barn-style gambrel roofs, red-brick main-street shops and offices with cornices and awnings, a barn-red workshop, dark lamp posts, wooden benches, a steel water tower as the landmark. Colours: lawn green, asphalt grey, concrete kerbs, navy trim, barn red.

**Originality:** built from ordinary real-world US small-town architecture, not from the reference game. We did not open, screenshot or copy the reference game's American catalogue art, models, names or text; the owner offered a browser login for screenshots and it was not needed. All geometry is generated in our code from `src/data/styles.json`.


## 2026-11-14 — Phase 0.5 approved; Tropical Coast is the main look

**Owner decisions:** Phase 0.5 is approved. The main look is **Tropical Coast**. The working title **Terra Nova** is final.

**What this means:** Tropical Coast is the default style for new cities and the reference look for future buildings, street furniture and landmarks. The other two approved styles (Garden City, Lankan Fort Town) stay in the game as alternative looks. Full style content, district painting and the unlock ladder still arrive in Phase 13. If a later phase needs a default `styleId`, use `tropical-coast`.

**Recorded in:** this file, `docs/PROGRESS.md`, `docs/phases/phase-0.5.md`, the specs index note and the next-session prompt.

## 2026-11-14 — Phase 0.5 built: three original looks to compare

**Decision:** Ship a look-test screen reachable from the title screen ("Compare looks") with the three owner-approved styles: **Garden City**, **Lankan Fort Town**, **Tropical Coast**. The default view is **tabs** (one street block, flip between looks); a **side-by-side** button shows all three at once. Each style is our own low-poly Three.js geometry: different palette, roof shape, facade details, street furniture and one landmark (Garden Pavilion, Fort Clock Tower, Coast Lighthouse).

**Data:** `src/data/styles.json` follows the approved `city-styles` shape (`id`, `nameKey`, `descKey`, `palette`, `roofKit`, `facadeKit`, `streetFurniture`, `landmarks`, `buildingDefs`, `unlock`) and also holds the shared street-block plan and sizes. A neutral fallback style is used and logged when a model is missing. English-only i18n keys; no Sinhala/Tamil work.

**Originality:** the reference screenshots (22 style picker, 13 industry panel) were used only to understand flow and layout logic. Our layout is our own: three style cards with a colour swatch, a live 3D block and a short caption. No reference art, names, UI styling, text or sounds were copied. The reference's 14 paid styles, painted district brush and thumbnails are not built (Phase 13).

**Comparison choices:** the camera is fixed (no auto-spin) so all three panels are seen from the identical angle, which makes judging shapes fair. The Garden Pavilion was made taller on purpose so its landmark is not hidden behind the two-storey office.

**Why:** the owner asked to compare the looks and pick one before art direction is locked. The phase is the look slice only; full style content and unlocks stay for Phase 13.

## 2026-11-14 — Phase 0.5 fixes found while playing

**Single-brace text placeholders were not filling in.** i18next defaults to `{{name}}`, but our approved text uses `{name}`. Result: the HUD showed "Day {day}" and the hover label showed "Blocked by {name}". Fixed the i18n setup to use single braces and translated the blocked-building name before filling it. A unit test now checks `Day 4` and `Blocked by Little Cottage`, and the browser preview test rejects any leftover `{` or raw `demo.` key.

**Sinhala/Tamil key test relaxed (files untouched).** The owner rule is English only until the MVP, so new English keys must not force edits to the kept Sinhala/Tamil files. The old test required identical key sets. It now requires the Sinhala/Tamil keys to be a **subset** of English (no orphan keys); missing keys still fall back to English. The files themselves were not changed.

## 2026-11-14 — English only until the MVP; other languages come after

**Decision:** English is the only language we write, test and review until the MVP (the first full, playable release, end of Phase 16) is built. Sinhala, Tamil and any other language move to a post-MVP step. Every player-facing string is still an i18n key (so translating later is easy), but new keys only need English. Existing Sinhala and Tamil files from Phase 0 stay in the repo as they are, are not extended or reviewed, and missing keys already fall back to English. Language fonts (Noto Sans Sinhala/Tamil), the translator question and the Tamil/Sinhala wrapping checks move to post-MVP too.

**Why:** translating and testing three languages while rules still change slows every phase. English first, translate once the game is stable.

**Phase 0 adjustment (same day):** the build already had all three languages. The UI now offers English only (`ENABLED_LANGUAGES`), a stored Sinhala/Tamil preference falls back to English, and the browser tests assert that Sinhala and Tamil are not selectable. The kept locale files and the unit test that their keys match English stay for after the MVP.

**What changed in the docs:** AGENTS.md, languages spec, phase 15 notes, Build Guide, Agent Build Spec, PROGRESS.md, ASSETS.md, the specs index and the next-session prompt.

## 2026-11-14 — Phase 0 built: Terra Nova, Coins, and the tool shell

**Owner choices:** the working title is **Terra Nova** and money is shown as **Coins (◉)**.

**What was built:** Vite + React + TypeScript + Three.js with ESLint, Vitest and Playwright; a title screen with New City; English/Sinhala/Tamil translation files; the hotkey registry with the Esc order; the command/undo bus; a versioned save schema with migrations; the game clock; performance budgets; and a small original 3D demo scene.

**Why a demo scene:** the phase exists to prove the tool shell before roads, zones and utilities. A tiny 24×24 map with a river and five buildings lets the real hover preview (green/red) and real bulldoze/undo be seen and tested now. The demo map will be replaced by the Phase 1 world.

**Tech choices in plain language:**
- All numbers live in `src/data/*.json` (balance, bulldoze, saves, perf budgets, hotkeys, categories), never hard-coded.
- The simulation is plain TypeScript with no browser code, so it can be tested without a screen.
- Saves use an ordered migration list: one small function per version step. Phase 0 stores only preferences in the browser; the IndexedDB album comes in Phase 14.
- Translation files are loaded only when chosen (each is about 3 KB), keeping the first load small.
- The 3D look is original low-poly boxes and CSS gradients; no third-party art or fonts are bundled.

**Tests:** 89 unit tests and 10 browser tests pass. They cover every Phase 0 rule, refund variant, save lifecycle and Esc transition, and check the hover preview in the running game for both green and red.

## 2026-11-14 — Prompts folder, and no commits without the owner's OK

**Decision:** (1) All session prompts live in `docs/prompts/`. The current one is `docs/prompts/NEXT_SESSION_PROMPT.md`; older ones are kept in `docs/prompts/old/`, named by date and target phase. (2) The agent never commits or pushes until the owner confirms in chat, each time. This replaces the earlier "commit in small steps" line in AGENTS.md (commits are still small once approved).

**Why:** the owner wants to see changes before they enter git history and wants old prompts easy to find.

**Also:** agents must check the matching reference screenshots in `/screenshots` before building each feature, for behaviour and layout logic only (originality rules still apply). Added to AGENTS.md and the starting prompt.

## 2026-11-13 — Every phase starts in a new session from a ready-made prompt

**Decision:** `docs/prompts/NEXT_SESSION_PROMPT.md` holds the exact prompt the owner pastes into a new agent session. It currently targets Phase 0. **Rule (in AGENTS.md, "Session hand-off"):** when a phase is completed, the agent must rewrite that file with the prompt for the next phase, including files to read, an approval check, what to build, carried-over issues and the finishing steps. If a phase is unfinished, it writes a "continue Phase N" prompt instead.

**Why:** long sessions get confused and expensive. A fresh session per phase, started from one known prompt, keeps work consistent and lets the owner switch agents or tools safely.

## 2026-11-13 — Keep stricter road rules than the reference

Hands-on tests showed the reference game accepts shallow junction angles, highways joined straight to streets, tiny drags without a message, and long water-side spans. **We keep our stricter approved rules** (20° minimum junction angle, highways only via ramps, a "too short" message, bridge span limits, bridge style by span). **Why:** fewer messy layouts, clearer feedback, and simpler traffic and junction geometry.

## 2026-11-13 — Phase 0–2 specs approved (not built)

The owner approved all 12 specs used by Phases 0, 0.5, 1 and 2: hud-toolbar, bulldoze-undo, languages, saves, day-night, performance, city-styles, terrain, maps-new-city, roads, road-structures, junctions. **The owner also said not to build anything yet.** Approval means the specs are the agreed reference; building waits for a separate go-ahead.

## 2026-11-13 — Phase 0–2 details

| Topic | Decision |
| --- | --- |
| Road wear | Not in v1 |
| Steep roads | Override key allows up to 15 % slope at double cost |
| Tunnels under water | Not in v1 |
| Bridge style | Automatic by span (beam / arch / cable) |
| Traffic signals | Fixed 30-second cycle in v1 |
| Roundabout prices | 2,000 / 4,000 / 7,000 |
| Day length | 24 real minutes per game day at ×1 (adjustable 6–60) |
| Autosaves | Keep the last 3 per city |
| City styles | Looks only; 3 at start, one more every 2,000 residents |
| Undo bulldoze | Restores the building and residents within 1 game hour |
| Map expansion | Later; whole map open in v1 |

The Phase 0–2 specs were approved later the same day (see above).

## 2026-11-13 — Owner answers to the first 10 open questions

| Topic | Decision |
| --- | --- |
| Game modes | Sandbox / Classic / Tough / Scenarios ("Career" in older documents = Classic) |
| Loans | 3 sizes, up to 3 active loans, credit rating AAA–D, city bonds later |
| Taxes | 0–30 % per zone; residents get angry above 14 % |
| Roads | Road table approved as starting values |
| Terrain | 8 m cells, cost 1 per m³ moved, heights 400 m / −60 m, hills unlock at 500 residents |
| Zone densities | Low / medium / high for every zone type |
| First content | Styles: Garden City, Lankan Fort Town, Tropical Coast. Maps: Green Valley, Tea Slopes, Coral Bay, Twin Lakes |
| Starting money | Classic 100,000; Tough 50,000; Sandbox unlimited |
| v1 scope | Deathcare, tourism, trams, rail, harbour, airport stay in v1. Outbreak mode moves to after v1 |
| Refunds | 100 % same day, 50 % later, 0 % for grown buildings |

**Why:** these choices fix the data shapes (loans, zones, modes) and the first content, so Phase 0–2 can start without guessing. Specs stay draft until each is signed off.

## 2026-11-13 — Every feature needs a complete spec before it is built

**Decision:** We added a standard (`/docs/standards/FEATURE_STANDARD.md`) with 21 aspects every feature spec must cover: purpose, rules, blocked cases with exact player messages, edge cases, controls, feedback, effects on other systems, balance, game modes, saved data, undo, performance, platforms, languages and accessibility, error handling, art, tests, sign-off, variants, lifecycle, and combinations. One spec per feature lives in `/docs/specs/` (57 drafted, index in `/docs/specs/README.md`).

**Why:** AI agents fill gaps with guesses. Writing down every type of road, every state a building can be in, and every case the game must refuse (too steep, on water, no money) before coding means fewer bugs, fewer arguments later, and tests that prove each rule works.

**Rules that come with it:**
- A feature is built only after its spec is **approved** by the owner.
- Validation, undo, performance and tests must cover **every variant and every lifecycle transition**, not just the feature in general.
- A phase is done only when all its specs are **tested**.
- Numbers we could not confirm are marked **PROPOSED** and listed as open questions.

**Also decided in this audit:**
- The 17-phase plan from *Agent Build Spec — Original City Builder.md* is used for phase numbers (it supersedes the Build Guide's 14 phases).
- Game modes are named Sandbox / Classic / Tough / Scenarios (Classic replaces "Career"). Pending owner confirmation.
- `AGENTS.md` was created from the Build Guide's Master instructions, with the spec rule appended.
- Research screenshots of the reference game are git-ignored and must never be published.

## 2026-11-15 — Piece C-2.2.1 built: L-shape, Free, Shift snap, clean diagonals, one Tough number (Claude choices)

- **Straight = L-shape.** A drag whose start and end are not on one grid line becomes two grid legs (the longer leg first), planned as ONE road: one price, one money check, one undo step, one shared corner node (`planRoadShape` / `planLegs` in `roads.ts`). A drag on a grid line stays one road. The pill shows each leg ("64 + 40 m"). **Corner is sharp for now** (the owner asked for a rounded corner): rounding needs `RoadEdge.curve`, which arrives with Arc in C-2.2.2, so the L's corner gets rounded there. If an L's corner would land on the side of an existing road it is refused with the interim `msg.roads.crossingLater` until junctions (2.3).
- **Free = one straight line at any angle** (what Straight did before). Shape state lives in `GameScreen` (`roadShape`, default `straight`) and is exposed as `window.__terraRoad.shape / setShape` for tests and for Freebuff's panel buttons (F-2.2). No hotkey yet.
- **Shift = 15° snap** (step from `roads.snap.angleStepDeg`): the end tile is moved onto the nearest 15° ray about the start tile. **My choice:** in Straight mode Shift gives one straight line at the snapped angle instead of an L, so diagonals stay reachable until the Free button exists. Takes effect on the next pointer move after Shift is pressed.
- **Clean diagonal band.** `segmentCells` no longer takes every cell within 6 m of the line (a 3-cell-thick band at 45°). It walks the centre line (`lineCells`): axis roads stay one cell wide; other angles are a thin edge-joined staircase (one cell per step), the same whichever way the road is drawn. Wide roads add their one extra row as before (PROPOSED).
- **One Tough number (owner confirmed 1.25):** `modes.json` now has `buildCostMult` (Sandbox 0, Classic 1, Tough 1.25) used by roads AND terrain tools; the old `roads.json modes` and `balance.json terrain.modes.toughCostMult` are gone. Terrain Tough prices drop from x1.5 to x1.25; the terrain test was updated.
- **Chip hover bug fixed once:** `button.chip.active` and `button.terrain-tool.armed` keep their dark fill under hover/focus in every panel (rule right after the global hover rule in `styles.css`; test `src/styleTest/chipHover.test.ts` plus a browser hover check).

## 2026-11-15 — Piece C-2.3 built: junctions and roundabouts (Freebuff, unreviewed by Claude)

- **Junctions are derived, never saved.** A junction is any road node with **three or more arms**; nothing
  is written for it. Only **roundabout records** are saved (`SavedRoadNetwork.junctions`, one per node:
  `{nodeId, kind:'roundabout', size, island, builtCost, builtDay, controls:{}}`). Why: a junction that is
  stored can go stale the moment an undo or a bulldoze puts a road back in one piece, and the graph already
  knows the truth. When a node is removed its roundabout record is pruned **into the undo change**, so
  undoing the deletion restores the roundabout with it.
- **Save version 2 → 3.** Migration key 2 adds `roads.junctions: []`. A version-2 save loads unchanged
  (tested in `src/save/save.test.ts` and `src/engine/junctions.test.ts`).
- **Crossing cuts register the arm that *leaves* the junction**, not the one that arrives: `unitDir(b, a)`
  for a crossing, `unitDir(snap, other)` for a side snap. The 20° rule then measures the corner a driver
  actually takes. Cuts are spliced into the old edge's chain of pieces, and the new span breaks at the same
  points, so both roads share one node. A cut that lands on the span's own end reuses that endpoint (0.5 m
  dedupe); without it the planner inserted a zero-length piece — found by the tests.
- **J-03 — the 6 % junction-slope rule now applies to roundabouts only.** A plain junction inherits its
  road's grade check (a street may legally climb 10 %, so a junction on it is legal; otherwise a legal road
  could contain a junction the game refuses). Recorded in `docs/specs/junctions.md` aspect 3; the old
  `msg.junctions.tooSteep` key is kept for the traffic and bridge pieces but is not used in Phase 2.
- **Roundabouts: two sizes, three islands (owner decision 2026-11-15).** Small r 16 m, ◉ 4,000, 2,000
  residents, no ramp arms; large r 28 m, ◉ 7,000, 4,000 residents, ramp arms allowed. Costs and unlocks are
  **PROPOSED** (re-derived from the old approved medium/large rows); the old mini size is dropped and
  aspect 19's table was rewritten in this piece (prep gap J-02). **J-07:** v1 gives both sizes 3–6 arms and
  no separate `armsForSize` message — the 6-arm cap covers it.
- **Removal = clicking the roundabout again** (owner rule), priced with the road refund rule:
  100 % the same game day, 50 % later, using the stored `builtCost` / `builtDay`. **PROPOSED** until the
  owner sees it in play.
- **Snapping an empty cell.** On an empty cell only a neighbouring road **node**/end is a snap, never a
  road *side*: otherwise a road drawn parallel, one cell away, would weld itself to its neighbour. A
  perpendicular drag begun beside the middle of a road therefore stays 8 m away — recorded as a limit in
  `docs/reviews/c-2.3-for-claude-review.md` §6.
- **Pencil joints snap only within half a cell (4 m)** of a straight road line or node, while the trail's
  own ends keep the strong end snap; this keeps a freehand trail that runs alongside a road from being
  pulled onto it everywhere.
- **Arc / curved edges are still cut-free.** Crossing a **curved** road, or cutting the same straight edge
  twice in one drag, is refused with `msg.roads.crossingLater`. Splitting a curve needs the chain splice to
  work on arc parameters — left for C-2.4 / C-2.5 rather than guessed at here.
- **Test hook.** `window.__terraRoad` gained `junctions()`, `planRoundabout(nodeId, sizeId, islandId)` and
  `commitRoundabout(...)`. They take a **node id** (not "the junction nearest the pointer") because
  choosing one on the map is the F-2.3 panel's job; the panel UI itself is untouched by this piece.

## 2026-11-15 — Bulldozing roads, one tile at a time (Freebuff)

- **Bulldoze cuts the road, it does not delete an arm or a whole edge.** A click on a road tile removes
  the stretch of every edge that claims that tile: an end tile shortens the road, a middle tile splits it
  in two, a junction tile trims every arm and the junction node goes with it. Why: the owner asked for
  single-tile removal, and a road is drawn along its centre line, so "the tile" is a stretch of that line.
- **The clicked cell is projected onto each edge**, which handles axis roads, diagonals and wide roads
  alike; the kept pieces are rebuilt from the same points with the type, curve, height profile, surface,
  sides and build day carried over, so a level road stays level and a curved road stays curved.
- **Kept pieces stop a hair (5 cm) inside the removed tile** and never re-claim that cell, so the tile is
  really empty and a building or a new road can go there.
- **Money: price of the stretch removed at the road type's per-metre price**, refunded with the road rule
  (100 % same game day, 50 % later, nothing in Sandbox). One price per edge, summed for the click.
- **One undo step per click**, restoring the exact graph and the money; undo is refused when something
  now stands on the cells the road would take back (`msg.undo.blockedByLater`).
- **Junction records prune themselves:** removing a node takes its roundabout record with it into the
  undo change (the rule C-2.3 put in `RoadGraph.apply`), so undo brings the roundabout back.
- **A road's end tile refunds about half a tile**, because a road's centre line stops at the tile centre:
  an end tile is only half covered. Kept as it is (honest, and it matches what the road actually occupies)
  and flagged to the owner; if the owner prefers a whole tile, change it here.
- **Not in this piece:** a drag-box over several road tiles (belongs with C-2.5), refunding a
  roundabout's own price through the bulldozer, and traffic/street furniture on the removed stretch.

## 2026-11-15 — Piece F-2.3 built: the roundabout tool and its look (Freebuff, unreviewed by Claude)

- **The popover replaces "size chosen in the bar".** `junctions.md` aspect 5 said the size is picked in the
  toolbar; the owner's F-2.3 prompt asked for a popover opened from the junction itself, and the popover
  is what was built. The reason: a size only makes sense together with one junction (its arms decide
  whether a size is even allowed), so showing the price and the refusal beside that junction is clearer
  than a toolbar setting the player must remember. Costs and unlocks stay in `junctions.json`.
- **`roundaboutHover` is the only entry point for the preview.** It snaps the pointer to the nearest
  junction (`nearestJunction`, `roundaboutPickReachMeters` 12 m) and then reports exactly what
  `planRoundabout` says. The panel, the pill and the popover therefore cannot disagree with a click.
- **Junction records now bump the render version.** `roundaboutCommand` changes the record map directly
  (not through `RoadGraph.apply`), so `RoadGraph.markChanged()` was added; without it the ring and the
  island were never drawn until some other road edit redrew the mesh — a real bug found by playing.
- **Arms stop at the roundabout's outer edge.** The road band used to run through the junction to its node,
  which painted four strips across the island. Each arm is now trimmed at `radiusMeters` when the node
  holds a roundabout record, and the plain join patch is skipped there because the ring covers it.
- **The ring is flat, in the best road's colour.** A raised carriageway is not part of Phase 2; the ring
  sits at the road surface height and the island 6 cm above it so the two never fight for a pixel.
- **Crosswalk paint is data.** `junctions.json` `crosswalk` gives the start past the junction's own square
  (`halfWidth + startMeters`), the stripe width, the gap, the count and the colour; `roadMesh` draws flat
  quads 3 cm above the road and follows a road's deck when it has a height profile.
- **Island colours use the same linear conversion as road colours.** Passing raw sRGB values into vertex
  colours washed the island out; the renderer now converts them the way the road palette is converted.
- **The popover re-fits on resize** (ResizeObserver, then clamped to the viewport). Found by the 375 px
  browser test: the card opened at desktop coordinates stayed off screen after the resize.
- **Island art is deliberately simple** (a crown cone, a water disc and a jet) and is recorded in
  ASSETS.md; replacing it later touches `roadMesh.ts` only, never the rules.
- **A road may not start or end inside a roundabout island.** Found by playing: a drag from the island
  centre built a stub across the ring. `islandAt()` in `junctions.ts` finds the island, `planBetween`
  refuses with `msg.junctions.insideRoundabout` and marks the cell red. Roads may only meet a roundabout
  at its ring.
- **A wide road starts on its 2-tile block** (owner decision 2026-11-15). A two-cell road can only sit
  on whole cells, so the cursor always lands on one corner of its green square. The block is now snapped
  to the 2-tile grid (`roadBlockStart`), so the square stays put as the pointer moves inside it and two
  wide roads meet neatly. The press starts the drag at that block too, so the road is built where the
  green square was shown. Cost: a wide road can start up to one tile from the clicked cell.
- **Art that sits at a junction follows the drawn road, not the graph line.** A two-cell road's band is
  drawn half a cell (4 m) to one side of the node line, so crosswalks are shifted with their band and
  roundabout arms are clipped onto the circle instead of being cut on the centre line. A roundabout's
  carriageway is a solid disc raised to the highest ground under it (the island sits on top), so an arm
  can never cross the island and the ground can never poke through it (owner's screenshot, 2026-11-15).
- **A road surface follows the drawn ground exactly.** `TerrainWorld.surfaceHeightAt` returns the height
  of the terrain triangle under a point (each cell splits along its flatter diagonal, as
  `buildChunkMesh` does); road surfaces, paint and islands use it instead of the bilinear `heightAt`.
  The road band is also a grid — 3 m steps along the road (straight edges used to be one quad end to
  end) and a column every 4 m across its width — so a wide road drapes over a hill instead of staying
  flat and letting the ground cut it open (owner's screenshot, 2026-11-15: the road vanished when
  zoomed in).
- **The crosswalk is a zebra whose bars run with the traffic**, spread across the arm's own asphalt,
  starting just outside the junction square (the widest road meeting there). The first version laid bars
  across the whole road from each arm's own half-width; on a wide crossing the stripes ended up outside
  the asphalt and some went missing (owner's screenshot, 2026-11-15). Bars never leave the road they
  belong to, so no stripe can hang over the grass again.
- **A roundabout may not bury a different road.** `roundaboutBlockers` now counts road cells inside the
  footprint as blockers unless they belong to an edge meeting at that junction (`roundaboutOverRoad`).
  This closes the C-2.3 §6.3 limit: a large roundabout used to be allowed over a road passing just inside
  its circle, and the island then covered it.
- **The roundabout tool folds the road panel away on a narrow screen.** At 700 px and below the panel
  would cover the map the junction has to be picked on, so arming the tool collapses the type list
  (header, settings row and live line stay; the chevron opens it again). It also folds if the window is
  narrowed while the tool is armed.
- **Clicking empty ground closes an open roundabout card** rather than leaving it for the junction the
  pointer has left.

## 2026-11-18 — Phase 7 built: people, land value, levels, stages, the chronicle (Freebuff, unreviewed by Claude)

Every number the owner approved on 2026-11-18 is used as written. What is recorded here is what had to be
decided while building the five pieces (P-7.1 was recorded in its own section above). Everything under
"Assumed, owner to confirm" is a cosmetic or tunable choice, taken as the recommended default under the
whole-phase rule, never silently.

### Decided

1. **The land-value grid is derived, never saved** (P-7.2). One `Float32Array` per map cell, cached in a
   `WeakMap` keyed by the world, rebuilt on load and refreshed once a day. The park side keeps its own numbers
   and is not counted twice: the base pass skips cells that hold a building.
2. **`'abandoned'` is a state, `declining` is a flag** (P-7.3). Adding a second state would have broken every
   `state === 'built'` rule in growth, utilities and services; a flag keeps them working. The new counters are
   optional in `BuildingState` and always read with `?? 0`, so old fixtures and old saves stay valid.
3. **A level-down keeps the people** (P-7.3). The spec says capacity falls with the level and the owner never
   asked for eviction; a building loses a level and its residents stay until the missing need pushes it further.
4. **One key list, not a second copy of the rule** (P-7.4). `progression.ts` builds `GATES` from the data files
   themselves, and every panel asks `isLocked(...)` / the engine asks `isUnlocked(...)`. `roadUnlocked` and
   `toolUnlocked` took an optional `unlocked` list instead of a copy of the rule.
5. **Two terrain gates were added** (`terrain:hill`, `terrain:mountain`) because the spec says every panel asks
   the list. They share the approved `hillMountainResidents` number; nothing new is gated.
6. **A stage never falls back** (P-7.4). A milestone stays reached when a city shrinks, which also means the
   celebration cannot fire twice for the same stage.
7. **`progression` in save version 15, seeded on load** (P-7.4). The 14 → 15 migration seeds the stage and the
   unlock list from `meta.residents`, so a city keeps everything it can already build.
8. **The commute component is neutral when nobody works** (P-7.5), and follows the approved table (+3 … −10)
   once people do. Otherwise every brand-new city would be three points happier for a commute nobody makes.
9. **The day record's new fields are optional and load with zeroes** (P-7.5), so a save from before this piece
   still draws its charts; `closeDay` writes `population` and the four bars from the one model each.
10. **The 50-year sample runs the Phase 7 passes for real** — the land-value grid, the level and decline pass and
    the stage / unlock / chronicle pass — every day beside the growth, so the phase's rules are exercised for
    fifty years rather than only in their own tests.

### Assumed, owner to confirm (cosmetic or tunable; every one is a data or look choice)

- **The abandoned look** is three boards and a plank in a new `BOARD_WALL` / `BOARD_ROOF` / `BOARD_PLANK` colour
  trio (`buildingMesh.ts`). Plain by design; the owner may want a colour or a rubble pile instead.
- **The celebration card** is a centred modal with confetti that pauses nothing; the game keeps running behind it.
  A paused card or a card in the feed instead are both possible.
- **Water is worth 25 and each of police / health / education 7** on the land-value grid (approved numbers), which
  makes the **elite band (86)** reachable only with water + a park + all three services on the same cell. If the top
  band should be easier, `balance.json → landValue.water.value` is the one number to turn.
- **A home reads the value at its centre cell**, not the best corner of its footprint, for both the inspector and
  the wealth band.
- **The chronicle thresholds** (10 people and 25 % growth; a 25-point bar swing; 200 lines) are starting values.
- **The chronicle is a section of the Townsfolk panel**, not the full screen the reference has. Era names,
  residents by decade, homes by era and old-timers are not built; they need their own piece if the owner wants them.
- **A building's level is read from its own cell's band at the moment it grows**, so a park built beside an old home
  raises its ceiling but not its level until the next good day.

## 2026-11-19 — Card models replace placeholder boxes (batch 1)
- Owner approved batch 1 (library, university, hospital, police HQ) from the preview sheet. New models are listed in `americanModels.json` with `approved: null` until the owner approves; only approved ones are mapped in `cardModels.json` (a test now fails if a mapped model has no approval date). The box stays as the fallback for unmapped cards.
- Models are built at the card's own footprint size (`services.json`), at most 5,000 triangles. The MVP test rule "exactly five per category" became "at least five", since services now has more.
- Large facades use the shared window-grid texture (`facadeBox`) instead of one window object per window, to stay inside the triangle budget; trees are kept few for the same reason.
- **Card models, all batches (2026-11-19):** the owner approved 25 new models in seven batches from preview sheets; each is approved in `americanModels.json` and mapped (services/parks/utilities in `cardModels.json`, industry in `placedBuildings.json`). Models are built at the largest footprint a card allows (variable-size industry cards: 3×2 or 4×3) and scale down to the drawn size. Cards still on their own simple shapes on purpose: tree, field. The shared Machine Shop and Freight Warehouse now serve only the workshop, factory, food plant and general factory.
- **Baker fix:** `averageTextureColour` in `src/render/buildingModels.ts` sampled a window-grid facade at 8×8, which landed only on glass and baked tall buildings navy. It now samples 61×61 (flat-colour bake; the Phase 13 atlas replaces it). Existing window-grid buildings now bake lighter.

## 2026-11-20 — Landmark cards draw their approved models

The five landmark models were approved on 2026-11-14 but the Phase 13B landmark cards drew simple boxes in `landmarkMesh.ts`. The cards now use `appendCardModel` like services do: monument, courthouse, depot and theater were added to `cardModels.json` (the stadium row already existed under the service card of the same id). The box shapes stay as the fallback. The Landmarks panel shows the baked thumbnail instead of a diamond placeholder; `serviceThumbGen.ts` bakes the four new thumbnails. Footprints match the cards (1×1, 3×3, 4×2, 2×3, 5×5). No owner approval needed: the models were already approved.

## 2026-11-19 — Phase 14B closing pass (the map editor)

- **The editor publishes `window.__editor`** (`world`, `size`, `project(x, z)`, `heightAt`, `waterAt`,
  `start()`), the counterpart of the game scene's `__terra`. A browser test cannot turn a pixel into a
  cell, so the editor hands its own camera mapping out instead of a test scanning the canvas. It is set
  in `EditorScene`'s effect and removed on unmount, exactly like `__terra`.
- **Esc cancels the "save before you leave?" prompt.** Found in the play-test: Escape did nothing on that
  dialog while it closes every other editor dialog. One keydown branch plus a unit test; no other
  behaviour changed.
- **Two approved spec rows are knowingly left without a player path**, and are recorded as REVIEW in
  `docs/specs/map-editor.md` §18 rather than marked done: a map **library screen** (reopen a saved map,
  delete one, the 50-map refusal and `msg.editor.mapInUse`) and a **city → map** button. `deleteMap`,
  its in-use check and `cityToMap` are built and tested; only the screens are missing. The owner decides
  whether that is the next small piece before Phase 15 or later.
- **A brush tool paints while the button is held, not on the click** (the scene ticks a stroke every
  90 ms). The browser case holds the button for that reason; a very fast click paints almost nothing.
  This is the engine's existing behaviour, not a choice made here.

## 2026-11-19 — Phase 14 approved

**Owner:** "Approve phase 14". Phase 14 is closed: P-14.1 … P-14.6 (saves with the ground in them, the album,
autosave and the two-tab rule, `.city` files, the Classic/Tough ending, the badges and profile) and P-14.7, the
map editor, built as Phase 14B. Every spec the phase uses is marked **tested** in `docs/specs/README.md`.
Step 5 of 14B is **uncommitted** and waits for a per-commit "yes"; nothing is pushed.

**Two approved `map-editor` rows still have no player path**, and the approval does not change that: there is no
map **library screen** (so a saved map cannot be reopened in the editor or deleted, and the 50-map, in-use and
delete-confirm rows cannot be played) and no **city → map** button. `deleteMap`, its in-use check and `cityToMap`
are built and tested; only the screens are missing (REVIEW in `map-editor.md` §18 and in
`docs/reviews/p-14.7-map-editor-for-claude-review.md`). The owner decides whether that small piece comes before
Phase 15 or later.

**Next is Phase 15, and it starts with a spec pass, not a build:** nine of the eleven specs its phase file lists
are drafts (`tutorial`, `audio`, `accessibility`, `graphics-settings`, `photo-mode`, `seasons-weather`, `tourism`,
`walk-mode`, `drive-mode`), so `AGENTS.md` stops the phase until they are completed to 21 aspects and approved.
`docs/prompts/NEXT_SESSION_PROMPT.md` is the Phase 15 prompt and says so.

## 2026-11-19 — Phase 14B.6: the map library screen and the city → map button

The owner approved Phase 14 and ordered the two remaining `map-editor` rows built **before Phase 15**. Both had
tested functions but no screen.

- **Your maps** (`src/ui/MapLibraryScreen.tsx`, from the title screen) reuses the album's card layout and its
  database. It lists the library, reopens a saved map in the editor (`loadMap` → the editor's `initialMap`) and
  deletes one after asking with `msg.editor.confirmDelete`. The in-use refusal names the cities via
  `msg.editor.mapInUseNames` — found while writing the test: the screen first used the generic `mapInUse`, which
  broke §3's "with the cities named" row. A corrupt entry is still skipped by `listMaps`, and the 50-map cap is
  still the library's own refusal.
- **Make a map from this city** (pause menu) runs the approved §21 `cityToMap` on the live world: heights, ground
  types and water only; edge links guessed from border roads; the city's own start; no roads, buildings, districts
  or money. The result opens in the editor **unsaved**, so the player edits it before saving; its name is the
  city's name and the owner can rename it in Details.
- **No save change.** The map travels inside a city save as before (version 25); deleting a library map never
  touches a city, which keeps its own copy.
- **Tests:** `MapLibraryScreen.test.tsx` 4 cases (empty, list newest-first and open, delete-after-asking, in-use
  refusal) and `tests/e2e/phase14b.spec.ts` 3 cases, including the library delete flow and the pause → make-a-map
  path at 1440 px, and the library at 375 px.

## 2026-11-19 — Phase 15 spec pass answered; the phase splits into 15A and 15B

The owner read the 39 questions in `docs/reviews/phase-15-spec-pass.md` and took **every recommendation**. All nine
draft specs are approved (status in each spec and in `docs/specs/README.md`); nothing is built until the owner says go.

- **Split (#1):** 15A = tutorial, settings shell, audio, accessibility, graphics presets, photo mode, day/night
  polish. 15B = seasons and weather, tourism, walk, drive. **Walk and drive stay Claude-only** (#2); no hand-off.
- **Tutorial (#4-#7):** the ten steps as written; shown by default in the first Classic, Tough or Sandbox city and
  never in a scenario; Show me pulses the button **and opens its panel**; the guide reuses an advisor portrait.
- **Audio (#8-#12):** licensed **CC0** packs recorded in `ASSETS.md`; the browser's **Web Audio API direct** (no
  Howler); mute on **Shift+M** (M is Budget); ambience as simple zoom-faded loops; channel defaults 100/70/100/80 and
  a **15 MB** total budget.
- **Accessibility (#13-#16):** colour-blind palettes **and patterns for overlays, zones and the build preview** (no
  whole-UI re-theme); the stored **85-130 % scale applies to HUD and panels**; every hotkey is remappable except Esc;
  keyboard reaches menus, HUD and panels, map placement still needs a pointer, no screen-reader map.
- **Graphics (#17-#20):** **three** presets (Low/Medium/High) - Ultra is dropped; first launch uses the existing
  capability check; **auto-drop once per session** under 25 FPS for 10 s with a toast and an opt-out; v1 controls are
  shadows, resolution scale, LOD, particles and FPS, with no MSAA switching and no distance blur.
- **Photo mode (#21-#23):** key **Shift+P**; **no depth of field** (filters are a canvas tint, no LUTs); **2x capture
  on desktop only**; saving is a **PNG download**.
- **Seasons and weather (#24-#27):** effects **on by default** with a cosmetics-only toggle; seasons follow the
  **game calendar month**; climate from a **small per-map table** (cold/temperate/tropical, custom maps temperate);
  the §19 multipliers approved as written.
- **Tourism (#28-#31):** v1 access is **highway/road only** (rail, harbour and airport arrive with Phase 11B); **two
  hotels** in v1 (guesthouse, hotel - grand hotel deferred); income **capped near 15 %**; visitors are **counts plus
  decorative tour buses**, not agents.
- **Walk (#32-#35):** the clock **pauses while walking**; ambient decorative walkers near the player only; no jump,
  gamepad later; key **F3** (G is road shape).
- **Drive (#36-#39):** **kinematic road-following**, no physics dependency; the six cars **reuse the eleven drawn
  vehicle meshes** with colours; the walk-drive switch is **cut in v1**.

**Why:** the nine drafts asked for systems the engine does not have; each answer keeps the spec buildable this phase
(tutorial, audio, presets, weather, tourism) or defers the part that would need a new dependency, new art or an
unbuilt phase (Ultra art, depth of field, Rapier, Phase 11B access, a walk-drive switch).

## 2026-11-19 — Phase 15A step 1: presets as one table, scale as a root font size

- **Three presets, one table** (`GRAPHICS_PLANS` in `src/render/quality.ts`): Low = no shadows, 1x pixel ratio,
  plain road detail; Medium = shadows at a 1024 map, 1.25x ratio; High = shadows at 2048, 2x ratio. Medium is new
  and its numbers are ours; it is the only preset that cannot come from the device check.
- **First launch picks once and saves.** `detectPreset` runs only while no choice is stored, so a weaker later
  session does not silently downgrade the player. A `?quality=low|high` flag still overrides everything.
- **A preset change rebuilds the 3D scene** (`CityScene` keyed by the preset in `GameScreen`) instead of patching a
  live renderer; it applies at once and the camera returns home. Patching the live loop would mean threading the
  plan through 1,700 lines for a rare action.
- **The UI scale is a root font size.** Every panel and HUD size in `styles.css` is in rem (no px font sizes), so
  `html { font-size: calc(16px * var(--ui-scale)) }` grows the interface and leaves the 3D view alone. The slider
  moves in 5 % steps between 85 and 130.
- **Auto-drop under 25 FPS is not built yet:** it needs the FPS counter from the same plan line; both come in a
  later step.

## 2026-11-19 — Phase 15A step 2: audio is generated in code, mute on F2

- **Sounds are made in code, not downloaded packs.** The owner approved licensed CC0 packs; the build instead
  synthesizes six effects (tone bursts) and a filtered noise ambience with the Web Audio API. Nothing is copied,
  there are no sample files or licences, and the asset record stays empty (0 MB) — this is an assumption to
  confirm, recorded here rather than silently changing the answer.
- **Mute is F2.** The approved answer said Shift+M, but `shift+m` is already `road.sideShift` in the hotkey table;
  F2 is free and is named in the Sound hint. The audio spec's key rows were updated.
- **Volumes live in preferences** and are repaired on load (percent, 0-100). Mute keeps the four numbers so
  unmuting restores them; the channel gain is master x channel, 0 while muted.
- **The audio context opens only inside a real gesture** (the browser's autoplay rule), and a hidden tab suspends
  it. Effects are throttled per type so a drag cannot stack sounds.
- **Ambience is one loop, not positional**, with its level set by camera distance and reported at most four times a
  second. It reads as city air; separate traffic/bird/water layers are a later refinement.
- **Music is one calm, original loop written in code.** Eight bars at 66 bpm in A minor (Am-F-C-G, twice): a
  triangle pad on each bar's chord, a soft sine bass on its root and a sparse sine melody, about 29 seconds, booked
  two seconds ahead on the music channel so a heavy frame cannot make it stutter. This is not the spec's "calm
  tracks rotating, intensity by city size/time of day" - one loop is the step's scope, and more tracks are a later
  refinement.
- **Construction completion has no sound**, though the spec lists it; it is open and listed in the step review note.


## 2026-11-20 — Phase 15A step 3: the guide is a list of signals, and audio got simpler

- **A step ticks from a signal, not an event listener.** `src/data/tutorial.json` gives each step the signals that
  complete it and the screen reports one signal at each action it already handles. Out-of-order play then works for
  free (do step 6 before step 1 and it is already ticked), and a reload cannot leave a step half-done.
- **Progress lives in the profile, version 3.** A version 1 or 2 profile loads with the guide at the first step, and
  an unknown signal is dropped, so a renamed step cannot wedge the card.
- **The card shows in free play only** — Classic, Tough and Sandbox — never in a scenario or a map-editor test play,
  and never again once hidden or finished; Settings → Tutorial clears the signals and un-hides it.
- **Show me pulses the button and opens the panel one level deep** (the approved answer) and never closes a panel
  that is already open.
- **The guide is June Pell, the existing guide persona, with an initial badge, not a portrait.** The approved answer
  was "reuse an existing advisor portrait", but the game has no portrait art at all and drawing one would be new
  art; the initial is the honest stand-in. Assumed, owner to confirm.
- **Guide posts in the feed are not built.** tutorial.md §6 lists "guide persona posts"; the card carries all the
  guidance, and posting each step would need ten new feed templates. Open, in the step review note.
- **Audio reviewed with fresh eyes:** one `unlocked` flag instead of a three-state string, a music loop that reports
  only what it uses, and a scheduler bounded by the loop rather than a magic number. Behaviour, levels and wiring
  are unchanged.

## 2026-11-20 — Building level-up is out of the MVP (owner decision)
- `balance.json → buildings.levels.enabled` is `false`. Buildings stay at level 1: no extra floors, no extra capacity. Decline and abandonment still run (`levels.ts`). The level code, the `buildings.md` §19 rules and their tests stay; the tests turn the flag on for themselves.
- **Why:** a levelled placed building lost its model and fell back to a plain box; a podium under the model made it float (tried and removed). Real extra floors need per-model floor lines (art work), which is after the MVP.
- **To bring it back:** set the flag to `true`, then give models a way to grow (cut at a floor line and add a wall band), re-tune the economy.

## 2026-11-20 — Phase 15A step 4: the colour mode is a render palette, and the key map is read late

- **The colour mode recolours, it does not re-theme.** A mode changes the zone fill, the map-layer tint, the lot
  markers and the build preview; nothing else in the UI or the 3D art moves. That is the approved answer, and it keeps
  the palette in one leaf module (`src/render/colorBlind.ts`) instead of a theme layer.
- **Normal keeps the data colours.** `zones.json` stays the source of the default zone fills; each deficient mode
  carries its own four Okabe–Ito fills and a three-role status set. Shapes (zone marks, the preview hatch, layer
  lightness) stay on in every mode, so colour is never the only signal.
- **The key map is read at event time.** `hotkeys.ts` holds a current map that App sets from preferences, so a remap
  applies without rebuilding the screen. The defaults from `hotkeys.json` are the fallback; an override that would
  take a key held by an action left at its default is dropped, and an unknown action is ignored.
- **Default keys deliberately collide** (V is Yard and the road profile, M is Budget and road side). The sanitizer
  therefore validates an override against the key it would steal, not against the whole table; the armed tool keeps
  deciding which meaning wins, as it already did.
- **Esc is fixed and cancellation wins.** It is never assignable; during a capture it only cancels the capture. The
  conflict prompt applies the swap only after the player confirms it, matching `msg.keys.conflict`'s question.
- **Dialogs own the keyboard while open.** A single hook traps Tab, focuses the first control, closes on Esc and stops
  the event before the window-level game shortcuts. The close callback lives in a ref so moving a slider does not
  remount the trap and yank focus back to the first control (found by the step-1 browser case).
- **Not in this step:** reduced motion (spec §19; belongs with step 5), the map editor's own scene, and the
  hard-coded Ctrl+S / Ctrl+Shift+D / zone-brush keys, which are not `hotkeys.json` entries.


## 2026-11-20 — Phase 15A gap pass: four rules, one switch each

- **The auto-drop is arithmetic, not a frame-loop hack.** `src/render/fpsMeter.ts` holds a one-second
  FPS window and an `AutoDrop` that adds frame time only while the measured rate is under 25, fires
  after ten seconds, and then refuses for the rest of its life. "Once per session" is therefore once
  per open game screen (a new or loaded city gets a fresh instance); a reloaded page also gets one.
  The setting starts on and an old preferences file without the key reads as on — the approved default
  — while an explicit `false` is honoured.
- **Music rotates by the game calendar and swells with the city.** Three loops, all ours: morning at
  72 bpm, the original calm loop at 66, evening at 60. The hour picks the track (06:00–12:00 /
  12:00–18:00 / the rest) and the mix is 0.75 at an empty map growing to 1.0 at 20,000 people, × 0.6
  at night. A scene change is applied at the **next loop boundary**, so no track ever cuts mid-bar and
  the scheduler needs no crossfade.
- **Night ambience is a filter, not a second loop.** `ambienceToneFor(night)` is 700 Hz by day and
  460 Hz after 18:30; the port moves it with a 1.5 s target so it cannot click. Night in music and in
  ambience uses the same window as `day-night` §20, so the two never disagree.
- **The guide's portrait is new, original SVG art.** The approved answer said "reuse an advisor
  portrait", but the game has no portrait art at all. `src/ui/GuidePortrait.tsx` draws June Pell as
  flat shapes in our own palette, recorded in `ASSETS.md`; no image file, nothing downloaded. This
  replaces the initial badge the tutorial step shipped with.
- **Guide posts are driven by the saved signals, seeded on first render.** An effect over
  `tutorial.signals` posts one feed row per newly seen signal from `guide`, `once: true`, severity 0;
  the first run copies the loaded signals into the seen set without posting, so a reloaded city never
  replays its old lines and an out-of-order tick still gets its own post.
- **A finished building has a sound.** `built` is a two-tone rise with a 900 ms throttle, played once
  per day tick that completes a building, not per building in the list.

## 2026-11-20 — Seasons and weather: the calendar, one seed, and one roll a day

- **A month is thirty days, and December keeps the extra five.** `monthOf` is deliberately simple
  (day 1–30 = January, … 331–365 = December), so a player can predict the seasons from the day
  counter without a calendar screen. Season = winter (12, 1, 2), spring (3–5), summer (6–8),
  autumn (9–11), from `weather.json`.
- **The roll is seeded and squashed twice.** `nextRandom` is an LCG; one round alone gives almost
  the same first value for neighbouring seeds (the multiplier is small against 2^32), so seeds 1–80
  all rolled "clear". Two rounds before the draw spread it; the seed is stored in the state, so a
  reloaded city continues the same sequence.
- **A day tick rolls at most once, however many days passed.** A week skipped at 4× is one roll, not
  seven: the city should feel the weather change, not replay a week of it in one frame. The hours
  left are still spent, so the rhythm stays honest.
- **Traffic weather is a capacity multiplier.** The approved rows say "−5 %, −20 %, −10 %, −15 %
  speed"; on the BPR curve the same effect is a smaller capacity, which is one number in one place
  (`traffic.ts`) and needs no new speed concept.
- **Solar and wind scale by the plant's `look`** (`turbine`, `solar`) in `runningSources`, the one
  place that already says "output after weather and daylight". Every other plant is × 1 on every
  day, which is why no existing test moved.
- **Rain reaches the air grid by default now.** `pollutionGrids` used to be called with
  `{ rain: false }` everywhere; the callers now omit it and the function asks the weather (an
  explicit option still wins). Rain therefore halves air pollution in approval, land value, health
  and the layers, which is what the table already said it would.
- **The effects switch lives in the Weather & Time panel, not Settings.** The approved answer put it
  in Settings; the panel is where the season and weather are picked, and it saves with the city
  rather than the browser. **Assumed, owner to confirm** — moving it is a small change if she prefers
  Settings.
- **The visuals are a CSS wash, not 3D weather.** A fixed overlay tints the picture per state and, on
  Medium/High and without reduced motion, draws rain streaks or snow dots. Low graphics and reduced
  motion keep the tint only, as §12 asks. Wet roads, snow on roofs and 3D particles are open.
- **Save version 26** adds `weather`; migration 25 → 26 is identity because a null block means "make
  the city's own on the next day tick". Junk fields are repaired one by one; a bad state becomes
  clear, a bad climate the map's own, and a non-boolean `auto` keeps the approved default (on).
- **The FPS counter now reads within a quarter second.** It used to wait for a full second and show
  0, which read as a broken counter; `FpsMeter` takes a provisional reading once 250 ms of frames
  exist and still resets its window each second.

## 2026-11-21 — Phase 15B step 2: tourism, one score, one visitor count, one capped day

- **Attractiveness is a sum of rows, and every row is a number in `tourism.json`.** Landmarks bring
  their own `attraction` (the spec's tourism column, added back to `landmarks.json`: 6 for the
  monument, courthouse and depot, 10 for the theatre and stadium); parks bring up to 12 by the share
  of people a park covers; each heritage district 6; sand gives 1 point per 40 cells, capped at 15;
  the crime average takes up to 10 away and uncollected rubbish up to 10 more; the weather multiplier
  from `weather.json` (fog 0.9) applies to the total. This is the five numbers the owner answered
  "all recommended" to on 2026-11-20, nothing re-opened.
- **Cleanliness is the share of the city's rubbish that is collected**, read from the same utility
  solve the rubbish layer uses, and **the penalty stops at half its weight — 5 of 10 points**
  (`cleanlinessPenaltyMax`, owner 2026-11-21). A city with buildings and no landfill yet loses 5, so
  a young city with one landmark and a hotel still has visitors (11, not 6) while the streets are
  dirty; a fully served city loses nothing. The breakdown shows the −5, and a landfill (unlocked at
  0 residents) closes the gap.
- **Access is the road link to the map edge plus a highway, 1 + 0.25 capped at 1.25.** The link check
  is `linkedEdgeIds` from `cityLink.ts` — the same one trade uses — because a city nobody can drive
  into has no visitors. Rail, harbour and airport terms wait for Phase 11B, exactly as approved.
- **Visitors are `round(score × access)`, capped at 400 + 2 % of the residents.** The ceiling only
  bites a city with a very large score (70 heritage districts reach it in a test); its job is to
  stop a map full of sand and museums from paying out like a metropolis.
- **The two hotels are ordinary Shops cards with locked size and floors.** The guesthouse is 2×2,
  two floors; the hotel 3×3, four floors; both use `perCellFloor` 2.5 and 3.333 so the card's
  capacity is exactly 20 and 120 and its price exactly ◉3,000 and ◉12,000 — the approved table,
  checked by a test against `tourism.json`. A hotel's capacity is its **beds**; in the aggregate
  people model that same number is also the staff it employs, which is the one simplification here.
  **Assumed, owner to confirm.**
- **The money is taken at the midnight close**, so the books and the panel cannot disagree: beds pay
  the full ◉12 a visitor, day-trippers 40 %, and the day is capped at 15 % of that day's **tax**
  income (trade is left out of the cap so a big contract cannot inflate tourism). The HUD's net
  forecast reads yesterday's recorded tourism instead of solving parks, rubbish and crime again on
  every tick.
- **A disaster halves arrivals for seven days**, opened by the same alert card that tells the player
  a disaster happened, and stored as the last day of the window so a reload keeps it.
- **The module switch is the city's, not the browser's**, like the weather's effects switch: it
  lives in the save block and appears in a new **Settings → Game** section, shown only inside a city.
  Sandbox cities have no treasury, so they earn nothing; the panel says so instead of quoting a cap
  of zero (found in the play-test).
- **The Tourism tab is inside Townsfolk, not a panel of its own.** `tourism.md` §5 says "Tourism tab
  in Townsfolk/Budget"; the owner's go message repeated "the Tourism panel", which the plan's
  shorthand had called a new panel. The tab is the spec's own wording and needs no new HUD button.
- **Save version 27** adds `tourism`; migration 26 → 27 is identity because a null block starts the
  module on the first day. Junk is repaired: bad numbers clamp, a bad day is dropped, and a missing
  `enabled` reads as on.
- **Not built here:** the §6 decorative tour buses (they belong to the Phase 11 vehicle stream, which
  this piece leaves alone), and the rail/harbour/airport access multipliers (Phase 11B).

## 2026-12-27 — Play-test pass: rules that changed while fixing bugs

Full list: `docs/reviews/play-test-2026-12-27.md`. No price or balance number changed.

- **One rule for "is this building on a street"** (`engine/access.ts`): a grown building counts up to 4 tiles back from
  its street, a placed one must touch it. Utilities, services, fire, death care and traffic all ask it. Before, each had
  its own version, and back rows never got power.
- **A service gets power and water from its street**, not only from inside a plant's circle, the same as homes do.
- **Redo checks the ground and the money again** (`engine/redoCheck.ts`); undo and redo move only the price of the thing,
  never the whole treasury.
- **Nothing grows on uncleared ruins** (this is Phase 10 answer 12, which the code did not do).
- **A graphics change keeps the camera.**
- **"1 floors" is corrected in one place** (`i18n/oneThing.ts`, English only) rather than with two copies of ~70 strings.
- **Reduced motion follows the computer's own setting** until the player picks one in Settings.
- **Animation numbers** live in `src/data/motion.json` and `traffic.json → vehicles`. New movement is off with reduced
  motion and on low graphics.
- **Traffic keeps straight on 70 % of the time at a crossing.** The code always said so, but compared the wrong thing.
- **A curve's end is a junction** (`planBetween`): a pencil road or an arc that ends on a straight road's side, or on the
  tile beside it, cuts that road under the same angle and spacing rules as a straight road. An arc that only crosses a road
  on its way is still refused, and rounded corners of an L are not junctions.
- **Cars are drawn on the road's line** (`engine/roadLine.ts`), while routes are still planned tile by tile.
- **`perf-budgets.json → city.roadMeshMs` (3,000)** is a guard in the slow test runner, not a target for the game.
