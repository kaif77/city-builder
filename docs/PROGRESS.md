# Progress

**2026-12-28 — IN PROGRESS: fixing the 20,000-resident play-test (Claude Opus 5.6). Unreviewed.** Branch `fix-play-test-20k`.
Work order: `docs/prompts/fix-play-test-20k.md`. State of each finding: the "Fixed?" column in `docs/reviews/play-test-20k-2026-12-28.md`.
Choices: top of `docs/DECISIONS.md`. Speed before the work: `docs/reviews/speed-baseline.md`.
- **Group 1, trust: done.** Lint, `tsc -b`, unit tests, browser sets phase5, phase8, phase15a, playtest-20k pass.
- **Group 2, smoke and approval: done.** New `smoke.ts`, `approvalTips.ts`, `homeMood.ts`, `placeArea.ts`. Also found and fixed: planted parks and trees did not clean the air.
- **Group 3, early warnings: done.** Plants without a road get a pin, a warning, a checklist line and start the moment a road touches them; the checklist says what is being built and when; zoning shows what a district will want; demand bars walk and explain themselves; snow and full roads are said in advance; river banks light up; plants and road ends snap; locked density and buildings left on a changed zone are named. Also fixed: a phone with a tool in hand showed no map.
- **Group 4, fewer clicks, steady panels, messages: done.** Painting another homes density over lived-in homes rebuilds them a few a night; a bulldozer box clears buildings after one question; panels keep one height and stay folded; every message stands in one column clear of panels, in real seconds, and serious ones stay until fixed; bus stops and lines show on the map; the guide can skip a step and shows how to look around; a new city waits for its first building.
- **Group 5, money and growth: done.** The City bond fits the city; homes tax is a real choice and work taxes cost demand; good land pays more tax; dense homes fill slowly and a district can pause growth; waterworks are the better buy; small parks work inside a block; dams stand in the river; level 4 without water; a road forecast; two real ways in every approval tip.
- **Group 6, looks: done.** Readable nights and wet streets, clean map edges and river banks, one word and one colour per legend row, green empty streets, a different picture for every service card, a boiler house instead of a cottage on small factory plots.
- **Group 7, messages and City talk: done.** News waits in line, repeats are one message, small news goes to the list, residents talk with their own faces. Also fixed: messages were never seen on a phone during the tutorial; the badge card now stands in the message column.
- The fair play-test and the checklist: not done yet.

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

**2026-11-21 — Phase 16 pieces P-16.1…P-16.5 built: the release layer exists (`pwa-release` approved) — unreviewed by Claude.**
The owner took all 25 Phase 16 recommendations, so this session built the release layer instead of stopping at the spec.
**P-16.1 performance:** `src/test/perfCity.ts` generates a real deterministic city of 3,000 buildings through the
engine's own `planRoad`/`roadCommand`/`startBuilding`; `src/perf/cityBudget.test.ts` compares it to
`src/data/perf-budgets.json` — day tick **206/290 ms** against 300/450 at 256/384, tourism tab **8/16 ms** against 30,
walk frame **0.02 ms** and tour route **0.04 ms** against 1.5/2. The old harness timed arithmetic, not a city; it is no
longer the evidence. The census (`populationReport`) is 60–83 ms of the day tick, `closeDay` 18–48 ms. A small memory
watchdog warns once per session where `performance.memory` exists. **P-16.2 PWA:** a hand-written service worker
(`scripts/sw-template.mjs`, generated by `build-sw.mjs`) precaches the whole build (81 files, 3.27 MB) under one
`terra-nova-<build>` cache and is registered **only in production**, a manifest and six icons drawn from the title mark
(`scripts/gen-icons.mjs`), install offered only where `beforeinstallprompt` fires, and About. **P-16.3 update:**
check on load, every 30 minutes and on tab focus; the new worker waits, the toast saves the city first and closes any
exploration mode, never auto-reloads. **Rollback:** two failed starts of the same build make the worker drop its cache,
unregister and reload a clean copy (a static host has no older build to restore — the About note says exactly that);
skipped when offline or when no worker exists. **P-16.4 crash:** error boundary + crash card, startup handlers, a local
20-entry buffer with **no city name**, "Copy error details" in About, and a lazy Sentry client that is never fetched
while `crash.dsn` is empty. **P-16.5 legal:** About/Credits/Privacy/Terms from data files, every string an i18n key.
**Verified:** `tsc -b` and eslint clean; **2,334 unit tests in 145 files** pass; `npm run build` writes `dist/sw.js` and
the new size gate passes (shell 2.39 MB raw / 0.71 MB gz, offline 3.27 MB, all inside 3 / 0.8 / 6); the update flow was
driven live (new build → toast → Reload now → the page came back on the new build) and so was the rollback (poisoned
marker → cache cleared, one reload, title screen, marker `ok:true`). **One real bug found by testing:** `vite preview`
sends `Vary: Origin`, so the first offline reload drew the shell and failed on every asset — every cache lookup now
passes `{ ignoreVary: true }`. **`tests/e2e/phase16.spec.ts`** drives the production build: manifest/icons 200, About at
1440 and 375 px, **offline reload and a new city built with the network off**, and the rollback path — 4 passed.
**Hosting (P-16.6):** the build is live on Freebuff Sites as a preview —
**https://terra-nova-qp3de9-preview.freebuff.site** (site `7b5d2f4a-1c6e-4a39-9c2d-5a8e3f1b0d74`, `sites.deploy.json` →
`deploy/worker.js` over `dist/`). On that origin: manifest `application/manifest+json`, `sw.js` `text/javascript`, icons
and thumbnails `image/png`, the title screen renders, the worker controls the page, and the update flow was driven
live (toast → **Reload now** → new build `0.1.0-mwqlru8e`). **A second real bug came out of that:** the first visit
also fires `updatefound`, so a brand-new player was greeted with "A new version is ready" — the offer is now gated on
the page having been controlled before it registered (`updateOfferNeeded`, unit-tested), and a clean incognito visit
shows no toast. Production is **not** deployed: that needs the owner's explicit go after playing the preview.
**Open:** the release checklist (`docs/reviews/phase-16-release-checklist.md`, most items ticked), the reference
comparison (`docs/reviews/phase-16-vs-reference.md`), the owner's read of the Privacy/Terms wording, the owner's play
of the hosted build, 1.0.0 at approval, and commits. Nothing committed.

**2026-11-21 — Phase 16 spec pass: `pwa-release` completed to 21 aspects, 25 questions with the owner; no code written.**
The Phase 16 prompt asked for this first: `performance` is approved but **`pwa-release` was a draft**, so the phase
cannot be built yet. The pass read the draft against the engine and rewrote it complete (`docs/specs/pwa-release.md`,
21/21), with every number it adds marked **PROPOSED** and six rows marked **REVIEW** with the reason: no
Git-connected host for a preview per push, the offline-first-launch message cannot be drawn by a page that is not
downloaded, "privacy pages translated" conflicts with the English-only-until-MVP rule, no native splash, crash
reporting and analytics both need an account only the owner can create.
**What the engine has today (checked, not assumed):** no service worker, no manifest, no app icon or favicon, no
`beforeinstallprompt`, no `window.onerror`, no React error boundary, no crash service and no analytics. The build is
2.00 MB JS (574 KB gzipped) + 84 KB CSS + 44 KB map worker + 69 thumbnails (956 KB) = **3.0 MB / 73 files**, so the
approved 25 MB first-load line is already met with a wide margin. `performance.md` was also checked and got a REVIEW
block, not edits: its 60 FPS at 384×384/3,000 clashes with the `AGENTS.md` bar (60 FPS at 256/3,000), its CI budget
harness measures arithmetic rather than a city, there is no simulation worker, no LOD levels and no memory watchdog.
**Nothing under `src/` or `tests/` was touched.** 25 numbered questions, each with a recommendation, are in
`docs/reviews/phase-16-spec-pass.md`: hosting (Freebuff Sites now, Cloudflare Pages when per-push previews matter),
domain later, 1.0.0 at MVP, a hand-written service worker, full offline including thumbnails, update check + save
before reload, install button only where the browser supports it, Sentry free (owner's account) with no personal
data plus a local 20-error buffer, Cloudflare Web Analytics or none, privacy/terms/credits content and contact
address, our own icons and no native splash, a two-failed-boot rollback plus Reset, a tight CI download budget, and
the five performance calls. The phase plan (`docs/phases/phase-16.md`) is rewritten with six pieces. **Phase 16
waits for the answers, the spec marked approved, and the owner's "go".** Also noted: **"Approve phase 15" is not
in this chat** — only this prompt; the answer list should confirm it before any build starts.

**2026-11-21 — 15B walk mode and drive mode built (Claude's half) — written by Claude, not yet played by the owner.**
**Walk (F3 or the top-bar Walk button):** over a street the camera flies down in about a second, a third-person
character (four looks) stands there and the clock pauses; WASD or arrows walk, Shift runs, a drag looks round, a
stick and a Run button do the same on touch. It collides with buildings, scenery, props, trees, water edges and the
map edge, walks a bridge, and walks a tunnel on its sidewalks only; a cliff returns it to the last safe point and
five seconds pushing against something puts it on the nearest street. People stroll about nearby (decoration only),
footsteps tick, and a gentle-camera option (no bob, wider view) sits on the card and in Settings. Esc or F3 flies
back. Refusals: water or a building under the pointer → "Pick a street or path to start walking."; no street at all
→ "Build a street first."
**Drive (F4 or the Drive button):** a picker with the six approved cars and eight colours (last choice remembered),
then a kinematic car held on the street cells, following the road's own height over bridges, viaducts and tunnels,
turning round at the map edge, dropping and returning 3 s after its road is removed, reset by R or a 3 s wedge.
Chase and bumper cameras (C), Space brakes, a speedometer, touch steering and pedals, an engine hum, optional steering
help; traffic cars within 14 m nearly stop for the player. **No simulation effect and no save change.**
**Verified:** `tsc -b` and eslint clean; **2,289 unit tests in 138 files** (72 new: 54 engine, 13 HUD and picker, 4
preferences, 1 settings); `tests/e2e/phase15b-explore.spec.ts` **9 passed** at 1440 px and 375 px, console clean;
the four earlier 15A/15B browser files pass (three timed out once under a 2-worker run and passed alone). Pictures
`docs/reviews/img/walk-*.png`, `drive-*.png`. **Found by the play-test:** the touch controls' box had no size
(hidden at 375 px); a car at the end of a street faced the wall; both fixed with tests.
**Not built / open:** cells under a bridge count as the deck; no tyre sounds, no LODs for the character or the cars,
no gamepad; frame rate in a 3,000-building city not measured. Notes: `docs/reviews/phase-15b-walk-drive-for-claude-review.md`,
`docs/reviews/phase-15-vs-reference.md`; queue row added. **Phase 15 is now complete for the owner to play and approve.**
**2026-11-21 — 15B tourism §6: the decorative tour buses — unreviewed by Claude.** The last open visual in `tourism.md` is built: a few tour buses drive the vehicle stream and circle the **road cells beside the city's landmarks**, so the picture is where the attraction is. **`src/engine/tourBuses.ts`** finds the drivable road cell beside each landmark, joins them into one closed loop with `roadPath` and returns it with a bus count (one bus per landmark, at most `tourBuses.max` = 3, spaced round the loop); a landmark with no road beside it is skipped, a landmark on another road network is left out, and a single landmark gets an out-and-back along its street. **`vehicles.ts`** adds them after the transit lines under `TOUR_LINE` (`'tour'`), so they ride the line-bus behaviour: never counted against the car cap, never parking, wrapping round the loop, waiting when a road under them is removed, kept (not blinked) across rebuilds. The vehicle key now carries the landmark revision, the landmark count and the tourism switch, so building a landmark or flipping Settings → Game → Tourism changes the buses on the next frame. **`tourism.json`** gains `tourBuses` (cap, leg/loop lengths, body size, three livery colours); the `tourBus` kind has no visitor or income effect — the spec keeps visitors as counts. **Its sightseeing body came the same day (2026-11-21):** `vehicleMesh.ts` gained a `tour` shape of its own — a waist-high lower deck with the window band, an open top deck inside a parapet, a pale rail capping that parapet, three seat rows on the deck, a cream destination signboard on the front and a pale livery band round the waist — the pale parts on a separate instanced trim mesh with pale paint of their own, so only the tour bus draws them and a transit line still costs three draw calls. Seen close up in `docs/reviews/img/tour-bus-sightseeing-1440.png`. Its checks: `src/render/vehicleMesh.test.ts` **6 passed** (three new cases: no roof above the waist, windows stay on the lower deck, the trim carries signboard, rail, seats and band in pale paint), full suite **2,292 passed in 138 files**, and `tests/e2e/phase15b-tour-buses.spec.ts` **2 passed** again at 1440 and 375 px. **Verified:** `tsc -b` and eslint clean; **2,217 unit tests in 135 files** (9 new engine cases: no landmark, one, two on one loop, the five-landmark cap, no road beside, the switch off/on, the car cap, circling 400 frames without parking, a landmark built in a running city); `tests/e2e/phase15b-tour-buses.spec.ts` **2 passed** (1440 px: a monument built beside the starting road brings exactly one bus and it stays; 375 px: the bus circles, no sideways scroll, empty console). Pictures `docs/reviews/img/tour-bus-1440.png`, `tour-bus-375.png` — the long red bus is on the street beside the monument. **Not built:** stops and timetables are not a thing. **Walk and drive were not touched** (Claude-only). Note `docs/reviews/tour-buses-for-claude-review.md`; queue row added.
**2026-11-21 — 15B tourism built (the non-Claude half is now complete) — unreviewed by Claude.**
**Attractions:** one score from the five landmark cards (`landmarks.json` gained the spec's tourism column), parks
coverage, heritage districts, beaches (sand cells), safety (the crime average) and cleanliness (rubbish collected),
with the weather multiplier now consumed (fog −10 %). Every weight is in `src/data/tourism.json`; the five numbers
the spec left open are the ones the owner answered "all recommended" to on 2026-11-20.
**Visitors:** attractiveness × access, and access is the road link to the map edge (1) plus a highway (0.25), capped
at 1.25 — v1 is road/highway only (owner answer #28). A young city's day is capped at 400 + 2 % of its people, and a
disaster halves arrivals for seven days. Hotel beds turn a day-tripper into an overnight guest; everything else
spends 40 %. The money is capped at 15 % of the city's tax income and is taken at the midnight close.
**Hotels:** the guesthouse (20 beds, ◉3,000, 1,000 residents) and the hotel (120 beds, ◉12,000, 4,000 residents) are
fixed-size Shops cards whose capacity is their bed count; the grand hotel stays deferred (§19).
**UI:** the Townsfolk panel gains a **Tourism** tab (§5) — the breakdown, the access, beds, day-trippers, the cap, the
visitor history and the disaster window — and **Settings → Game** holds the module switch. Chronicle lines mark the
first visitors and a boom. **Save version 27** with `tourism{attractiveness, visitorsHistory[]}`, an identity
migration (a null block starts fresh) and junk repair.
**Verified:** `tsc -b` and eslint clean; **2,206 unit tests in 134 files** passing (28 new engine cases, 5 new panel
cases; budget, ladder, placed-buildings and building-model suites updated for the two cards);
`tests/e2e/phase15b-tourism.spec.ts` **2 passed** (1440 px: two landmarks, a guesthouse, six skipped days, the
breakdown, beds 20, visitors 11, the Settings switch off/on; 375 px: the tab fits with no sideways scroll and no
console errors). Pictures: `docs/reviews/img/tourism-1440.png`, `tourism-375.png`. **Found by the play-test:** a
sandbox city earns nothing (no treasury) yet quoted "capped at ◉0"; the panel now says Sandbox charges nothing.
**Softened the same day (owner 2026-11-21):** the cleanliness penalty stops at half its weight (−5 of 10,
`tourism.json` → `cleanlinessPenaltyMax`), so a young city with landmarks has visitors before it owns a landfill —
the play-test city reads Total 11 and 11 visitors instead of 6. A test pins it and both pictures were re-shot.
**Not built:** decorative tour buses (the spec's §6 "a few", needs the Phase 11 vehicle stream); rail, harbour and
airport access waits for Phase 11B; the weather leftovers (Tough × 1.25, forced scenario weather, season sun
height, ploughed roads) stay open. **Walk and drive were not touched** (Claude-only). Review note:
`docs/reviews/tourism-for-claude-review.md`; queue row added. **Next: Claude's walk and drive, then the "Phase 15
done" report and `docs/reviews/phase-15-vs-reference.md`.**
**Review pass (fresh eyes, same day, before walk and drive):** two bugs found and fixed, each with a test — the off
switch left the last visitor day's money in `lastTourismIncome`, so the Budget panel and the HUD net kept counting
tourism after Settings → Game turned the module off (now 0 while off, the saved history untouched); and the day's
tourism money was worked out twice, by a day-tick effect before growth and by `closeDay` after it, so a growing
city's history row, Tourism tab and books could disagree (the close is now the one writer of the row, and it uses
that row's own figure for the books; Sandbox still records its visitors, earning nothing). Cheap cleanups in the
same pass: the dead `tourismTotals` export, four unused tourism keys in `en.json` (`title`, `subtitle`,
`dayTrippers`, `incomeValue`), the duplicated spend formula (one `rawSpendOf` / `cappedIncome` pair), the pointless
`days` parameter on `advanceTourismDays`, and `tourismReport` solving the city four times (one score, one access and
one bed count handed to the visitor numbers). **2,208 unit tests** passing, `tests/e2e/phase15b-tourism.spec.ts` 2
passed again; the Sandbox tab now shows ◉0 as its income, matching the note that says it earns nothing.

**2026-11-20 — 15B weather (seasons and weather) built, and the FPS counter reads at once — unreviewed by Claude.**
**Seasons:** the game calendar's month picks the season (winter 12/1/2, spring 3–5, summer 6–8, autumn 9–11) and the
weather rolls every 6–24 game hours from the map's climate (Green Valley and Tea Slopes temperate, Coral Bay tropical,
Twin Lakes cold, custom maps temperate), unless "changes on its own" is off. **Effects:** the approved §19 table in
`src/data/weather.json` — solar and wind output (by the plant's look), road capacity (rain −5 %, snow −20 %, fog −10 %,
storm −15 %), rain halves air pollution, storm halves fire spread, snow adds 10 % heating load (now wired to power
demand) — on by default, with the effects switch in **Settings → Graphics** (spec §2), shown only inside a city.
**UI:** the Time menu holds Season, Weather and the auto switch. **The sky is drawn in the scene**: a capped particle
field (rain/storm/snow) that rides with the camera, wet asphalt, and snow on the roofs; Low graphics and reduced
motion keep the tint only (§12), and the CSS layer is just the tint. **Save version 26** with an identity migration;
junk blocks are repaired. **Also fixed:** the FPS counter showed 0 for its first second; it now reads after 250 ms.
**Verified:** `tsc -b` and eslint clean; **2,169 unit tests in 132 files** all passing (weather look 12 new);
`tests/e2e/phase15b.spec.ts` **4 passed** (1440 px: the panel, the scene's own rain/wet/snow record, the Settings
switch; a `?quality=high` case for the 3D path; 375 px: the panel fits; and a save → title → album → reload case that
comes back raining). **Review pass fixed:** the utilities and traffic solves cached without the weather, and snow's
heating load had no consumer. **Not built:** the tourism multiplier has no consumer yet (tourism is next); the season's
sun-height factor and Tough × 1.25 are in the data but not read. Review note:
`docs/reviews/phase-15b-weather-for-claude-review.md`; queue row added. **Next: tourism.**

**2026-11-20 — Phase 15A gap pass: the FPS counter and auto-drop, real music rotation, a building sound, night
ambience, the guide’s portrait and her feed posts — unreviewed by Claude.** The four approved 15A rows the five steps
left open are built; **walk and drive were not touched** (Claude-only, owner answer #2).
**Graphics (graphics-settings §2/§4):** Settings → Graphics gains **Show frame rate** and **Lower the graphics preset
if the game slows down**, both saved; the top bar shows a live FPS number when asked; the auto-drop is plain
arithmetic (`src/render/fpsMeter.ts`) — under 25 FPS for ten measured seconds steps one preset down, once, with a
toast, and never at Low or when switched off.
**Audio (audio §2):** three calm loops now exist (morning 72 bpm, the original calm 66, evening 60) and the calendar
picks one (morning 06:00–11:59, calm 12:00–17:59, evening after); the mix is a little fuller as the city grows
(0.75 → 1.0 at 20,000 people) and 60 % at night; a track change waits for the loop boundary so nothing cuts mid-bar.
A finished building plays a short rising chime (`built`), and the city-air filter drops from 700 Hz to 460 Hz after
dusk (day-night §6).
**Tutorial (§6, §16):** the card shows **June Pell’s own drawn portrait** (an inline SVG of ours, in `ASSETS.md`)
instead of a letter, and each ticked step posts her line in the feed — ten data rows, one each, never replayed on
load.
**Verified:** `tsc -b` and eslint clean; **2,136 unit tests in 130 files** — one failed first (the i18n literal check
caught the word “FPS” in the HUD), fixed with `hud.fps`, and that test plus `tsc` re-run green; focused suites 92
passed; `npm run build` clean; `tests/e2e/phase15a.spec.ts` **7 passed** at 1440 px and 375 px, including a new case
that turns the counter on, turns the auto-drop off, starts a city and reads a live number.
**Not done / open:** nobody has listened to the audio by ear; the ten-second trigger was not forced in a browser;
the guide’s feed post was not opened in the panel by hand. Review note:
`docs/reviews/phase-15a-gaps-for-claude-review.md`; a Claude test queue row is added. **Next: 15B, the non-Claude
half** — seasons and weather, then tourism (walk and drive stay with Claude).

**2026-11-20 — Day-night §2 night lights: street lamps at dusk, windows one by one — unreviewed by Claude.** The
last open visual from `day-night.md` §2 is built. **Lamps:** every kerbside lamp head on a street, and every decor
lamp post, now has a light panel that comes on through the two-hour dusk and goes out over the first hour after
daunrise. **Windows:** a finished building shows a grid of lit panes on all four faces; each pane picks its own
switch-on point from a hash of the building and the pane, so a street lights up one window at a time, and some rooms
stay dark. **Placed card models:** the 40 American Hometown models keep their own lamps, signs and lit windows — the
bake now keeps the triangles whose material glows (facade *emissive-map* windows are skipped: the merged buffer has
no textures). **How:** a second merged buffer (`src/render/nightLights.ts`, one draw call a mesh, three in all) drawn
unlit, with a per-vertex threshold and one uniform that follows the clock, so the sun cannot darken the lights.
**Verified:** `tsc` and eslint clean; `src/render/nightLights.test.ts` **10 passed** (0 by day, 0 at 18:30, 0.5 at
19:30, 1 from 20:30 to 05:30, 0.5 at 06:00, 0 by 06:30; presets; a lamp panel per lamp head above the mast; none on
low detail; a decor lamp post and no garden prop; staggered window thresholds; no windows on a site; the placed
model's own glow) plus the touched suites (26 passed together); **played in the running game**: at Night the road
lamps burn along the start street and a three-floor house shows lit windows (`docs/reviews/img/night-lights.png`).
**Not built:** light pools on the ground, the night ambience change (§6), and lit windows on service/utility/landmark
meshes. Review note: `docs/reviews/phase-15a-step5-night-lights-for-claude-review.md`. Added to the Claude test queue.

**2026-11-20 — Phase 15A step 5 (photo mode, day/night options, reduced motion) — unreviewed by Claude.** **Photo
mode:** **Shift+P** (a remappable `system.photo`) puts the tools away, hides the HUD and freezes the clock; a panel
offers the five filters plus Normal, camera speed 100/50/25/10 %, a time-of-day slider that changes only the light,
and **Save picture**, which copies the scene's canvas, paints the filter over the copy and downloads a **PNG at 2× on
a desktop and 1× on a phone**, with a shutter flash and sound. Filters are data (`src/data/photo.json`) and one pixel
pass (`photoFilter.ts`), so the saved picture matches the preview. **Day/night:** the top bar's time button opens the
approved options — **Day turns into night** on/off and the four fixed lights (Morning, Afternoon, Evening, Night); the
smooth dawn/dusk grading and the presets were already in the scene, this exposes them. **Reduced motion**
(Settings → Interface) sets a root flag: panels and buttons stop animating and the camera steps instead of gliding.
**H** now really hides and shows the whole interface in normal play, as the photo-mode spec claimed it already did.
**Verified:** `tsc -b` and eslint clean, unit suite **2,110 passed in 128 files** (+14: photo filters 9, photo panel 4,
settings 1), browser `phase15a.spec.ts` **6 passed** — the new case enters photo mode, checks the HUD is gone and the
canvas takes the Mono filter, moves the light to 19:00, saves a downloaded `.png`, leaves with Esc, toggles H twice,
then holds Evening and turns the cycle off. **Not built:** night window lights one by one and street lamps on at dusk
(day-night §2 — needs new mesh work and art), the night change to the ambience (§6), and the colour modes in the map
editor's own scene. Review note: `docs/reviews/phase-15a-step5-for-claude-review.md`. Next: 15B (Claude-only walk and
drive).

**2026-11-20 — Phase 15A step 4 review pass: the key map now reaches the road tool and the camera — unreviewed by
Claude.** The owner found that a road tool kept V for the height profile and the Budget key for the side treatment
whatever the player had bound. Both paths now read the current `road.profile` and `road.side`/`road.sideShift`
bindings (`hotkeys.ts → roadToolIntent`, used by GameScreen), so no letter is hard-coded: remap the profile off V and
V arms the Yard tool again, and the same for M and Budget. The same review found the **3D camera** still read
W/S/A/D/Q/E/R/F from the event, so a remapped `camera.*` key never moved anything; `cameraAxes()` now supplies those
keys (matching the key alone, so Shift+W still pans during a straight-road drag). Two Settings bugs also went:
**Ctrl+Z could not be captured** (pressing the modifier on its own ended the capture — a bare modifier keydown is now
ignored), and **focus fell to `<body>` after answering the swap question** (it now returns to the key row). The
`keymap.ts` note about an invalid stored map was corrected to match the code (the offending override is dropped, not
the whole map). **Verified:** `tsc -b` and eslint clean, full suite **2,096 passed in 126 files** (+6: road intent 3,
camera axes 1, settings 2), browser **10 passed** — `phase15a.spec.ts` 5 (new: a saved map with `road.profile: 8`,
`road.side: 9`, `camera.forward: arrowup` proves 8 and 9 move the road, ArrowUp pans, W no longer does, M opens
Budget), `phase1` Camera 2, `phase2` profile/side 3 on the default keys. **Left for the owner:** reduced motion, the
map editor's own palette, the `warn` colour missing from the Settings legend, and the fixed non-`hotkeys.json` keys
(Ctrl+S, Ctrl+Shift+D, Ctrl+1…9, `[ ] R Tab`, Shift+R/F/P) which a remap can still collide with. Review note updated:
`docs/reviews/phase-15a-step4-for-claude-review.md`. Next: 15A step 5, photo mode and day/night polish.

**2026-11-20 — Phase 15A step 4 (accessibility) — unreviewed by Claude.** Three parts, one Settings section each.
**Colour-blind modes** (Normal / Protanopia / Deuteranopia / Tritanopia) change only what the spec names: the zone
overlay, the map-layer tints, lot markers and the green/red build preview. Each mode uses an Okabe–Ito family
palette (four zone colours, three status colours) and the existing shapes still carry the meaning — a mark per zone
type, the hatch on a refused preview, the lightness ramp on a layer. The Settings preview shows the four zone
swatches with their marks and the allowed/blocked pair. **Remappable keys:** every `hotkeys.json` action except Esc
is captured in Settings → Controls (four groups), a taken key asks "… Swap them?" and swaps both actions, Esc only
cancels the capture, Reset restores the defaults, and an invalid stored map is repaired entry by entry. The map is
saved in preferences and the game reads it at event time, so a remap applies without a reload. **Keyboard menus:**
Settings and the pause menu trap Tab, focus their first control, close on Esc without the key reaching the game, and
return focus to the opener; every control has a visible 3 px focus ring at every UI scale. **Verified:** lint clean,
`tsc -b` clean, full suite **2,090 passed in 126 files** (+27: colour palettes 6, key map 10, dialog focus 3,
settings +6, prefs +1, hotkeys +1), `tests/e2e/phase15a.spec.ts` **4 passed** — the new case remaps T→K, sees the
swap prompt, proves Esc cannot be bound, checks the saved map, then closes and reopens Settings with the keyboard
alone. **Not built:** reduced motion (spec §19's third variant — left for step 5), colour modes in the **map editor's**
own scene, and the hard-coded extra keys (Ctrl+S save, Ctrl+Shift+D developer panel, Shift+R/F/P zone brushes) stay
fixed because they are not `hotkeys.json` entries. Screen-reader play of the map remains out of scope, as approved.
Review note: `docs/reviews/phase-15a-step4-for-claude-review.md`. Next: 15A step 5, photo mode and day/night polish.

**2026-11-20 — Phase 15A step 3 (tutorial) — unreviewed by Claude.** The first-steps guide: a card in the top
right with June Pell (the game's guide persona), one step at a time, the ten approved steps in
`src/data/tutorial.json`. Each step is completed by a **signal** the screen reports at an action it already handles
(look, road, homes, power, water + sewage, speed, budget, school, approval, style), so steps tick in any order.
"Show me" pulses the matching button and opens its panel one level deep; the card collapses; "I know this, hide it"
takes it away; Settings → Tutorial restarts it. The state lives in the profile (version 3), and the card shows in
free play only — never in a scenario or a map-editor test play. **Verified:** lint clean, `tsc -b` clean, **59
focused unit tests** (tutorial 8, card 4, profile 16, settings 8, audio 23), full suite **2,063 passed in 123
files**, `tests/e2e/phase15a.spec.ts` **3 passed** — the new case zooms to tick step 1, Show me opens Roads and
pulses its button, 2 ticks step 6 out of order, hide, then Settings → Tutorial brings the card back at step 1.
**Not built:** guide posts in the feed (tutorial.md §6); the guide has an **initial badge, not a portrait** — the
approved answer said reuse an advisor portrait, but the game has no portrait art, which is a deviation for the
owner to confirm. The six building steps are unit-tested but not played end to end in a browser. Review note:
`docs/reviews/phase-15a-step3-for-claude-review.md`. Next: 15A step 4, accessibility.

**2026-11-20 — audio reviewed with fresh eyes — smaller, same behaviour.** Cut what the audio step did not need:
`AudioEngine`'s three-string state is now one `unlocked` flag, the music loop no longer reports `bpm`/`bars` (only
tests read them, and they read the constants), the scheduler is bounded by the loop's own note count instead of a
magic 512, and a redundant `typeof window` guard is gone. No sound, level or wiring changed. **Verified:** audio,
prefs and settings suites pass (38), lint and `tsc -b` clean.

**2026-11-19 — Phase 15A step 2 (audio) — unreviewed by Claude.** A Web Audio engine with master/music/effects/
ambience, the §19 defaults, mute on **F2** (Shift+M is road side), unlock on the first gesture, a hidden tab going
quiet, effects (button click, placement pop, daily coins, fire siren), a filtered-noise ambience that fades with
camera zoom, and **one calm original music loop** (eight bars at 66 bpm, ~29 s, written note by note on the music
channel). Settings has a Sound section with the mute switch and four sliders; volumes live in preferences. All
sounds **and the music are generated in code** (original, no files, 0 MB) — a change from the approved CC0-pack
answer, recorded in DECISIONS as assumed owner-to-confirm. **Verified:** touched files lint clean, `tsc -b` clean,
**38 unit tests** (audio 23, prefs 8, settings 7), `tests/e2e/phase15a.spec.ts` **2 passed** including F2 mute. Full
suite **2,028 passed, 1 failed** — the failure is another session's in-progress traffic fade-in (`vehicles.test.ts`
"visible cars > respawns when a route ends"), not this step. Rotating tracks with intensity by city size and a
construction sound are **not built**. Review note:
`docs/reviews/phase-15a-step2-for-claude-review.md`. Next: 15A step 3, tutorial.

**2026-11-19 — Phase 15A step 1 (settings shell, UI scale, graphics presets) — unreviewed by Claude.** Settings now
has an Interface section with the UI scale (85-130 %, applied to the root font size so the HUD and panels grow and
the 3D view does not) and a Graphics section with three presets (Low / Medium / High). The first launch picks one
from the device check and saves it; `?quality=` still overrides. A preset change rebuilds the city scene so it
applies at once. **Verified:** lint / `tsc -b` clean, **2,001 unit tests in 116 files** (+11),
`tests/e2e/phase15a.spec.ts` **2 passed** (scale and preset persist and reach the scene at `data-quality`; a 375 px
dialog fits). Note: auto-drop under 25 FPS and the FPS counter are not in this step; they need the FPS counter first.
Review note: `docs/reviews/phase-15a-step1-for-claude-review.md`. Next: 15A step 2, audio.

**2026-11-19 — map-editor cleanups committed (`b4951d8`); Phase 15 spec pass done, questions with the owner.**
The six cleanups and two fixes: one dialog state instead of four booleans (and a one-branch Esc), one shared
`downloadText`, the import size cap checked once in `mapFile`, one rules table behind `checklist` and `mapRefusal`,
dead `sizeRefusal`/`touchCorner` removed, and the scene's discarded `dt`, duplicate tint branch and per-frame
`JSON.stringify` gone. Fixes: "Saved just now" clears on the next edit, and editing a library map no longer leaves a
draft that would be offered on a new map. **Verified:** lint / `tsc -b` clean, **1,990 unit tests in 115 files**
(+2 for the fixes), `tests/e2e/phase14b.spec.ts` **3 passed**. Then the **Phase 15 spec pass**: all nine drafts were
read against the engine and marked REVIEW where they cannot be built (`docs/reviews/phase-15-spec-pass.md`); no code
was written. **39 numbered questions** with recommendations went to the owner, and a split into **15A / 15B** was
proposed (walk and drive are Claude-only and heavy). **The owner then took every recommendation on 2026-11-19:** all
nine specs are **approved**, the split is recorded in `docs/phases/phase-15.md` (15A = tutorial, settings, audio,
accessibility, graphics presets, photo mode, day/night polish; 15B = weather, tourism, walk, drive), and 15A has a
five-line plan. **Nothing is built** — waiting for the owner's go.

**PHASE 14B — P-14B.6 the map editor's two missing player paths BUILT AND GREEN (Freebuff, 2026-11-19; unreviewed by
Claude; uncommitted).** Owner order: "before Phase 15". **Main menu → Your maps** (`src/ui/MapLibraryScreen.tsx`)
lists the library with the album's own cards, opens a saved map again in the editor, and deletes one after asking
with `msg.editor.confirmDelete`; a map a city is playing refuses deletion and names the cities
(`msg.editor.mapInUseNames`), and a corrupt entry is still skipped with one warning. **Pause → Make a map from this
city** runs `cityToMap` on the live world — ground and water only, edge links guessed from border roads, the city's
own start — and opens it in the editor unsaved, so it can be edited before saving (§21). New strings are i18n keys
(`maps.*`, `title.yourMaps`, `pause.makeMap`). **Verified:** `npm run lint` clean, `npx tsc -b` clean, **1,988 unit
tests in 115 files** (4 new in `MapLibraryScreen.test.tsx`), `npm run build` clean, `tests/e2e/phase14b.spec.ts` **3
passed** — including the new "library opens a saved map again and deletes it after asking" case, the pause → make a
map path at the end of the 1440 case, and the library at 375 px (no sideways scroll). Empty consoles. One bug found
and fixed while writing the tests: the screen used the generic `msg.editor.mapInUse`, so the refusal did not name the
city; it now picks `msg.editor.mapInUseNames` when the names are there. Both REVIEW rows are closed in
`map-editor.md` §18. Note updated in `docs/reviews/p-14.7-map-editor-for-claude-review.md`.

**PHASE 14B — step 5 of 5 (the closing pass) BUILT AND GREEN (Freebuff, 2026-11-19; unreviewed by Claude; uncommitted):**
the map editor now has its browser cases, its play-test, its review note and its spec status. **`tests/e2e/phase14b.spec.ts`
(2 cases, both green):** 1440 × 900 — the menu opens the editor with Test play shut, the map is named, a hill is raised
and read back from the scene's ground, a pond is dug and undone and redone, a road link clicked on the map's border turns
the checklist green, the start marker is refused on the pond and moved to dry ground, Save says "Map saved", Test play
drops into a Sandbox city built from the map (its own size and name, no money, the "nothing is saved" bar), Back reopens
the same map, and **New city → Your maps** offers it with its one size and starts a city on it; 375 × 740 — the same editor
paints, turns green, test-plays and comes back, the screen is 375 px wide and the page does not scroll sideways. Both
consoles empty. **The scene gained `window.__editor`** (`world`, `size`, `project`, `heightAt`, `waterAt`, `start`), the
editor's counterpart of `__terra`, so a browser test can click a real cell instead of guessing a pixel. **Play-tested
twice at both widths with real mouse and keyboard** (raise, pond, Ctrl+Z / Ctrl+Shift+Z, two edge links, start refused and
moved by click and arrow keys, right-click pan and wheel zoom, Details: 5,000 clamps to 20,000 and a 60-character name stops
at 48, resize 128 → 256 then back down through the cut confirmation, Save, Export, Import of the same file as a " (copy)",
a junk file refused with "That file isn't a map.", Test play with Ctrl+S writing nothing, Esc on unsaved work, the wizard
listing both maps). **One bug found and fixed:** Esc on the "save before you leave?" prompt did nothing; it now cancels the
prompt like every other editor dialog, with a unit test. The second pass found nothing and both consoles stayed empty.
**Verified:** `npm run lint` clean, `npx tsc -b` clean, **1,984 unit tests in 114 files**, `npm run build` clean (through the
browser run), 2 browser cases green. **Docs:** `docs/reviews/p-14.7-map-editor-for-claude-review.md`, a queue row,
`map-editor.md` marked tested, the reference row moved from "below" to "above" in `docs/reviews/phase-14-vs-reference.md`,
and the prompt rewritten for Phase 15.
**Open, not hidden (owner to decide):** the approved spec's map list has no screen — `deleteMap` and its in-use refusal
are built and tested but nothing lets the player reopen a saved map in the editor or delete one (so `msg.editor.mapInUse`,
`msg.editor.confirmDelete` and the 50-map refusal cannot be played), and **city → map** (`cityToMap`, §21, answered yes)
has no button either. Both are named as REVIEW in `map-editor.md` §18 and in the review note. The one-minute draft was not
played (needs a real minute; engine-tested).

**The owner approved Phase 14 on 2026-11-19** ("Approve phase 14"). Step 5 stays **uncommitted** until the owner says "yes" to its commit series.

**PHASE 14B — step 4 of 5 BUILT AND GREEN (Freebuff, 2026-11-19; unreviewed by Claude; committed as `0d707da`):** a city on
a custom map, Test play, the wizard's Custom section and the map inside the city save. `generateWorldData` now has the
**stored-arrays path**: handed a `customMap` it returns `mapWorldInit`'s world — the map's own heights, types, water,
start and edge links, **aliased not copied**, no trees or scenery generated — and it refuses a size the map does not
have. The world carries its map (`TerrainWorld.customMap`), so a city built from one is saved with it: **save version
25** adds `world.customMap` (the `.map` payload, `mapToPayload`/`payloadToMap`) with an identity migration 24 → 25;
loading builds the city from the map in the save — the library need not still hold it — then the stored ground wins,
because the city's own terraforming is in the save too. A save naming a map it does not carry and this build does not
know is refused (§15) instead of crashing. **Test play**: the editor's button is live once the checklist is green and
drops into the map as it stands (no save first), through the same `GameScreen` with a `testPlay` flag that turns the
autosave, the city lock and the "saved" chip off (`useCitySave({ persist: false })`), shows a bar saying nothing is
kept, and returns to the editor with the same map still open; Main menu / New city in a test go straight back rather
than asking to save. **The wizard's Custom section** lists the library (hidden when empty) with each map's picture,
name, size and tags; picking one loads it whole, shows it in the big panel, offers exactly its own size, and sends it
with `NewCityConfig.customMap`; picking a built-in drops it. **Save stores a picture**: the editor draws the map with
`renderThumbnail` (256 px) and passes it to `saveMap`, so library cards and the wizard show the map, and the loading
screen shows a custom map's own picture.
**Verified:** `npm run lint` clean, `npx tsc -b` clean, **1,983 unit tests in 114 files** (12 new: `mapWorld.test.ts` 4,
wizard 4, `worldState.test.ts` 3 for the custom-map round trip, `MapEditor.test.tsx` 1 for Test play), `npm run build`
clean. **Played in the browser (Playwright against the dev server, 2026-11-19, console empty):** the editor opens with
Test play disabled on an unfinished map; a road link clicked on the map's border turns the checklist green and Test
play on; Test play drops into the map as it stands (its own ground, the edge road, Sandbox money, no save, the bar
saying nothing is kept); **Back to the editor** reopens the same map with the link still there; Save writes the map
with its picture; and **New city → the wizard's Custom section** lists that map with its picture, selects it into the
big panel, offers only its 128 × 128 size on step 2 and builds a city on it, whose world carries the map and no trees.
No browser problems were found. Review note: `docs/reviews/p-14b-4-custom-map-city-for-claude-review.md`.

**PHASE 14B — step 3 of 5 BUILT AND GREEN (Freebuff, 2026-11-19; unreviewed by Claude; committed as `efd71f9`):** the map
editor screen. Main menu → **Map editor** is its own screen: the fourteen Phase 1 terrain tools (all unlocked and
free), brush S/M/L/XL with strength and soft edge, the **Ground palette** naming each ground and the resource it
carries (farmland, forest, ore, oil from `trade.json`), **Edges** (road/water link on the outer ring) and **Start**,
Undo/Redo, the four-row **checklist**, the **Details** card (name 48, description 280, three tags, start money clamped
to 20,000–200,000), and the top bar: Back, name, size 128/256/384, Save, Test play (disabled until step 4), Export,
Import, Details. Save writes to the map library, Export writes a `.map` file, Import reads one into the library; a
closing tab loses at most a minute through the draft prompt. The ground is drawn with the game's own chunk, water and
skirt builders from a world that **aliases the map's arrays**, so a stroke writes the map itself; a stroke undoes as
one step because the terrain editor keeps the values it found. Layout checked at 1440 and 375 px
(`docs/reviews/img/map-editor-1440.png`, `map-editor-375.png`).
**Verified:** `npm run lint` clean, `npx tsc -b` clean, **1,971 unit tests in 113 files** (10 new UI, 3 new engine),
`npm run build` clean; in the browser the editor opens from the menu, a Hill stamp lands and Undo becomes live, the
draft prompt offers stored work, console empty. Not yet: a hand-drawn brush stroke, edges/start by mouse, resize, and
the save/export/import round trip in the browser (unit-tested only). Review note:
`docs/reviews/p-14b-3-editor-screen-for-claude-review.md`. **Fixed after the owner's first look (2026-11-19):** the
hover marker no longer draws a big translucent cream quad that read as a pale rectangle (it is a one-cell fill plus a
brush-sized green/red outline), and the start-money field no longer snaps to 20,000 while typing — it keeps what you
type and clamps visibly when you leave the field, and it can be emptied (placeholder: the mode's own).

**PHASE 14B — step 2 of 5 BUILT AND GREEN (Freebuff, 2026-11-19; unreviewed by Claude; nothing committed for it yet):**
the map library. `src/save/mapLibrary.ts` keeps the player's maps in the album's own database, in a `customMaps`
store beside the cities (the database moved to version 2 and creates both stores, so a version-1 album upgrades on
open). Cards carry the name, description, tags, size, last size, start money, source, date and thumbnail, newest
first. **50 maps** (`mapEditor.json → libraryCap`): a new map and an import are refused at the cap, while overwriting
an existing map is always allowed. **Deleting** asks first (the message is in the file) and is refused while a city
plays the map, with the cities' names returned for the message. **Importing** always lands under a fresh id and gains
" (copy)", " (copy 2)" when the name is taken. **A corrupt entry** is skipped with one console warning and the rest of
the list still opens; **a corrupt draft** is dropped rather than offered. The **one-minute draft** is saved, offered
next visit and discarded on request, and never appears in the map list.
**Verified:** `npm run lint` clean, `npx tsc -b` clean, **1,955 unit tests in 112 files** (15 new), `npm run build`
clean. Not built yet: the editor screen (step 3) and a city on a custom map (step 4).

**PHASE 14B — step 1 of 5 BUILT AND GREEN (Freebuff, 2026-11-19; unreviewed by Claude; nothing committed):** the map
editor's model and its file. `src/engine/mapEditor.ts` holds a custom map (heights a corner, ground types and water a
cell, the four start conditions), the blank 128 map, middle-keeping resize, start money clamped to 20,000–200,000 with
the mode's base when it is empty, the four-row checklist and the refusal for each §3 row, the border-link toggle stored
as fractions, a start "dry and gentle" test using the game's own slope tiers, city → map (ground and water only, edges
guessed from border roads) and a 100-step undo that records only the corners and cells a stroke touched. `src/save/
mapFile.ts` writes and reads the `.map` file (gzip where the browser can, plain JSON otherwise) with `badFile` /
`tooNew`, a built-in id refused, wrong array lengths refused, and unknown tags or out-of-range heights fixed with one
warning. Numbers live in `src/data/mapEditor.json`; the §3 messages are in `en.json` under `msg.editor`.
**Verified:** `npm run lint` clean, `npx tsc -b` clean, **1,940 unit tests in 111 files** (39 new: `mapEditor.test.ts`
23 and `mapFormat.test.ts` 16) and `npm run build` clean. Not built yet: the library (rows 10 and the delete rules),
the screen (UI rows), a city on a custom map (rows 11–12) — steps 2–4.

**PHASE 14 — P-14.1 … P-14.6 BUILT AND GREEN; the map editor moved to 14B (Freebuff, 2026-11-19; UNREVIEWED by Claude; nothing committed):** the owner's **"Approve Phase 13, go"** arrived; "go" is taken as the yes for the eleven PROPOSED numbers, listed under "Assumed, owner to confirm" in DECISIONS.
**Saves work end to end.** `captureSave(world, clock)` writes every subsystem and `worldFromSave(save)` rebuilds a live city — nothing built a world from a `SaveData` before this. The city's **ground is in the save** (save version **24**): heights as 16-bit centimetres a corner, ground types a byte a cell, water 16-bit a cell (`-32768` = none), the trees still standing, the scenery and the start cell, base64 of little-endian bytes so a cell costs 5 bytes on disk. Migration 23 → 24 regenerates the ground of a `{seed}`-only save, which is correct because nothing was ever stored before. `ending` and `approvalRun` ride in version 24 too.
**The album** (`src/save/album.ts`): one IndexedDB database, cards (thumbnail, name, mode, map, people, money, day), Play / Rename / Duplicate / Export / Delete, a storage meter, an in-memory fallback, last-3 autosaves. **Autosave** every real minute while dirty and on `pagehide`, Ctrl/⌘+S, "saved just now", the unsaved-changes prompt on leaving, a **two-tab write lock** with a read-only banner, and a 256 × 160 top-down thumbnail drawn at save time. **`.city` export/import** is gzipped where the browser can, gives a duplicate import a new id, and refuses the rest with `badFile` / `tooNew`. Title Continue, Load Game and the pause menu's Load are no longer placeholders.
**The ending:** approval below **35 %** (`modes.json → failureApproval`) on a month's **last** day counts; 12 months in Classic, 6 in Tough; the takeover screen offers Main menu or Sandbox. Sandbox, scenarios and an empty city can never end this way.
**Achievements:** profile **v1 → v2** (stars, clears, daily and streak kept; a `stats` block and `achievements` records added), **14 badges** in `src/data/achievements.json` (Survivor deferred), one pure evaluation pass on the day tick and on save, progress that never falls, the sandbox rule, ranks 0 / 5 / 10 / 13, the popup (silent, `soundKey` ready), a feed post and the **Profile screen** from the title screen and the pause menu. Many Pens 3 styles, Car-free 40 % at 20,000; the bus share cap moved from a hard-coded 0.5 into `traffic.json → shareCap` so the target can never exceed it.
**Verified:** `npm run lint` clean, `npx tsc -b` clean, **1,898 unit tests in 108 files**, `npm run build` clean, and `npx playwright test tests/e2e/phase14.spec.ts --workers=1` **3 passed** — a real Ctrl+S, the album card with its thumbnail, a full reload → Continue → Play, and the raised ground still raised after loading; rename, duplicate and delete; the 375 px album and profile. Empty console in every case. Two tests that hard-coded save version 23 now read `CURRENT_SAVE_VERSION`.
**Not built: the map editor (P-14.7).** It is a screen of its own with its own file format, library, test play and wizard section — a full session at this bar — so it moves to **Phase 14B** with a five-step plan in `docs/phases/phase-14.md`. Nothing of it was half-built. No spec was re-derived and no approved number re-opened.
**Assumed, owner to confirm:** "go" also signs the eleven PROPOSED numbers; Continue opens the album (newest first) rather than jumping into the last city; a Sandbox city never raises the numbers stats; the thumbnail is a top-down map drawing, not a 3D render; `ending` / `approvalRun` sit at the top level of the save; a city is taken over at most once. All six are in DECISIONS 2026-11-19 — Phase 14 built.
**Play-test honesty:** the browser case raises one corner through the page's own world handle and then saves with a real Ctrl+S, so the *save and reload* path is exercised by the UI but the *terrain stroke* itself is not re-played by hand; the terrain tools are unchanged this phase. The album was not clicked through at 1440 px in a human pass. Details: `docs/reviews/p-14.1-saves-album-for-claude-review.md`, `p-14.5-modes-ending-for-claude-review.md`, `p-14.6-achievements-for-claude-review.md`, `phase-14-vs-reference.md`; four rows added to the Claude test queue.
**LANDMARK MODELS WIRED (Claude Sonnet 5.5, 2026-11-20; uncommitted):** the five approved landmark models (approved 2026-11-14) were never used — Phase 13B drew boxes. Monument, courthouse, depot and theater are now mapped in `cardModels.json` (the stadium already was), `landmarkMesh.ts` draws the model first with the boxes as fallback, and the Landmarks panel shows baked thumbnails. Checked: footprint and model unit tests, a Sandbox browser case that builds all five (screenshots looked at: courthouse, monument, stadium), 1,898 unit tests passing.


**PHASE 14 — SPEC PASS DONE, NOTHING BUILT (Freebuff, 2026-11-19; docs only, so no "unreviewed by Claude" mark and no queue row):** the stop rule was applied first. **`saves` and `game-modes` are approved** (game-modes is tested for Phase 12; its modes half is still to build), so they do not block. **`achievements` and `map-editor` are drafts**, so the phase did not start and no code was touched. Both drafts were completed to **21/21 aspects** against the engine: `achievements.md` now defines a profile v2 with a `stats` block, one data row per badge in `src/data/achievements.json`, one pure evaluation pass (day tick, save, scenario end), the popup and feed template, and a Profile screen; `map-editor.md` now defines the editor screen on the existing terrain engine, ground types **as** the resources (`trade.json`: farmland / forest-floor / rock / gravel), border edge links, the start cell, a clamped start-money field, the `.map` format, the map library and a custom map carried **inside the city save**. **Two draft rows cannot be earned as written** and are REVIEWed with a recommendation: Many Pens asks for **7 styles but only 4 exist** (`styles.json`), and Car-free asks for **60 % transit share but `traffic.ts` caps the bus share at 50 %**. **Engine gaps found for the build:** nothing builds a live world from a `SaveData` (the album's foundation), **terrain is not in the save** (`world: { seed }` only, so terraforming would be lost), no IndexedDB anywhere, `modes.json → failureMonths` (12 / 6) is never read so the Classic/Tough ending has no trigger, and `generateWorldData` only knows `maps.json` (custom maps need a stored-array path). **The owner answered all 16 the same day with the recommended option** ("take all recommended"), which also settles both impossibilities: **Many Pens now targets 3 styles** and **Car-free 40 % transit at 20,000 people**. Recorded in `docs/DECISIONS.md` and `docs/phases/phase-14.md` with the 5-line plan. **Two spec corrections asked for by the owner, both done:** the **map file sizes were overstated four to six times** — a cell is 5 bytes on disk, so the arrays are 80 KB / 320 KB / 720 KB and a `.map` about 0.1 / 0.4 / 0.9 MB, with the 1 / 3 / 6 MB caps kept as ceilings; and **`saves.md` §10 now stores the city's own ground** (heights, types, water, plus `customMap` for a player-made map), because the seed alone lost every terraforming stroke, with the 3 MB budget and a ground round-trip test named. The phase file was corrected where it said game-modes was a draft. **Waiting on "Approve phase 13" and then "go"; nothing is built and nothing is committed.** `docs/prompts/NEXT_SESSION_PROMPT.md` was rewritten the same day as a **continue Phase 14** hand-off (the old text is kept at `docs/prompts/old/2026-11-19-phase-14-start.md`), and the **11 numbers still PROPOSED** — 3 in achievements, 8 in the map editor — are listed in each spec's Open questions and in a table in the phase file for a one-line sign-off. Details: `docs/phases/phase-14.md`, `docs/reviews/phase-14-spec-pass.md`. **Also carried into this hand-off:** the other session's four water / treatment card models and their `cardModels.json` rows are committed (`263f0e0`, `31c903e`), but their four cards — waterworks, sewage outfall, small treatment and treatment ponds — are still unplayed in-game.

**PHASE 13B — SECOND PLAY-TEST PASS: three in-play faults fixed (Freebuff, 2026-11-19; unreviewed by Claude; committed on top of the 13B commits):** the audit of the eight commits and a fresh play at 1440 x 900 and 375 x 740 found three things the first pass had left. (1) A **red placement pill for a landmark, yard piece or surface printed the card line with no reason** — the preview text ignored `allowed` for those three tools, so a refused hover said "Founders' Monument · Footprint 1 × 1 · free" or "Brick · 0 cells · free"; the pill and the panel status line now show the refusal ("This city already has its landmark.", "These cells already have this surface.") and the browser case asserts it after the monument is built. (2) The **Landmarks panel printed its hint twice** while a card was in hand; the duplicate paragraph is gone. (3) The **manager tab in Sandbox showed the 6,000-resident gate** (unreachable, because hiring is refused there) **and the generic trade note**; it now says only "Sandbox needs no manager: power and water cost nothing here.", with no gate, progress or fee, and the false "a manager is free in Sandbox" string is deleted. By eye, a **district name was a fixed 512 px slab** that painted a wide black rectangle over a third of the screen; it is now measured and drawn as a compact rounded chip (about 115 x 38 px at the 400 m zoom) in the district's colour. **Verified:** `npx tsc -b` clean, `npm run lint` clean, **1,790 unit tests in 103 files**, `npm run build` clean, and `npx playwright test tests/e2e/phase13b.spec.ts tests/e2e/phase13.spec.ts --workers=1` **4 passed** at both widths with an empty console. **Not verified:** the hired manager screen (needs 6,000 residents) and the full browser suite. Details: `docs/reviews/phase-13b-playtest.md` (Second pass). **Note — carried art item, corrected 2026-11-19:** the other session's art batch is **four water and treatment models** (`src/models/american/{clearwellWaterworks,headwallOutfall,lagoonPonds,neighbourhoodTreatment}.ts`) **plus their `cardModels.json` rows** (`waterworks`, `sewageOutfall`, `smallTreatment`, `treatmentPonds`). It is **no longer uncommitted**: the models landed in `263f0e0`, the rows with their regenerated thumbnails in `31c903e`, and `ceb245c` recorded the assets — `git status` is clean apart from these docs. Still outstanding is the **play check**: none of those four cards has been seen in play (they need flat or river ground, so only the unit tests, the preview sheet and the baked thumbnails have seen them).

**PHASE 13B — PLAY-TEST AT 1440/375 AND A FRESH-EYES PASS (Freebuff, 2026-11-19; unreviewed by Claude; uncommitted, on top of the six 13B commits):** played the committed build in a real Chromium against the production build at 1440 x 900 and 375 x 740, looked at the frames, and read the new engine code again. **One real bug found and fixed: district painting never started** — `CityScene` starts a stroke only for a fixed list of tools and `DISTRICT_TOOL` was not in it (nor imported), so a paintable district could not be painted at all; the Phase 13 browser case only asked for the word "tiles", which "0 tiles" satisfies. Both the stroke list and the released-over-a-panel abort list now know the district tool, and the case requires a non-zero tile count. **The top bar overflowed at 1440** once the catalogue button was added (labels ran into each other), so the catalogue button moved to the left rail as a magnifier with the unseen count; it still opens the same overlay, and on a phone the rail turns into a row, so the `/` overlay is reachable without a keyboard (the 375 case now taps it). **Text fixes:** the Yard tabs printed raw keys (the locale held `decor.tabs.*`, the data asks for `decor.tab.*`); "1 cards" and "1 cells painted" are real plurals now; the Fill hint names the 4,096-cell cap from `surfaces.json`; a fill pressed on a road names the road instead of saying "blocked"; Sandbox hiring answers with its own key instead of the policies key. **Engine fixes from the fresh-eyes pass:** a landmark's undo record now reports what was actually paid after a displaced prop's refund (`moneyDelta` was the full price); a hand-edited save can no longer stack two props on one tile; the two land-value fields stay as they are (they are only read by `computeLandValue`, which is already a full-grid pass). **Verified:** `npx tsc -b --force` clean, `npm run lint` clean, **1,764 unit tests in 103 files**, `npm run build` clean, and `npx playwright test tests/e2e/phase13.spec.ts tests/e2e/phase13b.spec.ts` **4 passed** with an empty console (catalogue -> landmark -> undo; yard bench -> undo; 4x4 brick -> undo; district painted and its name sprite standing and visible; every panel and the overlay fit a phone). **Not verified:** the hired manager screen (it needs 6,000 residents), and the whole browser suite was not re-run. Details and screenshots: `docs/reviews/phase-13b-playtest.md`, `docs/reviews/img/phase-13b/`; one row added to the Claude test queue.

**PHASE 13B — REVIEW PASS, THEN COMMITTED (Freebuff, 2026-11-19; unreviewed by Claude):** read the phase again with fresh eyes before committing. **Removed as dead weight:** the always-true `NEW_KINDS` set and the unused `decorTabNameKey` in `catalogue.ts`; the decor lock branch that asked `isUnlocked(…, 0)` (no yard piece is gated, and its refusal would have read "needs 0 residents"), plus the unused `decorValueAt`; the unused `materialId` argument of `surfaceFill`/`surfaceStrokeCells` and the duplicate `paintable` helper (now `paintRefusal`); `surfaceColourOf`; the always-0 colour plumbing through the Surfaces panel and the preview; the Yard panel's `unlocked` prop and its dead `locked` class; a Yard note printed twice; and three `priceRounding` keys no rule read. **Moved into data:** the manager's 200 ◉ minimum and 30-day period now live in `districts.json → manager`. **Removed as contradicting 5c:** `managerCoversDistrict` (never called) and the comment that claimed 100 % funding. **Gap fixed:** a landmark built over a yard prop now displaces and refunds it, and undo puts the prop and its price back — the rule a grown building already follows. **Fixed while the suite was red:** the five newest `americanModels.json` descriptions now carry the "No text, no logos." line the model check requires, and a duplicate `id` key in `cardModel.test.ts`. Re-verified after the pass: lint clean, `tsc -b` clean, **1,763 unit tests in 103 files**, build clean, 4 browser cases passed. Committed in six commits, code and data first, docs last.

**CARD MODELS — DONE (Claude Sonnet, 2026-11-19; nothing committed):** 25 new owner-approved models replace the placeholder boxes: every service, park, utility and the seven industry cards that had one shared look (library, university, hospital, police HQ, fire HQ, cemetery, crematorium, carousel, petting farm, seasonal market, solar farm, coal plant, hydro dam, substation, artesian well, water intake, waterworks, outfall, small treatment, ponds, recycling, incinerator; ore mine, oil well, forestry plot, farm fields, sawmill, refinery, steel works). Still simple on purpose: tree, field. Baker colour fix in `buildingModels.ts`. Tests: `models.test.ts`, `cardModel.test.ts`, `tests/e2e/card-models.spec.ts`. **Not played in-game:** hydro dam, water intake, waterworks, outfall, solar farm (need river/flat ground), seasonal market (unlocks at 2,000 residents) and the seven industry cards (checked by unit tests, the preview sheet and the baked thumbnails only).

**PHASE 13B DONE — the catalogue, the landmarks, the yard, the surfaces and the carried items are on screen (Freebuff, 2026-11-19; UNREVIEWED by Claude; committed the same day in six commits; waiting on the owner's play and "Approve phase 13"):** the owner answered the player-facing six (**1a–6a, with 5c and no stored decor rotation**) and the whole player-facing half was built on the engine from the previous session. **The catalogue (`/` or the left rail's search button):** `CataloguePanel` searches every card — buildings, services, 5 landmarks, 32 yard pieces, 8 surfaces — in the player's language and by card id; the "New" badge reads the saved seen list and now covers all three 13B kinds (answer 3a), with a count on the search button; picking a row closes the overlay, opens the owner panel and arms the card. **Landmarks (N):** `LandmarksPanel` + `landmarkMesh.ts`, five cards, one of each per city, green/red footprint, one charge and one undo; the cards' sizes were corrected to the approved table (1×1 · 3×3 · 4×2 · 2×3 · 5×5), which the data had drifted from. **Yard (V):** `YardPanel` + `decorMesh.ts`, seven tabs, 32 pieces, grid-snapped, refusals with their own keys, bulldoze removal and undo, the +0.5 / 32 m / +5 field already read by `landValue.ts`, and a piece a growing building displaces refunded. **Surfaces:** `SurfacesPanel` + `surfaceMesh.ts`, 8 materials, brush / rectangle / fill, one saved number a cell, one undo a stroke, and named refusals for a road, water and a building; **owner 1a** means one colour a material and **no colour picker** (the row was removed rather than shown as a control the owner did not approve). **Carried items:** the manager is hired in **Region → Manager** (4a) and now only buys the shortfall and takes its fee (**5c** — the 100 % funding sentence is gone, the code no longer claims it); the three district policies act inside their district with `built: true`; district names float on the map from the medium zoom, toggled in Layers (18a). **Checks:** `npm run lint` clean, `npx tsc -b` clean, **1,763 unit tests in 103 files**, `npm run build` clean, and `npx playwright test tests/e2e/phase13b.spec.ts tests/e2e/phase13.spec.ts --workers=1` **4 passed** at 1440 px and 375 px with an empty console (catalogue → landmark → undo; bench → undo; 4×4 brick → undo; every panel and the overlay fit a phone). **Not verified:** no frame was looked at by eye (counts and console only); hiring a manager needs 6,000 people, so it is unit-tested and not in a browser case; the whole browser suite was not re-run. **Moved to 13C:** surface colour choice, decor row/scatter/copy/eyedropper/size and stored rotation, the circle and line surface tools, the full 139-item decor library, and post-MVP catalogue cards (each needs an approved model). Details: `docs/reviews/p-13.3-catalogue-for-claude-review.md`, `p-13.4-decoration-surfaces-for-claude-review.md`, `p-13.5-carried-items-for-claude-review.md`, `phase-13b-vs-reference.md`; three rows added to the Claude test queue; both specs marked **tested** in `docs/specs/README.md` and `docs/phases/phase-13.md` ticked.

**PHASE 13B — THE ENGINE AND THE DATA (Freebuff, 2026-11-19; every answer 1a–19a recorded; UNREVIEWED by Claude; nothing committed):** the owner answered all 19 questions with the recommended option and gave the go for the whole phase; the answers are in `docs/DECISIONS.md` and `docs/phases/phase-13.md` with the 5-line plan. **Built this session:** `src/data/decor.json` (7 tabs, 32 grid props), `src/engine/decor.ts` (snapping, refusals, undo, +0.5 / 32 m / +5 field), `src/data/surfaces.json` (8 materials × 3 colours), `src/engine/surfaces.ts` (one saved material per cell, rectangle, flood fill, undo), `src/data/landmarks.json` and `src/engine/landmarks.ts` (five cards, one each, approval / land value / shop income), `src/engine/manager.ts` (6,000 gate, 2 % fee with the 200 minimum every 30 days, shortfall purchase, take-back), `src/engine/catalogue.ts` (one search index, saved seen list, New badge), the three district policy hooks (`landValue`, `crime`, `budget`; `policies.json` rows now `built: true`), and **save version 23** with a 22 → 23 migration. **Verified:** `npx tsc -b` clean and `src/engine/phase13b.test.ts` **17 passed**; the full suite's three regressions (a v22 assertion, the district-policy refusal message, the history round trip) were fixed and the affected files re-run green. **Not built — the player-facing half:** the `/` catalogue overlay, the Yard and Surfaces panels and their tools, landmark cards and meshes, the Region panel's manager section, and district name sprites. Until those exist the five pieces are engines only and cannot be reached in play. Details: `docs/reviews/phase-13b-engine-for-claude-review.md`; one queue row added.

**PHASE 12 VERIFICATION PASS — the two endings played, the whole browser suite run, three fixes and a simplification pass (Freebuff, 2026-11-19, still UNREVIEWED by Claude; nothing committed):** the "Phase 12 done" report named two screens it had never seen; both were played in the running build. **Campaign:** River Bend in Casual, started from the wizard (summary "River Bend · Casual" · ◉ 60,000), cleared through the engine's own hourly runner — the **Cleared** popup showed ★☆☆, "The city's yours, keep playing." with **Keep playing** and **Leave and keep the city**, the objective card went away, the profile recorded `campaigns["river-bend"] = { cleared: true, stars: 1 }`, and both feed posts were written (`scenarioStage`, `scenarioCleared`). **Daily:** the 2026-11-19 daily cleared to **Today's challenge is done · ★★☆ · Score: 1786** with one button, and the profile stored the day's best (1,786), the date and a streak of 1 (score checked against the spec's formula from the live readings). Empty console in both. To reach the endings the last stage's readings were set from the console (stage, population, a trade contract, two decrees) and the real runner cleared it — a full campaign is hours of play; this is disclosed in the review note.
**Whole browser suite (first full run since Phase 12):** **162 passed, 7 failed, 18 skipped (27.4 min)** — four are the recorded baseline (`p36-hunt` ×2, the Phase 3 "is finished" toast, `phase6.spec.ts:540`); **three were ours and are fixed**: (1) the wizard summary lost the map's start bonus when `startMoneyOf` replaced `startMoneyWithBonus`, so a free-play Tough city on Twin Lakes read ◉ 50,000 while the city started with 55,000 — free play adds the bonus again (a scenario keeps its own purse), with two new unit cases; (2) `feed.post.scenarioStage` and `feed.post.scenarioCleared` used **double braces** and would have printed `{{stage}}` — single braces now, and no `{{` is left in `en.json`; (3) two browser cases still asserted retired behaviour (the Phase 8 quests "greyed shell" the engine replaced, and the Phase 6 Parks panel id the 2026-11-19 baseline fix changed) — both tests updated, the code was right. After the fixes `phase1:49`, `phase6:140`, `phase8:71` and all of `phase12.spec.ts` are **6 passed (29.4 s)**.
**Simplification pass (no behaviour change):** removed the never-emitted `'goalLost'` event, a self-cloning no-op at the end of `applySavedScenario` and its `clone` helper, a condition in `currentStages` that could never matter, a ternary in the daily score whose branches were equal, an always-`'cleared'` ternary in the game screen, unused `{n}`/`{hours}` goal variables, and two dead English keys (`quests.coming`, `questPaid`). Re-checked after the edits: lint clean, `npx tsc -b` clean, **146 unit tests in 15 files** (scenarios, i18n, all UI), `phase12.spec.ts` + `phase8.spec.ts:71` **4 passed**.
**Gaps recorded, not fixed:** nothing builds a live world from a `SaveData` yet (Save/Load is Phase 14), so `applySavedScenario` is pre-wiring and the "unknown scenario id" notice cannot appear until then; after **Keep playing** the city's mode still reads `scenario` (needs the owner's word, it changes what the Budget panel says); a campaign's Cleared popup shows no score by design. Details: `docs/reviews/2026-11-19-phase-12-cleared-and-daily-verify.md`.

**PHASE 13 — PART DONE: styles and districts (Freebuff, 2026-11-19, whole-phase mode; P-13.1 and P-13.2 UNREVIEWED by Claude; nothing committed; the catalogue and decoration/surfaces moved to Phase 13B):** the owner approved the three draft specs and said "all recommended", then asked for a plain answer on scope. **The answer: four pieces in one session is not realistic at this bar**, so this session built the two engine pieces and moved the two content pieces to Phase 13B (`docs/phases/phase-13.md`). **P-13.1 city styles:** `src/engine/styles.ts` gives every pen its gate (the four shipped looks are free, a later style locks 2,000 more residents — `styles.json → ladder`), refuses a locked pen with `msg.lock.style {n}`, answers the neutral fallback once and logs it, and turns a style into the wall/roof/accent a district's new buildings wear (`buildingMesh.ts → lookFor`); the panel shows the pens with their gates, and **Ctrl/⌘+1…9** picks one. **P-13.2 districts:** `src/data/districts.json` (64 districts, 24-letter names, brushes 1/3/5, ±5-point tax window, heritage at 30 years for +5 % land value and −3 approval on revoke, Rebuild now 10 % over 7 days) and `src/engine/districts.ts` (create, rename, colour, style, taxes, heritage, delete, merge, the paint plan and its command, Rebuild now, the daily pass, the save block). `src/engine/heritage.ts` gives the land-value grid, the bulldozer and the panel one answer without an import circle. **Wired:** `budget.ts` charges a building its district's rate through `effectiveTaxRate`, `landValue.ts` lifts heritage buildings 5 %, `approval.ts` takes the revoke hit for one day, the bulldozer refuses a heritage building with `msg.place.protected`, `policies.ts → toggleDistrictPolicy` holds a district's own rows, and the district brush paints a squared brush with one undo step through the zone brush's own input path. **On screen:** `DistrictsPanel.tsx` (pen chips with their gates, the district list with people per district, rename, palette, the four tax rows showing the real rate, the policy rows, heritage, Rebuild now with its price, two-press delete), a coloured district overlay (`districtMesh.ts` + `CityScene`), the `X` hotkey and More → Districts, and the hover preview. **Save version 22** stores the districts block with cells packed as `index, id` pairs and a 21 → 22 migration.
**Review pass (fresh eyes, same day, before committing):** found and fixed three things — the −3 revocation hit was cleared at the very next day tick, so revoking late in a day cost almost nothing (it now holds through the whole following day, with the test to prove it); a "hide names" eye toggle in the panel changed nothing because no names are drawn on the map yet (removed, returns with map labels in 13B); and an unbuilt district policy row was clickable (now disabled like a locked pen). Simplified the repeated centre-cell lookup into one helper and deleted four dead exports and two unused parameters.
**Verified:** `npm run lint` clean, `npx tsc -b` clean, **1,599 unit tests in 96 files** (28 districts + 13 styles new), `npm run build` clean, and `npx playwright test tests/e2e/phase13.spec.ts --workers=1` **2 passed** at 1440 px and 375 px with an empty console.
**Play-test found and fixed two real problems:** at 375 px the tall panel could not be scrolled, so its lower buttons were unreachable (now `max-height` + `overflow-y: auto`); and the tax stepper's own ±5 limit was hit with the button correctly disabled, which the first browser case had to learn to expect. **Not verified:** the full browser suite was not re-run (the Phase 12 cases were re-run green); the preview pane in this session would not accept clicks, so the browser cases are the play-test; the district overlay was not looked at frame by frame on a 384² map.
**Assumed, owner to confirm:** the heritage hit lasts one day; painting is free; a style's palette reaches grown buildings only (kerbs and plazas wait for Phase 15 art); the district cap counts districts. All four are in DECISIONS 2026-11-19 — Phase 13.
**Open issues:** nothing since Phase 6 is committed; the recorded baseline browser failures stand; the district manager and the three district-policy effects are Phase 13B work; no sound. Details: `docs/reviews/p-13.1-styles-for-claude-review.md`, `p-13.2-districts-for-claude-review.md`, `phase-13-vs-reference.md`; two rows added to the Claude test queue.

**PHASE 12 DONE — campaigns, challenges and the Daily Challenge (Freebuff, 2026-11-19, whole phase; P-12.1 … P-12.8 UNREVIEWED by Claude; nothing committed; waiting for the owner's play and "Approve phase 12"):** the game now has a story. **P-12.1–P-12.3 the runner:** `src/data/scenarios.json` holds three campaigns of three stages (River Bend 60,000 ◉, Harbour Watch 90,000, High Plains 120,000, each with one fork), four challenges and the Daily Challenge, with every goal, deadline, par time and score weight in data. `src/engine/scenarios.ts` reads the city once an hour, keeps a goal's hold counter only while the goal is true, clears a stage when every goal is met at the same hour, remembers bonus goals, pays the fork's money and patches the branch's stage, and ends in the two endings the spec names (Cleared with stars, or "Out of time" in Advanced). Casual never fails: a missed deadline costs the par mark. Stars are ★ clear / ★★ every bonus / ★★★ every stage inside its par hours. **P-12.4 rules:** `src/engine/scenarioRules.ts` (data only, no import circle) makes `noLoans` refuse every loan in `planLoan`, `taxCap` clamp `setTaxRate`, `forcedDisasters` ask the screen for one every N hours (new `forceScenarioDisaster`), and `jamWatch` the goal only. **P-12.5 daily:** the seed is the **UTC date**, so every player gets the same city; `src/engine/profile.ts` keeps campaign stars, challenge clears, the day's local best, the streak and the last six days in browser storage, and a replay of an older day raises its best without touching the streak. **P-12.6 UI:** the wizard's three tabs (Free play / Scenarios / Challenges, with the money, the stage count, earned stars, the daily and its six days), the objective card (stage, ticks, "holding… N h to go", bonus stars, hours left, rule line), the story/fork/cleared/failed popups, and the Classic → Sandbox switch (one way, twice-pressed, only in Classic). **P-12.7:** ~110 new English keys, two feed templates (stage cleared, campaign finished) through Phase 8's rules, and the **quests engine finished** (`quests.ts`: a season every 30 days, one reward paid once, Expired when a season turns unpaid). **P-12.8:** save version **21** (`scenario`, `quests`) with a 20 → 21 migration; an unknown scenario id on load leaves the city as Classic with the spec's notice.
**Verified:** `npm run lint` clean, `npx tsc -b` clean, **1,556 unit tests in 94 files** (29 scenarios + 11 profile + 8 wizard-tab + 7 quests + 4 save-21 new; the Phase 8 quests shell test was replaced by the engine's), `npm run build` clean, and `npx playwright test tests/e2e/phase12.spec.ts --workers=1` **3 passed** (campaign briefing + objective card + 60,000 purse; a challenge's rule line and every loan card answering "This scenario doesn't allow that."; the phone wizard with the daily and its six days, and free play still building with no card), each with an empty console.
**Play-tested in the running game (vite, 1440 px and 375 px):** Scenarios tab → River Bend → summary "River Bend · Casual · ◉ 60,000" → build → story popup → card reads "Stage 1 of 3", two goals, "96 h left" and the bonus star; the clock moved the card to "87 h left" by itself; setting an Advanced deadline produced the real **"Out of time"** screen with its sentence, and **Try again** restarted the stage with the intro and hours back at 2; the **fork** popup offered both branches with "+◉ 25,000", and choosing the resort paid the money (41,976 → 66,976), recorded `fork: resort`, patched the third stage to `the-resort` and opened the branch's own intro. The quests panel now reads "Running" instead of the greyed shell. Console empty throughout. **Fixed while playing:** the "holding…" line showed before a goal was met, and at 375 px the objective card overlapped the bottom bar by 11 px (now `bottom: 6.2rem`; card bottom 641, bar top 655).
**Not verified:** the whole browser suite was not re-run; the **Cleared** screen was not reached by playing (it shares the failed/award overlay and its event is unit-tested, but no browser case sees it); the daily's own score screen likewise; a phone-width fork popup was not opened.
**Assumed, owner to confirm:** a scenario uses Classic's taxes/funding/loans unless its rule says otherwise; the daily's goal list is fixed and only the seed changes with the date; "Keep playing" leaves a cleared city as free play; par hours are hard numbers per stage. All four are in DECISIONS 2026-11-19.
**Open issues:** nothing since Phase 6 is committed; the recorded baseline browser failures stand; the scenario covers are coloured initials until Phase 13's art; a scenario's goals are read hourly, so a goal met and broken inside one hour is not seen. Details: `docs/reviews/p-12.{1,2,3,4,5,6,7,8}-for-claude-review.md`, `docs/reviews/phase-12-vs-reference.md`; eight rows added to the Claude test queue.

**PHASE 11 v1 — CONTROLS PRICED, NOISE PROVED, JAM WORDING FIXED (Freebuff, 2026-11-19, UNREVIEWED by Claude; nothing committed):** three follow-ups the owner asked for after the v1 report. **(1) Controls cost money:** `traffic.json → controls.costs` (signal 800, stop / give-way / no-left-turn 50) and `unlocks` (signal and no-left-turn 1,000 residents); `planControl` gained `cost` and the `msg.place.money` / `msg.lock.population` refusals; new `controlCommand` charges on Set, refunds the same price on Remove and is one undo step (undo/redo restore the exact treasury); Sandbox stays free and the junction card shows each price. **(2) Noise and smog proved:** `src/engine/trafficPollution.test.ts` (2) drives 4,000 commuters onto one street, asserts the solve reports jammed cells, and measures the pollution pass rising in noise and air; a second case shows an empty street keeps the term off. **(3) Wording:** the traffic layer's headline now counts **busy** streets (`{n} of {total} streets are busy`, using the new `TrafficReport.busyCells`) instead of jammed cells, and the daily jam post uses the same advice line (`trafficAdviceKey` busy or jammed) with busy wording, so one slow cell no longer posts. **Verified:** lint clean, `npx tsc -b` clean, **1,502 unit tests in 90 files** (5 pricing + 2 pollution new), `npm run build` clean, `tests/e2e/phase11.spec.ts` **4 passed** with `--workers=1`. **Not verified:** the full browser suite, and the card's paid Set is not clicked in a classic-mode browser case (unit-tested only). **Assumed, owner to confirm:** a Remove refunds in full immediately (no partial wear refund); response times are still shown rather than enforced (#9).

**PHASE 11 v1 DONE — traffic you can see, buses you can draw, signals you can set (Freebuff, 2026-11-19, whole phase; P-11.2 … P-11.6 UNREVIEWED by Claude; nothing committed; waiting for the owner's play and "Approve phase 11"):** the playable half of the phase is built on top of the P-11.1 engine. **P-11.2 vehicles:** `src/engine/vehicles.ts` samples the flow, gives each car a short road route, and moves it in real seconds; two instanced boxes draw up to 1,000 vehicles close up and fewer at far zoom, buses wear their line's colour, one of each of the eleven kinds exists (gated on the city owning that service), and a car whose road is bulldozed is dropped. **P-11.3 traffic control:** the control tool (`trafficControl`), its green/red junction preview, and a junction card that lists every arm with Signal / Stop / Give-way / No-left-turn and Remove; each change is one undo step; every refusal is `planControl`'s. **P-11.4 Transport panel:** Bus and Controls tabs on `,` — place a 350◉ stop (1,000-resident unlock, free in Sandbox), "New line" then click stops in order then Finish, and the full line card (colour dot, status, headway, riders, load, fares, cost, waiting, vehicle and fare steppers, warnings with "Take off the line", Pause, Delete); coverage and riders at the top. **Traffic layer:** an eighth layer with road tints, the commute headline, the four-step legend and the advice line, plus a button that opens Transport. **P-11.5:** `src/engine/serviceVehicles.ts` reports the congested drive to a building for fire, police, ambulance and garbage (shown in the panel), and busy streets now add traffic noise and exhaust to the existing pollution grids through `congestionState` (no import circle). **P-11.6:** three feed templates and posts (new bus line, jam, disconnected neighbourhood), about 30 new English keys, the 375 px panel, `tests/e2e/phase11.spec.ts` and the reference comparison. **Verified:** `npm run lint` clean, `npx tsc -b` clean, **1,495 unit tests in 89 files** (12 vehicles + 8 transit-usage new), `npm run build` clean, and `E2E_PORT=4189 npx playwright test tests/e2e/phase11.spec.ts --workers=1` **4 passed** at 1440 px and 375 px with an empty console; `phase5.spec.ts` (8) and `phase8.spec.ts` (5) re-ran green. **Play-test:** the four browser cases are the play-test this session (stops, line, card, steppers, pause, junction card set/remove/close, layer, phone width). **Not verified:** the full browser suite was not re-run, and a real 1,000-vehicle frame on a mid-range laptop was not measured (the cap is in data and the scene is two draw calls). **Assumed, owner to confirm:** controls cost nothing (DECISIONS 2026-11-19 #5), response times are shown rather than enforced (#9). Details: `docs/reviews/p-11.2-for-claude-review.md` … `p-11.6-for-claude-review.md`, `docs/reviews/phase-11-vs-reference.md`; five rows added to the Claude test queue.

**PHASE 11 — PARTIAL: the traffic, control and bus **engine** is built; nothing of it is on screen yet
(Freebuff, 2026-11-19, UNREVIEWED by Claude; owner answered 1a–16a; not committed; phase NOT done):**
the simulation half of Phase 11 exists and is tested, the playable half does not. **Built:** `src/data/traffic.json`
and `src/data/transit.json` (every speed, price, share and threshold), `src/engine/roadWalk.ts` (the shared
road-cell walk: capacity, free-flow minutes, shortest drive), `src/engine/traffic.ts` (peak-hour flows from homes
to the nearest workplace, the approved BPR curve 1 + 0.15 (flow/cap)⁴, per-home congested minutes, walking trips,
Tough × 1.2, bus share, parking demand and shortage, the layer value and the advice key),
`src/engine/trafficControl.ts` (signals, stop signs, give-way signs and no-left-turns on junction arms, refusing on
two-arm junctions and on any bridge span — this closes the Phase 2 REVIEW line), `src/engine/transit.ts` (stops,
lines, round trip, headway, riders, fares, elasticity, pause, delete, coverage, `stopGone` warning). **Wired:**
`approval.ts` now reads the congested commute (a jam makes people crosser without costing a job — owner 4a), and
the save is version **20** with a 19 → 20 migration and a round-trip test. **Not built:** no vehicle is drawn or
moves, no Transport panel, no bus-stop tool, no junction control card, no hover preview, no traffic map layer, and
none of P-11.5 (garbage trucks, service response times, traffic noise/exhaust). **Verified:** `npx tsc -b` clean,
`npm run lint` clean, `npx vitest run` **1,475 passing in 87 files** (46 traffic + 17 transit + 2 save cases new;
four old tests that hard-coded save version 19 now read `CURRENT_SAVE_VERSION`). **Not run:** the browser suite, the
play-test loop, the reference comparison — there is no UI to play yet. Details:
`docs/reviews/p-11.1-traffic-engine-for-claude-review.md`. Next session continues at P-11.2 (vehicles) and the
whole of P-11.3/P-11.4 UI; the plan and the open items are in `docs/phases/phase-11.md`.

**BASELINE BROWSER FIXES — play-test and four regressions fixed (Freebuff, 2026-11-19, UNREVIEWED by Claude):**
the recorded baseline named seven failures across the browser suite; only **four** were in `phase0.spec.ts` and
`phase2.spec.ts`, and all four were real product bugs, now fixed: (1–2) the **Parks** category opened a panel that
called itself `services`, so the panel id never matched the button — `ServicesPanel` now takes its own `panelId`
(`parks` when the Parks button opened it); (3) **M** could not cycle the road's side treatment because Phase 5's
Budget panel claims `m` first — the armed road tool now keeps `M`, the same way it keeps `V` for the height
profile; (4) the phone-width roundabout case: at 375 px the top bar wraps into a 241 px block and the toast banner
sat on the junction, and both swallowed the tap — toasts are now click-through except their own action button,
and the wrapped top bar's read-only parts (city card, stage bar, demand meters) pass taps to the map while every
control still takes its own. **Play-tested in the running build:** Ctrl+Shift+D → Skip a day moved Day 1 → Day 2
while running and Day 2 → Day 3 with the clock frozen (paused), exactly one day each time; with 50 fires in the
city the Fire tool refused with "The city already has as many fires as it can handle.", raised no alert and charged
no approval dip, and clearing the fires let the same click start a real fire with its alert and 3-day dip.
**Verified:** lint clean, `tsc -b` clean, **1,427 unit tests in 85 files** green, `npm run build` clean,
`tests/e2e/phase0.spec.ts` **10 passed**, `tests/e2e/phase2.spec.ts` **59 passed / 6 skipped** with one 30 s timeout
that ran beside the unit suite and passes in 5.4 s alone (a load flake, not a regression), `tests/e2e/phase10.spec.ts`
**3 passed**. The other baseline names (two `p36-hunt`, the Phase 3 "is finished" toast, `phase6.spec.ts:540`) were
not touched. Details: `docs/reviews/2026-11-19-baseline-browser-fixes.md`; queue row added.

**PHASE 10 DONE — disasters (Freebuff, 2026-11-18, all six pieces; P-10.1 … P-10.6 UNREVIEWED by Claude; awaiting
commit and the owner's "Approve phase 10"):**
the city can now burn down, shake, flood and take a meteor. **P-10.1** fire spreads with the approved east wind
(east 100 %, sides 65 %, west 35 %), at most two new ignitions an hour, and the Fire tool works in every mode,
Sandbox included; every ruin carries its rebuild price and a disaster costs the city 10 approval for three days.
**P-10.2** a new `src/engine/disasters.ts` and `src/data/disasters.json`: tornado (32 m path, half of it ruined),
earthquake (300 m, 35 % ruin, a quarter of the streets wrecked, 2 secondary fires), meteor (10-second shadow, then
a 40 m crater), flood (water within 96 m, low homes closed 3 days and reopened with their people), the Classic switch
(off by default) and Tough's 50 %-a-year roll with a 120-day gap. **P-10.3** clear every ruin at 400 each, rebuild one
ruin at half its price, repair every wrecked street tile at 60 — and a wrecked tile really closes the road walk, so
coverage and engines go round it; Sandbox keeps a one-game-hour restore. **P-10.4** the rail's **Disasters** panel
(five cards, counts, random switch, aftermath prices, restore) with the green/red disaster footprint, the tornado drag
trail, an alert card (Show/Pause/Dismiss) and the 375 px layout. **P-10.5** the hidden developer panel (Ctrl+Shift+D):
add money, skip a day, spawn each disaster, next random now, unlock everything, live ruins/wrecked/fires and a real FPS
count. **P-10.6** six feed templates through Phase 8's rules, save version **19** with its 18 → 19 migration, every
string an i18n key, this report and the reference comparison.
**Verified:** lint clean, `tsc -b` clean, **1,426 unit tests in 85 files** green, `npm run build` clean,
`npx playwright test tests/e2e/phase10.spec.ts --workers=1` **3 passed** (fire panel + alert + feed card, earthquake +
Repair the streets, 375 px fit + Ctrl+Shift+D, every case with an empty console), plus a live pass in the preview
(Sandbox city: quake alert, 10 wrecked tiles, Repair the streets to zero, console empty).
**Whole browser suite** (after `npm run build`): **153 passed, 8 failed, 18 skipped (22.4 min)** — **seven of the
eight are the recorded baseline** (two `p36-hunt`, the two `phase0` parks-category cases, the Phase 2 side-treatment
case 908, `phase2.spec.ts:1504`, and the Phase 3 "is finished" toast); the eighth was this phase's own repair case,
whose assertion matched "0 wrecked" inside "10 wrecked" — the test was fixed (it now counts the number) and re-runs
green alone and with the suite file.
**Acceptance checklist:** (1) fire spreads between neighbours with a direction and a limit — done; (2) tornado,
earthquake, meteor and flood with their warning, damage and aftermath — done; (3) aftermath tools with data prices,
plus the free Sandbox restore — done; (4) developer hooks — done; (5) feed through Phase 8's rules, i18n everywhere,
375 px — done; (6) specs marked tested, reference comparison written (4 equal, 5 above, 0 below) — done.
**Assumed, owner to confirm:** the crater is damage only (cleared rubble frees the ground); a saved meteor warning
lands on the first day played; the Sandbox restore also puts back anything built inside its hour; the tornado's 50 % /
25 % shares are mine (the spec gives none). All four are in DECISIONS.
**Open issues:** the seven recorded baseline browser failures still stand (see the whole-suite line above); disaster art is the Phase 6 fire models plus the ruin
stand-in until Phase 13; the Disasters panel covers the lower map while open (the tool stays armed after Close).
Nothing is committed. Details: `docs/reviews/p-10.{1,2,3,4,5,6}-for-claude-review.md`,
`docs/reviews/phase-10-vs-reference.md`; six rows added to the Claude test queue.

**PHASE 9 DONE — industry, trade and the neighbourhood (Freebuff, 2026-11-18, all six pieces; P-9.1 … P-9.6
UNREVIEWED by Claude; awaiting commit and the owner's "Approve phase 9"):**
the city now makes goods, sells them, and talks to the towns next door. **P-9.1** nine placed industry cards
(open fields, food plant, managed wood, sawmill, ore mine, steel works, oil well, refinery, general factory) and
the five chains in a new `trade.json`; a raw card is refused off its resource, oil yields half because no map has a
deposit, and ore/oil run out after twenty years. **P-9.2** one warehouse of goods; shops pull two a day, and an
empty shelf halves shop income and posts "Shelves are empty". **P-9.3** trade over the map edge on the existing
city-link check: goods sell above a quarter-full warehouse, raw imports are a cost, Tough adds ×1.3 to what the
city buys, and the Budget overview has a **Trade** line. **P-9.4** three seeded neighbour towns (2–4 in data),
population, tax, a mood at the 0 / 30 score lines with visible reasons, the cross-border commute, news events, and
the left rail's **Region** button live at last — Towns, Deals, Industry and Manager tabs, at 1440 px and 375 px.
**P-9.5** deals every fifteen days with a three-day deadline: Help (+15), Decline (−5), leaving it unanswered
(−13), a 30 % reserved-capacity cap, 2× base prices, and the player's own ±1 / ±10 contracts with Sell and Hand
over. **P-9.6** joint projects (15,000 ◉, +10 score, −5 % town commute, +10 % target), the outfall's −8 once, save
version **17** (`industry`, `trade`, `towns`), this report and the reference comparison.
**Verified:** lint clean, `tsc -b` clean, **1,402 unit tests in 84 files**, `npm run build` clean, and
`npx playwright test tests/e2e/phase9.spec.ts --workers=1` **3 passed** (Towns, Deals/Industry/Manager, and the
375 px fit, every case with an empty console). The five Phase 8 browser cases were re-run after the rail change and
pass (5 passed).
**Acceptance checklist:** (1) all four chains plus a general factory, every number in data — done; (2) goods and
empty shelves with the approved −50 % — done; (3) import/export only with an edge connection, Tough prices,
a Budget Trade line — done; (4) 2–4 towns with mood, score reasons, commuters, competition and events — done;
(5) deals with Help/Decline/deadline, the 30 % cap and the approved relationship numbers — done; (6) joint
projects and the outfall note — done; (7) save 17 with all three blocks and a v16 load — done; (8) the Region screen
on the rail, feed posts through Phase 8's rules, phone layout — done.
**Assumed, owner to confirm:** the import 1.5 / export 0.9 multipliers, the quarter-full export line, two goods a
shop a day, all chain outputs and town targets/tax, the 45-day events, the 60-day project offer, 3 % commuters and
the 6,000 manager lock. All of it is in `trade.json`.
**Open issues:** chain art is the existing parametric/approved-model stand-in until Phase 13; the Industry tab sits
inside the Region panel (the spec names a separate panel); a landlocked city still runs processors on imported raw
for free at the chain level, although the ledger now charges for it; and the utility report does not yet reflect
deals or contracts, so a sale reserves and pays but does not drop the shown supply, and a hand-over does not shrink
the shown shortage. Details:
`docs/reviews/p-9.{1,2,3,4,5,6}-for-claude-review.md`, `docs/reviews/phase-9-vs-reference.md`; six rows in the
Claude test queue.

**PHASE 9 FOLLOW-UP — projects, the Deals tab and the review (Freebuff, 2026-11-18, UNREVIEWED by Claude):** a joint
project now raises **both** growth targets: the town's target on Chip in and our own homes demand by the same 10 %
while it runs or stands (`jointGrowthPercent`). The **Deals tab works on day one**: town deals and contracts no longer
need a map-edge road (only goods do), Sell is capped by the real spare, Hand over by the shortage, and two sell
contracts can no longer promise the same capacity. The review also fixed three money/save gaps: the edge now takes
sold goods **out of the warehouse** once at the close (`exportSurplus`), a declined project empties the card and can
come back after 60 days, and save **17 → 18** migrates the old trade shape (drops the unused `balance`/`lastDay`, adds `outfallNoticed`) and cleans junk instead of trusting it (one whole-number contract per resource,
sanitised reasons/events/projects, a target never below the people, no reused deal ids; the unused trade `balance`
and `lastDay` fields are gone). **Verified:** lint, `tsc -b`, build all clean; **1,405 unit tests in 84 files** (region now 20, save now 32, including
the old-shape v17 fixture); `phase9.spec.ts` 3 passed and `phase5.spec.ts` 8 passed, every case with an empty console.
The money path was reviewed: `tradeParts` now splits the day's trade once for both the quote and the panel, and
`exportSurplus` is a side effect at the close only, so nothing is counted or sold twice.

**PHASE 8 DONE — the feed and the advisors (Freebuff, 2026-11-18, all five pieces; P-8.1 … P-8.5 UNREVIEWED by Claude; awaiting commit and the owner's "Approve phase 8"):**
the city talks back. **P-8.1** the mood goes into the day record, three data files land (`personas.json` with the
spec's twelve names and handles, `feed-templates.json` with 25 templates, `quests.json`), and a new
`src/engine/feed.ts` owns every rule the spec gives: one post per template inside its cooldown, a fold instead of a
duplicate on the same day, `once` templates, the three verbosity gates, Sandbox hiding money, the newest three cards
with the worst news first, the 100-post ring buffer, the unread marker and the ticker; save version 16 stores it.
**P-8.2** the slim left rail, the feed panel with three cards and the earlier posts, the ticker under the top bar and
the bell with its unread badge; fires and stage changes are announced **once**, by the feed, with Show on the card.
**P-8.3** the five advisors (money, safety, health & schools, transport, utilities) read their own live number and
choose calm, worried or angry from `balance.json → advisors`. **P-8.4** the new City panel draws population, money
and approval from `budget.economy.history`; the approval line skips days with no stored mood. **P-8.5** the quests
shell (greyed, four seasonal goals, no claimable reward), the full **Chronicle** screen (era, homes and people by
decade, old-timers, the history log) built from each building's own `builtDay`, and this report.
**Verified:** lint clean, `tsc -b` clean, **1,367 unit tests in 81 files**, `npm run build` clean, and
`npx playwright test tests/e2e/phase8.spec.ts --workers=1` **5 passed** (1440 px and 375 px, every case with an
empty console); the two Phase 5/6 cases whose announcement moved into the feed were re-run and pass.
**Whole browser suite:** `npx playwright test --workers=1` after `npm run build` — **146 passed, 10 failed, 18
skipped (29.4 min)**. Of the ten, **six are the known baseline** (two `p36-hunt`, the two `phase0` parks-category
cases, the Phase 2 side-treatment case, and the Phase 3 "is finished" toast). Two more were stale numbers left by
Phase 7 and are fixed here: the Phase 5 approval case now reads 47 % (50 + 4 tax − 10 sewage **+ 3 land value**,
approval.md §19, and 29 % at 20 % tax) and the Phase 3 cottage case now reads 3 floors (`def.floors + level − 1`,
`levels.ts`); both re-run green. **Two remain open and are NOT explained by Phase 8:** `phase2.spec.ts:1504`
(the roundabout popover after a phone-width tap; it failed identically with the feed's daily pass disabled and
with the ticker made click-through) and `phase6.spec.ts:540` (a clinic street reads "12 of 128 people" where the
case expects 160; also unaffected by the feed pass). Both are named in the queue row for P-8.2 as open.
**Acceptance checklist:** (1) a feed of posts with names, handles, in-game time, likes and reposts, no invented or
same-day duplicate posts, cooldowns and priority in data — done; (2) templates and personas in data, every sentence an
i18n key — done; (3) five advisors quoting real engine numbers with moods and three verbosity levels — done; (4) the
ticker and the unread bell that clears when the feed opens — done; (5) a quests shell (panel + data shape, greyed) —
done; (6) three graphs in a City panel — done; (7) the Chronicle gap closed with the full screen — done.
**Assumed, owner to confirm:** Chatty as the default verbosity, 240 game minutes per card, a 7-second ticker,
old-timers after 20 years, 30-day quest seasons, the five advisor thresholds, and the Guide's two tips being
"Welcome" and "Start with a street" (the third tip key is in the data but never emitted). All of it is data.
**Open issues:** the approval line only has points from the day Phase 8 first ran, so an older city's graph starts
today (owner-approved); the browser case proves the population and money graphs on a real closed day, while the
approval point is covered by the series and day-record unit cases because the test city has no residents; there is no
sound (owner answer 18); Region is a greyed rail button until Phase 9. Details: `docs/reviews/p-8.{1,2,3,4,5}-for-claude-review.md`
and `docs/reviews/phase-8-vs-reference.md`; five rows added to the Claude test queue.

**PHASE 7 APPROVED BY THE OWNER (2026-11-18):** the owner wrote "Approve Phase 7", so the six Phase 7 pieces
(P-7.1 … P-7.6) are accepted as built. No code changed with the approval. Nothing from Phase 7 is committed yet
(each commit waits for its own "yes"), and every Phase 7 piece is still **unreviewed by Claude** and sits in the
Claude test queue. The three carried-over items (the full chronicle screen, the commute's +3 free end, the elite
band's conditions) move into the Phase 8 report. Phase 8 has started in whole-phase mode and is **blocked at the
spec**: `docs/specs/city-info-feed.md` is still **draft**, so no Phase 8 code has been written.

**PHASE 7 DONE — people and demand (Freebuff, 2026-11-18, all six pieces; P-7.2 … P-7.6 UNREVIEWED by Claude; awaiting commit):**
the city now has people who work, ground that is worth something, buildings that grow and decline, city stages that
open cards and are never taken back, and a short history it writes itself. Phase 7 was built in whole-phase mode from
the owner's one "go": **P-7.1** people, jobs and the four demand bars; **P-7.2** the land-value grid with the Land
value layer and the inspector band; **P-7.3** levels 1–5, decline and the abandoned state with its boarded-up look,
switching on the fire and crime weights the data already carried; **P-7.4** seven stages (Hamlet … Megacity), the
unlock list that never re-locks, the celebration card and feed post, Tough × 1.25, save version 15's `progression`
block; **P-7.5** the city chronicle in the Townsfolk panel, land value and commute as real approval components,
`population` and the four bars in the daily budget record, and the 50-year sample running the Phase 7 passes for real;
**P-7.6** this report, the four review notes, `docs/reviews/phase-7-vs-reference.md` (9 equal / 4 above / 1 below),
the spec statuses, the queue rows and the Phase 8 prompt.
**Verified:** lint clean, `tsc -b` clean, **1,317 unit tests in 77 files**, `npm run build` clean, and
`npx playwright test tests/e2e/phase7.spec.ts --workers=1` **9 passed** (P-7.1 2, P-7.2 2, P-7.3 1, P-7.4 2, P-7.5 2;
each at 1440 and 375 px where the UI is involved, every case with an empty console). The 50-year test still ends inside
every range in `balance.json → simulation`.
**Acceptance checklist:** (1) four demand bars with numbers, tooltips and arrows, and a Townsfolk panel that counts a
real city — done (P-7.1); (2) land value per cell from parks, water, services, trees, pollution, crime, garbage,
highways and abandoned buildings, with bands, a layer and an inspector row — done (P-7.2); (3) buildings level 1–5 by
band, decline when their needs go, and end up abandoned and boarded up — done (P-7.3); (4) seven stages, every panel
asking the unlock list, one celebration per stage, nothing re-locking — done (P-7.4); (5) a chronicle, land value and
commute in approval, people and bars in the day record, fifty years still sane — done (P-7.5); (6) every rule matched
to a named test, the three specs marked **tested**, the reference comparison written — done (P-7.6).
**Assumed, owner to confirm** (also in DECISIONS 2026-11-18 — Phase 7 built): the abandoned look's colours, the
celebration card not pausing the game, the elite land-value band being reachable only with water + a park + all three
services on one cell, a home reading its centre cell, the chronicle thresholds, and the chronicle being only the
history log (not the reference's full screen with eras and decades).
**Open issues:** the rest of the chronicle screen (eras, residents by decade, homes by era, old-timers) is not built
and no approved piece owned it; the commute's free end gives +3 to any city with employment, which is the spec's own
range but shifts every mood by three; the browser suite as a whole was not re-run this session, only the Phase 7 file.
Details: `docs/reviews/p-7.{2,3,4,5}-for-claude-review.md` and `docs/reviews/phase-7-vs-reference.md`; four rows added
to the Claude test queue.

**P-7.1 people, jobs and the four demand bars (Freebuff, 2026-11-18, UNREVIEWED by Claude; awaiting commit):** the
Phase 3 demand stand-in is gone. A new `src/engine/population.ts` keeps the city as counts, not citizens: every home's
people are split into children, adults and seniors with the schooling they finished, every workplace says what jobs
it offers and what schooling they ask for, and a worker is employed only when a job of their tier is inside the
approved **60-minute commute** down the streets. `demandFor` was replaced **in place** and now delegates to the new
model, so growth, the HUD and the 50-year test read the same four bars; its numbers moved out of `buildings.json`
into a new `balance.json → demand` block (moved, not copied). The top bar has the four bars with their numbers,
tooltips and trend arrows, and clicking the Population number opens the new **Townsfolk** panel (people, ages,
employed, out of work, jobs filled, average commute, work per type, schooling, wealth, what to build next). Offices
now read 0 % until a high school covers the city, as the spec says, and homes never fall below 10 %. **No save change
and no migration:** every counter is derived, so save version 15 stays waiting for the first piece that really stores
state. Two real problems were found and fixed while measuring: the job matching first left 436 of 660 workers
unemployed beside 1,674 open jobs (it now tries the next-nearest workplace in passes), and `pollutionGrids` cost
about 12 ms per call, which the daily demand pass turned into a 50-year test that could not finish (it is memoised on
what the grids read; the 50-year run is 4.2 s). Files: `src/engine/population.ts` (new), `src/engine/buildings.ts`,
`src/engine/approval.ts`, `src/engine/utilities.ts`, `src/data/{balance,buildings}.json`, `src/ui/DemandBars.tsx`
(new), `src/ui/TownsfolkPanel.tsx` (new), `src/ui/GameScreen.tsx`, `src/i18n/locales/en.json`, `src/styles.css`,
`src/engine/population.test.ts` (new, 15 cases), `src/ui/DemandBars.test.tsx` (new, 2 cases), `src/engine/education.test.ts`,
`tests/e2e/phase7.spec.ts` (new, 2 browser cases: 1440 px and 375 px). The phone rule for the bars
(`src/styles.css`, `max-width: 480px`) gives them their own row so none hangs off the edge. Verified: lint, `tsc -b`,
**1247 unit tests**, the build, and `npx playwright test tests/e2e/phase7.spec.ts --workers=1` (2 passed). The two
browser cases build a street, homes, a wind turbine and a water tower, then check the panel counts the people the
engine reports. **Not verified:** the rest of the browser suite was not run this session (the six known baseline
failures still stand, and `p36-hunt.spec.ts` still fails on the same stale expectation that people move in without
power and water — a baseline failure, not from this piece). Details and five doubts for Claude:
`docs/reviews/p-7.1-for-claude-review.md`; added to the Claude test queue.

**Phase 7 approved and started (docs only, 2026-11-18):** the owner approved `population-demand`, `land-value`
and `progression` as written, so every answer they mark PROPOSED is now an approved number (commute 60 minutes,
homes floor 10 %, unemployment −10 and 0.25 %/day with a 1 % home cap, the four bands, the seven stages, no
land-buying in v1, Tough × 1.25, memorial park 2.5 once, park cap +12, 32 m decoration radius). Before approval
every spec-vs-code reference was checked; **eight were wrong or pointed at nothing yet** and are corrected in the
three specs, with three more made precise, and all of it recorded in DECISIONS 2026-11-18 — Phase 7 approved. The
only rule-level additions are two REVIEW lines: `land-value.md` §6 cannot name a `{district}` before Phase 13, and
`population-demand.md` §10's "then weekly" history thinning is not built (the 365-day cap stays). `docs/phases/phase-7.md`
now holds the plan: **P-7.1 to P-7.6** — the agent's proposal, **not yet agreed by the owner** (what the owner
approved is the three specs), with **P-7.1 (people, jobs and the four demand bars) next** on the owner's "go".
**No game code has changed** — the five-line plan was given and the phase waits for the owner's "go".

**Services panel UI (Freebuff, 2026-11-18, UNREVIEWED by Claude; awaiting commit):** at the owner's request the
Services menu now looks like the Buildings menu: a wide bar above the toolbar, a baked picture on every service
card (27 PNGs rendered once from our own procedural service art), plain glyphs on the six service tabs, and the
same help/close round buttons. No game rule, price, save or undo behaviour changed. Play-test found that the
taller bar covered the end of the Parks "Fill an area" drag, so that tool now folds the cards away while armed,
like the Road panel does for a roundabout. Files: `src/ui/ServicesPanel.tsx`, `src/styles.css`,
`src/tools/serviceThumbGen.ts`, `service-thumb-gen.html`, `scripts/gen-thumbs.mjs`, the new thumbnails and
tests in `ServicesPanel.test.tsx`, `panel-ui.spec.ts` and `review-shots.spec.ts`. Verified: lint, `tsc -b`,
1229 unit tests, the build, all 8 `panel-ui` browser cases, the Phase 6 services cases and the new screenshot
cases pass. The full browser suite has 136 passes and 6 failures, all six reproduced on a clean worktree at the
same commit (two `phase0` parks cases that expect `data-panel="parks"` while the Services panel reports
`services`, two `p36-hunt` cases, one Phase 2 side-treatment case and one Phase 3 toast case). Nothing from the
concurrent Phase 7 / report work was staged. Details: `docs/reviews/services-panel-ui-playtest.md`.

**Panel UI polish (Freebuff, 2026-11-17, UNREVIEWED by Claude; five commits):** at the owner's request the
Homes / Shops / Offices / Industry and Utilities menus are now wide bars docked above the toolbar, with a
picture on every card (baked once from our own approved models for buildings and from our own utility art for
plants), coin and output/people icons, hotkey chips, a horizontal scroll arrow when a category has more than
four cards, and a small "?" panel holding the guidance that used to sit in a 4-line note. Roads, Terrain and
Zones got the same header layout — hotkey chip on the left, round "?" and "×" at the far right, and a "?" help
panel — but kept their compact width and all their existing map layout, because the wider bar covered the map
points that the road/zone browser cases hover. No game rule, price, save or undo behaviour changed.
Commits, newest last: `9b68c19` (Buildings), `ee3adf6` (Utilities), `1597e74` (Roads), `caa7427` (Terrain),
`f110087` (Zones). Asset sources and licences are in ASSETS.md; the level comparison is
`docs/reviews/panel-ui-vs-reference.md`; all five pieces are in the Claude test queue.

Verified before the last two commits: lint clean, `tsc -b` clean, 993 unit tests green, `npm run build` clean,
the new panel browser cases green at 1440 px and 375 px, and the existing P-3.5 (6 cases) and Phase 4 (6 cases)
browser groups green. The three header-only panels were re-verified in a clean worktree at `ee3adf6` (build and
all six `panel-ui` browser cases green) because an unrelated Phase 5 edit in the working tree currently breaks
`tsc -b`. Known open items from other work, not caused by this UI change: `p36-hunt` has two failures
(a growth population check and a toast/top-bar offset at 375 px), the P-3.4 "waiting lot starts construction"
browser case times out on its "is finished" toast, and some Phase 2 road cases hit the 30 s per-test cap
under load — all reproduce on the clean baseline. The concurrent Phase 5 approval work is still in progress in
the working tree and was left untouched apart from one missing JSON comma that blocked all builds.

Last updated: 2026-11-18 (**Phase 5 approved and closed; Phase 6 approved — P-6.1 to P-6.9 are built and UNREVIEWED by Claude; **P-6.10 finished the phase on 2026-11-18** — the phase is waiting for your play and approval. Phase 5, for the record, was built end to end: P-5.1 the money engine, P-5.2 the tax sliders, P-5.3 the
service funding sliders, P-5.4 approval & happiness, P-5.5 loans & credit, P-5.6 policies & decrees, P-5.7 the
budget panel & charts and P-5.8 the failure ladder & 50-year balance test — green on lint, `tsc -b`, 1111 unit
tests, the Phase 5 browser cases (8) and the build — and **UNREVIEWED by Claude**. P-5.1 to P-5.7 are committed
(`2486ded`, `0646021`, `64da75e`, `ae02e6b`, `47912ba`, `1edec00`, `8fed194`, `1e37be4`, `9045549`, `6ad72af`,
`ed2443e`); **P-5.8 is not yet — it waits for the owner's yes**. The owner approved all four Phase 5 specs as
written on 2026-11-17. Next: **Phase 6 (Services)**, whose eight specs are still **draft** and must be approved by the owner
before any of it is built. Claude has still not reviewed any Phase 5 piece.**)

**Phase 6 — Services: DONE (built 2026-11-18, UNREVIEWED by Claude; awaiting the owner's play and approval).**

How to play: `npm run dev` and open the printed address (Classic, Green Valley). Services are on **C**;
**K** opens Parks; map layers on the Layers panel; the Budget panel on **B** has a funding slider per service.

**What the phase added**

- **A shared coverage engine**: capacity in people, three reach modes (`road`, `foot`, `radius`), nearest
  first and the farthest losing its place, funding that halves capacity at 50 %, extensions, parking, the
  switch, and a per-building inspector whose numbers come from the same solve.
- **Six services**: police and a crime grid; firefighters, engines, water and ruins; a sickness model with
  clinics and hospitals; pupils, terms and graduation; deaths, cemetery plots, crematoria and memorial
  parks; and eleven park items with a drawn-area generator.
- **Five service layers** (Crime, Firefighters, Health, Education, Parks), each with a headline, a legend,
  one plain sentence, pinned worst streets and a build shortcut — the layer list is now complete.
- **The parks land-value bonus**, capped and derived, ready for Phase 7's grid.
- **Save versions 9 → 14**, each migrated and tested; a version 8 city still loads.
- **The 50-year balance test now runs with services** in the sample: ◉ 48.3 M, 825 residents, no warning.

**Acceptance checklist**

- [x] Every Phase 6 spec built and marked **tested** in `docs/specs/README.md` (fire's spread stays Phase 10,
      as approved; police signals and traffic are Phase 11; the land-value grid is Phase 7).
- [x] Every rule row in `docs/phases/phase-6.md` has a named test — table in
      `docs/reviews/phase-6-vs-reference.md` §2. Three gaps found at the finish and closed: the foot reach
      mode had no test, no single test covered every layer's shape, and the 50-year sample had no services.
- [x] lint clean · `tsc -b` clean · **1228 unit tests / 72 files** · Phase 6 browser suite **10 passed** ·
      `npm run build` clean · played at 1440 px and 375 px with an empty console.
- [x] Reference comparison written: 11 rows equal, 4 above, 1 below (advisors, owned by Phase 8).
- [ ] **Owner has played the build and approves the phase.**

**Known issues and decisions for you**

1. The **48-million-by-year-50** finding is unchanged with services costed in; it stays your call.
2. **Advisors and the news feed** do not react to services yet — Phase 8 by spec.
3. **Land value** is a derived per-building number (cap 12, memorial park 2.5); Phase 7 turns it into a grid
   and must not credit the memorial park's +5 twice.
4. **Fire spread** is Phase 10 and **traffic/signals** Phase 11, both by their approved specs.
5. Parks do **not** touch approval yet (recorded in DECISIONS P-6.9).

**P-6.9 — parks, the land-value bonus and the Parks layer (Freebuff, 2026-11-18, UNREVIEWED by Claude).**

- **The eleven park items work.** Their §19 cost, places, reach and land value were already in the data;
  this piece makes them behave through the shared solve: walking reach, the nearest homes served first,
  and the farthest homes losing their place when a park is full.
- **Parks raise land value, up to a cap.** The bonus is derived per building — a park's card value for every
  home it covers, plus 0.2 or 1 for trees and fields within 32 m — and never goes above 12, so park spam
  cannot run away. It is the number Phase 7's grid will read; nothing is stored. Approval is untouched.
- **A memorial park counts as a park** (owner decision): a closed cemetery covers homes with a bonus of 2.5
  instead of a park's 5, and keeps its own +5; DECISIONS and both specs warn Phase 7 not to credit it twice.
- **The area generator**: Services → Parks → **Fill an area**, drag over at least 2×2 cells, and the game
  fills it with parks — one charge, one undo step; a single cell is refused with “That area is too small
  for a park.”
- **The Parks layer**: “N of M homes are without a park · land value +X on average”, colour plus legend,
  one plain sentence, the worst streets pinned, and **Build parks…** opening Services on its parks tab.
- **Save stays at version 14** — parks are ordinary service records; a version 14 city loads unchanged.

*Checks*: lint clean · `tsc -b` clean · **1224 unit tests / 70 files** (9 new in `parks.test.ts`) ·
`npm run build` OK · `tests/e2e/phase6.spec.ts` **10 passed** with one worker (new case: pocket park covers
2 of 4 homes → the Parks layer → layer button opens parks → a drawn 4×4 area builds 4 parks → 375 px) ·
played at 1440 px and 375 px with an empty console and looked at `docs/reviews/img/p69-*.png`.

*Bugs found while testing (fixed)*: the 3D scene only started a stroke for its hard-coded tool list, so the
parks drag did nothing until `PARK_AREA_TOOL` joined it; the click the browser fires on release re-ran the
generator and replaced the “4 parks built” toast with “That area is too small”; the layer headline showed
`{value}` until the panel's variable list was matched.

*Known limits*: no visitor art or birds (Phase 13); crowds are shown by coverage, not by people on the map;
a park's tree decoration is art, so the generator places parks, not individual trees.

**P-6.8 — deathcare, plots and the memorial park (Freebuff, 2026-11-18, UNREVIEWED by Claude).**

- **People pass away.** 0.8 % of the residents a year (**approved by the owner 2026-11-18** — about
  one burial every 15 game days in a 3,000-person town), spread over the days with a fractional carry.
- **A cemetery spends plots, a crematorium handles 40 a day.** Both already carried their §19
  numbers; the cemetery collects by road and fills its 3,000 plots, the crematorium takes its daily
  40. A full cemetery stops accepting.
- **Three days uncollected cost 15 happiness**, shown as a new approval complaint (“People are not
  being laid to rest”) and one respectful toast with **Show** — never a stored number.
- **Cemeteries need flat ground** (≤ 8 %), refused with “Cemeteries need flat ground.”
- **A closed cemetery becomes a memorial park** (the inspector's own button): it collects nobody and
  its land value flips from −5 to +5, ready for Phase 7's grid. **P-6.9 will make it count as a park**
  with a smaller bonus (owner decision 2026-11-18); Phase 7 must not credit the +5 twice.
- **Save version 14** keeps the waiting dead and the carried fraction; the plots and the park flag
  ride in the service records. A version 13 city loads with nobody waiting.
- **No Deathcare layer**: the approved layer list has none, so the inspector and the complaint are
  the feedback.

*Checks*: lint clean · `tsc -b` clean · **1215 unit tests / 69 files** · `npm run build` OK ·
`tests/e2e/phase6.spec.ts` **9 passed** with one worker (one new case: cemetery through the Services
panel → five bodies collected → the inspector reads 120 of 3000 plots → close it as a park → three
days uncollected alert → 375 px) · played at 1440 px and 375 px with an empty console and looked at
`docs/reviews/img/p68-*.png`.

*Bugs found while testing (fixed)*: the city approval average ignored the new complaint; the
crematorium was treated as a cemetery in the collection pass; the browser seed was below the
cemetery's 1,000-resident unlock.

*Known limits*: no hearse or grave art (Phase 13); the complaint lands once on day three and stays
until collection; a full cemetery still reads “Working” in the Services row — the inspector's plots
line explains it.

**P-6.7 — education, terms and the Education layer (Freebuff, 2026-11-18, UNREVIEWED by Claude).**

- **Every home has pupils.** Half of a home's people are pupils (PROPOSED), and every pupil starts
  at kindergarten. A pupil only moves up when the level it is at has covered it for a whole term, so
  a city with a high school and no primary school has nobody in high school — children wait.
- **Schools use the same coverage as every other service**: kindergarten, primary and high school
  reach by foot (600 m / 800 m / 1.5 km), the library and university by road (2 km / 4 km), with the
  §19 capacities (600 / 1,700 / 1,500 / 30,000 / 2,400). Over capacity, the farthest pupils lose
  their place first.
- **Terms:** a school year is **30 game days**, two for university (**60**) — owner-approved
  2026-11-18, because one game day is two real minutes and a longer term was never visible in a
  session. **Tough is 1.5× longer.** A library covering the home makes every term 10 % faster.
- **What it changes:** graduates (university finished) raise office demand (up to +50 %) and add a
  small derived approval lift (up to +4). Approval is still never stored.
- **The Education layer** (I → Education): “0 of 1200 pupils have a school place · 0 finished
  university”, a four-step legend, one sentence, the worst streets pinned, and **Build education…**
  that opens Services on its education tab.
- **The university stays locked below 6,000 residents** with the card's own `msg.lock.population`.
- **Save version 13** keeps every home's pupils, term progress and graduates; a version 12 city
  loads with nobody enrolled.

*Checks*: lint clean · `tsc -b` clean · **1205 unit tests / 68 files** · `npm run build` OK ·
`tests/e2e/phase6.spec.ts` **8 passed** with one worker (one new case: Education layer → build a
kindergarten → 400 pupils enrol → one term → 400 move up to primary → layer reads 0 of 400 →
375 px) · played at 1440 px and 375 px with an empty console and looked at
`docs/reviews/img/p67-*.png`.

*Known limits*: no school bus, playground animation or “Kids are learning” post yet; a home is
covered as a whole, so pupils of one level in one home never split between two schools; land value
(+) waits for Phase 7's grid; the pace is slow by design (a term is a game year), which is a
question for the owner.

**P-6.6 — health and illness (Freebuff, 2026-11-18, UNREVIEWED by Claude).**

- **People get ill.** Each building grows a share of sick people from the smog over it, dirty water, its age and
  the garbage nobody collects — slowly, over days. **Tough** is 30 % sicker; **Sandbox** never is.
- **Clinics, medical centres and hospitals treat** through the same road reach and capacity as every other service;
  the hospital stays locked below 4,000 residents.
- **Seven bad days cost people.** Sick residents nobody covers for a week lose a tenth of their building's people,
  announced once with a **Show** button; a covered street keeps everyone.
- **Dirty water is an epidemic**: sickness triples until the water is clean.
- **Health is now a real approval charge** (up to −8) with its own complaint, so a sick city is an unhappy one.
- **The Health layer** (I → Health): “36 of 400 people are ill · 9% of the city”, a four-step legend, one sentence,
  the worst streets pinned, and **Build health…** that opens Services on its health tab.
- **“Long lines at the doctor's”** when a clinic is at 95 % of its capacity.
- **Save version 12** keeps the sick and their uncovered days; a version 11 city loads with nobody ill.
- **One problem found while testing and fixed**: the health day run by the browser test showed no alert, because the
  alerts lived only in the clock effect — the clock and the test now share one path.

*Checks*: lint clean · `tsc -b` clean · **1189 unit tests / 67 files** · `npm run build` OK ·
`tests/e2e/phase6.spec.ts` **7 passed** with one worker (one new case: a clinic built through the Health layer's own
button, a home infected, the layer 12 of 160, a covered week costing nobody, then the clinic switched off and people
leaving) · played at 1440 px and 375 px with an empty console and looked at `docs/reviews/img/p66-*.png`.

*Known limits*: a clinic's “patients a day” is read as people covered today, like every other service; the seven
uncovered days cost a tenth once and then the counter resets; smog and dirty water come from the Phase 4 pollution
grids, so a city with no roads or industry only gets the age and garbage inputs; there is no sickness art (the layer
and the alerts are the feedback).

**P-6.5 — fire and firefighting (Freebuff, 2026-11-18, UNREVIEWED by Claude).**

- **Buildings can catch fire.** A built building rolls its own risk once a game day — 0.0005 a day, twice that
  for industry, 1.5× in **Tough**, and never in **Sandbox**. A city of 3,000 buildings sees about **10–11 fires a
  week**. The fire-safety policy cuts the chance by 30 %.
- **A fire empties the building at once** and it works for nobody until the fire is out.
- **It spreads an hour at a time** to the buildings within 8 m, halved in a storm, and stops spreading once a fire
  station covers it.
- **Engines by road time**: the fire is out 15 minutes after the first engine arrives — twice as long with no water
  in the network — and after **three hours** unextinguished the building is a ruin: scorched ground, broken walls,
  its lot free and its zone kept.
- **You see it**: orange flames and smoke over the building, a ruining pad afterwards, and one alert per fire with a
  **Show** button that flies the camera there.
- **The Firefighters layer** (I → Fire): how many buildings are on fire, how many no station reaches, a legend, one
  plain sentence, pins on the fires and a **Build fire…** button that opens Services on its fire tab.
- **Save version 11** keeps the fires and the ruins; a version 10 save loads with nothing burning.
- **Two problems found while playing** (both fixed, both tested): a whole day of time in one step ruined buildings
  the engines would have saved (time now burns in douse-length slices), and the alert's Show button covered the last
  words of the toast (the toast is a flex row now).

*Checks*: lint clean · `tsc -b` clean · **1177 unit tests / 66 files** · `npm run build` OK ·
`tests/e2e/phase6.spec.ts` **6 passed** with one worker (one new case: a fire house built through the Fire layer's
own button, a home lit, the alert and Show, the layer 1 → 0 and the home still standing) · played at 1440 px and
375 px with an empty console and looked at `docs/reviews/img/p65-*.png`.

*Known limits*: ruins clear the plot at once (Phase 7 can give them a lifetime); abandoned buildings are not a risk
source yet (the multiplier is in the data, unbuilt); there is no feed panel, so a fire is one toast with Show;
spread is measured centre to centre, so a diagonal neighbour one cell away never catches.

**P-6.4 — police and crime (Freebuff, 2026-11-17, UNREVIEWED by Claude).**

- **A crime grid.** Every neighbourhood now has a number from 0 to 100, growing from unemployment, crowding and
  low land value (a park makes a street worth more), and moved by at most 15 a day, so it never jumps.
- **Police push it down.** A post, station or HQ covering homes lowers their crime through the same reach and
  capacity everything else uses; a station switched off, with no street, no power or no water protects nobody, so
  crime climbs again over about a week.
- **It costs approval.** Crime is now one of the city's real complaints (up to −10), so a rough city is an unhappy
  one. **Tough** grows crime 30 % faster; **Sandbox** has none.
- **The Police layer** (I → Police): a headline (“8 of 8 homes sit in high crime · average 75”), a five-step legend,
  one sentence and a **Build police…** button that opens the Services panel on its police tab.
- **Save version 10** stores the grid; a version 9 save loads with no grid and starts at zero crime.
- **Problem found while playing** (fixed): the Layers panel's row of chips no longer fitted seven cards — the last
  one was cut in half at 1440 px and at 375 px. It wraps now.

*Checks*: lint clean · `tsc -b` clean · **1164 unit tests / 65 files** · `npm run build` OK ·
`tests/e2e/phase6.spec.ts` **5 passed** with one worker (one new case: 10 days with no police → average 75, then a
post through the layer's own button → 20 days later average 11) · played at 1440 px and 375 px with an empty console
and looked at `docs/reviews/img/p64-*.png` (approval 45 % → 53 % once the post covered the street).

*Known limits*: abandoned buildings are not a source yet (Phase 7 gives buildings that state; the weight is already
in `crime.json`); land value is read from parks coverage because there is no land-value grid until Phase 7; visitors
and patrol cars are not drawn — the number, the layer and the mood are the slice.

**P-6.3 — extensions you buy, and the building inspector (Freebuff, 2026-11-17, UNREVIEWED by Claude).**

- **An inspector for one building.** Click a placed service building's name in its Services-panel row, or press
  **Inspect a building** and click it on the map: a panel shows its state badge, jobs, who it covers today, its
  reach, its load, its parking, what it cost and what you paid, its upkeep a day at today's funding, and its
  extensions. Esc, the close button, another tool or another panel put it away; Esc goes back to the Services panel.
- **Extensions are a purchase now.** “Add an extension” buys +9 % reach and +15 % places, then +18 % / +30 %, for
  40 % of the building's price each and +20 % upkeep per step; it is one undo step (money and the extension
  together), free in Sandbox, and the third attempt reads “This building is fully equipped.”
- **Parking is live.** Spaces come from the plot (3 a tile) and the need from the staff (one each); a shortfall costs
  10 % of the reach, and the inspector says how many spaces are short. A park is fine; a hospital is 34 spaces short.
- **Problems found while playing** (fixed): the inspect hover result was missing a field (`tsc` caught it), and the
  placed-building rows had no styles at all (they do now, with a capped scrolling list).
- **Found while playing, not fixed:** at 375 px a toast sits over the wrapped top bar and covers part of
  Undo/Redo/Home for a few seconds — the P-3.6 toast offset, not this piece; written down in the review note.

*Checks*: lint clean · `tsc -b` clean · **1154 unit tests / 64 files** · `npm run build` OK ·
`tests/e2e/phase6.spec.ts` **4 passed** with one worker (one new case: inspector, two extensions, the third
refusal, undo, 375 px, Esc) · played at 1440 px and 375 px with an empty console and looked at
`docs/reviews/img/p63-*.png`.

*Known limits*: parking counts staff cars only (visitor cars arrive with Phase 11's traffic); the inspector shows
service numbers only, not the full building inspector Phase 8 owns; pupils, patients and plots are still "people"
until P-6.6–P-6.8.

**P-6.2 — service buildings you can place, and the Services panel (Freebuff, 2026-11-17, UNREVIEWED by Claude).**

- **Buildings are real now.** A service building is a world record with a cost, a footprint, construction days, one
  undo step and a bulldoze refund (all money back the day it went up, half later). It takes its cells, so the
  bulldoze and the occupancy rules see it. Save version is **9**.
- **The Services panel (C; the Parks button opens its parks tab).** Six tabs, every card with price, upkeep, places,
  size, reach and unlock, the city's own coverage line, and one row per placed building with its state
  ("Still being built", "No road beside it", "No power", "No water", "Covers N of M") and a Switch off / Switch on
  button. A service building needs a street beside it, power and water; with none of those it stands and covers
  nobody, exactly as the utilities promise.
- **Money.** Every service building's upkeep is charged at the midnight close at its service's funding level
  (switched off = no charge), and the funding rows for police, fire, health, education and parks are live now.
- **Art.** Service buildings are our own simple shapes (a park pad with a path and two trees, a cemetery with rows of
  stones, a block with a belfry / white cross / tower / red door) in one merged mesh, like the utilities.
- **Problems found while playing** (all fixed): the 27 building names and 6 service names had no English text (raw
  keys on screen); the panel row ran the name into its state; the flat park pad fought the terrain. Two Phase 5 tests
  that expected "Not built yet" were updated for the now-live funding rows.

*Checks*: lint clean · `tsc -b` clean · **1142 unit tests / 63 files** · `npm run build` OK ·
`tests/e2e/phase6.spec.ts` (3) + `tests/e2e/phase5.spec.ts` (8) **11 passed** with one worker · played at 1440 px and
375 px with an empty console and looked at `docs/reviews/img/p62-*.png`.

*Known limits*: power and water for a service building are the simple rule (a running plant covering its centre, or a
line beside it), not yet a node in the utility network; a park's art is a flat pad until Phase 13's models; pupils,
patients and plots are still "people" until P-6.6–P-6.8.

**P-6.1 — service data and the shared coverage engine (Freebuff, 2026-11-17, UNREVIEWED by Claude).** Phase 6's
first piece: the rules every service building follows, with no screen and no save change.

- **One data file for every service building** (`src/data/services.json`): six services, 27 cards, every cost,
  upkeep, capacity, reach and unlock number exactly as the six approved specs' §19 tables give them, plus the
  shared numbers (equip steps, parking, construction days). Sizes and staff are PROPOSED and live in the same file.
- **One engine** (`src/engine/services.ts`): reach along the road network (drive/foot) or in a straight line,
  farthest people losing their place when a building is full, capacity scaled by funding, equip and staffing,
  switching off (zero coverage, zero upkeep), the two equip steps with the third refused, and the report the panel
  and the layers will read in P-6.2.
- **Power and water are a callback today** (`supplied`): service buildings do not take part in the utility solve
  until P-6.2 puts them in the world. `serviceEffects()` exists and returns zeroes, ready for the crime, sickness
  and land-value pieces.
- **Bug found by the new tests**: serving people farthest-first served the *farthest* and dropped the nearest; the
  §17 case caught it and the solve now serves nearest-first, so the edge of the reach is what is lost.

*Checks*: lint clean · `tsc -b` clean · **1126 unit tests / 62 files** (15 new in `services.test.ts`) ·
`npm run build` OK · `tests/e2e/phase5.spec.ts` **8 passed** with one worker as the regression check (this piece has
no screen to play).

*Known limits*: drive *time* waits for Phase 11's traffic (today reach is road distance); a school counts people,
not pupils, until P-6.7; deathcare is funded at 100 % because Phase 5 has no row for it yet.

**Phase 6 approved and planned (2026-11-17).** The owner wrote **"approve phase 6"**, so all eight Phase 6 specs
are approved as written and signed on 2026-11-17: services (shared), education, health, police, fire, deathcare,
parks and map layers (the last was already approved for Phase 4). `docs/phases/phase-6.md` holds the plan: **ten
pieces, P-6.1 to P-6.10**, one per session, in order. **P-6.1 is built** (above); P-6.2 is next — the buildings you
can place and the Services panel, which is the piece that moves the save to version 9. After it: equip and the
inspector, police & crime, fire, health, education, deathcare, parks, and the phase finish.

**P-5.8 — the failure ladder and the 50-year balance test (Freebuff, 2026-11-17, UNREVIEWED by Claude).** The
owner's 2026-11-17 rule, built: two warnings, then the game's existing takeover — money never ends a game.

- **Warning 1** the first close that ends below zero: one feed line ("The treasury is empty — take a loan, raise
  taxes or cut spending") and **no new build can start**. Every build refused by the ladder says so in its own
  words (`msg.money.inTheRed`) instead of "not enough money", and charges nothing. Bulldoze, undo and every slider
  keep working, and a free action (a drag over a road already there) is never refused.
- **Warning 2** on the tenth consecutive red close (`budget.json → failure.secondWarningDays`): a sterner line,
  **approval −3** and **credit rating −1**, once. If the bank already docked the rating for a missed payment that
  same close, city hall does not dock it again — one step a day at most.
- **Recovery** the first close at 0 or above clears both on that tick and lets building start again. Zero counts.
- **Sandbox** has no close, no warning and no block. The stage is a state on the budget, never an undo step.
- **The end is never money.** The mode's own takeover months are now data (`modes.json`: 12 Classic, 6 Tough, none
  Sandbox) for Phase 12/14 to read; 400 red closes in a test leave the city on the second warning and nothing else.
- **The budget panel shows the step** in a red banner under its tabs, on every tab, naming the day ("Day 3 of 10").
- **The AGENTS.md 50-year rule**: `src/engine/balance.test.ts` grows a sample Classic city (a grid of streets and
  four bands of zones on a 64 map) for **50 game years**, closing the books every day, and fails if money,
  population or demand leaves the ranges in `balance.json → simulation`.

*Checks*: lint clean · `tsc -b` clean · **1111 unit tests / 61 files** (11 new in `ladder.test.ts`, 1 new in
`balance.test.ts`, 4 new `BudgetPanel` cases) · `npm run build` OK · **`tests/e2e/phase5.spec.ts` 8 passed** with
one worker · pictures `docs/reviews/img/ui-failure-1440.png`, `ui-failure-375.png`, both looked at.

*Found and fixed while playing*: the banner had to sit under the tabs rather than inside the Overview (a player on
the Taxes tab would not see why nothing builds); a stretch that costs nothing is not refused; the shape planner's
money-only filter had to learn the new reason key.

*Open balance finding*: the 50-year sample builds out at 825 residents / 419 buildings in its first year and ends
year 50 with about 48 million coins (upkeep per resident is 0.05 against 1.05 of tax at the 5 % start). The test's
ceiling is 1e9 so it catches a runaway, but **money becomes easy for a built-out small city** — a Phase 6/16
tuning question for the owner, noted in `docs/reviews/p-5.8-for-claude-review.md`.

**P-5.7 — the budget panel and charts (Freebuff, 2026-11-17, UNREVIEWED by Claude).** One panel, four tabs:

- **Overview** (new, and the tab the panel now opens on): money in, money out and net a day as three tiles, the
  spec's status sentence (empty / lasts N more days / growing), the four income lines by zone and five expense lines
  (buildings, utilities, roads, policies, loan payments). Every number comes from `budgetOverview()`, which calls the
  same functions the midnight close does.
- **The bank moved onto the Overview** (rating badge, your loans, the four offers with Take it / Pay off). The spec
  calls for four tabs and the old Loans tab would have made five; every P-5.5 test id is unchanged.
- **The day's history is real**: every close writes one record (income, expenses with the bank payment inside, net,
  treasury) into `budget.economy.history`, trimmed to 365 days. **The 7-day line chart** appears once seven days have
  closed and says "N of 7 so far" before that; the **12-month history** sums the days into 30-day months and draws a
  bar per month, green when it earned and red when it lost. Both are inline SVG in our own colours — no chart library.
- **Sandbox** has no Overview and no bank: no money to summarise.
- **Save version stays 8**: the history is a new field in the economy block, seeded empty by the 7 → 8 migration and
  defaulted on load; junk records are dropped and the newest 365 kept.

*Checks*: lint clean · `tsc -b` clean · **1095 unit tests / 59 files** (4 new in `src/engine/budget.test.ts`: the
record's shape with the loan payment inside, the 365-day trim, the 30-day months, the save round trip and junk; 6 new
`BudgetPanel` cases; the tax and loan cases now pick their tab) · `npm run build` OK · **`tests/e2e/phase5.spec.ts`
7 passed** with one worker (the new case: the panel opens on Overview with its tiles, income and expense lines and the
bank, the chart says 0 of 7, seven recorded days make the chart appear, and the tiles fit 375 px) · pictures
`docs/reviews/img/ui-overview-1440.png`, `ui-overview-375.png`, both looked at.

*Found while playing*: the taller panel pushed its own Close button off the top of the screen and it could not be
clicked (Playwright said "outside of the viewport", and a player on a phone would have been stuck). The budget panel
now has a max height and scrolls, with the header and tabs stuck to the top.

*Known limits*: the panel's net includes the loan payment while the close's toast still posts the pre-bank figure;
months are fixed 30-day blocks from day 1 (the spec gives no calendar); the browser chart case seeds history instead
of waiting seven real game days; the failure ladder is still P-5.8.

**P-5.6 — policies and decrees (Freebuff, 2026-11-17, UNREVIEWED by Claude).** The city has levers beyond building:

- **Ten rules in `src/data/policies.json`** — the spec's §19 rows with their cost, unlock and effects, a 30-day decree
  cooldown and a one-day decree. City policies are switched on and off; a decree is used once for one day.
- **The money is real and every coin moves through `world.treasury`.** A policy's daily cost comes out at the midnight
  close beside the upkeep (and is in the budget forecast); a decree is paid once, the moment it is used. Neither is an
  undo step: the spec calls toggles settings and decrees final.
- **The effects the game can honour today are wired**: **approval** (flat points folded into the derived HUD mood),
  **tax points** (a Tax Holiday takes 4 points off every slider for its day) and **garbage** (Recycling cuts each
  building's rubbish 25 %, so the landfill lasts longer). The six rows whose systems arrive later (transit, districts,
  fires, crime, parks, shop takings) show greyed out with a sentence saying what they wait for, and cannot be switched
  on — the same rule P-5.3 used for services that have no buildings yet.
- **Cooldown and refusals** in the spec's own words: `msg.policies.cooldown` with the days left, `msg.lock.population`
  for a row the city is too small for, `msg.money.notEnough` for a decree the treasury cannot pay, `msg.policies.conflict`
  ready for a pair that works against itself (the spec's example needs Phase 7's districts; nothing conflicts today).
- **A fourth tab in the Budget panel** (`Policies`): city policies as on/off rows with their cost, the three decrees
  with Ready / In force today / Available again in N days, a district note, and the day's policy cost. **Sandbox has no
  policies tab**: it is free and unpoliced.
- **Save version stays 8**: `budget.economy.policies` (`city[]`, `districts{}`, `active[]`, `cooldowns{}`) with the
  7 → 8 migration seeding it empty and a load-time default for v8 saves written before this piece; unknown ids are
  dropped on load.

*Checks*: lint clean · `tsc -b` clean · **1085 unit tests / 59 files** (20 new in `src/engine/policies.test.ts`: on
costs its money and changes its number, off removes both, the close charges it, the garbage cut reaches the landfill,
approval moves through the real HUD number, the population lock, the not-built refusals, unknown ids, Sandbox, the
decree's one day, the cooldown at day 30 and 31, the tax points, the short decree, the conflict pairs, the panel
report, the save round trip, junk data; 4 new `BudgetPanel` cases; the v7 migration case now also checks `policies`) ·
`npm run build` OK · **`tests/e2e/phase5.spec.ts` 6 passed** with one worker (the new case: Policies tab opens, recycling
is locked at 0 residents, Smoke detectors say what they wait for, Cleanup Day is ready, Use it takes exactly ◉ 1,000,
the toast names it, the card says "In force today" and its button is disabled, and the row fits 375 px) · pictures
`docs/reviews/img/ui-policies-1440.png`, `ui-policies-375.png`, both looked at.

*Found while playing*: the decree row showed its cooldown on the day it was actually in force (the active line now
wins); the engine's `useDecree` read as a React hook to eslint inside the screen (imported under an alias there).

*Known limits*: six of the ten rows cannot be switched on until Phases 6, 7 and 11 bring their systems; the conflict
warning has no reachable pair until district policies exist; policy spending shows inside the close's expense total,
so a line of its own is P-5.7's job; nothing writes a live save in the browser yet.

**P-5.5 — loans and credit (Freebuff, 2026-11-17, UNREVIEWED by Claude).** The bank is open:

- **Three loans and a city bond** in `src/data/loans.json` (25,000 at 5 % over 20 days; 100,000 at 8 % over 40; 300,000
  at 12 % over 80; a 1,000,000 bond at 6 % over 365 at 10,000 residents), at most **three at once**. The Budget panel
  has a new **Loans** tab: a rating badge, your loans with their balance, daily payment and days left, and an offer
  card per product with the Take it button or the reason it is closed.
- **The money is real and every coin moves through `world.treasury`.** Taking a loan credits the treasury at once and
  posts "The bank lent you ◉ 25,000."; the daily payment comes out by itself at the midnight close (after the day's
  tax and upkeep), the last payment clears the loan, and one loan is **one undo step** while nothing has been paid for
  since (`msg.undo.blockedByLater` after that, `loans-credit` §11).
- **Early payoff** costs the principal still owed plus the **2 % fee** and says what it saved in interest; with too
  little money the button waits and shows `msg.loans.short` with the exact shortfall.
- **The AAA–D rating** (`src/engine/loans.ts`): thirty days of on-time payments raise it one step, a day that ends in
  the red lowers it one step and adds to the arrears, and debt worth more than three years of tax income lowers it
  too. The rating changes the interest (−2 points at AAA, +4 at C, +2 in Tough) and which products the bank sells
  at all (none at D).
- **Sandbox has no bank**: the tab does not exist and every rule refuses (`loans-credit` §9).
- **Save version stays 8**; the `budget.economy` block gains `loans` and `credit` (rating, on-time days, misses,
  arrears) with the 7 → 8 migration seeding an empty list at the starting rating, and a load-time default for v8 saves
  written before this piece. A shorter older record (`amount`/`days`) loads as one active loan.

*Checks*: lint clean · `tsc -b` clean · **1061 unit tests / 58 files** (27 new in `src/engine/loans.test.ts`: every
size, the 4th loan, D, the locks, B and C, Sandbox, the interest table and Tough, the payoff fee and its saving,
the shortfall, the last payment, the missed payment, the 30-day rise, the debt rule, one step a day, undo and its
block, the save round trip and the old record, junk data, the panel numbers; 4 new `BudgetPanel` cases; the v7
migration case now also checks `loans` and `credit`) · `npm run build` OK · **`tests/e2e/phase5.spec.ts` 5 passed**
with one worker (the new case: Loans tab opens at A/Good with 0 of 3, Take it adds ◉ 25,000 to the treasury and a
loan row, three loans close the bank with the max message, the layout fits 375 px, Pay off takes 25,500 back and the
count drops to 2) · pictures `docs/reviews/img/ui-loans-1440.png`, `ui-loans-375.png`, both looked at.

*Found while playing*: the "3 loans" refusal printed its own `{n}` (the engine never passed the number) — fixed and
covered by the browser case; the loan row wrapped its name onto two lines on a phone — the row now stacks name,
balance, button and detail.

*Known limits*: the failure ladder (P-5.8) still owns the two warnings and the takeover, so a loan that ends the day in
  the red only moves the rating today; the weekly budget script and the charts are P-5.7; refinancing and loan
  consolidation (spec aspects 20–21) are event-only and not built; nothing writes a live save yet, so the loan block
  is exercised by the engine tests only.

**P-5.4 — approval and happiness (Freebuff, 2026-11-17, UNREVIEWED by Claude).** The city has a mood you can read and
change:

- **The HUD's fixed 100 % is gone.** `src/engine/approval.ts` works the number out from the buildings and the people
  in them: each building's happiness is a base (50) plus its zone's tax curve, plus funding cuts, minus pollution,
  minus untreated sewage, kept inside 0–100. Approval is that average weighed by residents and jobs. A city with
  nobody in it shows **—** (`approval.md` §4), not a made-up number.
- **The gripes are named.** Hovering the number lists the worst complaints ("Taxes are too high · Sewage is not
  treated"), at most three, worst first — `approvalBreakdown()` is the engine call the Approval layer and the
  advisors will read later.
- **Pollution is real:** the Phase 4 air grid (wind east) and noise grid are read at each building's door. A quiet
  street is not pollution; noise only counts past an annoyance line, and the worse of air or noise is charged once
  because `approval.md` gives one −15 line.
- **Sewage costs 10 points** while a building has gone without it — the Phase 4 rule finally shows in the mood.
- **Every number is in `balance.json → approval`** (base 50, 0–100, three gripes, pollution −15 with a noise line);
  the tax curve still comes from `budget.json` and the funding penalties from `funding.json`'s 0 % values.
- **No save change.** Approval is derived and never stored (`approval.md` §11), so the save stays version 8.

*Checks*: lint clean · `tsc -b` clean · **1030 unit tests / 57 files** (22 new in `src/engine/approval.test.ts`: the
six tax-curve points, per-zone rates, people weighting, funding and sewage, smog near a factory, full smog at the
threshold, a home far from any source, the three gripes and their order, the empty city, clamping and the memo) ·
`npm run build` OK · **`tests/e2e/phase5.spec.ts` 4 passed** with one worker (the new case: a dash on a new city,
then power + water + homes, people move in, the HUD reads 44 % — 50 + 4 tax − 10 sewage — and follows the Homes
slider to 26 %; plus the three earlier cases) · `tests/e2e/phase1.spec.ts` 13 passed (its old "approval 100 %" line
now expects the dash). Pictures: `docs/reviews/img/ui-approval-1440.png`, `ui-approval-375.png`, both looked at.

*Known limits*: the Approval map layer and the advisors are Phases 6 and 8, so the gripes are in the HUD tooltip
today; the approval stat is still hidden below 480 px by the Phase 3 phone layout (owner question); commute, crime,
health, land value, coverage bonuses, decrees and disasters add nothing until their phases land.

**Phase 5 specs approved (owner, 2026-11-17):** `budget-taxes`, `loans-credit`, `approval` and `policies` are approved
as written; `budget-taxes.md`, `loans-credit.md`, `approval.md` and `policies.md` now say so, and
`docs/specs/README.md` is updated.

**P-5.3 — service funding sliders (Freebuff, 2026-11-17, UNREVIEWED by Claude).**

- **A second tab in the Budget panel: Funding.** One row per service with the level, the money it costs a day, a
  slider and — where the spec gives one — the approval it costs. Below `grumbleBelow` (70 %) the row turns red and
  a line says residents grumble; the tax tab and the M hotkey are unchanged.
- **Funding does three things**: it scales the daily charge (a service at 50 % costs half), it shrinks coverage, and
  it moves the mood. At 0 % the spec's penalties apply: police −2, fire −1, health −3, education −3, parks −2.
- **Coverage** is scaled at the source: `runningSources` in `src/engine/utilities.ts` multiplies every plant's
  output by the Utilities level, so at 50 % a plant puts out half and the solver's existing "farthest loses it
  first" rule does the rest. Roads funding scales the road upkeep the same way.
- **The rules live in a new `src/engine/funding.ts`** (`defaultFunding`, `fundingLevel`, `fundingShare`,
  `setFundingLevel`, `fundingApprovalOf`, `fundingApproval`, `grumbling`), taking the funding record rather than the
  world so the money engine and the utility solver can share them without importing each other.
- **Every number is in `src/data/budget.json → funding`**: the 100 % default, the 0–100 range, the 70 % grumble
  line, and each service's own 0 % penalty (with `built: false` for police, fire, health, education and parks,
  whose buildings arrive in Phases 6–7 — their rows say "Not built yet" and their sliders are disabled).
- Save version **8 is unchanged**: `funding` has been in the block since P-5.1. An old save with `funding: {}` loads
  at 100 % on every service.

*Checks*: lint clean · `tsc -b` clean · **1008 unit tests / 56 files** (11 new funding cases: defaults, clamping,
junk ids, the save round trip, the charge halving and reaching zero, the panel's base/today figures, the penalty
slide, the grumble line at 69/70, and that a service with no buildings cannot grumble; 4 new `BudgetPanel` cases) ·
`npm run build` OK · **3 browser cases pass** in `tests/e2e/phase5.spec.ts` (the day close, the tax sliders, and the
funding tab: Utilities to 50 %, the grumble line, police disabled with "Not built yet", fit at 375 px). Pictures:
`docs/reviews/img/ui-funding-1440.png`, `ui-funding-375.png`, both looked at.

**P-5.2 — the four tax sliders (Freebuff, 2026-11-17, UNREVIEWED by Claude).**

- **The money stat is now a button** (and **M**) that opens the **Budget** panel; it holds the taxes tab today and
  grows the funding, loans and policies tabs in P-5.3, P-5.5 and P-5.6.
- **Four sliders** (homes, shops, offices, industry), 0–30 %, one point at a time. Each row shows the rate, the
  money that rate earns a day (read from the engine, so it can never promise a number the close won't pay), and
  what it does to approval, read from the approved tax curve (0 % +6 … 30 % −25). Over `angerAbove` (14 %) the row
  turns red and a line says residents are getting angry.
- `src/engine/budget.ts` gains `taxApproval` (the curve, interpolated and clamped), `taxAngers` and `setTaxRate`
  (rounded, clamped, stored on `world.economy.taxRates` — already saved since P-5.1).
- The panel shows whole approval points (`Math.round`) because the curve is smooth and half a point reads as noise;
  the engine keeps the exact value for P-5.4's real approval.
- Sandbox says "Free in Sandbox" per row instead of a per-day number.

*Checks*: lint clean · `tsc -b` clean · **989 unit tests / 54 files** (4 new engine cases for the curve, the
clamping and the income; 4 new `BudgetPanel` cases) · `npm run build` OK · browser cases in
`tests/e2e/phase5.spec.ts` **2 passed** (the day close, and the sliders: 5 % → 20 %, approval −14, the anger line,
fit at 375 px). Pictures: `docs/reviews/img/ui-budget-1440.png`, `ui-budget-375.png`, both looked at.

**P-5.1 — the money engine and the daily close (Freebuff, 2026-11-17, UNREVIEWED by Claude).** The city now earns and
spends money every game day:

- `src/data/budget.json` holds every number: the tax base (0.21 per resident or job per point), the four zone wealth
  multipliers (homes 1, shops 1.2, offices 1.35, industry 1.1), the approval curve, upkeep (0.05 per resident, 0.04
  per job, 0–2 per building, plants from their own card data, roads from `upkeepPerTile`), and the failure ladder
  (second warning at 10 days, approval −3, credit −1).
- `src/engine/budget.ts`: `collectTaxes`, `payUpkeep` (buildings, plants, road cells), `budgetForecast` ("growing",
  "lasts N more days", "empty") and `closeDay` — the midnight close that moves the treasury once and counts days in
  the red for the warning ladder. Sandbox (`treasury === null`) closes nothing and charges nothing.
- New cities start at the owner's **5 %** on all four sliders (`DECISIONS` 2026-11-17).
- Save **version 8**: the `budget` block gains `taxRates`, `funding`, `warning` and `warningDays`, with a 7 → 8
  migration that seeds 5 %; old saves load with the default and keep their treasury.
- The game posts "Yesterday's balance: {n}" in the feed at each midnight, and the day close is not an undoable
  command (a budget-taxes rule), so undoing never refunds a day of upkeep.

*Checks*: `npm run lint` clean · `npx tsc -b` clean · `npx vitest run` **981 passed / 53 files** (12 new in
`src/engine/budget.test.ts`) · `npm run build` OK · new browser test `tests/e2e/phase5.spec.ts` **1 passed** (a
Classic day at ×4 takes its road upkeep and posts the balance; the console stays empty).

*Known limits*: the Budget panel is P-5.7, so the numbers are only visible through the feed post today; the warning
ladder is counted but does nothing until P-5.8; service funding is an empty record until P-5.3; nothing writes a
save from the live world yet (the save bridge is still only schema + migrations, as in Phase 4).

**Phase 4 approved (owner, 2026-11-17) and committed** as `1ee456a` (54 files). The owner then asked for the one
open rule to be picked a side on, so it is settled: **a utility building runs only when a street is within one
tile of it**. It is written into `power.md`, `water.md`, `sewage.md` and `garbage.md` (new section each),
`DECISIONS.md` row 5 is amended, and the game now says it out loud — `advanceUtilityDays` reports plants that
finished without a road, the game shows a feed note (`toast.utilityNoRoad`) and the Utilities panel counts them
(`utility-waiting-road`). One new engine test covers the report and the moment a street fixes it
(**965 unit tests, all green**; lint, `tsc -b` and the build clean).

**Phase 4 built (Freebuff, 2026-11-17, UNREVIEWED by Claude)** — power, water, sewage, garbage, pollution and the
first six map layers, following the six approved specs and the owner's three rules.

*What is in the game*

1. **Data only, no numbers in code:** `src/data/power.json`, `water.json`, `sewage.json`, `garbage.json`,
   `pollution.json`, `layers.json` (every cost, MW, reach, radius and threshold from the specs), plus
   `utilityUse` in `buildings.json` (power and water per resident and per job) and `requiresUtilities: true`.
2. **The solver** (`src/engine/utilities.ts`): conductor networks by radius and power lines, capacity split
   farthest-first (the buildings furthest from a source are the ones that go short), substations, a city-wide
   sewage pool, garbage coverage (inside a facility circle **and** a road route), and the air, ground/water and
   noise grids. It caches on `revision:buildingRevision:utilityRevision:population`. 30 unit tests.
3. **Utilities never block building.** Placement, construction and payment are unaffected; a finished building
   with no power or no water stays **inactive** (no residents, no jobs) and turns active by itself when supply
   arrives. Sewage keeps its delayed consequence: −10 happiness and homes empty after 14 days
   (`BuildingRecord.noSewageDays`). One HUD counter (`utility-counter`) counts buildings missing power, water or
   sewage, with a red badge on each building and a feed note when a finished building is waiting.
4. **Power lines** are a drag tool (`POWER_LINE_TOOL`) charging by the tile, drawn as merged pylons; plants,
   towers, treatment works, landfills and the line pylons are flat own-geometry boxes (`src/render/utilityMesh.ts`).
5. **Six layers** (`src/engine/layers.ts`, `src/render/layerMesh.ts`): power, water, sewage, garbage, air
   pollution and dirty water, each with a tint, a headline number, a legend and a one-sentence explanation, opened
   with **I** or the More panel.
6. **Save version 7** with a 6 → 7 migration for `utilities`, `powerLines` and `noSewageDays`.

*Checks run (all green)*: `npm run lint` (0 problems), `npx tsc -b`, `npx vitest run` (**964 passed / 52 files,
  30 of them new in `src/engine/utilities.test.ts`**), `npm run build`, and
  `E2E_PORT=4391 npx playwright test tests/e2e/phase4.spec.ts` (**5 passed**): plant from the panel card, a
  finished house standing empty with the counter at 1, a power-line drag, the Power layer's headline and legend,
  and the counter fitting at 375 px. Pictures: `docs/reviews/img/ui-utilities-1440.png`,
  `ui-utilities-placed-1440.png`, `ui-layer-power-1440.png`, `ui-utilities-375.png`, `ui-layer-power-375.png`.

*Known gaps and doubts* (also in `docs/reviews/p-4-phase-for-claude-review.md`): no trucks or traffic (Phase 11,
  by owner rule); wind is fixed east; dirty-water sickness is a number on the layer only until Phase 6; existing
  residents are **not** evicted when a district loses power (Phase 7 owns decline); the water tower needs a road
  within one tile to serve, which a player cannot see except through the layer — worth an owner decision.

**Phase 4 specs approved (2026-11-17, Freebuff, documentation only — no game code):** the owner approved
`power.md`, `water.md`, `sewage.md`, `garbage.md`, `pollution.md` and `map-layers.md` as written, and gave three
corrections, now written into the spec text:

1. **Utilities block use, not building.** Power, water and sewage never refuse a build and never pause a
   half-built site. A finished building with no power or water sits **inactive** (no residents, jobs, tax or
   production) and activates by itself when supply arrives; one HUD counter counts buildings missing power,
   water or sewage, with a red badge on each and a feed note. Sewage keeps its delayed consequence (−10
   happiness, homes empty after 14 days). `power.md` gains §20a, `water.md` gains §20a, `sewage.md` §2 is
   rewritten, and the contradicting rows in `buildings.md` ("construction pauses", "needs power and water to
   start") and `zoning.md` (a lot waiting for power and water) are corrected with a dated owner note — owner
   text is kept, the correction is appended.
2. **Garbage is coverage-only in Phase 4** (inside a facility circle **and** a road route exists, no trucks) and
   **noise comes from roads by type and industry only**. Trucks, routing, pooling, traffic exhaust, airport and
   rail noise move to **Phase 11**; weather-driven wind moves to **Phase 15**. Every moved row is listed in the
   spec's "Moved to a later phase" table and in `docs/phases/phase-4.md`.
3. **Open questions closed** (each with a DECISIONS row): no batteries in v1 · plant table approved as written ·
   drought Tough-only · −10 happiness and 14-day emptying approved · landfill → park approved at 5,000 ◉ ·
   wind fixed east per map.

`docs/specs/README.md` shows the six as **approved (2026-11-17)** with their scope notes, and
`docs/phases/phase-4.md` now holds the owner rules, the moved-rows table and the six pieces P-4.1 … P-4.6.
**No game code changed in this session**, so there is nothing new for the Claude test queue yet; the build pieces
will each add their own row.

**Owner approvals (2026-11-17):** the owner approved **Phase 3**, asked that the P-3.6 finish work **not be
committed yet**, and instructed **"no zombie for MVP — exclude it"** (outbreak mode is out of v1; recorded in
DECISIONS and `outbreak-mode.md`). The owner also accepted the Phase 3 finish recommendations: keep each model's
own height (revisit Phase 13), keep move-only for full buildings until Phase 7, and do not pull zone thumbnails
(Phase 13) or the building inspector (Phase 8) forward. No game code changed by these decisions.

**P-3.6 — the Phase 3 finish (Freebuff, 2026-11-16, UNREVIEWED by Claude):** one realistic session was played
twice (desktop 1440 × 900 and a 375 × 780 phone) and kept as `tests/e2e/p36-hunt.spec.ts`: street → zones three rows
deep → lots start → sites finish → people move in → place a house → stretch it → undo → clock still runs. Two bugs
were found and fixed: **B-08**, open since Phase 2 — under ~820 px the top bar scrolled sideways and hid
Undo / Redo / Home, so it now wraps onto a second row with smaller type (and the approval stat gives up its space
under 480 px); and the toast, which the taller bar then covered the speed buttons with, now sits below it. Both have
browser assertions (no bar scroll, Undo / Redo / Home inside the viewport and the bar, toast below the bar). The
missing **100-step undo cap** test from the bulldoze-undo spec was added (`commands.test.ts`: 101 actions undo 100
times, the oldest falls off). The **reference comparison** is written (`docs/reviews/phase-3-vs-reference.md`):
8 rows equal, 4 below and all outside the Phase 3 specs or the Phase 13 catalogue — nothing inside the approved
zoning / buildings / bulldoze-undo specs is below. The three specs are marked **tested** in
`docs/specs/README.md`, with their later-phase parts named (utilities Phase 4, levels and decline Phase 7,
catalogue art Phase 13). Full run: **934 unit / 51 files**, lint, `tsc -b`, build clean, and the whole phase3
browser file plus the two hunt cases green. Detail: `docs/reviews/p-3.6-bug-hunt.md`,
`docs/reviews/p-3.6-for-claude-review.md`, pictures `docs/reviews/img/p36-*.png`. **Added to the Claude test
queue.** Phase 3 is finished; the next session's prompt is for **Phase 4 (power and water)** and waits for the
owner's "Approve phase 3".


**P-3.7 — model hookup slice (Freebuff, 2026-11-16, UNREVIEWED by Claude):** a hand-placed building that is **its
card's own size and floors** now draws that card's approved American Hometown model instead of the simple shape. All
twelve cards are mapped in `placedBuildings.json → cardModels` (cottage → Clapboard Family Home, townhouse → Twin
House, apartments → Stacked Flats, corner shop → Corner Diner, shopping row → Roadside Plaza, department store →
Fresh Market, studio → Main Street Office, office block → Office Park, office tower → Skyline Tower, workshop →
Machine Shop, factory → Freight Warehouse, plant → Steel Mill). A new read-only adapter (`src/render/buildingModels.ts`)
builds each model **once**, copies its LOD0 triangles into the game's merged vertex-coloured buffer and drops the
materials, so the city stays one draw call; a model drawn for a larger lot is shrunk to fit, never grown. Stretched,
winged, re-floored and grown buildings keep the parametric shape, and the panel says so in a new note line. Because
the merged buffer has no textures yet, a model appears as its **silhouette plus flat colours** (its material and
texture-average colours) — the textured look arrives with the Phase 13 atlas; LOD switching, variants and thumbnails
are Phase 13 too. Tests: **933 unit / 51 files** (+9 in `buildingModels.test.ts` for the map, the bake, the cache and
the default-size/fallback rule, +1 in `PlacePanel.test.tsx` for the note; the step-3 mesh tests now place three floors
so they keep covering the parametric fallback), browser **P-3.7 case + the whole phase3 file green**, lint, `tsc -b`
and `npm run build` clean. Pictures `docs/reviews/img/p37-model.png`, `p37-stretched.png`; notes in
`docs/reviews/p-3.7-for-claude-review.md`. **Added to the Claude test queue.** Next is **P-3.6 (phase finish)**.


**P-3.5 step 4 — wing, cut and move (Freebuff, 2026-11-16, UNREVIEWED by Claude):** the last three placed-building
gestures. **Shift+drag** a placed building outward adds a strip on the side the drag went (the distance sets how many
cells); **Ctrl+drag** inward takes a strip off the edge it moved away from. Both reuse the stretch planner and the
stretch command, so they are **one undo step** with the price difference (charging or refunding) and every placement
refusal; the opposite edge never moves, so the building stays where it stands. **Move** is a new button in the panel:
press it, click one of your own placed buildings, then click an empty spot — it keeps its card, size, floors, look and
front. Moving is free while empty or under construction and costs **25 % of its price once people have moved in**
(spec aspect 21; the number lives in `placedBuildings.json` as `moveFeePercent`). Esc or the button again puts a held
building back; a move that changes nothing is a silent no-op. **A whole building may be moved but not resized** (there
is no eviction rule for shrinking a full house), which matches the spec's own split; DECISIONS records it. Tests:
**923 unit / 50 files** (was 915/50; +7 in `placed.test.ts` for wing/cut/move money, limits, refusals and undo, +1 in
`PlacePanel.test.tsx` for the Move button), browser P-3.5 group **6 passed** including the new step-4 case
(Shift+drag wing, Ctrl+drag cut, Move pick + drop, Undo) with an empty console; lint, `tsc -b` and `npm run build`
clean. Pictures `docs/reviews/img/p35-wing.png`, `p35-moved.png`; notes in `docs/reviews/p-3.5-for-claude-review.md`
§step 4. **Added to the Claude test queue.** **P-3.5 is finished**; next is **P-3.7 (model hookup slice)**, then P-3.6
(phase finish).


**P-3.5 step 3 — stretch, floors, front and looks (Freebuff, 2026-11-16, UNREVIEWED by Claude):** the placed
building is now shapeable. **`[` / `]`** set its floors (clamped to the card, `msg.place.floorLimit` at the
limit) and the pill prices them live; **Tab** cycles the card's **looks** (a new `looks` wall/roof/accent list
per card in `placedBuildings.json`, saved as `variant`); **R** turns the **front**, which defaults to the side of
the nearest street within 4 cells, and the merged mesh now puts a **door and a step** on that face. **Stretching
an existing placed building**: with a card armed, press one of your own placed buildings and drag — the corner
nearest the press stays put, the opposite corner follows the pointer within the card's min/max, only the added
cells are checked (water, slope, a blocker), the price **difference** is charged or refunded, and one **undo**
restores the old rectangle, cells, capacity and paid amount. Stretch is refused once people have moved in
(`msg.place.stretchMoved`; spec aspect 21 silent, DECISIONS records the reason). **A real bug found by the new
browser case:** the panel showed the new floors/look/front but `commitPlacement` built its plan without them, so
the house was saved as look 0 with no front while the pill promised 1,350 — fixed by passing both from the pick
ref (the case now reads the record and fails without it). Tests: **915 unit / 50 files** (was 901/48; new
`placed.test.ts` cases for floors, front, look and every stretch rule, new `buildingMesh.test.ts` for the look
and door, new `PlacePanel.test.tsx` for the shape row), browser P-3.5 group **5 passed** including the new
step-3 case (keys, place, record, stretch, undo) with an empty console; lint, `tsc -b` and `npm run build`
clean. Pictures `docs/reviews/img/p35-placed.png`, `p35-stretched.png`, `p35-look.png`; notes and doubts in
`docs/reviews/p-3.5-for-claude-review.md`. **Added to the Claude test queue.** Next inside P-3.5: wing
(Shift+drag), cut (Ctrl+drag), Move; then P-3.7 (model hookup) and P-3.6 (phase finish).


**P-3.5 step 2 — the Buildings panel, the dragged footprint and every refusal (Freebuff, 2026-11-16, UNREVIEWED by Claude):** the four category keys (**Y / U / O / J**) now open a real **Buildings panel** instead of a "coming soon" card, with 12 cards (three per category), their price, size, floors, people and the population that unlocks them. Pick a card and a **green/red footprint follows the pointer**; drag to size it (clamped to the card's min/max, `data-price` on each card is the exact price charged) and let go to place. Every refusal from `buildings.md` §3 is in: off the map, water, a slope over 35 %, something in the way (named, with a count), a locked card, and not enough money — while **no road is a warning, not a refusal** (the site waits for its street). Placing charges once (900 for a 2×2 cottage at 6 residents × 150), one **undo** returns the money and removes the building, and a placed building is **never "wrong zone"** whatever is painted under it. **Prices were checked against the classic start of 100,000 ◉ before coding:** a cottage is 900, a corner shop 880, a workshop 720, and the top card of each ladder is 4,500–16,200, so the first buildings are comfortable and the big ones are a goal. New files: `src/engine/placed.ts`, `src/ui/PlacePanel.tsx`; `placedBuildings.json` was reworked to price **per resident or job** (`perCellFloor` × `pricePerPerson`, 150 → 70 like spec §8) with an explicit default size. **A bug found while playing:** the scene only started a drag stroke for terrain, road, zone and bulldoze tools, so a placement drag never began — `CityScene` now includes the place tool, and the drag anchor clears only when the tool changes (an earlier effect ran mid-drag and lost it). Tests: **901 unit / 48 files**, three new browser cases (place + charge + undo, refusal on the street, a locked card), full browser suite **101 passed / 12 skipped / 0 failed** before the panel work; step 3 (stretching, floors, moving) still to come.

**P-3.4b — Growth pacing tune (Freebuff, 2026-11-16, UNREVIEWED by Claude):** the owner played the default clock and the first house took far too long, so the calendar was tuned rather than the buildings. A game day is now **2 real minutes at x1** (`time.minutesPerDay` 2, slider 1–10; it was 24 with a 6–60 slider), **growth follows the clock continuously** instead of only on the day roll (a site appears as soon as a lot has road + demand, and a half-day build takes half a day), and **people arrive during the move-in day** instead of in one jump at the end. **A real bug turned up while measuring:** the remaining days were rounded to two decimals on every tick, so the small steps the clock makes rounded straight back and construction froze at 0.5 for ever — `daysLeft` and `moveInLeft` are no longer rounded. Measured in a foreground browser (3 lots, Sandbox): **x1 — site 0.5 s, finished 60.4 s, first residents 72.4 s; x4 — 0.9 s, 15.9 s, 18.9 s** (the old default was 24+ minutes for the same house). Tests: `clock.test.ts` numbers moved to the new day length and slider range, `buildings.test.ts` gains a case for people arriving mid-day (**868 unit / 46 files**, lint and `tsc -b` clean), and every Phase 3 browser case now pauses the clock first so growth cannot race the assertions (the growth cases drive it through `__terraLots.grow`). Full browser suite after the tune: **101 passed / 12 picture-only skipped / 0 failed** (7.4 min). `day-night.md` §2 records the new default; the reasoning is in DECISIONS. **Added to the Claude test queue.**

**P-3.4 — Grown buildings: construction, move-in, wrong zone and save version 5 (Freebuff, 2026-11-16, UNREVIEWED by Claude):** a waiting lot with road access and **demand** now starts construction, takes its configured days **only while the clock runs** (0.5–2 days from floors and lot size), shows a **scaffold**, then becomes **Built L1**; its residents (homes) or jobs (shops, offices, industry) move in over **one day** and only then join the population. Our own parametric art in `src/render/buildingMesh.ts` — house with a gable roof, awning shops, banded offices, chimney workshops, a red band for a **wrong-zone** building, one merged mesh keyed off `world.buildingRevision`. **Demand** is a small stand-in for Phase 7 (`demandFor`): Sandbox wants everything, Classic uses one rule per type (55 + 6 per open job for homes, climbing with residents for the rest), all numbers in `src/data/buildings.json`. **Wrong zone:** painting another type or density over a building keeps it running and marks it; painting its own zone back clears it — worked out from the zone bytes, never stored. **Save 4 → 5:** `buildingsToSave` / `applySavedBuildings` round-trip a built building (type, density, lot, level, people) and a half-built one with its remaining days; migration fills an empty list for older saves. **Bulldoze** of a grown building pays nothing, frees the cells, keeps the zone, one undo restores it and its people. **Found while playing:** a 4-cell-wide "detached house" drew wall-to-wall as a barn (houses and rows now draw at most 2 cells each way, shops 3), trees grew through new buildings (growth now cuts them), and the panel still said "Waiting lots: 8" after everything was built (it now reads "Waiting lots: n · with a building: m"). **Found by a test:** bulldozing zeroed the residents before undo could read them, so undo restored an empty building. Tests: `src/engine/buildings.test.ts` (**9**), save tests for the 4 → 5 migration, panel (**+1**), browser **+4**: real growth to construction to finish to population, wrong zone marked and cleared, bulldoze with no refund + undo, pictures. Full gate: lint, `tsc -b` and `npm run build` clean; **867 unit / 46 files**; browser **101 passed / 12 picture-only skipped / 0 failed** in 6.7 min on port 4391 (the suite builds the game first, so `npm run build` is covered). Pictures: `docs/reviews/img/p34-sites.png`, `p34-built.png`, `p34-phone.png`. Notes: `docs/reviews/p-3.4-for-claude-review.md`. **Also settled with the owner:** the zone-brush rule. Rectangle, Fill and Paint all paint the cells under a building (that is how the wrong-zone mark is made, and a Fill marks every building in the block); roads, scenery and water still stop a brush. `zoning.md` §3, §4, §17 and §21 were rewritten to that one rule, the fill refusal text no longer mentions buildings, and `zones.test.ts` has a case for it. **Added to the Claude test queue.** Next: **P-3.5** (placed buildings).

**P-3.3 — Lots: grouping, markers, road loss and 60-day idle decay (Freebuff, 2026-11-16, UNREVIEWED by Claude):** painted cells now group into **lots** of 1×1 to 4×4 along the frontage, with the shape of each lot taken from the city seed so a city always groups the same way. Every lot remembers the road cell it faces and the side it is on, shows a small standing amber marker, and is **waiting**; if that road is bulldozed the zone stays, the marker turns red, the lot is not buildable and the panel reads "Waiting lots: 0 · no road: n"; a new street beside it puts it back to waiting. Re-zoning any part of a lot re-groups the lots around that cell, so a lot never spans two types or densities, and one **Undo** restores the previous grouping. A waiting lot with no growth for **60 game days** (counted only while the clock runs) goes back to unzoned as one undo step with a toast; blocked lots keep their zone instead, so a bulldozed street never quietly deletes zoning. **Lots are not saved**: they are rebuilt from the zone bytes and the seed on load, so there is **no save version bump and no migration**. Rendering is one merged mesh of markers rebuilt only when `world.lotRevision` moves. **Found while playing:** the markers were two-pixel specks as flat diamonds (now two crossed standing panels), a new road did not clear the "no road" state because `addRoadCell` did not mark the lots stale, and the panel text used `{{double-brace}}` placeholders that this project's i18n prints literally (single braces are the format). Tests: `src/engine/lots.test.ts` (**6**), panel (**7**, +1), browser (**+5**): lots form with frontage and panel count, bulldozing the street warns and re-laying it restores, re-zone splits with undo, 59 days nothing then 60 clears with one undo, plus the picture case. Full gate: lint, `tsc -b` and `npm run build` clean; **855 unit / 45 files**; browser **97 passed / 11 picture-only skipped / 1 failed** — the heavy C-2.5 bulldoze-box case at its 30 s cap under load, and that whole group passes alone with `--workers=1` in 48 s, so a load flake, not a regression. Pictures: `docs/reviews/img/p33-lots.png`, `p33-noroad.png`, `p33-phone.png`. Notes: `docs/reviews/p-3.3-for-claude-review.md`. **Added to the Claude test queue.** Next: **P-3.4** (grown buildings, construction and population).


**P-3.2 — Zone brushes: fill, paint, brush buttons (Freebuff, 2026-11-16, UNREVIEWED by Claude):** the Zones panel now has a **Brush** row above the densities — **Rectangle**, **Fill** and **Paint** (Shift+R / Shift+F / Shift+P while the panel is open; plain R and F still tilt the camera, recorded in DECISIONS). **Fill** walks the free cells around the pointer (`enclosedBlock`) and stops at roads, buildings, scenery and water, so one click zones a whole closed block as a single undo step; land that also reaches the map edge counts as **open** and is refused ("This block is open to the map edge — close it off with roads first."), and a click on a road, building or water says "Fill starts on open ground…". **Paint** follows the pointer cell by cell, writes a cell once however often the trail crosses itself, and undoes as one stroke. **De-zone takes the same brushes**, so a block or a strip can be cleared in one go. All three brushes share one rule function (`planZoneCells`), so green/red, frontage, slope, skipping and cost cannot drift apart; the hover shows the whole block or the growing trail. **Found while playing:** a second road ring hung the picture test because `T` toggles the Roads panel (helper fixed), and the paint assertion was miscounted by one (three cells across, not two) — no product bugs this time; the fill and paint photographs came out right first time. Tests: engine **13** (+2: closed-block fill with one-undo, open-field and road-start refusals, zig-zag trail written once, trail rules per cell), panel **6** (+2: brush buttons and per-brush hint), browser **+4** (fill a 15-tile block and undo, fill refuses open land, paint a 7-cell zig-zag and undo, picture case). Full run: **848 unit / 44 files**, lint, `tsc -b` and `npm run build` clean. The full browser run gave 85 passed / 10 picture-only skipped / **9 Phase 2 cases hitting the 30 s per-test cap** while the machine was saturated (load average 49 with four headless browsers plus the editor); all 13 cases in those three groups pass alone with `--workers=1` in 2 min, so they are load flakes, not regressions. Pictures: `docs/reviews/img/p32-fill.png`, `p32-paint.png`, `p32-phone.png`. Notes: `docs/reviews/p-3.2-for-claude-review.md`. **Added to the Claude test queue.** Next: **P-3.3** (lots, waiting state, road loss, merge/split, 60-day idle decay).


**P-3.1 — Zones: data, rules, the rectangle brush and the overlay (Freebuff, 2026-11-16, UNREVIEWED by Claude):** zoning is in. **Z** opens the Zones panel with one card per type (Homes, Shops, Offices, Industry), a Low/Medium/High density row and De-zone. A drag paints a rectangle; the cells must be within **4 cells of a road frontage** (a square measure, so a block zones as deep as it is wide), not water, not over 35 % slope; cells under a road, building or scenery are skipped and the pill counts them; the density locks come from `src/data/zones.json` (offices at 1,000 residents, homes medium/high at 500/4,000); zoning is free in v1. Every stroke is **one undo step**, the pill reads "Zone: n tiles · Homes · Low", repainting the same area is a green "Already zoned", and the panel carries a line saying power and water arrive later (the `requiresUtilities` flag stays off until Phase 4). **Storage:** `TerrainWorld.zones`, one byte per cell (`(typeIndex + 1) << 4 | density`), saved as flat index/value pairs — the save field existed since version 2, so **no migration was needed**. **Overlay:** one merged, see-through mesh rebuilt only on a world change, each type its own colour plus a colour-blind pattern (dots, grid, diagonals, cross). **Two real bugs found by playing and fixed:** (1) the zone tool never started a stroke — `CityScene` starts strokes only for terrain/road/bulldoze tools, so a press panned the camera and the click path said "Nothing to zone here." behind the panel; zone tools are now in the stroke-start list, in the drop-over-panel rule and in the tile-click early return. (2) The overlay was invisible because `zoneMesh` emitted map coordinates while every other mesh is centred on the map; it now subtracts half the map. A third play-test finding was UX: painting the same zone over itself was called a refusal; it is now a green no-op with no undo step. The overlay then got **its own revision** (`world.zoneRevision`, owner request): only a zone cell changing rebuilds it, so digging, roads, trees and bulldozing leave it alone (unit case added). Tests: **new** `src/engine/zones.test.ts` (10), `src/ui/ZonePanel.test.tsx` (4) and `tests/e2e/phase3.spec.ts` (4, one picture case); full run **844 unit / 44 files**, lint, `tsc -b` and `npm run build` clean, browser **90 passed / 9 picture-only skipped**, with one heavy C-2.5 bulldoze-box case hitting the 30 s per-test cap under parallel load and the five cases of that group passing alone (43 s) — machine load, not a regression. Pictures: `docs/reviews/img/p31-zones.png`, `p31-no-road.png`, `p31-phone.png`. Notes and doubts: `docs/reviews/p-3.1-for-claude-review.md`. **Added to the Claude test queue.** Next: **P-3.2** (fill and freehand brushes, "wrong zone" re-zoning, 60-day idle decay).

Last updated before this piece: 2026-11-16 (**Phase 3 specs approved by the owner — zoning and buildings as written, with the power/water requirement behind a data flag until Phase 4; Phase 3 split into P-3.1 … P-3.6**)

**Phase 3 prepared (2026-11-16):** the owner approved `docs/specs/zoning.md` and `docs/specs/buildings.md` as written (free zoning, 60-day idle decay, 7-day wrong-zone abandonment, the 14-row level table as a starting balance, 7/14/30-day decline, 25 % move fee, 0.5–2 day construction). Because power and water are Phase 4, the utility requirement now sits behind the data flag `requiresUtilities` (**off** in Phase 3), so lots need **road access + demand only**; Phase 4 turns it on. Both specs are marked approved with closed open-questions sections, `docs/specs/README.md` and the phase file updated, and Phase 3 split into six one-session pieces (P-3.1 zone data + rectangle brush, P-3.2 the other brushes and zone rules, P-3.3 lots, P-3.4 grown buildings, P-3.5 placed buildings, P-3.6 phase finish) in `docs/phases/phase-3.md`. No game code changed.

Last updated before this piece: 2026-11-16 (**C-2.6b — the last Phase 2 piece: roundabout arms get their crosswalks, the wide-road junction offset is recorded, the four Phase 2 specs are tested, 60 fps measured on hardware, and Phase 2 reported done — by Freebuff, UNREVIEWED by Claude**)

**C-2.6b — the last Phase 2 piece (Freebuff, 2026-11-16, UNREVIEWED by Claude):** the phase is built. **(1) Roundabout arms now have their crosswalks.** `junctions.md` says "every arm except highways" and a roundabout is still a junction, so the crosswalk loop no longer skips a roundabout node: it carries that size's radius and refuses any part of a zebra band inside the ring, so each non-highway arm gets its zebra **outside** the circle, shifted with its drawn band exactly as a plain junction's is. The old case "leaves no crosswalk paint on a roundabout" was **replaced** by "paints a crosswalk on each roundabout arm, outside the ring" (paint exists at all — 0 before the fix — every paint vertex at or outside the radius, each of the four arms carrying one); checked in the running game, picture `docs/reviews/img/f26b-roundabout-crosswalks.png`. A large roundabout on short arms can show none (no room outside the ring). **(2) The wide-road junction offset is recorded, not changed.** Reproduced with four-lane × four-lane and four-lane × street (`f26b-wide-crossing.png`, `f26b-wide-street-crossing.png`): the crossing is a skewed box. Cause: a two-cell road's band covers exactly the cells it claims, which sit on one side of the graph line, so `edgePath` draws it half a cell (4 m) off the node line. The only honest fix is to recentre the band on the graph line — that moves every wide road off the cells it claims and puts asphalt over blocked cells, a road-shape decision with a save cost. Written up with pictures for the owner/Claude (`docs/reviews/f-2.6b-for-claude-review.md` §2) and in DECISIONS. **(3) The four Phase 2 specs are "tested (Phase 2 slice)"** (`docs/specs/README.md` + each status line) with the rows owned by later phases listed so nothing is silently missing: road wear (not in v1), Wrecked roads/bridges and repair (Phase 10), toll roads and per-lane painting (not in v1), **Replace / Repaint** (owner question), traffic control — signals, signs, no-left-turn, raised crossings (Phase 11), grown-building refunds and service confirms (Phase 3/6). Found while doing this: **`msg.junctions.onBridge` does not exist in code** — a junction on a bridge deck builds like any other; the spec row is now marked REVIEW and left to Phase 11. **(4) 60 fps measured on hardware:** headed Chromium on an Apple M4 (ANGLE Metal), 384 × 384 map, `?quality=high`, 1440 × 900, 22 roads forming a grid (134 edges, 100 nodes): **60 fps both while panning and still** (241 frames / 4 s, p95 18.3 ms) — the vsync cap, so at or above the bar. The app's own preview pane could not be used: a tab the agent is not looking at reports `visibilityState: "hidden"` and pauses `requestAnimationFrame`, so the sample never finishes; the owner should repeat it with the window in front. **(5) `docs/reviews/phase-2-vs-reference.md` written** with all 31 road rows: **24 equal, 1 above, 3 below, 1 different by design**; the reference column quotes the 2026-11-15 live session because cityrt.com is behind an account gate — marked "not re-tested". The three below rows are explained: roundabout variants (spec says 2 × 3, reference has 3 × 5 — owner question), Replace / Repaint (owner question, spec silent), panel extras (search box; traffic tab is Phase 11). Checks: lint, `tsc -b`, `npm run build` clean, **829 unit / 42 files**, browser suite **88 passed** with 8 picture-only cases skipped (the temporary picture and FPS specs were deleted afterwards). Notes and pictures: `docs/reviews/f-2.6b-for-claude-review.md`, `docs/reviews/img/f26b-*.png`. **Added to the Claude test queue.**

Last updated before this piece: 2026-11-16 (**F-2.6 — a bug hunt over every road tool: four bugs found and fixed, the missing refused-steep-road browser case added, and the live reference re-run blocked by the reference's account gate — by Freebuff, UNREVIEWED by Claude**)

**F-2.6 — the bug hunt (Freebuff, 2026-11-16, UNREVIEWED by Claude):** played every road tool end to end in the running game at 1440 × 900 (Sandbox and Classic: starting road, hover, Straight L, Free, Arc, Pencil, the height profiles, a crossing, a large roundabout with the fountain, a bridge, a viaduct, bulldoze click and box, the > 10 confirm bar, Cancel, undo) with the console watched and empty. **Four real bugs, each fixed with a test:** **(1) the steep override (Shift+V) did nothing on the default "follow ground" profile** — the flag rode on the height design, which is `null` for follow, so the type's own limit still applied; `RoadPlanOptions` now carries `steepOverride` and `planBetween` accepts it from the drag's own options (new browser case: a 13.75 % street refused, the same drag built after Shift+V). **(2) Street lamps stood on a large roundabout's carriageway and island** — the exclusion measured a fixed 9 m from the junction centre, smaller than the 28 m ring; a roundabout's own radius is used now (unit case added). **(3) The Bulldoze panel still read "Point at a building…" / "Click a building…"** although the tool bulldozes roads and drag boxes; both English strings were rewritten. **(4) The toast and the "remove 12 road tiles?" bar covered the tool panel and its buttons** — both now sit at the top centre under the HUD (`styles.css`), checked in fresh pictures. **Checked and left alone:** no crosswalk paint on a roundabout arm is deliberate and tested; no turning bulb at a dead end is the owner's 2026-11-16 decision; the junction-asphalt offset with a two-cell road is road-shape geometry for C-2.6b; a browser save/reload case cannot exist yet (no save UI wired; the unit round trip covers it). **Not verified:** the 60 fps bar (headless Chromium renders in software — 3 fps there means nothing), and the **live side-by-side against cityrt.com**, which now sits behind an account / anti-bot gate; a 2026-11-16 re-check section was added to `docs/reviews/phase-2-roads-vs-cityrt-live.md` instead. **Tooling finding:** `playwright.config.ts` reuses an existing `vite preview`, so a server left by an earlier session served an old build and produced a false 18-test failure at the start of the session; stop the stale server before trusting a red run. Checks: lint, `tsc -b` and `npm run build` clean, **829 unit / 42 files**, browser **87 passed / 8 picture-only skipped**, with the heavy > 10-tile bulldoze case hitting the 30 s cap under parallel load and passing alone in 14.8 s. Notes and pictures: `docs/reviews/f-2.6-bug-hunt.md`, `docs/reviews/img/f26-*.png`.

Last updated: 2026-11-16 (**C-2.6 — every new city starts with a road from a map-edge entrance, and a road away from the network warns "Not linked to the city yet" but still builds — by Freebuff, UNREVIEWED by Claude**; before that: the pads at the sides of road ends removed — an end is now the road's own width, closed by a kerb — owner request 2026-11-16, by Freebuff, UNREVIEWED by Claude**; before that: **the one-side-black kerb fixed and the end pads centred on the drawn asphalt — owner report 2026-11-16, by Freebuff, UNREVIEWED by Claude**; before that: **road end heads — dead ends now open into a kerbed, stone-paved pad that flares out from the road, from the owner's 2026-11-16 picture — by Freebuff, UNREVIEWED by Claude**; before that: **F-2.5 road look — lamps, kerbs, lane paint, far-zoom edge line, turning-circle bulb, surface picker, "Undone: Road" — by Freebuff, UNREVIEWED by Claude, plus the owner's turning-circle report fixed**; before that: C-2.5 bulldozing roads with a drag box, roundabout refunds and turning-circle geometry; before that: crosswalk stripes placed at the junction asphalt, owner report, by Freebuff, UNREVIEWED by Claude; before that: bridges colliding fixed, by Freebuff, UNREVIEWED by Claude; before that: F-2.4 bridge shapes, pier caps and portal hoods; before that: C-2.4 bridges, viaducts and tunnels; before that: F-2.3 roundabout tool and crosswalks; before that: bulldozing a road tile)

**C-2.6 — the starting road and the city link (Freebuff, 2026-11-16, UNREVIEWED by Claude):** a new city now opens **linked**. Each map has **one road entrance** in `maps.json` (`{kind: "road", labelKey: "map.edge.countryRoad"}`, on the edge nearest `startHint` — the owner's answer to the open Q5 question, recorded in `docs/DECISIONS.md`), and `addStartingRoad` builds **one ordinary street** from it to the start cell as the world is made: free, not an undo step, claiming its cells, cutting the trees under it, bulldozable and saved like any road (a reload does not add a second one). If a cliff or a sea wider than any bridge separates that entrance from the start (tea-slopes, twin-lakes, coral-bay), the road comes in on the nearest edge that can reach the start; the named entrance is tried first. **"Linked" is read from the live graph, never stored**: `linkedEdgeIds` walks the edges from any road whose node stands on the map's outer ring, through junctions and roundabouts; bulldozing the only link unlinks the rest on the next look, and a loaded save answers as the city it came from. The road pill adds **`msg.roads.notLinked`** ("Not linked to the city yet") beside length and price while hovering and dragging — a warning only, the road still builds and pays. **Play-test found one thing and it was fixed:** hovering the cell *beside* a linked road used to warn, though a road started there snaps into it; before a drag the pill now looks one cell around the pointer, and while dragging it uses the plan's own tiles. Its second round found that the starting road broke the older browser cases (they assume an empty city), so `startCity` now clears the starting road unless a case asks to keep it. Tests: **new** `src/engine/cityLink.test.ts` (10 cases: every map × size has a linked starting road that reaches the start cell and claims its cells; it costs nothing; it is not an undo step; it reloads linked without a second one; a far road warns and builds; joining clears it; a branch is linked through the node; bulldozing the only link unlinks the rest; a roundabout keeps the link; the beside-hover case) and **3 browser cases** in `tests/e2e/phase2.spec.ts` (`C-2.6`), with `tests/e2e/helpers.ts` now counting only roads the player drew. **No save version change** (the starting road is an ordinary edge). Full run: `npx vitest run` **829 unit / 42 files**, `tsc -b`, lint and `npm run build` clean, `E2E_PORT=4391 npx playwright test phase2 -g "C-2.6"` **3 passed**. **Played in the running game** (Sandbox and Classic, 1440 px and 375 px, green-valley + twin-lakes): `docs/reviews/img/c26-start-road.png`, `c26-warning.png`, `c26-built-far.png`, `c26-joined.png`, `c26-twin-lakes.png`, `c26-phone.png`. Notes and doubts for Claude: `docs/reviews/c-2.6-for-claude-review.md`.

**Road-end pads removed (owner request 2026-11-16, Freebuff, UNREVIEWED by Claude; "the additional side pads around the ends make the road seem unusual"):** the turning head is gone — no flare, no stone apron, nothing wider than the road. A free end is now **closed by a kerb across the road itself**: a strip of the same kerb (width, height and `look.kerb.color`), a face down to the grass 2 cm above the drawn ground, and no dark line (it read as a black bar). The side kerbs already run to the end of the drawn band, so the pair meets the cap at the corners. The cap follows the ground under its own points, or the deck of a level/graded road, so it cannot float; joining another road removes it (it is only drawn where a node has one arm). **Deleted, not hidden:** `turningHeadOutline` and its exports in `src/render/roadLook.ts`, the head loop in `src/render/roadMesh.ts`, and `turning.headLengthMeters / noseMeters` plus `look.turningLook` in `src/data/roads.json`. The **C-2.5 rule is untouched**: `turningCircles` still gives every dead end its U-turn radius (nothing visual uses it). Tests: **2 new** in `src/render/roadMesh.test.ts` — a free end has a kerb across it that spans the road edge to edge and **nothing at an end is wider than the road** (this is the one that fails with the pads), and every cap face stops 2 cm above the drawn ground on a hillside — and the head/bulb/apron/pad-centring cases were removed with the feature. Full run: **819 unit / 41 files**, `tsc -b`, lint and `npm run build` clean. **Played in the running game** (Sandbox, High, 1440 px, street and four-lane boulevard, both ends): `docs/reviews/img/road-end-cap-hill.png`, `road-end-cap-wide.png`, `road-end-cap-overview.png`. Notes: `docs/reviews/owner-report-2026-11-16-plain-road-ends.md`.

**Kerb cream on one side, black on the other, and the pads off-centre (owner report 2026-11-16, Freebuff, UNREVIEWED by Claude; owner screenshot of a street with a cream kerb on one edge only):** two real faults. **(1) The kerb on one side was wound backwards.** The road is one merged mesh drawn with `THREE.DoubleSide`, and three.js flips a back-facing triangle's normal in the shader, so the far-side kerb was lit as a face pointing **down** — no sun, so it read black, and with the cream kerb gone the dark edge line under it was all that showed. Both kerb tops and both kerb walls were pushed with one fixed index order. Now a new `facingTriangle(a, b, c, nx, ny, nz)` helper winds every such strip to the way it should face (up for a kerb top, the inward normal for its wall), and zero-area triangles (the rings of a pad meet at the back of its flare) are dropped instead of pushed with a meaningless winding. The pad's own kerb ring and inner wall use it too. **(2) The end pads were built on the graph's centre line**, but a two-cell road's asphalt is drawn from `edgePath`, half a cell (4 m) to one side — so a boulevard's pad stuck out on one side and barely covered the other. The pad now takes its centre and direction from `edgePath`, the same line the band is drawn along, so the two can never disagree; a one-cell road is unchanged. Tests: **2 new** cases in `src/render/roadMesh.test.ts` (every kerb-top triangle faces up and both sides of the road are kerb-coloured; a four-lane pad's front kerb is even either side of `edgePath`'s end and reaches exactly its radius) — **both fail on the old code, verified by reverting the fix** (`up = -0.8` on the far kerb; `8` against `14.5` for the pad's centre). Full run: **822 unit / 41 files**, `tsc -b`, lint and `npm run build` clean. Browser `phase2`: with the default parallel workers the five C-2.5 **bulldoze drag box** cases hit the 30 s per-test timeout on this machine (the heaviest group, a full city each); all five pass with `--workers=1` (1.5 min) and the rest of the suite passed — no assertion failures, so it is machine load. **Played in the running game** (Sandbox, High, 1440 px, the owner's shallow angle): `docs/reviews/img/kerb-both-sides.png` (cream kerb on both edges), `pad-centred.png`, `kerb-pad-wide.png`. Notes: `docs/reviews/owner-report-2026-11-16-kerb-one-side-dark.md`.

**Road end heads (owner report 2026-11-16, Freebuff, UNREVIEWED by Claude; owner sent a reference street whose road ends in a wide kerbed pad):** a dead end no longer stops as a plain asphalt disc. It opens into a **head** that flares out from the road's own half width over `turning.headLengthMeters` (6 m, **PROPOSED**), runs straight on for `turning.noseMeters` (4.5 m, **PROPOSED**) and closes with a **square front** (owner asked for square corners, 2026-11-16), with a **stone-paving apron** inside the kerb (`look.turningLook.pavingWidthMeters` 1.5 m, `pavingColor` pulled over the road's colour by `pavingMix` 0.6), a dark edge line where the asphalt meets the apron, and a kerb with a top band, an inner wall (High only) and a face down to the grass. The outline is **anchored to the road's width** (`turningHeadOutline` in `src/render/roadLook.ts`), so it can never cross or close the road, and its flare is clamped to the road's own length so two heads on a very short road cannot meet. It still comes from `turningCircles` (nothing stored) and still follows the ground under its own points or the deck height of a level road, so the hillside fix holds. Merged into the one road mesh: no new draw call, no per-frame work, no rule, price or save change. Tests: **1 new** case in `src/render/roadLook.test.ts` (flares from the road's 4 m half width to the head radius, rounds off 6.5 m past the end, reaches only `headLengthMeters` back, follows the road's direction) and **1 new** in `src/render/roadMesh.test.ts` (asphalt widens past 4 m, the apron colour is drawn, the kerb wraps round the nose and **none** of it crosses the road behind the end); the two old bulb cases were renamed and kept. Full run: **820 unit / 41 files**, browser `phase2` **56 passed / 6 picture-only skipped**, lint, `tsc -b` and `npm run build` clean, no console errors. **Played in the running game** (Sandbox, High, a real mouse drag, both ends): `docs/reviews/img/road-end-head.png`, `road-end-head-wide.png`. Notes and doubts: `docs/reviews/owner-report-2026-11-16-road-end-head.md` (round nose vs the picture's square pad; how much of the width is apron rather than asphalt).

**F-2.5 — the road's own look (Freebuff, 2026-11-16, UNREVIEWED by Claude):** the road now has its furniture, all of it read from `src/data/roads.json` `look`: **street lamps** every 24 m on both sides (a post, an arm over the asphalt and a head), **kerbs** on both drawn edges with a small wall facing the road, **lane paint** from each type's own data (edge lines, one dashed line per pair of lanes, a solid median band on a boulevard, a footpath band where the type asks for a sidewalk, parking-bay ticks, no paint on a walking street), a dark **far-zoom edge line**, and the **turning-circle bulb** at every dead end. Paint stops short of a junction box, no lamp stands over water, in a junction/roundabout or on a bridge, and **`?quality=low`** leaves off the lamp arms and heads, the kerb walls and the bay ticks. The road panel's settings row gets a **Surface** row (Asphalt, Setts, Brick, Cobbles, Gravel, Dirt): a surface only **tints** the type's own colour (cosmetic, no price) and applies to roads drawn after the pick; **Repaint of an existing road is not built** (open question, review §6). Ctrl+Z now says **"Undone: Road"** (`toast.undone`). All in one merged mesh — no new draw calls, no per-frame work. Tests: **14 new** unit cases in `src/render/roadLook.test.ts`, **9 new** in `src/render/roadMesh.test.ts`, one each in `RoadPanel.test.tsx` and `commands.test.ts`, **3 new** browser cases (pick Brick → the edge carries `brick` → undo says "Undone: Road"; Gravel then Asphalt → next road plain; the picker fits at 375 px). Full run before the bulb fix: **816 unit / 41 files**, browser 84 passed / 7 picture-only skipped, lint, `tsc -b` and build clean. Notes and doubts: `docs/reviews/f-2.5-for-claude-review.md`; pictures `docs/reviews/img/f25-*.png`.

**Owner report 2026-11-16 — "circles at start and end of the road" (fixed after F-2.5, by Freebuff, UNREVIEWED by Claude):** the circles are the spec's turning-circle bulbs (owner decision 2026-11-15: every dead end gets one), not a stray mesh; both ends of a new road get one because both are dead ends. Two look faults were real: the bulb was one flat disc at the **highest ground under it**, so on a hillside its downhill half hung in the air, and its rim was flat paint raised by the kerb height with **no wall**, so it read as a ring standing on the asphalt. The bulb now follows the **ground under each of its own points** the way the band does (or sits at the deck height of a level / constant-grade road), with a kerb ring, an inner kerb wall on High and an outer face down to the grass. Test: **1 new** unit case (a dead end on a 6 % hillside — every asphalt point is within the cap lift of the ground below it; it fails with the old max-ground disc). Full run after the fix: **818 unit / 41 files**, lint, `tsc -b` and `npm run build` clean. **Played in the running game** (Sandbox, high quality, a 6 % hillside): `docs/reviews/img/f25-bulb-hillside.png`, `f25-bulb-hillside-wide.png` — the bulb now lies on the slope with a kerb edge and no gap underneath. The report and the doubts are in `docs/reviews/owner-report-2026-11-16-turning-circle-bulbs.md`. The bulb's 2.5 m extra radius is still **PROPOSED** and is one line in `roads.json` if the owner wants it tighter.

**C-2.5 — Bulldoze a drag box, roundabout refunds, turning circles (Freebuff, 2026-11-16, UNREVIEWED by Claude):** the Bulldoze tool (B) now takes a **drag box** over many road tiles: pressing and dragging draws a tile-snapped box, **green** when the whole box may go and **red with the reason** when not, and the pill reads "4 road tiles · Refund ◉ 236" (count only in Sandbox). Releasing removes **every road tile in the box in one edit, one refund and one undo**; a plain click is still one tile, and Esc or a right-click drops a pending box. The refund rule is the road's own, worked out by the engine (`refundAmount`): **100 % the same game day, 50 % later, nothing in Sandbox**. A box that contains a **building or scenery is refused as a whole** (`msg.place.blocked`) rather than skipping the house and leaving a hole, and a box over **more than 10 road tiles asks once** with a bar in the panel ("Remove 12 road tiles? ◉ 1,236 comes back", Remove / Cancel; spec aspect 2). **A roundabout's own price now comes back through the bulldozer**: a box or click on its centre tile removes the record and refunds `builtCost` with the same-day rule in the same undo step, the pill says "Roundabout" and the toast "Roundabout removed · ◉ 4,000 back". **Turning-circle geometry:** the new `turningCircles(world)` returns every dead-end node (exactly one edge) with radius = the road's half width + `turning.extraRadiusMeters` (2.5 m, **PROPOSED**), derived from the live graph so a cut can never leave a floating circle and a removed end takes its circle with it; F-2.5 draws the bulb. **A real bug found while playing:** the first build cut every arm over a roundabout's centre, leaving the picture looking like a plain crossing but the graph with **four loose road ends**; now the centre cell is not cut, so only the roundabout goes and the arms stay joined (guarded by a unit case and a browser case). Tests: **8 new unit** cases in `src/engine/roadBulldoze.test.ts` (16 in the file: box one-edit/one-undo, 2 × 2 box, refused box over a house, red box off-road, same-day / later-day / Sandbox refunds, roundabout through box and click with the arms kept, box preview both colours, turning circles) and **6 browser** cases in `tests/e2e/phase2.spec.ts` (4-tile box removed in one step + one undo, > 10 asking first with Cancel and Remove, red empty box, Esc, roundabout removed with its price, and the C-2.5a single-tile case whose stale bridge assertion was corrected). Full run: **792 unit / 40 files**, **81 browser passed (7 picture-only skipped)**, lint, `tsc -b` and `npm run build` clean, no console errors. **Played in the running game** over a junction, a small roundabout and a bridge: `docs/reviews/img/c25-box-junction.png`, `c25-roundabout-gone.png`, `c25-box-bridge.png`. Known limits: the box's green paint is hidden under a raised bridge deck (only the pill shows there), and a toast can sit behind the Bulldoze panel (pre-existing). **Open question for the owner:** **Replace / Repaint is absent from the approved bulldoze spec**, so it was not built or guessed — a box that cuts part of another road type simply removes that part; the question is written in `docs/reviews/c-2.5-for-claude-review.md` §6. Notes: `docs/reviews/c-2.5-for-claude-review.md`. **Added to the Claude test queue.** Next: **F-2.5** (street lamps, kerbs, lane markings, far-zoom road colour, the turning-circle bulb, "Undone: road" wording, surface picker).

Last updated before this piece: 2026-11-16 (**crosswalk stripes placed at the junction asphalt, owner report, by Freebuff, UNREVIEWED by Claude**; before that: bridges colliding fixed; before that: F-2.4 bridge shapes; before that: C-2.4 bridges, viaducts and tunnels; before that: F-2.3 roundabout tool and crosswalks; before that: bulldozing a road tile)

**Crosswalk stripes off the junction (owner report 2026-11-16, Freebuff, UNREVIEWED by Claude; owner screenshot of a wide crossing, a T and a curved join):** the zebra bands were measured from the **node line** ("half the widest road" plus a gap), but a two-cell road's drawn band sits **half a cell to one side** of that line, so its asphalt reaches 4 m further on one side than the other — one walk landed **inside** the crossing and the opposite one floated 4 m out. At a **curved** join the band used the straight line to the far end, so it was tilted by the tangent/chord angle. Now every walk begins past the **drawn band of every other arm** (its `edgePath` centre line and half width, sampled across the arm's full width) plus `crosswalk.startMeters`, and follows the **tangent at the node** (`endDirection`). Paint only: junction rules, prices and saves are untouched. Tests: **2 new unit** cases in `src/render/roundaboutMesh.test.ts` (every paint vertex is off every other arm's asphalt on a wide crossing; every bar on a curved arm is square to the radius at the node) — both fail with the old code — **784 unit / 40 files**, lint and `tsc -b` clean. **Played in the running game** (Sandbox, high quality, four-lane crossed by a street and by a second four-lane): `docs/reviews/img/crosswalk-wide.png`, `crosswalk-wide-close.png`, `crosswalk-wide-wide.png`; the temporary picture spec was deleted afterwards. Doubt for the owner: the junction's asphalt is itself offset when a two-cell road meets it (the F-2.2 band shift), so the four walks frame an offset rectangle — moving the asphalt is a road-shape change and is not part of this fix. Notes: `docs/reviews/crosswalk-placement-fix.md`.

**Bridges colliding (owner report 2026-11-16, Freebuff, UNREVIEWED by Claude; owner screenshot of two bridges crossing with their decks and railings cut through each other):** cause was the C-2.4 check, which refused two structures only when their decks were within **1 m** — a second bridge held **1 m to 6 m** above the first was allowed to build, and its deck, fascia and railing ran through the lower one. It also only compared the two straight centre lines, so an **L corner** landing on another bridge (and an L's arc piece, which skips the check) got through. Now **any deck may cross another only when the surfaces are at least 6 m apart** (`STRUCTURE_DECK_CLEARANCE`, the larger clearance in `structures.json`): 0.5–6 m apart refuses with the new `msg.structures.bridgeClearance` ("Two decks need {metres} m between them to cross. Raise one of them, or leave a gap."), under 0.5 m keeps `msg.structures.sameLevel`. The check runs on the **cells the road claims** (`deckConflict`), so straight, L, arc and pencil drags all follow it, and it runs again on the bridge-replacement path (dragging along a bridge to raise it). A **join** at another structure's end is not a collision, so a bridge still grows from a bridge's end. Tests: **5 new unit** cases in `src/engine/structures.test.ts` (a deck 1.5 m above another refused, a deck 8.5 m above allowed, an L corner landing on a bridge refused, growing from a bridge's end still allowed, raising a bridge into the one above refused). Full run: **782 unit**, lint, `tsc -b` clean; the phase 2 browser suite passes except one **C-2.5a bulldoze test that belongs to another session's in-progress work** (it asserts two bridge edges after bulldozing a plain street). **Played in the running game** (Sandbox, Green Valley, pond + two bridges with Height = Level): the second bridge hovered **red with the reason** in the pill and the live line, and nothing was built; picture `docs/reviews/img/bridge-clearance-refused.png`. Notes: `docs/reviews/bridge-collision-fix.md`. **A city that already has colliding bridges keeps them** — bulldoze one tile and redraw. **Next: unchanged (F-2.4 follow-ups).**

Last updated before this fix: 2026-11-16 (**"circle at the end of a road" fixed, owner report, by Freebuff, UNREVIEWED by Claude**; before that: wide-road hover frame centred, owner report, by Freebuff, UNREVIEWED by Claude**; before that: F-2.4 bridge shapes, pier caps and portal hoods, by Freebuff, UNREVIEWED by Claude**; before that: **C-2.4 bridges, viaducts and tunnels, by Freebuff, UNREVIEWED by Claude**; before that: F-2.3 roundabout tool, popover, island models and crosswalk paint; before that: bulldozing a road tile)

**"Why is there a circle at the end of the road" (Freebuff, 2026-11-16, UNREVIEWED by Claude; owner report):** a straight drag that ends one cell off its line becomes an L, and the L rounds its corner with a radius cut to fit the short leg. When that leg was only one cell long the radius fell to the road's own width or less, so a **four-lane road curled through an 8 m arc** at its end: the asphalt wrapped round itself and read as a circle or blob (the same shape shows on a wide road bent at a right angle in a small space). Fixed in two places. **Rules (`src/engine/roads.ts`, `planLegs`):** a corner whose radius is smaller than the road is wide is not a bend — the two legs now run straight into the corner and the join patch fills it square, the way a corner that lands on another road already behaves. Corners with room keep their rounded arc, unchanged. **Art (`src/render/roadMesh.ts`):** the join patch was a disc of the road's half width, which stuck out past a bend; it is now the **outline of the roads' own drawn end corners** (convex hull), so it can never reach beyond the asphalt. Tests: **2 new unit** cases in `src/engine/roads.test.ts` (a one-cell final leg on a four-lane builds two straight legs and no curve; a corner with room still rounds with one curved edge). Picture in the running game: `docs/reviews/img/road-corner-fixed.png` — the end is now a crisp square corner with no bulge. Full run: **782 unit / 40 files**, lint, `tsc -b` and `npm run build` clean. Browser: 47 passed, 6 skipped, **1 failing — `C-2.5a bulldozing a road tile`, which now asserts a road split leaves 2 *bridge* edges**; that check is not this change (a split road has no structure) and another session is editing that area, so it is left alone and reported. **Note for the next session:** a second session was working in this folder at the same time (untracked `zz*` scratch files under `src/`, `tests/e2e/` and `docs/reviews/img/`, plus edits to `roads.ts`, `GameScreen.tsx`, `RoadPanel.tsx`, `CityScene.tsx`). Check `git status` before committing. **Next: C-2.5.**

**Wide-road hover frame centred (Freebuff, 2026-11-16, UNREVIEWED by Claude; owner report: "the green section shown is not centered ... in 1x1 roads the green is always center"):** a two-cell road can only claim whole cells, so its green 2 x 2 square always lands with the cursor on one corner of it, and beside a grid drawn around the cursor cell it read as off-centre. The outline the road tool draws now follows the **footprint** instead of the cursor cell: it is the marker grown by **one cell on every side**, so a one-cell road sits in the middle of a **3 x 3** and a two-cell road in the middle of a **4 x 4**. The frame is centred on the same corner as the marker, at any block, and it clamps on the map edge without flipping. **No placement rule changed** — the green cells, the block snapping, the press and the price are exactly as before; only the faint outline moved. Helper and tests: `src/render/previewFrame.ts` with **5 unit** cases (3 x 3 for one cell, 4 x 4 for two, symmetric about the block wherever it sits, clamped at both map edges, nothing without a footprint); `CityScene.showLocalGrid` now takes the footprint. Picture case `REVIEW_SHOTS=1 ... -g "hover frame"`. Full run: **775 unit / 40 files**, **46 browser** (6 REVIEW_SHOTS-only skipped), lint, `tsc -b` and `npm run build` clean. Pictures: `docs/reviews/img/hover-1x1.png`, `hover-2x2.png` — both read as centred. Also removed two untracked scratch leftovers from earlier sessions (`tests/e2e/zzbridge.spec.ts`, which was failing lint, and `src/engine/zzscrat.ch.test.ts` with `docs/reviews/img/zz-pond.png`). **Next: C-2.5.**

**F-2.4 — bridge shapes, pillar caps and tunnel portal hoods (Freebuff, 2026-11-16, UNREVIEWED by Claude):** the look that goes with C-2.4, no rule touched. A bridge's **shape now follows its span**, read from the same helper the planner uses so the art can never disagree with the pill: **beam** up to 64 m (deck, fascia and railings), **arch** up to 128 m (two ribs springing from the water at the banks, rising to just under the deck at midspan and carrying it on posts every 16 m) and **cable-stayed** up to 256 m (two 18 m pylons a third and two thirds along, with cables every 12 m fanning down to the deck). Every deck also gets a **fascia beam** under both edges, so it reads as a slab rather than a ribbon. A **viaduct pier** keeps its shaft and gains a wider **cap** under the deck and a wider **footing** at the ground. A **tunnel portal** keeps its frame and gains a **dark mouth face** and two **wing walls** splaying to the ground, so it looks like an entrance instead of a gate standing on grass. **A real C-2.4 bug turned up while checking the pictures:** a two-cell road's drawn band sits half a cell to the side of its line, and the renderer decided "is this a bridge" from the cell under the line — so a **boulevard bridge over a river was drawn following the ground**, with no level deck. The renderer now looks across the road's whole width; guarded by a new look test that fails with the old check. Tests: **6 new look** cases in `src/render/structureMesh.test.ts` (12 in the file: fascia and no pylon on a beam span, arch ribs above the water, two towers with cables reaching the deck, pier cap and footing, portal mouth and wing walls, the two-cell deck fix). Full run: **770 unit**, browser C-2.4 cases still pass, lint, `tsc -b` and `npm run build` clean. Pictures: `docs/reviews/img/f24-arch-bridge.png`, `f24-pillar.png`, `f24-portal.png`. **No in-game picture of the cable shape** — the picture harness digs water that the terrain does not paint, so that shot showed a bridge over grass; the cable geometry is covered by the look test and should be checked on a map with a wide river. Notes and doubts: `docs/reviews/f-2.4-for-claude-review.md`. **Next: C-2.5** (the bulldozer over many tiles, turning circles at dead ends, a roundabout's own price through the bulldozer).

**C-2.4 — bridges, viaducts and tunnels (Freebuff, 2026-11-16, UNREVIEWED by Claude):** a road no longer has to stop at a river. **Dragging a street across water builds a bridge**: the deck sits at the highest water level under it plus **6 m**, the deck is level with **24 m ramps** down to both banks, it carries a low **railing** on both edges, and the **water tiles cost × 3** while the dry ones cost as usual. The style follows the span from data: **beam** up to 64 m, **arch** up to 128 m (1,000 residents), **cable-stayed** up to 256 m (10,000 residents) — today all three draw the same deck and railing, and their own shapes are the next piece. A span longer than the road type allows is refused with `msg.roads.spanTooLong`. **Hovering water** shows the bridge and its price before the first click ("Beam bridge · ◉ 176 · drag to draw") in green, or red with the reason when it cannot be paid — the engine prices it, the panel only shows the number. **A road held above the ground** (level, one step or more) becomes a **viaduct** standing on concrete **piers every 24 m**; **a road held below the ground** becomes a **tunnel** with a **portal frame** at each end and its deck rising back to the surface over the last 24 m, so the entrance is visible. Roads that merely pass over or under each other **make no junction**, two structures at the same height are refused with `msg.structures.sameLevel`, a road may build through cells only a structure claims, and **dragging along a bridge replaces it** in one undo step, keeping the road type and paying only the difference. Refusals come from `src/data/structures.json` through `src/engine/structures.ts`: viaduct clearance under 5 m over a road below, over 40 m high, a pier on a building, a pier in water deeper than 20 m, no room to ramp down, a tunnel under water (`msg.structures.tunnelWater`), deeper than 40 m or longer than 1 km, and a portal on ground steeper than 35 %. **Save version 3 → 4**: an edge gains `structure` (null for a plain road) and a version-3 save still loads (migration and round-trip tests). Tests: **20 unit** cases in the new `src/engine/structures.test.ts`, **6 look** cases in the new `src/render/structureMesh.test.ts` (deck height and railing over the water, piers down to the river bed, a bridge whose lake drained, viaduct piers spread along the road, portal frames, tunnel mouths rising to the surface), and **3 browser** cases (water hover green + drag + undo, red when unaffordable, viaduct and tunnel with undo). Full run: **764 unit**, **76 browser** (4 REVIEW_SHOTS-only skipped), lint, `tsc -b` and `npm run build` clean, no console errors. **Played in the running game** and pictured: `docs/reviews/img/c24-bridge.png`, `c24-viaduct.png`, `c24-tunnel.png`; checking the pictures found a real art fault — the tunnel entrances were two frames standing on the grass with nothing joining them to the road, so the deck now rises to the surface at each mouth (guarded by a new look test). Notes and doubts: `docs/reviews/c-2.4-for-claude-review.md`. **Next: F-2.4** (real arch and cable bridge shapes, beam fascia, viaduct pier caps, tunnel portal hoods, structure names in the pill).

**F-2.3 — roundabout tool, popover, island models and crosswalk paint (Freebuff, 2026-11-15, UNREVIEWED by Claude):** the road panel has a **Roundabout** tile in its own Junctions group (our own ring glyph, "from ◉ 4,000", a Free tag in Sandbox and the lock label when both sizes are locked); arming it puts the road type away. The **placement preview** (owner rule) follows the pointer: the roundabout's footprint is drawn tile-snapped, **green** when the engine's plan is allowed and **red with the reason** when not (off a junction: one red tile, "Point at a junction where three or more roads meet"). **Clicking a junction opens a popover** with the two sizes (radius, cost, residents needed, locked ones dimmed and unpickable), the three islands, the price on the Build button and the refusal reason when it cannot go; an **existing roundabout shows one Remove button with the refund** (click it again, owner rule). Every number comes from `planRoundabout` / `roundaboutHover` in `src/engine/junctions.ts` — the panel copies, it never re-derives. **The look:** a carriageway **ring** in the colour of the roads that meet there with arms that stop at its edge, and a **grass, tree or fountain island** (our own low-poly shapes: trunk + faceted crown, stone rim + water + jet), plus **crosswalk paint on every non-highway arm** from `junctions.json` (a zebra whose bars run with the traffic, spread across that arm's asphalt, starting just outside the junction square: `startMeters`, `depthMeters`, `barMeters`, `barGapMeters`, `color`). Two real bugs found while playing: the mesh never rebuilt after a roundabout was built or removed (junction records did not bump the road version — now `markChanged()`), and the island was hidden because each arm's band ran straight across it (arms are now trimmed at the ring). The popover also now re-fits itself when the window is resized, found by the 375 px test. Tests: **6 unit** hover cases (`src/engine/roundaboutTool.test.ts`), **4 look** cases (`src/render/roundaboutMesh.test.ts`), **6 popover** cases (`src/ui/RoundaboutPopover.test.tsx`) and **5 browser** cases (green and red hover, build large + fountain with undo, locked size and Esc, removal with refund, 375 px re-fit). Full run: **728 unit**, **71 browser** (4 review-only skipped), lint, `tsc -b` and build clean, no console errors. **Played in the live game:** all three islands built and removed, arms trimmed, crosswalks painted (pictures in `docs/reviews/img/f23-*.png`). Notes and doubts: `docs/reviews/f-2.3-for-claude-review.md`. **Adversarial play-test (owner asked, same day):** a second pass tried the awkward paths and found three real problems, all fixed with tests — a road could **start inside a roundabout island** and cut across it (now refused with `msg.junctions.insideRoundabout`), at **375 px the road panel covered the whole map** so the tool could not be used (the panel now folds its type list away when the tool is armed on a narrow screen), and an open card **stayed open after clicking empty ground** (it now closes). Four bugs in all: a road could start inside the island, the panel hid the map at 375 px, the card lingered after an empty click, and a large roundabout could bury a parallel road inside its circle (now `msg.junctions.roundaboutOverRoad`). What behaved: a junction near the screen corner, the Esc order, highway and steep refusals, a three-arm T, bulldozing an arm, and the undo/redo chain. Still open: there is no save/load button yet to play a reload. Full write-up: `docs/reviews/f-2.3-playtest.md`. **Owner's screenshot, same day:** some white crosswalk stripes went missing on a four-lane road crossing a street. Cause: each arm's bars were laid across the whole road and measured only that arm's own width, so on the wider road they fell outside the asphalt, and a narrow street's walk started in the middle of the wide road. The zebra is now bars along the traffic, spread across the arm, each walk starting at the junction square (widest road there). Guard test: "keeps every crosswalk bar on its own arm, even where a wide road crosses a street"; picture `docs/reviews/img/f23-crosswide-fixed-close.png`. **Second owner screenshot, same day:** a boulevard **vanished in the middle when zoomed in**. A straight road was drawn as one quad from end to end, so it stayed level while the ground rolled and the terrain triangles cut through it. Fixed in the look (no rule change): straight roads are broken into 3 m steps, the band is a grid across its width, and the surface reads the ground exactly as the drawn terrain has it (`TerrainWorld.surfaceHeightAt`). Guard tests in `src/render/roadDrape.test.ts`; pictures `docs/reviews/img/f23-drape-close.png`, `f23-drape-closer.png`. Cost of the finer mesh, measured once: a 96-cell map with 435 road edges now rebuilds in about 39 ms (67.5k road vertices) instead of a few ms; it happens once per finished road or undo, not per frame, and it was not re-measured on a 256 map. **Third owner screenshot, same day:** crosswalk stripes sat off the arm they cross where a **two-cell road** was involved, and a roundabout's arms met the ring with a step and a wedge of grass. Cause: a two-cell road's drawn band is shifted half a cell (4 m) from the node line, while the paint and the ring were built on the node line. Fixed: the walk shifts with its band, arms are clipped onto the circle, and the roundabout surface is a solid disc at the highest ground under it with the island on top. Guard tests added; pictures `docs/reviews/img/f23-align-cross.png`, `f23-align-roundabout.png`, `f23-snap-crossing.png`. **Owner decision, same day:** a wide road's green hover square always showed the exact 2 x 2 tiles the road claims, so the cursor landed on one corner of it. Since a two-cell road can only sit on whole cells, the owner chose to **snap wide roads to the nearest 2-tile block**: the square now stays steady under the pointer and the press starts the drag on that same block, so the road is built where the green square was shown (`roadBlockStart`, used by the preview and by the press; one-cell roads unchanged; new unit tests). Verified in the game: pressed an odd cell (72,71), the road started at 72,70, and a street crossing it still built. That makes **eight** bugs fixed while playing/testing plus this snapping decision; full run after it: **731 unit**, **73 browser** (4 review-only skipped), lint, `tsc -b` and build clean. **Not in this piece:** raised roundabout geometry, signals and traffic control (later phase), and refunding a roundabout through the bulldozer (C-2.5). **PROPOSED and now visible in play:** the two roundabout prices and unlocks. **Next: C-2.4** (automatic bridge over water, viaducts, tunnels).

**Road bulldoze — one tile at a time (Freebuff, 2026-11-15, UNREVIEWED by Claude; owner report: "why bulldoze does not allow to remove roads, should allow remove single tile as well"):** the bulldoze tool (B) now removes roads too. Cause of the report: bulldoze only ever handled scenery, so a road tile said "Nothing to bulldoze here". One click now takes the road off that tile: a tile at an end **shortens** the road, a tile in the middle **splits it in two**, and a tile where roads meet **trims every arm** and takes the junction away (the arms stay, cut back off that tile). A **curved** road stays curved on both sides. The removed stretch is refunded at the **road rule** — 100 % the same game day, 50 % later, nothing in Sandbox — and one undo step puts the road and the money back exactly; undo is refused with `msg.undo.blockedByLater` if something now stands on those cells. The hover pill reads the road's name and the refund ("Street · Refund ◉ 59") in green, or the old red "Nothing to bulldoze here" off the road. Every number and rule is computed by the engine (`planRoadBulldoze` / `bulldozeRoadCommand` in `src/engine/roads.ts`); the panel only shows what comes back. Tests: **8 unit** cases in `src/engine/roadBulldoze.test.ts` (end, middle + undo, later day and Sandbox, empty tile, T-junction tile, curve, save round trip, hover preview both colours) and **1 browser** case (draw, press B, click the middle tile, road splits and money returns, one undo restores). Full run: 712 unit, 66 browser (3 skipped), lint, `tsc -b`, build clean, no console errors. **Played in the live game:** hover, click, split, refund toast, undo/redo, end tile and a T-junction tile all behaved. Notes and doubts: `docs/reviews/bulldoze-roads-for-claude-review.md`. **Not in this piece:** a drag-box over many road tiles (C-2.5), and bulldozing a roundabout does not refund the roundabout's own price (the roundabout tool's click-again remains the refunding route). **One thing the owner may want to change:** a road's end tile is only half covered by the road, so removing an end tile refunds about half a tile (◉ 33 where a full tile is ◉ 59).

**C-2.3 (Freebuff, 2026-11-15, unreviewed by Claude — needs a Claude review before it is counted as done):** drawing a road that crosses an existing one now **builds a junction** instead of the interim refusal. The old road is **cut in two at the crossing point** and shares one node with the new road: a **cross** (4 arms) when a drag passes through, a **T** (3 arms) when a drag starts on a road's side or an L's corner lands on it, a **Y** at any other angle. Junction rules live in the new `src/data/junctions.json`: arms under **20°** are refused (`msg.roads.angleTooTight`), a junction within **16 m** of another (`msg.roads.junctionTooClose`), more than **6 arms** (`msg.junctions.tooManyArms`). **Roundabouts:** the engine converts a junction in two sizes — **small** (16 m, ◉ 4,000, 2,000 residents, no ramp arms) and **large** (28 m, ◉ 7,000, 4,000 residents, ramps allowed) — with a **grass / tree / fountain** island; **clicking an existing roundabout again removes it** with a road-style refund (100 % same day, 50 % later). Refusals: fewer than three arms, a highway arm, a ramp on the small size, no room (building, scenery or water in the footprint), ground over 6 %, the size still locked, not enough money. **Junctions are not saved** (a junction is any node with 3+ arms, so it can never go stale); only roundabout records are saved, with `builtCost` / `builtDay` for the refund, and a removed node's record is pruned into the undo change. **Save version 2 → 3**, migration key 2 adds `roads.junctions: []` (a version-2 save still loads — tested). **J-03:** the 6 % junction-slope rule now applies to **roundabouts only**; a plain junction inherits its road's grade check, because a street may legally climb 10 %. **Documented limits:** crossing a **curved** road, or cutting the same straight edge twice in one drag, still says `msg.roads.crossingLater`; a drag begun on the empty cell beside the **middle** of a road does not join its side (only a road end one cell away joins) — that is what keeps a parallel road one cell away from welding onto its neighbour. **Roundabout UI, island models, junction surface and crosswalk paint are F-2.3**; the tool is reachable through `window.__terraRoad.junctions()` / `planRoundabout(nodeId, sizeId, islandId)` / `commitRoundabout(...)` until then. Tests: **704 unit** (14 new in `src/engine/junctions.test.ts`), **65 browser** (5 new: T by dragging onto a road side, crossing, too close, shallow angle, roundabout locked → built → undone → redone → removed), lint, `tsc -b` and build clean, no console errors. **Play-tested in the running game** (Classic, 128 × 128): cross, T, undo, roundabout lock/build/undo/redo/removal and a refused shallow angle all behaved; one real test bug found while playing (a browser test asked for a roundabout in a city with no residents) — fixed by checking the lock first, then growing the city. Notes, doubts and the limits for the reviewer: `docs/reviews/c-2.3-for-claude-review.md`. **Next: F-2.3** (roundabout popover, island models, junction surface and crosswalk look).

**Road band in with the tiles (F-2.2-B04, Freebuff, 2026-11-15, unreviewed by Claude; the change is `src/render/roadMesh.ts` only):** two owner reports in a row — first "the road is not in with the tile and if it curved the tile is filled half only", then "round the corners of road tiles so bends and diagonals stop looking like stairs". What the code does now: the band runs down the middle of the cells a road claims and is **exactly as wide as them** (a one-cell road is 8 m, not 6.8 m), so on a straight road its edges are the tile edges; a **free end is drawn half a cell past its last point**, so the surface reaches the far edge of its end tile instead of stopping in the middle (this closes the old "ends look half a tile short" finding); and where roads meet, the better road draws a **round join patch** over the point, which closes the corner and replaces the old cap that showed as a black disc (RT-09). No patch is drawn at a free end, so nothing spills past the tile. A cell-by-cell surface was built and tried as well, and then a version of it with rounded tile corners: both make a diagonal road step tile by tile, which is what the owner asked to stop. **The owner settled the trade-off on 2026-11-15: smooth roads.** Whole tiles and smooth diagonals cannot both be true, because a whole-tile surface *is* a staircase; the whole-tile version is kept in the pictures below for the record only. Tests: 5 unit cases in `src/render/roadMesh.test.ts` (the band is exactly as wide as its cells and reaches both end tiles; the middle of every claimed cell is covered on a straight road; the join patch closes the wedge at a bend; nothing dips under the ground on a ridge; a level road is drawn at its own height with banks). Pictures: `docs/reviews/img/band-1-shapes.png`, `band-2-bend-close.png`; the whole-tile version is in `cells-3-t-close.png` and `cells-4-diagonal-close.png` for comparison. **Ring play test (owner asked for it, 2026-11-15):** a 3 x 3 ring of road tiles with the middle left empty (`###` / `#.#` / `###`, 4 edges, 4 points), then the hole filled with one drag from the empty middle tile up onto the top road (8 m, 2 tiles): the tile map becomes all nine `#`, 6 edges, 6 points, and the hole is gone. That test found a real defect in the new band: `edgePath` runs from the **low** end to the **high** end of an edge, which is not always `from` → `to`, so the half-cell extension for a free end was being applied to the *joined* end and the fill road stopped in the middle of the hole (the drawn surface reached z 3.5 of a 3–4 tile, leaving a bare strip). The end now takes the point it really starts at, and the hole is covered corner to corner. Test: a 3 x 3 ring case in `src/render/roadMesh.test.ts` (7 points inside the hole must all be under the surface). Pictures: `docs/reviews/img/ring-1-before.png`, `ring-2-filling.png`, `ring-3-after.png`.

**Road surface on the cells (F-2.2-B04 first attempt — SUPERSEDED the same day by the band note above; kept for the record):** owner report — "the road is not in with the tile and if it curved the tile is filled half only which make the ui show not filled properly". Cause: the surface was a ribbon drawn along the road's centre line, so it started and ended at the middle of the end tiles, sat half a cell off the grid, and on a curve covered only part of the tiles the road owns — the claim and hover squares looked half filled. Every cell a road claims is now drawn as one **full-cell quad**, so the road and the tiles agree exactly. Each quad splits on the same diagonal as the ground mesh, so the surface stays parallel to the terrain triangles and a hill no longer swallows it (RT-10). A cell claimed by two roads (a junction) is drawn once, by the better road, and the old round end caps are gone, so the black disc at joins (RT-09) cannot come back. Raised (level or constant-grade) roads keep their deck and now get a bank down to the ground on every side that faces open ground. This also removes the earlier finding that a free road end looked half a tile short. Tests: 5 new unit cases in `src/render/roadMesh.test.ts` (exactly the claimed cells, end tile covered to its edges; a curved road on whole cells with no vertex off its tiles; a shared junction cell drawn once; the surface on top of sloped ground; a level road at its own height with banks). Pictures: `docs/reviews/img/cells-3-t-close.png` (a cross of roads, whole tiles), `cells-4-diagonal-close.png` (a diagonal road). **One thing for the owner to judge:** a diagonal or curved road is now a staircase of whole tiles instead of a smooth band — rounding that is the kerb / corner art work in 2.5.

**F-2.2 (Freebuff, 2026-11-15, unreviewed by Claude — needs a Claude review before it is counted as done):** the road panel's **settings row** is built, the same for all four shapes. Four **shape buttons** (Straight (L) / Free angle / Arc / Pencil curve) show the one in use as pressed; **G** still cycles them and the row keeps the same `road-shape` test id, so the older browser tests still find it. Three **height buttons** (Follow ground / Constant grade / Level) set what **V** cycles, and the **level stepper** ("− 0.0 m +") moves a level road 5.4 m a click, **Shift** 1 m and **Alt+Shift** 0.5 m (the click modifiers are read from the button event, so the steps match the keys); it is **disabled with a tooltip saying why** unless the profile is Level. One **side button** shows Auto / Slope / Retaining wall and steps on (M / Shift+M do the same). While a graded or level road is being dragged — and whenever a level road is not at 0 — the live pill adds a **small side view**: a four-line SVG of the road line against a ground line, drawn only from the plan's own `cutMeters`, `fillMeters` and `gradePercent` (a level road is drawn flat; the ground line leans by the cut and fill). The panel gets the real callbacks from `GameScreen` (no road rule moved into the panel), and `window.__terraRoad` gained `setProfile` / `setLevelOffset` / `setSide` beside its getters. New numbers are read from `roads.json` (`profile` block); new English strings are `road.panel.profileLabel`, `profileKey`, `levelLabel`, `levelValue`, `levelLocked`, `levelUp`, `levelDown`, `sideLabel`, `sideButton`. Tests: 677 unit (7 new: 4 for the side view, 3 for the row's buttons and steps), 60 browser (4 new: shape buttons + G, stepper steps incl. both modifiers, side cycle + the pill's side view, 375 px fit), lint, `tsc -b` and build pass, no console errors. **Played in the running game afterwards** (real mouse, Sandbox, 1440 and 375 px): it found two things, both fixed — the pill's side view drew a bare line when there was nothing to draw (now shown only with a cut, fill or grade over 1 %), and the picture read as an underline (end ticks added, stronger lean). Notes, doubts and the play-test notes for the reviewer: `docs/reviews/f-2.2-for-claude-review.md`. **Next: a Claude session reviews C-2.2.4 and F-2.2, then builds C-2.3** (crossings and junctions).

**Road connection check (owner question, 2026-11-15, no code changed):** played join cases with a real mouse in Classic. Joining at a road's **end** works (the two pieces share the corner point), joining into a road's **side** works (the old road is split in two, giving a T), and **filling a one-tile gap between two roads drawn in the same direction** works: a drag from one road's end to the other's, or one long drag across both roads, builds only the missing tile and leaves 3 pieces sharing 4 points — one connected chain. A **third gesture the owner tried did not connect**, and was fixed afterwards (next note): pressing **inside the empty cell** and dragging onto a road built a separate piece a cell away, so the surfaces stayed apart. Two findings: (1) the gap fill charged **◉126** for a single empty tile (the two end tiles where the piece meets the old roads are billed too; pricing was out of bounds for F-2.2, so it is left for Claude — noted in the next-session prompt); (2) crossing a road from one side to the other is still refused until C-2.3. Pictures: `docs/reviews/img/road-connect-*.png`, `road-gap-fill-*.png`, `gap-proof-one-tile.png`. **Visual finding (owner spotted it):** a road surface stops at the centre of its end tile, so a free road end is drawn half a tile short of the ground it owns — a one-tile gap between two roads therefore *looks* like two tiles on screen (`gap-proof-one-tile.png` shows the grid with the single empty cell). Fixing it is a mesh change (extend free ends, keep joined ends as they are), so it belongs with the road-look work (2.5) or a small piece of its own.

**Road snapping fix — the gap cell (F-2.2-B03, Freebuff, 2026-11-15, unreviewed by Claude; the one code change in this batch is in `src/engine/roads.ts`):** the owner reported "for me it doesnt allow me to fill the gap in same direction". Cause: a drag that began on the empty cell between two road ends only looked for roads **on the cell under the pointer**, with a 6 m reach, while tile centres are 8 m apart — the empty cell lies 8 m from both ends, so the press found nothing, made a point of its own, and the "fill" joined neither road (3 pieces, 5 points, a gap still visible on screen). `snapAtPoint` now also joins a road point that sits on an **adjacent** cell within one cell + 0.5 m (`touchingNode`), so a press in the gap grabs the nearest end. That exposed a second case: both ends of the drag then snapped to the **same** point and the drag came out 0 m long, refused as "too short"; `planRoad` now gives the start the other road end it touches when both ends land on one point. Played again with a real mouse: pressing the gap cell and dragging onto the right road plans **16 m / 3 tiles** and leaves **3 pieces on 4 points, all reachable** — one continuous ribbon with no gap. Proof: `docs/reviews/img/gap-fixed-1-two-roads.png` (two roads, one empty cell between), `gap-fixed-2-dragging-from-gap.png` (the green ghost across the gap, pill "Street · 16 m"), `gap-fixed-3-joined.png` (one surface). Tests: 3 new unit cases in `src/engine/roads.test.ts` (a press on the empty cell joins the two ends; an end on a neighbouring cell within a cell is a join; an end two cells away is not). Nothing else changed: the 8 m minimum, prices, the "already there" rule and the save format are as they were.

**C-2.2.4 (Freebuff, 2026-11-15, unreviewed by Claude — needs a Claude review before it is counted as done):** every road drag now has a **height profile**, the same for all four shapes. **V** cycles follow ground → constant grade → level (V is the Yard panel elsewhere, so the keydown handler takes it only while a road tool is armed). **PgUp / PgDn** move a level road by 5.4 m, **Shift** for 1 m, **Alt+Shift** for 0.5 m, at most 7 steps each way. **Shift+V** turns the **steep override** on: any road may then climb up to 15 % instead of its own limit, and pays **twice** the price on the part above that limit. **M / Shift+M** cycle the **side treatment** auto → slope → retaining wall; it is written to both sides of every edge and saved, and the wall/bank art comes later. Level = the ground under the drag's start plus the stepper; constant grade = one tilted plane between the ground heights at the drag's two ends; the pencil and the L use the same line, so every piece is validated on its own grade. A design more than 0.3 m under the terrain is refused with the new `msg.roads.belowGround` (cutting is 2.4). The pill adds the tile count, the profile, the level height, cut and fill in metres, the override and the sides — on hover as well as while dragging. The mesh draws a profile road at its design height with a plain bank down to the ground on each side. New numbers in `roads.json` under `profile`; no price, grade, radius or save version changed (`profile`, `levels`, `sideL`, `sideR` were already in the saved edge). Tests: 670 unit (13 new in `roadProfile.test.ts`), 56 browser (3 new, 3 REVIEW_SHOTS-only skipped), lint, `tsc -b` and build pass, no console errors. Notes and doubts for the reviewer: `docs/reviews/c-2.2.4-for-claude-review.md`. **Next: F-2.2** (road panel settings row: shape buttons, level − n +, side-view profile in the pill).

**C-2.2.3 (Freebuff, 2026-11-15, reviewed by Claude — pass with F1 fixed):** the fourth drawing shape, **Pencil curve** (press **G** three times from Straight, or cycle the "Shape" button). Press and drag freely: the trail the pointer leaves is the road. Points closer than a cell are dropped, the trail is smoothed twice (its two ends stay put), then cut into ~16 m stretches, each a straight line or a three-point arc through the middle of the stretch; a stretch that strays more than 2 m is split and refitted. Each stretch is planned with the existing `planBetween` and the stretches are joined with `combinePlans`, so the price, trees, the "already there" rule, undo/redo and the save format are exactly as for other roads — one price, one undo step, `RoadEdge.curve` still a point on the arc, save version unchanged. Rules along the whole trail: too-tight bend (`msg.roads.tooSharp`, red only at the bend), self-crossing trail (`msg.roads.invalidShape`, red at the crossing), house/scenery named with its cell red, water, steep, money, off the map, locked type, 8 m minimum. Ends snap to the network; joints inside the trail stay free until junctions (2.3), so crossing a road mid-way is still the interim refusal. Pill shows metres, price, turn and smallest radius. New `pencil` numbers in `roads.json` (spacing 8 m, 2 smoothing passes, 2 m tolerance, 96 m longest stretch, 512 trail points). Tests: 657 unit (27 new in `roadPencil.test.ts`), 53 browser (2 new: a half-circle trail builds and undoes; a one-cell right-angle trail is red "too tight" with one red cell), lint, `tsc -b` and build pass, no console errors.

**Claude review (2026-11-15): pass with one fix required — `docs/reviews/c-2.2.3-claude-verdict.md`.** F1: an 11-tile 45° staircase trail fitted a 6 m last stretch, which `planBetween` refused as "too short", so a good drag built nothing. **Fixed:** `fitPencilTrail` now takes the smallest road length and drops the anchor before the last one while the final stretch would be shorter than 8 m, so that stretch takes the stub in. Proven by test: with the argument set to 0 the staircase test fails, with it the road builds. Three tests added (11-tile staircase, straight trails of 4/6/8/10 tiles, no fitted stretch under 8 m). The stale "turn every kinked joint into one arc" doc comment the review flagged is gone. Kept as reviewed and worth telling the owner: a hand-drawn L corner made of two straight runs is refused as "too tight" (8.6 m against a Street's 12 m) — pencil corners must be rounded. Notes: `docs/reviews/c-2.2.3-for-claude-review.md` (doubts: the radius is measured on the smoothed trail; a trail that comes back to its start counts as self-crossing; Shift does nothing in pencil mode; first refused stretch sets the reason; wide ribbons at a tight bend may sit on different sides — the old C-2.2.2 limit). **Next: C-2.2.4** (height profile, level stepper, steep override, side treatment, pill numbers) — Freebuff builds, Claude reviews.

**C-2.2.2 (Claude, 2026-11-15, uncommitted):** the C-2.2.1 fixes are in (F-01 to F-09, F-11, F-12; F-10 carried) and **Arc** is built. Press **G** (or click the "Shape" button in the road panel) to cycle Straight (L) / Free angle / Arc. Arc: click the start, click a point on the curve, click the end; Esc or right-click goes one step back. A bend tighter than the road's minimum radius is red ("too tight"), and so is one that folds back. The L's corner is now a small arc (it shrinks on short legs and never refuses on its own). Refused drags show metres and price; the L pill shows both legs plus the total. The black disc at joints is gone. Wide roads claim every cell under their ribbon. Tests: 630 unit (36 new in `roadArc.test.ts`), 51 browser (3 new), lint, `tsc -b`, build pass. Pictures: `docs/reviews/img/c222-l-corner.png`, `c222-arc-ghost.png`, `c222-arc-built.png`. **Known:** F-10 (toast covers the live line); wide-L ribbons at a corner may sit on different sides (see DECISIONS); curved roads join at their ends only until junctions (2.3). **Next: C-2.2.3** (pencil Curve).

**C-2.2.1 tested (Freebuff, 2026-11-15, no code changed):** lint, `tsc -b`, 594 unit tests, 48 browser tests and the build all pass; the L-shape, Free and Shift snap were played in Classic and Sandbox. Written up in `docs/reviews/c-2.2.1-test-report.md` (pictures `img/c221-l-corner.png`, `img/c221-wide-diagonal.png`). Good news measured: the new cell walk is one edge-joined band, exactly 1 or 2 cells thick and the same cells whichever way the road is drawn, at 0°, 27°, 45° and 60°. **Fix first (P1):** F-01 a refused drag still shows only the reason, with no metres and no price (the C-2.2a decision text says otherwise); F-02 a refused L reports one leg's cost and loses its trees and grade, which blocks F-01; F-03 a 2-cell road at 27° or 60° leaves 5 of 32 cells under the drawn 16 m ribbon unclaimed, so a building can sit under the visible road while the hover stays green; F-04 every L corner shows the flat black disc (RT-09), which step 2.3 would repeat at every junction. **Also:** F-05 there is no on-screen way to pick Straight/Free and Straight is the default, so every diagonal drag becomes an L (owner decision needed); F-06 the pill shows "64 + 24 m" with no total; F-07 Shift only applies on the next pointer move and can stick; F-08 a tree on the L's corner is charged twice but counted once; F-09 the "Already in use" hint goes stale; F-10 the "Road built" toast still covers the live line (RT-02); F-11 `docs/specs/terrain.md` still says Tough ×1.5 with the removed key; F-12 the plan credits C-2.2.1 with a rounded corner it did not build (fixed in the plan). Test gaps for C-2.2.2 are listed in §4 of the report (L redo, L save round trip, wide L, one-cell-leg L, refused-pill text).

**C-2.2.1 (Claude, 2026-11-15, uncommitted):** Straight is now an L-shape (two grid legs, one road, per-leg lengths in the pill; corner is sharp until Arc/curves in C-2.2.2), Free is one line at any angle, Shift snaps to 15° steps (and in Straight mode gives a single straight line). Diagonal roads claim a clean thin staircase of cells. Shape state is exposed as `window.__terraRoad` for the panel buttons (F-2.2). One shared Tough build multiplier 1.25 in `modes.json` (terrain Tough went from x1.5 to x1.25). Chip/armed-tile hover bug fixed for every panel. Tests: 20+ new unit tests in `roads.test.ts`, `chipHover.test.ts`, 4 new Playwright tests; 594 unit tests, lint, `tsc -b`, build, 33 browser tests (phase 1+2) pass. **Open for the owner:** Phase 1 reference questions (more maps, Flood tool, auto contours, map block edges); B-08 top-bar overflow under ~820 px (Phase 0 HUD, untouched). **Next: C-2.2.2** (Arc, min radius, `tooSharp`/`invalidShape`, round the L corner).

**C-2.2a (Claude, 2026-11-15, uncommitted):** F-2.2a reviewed (pass) and committed as 903a5d2. A refused drag now colours only the offending cells red with hatching (building, water, a road in the way, too steep) and the rest stays grey; Esc during a drag cancels only the drag, a second Esc puts the tool away; a click without a drag shows "too short" in the pill for 2 s; crossing a road shows an interim reason ("Crossing roads arrives in the next update"); a faint 5 x 5 grid follows the hover marker. Aspect 19 of roads.md has the new prices. 572 unit tests, 44 browser tests, lint, tsc and build pass. Screenshot: `docs/reviews/img/c22a-refused-cells.png`. Next: C-2.2 (Opus), see `docs/prompts/NEXT_SESSION_PROMPT.md`. Known gap: the terrain-panel chip hover bug (shared HUD style). Still open: tough multiplier (roads x1.25 vs terrain x1.5), Phase 1 owner questions, B-08.

**F-2.2a (Freebuff, 2026-11-15, uncommitted, awaiting Claude review):** prices no longer match another game's list — every type is within ±25 % of its old price, keeps the old order, is a multiple of 5 and equals none of the old numbers (rule and old → new table in DECISIONS 2026-11-15). Tabs are Local / Kerbside / Main roads / Motorway (ids and test ids unchanged). The hover pill now reads "Street · ◉ 65 / tile · drag to draw" before the first click. The "Road built" toast adds the amount charged ("Road built · ◉ 520"); Sandbox still says just "Road built". The armed road tile no longer goes white when clicked again — cause was `button:hover` in `styles.css` beating `.terrain-tool.armed` — and a second click now says "Already in use — press Esc to put it away" in the live line. The panel gains a **collapse** switch (`road-collapse`) that hides tabs and tiles but keeps the header, the settings row and the live line; the choice lives in React state for the session only. Not touched: any road rule, shape, check, save format, drag handling (all Claude-only). Next: Claude reviews this, then builds C-2.2a.

**Road look pass across maps (Freebuff, 2026-11-14, no code changed):** built roads in four maps and several kinds of place (open grass, woods, lake bank, sand, coastal flat, 8.6 % hillside) and looked at them close and from a low camera; Part G of `docs/reviews/phase-2-road-retest.md`. Two real defects found: **RT-09** every junction shows a flat **black disc** where the round cap is drawn (same with `?quality=low`, so not a shadow; the fan in `src/render/roadMesh.ts:79–100` is wound with its geometric normal down while the shader normal is up, and a Street/Boulevard join gets two caps at the same height in two greys, which flickers); **RT-10** the drawn hillside swallows the road on "twisted" cells, because the ribbon drapes on bilinear `heightAt` while the terrain is drawn as triangles that can sit up to `|h00+h11−h10−h01|/4` higher — 15.3 % of Tea Slopes cells and 3.0 % of Green Valley are over the 12 cm lift (max 1.35 m). Also **RT-12** the steep refusal gives no grade and no location, and **RT-11** notes that the surface is still a plain ribbon (2.5 work). Measured good news: the ribbon tracks the ground within ±0.13 m on a 200 m 8.6 % road (98.4 % inside ±5 cm), widths are right and trees/undo still exact.

**Second road retest pass (Freebuff, 2026-11-14, no code changed):** all 12 of our types and all 19 reference catalogue entries were exercised and written up in Part F of `docs/reviews/phase-2-road-retest.md`. Our 12 types all build with the right width (1 or 2 cells), the right cost and the right hover/drag labels; every shared type charges the same per tile as the reference (60/50/70/140/90/160/150/165/180/240/320) and per length of road. Three more issues for Claude: **RT-06** crossing a *short* existing road builds straight through with no junction while crossing a longer one is refused "Blocked by road" (the 24 m `joinReachMeters` rule makes the answer depend on how close the drag ends are — fix or document in 2.3); **RT-07** hovering a locked type fills the live strip with that type's numbers, so it looks selected; **RT-08** at ◉ 59 the hover is green (cheapest tile = 54) and the release then says "you need ◉ 275" (a consequence of the P2-B-07 fix, wording question only). Catalogue gaps vs the reference are the three kerbside strips (Parking, Tree Walk, Wide Sidewalk → our Phase 13), an avenue-with-tree-walks combo type and the roundabout tool (2.3); power lines sit in their Roads panel and in our Phase 4.

**Road retest (Freebuff, 2026-11-14, no code changed):** played the road features with a real mouse (Classic and Sandbox, 1440 and 375 px) and played cityrt.com live for the comparison, written up in `docs/reviews/phase-2-road-retest.md`. Every 2.1 fix still holds (off-map, water, scenery, trees, already-here, upgrade, side split, Esc, right-click, panel release, undo/redo). New for Claude, in priority order: **RT-01** the armed tile and the clicked tab go white-on-white while hovered (`styles.css:44` beats `.chip.active`/`.terrain-tool.armed`; also hits the terrain panel); **RT-03** the Sandbox "Free" tag covers the tile icon; **RT-02** the "Road built" toast covers the road panel's live row for ~2.4 s; **RT-04** a wide road's hover marker is 2 × 2 cells for a 2-cell road (owner/2.2 decision); **RT-05** crossing an existing road is still refused (2.3, as planned). Open owner question in Part B: the reference bends a diagonal drag into an L in one gesture; ours needs two drags (roads.md aspect 2 says straight/curve/arc/free-angle, so no L mode is in scope yet). The reference city used for the test was restored with its undo.

## Next: Phase 2 — Roads (split into steps)

Phase 2 is done in steps 2.0–2.6 (`docs/phases/phase-2.md`), one session each, to save Claude tokens. 2.0 (no-code prep) is done by Freebuff: `docs/reviews/phase-2-prep.md`, checked by Claude; owner answers in `docs/DECISIONS.md`. Steps 2.1–2.6 are Claude only. Step 2.1 is built; the next prompt is step 2.2.

**Update 2026-11-15 — live play test vs the reference:** `docs/reviews/phase-2-roads-vs-cityrt-live.md` (31 rows: 6 equal/above, 16 below, 2 expected, 6 not built yet, 1 different by design). The owner answered all six questions (recommended options; see DECISIONS 2026-11-15). A new step **2.2a** (quick fixes + own prices and tab names) now comes before 2.2, and steps 2.2–2.6 gained items. Next prompt: **step 2.2a**.

**Update 2026-11-15 — Option B work split:** Freebuff now builds Phase 2's data/text, panel UI, art and tests; Claude keeps the road logic and reviews every Freebuff piece (AGENTS.md "PHASE 2 EXCEPTION", table in `docs/phases/phase-2.md`). Next: Freebuff runs `docs/prompts/freebuff-phase-2-2.2a.md` (F-2.2a), then a Claude Sonnet session reviews it and builds C-2.2a (`docs/prompts/NEXT_SESSION_PROMPT.md`). Known bugs found: Esc also puts the road tool away; clicking the armed road tile makes it blank; a click without a drag gives no message; crossing a road says "Blocked by road" (crossings are step 2.3).

## Phase 2 — Roads: step 2.1 built (2026-11-14, owner commit confirmation pending)

**Bug-hunt fixes (2026-11-15, uncommitted):** P2-B-01 right-click cancels a drag; 02 wide hover square is 2×2 cells; 03 trees on the route are cut for ◉ 25 each (`roads.json` `treeClearCost`, PROPOSED), label says "clears N trees", undo brings them back, a reloaded save drops trees under roads; 04 drawing over a road: same-or-better = neutral grey "Already a … here" and free, partly new = only the new part is built, better type over cheaper = upgrade paying the difference (`upgradeRank` in `roads.json`); 05 off the map shows red "Outside the map"; 06 terrain brush centred on a road is red; 07 one "you need ◉ N" number (cheapest possible road of the type) for pill and toast; 08 costs are whole coins and equal what is charged; 09 releasing over a panel drops the drag; 10 press without move stays green; 14 round caps where roads meet; 15 the label flips at the screen edges. 16 new unit tests (`roadFixes.test.ts`) and 5 new e2e tests. **P2-B-11 (bottom-bar labels hidden under 900 px) is Phase 0 HUD code, a Phase 0 e2e test asserts it on purpose; not changed — owner decision needed.** Known gaps: overlap handling covers collinear drags that pass through existing road nodes (the common case); a drag that overlaps a road partway along its length without a node there is still refused as "Blocked by road" until junctions (step 2.3).

**Road panel UI (2026-11-15, uncommitted):** the `T` panel now matches the terrain panel — small tiles with a data-drawn glyph, short name and price line, group headings in Streets (Two-way / One-way / People only), an empty settings-row slot for steps 2.2 and 2.5, and a live strip that lists lanes · speed · capacity · cost · upkeep for the hovered or armed type. Tooltip shows the same numbers. Sandbox keeps the price and adds a "Free" tag. Tab row wraps at 375 px (no inner scroll). **Closed: P2-B-12 (capacity), P2-B-13 (Sandbox price).** Tests: roads data/icon test, i18n key test, RoadGlyph unit tests, 2 new Playwright checks. Lint, typecheck, 543+ unit tests and 34 e2e pass.

### Done in 2.1
- **Road catalogue in `src/data/roads.json`:** 12 types (Street, one-way x2, Walking street, parking and tree-lined streets, Main street, Boulevard, Four-lane, Avenue, Highway, Ramp) with lanes, speed, cost, upkeep, steepest grade, tightest curve, widest bridge, unlock residents, width in cells (wide types 2, narrow 1). Snap (6 m), minimum length (8 m), join reach, slope cost table and mode multipliers live there too.
- **Road panel (key T):** tabs Streets / Curbside / Wide / Highway, a card per type (lanes, speed, cost and upkeep per tile, locked ones show the residents needed). Opening it arms the road tool at once, so the hover square shows before any click.
- **Straight roads by dragging:** snaps to road ends (6 m, also from a wide road's side next to its end) and to road sides (the old road is split in two there); at least 8 m; live label "Street · 48 m · ◉ 360" (+ grade when over 3 %); money charged on release; Esc, tool switch or releasing on a red ghost builds nothing.
- **Hover preview on the real terrain:** green square / ghost road, or red with hatching and a reason: too short, blocked by a building or scenery ("and n more"), protected, water (bridges come in 2.4), off the map, too steep for the type, not enough money, type still locked.
- **Road graph model (`roadGraph.ts`):** nodes + edges with the fields later steps need (curve, profile, levels, surface, sides, build day); every change is one undoable "change" so undo gives back the exact money and cells. Cells claimed by roads keep `world.roadCells` in step, so terrain tools stay locked out.
- **Save version 2** with a tested migration 1 → 2 (an old flat tile list becomes one short street per tile); saving and restoring a road graph is tested.
- **Roads draw** as ribbons that follow the ground (plain colour per type; lamps, kerbs, markings come in 2.5).

### Tests (2.1)
- 44 new unit tests (`roads.test.ts`, 4 more in `save.test.ts`): catalogue, widths, cells on the grid, build / undo / redo, every blocked case, money edges (1 below / exactly enough), Sandbox and Tough, locked types, grade and slope cost, snapping, hover green and red cases, save round trip. Total 539 unit tests.
- 4 new Playwright tests (`tests/e2e/phase2.spec.ts`): T panel and a real drag with undo, Esc mid-drag, red hover over scenery, red ghost across scenery. The old Phase 0 hover test now uses the Housing placeholder.
- Lint, `tsc -b`, build clean; no console errors.

### Known gaps in 2.1 (on purpose)
- Curves, height modes, steep override (2.2); junction rules (angle < 20°, 16 m spacing) (2.3); bridges and tunnels, so water is refused for now (2.4); bulldoze, upgrade, furniture (2.5).
- A drag over an existing road beyond 24 m of the join point is refused as "Blocked by road" until junctions exist.
- Wide-road shape (centre-line cells plus one extra row) and the slope cost multipliers are PROPOSED.
- Tough multiplier differs: roads x1.25, terrain x1.5 (roads spec vs terrain spec). Needs one shared number.

### Bug hunt and owner rules after 2.1 (2026-11-14, not built)
- Freebuff played 2.1 and wrote `docs/reviews/phase-2-step-2.1-bug-hunt.md` (15 bugs) and `docs/reviews/phase-2-step-2.1-vs-reference.md` (12 rows equal or above, 10 below). No code was changed.
- **Owner rules to fix P2-B-03 and P2-B-04 (decided 2026-11-14):** roads through trees build and clear the trees at a per-tree price (`treeClearCost` ◉ 25 PROPOSED), hover stays green and the label says `clears N trees`; undo puts them back. Drawing over a road is free and never an error: same type or a cheaper type over a better one builds nothing and shows a neutral grey "Already a Street here"; a better type is an upgrade costing only the difference; only the new part of a drag is charged.
- Written up for Claude in `docs/reviews/phase-2-step-2.1-owner-fixes-brief.md` (spec lines, data, code shape, save consequence, tests). **Built 2026-11-15:** every bug from the hunt is fixed except P2-B-11 (see below).

## Phase 1 — World: terrain, maps, camera (approved by the owner 2026-11-14)

### Done
- **New City wizard** from the title screen: 1 Map (big map card with ‹ › arrows, swipe, arrow keys, "1 of 4", tags with icons, start bonus; four thumbnail cards drawn from the real land), 2 Your city (name with our own default names, size per map, style pen with American Hometown first, Sandbox/Classic/Tough, Casual/Advanced, start year 1900–2000), 3 Start (summary with start money). Enter = next, Esc = back.
- **Loading screen** with a map picture, three staged lines ("Shaping the land", "Placing water", "Getting ready") and rotating tips. Map building runs in a Web Worker (sync fallback); if it fails, the wizard returns to step 1 with a message.
- **Four original maps** at 128/256/384 cells (Twin Lakes 128/256), 8 m per cell: Green Valley (river, fields), Tea Slopes (hills, woods, stream gorge, +20 % start money), Coral Bay (sea and beach, +10 %), Twin Lakes (two lakes, +10 %). Same map + size + seed always makes the same land. Original scenery buildings (not player-built) and edge connections.
- **Land drawing:** 32 × 32-cell chunks (only touched chunks redraw), blended ground colours, rocky steep slopes, sun shadows, low-poly trees in woods (instanced), water with depth colour, shore foam and slow ripples, earth walls round the map edge, elevation view (Shift+`\`: height colours, lines every 5 m, bold every 25 m).
- **Terrain panel** (key `\`): Raise, Lower, Level, Smooth, Slope, Flat lot, Pond, Lake, Canal (width 1/2), Drain water (was "Fill water"), Beach, Hill, Mountain, Erosion. Brush S/M/L/XL, strength 0–100 %, soft/hard. Keys `[ ]` size, Shift+`[ ]` strength, Shift/Alt+wheel, Shift = straight stroke, Ctrl = 1 m steps, Alt+click = height eyedropper for Level. Live label: "Raise +2.6 m · ≈ ◉ 962/s · L · 50%".
- **Hover preview on every terrain tool** before any click: tile-snapped footprint draped on the ground, green when allowed, red with hatching and a reason (held by a building/road, would flood, canal across road, too high/deep, no money, nothing to fill, locked).
- **Money rules:** Classic costs as listed, Tough ×1.5, Sandbox free; a stroke stops at 0; one stroke = one undo step with the exact refund; undo refused after something is built on the changed cells. Hill/Mountain locked below 500 residents except in Sandbox.
- **HUD:** city name, year, day, population, money (∞ in Sandbox), approval, Home button. **Camera** over real land: never under the ground, map + 200 m, zoom 20–1,200 m, tilt 15–89°, Home, zoom to cursor, inertia, double-click fly-to, touch pan/pinch/rotate.
- **Graphics level:** phones and computers without a graphics card get a lighter mode automatically (no shadows, redraw only on change); `?quality=high|low` overrides.
- **Reference comparison** written: `docs/reviews/phase-1-vs-reference.md` (21 rows equal or above, 0 below).

### Tests
- 495 unit tests since the bug hunt fixes; first 465 (world, every map × size, determinism, every tool's shape and cost, brush sizes/strength/edge, every blocked case, modes, lock, undo per tool, Ctrl steps, NaN guard, wizard validation and lifecycle, preview green/red for every tool, quality detection). The 259 building-model tests still pass unchanged.
- 28 Playwright browser tests (10 Phase 0, 5 Phase 0.5, 13 Phase 1: wizard steps and validation, storage full, all maps in Sandbox, unsaved prompt, every terrain tool green and red, real Raise and Lower strokes with undo/redo, brush keys, elevation view, Home/zoom limits, camera above ground). Run with `E2E_PORT=4391 npx playwright test` when another server uses 4173.
- Lint, `tsc -b`, production build: clean. No console errors.
- Speed: 384 map with ~14,500 trees at 60 fps on the owner's Mac (GPU); a 384 map builds in about 1.1 s.

### Bug hunt fixes (2026-11-14)
- A Freebuff play test found 9 bugs (`docs/reviews/phase-1-bug-hunt.md`). Claude fixed B-01 to B-07 and B-09: water keeps one level per body, Pond/Lake/Canal on water is refused and free, the sea can't be drained, Drain water counts the whole body, raising ground drains water under it, the cost label matches the charge, label wording and plurals, "Mountain" no longer clipped. Rules in `docs/DECISIONS.md`.
- Tests: 495 unit tests (30 new for these bugs) and 28 browser tests pass; checked in the running game on Coral Bay (Classic). No console errors.
- **Still open: B-08** — the top bar overflows under ~820 px and hides Undo/Redo/Home behind a scroll. This is Phase 0 HUD work (not Claude-only).

### Known issues
- B-08 (above): top bar hides Undo/Redo/Home on narrow screens.
- A quick click with a brush tool (Raise, Pond, …) does nothing; the tool acts only while the button is held. Worth a small change so a click does one short dab.
- The Pond price shown on hover is an estimate from cell centres; the real charge can be a few % lower (e.g. ◉ 984 shown, ◉ 935 charged).
- Retaining-wall visuals and 3 terrain detail levels (spec aspect 16) are not built: there are no player buildings yet, and the speed target is met without them.
- Brush ring colour per action (green raise / orange lower / blue water), dust and ripple particles and terrain sounds (spec aspect 6) are not built.
- Save/Load is still Phase 14: "Save" in the unsaved-changes prompt only shows "Saved".
- Bundle is ~840 KB (≈ 237 KB gzipped); code splitting stays a Phase 16 task.

### Building models (separate work, not Phase 1)
- The 40 American Hometown building models were built in a separate Claude session and committed (`c1597ed`, `6ccdb4b`). Phase 1 must not change them (`src/models/**`, `src/tools/model*`, `src/data/americanModels.json`, `model-preview.html`, `docs/specs/building-catalog.md`); hooking them into the game is later work (Phase 13).

## Owner change 2026-11-14 — American Hometown look
- New original look **American Hometown** (clapboard houses with porches, gambrel roofs, red-brick shops/offices with cornices, barn-red workshop, water tower landmark) is now the **main look** and the New City default (`american-hometown`). Garden City, Lankan Fort Town and Tropical Coast stay as extras.
- The look test opens on American Hometown and shows four looks (side by side is four columns).
- Tests: style-data and block tests updated for four looks plus a new American Hometown test (siding, cornice, porch, 4-leg water tower); the five look-test browser tests pass against the dev server.
- MVP building list (max 5 per category, 40 American Hometown buildings) in `docs/specs/building-catalog.md`: **approved by the owner 2026-11-14**.
- Reference American catalogue screenshots 124–127 taken (behaviour only); 11 MVP building names renamed to stay clear of reference names; look-test landmark is now "Hilltop Water Tank".
- Art quality bar added to `docs/specs/building-catalog.md` (minimum detail, triangle/LOD limits, preview-sheet owner approval); numbers PROPOSED. Waiting on owner OK for a paid AI 3D plan to run a 3-building quality test.
- **Building models (agent-built in code, ahead of Phase 13 at the owner's request): all 40 MVP buildings done.** All 40 approved by the owner (2026-11-14). Every model has 3 detail levels, night lights and colour versions, and passes every check on `/model-preview.html`. 259 model/preview tests. **Not yet:** hooking the models into the game (placement, lots, LOD switching, animating turbine rotors and sewage bridges), merging meshes / instancing for the 3,000-building speed target.

## Phase 0.5 — Art style test (approved 2026-11-14; main look: Tropical Coast)

### Done
- Title screen button **Compare looks** opens a style test screen; Back returns to the title.
- Three original looks, all from our own code: **Garden City** (cream walls, terracotta gable roofs, garden pavilion), **Lankan Fort Town** (ochre plaster, deep clay hip roofs, fort clock tower) and **Tropical Coast** (whitewash walls, coral/teal shed roofs, coast lighthouse).
- Same small street block in every look: two homes, a shop, a workshop, an office, kerbs, street furniture and one landmark.
- Default **tabs** view flips one block between the three looks; **side by side** shows all three at once. Names, descriptions and landmark names are English i18n keys.
- All palettes, roof/facade kits, furniture, landmark shapes and block sizes live in `src/data/styles.json` (the approved `city-styles` shape plus a shared block plan and a neutral fallback style).
- Missing models fall back to the neutral look and log a warning instead of crashing.
- Fixed a Phase 0 text bug found while playing: single-brace placeholders (`{day}`, `{name}`) now fill in (was showing literal `{day}` and `Blocked by {name}`); the blocked label also translates the building name.
- Kept the Sinhala/Tamil files untouched per the English-only rule; their key-parity test now checks they are a subset of English.

### Tests
- 107 unit tests, including 13 style-data tests (three variants, data shape, every building/furniture covered, distinct looks, neutral fallback with a warning, key coverage, locked-style message) and 4 low-poly block tests (all styles build, colours/shapes apply, distinct landmarks, fallback does not crash).
- 15 Playwright browser tests: the five Phase 0.5 tests cover opening the screen, flipping all three tabs, side-by-side showing three blocks, Back, no missing keys/console errors, and 375 px fitting. The 10 Phase 0 tests still pass, including real green/red hover-preview checks; the red label is now checked for filled text (no `{` or raw keys).
- Lint, typecheck, production build and console check are clean.

**Owner decision 2026-11-14:** Phase 0.5 approved. **Tropical Coast** is the main look; Garden City and Lankan Fort Town stay as alternatives. Title **Terra Nova** is final.

### Next
Phase 1 — World: terrain, maps, camera and terrain tools, using `terrain.md`, `maps-new-city.md` and `hud-toolbar.md`.

## Phase 0 — Project setup and tool shell (approved 2026-11-14)

### Done
- Vite + React + TypeScript + Three.js project with ESLint, Vitest and Playwright.
- Working title **Terra Nova**; money shown as **Coins ◉** (owner choice, 2026-11-14).
- Title screen with **New City**, an English-only language chip until the MVP, and a disabled Continue/Load until saves exist.
- i18n loader with the English key file; Sinhala and Tamil files kept but hidden until after the MVP (owner rule 2026-11-14); English fallback; missing keys logged; language saved in local preferences.
- Hotkey registry for the bottom-bar categories and system keys, with the Esc order: tool → panel → pause.
- Command/undo bus (100 steps, redo cleared by a new action, dependency guard, money recorded, cleared on load).
- Refund rules for bulldoze (100 % same day, 50 % later, 0 % grown, 50 % service/landmark, confirm over 10 items).
- Versioned save schema with an ordered migration runner and import validation (bad file, too new, round-trip).
- Game clock: 24 real minutes per game day at ×1, speeds pause/×1/×2/×4, 05:30 dawn and 18:30 dusk, load clamping, pause-in-menus rule.
- Original 3D demo scene: ground, river, low-poly buildings, camera clamped to zoom 20–1200 m, tilt 15–89°, map + 200 m.
- Hover placement preview on every build tool: tile-snapped green square when allowed, red hatched square with a reason label when blocked. Proved in the running game for both colours.
- Bulldoze tool on the demo map with real undo (command bus) and a heritage-protected refusal.
- Performance budget file and automated test harness (10 % tolerance).
- Closing console check: no console errors in English (the only language shown).

### Tests
- 89 unit tests (clock, commands, refunds, preview, saves, i18n, hotkeys, camera, performance, preferences). The i18n test still checks that the kept Sinhala/Tamil files have the same key set as English.
- 10 Playwright browser tests (title, English-only picker, every category by click and hotkey, panel toggle, Esc order, live green/red hover preview, speeds, phone layout, console errors).

### Next
1. Owner plays the build and writes **"Approve phase 0"**.
2. Phase 0.5 — art style test (three original look options), using `city-styles.md`.

## Known issues / notes
- The style test is a **look slice only**: the block is a simple stand-in, the camera is fixed for a fair comparison, and the full building catalogue, district brush and unlock ladder arrive in Phase 13.
- The main look is now **American Hometown** (owner, 2026-11-14); Garden City, Lankan Fort Town and Tropical Coast remain as extras.
- The demo map is a stand-in so the hover preview and undo can be shown before roads, zones or utilities exist.
- Continue / Load are disabled because the save album arrives in Phase 14; the save schema and migrations exist and are tested.
- Only preferences persist in `localStorage` for now; full city saving uses IndexedDB in Phase 14.
- Owner decision 2026-11-14: English only until the MVP. The Phase 0 Sinhala and Tamil files stay untouched and unreviewed until the post-MVP language step.
- Production bundle is ~699 KB (192 KB gzipped) and warns about chunk size; three.js is the bulk. Code splitting is a Phase 16 task.
- UI scale control (85–130 %) is not wired yet; it belongs to the accessibility phase.

## Open questions
- None from Phase 0.5. The title **Terra Nova** is final (owner, 2026-11-14).

**Vehicle pop-in/out fix (Claude, 2026-11-20, unreviewed by Claude's reviewer; in the test queue):** cars grow in over 0.5 s, park and shrink away at the end of a route, are born/removed out of the camera's view when the view already shows traffic, spawn and trim at a limited rate per second, and keep driving across a city change when their bus route is unchanged. Numbers in `traffic.json`. Tests: `src/engine/vehicles.test.ts` (20). Lint, `tsc -b`, 2037 unit tests pass; `phase11.spec.ts` passes (two cases failed once, passed on rerun).
