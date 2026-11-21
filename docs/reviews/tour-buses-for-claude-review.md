# Tour buses (Phase 15B, `tourism.md` §6) — for Claude's review

Built 2026-11-21 by a non-Claude builder (Freebuff hand-off rule). **Unreviewed by Claude.** Walk
mode and drive mode were not touched: they stay Claude-only (owner answer #2, 2026-11-19).

Spec: [`docs/specs/tourism.md`](../specs/tourism.md) §6 — "A few decorative tour buses … visitors
are counts, not agents." The buses are pictures only: no visitor number, income or save field reads
them.

## What is built

- **`src/engine/tourBuses.ts`** — `tourRoute(world)` finds the drivable road cell beside each
  landmark (one per landmark, in placement order), joins them into **one closed loop** with
  `roadPath`, and returns it with a bus count. A landmark with no road beside it is skipped; a
  landmark the rest of the city cannot reach by road is left out and the loop through the rest is
  used. One landmark has no loop to make, so that bus rides its street out and back.
- **`src/engine/vehicles.ts`** — `rebuild` now also adds the tour buses after the transit lines,
  under `TOUR_LINE` (`'tour'`). They ride the line-bus path in the vehicle stream, which gives the
  behaviour the piece needs without new rules: never counted against the car cap and never trimmed,
  never parking at the end of a route (they wrap), and a road removed under them makes them wait
  rather than pop. Their paths are kept between rebuilds when unchanged, so building a house does
  not make them blink.
- **The switch and the trigger** — the vehicle key gains `world.landmarkRevision`,
  `world.landmarks.length` and the tourism module flag, so building or bulldozing a landmark, or
  flipping Settings → Game → Tourism, rebuilds on the next frame and the buses appear or go at once.
- **`src/data/tourism.json` → `tourBuses`** — the cap (`max` 3), the leg and loop length caps, the
  out-and-back length, the body size (10.5 × 2.5 × 3.2 m) and three livery colours as packed
  `0xRRGGBB` numbers. They drive at the street's pace, like the line buses.
- **`src/render/vehicleMesh.ts`** — a `tour` shape of its own: a waist-high lower deck with the
  glass band, an open top deck inside a parapet, a pale rail capping the parapet, three seat rows on
  the deck, a cream destination signboard on the front and a pale band round the waist. The pale
  parts come from `trimGeometry` on their own instanced mesh (pale paint of its own, because the
  body takes the vehicle's instance colour); only the tour bus allocates it.

## Decisions worth a second look

1. **One loop shared by the buses, not one loop per landmark.** With two landmarks the loop visits
   both and the two buses start at opposite ends of it; with five landmarks it visits all five and
   the three buses are spaced round the same loop. It keeps the route count at one and makes the
   buses read as a service rather than five separate vans. If the route is too long for the loop cap
   (600 cells) the loop is cut back to fewer landmarks rather than drawing a 1,000-cell path.
2. **The bus is not a transit line.** It reuses the line-bus machinery on purpose (the keep-alive,
   no-trim, wrap behaviour), but its `lineId` is the constant `TOUR_LINE`, so nothing in the
   transport panel, the transit solve or the save treats it as a player line. Nothing is saved: like
   every other vehicle it is rebuilt from the landmarks and the roads (`traffic.md` §10).
3. **The module switch is read straight off `world.tourism`, not through the visitor solve.** That
   keeps the frame that rebuilds the vehicles cheap: no crime, rubbish or park solve for a picture.
   The default is on, matching `defaultTourism()`.
4. **The buses carry no stop, timetable or fare.** The spec asks for feedback, not a system; stops
   and lines stay the Phase 11 transit piece.

## Verified

- `npx tsc -b` and `npm run lint` clean.
- **2,217 unit tests in 135 files** passing (nine new in `src/engine/tourBuses.test.ts`: no landmark,
  one landmark, two landmarks on one loop, the five-landmark cap, a landmark with no road, the module
  switch off and back on, the car cap never trimming them, circling for 400 frames without parking,
  and a landmark built in a running city).
- `tests/e2e/phase15b-tour-buses.spec.ts` **2 passed** at 1440 px and 375 px: a Sandbox city starts
  with no bus, a monument is built on the first free cell beside the starting road, the scene's own
  vehicle totals go to one bus and stay there; at 375 px the same landmark record brings the bus with
  no sideways scroll and an empty console.
- **Played in the running game** (the browser case writes the pictures): the long red bus is on the
  street beside the monument at 1440 (`docs/reviews/img/tour-bus-1440.png`) and at phone width
  (`docs/reviews/img/tour-bus-375.png`).
- **The sightseeing body (2026-11-21)** was checked close up in the running game by laying a short
  isolated road stub beside a landmark, so the bus shuttles there: open top, pale rail, seat rows,
  signboard and waist band all read (`docs/reviews/img/tour-bus-sightseeing-1440.png`).
  `src/render/vehicleMesh.test.ts` **6 passed** (three new cases: no roof above the waist, windows
  only on the lower deck, trim carries the signboard/rail/seats/band in pale paint), full suite
  **2,292 in 138 files**, and `tests/e2e/phase15b-tour-buses.spec.ts` **2 passed** again.

## Doubts and open items

- The bus was seen in the two play-test pictures, not watched through a busy junction or at the
  farthest zooms; its size and pace reuse the transit bus's, so those were judged once for that
  piece.
- The sightseeing body is our own simple geometry, not a modelled asset: open top with a pale
  rail, seat rows, signboard and waist band, seen close up in
  `docs/reviews/img/tour-bus-sightseeing-1440.png`. At the far build zoom it is a small red box with
  a pale line, so the open top only reads once the player zooms in.
- A city whose landmarks sit on two road networks that do not meet gets a loop through the first
  group only; the others bring no bus until the roads join.
