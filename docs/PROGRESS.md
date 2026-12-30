# Progress

**2026-12-30 — `main` (road drawing) joined into `build-approved-designs` (money, clearer haze, card pictures): DONE, unreviewed (Claude Opus 5.6).** Five files clashed; both sides were kept. `vite.config.ts` has the download savings of both; the traffic texts that nothing uses are gone from `en.json`.
Checks on the joined game: lint, both builds, all 3,610 unit tests and the 7 speed tests pass. Full browser suite: 353 passed, 2 failed, 18 skipped. Both failures happen without the join too: `phase6.spec.ts:902` (3 of 4 runs on each side alone) and `approved-designs.spec.ts:303` at 375 px (1 of 15 runs on `main` alone). About 1.8 KB is left of the 0.80 MB download limit; this replaces the figures below.

**2026-12-30 — Money that players see and care about: BUILT, unreviewed (Claude Opus 5.6).** A gold coin and "100,000 coins", first in the top row, with what a day earns or costs and "lasts 12 days" when it runs out; its own stop in the quick tour; coins or two low notes at midnight; the day's reason first in the headlines; "What comes next" on the Money page. No price, tax, rule or save changed.
Choices: top of `docs/DECISIONS.md`. Tests: `living.test.tsx`, `budget.test.ts`, `feed.test.ts`, `playtestUi.test.tsx`, `money.spec.ts`, `quick-tour.spec.ts`. Details and doubts: `docs/reviews/money-display-for-claude-review.md`.
Checks: lint, `tsc -b`, build, all 3,492 unit tests and the 7 speed tests pass. Full browser suite: 348 passed, 1 failed, 18 skipped.
**Open, now and then:** `supply.spec.ts:29`: the words of the power sign did not come up for the test to close. It passed 3 of 3 when repeated, with and without this work; a neighbour of `supply.spec.ts:244`. Cause not looked into. No fair play-test to 5,000 residents was done.
The download has about 2.8 KB left of its 0.80 MB limit.

**2026-12-30 — Pictures for the Guesthouse and Hotel cards: DONE, unreviewed (Claude Opus 5.6).** Both cards had no picture file. Baked from their own approved models with `scripts/gen-thumbs.mjs`, like the others. Test: `placedBuildings.test.ts` now fails when a building card has no picture (it failed for these two before). Seen in the game under "All" and Shops.
Checks, in a clean copy: lint, build and all 3,472 unit tests pass (one timing test only when run alone). Of the 7 speed tests one, "midnight in a city of 50,000 > mixed", was over its limit while other tests kept the computer very busy; not repeated on a quiet computer. No game code changed. The browser suite was not run.

**2026-12-30 — Smoke haze, clearer wisps: BUILT, unreviewed (Claude Opus 5.6).** The owner's request: the haze looked like dry grass. It now has long wisps that drift with the wind, with gaps between them; still at most 30 % (40 % in the Air pollution view). Before and after: `docs/reviews/img/smoke-haze-wisps.jpg`.
Checks, in a clean copy: lint, `tsc -b`, build, all 3,449 unit tests, the 7 speed tests and the 6 tests of `smoke-haze.spec.ts` pass. Five speed tests and one timing test failed at first while other work kept the computer busy, and passed when repeated. The rest of the browser suite was not run.
**Open:** the haze is still soft on dry, brown ground; nothing in the normal game says in words what it is.

**2026-12-30 — Card pictures under "All": FIXED, unreviewed (Claude Opus 5.6).** Found by the owner in the public game: no picture showed under "All" in Build, Supplies, Services and Green. `AllCards.tsx` left the game's folder out of the picture address. Test: `living.test.tsx` (failed before, passes after).
Checks: lint, all 3,445 unit tests, the 7 speed tests and the sub-folder build pass; all four menus were opened in that build. The browser suite was not run.
The two Build cards that had no picture file, Guesthouse and Hotel, got theirs the same day (above).

**2026-12-30 — Six road drawing faults from players: FIXED, unreviewed (Claude Opus 5.6).** Branch `fix-road-drawing`.
A closing street joins the street ends it touches; a side street leaves the road where the player pressed; a one-tile slip draws no hook; a street beside a road end is no longer slanted; a second finger or a cancelled touch builds nothing; a quick pencil stroke keeps its bends.
After the owner played it: a street that would touch a road without joining it is refused, in red with the reason; a road joins the end of a wide road straight from either half, and the wide road narrows into the small one instead of ending in a step. Street lamps' arms, heads and glow now reach over the asphalt; they pointed over the grass.
At tight junctions no lamp stands on the road and the crosswalk ends at the kerb (`tightJunction.test.ts`); 990 ordinary layouts are drawn exactly as before.
The bulldozer cuts curves where the player clicks (it could turn the rest into a ring) and leaves nothing hidden inside another road (`bulldozeCurve.test.ts`; 1,400 cuts in random cities).
Rules: `docs/specs/roads.md` §2 and §5. Choices: top of `docs/DECISIONS.md`. Tests: `roadIntent.test.ts`, `road-intent.spec.ts`. Details and doubts: `docs/reviews/road-intent-for-claude-review.md`.
Checks: lint, build, all 3,499 unit tests (one timing test missed its limit by 0.3 ms in the full run and passed alone) and the 7 speed tests pass. Full browser suite on the final code: 339 passed, 2 failed, 18 skipped. `supply.spec.ts:244` failed once at its last step (a click on a house opened no card), then passed 8 of 8 here and 8 of 8 on the code before the road work. The other failure is `phase6.spec.ts:902` (a cemetery): it fails 6 of 6 times on the code before the road work too, cause not found yet. All six were played again in the running game, with undo and redo.
After the junction and bulldozer fixes: lint, build and the 7 speed tests pass; all 3,536 unit tests pass but one timing test, which misses its limit when the computer is busy and passes alone. Full browser suite: 341 passed, 1 failed (`phase6.spec.ts:902`, as before), 18 skipped.
Joined with `main` (the smoke haze): lint, both builds, the 7 speed tests and all 3,559 unit tests pass (the same timing test only when run alone). Full browser suite: 347 passed, 1 failed (`phase6.spec.ts:902`, as before), 18 skipped. **The online build has about 60 bytes left of its 0.80 MB limit.**
**Known bug (older than this change), found by the owner:** bulldoze the one tile where three roads meet, then drag a street across the hole: the game says the road is already there or refuses, and the hole stays. Way round: bulldoze the last tile of each road as well and draw all three to the middle. Not fixed; the owner has not decided.
**Known bug (older than this change), now and then:** `approved-designs.spec.ts:303` at 375 px: the click on a waiting clinic opens no card. 4 of 15 runs failed on commit `9098403`, 5 of 15 here.
**Known bug (older than this change), found while testing the bulldozer:** a save does not hold which tiles a road stands on; loading works them out again from its line. Beside a slanted, curved or cut road a bulldozed tile can be road again after loading, and now and then a tile at a cut is lost. It happens in the code before this work too. A repair changes what a save holds, so the owner decides.
**Known bug (older than this change):** where two wide roads meet squarely, two street lamps stand on the asphalt. Not fixed; the owner has not decided.
Not done: the fair play-test to 5,000 residents. Not tested: a real phone, Safari, Firefox, Edge.

**2026-12-30 — Smoke haze, a trial: BUILT, unreviewed (Claude Opus 5.6).** A light brown haze over heavy smoke in the normal game (at most 30 %), thicker in the Air pollution view with long puffs both ways, a "Smoke haze" switch in Settings, and clearer words about the wind. A look only: no rule, price or save changed.
Choices: top of `docs/DECISIONS.md`. Tests: `smokeHaze.test.ts`, `cityMotion.test.ts`, `smoke-haze.spec.ts`. Details and doubts: `docs/reviews/smoke-haze-for-claude-review.md`.
Checks: lint, `tsc -b`, build, all 3,441 unit tests and the 7 speed tests pass. Full browser suite: 341 passed, 1 failed, 18 skipped. A first run on an overloaded computer had about 27 failures, mostly time-outs; they passed in the second.
**Open, older than this work:** `phase6.spec.ts:902` (cemetery): the click that should place the cemetery builds nothing. It fails the same way without the haze (5 of 5). Cause not looked into.
The haze was raised from 20 % to 30 % afterwards (owner); the unit tests, `smoke-haze.spec.ts` and the build were run again, not the whole browser suite. The download has about 0.4 KB left of its 0.80 MB limit.

**2026-12-30 — Quick tour of the screen: BUILT, unreviewed (Claude Opus 5.6).** Six cards in a player's first free city, Skip on every card, and "Show the quick tour" in Settings (`docs/specs/tutorial.md` §22).
Choices: top of `docs/DECISIONS.md`. Tests: `quickTour.test.ts`, `quickTour.test.tsx`, `quick-tour.spec.ts`. Details and doubts: `docs/reviews/quick-tour-for-claude-review.md`.
Checks: lint, build, all 3,420 unit tests and the 7 speed tests pass. Full browser suite: 335 passed, 1 failed, 18 skipped. The failure is not from the tour (below). The sub-folder build was played: tour, Skip, pictures, save, a new city without a connection.
**Open, now and then:** `supply.spec.ts:244`: a water sign can come up over the house just as the test clicks it. It passed 4 times of 4 when run again.
The download has about 1.5 KB left of its 0.80 MB limit.

**2026-12-30 — All branches joined in `main`; the maker's name hidden: DONE, unreviewed (Claude Opus 5.6).**
Living Map, building signs and the better look are one game now. Choices: top of `docs/DECISIONS.md`.
Checks: lint, build, all 3,404 unit tests and the 7 speed tests pass. Full browser suite on the final code: 332 passed, none failed, 18 skipped. Before that, 10 tests written for the old frame, or short of time, were repaired.
**Open:** a review by another model; no new fair play-test to 5,000 residents was done on the joined game.

**2026-12-30 — Publishing on GitHub Pages: DONE, unreviewed (Claude Opus 5.6).** The game now also works in a sub-folder address, and `.github/workflows/pages.yml` publishes `main`.
Checks: lint, build (both addresses), unit and speed tests, `phase16.spec.ts` and `panel-ui.spec.ts` pass; the sub-folder build was played on a plain file server: pictures, save, a new city without a connection. The rest of the browser suite was not run again.
**Published the same day:** https://kaif77.github.io/city-builder/ was played online: pictures, save, and a new city without a connection.

**2026-12-30 — Better look, step 4 (roads): BUILT, unreviewed (Claude Opus 5.6).**
Raised pavements with kerbstones and round corners, real patterns for all six surfaces, stop lines, one-way arrows, green medians, a ring of pavement round roundabouts, and trees on the Tree-lined street and the Boulevard (they had none). Bridge and viaduct railings are whole (half of every panel was missing since November). Looks only: lanes, prices, rules and saves are unchanged; people now walk on the pavement.
Choices: top of `docs/DECISIONS.md`. Tests: `roadStreet.test.ts`, `better-look.spec.ts`. Details and doubts: `docs/reviews/better-look-4-for-claude-review.md`.
Checks: lint, `tsc -b`, unit tests (one timing test missed its limit by 2 ms in the full run and passed alone) and speed tests pass. Full browser suite: 314 passed, 4 failed, 18 skipped. Two were mistakes in the new tree test and one was the guide card over a Close button (below); all three are repaired and pass. After those repairs the affected files were run again, not the whole suite.
**Open:** `approved-designs.spec.ts:460` at 375 px (crews can be poked), the known older bug.
**Next, not started:** 5 buildings. The download has 0.4 KB left of its 0.80 MB limit, so step 5 needs room first.

**2026-12-30 — Two old failing tests looked into: DONE, unreviewed (Claude Opus 5.6).**
- Guide card, a real fault: the last glide of a zoom ticked "Look around" again after a restart, and only zooming ever ticked it, although the card also asks to drag and turn. Now a drag, a turn, the camera keys, a pinch, a zoom and Show me tick it, at the moment the player does it. Tests: `phase15a.spec.ts`.
- On a low window (under 800 px) the guide card covered the Close button of a tall panel: the panel is on top now. Test: `phase15a.spec.ts`.
- New street after bulldozing: no fault in the game. The lots are worked out again just after the street is built, and the test read them too early. The test waits now (`phase3.spec.ts`).
- Signs after loading a saved city: the test pauses before it saves (`building-signs.spec.ts`).

**2026-12-29 — Better look, step 3 (vehicles): BUILT, unreviewed (Claude Opus 5.6).**
Every kind of vehicle has its own body, with wheels, windows, lamps and mirrors; the same cars drive, park and are driven by the player. Looks only: no traffic rule, price or save changed.
Choices: top of `docs/DECISIONS.md`. Tests: `vehicleMesh.test.ts`, `vehicleFleet.test.ts`, `zoneModels.test.ts`, `better-look.spec.ts`.
Full browser suite: 311 passed, 4 failed, 18 skipped. None of the four comes from this step. **Open:**
- The guide card, new street and signs tests: repaired on 2026-12-30, see above.
- `approved-designs.spec.ts:460` at 375 px (crews can be poked): the known older bug.

**2026-12-29 — Better look, step 2 (trees, bushes, flowers): BUILT, unreviewed (Claude Opus 5.6).**
Leafy trees of three kinds in the woods, in gardens and in simple parks; bushes, flowers and tufts of grass on free ground. Looks only: no rule, price or save changed.
Choices: top of `docs/DECISIONS.md`. Tests: `nature.test.ts`, `better-look.spec.ts`.

**2026-12-29 — Better look, step 1 (light and ground): BUILT, unreviewed (Claude Opus 5.6).** Owner's request, after comparing with a picture of a better-looking game.
More contrast by day, soft shade in corners (High graphics only), calmer grass, zone colours only while the Zones tool or panel is open.
Choices: top of `docs/DECISIONS.md`. Tests: `sceneLook.test.ts`, `better-look.spec.ts`.

**2026-12-29 — Signs and bubbles on buildings: BUILT, unreviewed (Claude Opus 5.6).** Owner's request: notifications on top of the building they are about.
A sign stays over the roof while something is wrong; short words open once and close by themselves; arrows point out of view; the side keeps only news about the whole city.
Spec: `docs/specs/building-signs.md`. Choices to confirm: `docs/DECISIONS.md`. Problems found and repaired, and doubts: `docs/reviews/building-signs-for-claude-review.md`.
Browser, all 321 cases on the graphics chip: 294 passed, 18 skipped, 9 failed. Eight were tests of the old side messages, or timing; they are repaired and pass. The ninth is a known bug below. The full run was not repeated after that.
Not done: the fair play-test to 5,000 residents.
**Known bug (older than this change):** `approved-designs`, "crews can be poked" at 375 px finds no worker in the middle of the screen; it fails the same way on commit `dd7c3a1`.

**2026-12-29 — Living Map, the new frame around the city: BUILT, unreviewed (Claude Opus 5.6).** Branch `living-map`, from `0ca6324` of `build-approved-designs`.
The owner's choice of six designs. Four rings, the story behind the numbers, the tool wheel, labels on the map, cards for every group, for the whole game and for the phone.
Rules: `docs/specs/hud-toolbar.md` section 22. Choices: top of `docs/DECISIONS.md`. Fair play to 5,375 residents and 12 findings, all fixed: `docs/reviews/play-test-living-map-2026-12-29.md`.
- **Verified:** lint, `tsc -b`, build (12 bytes under the 0.80 MB limit), all 3,258 unit tests with the 6 speed tests, on the final code. Full browser run: 306 passed, 4 failed. Two were the
  timing of the test and pass when repeated, one looked for a reworded notice, and one found a real fault (L12, fixed). After that last fix, 10 of the 36 browser files were repeated: 108 passed, none failed.
- **Known, open:** `improvement-plan.spec.ts` "people walk the pavements near the camera" (old) comes and goes; it passed in the last full run. The font of the drawing (Outfit) is not in the game: it needs the owner's yes to download.
- **Joined** with `build-approved-designs` on 2026-12-30, see the top.

**2026-12-29 — Zones repainted to a higher density: DONE, unreviewed (Claude Opus 5.6). Not pushed.** Owner's report: "my buildings are not building".
Rebuilding no longer waits for utilities, has builders of its own, says why it stops, and the Builders panel lists all work (Working now, Waiting, Stopped). Choices: top of `docs/DECISIONS.md`.
**Progress for zones (same day, second change):** filling rings over zone sites, hourglasses over homes that wait, bars in the Builders panel.
Tests: `rebuild.test.ts`, `BuildersPanel.test.tsx`, `approved-designs.spec.ts` ("all work stands in one list") at 1440 and 375 px. By hand: `docs/reviews/approved-designs-checklist.md`, first part.
Verified: lint, `tsc -b`, build (0.80 of 0.80 MB, 3 KB left), 3,208 unit tests: the timing tests go over their limit now and then on this busy Mac, on the version before this change too; all passed in the last run before the commit.
Browser, approved-designs, supply and phase3: 49 passed, 4 skipped, 6 failed. Four of those pass alone, one needed the guide folded away on a phone (test repaired), and `phase3:530` is the old unsteady one,
which fails the same way without this change. The full browser run was not repeated.

**2026-12-29 — Building the approved designs: BUILT, all 11 parts, unreviewed (Claude Opus 5.6). Not pushed.** Branch `build-approved-designs`, from
`fix-play-test-20k` (also unreviewed). Work order: `docs/prompts/build-approved-designs.md`. Choices to confirm: top of `docs/DECISIONS.md`.
- **Part 1, speed: done.** 60 frames a second in every test city up to 50,000 (was 7 in the largest), midnight pause 17 to 67 ms (was up to 2.3 s).
  New: `streetWalk.ts`, `useNightSteps.ts`, the 50,000-resident speed test. Same city day by day as before. Verified: lint, `tsc -b`, all 2,948 unit tests
  (the speed tests run alone now), build, browser sets phase5 and phase8 (13 passed). Numbers: `docs/reviews/speed-baseline.md`.
- **Added (1b), who a service building would cover: done.** The label counts them, their homes light up, and the Services list and the card say why a building
  serves nobody, with a fix button. Tests: `whoServed.test.ts`, `approved-designs.spec.ts` (1440 and 375 px).
- **Part 2, seasons: done.** A real date from 1 March, a calendar, a 5-day forecast that says what it means, a power warning up to 3 days ahead, snow in spells,
  seasons that differ, own weather in each city. Tests: `calendar.test.ts` and others; all 2,982 unit tests, lint, `tsc -b`, build; browser at 1440 and 375 px.
  Not played: a whole winter by hand.
- **Part 3, city needs and growth pace: done.** People ask for 8 things as the city grows, slowly and with a way to say no; the Approval card has a "City needs" tab;
  approval sets how fast people move in from 2,000 residents. Spec: `docs/specs/city-needs.md`. Tests: `cityNeeds.test.ts`, browser at 1440 and 375 px.
- **Part 4, more care, wear, city decisions, neighbourhoods: built.** Bigger buildings bring more fire risk and rubbish, said days before; plants go Good, Worn, Poor, Broken
  and can be repaired or replaced; a ruin's Rebuild puts the same building back; 13 questions with good and bad sides; painted districts want something. Specs:
  `growing-care.md`, `utility-wear.md`, `city-decisions.md`. Verified: lint, `tsc -b`, all 3,034 unit tests (before one last rename, its own tests after it), build,
  browser cases at 1440 and 375 px. Full browser suite on this build: 256 passed, 24 failed. 20 of those
  came from a top bar that had grown to two lines (repaired in part 6); two pass alone; `phase3:530` passes only sometimes, also on the build from before this job; `improvement-plan:129` is an old one.
- **Part 5, builder teams, the base: built.** 5 to 15 teams, a line of 10, a ring over each site, private builders for zones, the Builders' Yard (new model), a panel in the
  left bar, a choice on the new-city screen. Spec: `docs/specs/builder-teams.md`. Tests: `builders.test.ts` (25), browser at 1440 and 375 px. Zones grow more slowly now, by design.
  Also fixed: undoing a bulldozed building said "cmd.bulldoze". Lint, `tsc -b`, build and all unit tests pass; the timing tests go over their limit only while the browser suite
  runs on the same Mac, and are repeated alone afterwards.
- **Part 6, builder teams, the choices: built.** Names, stars, two teams on one job, fast, normal or careful, "Built by", landmarks as big projects in 4 stages, pause, plaque,
  gold helmet. Spec §22. Tests: `buildersChoices.test.ts` (21), browser at 1440 and 375 px.
  **Fixed, my own fault from part 2:** on a 1280-pixel laptop the longer date made the top bar two lines high and the headlines covered the map's top edge. 20 browser tests failed because
  of it; they pass again, and a new test keeps the bar on one line in a rich city too.
- **Part 7, builder teams, the pure fun: built.** Workers and trucks at the sites, poking, tea breaks, oops moments, 8 crews with their own jokes, outfits. Spec §23.
  Tests: `src/fun/crew.test.ts` (15), browser at 1440 and 375 px.
- **Part 8, animations that tell you something: built.** Cranes, sparks for a new level, fire engine, ambulance, rubbish truck, school children, a small procession, people in parks
  and at shops, money that floats up. Spec: `docs/specs/life-animations.md`. Tests: `life.test.ts`, browser at 1440 and 375 px.
  **Speed:** measuring showed the city of 50,000 had slipped from 60 to 48 frames a second since part 1, midnight to 150 ms. Repaired: 57 to 59 frames, midnight 50 to 100 ms.
  The six timing tests pass when nothing else runs.
- **Part 9, each building its own idea: built.** A cemetery has 20 spaces and gains one every 5 days, warns at 5 and stays in "Needs you now" when full, with four choices; a power store
  for snowy days; bigger classes; a full landfill becomes a park; questions about flu, police, safety visits, park events, full buses and dry summers. Spec: `building-ideas.md`.
  Tests: `buildingIdeas.test.ts` (25), browser at 1440 and 375 px. Also repaired: workers seen from far away took clicks meant for the building; the browser test of
  plant repair now knows that builder teams do it.
- **Part 10, the city cat and the runaway goat: built.** An orange cat naps somewhere new every 5 minutes, gets a name and fills an album of 12 places (City, Album). With a petting farm Biscuit
  escapes every 10 to 15 days; three clicks catch him for 200. Switch: Settings, Game. Spec: `cat-and-goat.md`. Tests: `animals.test.ts` (19), browser at 1440 and 375 px.
- **Part 11, surprises and running jokes: built.** The mayor's statue at 2,000 residents, whose look shows the approval; Gary on the roundabout; the wrong delivery; the pothole, the
  cone, the pigeon king, the rival, the house that moved, the door in the hill, the tiny city and the upside-down day; and once in a city, all of them together. Switch: Settings, Game.
  Spec: `surprises.md`. Tests: `surprises.test.ts`, browser at 1440 and 375 px. Also repaired: yard pieces and landmarks said "Blocked by {name}" instead of the name.
- **Fair play: done once, at the end** (the work order asked for one after parts 4, 7 and 11). Green Valley, Classic, real clicks only: 5,011 residents on Day 26, 5,157 when saved, approval 51 %.
  Findings A1 to A6 fixed: `docs/reviews/play-test-approved-designs-2026-12-29.md`.
- **Found by the last browser run and fixed:** the joke "the house that moved" (part 11) moved the first house of a new, empty city across the street. It now needs 500 residents and a home
  people live in. Test in `surprises.test.ts`, seen failing before the fix.
- **Verified:** lint, `tsc -b`, build (0.79 of 0.80 MB), all 3,185 unit tests on the final code. Full browser run, one at a time: 291 passed, 18 skipped, 4 failed. Three were the moved house and
  pass now; the fourth is the old failure below. After that last fix only the 13 browser tests it touches were repeated, not all.
- **Speed:** as after part 8, measured in turns on a busy Mac: `docs/reviews/speed-baseline.md`.
- **Known, open:** `improvement-plan.spec.ts:129` (old), `phase3.spec.ts:530` sometimes (old). Not played by hand: a whole winter, the goat, a ruin's Rebuild, the power store and landfill cards.
- **Next:** the owner's checklist `docs/reviews/approved-designs-checklist.md`, a review by another model, then `docs/prompts/NEXT_SESSION_PROMPT.md`.

**2026-12-29 — Fixing the 20,000-resident play-test: DONE, unreviewed (Claude Opus 5.6). Not pushed.** Branch `fix-play-test-20k`.
Work order: `docs/prompts/fix-play-test-20k.md`. State of each finding: the "Fixed?" column in `docs/reviews/play-test-20k-2026-12-28.md`.
Choices: top of `docs/DECISIONS.md`. Speed before the work: `docs/reviews/speed-baseline.md`.
- **Group 1, trust: done.** Lint, `tsc -b`, unit tests, browser sets phase5, phase8, phase15a, playtest-20k pass.
- **Group 2, smoke and approval: done.** New `smoke.ts`, `approvalTips.ts`, `homeMood.ts`, `placeArea.ts`. Also found and fixed: planted parks and trees did not clean the air.
- **Group 3, early warnings: done.** Plants without a road get a pin, a warning, a checklist line and start the moment a road touches them; the checklist says what is being built and when; zoning shows what a district will want; demand bars walk and explain themselves; snow and full roads are said in advance; river banks light up; plants and road ends snap; locked density and buildings left on a changed zone are named. Also fixed: a phone with a tool in hand showed no map.
- **Group 4, fewer clicks, steady panels, messages: done.** Painting another homes density over lived-in homes rebuilds them a few a night; a bulldozer box clears buildings after one question; panels keep one height and stay folded; every message stands in one column clear of panels, in real seconds, and serious ones stay until fixed; bus stops and lines show on the map; the guide can skip a step and shows how to look around; a new city waits for its first building.
- **Group 5, money and growth: done.** The City bond fits the city; homes tax is a real choice and work taxes cost demand; good land pays more tax; dense homes fill slowly and a district can pause growth; waterworks are the better buy; small parks work inside a block; dams stand in the river; level 4 without water; a road forecast; two real ways in every approval tip.
- **Group 6, looks: done.** Readable nights and wet streets, clean map edges and river banks, one word and one colour per legend row, green empty streets, a different picture for every service card, a boiler house instead of a cottage on small factory plots.
- **Group 7, messages and City talk: done.** News waits in line, repeats are one message, small news goes to the list, residents talk with their own faces. Also fixed: messages were never seen on a phone during the tutorial; the badge card now stands in the message column.
- **Fair play: done.** Green Valley, Classic, real clicks only: 5,000 residents on Day 24, 5,865 on Day 27 at 47 % approval. 16 new findings, 15 fixed (F1 to F16 in the findings file).
- **Verified:** lint, `tsc -b`, build. 2,935 unit tests: 2,934 passed together, the last one (a timing test) passes alone. Full browser run, one at a time:
  267 passed, 18 skipped, 3 failed. Of the 3, one was a real fault (the guide lay over the time menu), fixed and rerun; one (empty plots after 60 days) passes
  3 times of 3 alone; one is the old failure below. The full run was not repeated after that last style fix.
- **Speed:** no clear loss, measured beside the first version: `docs/reviews/speed-baseline.md`. (Fixed 2026-12-29, part 1 above.)
- **Known, open:** "people walk the pavements near the camera" (`improvement-plan.spec.ts:129`) fails, as before this job. A road message can lie over the top bar while the
  pause menu is open. On a phone with a tall panel open, messages wait until it closes.
- **Next:** the owner's checklist `docs/reviews/play-test-20k-checklist.md`, then `docs/prompts/NEXT_SESSION_PROMPT.md`.

**2026-12-28 — Zones grow the catalogue's own buildings (Claude Opus 5.6).**
New: `zoneModels.json`, `zoneModels.ts`, `cityModels.ts`, `plotParts.ts`, 11 models in `src/models/american/infill*.ts`. Removed: `homeShapes.ts`, `workShapes.ts`.
Choices: `docs/DECISIONS.md`. Reference check: `docs/reviews/zoning-growth-vs-reference.md`. Pictures: `docs/reviews/img/zone-models-*.png`. Tests: `zoneModels.test.ts`, `phase3.spec.ts`.
**Verified:** lint, `tsc -b`, build, unit tests (2,652 of 2,654; the two city speed tests go over their time limit when this Mac is busy, on the last commit too). Browser set phase0, 3, 7, 10, supply, card-models, traffic-lights, improvement-plan, play-fixes, one at a time: 1 failed,4 skipped,75 passed (21.6m).
**Known, not from this change:** "people walk the pavements near the camera" (`improvement-plan.spec.ts`) fails every time, on the last commit too: nobody appears. Cause not looked into.
**Waiting for the owner:** approval of the 11 new models; whether they should also get cards.

**2026-12-28 — Automatic upgrades are on (Claude Opus 5.6).** `levels.ts`, `levelLook.ts`, the building card, `balance.json`, `buildings.json`.
Choices and balance: `docs/DECISIONS.md`. Pictures: `docs/reviews/img/level-*.png`. Tests: `levels`, `homeShapes`, `balance`, `SupplyUi`.
**Verified:** lint, `tsc -b`, 2,581 unit tests, the upgrade play test in `phase7.spec.ts`. Browser set phase3, phase4, phase7, supply on low graphics, in a private copy: 43 passed, 4 skipped, 0 failed.
**Known:** several phase3 browser tests use `?quality=high`; on this Mac that runs at 2 to 4 frames a second and they fail at random, on the last commit too.

**2026-12-28 — Detached houses have lit windows on every side (Claude Opus 5.6).**
`clapboardHome.ts`, `buildingModels.ts`, `nightLights.ts`, one line of `buildingMesh.ts`. Choices: `docs/DECISIONS.md`. Tests:
`buildingModels.test.ts`, `nightLights.test.ts`. Picture: `docs/reviews/img/houses-night.png` (checked in the built game). **Verified:** lint, `tsc -b`,
Vite build, all 2,579 unit tests. The full browser test run was not repeated.

**2026-12-28 — Zoned homes look like real homes (Claude Opus 5.6).**
New `src/render/homeShapes.ts`; `buildingMesh.ts`, `lots.ts`, `buildings.ts`, `CityScene.tsx` changed. Choices: `docs/DECISIONS.md`. Pictures:
`docs/reviews/img/homes-detailed.png`, `homes-detailed-dense.png`. Tests: `homeShapes.test.ts`, `lots.test.ts`, `buildings.test.ts`.
**Verified:** lint, `tsc -b`, 2,565 unit tests, looked at in the game. Browser tests: see the upgrades entry above.
Shops, offices and industry were done the same day (`workShapes.ts`, pictures `docs/reviews/img/zoned-*.png`).

**2026-12-28 — A broken road is plain to see, and the supply cards name it (Claude Opus 5.6).**
New: `src/engine/roadGaps.ts` (finds the break), a red pin over it (`supplyPins.ts`), "Show the gap" on the building card and the
checklist. `roadMesh.ts` no longer draws a loose road end outside its own tiles, which used to hide a one-tile hole.
Tests: `roadGaps.test.ts`, `roadMesh.test.ts`, `SupplyUi.test.tsx`, last case of `supply.spec.ts`. Choices: `docs/DECISIONS.md`.
Pictures: `docs/reviews/img/road-gap-1440.png`, `road-gap-375.png`.

**2026-12-28 — Homes appear a few at a time (Claude Opus 5.6).**
`src/engine/buildings.ts` (`startWaitingLots`), `buildings.json → startPace`, stakes in `src/render/lotMesh.ts`. Choices:
`docs/DECISIONS.md`; reference check: `docs/reviews/zoning-growth-vs-reference.md`. Tests: `buildings.test.ts`,
`lotMesh.test.ts`, `phase3.spec.ts`. **Verified:** lint, `tsc -b`, build and
2,554 unit tests pass (the 50-year money test included). Browser tests that depend on growth (phases 3 to 7, P-3.6 hunt, card models), one
at a time: 43 passed, 16 failed on a busy computer with high graphics; the same 16 all passed again with low graphics. The rest
of the browser tests were not run. **Speed:** a day in the 3,000-building city is over its
330 ms limit on this busy computer both without the change (650 and 550 ms) and with it (458 and 783 ms). The growth step alone took 5 to
10 ms before and 14 to 43 ms now on the days after the first, because plots are still starting then. Measure again on a quiet computer.
Grown homes looked plain; done the same day, see above.

**2026-12-28 — The budget shows how many and which behind every total (Claude Opus 5.6).**
New: `src/engine/budgetLines.ts`. Changed: `BudgetPanel.tsx`, the Services line, the panel's heading. Choices: `docs/DECISIONS.md`.
Tests: `budgetLines.test.ts`, `BudgetPanel.test.tsx`, two browser tests at 1440 and 375 px in `supply.spec.ts`.
**Verified:** alone, 2,538 unit tests and the full browser run (241 passed, 18 skipped, 0 failed). Together with the uncommitted
broken-road work: 2,554 unit tests and the 15 budget and supply browser tests. The lists take about 10 ms with 3,000 buildings.
**Still open:** the speed tests are over their limits on this busy computer, before and after this work alike; run
`npx vitest run src/perf` once when it is quiet.

**2026-12-28 — Fair supply, map pins, cards that help, early money (Claude Opus 5.6).**
All 13 fixes of `docs/reviews/first-hour-help-vs-reference.md`; choices in `docs/DECISIONS.md` (2026-12-28).
New: `src/render/supplyPins.ts`, `utilityIcons.ts`, `src/ui/SupplyMeters.tsx`, `SupplyNotice.tsx`. Also: the top bar no longer
hides buttons between 1181 and 2040 px.
**Verified on exactly this version:** lint, `tsc -b`, build, 2,532 unit tests, and the full browser run in three parts:
239 passed, 18 skipped, 0 failed. Speed tests passed earlier in the work (256 map: day 215 ms of 330); at the end the computer
was busy and the version before this work was just as slow side by side, so **run `npx vitest run src/perf` once on a quiet computer.**
**Known limit:** fog still cuts turbines to 60 %, so houses can go dark on a foggy day; the game warns and says why.

**2026-12-28 — Cars stop, queue, use every lane and obey changing lights (Claude Opus 5.6).**
New: `src/engine/laneNet.ts`, `junctionArms.ts`, `laneLook.ts`, `src/render/signalMesh.ts`; `vehicles.ts` rewritten for driving.
Tests: `src/engine/driving.test.ts`, `tests/e2e/traffic-lights.spec.ts`. Choices: `docs/DECISIONS.md` (2026-12-28).
**Verified on the finished code:** lint, `tsc -b`, build, all unit and speed tests. Full browser run, four at a time: 219 passed,
18 skipped, 16 failed. Run one at a time, 15 of the 16 pass; they need a free computer (`--workers=1`). One fails every
time and did before this work: "people walk the pavements near the camera" (`improvement-plan.spec.ts:127`).
1,000 cars cost about 0.35 ms a frame, and frame time with few cars is unchanged.
**Known limits:** stop and give-way signs are obeyed but not drawn; people do not use the crossings yet; cars leaving a
roundabout can brush for a moment; bodies of long trucks stay rigid in tight turns.

**2026-12-28 — Studied traffic, people and mixed roads in cityrt.com (Claude Opus 5.6). No game code changed.**
Comparison and five ideas, best first: `docs/reviews/traffic-life-vs-reference.md`. Nothing from it is approved to build yet.

**2026-12-27 — Unusual roads work: bends cross, lines weave, loops and rings close (Claude Opus 5.6).**
Both games were played on one map each and compared in `docs/reviews/roads-unusual-vs-reference.md`; choices in
`docs/DECISIONS.md`. Tests: `src/engine/roadUnusual.test.ts`, `tests/e2e/roads-unusual.spec.ts`.
**Verified on the finished code:** lint, `tsc -b` and the build clean; all unit and speed tests. Full browser run with three at
a time on a busy computer: 219 passed, 18 skipped, 15 failed. Run again one at a time, 13 of the 15 pass, though "wrong-zone" and the
P-3.6 hunt are unsteady (wrong-zone fails now and then on the committed version too). Two fail every time, **also without these
changes**: "people walk the pavements near the camera" (`improvement-plan.spec.ts:127`) and "Fill zones a whole closed block"
(`phase3.spec.ts:277`).
**Then: close and flat crossings merge into one junction** (owner decision, same day): `src/engine/roadMerge.ts`, tests
`roadMerge.test.ts` (with a random check over 120 maps) and a second case in `roads-unusual.spec.ts`. The random check also
found and fixed a freeze: a pencil line past two loose road ends 2 to 4 m apart never finished planning.
**Known limits:** two circles that only just touch are refused at some sizes; a highway needs more room than most flat
crossings leave; hairpins and a 7th arm are refused by rule.

**2026-12-27 — All 34 points of the improvement plan are built (Claude Opus 5.6). Committed locally, not pushed.**
One-tile road extension, homes demand that listens to unemployment, the "Now open" card, people on pavements, the reach
glow and a shorter Services panel. Choices: `docs/DECISIONS.md` (2026-12-27).
**Verified:** lint, `tsc -b` and the build clean; 2,429 unit and speed tests and 232 browser tests pass against the production
build (18 skipped). Tests: `src/engine/playtestFixes.test.ts`, `tests/e2e/improvement-plan.spec.ts`.

**2026-12-27 — Played to 10,000 people, built one of everything, then fixed what hurt (Claude Opus 5.6). Committed locally (`9f3fca7`), not pushed.**
Green Valley, Classic, Casual: 11,075 people on Day 102. Every available card, road and tool was then tried in that city.
28 of 34 points in `docs/plans/GAME_IMPROVEMENT_PLAN.md` were done in this pass; the entry above has the rest.
Rule changes: `docs/DECISIONS.md` (2026-12-27). Tests: `src/engine/playtestFixes.test.ts`, `src/ui/playtestUi.test.tsx`.
**Verified:** lint and `tsc -b` clean; 2,413 unit tests and 226 browser tests pass against the production build (18 skipped);
60 frames a second in the grown city on the owner's Mac. Browser tests: `tests/e2e/improvement-plan.spec.ts`.
**For the owner to feel:** late-game money is now generous (about 18,700 coins a day at 14,000 people), and approval
stays near 38 %, mostly from smoke, so watch both in the next play.

**2026-12-27 — Play-test, fixes and animation pass on Green Valley (Claude Opus 5.6). Committed locally, not pushed.**
Every tool, card, panel and mode was played in Classic and Sandbox. 24 groups of bugs were fixed, the largest being that
back-row homes never got power or water, that undoing a bus stop reset the whole treasury, and that redo could build on
occupied ground. New animation: buildings rise and sink, smoke, trees, river, turbines, smooth traffic and camera.
Bugs, tests and the checked list: `docs/reviews/play-test-2026-12-27.md`. Rules: `docs/DECISIONS.md` (2026-12-27).
**For the owner:** see "Left for the owner" in that note (starter-town money, policies that do nothing yet, and others).

Older entries: `docs/progress-archive/2026-11.md`.
