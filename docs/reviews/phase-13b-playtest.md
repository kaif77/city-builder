# Phase 13B — play-test at 1440 px and 375 px, and a fresh-eyes pass (Freebuff, 2026-11-19)

The committed Phase 13B build was played in a real Chromium against `npm run build` + `vite preview`,
at 1440 × 900 and 375 × 740, with every case asserting an empty console. The browser cases in
`tests/e2e/phase13b.spec.ts` and `tests/e2e/phase13.spec.ts` are the repeatable part; the frames
were also looked at by eye (screenshots in `docs/reviews/img/phase-13b/`).

## What was played, at 1440 px

| Piece | How | Result |
| --- | --- | --- |
| Catalogue | `/`, type `monu` | Modal opens, one row: **LANDMARK · Founders' Monument · ◉ 3,000**, the count line reads "1 card" |
| Landmarks | `N`, pick the monument, click a field | Toast "Founders' Monument built", the card says **Built**, the count reads "1 of 5 landmarks built", `Ctrl+Z` returns it to 0 |
| Yard | `V`, pick a bench, click a tile | Panel shows seven tabs, 32 pieces, "0 of 50,000", the piece lands on the grid, undo removes it |
| Surfaces | brush, rectangle, fill | Brick rectangle painted its cells, a fill on open ground painted 4,096 cells (the data cap) and said so, undo restored the ground |
| Manager | Region → Manager | "Unlocks at 6,000 residents · 0 of 6,000", the sandbox note, no dead buttons |
| District names | create a district, paint, Layers → District names | "Old Town" stands over the district's middle with its colour bar (screenshot), hidden close in, switched off in Layers |

At 375 px the same browser case opens every new panel and the catalogue overlay, checks each fits the
screen and taps the rail's search button (a phone has no `/` key).

## Problems found, and what was done

1. **The Yard panel printed raw keys** (`decor.tab.garden`, …). `decor.json` asks for `decor.tab.*`
   and the locale held `decor.tabs.*`. Renamed the locale keys to `decor.tab.*`; the panel now reads
   Garden, Seating, Water, Lighting, Play, Market, Street.
2. **District painting did nothing at all.** `CityScene`'s pointer-down only starts a stroke for a
   fixed list of tools, and `DISTRICT_TOOL` was not in it (nor imported), so no paint ever started —
   a press fell through to the click handler, which returns early for the district tool. The browser
   case had only asserted `toContainText('tiles')`, which "0 tiles" satisfies, so it never caught it.
   Fixed: `DISTRICT_TOOL` added to the stroke list and to the "released over a panel" abort list, and
   the browser case now requires a non-zero tile count (`/[1-9]\d* tiles/`) in both Phase 13 and 13B.
3. **The top bar overflowed at 1440 px** once the catalogue button was added: labels ran into each
   other ("NO UTILITY·APPROVAL·NOTIFICATIONS·SEARCH"). Measured: the bar wants ~1,495 px at 1440 and
   ~1,450 px at 1280 before the search button. Fixed by **moving the catalogue button to the left
   rail** (a magnifier with the unseen count as its badge), where it also works on a phone because
   the rail turns into a row. The search itself is unchanged; only its home moved. Say the word if
   you would rather have it back in the top bar and a tighter top bar instead.
4. **"1 cards"** in the catalogue header and **"1 cells painted"** in the Surfaces panel. Both are
   now real plurals (`catalogue.results_one/_other`, `surface.count_one/_other`,
   `surface.live_one/_other`).
5. **The fill tool's cap was invisible.** A fill on a large field stops at 4,096 cells and said only
   "4096 cells painted". The Fill hint now names the cap from `surfaces.json`.
6. **A fill pressed on a road said "blocked"** instead of naming the road. `surfaceFill` now returns
   the pressed cell alone when it cannot be painted, so the plan reports `msg.surface.onRoad`.
7. **Manager in Sandbox answered with a policy message** ("No policies in Sandbox") that had nothing
   to do with hiring. New `msg.manager.sandbox`: "Sandbox needs no manager: power and water cost
   nothing here." The panel's own sandbox line already said a manager is free, and no hire buttons
   are offered in Sandbox, so nothing else changed.

## Fresh-eyes pass over the new engine code

| Looked at | Found | Done |
| --- | --- | --- |
| `landmarks.ts` | The undo record reported `-plan.price` although the step charges `price − refund` when a yard prop is displaced | `moneyDelta: -charge`, with a test |
| `surfaces.ts` | A fill that starts on a road returned `[]`, losing the reason | Returns the one cell; test asserts `msg.surface.onRoad` |
| `decor.ts` | A hand-edited save could stack two props on one tile | The loader skips a tile already holding a prop |
| `manager.ts` | Sandbox refusal used the policy key (see 7) | New key |
| `decorLandValueField` / `landmarkLandValueField` | Each allocates one `Float32Array(size²)` per call | Left as is: both are read only from `computeLandValue`, which is itself a full-grid pass, so this adds two allocations to a pass that already makes several |
| `managerShortfall` | Counts unserved buildings, not units, because `UtilityReport.byBuilding` is boolean | Recorded as a doubt, already in the queue row |
| District label sprites | Only rebuilt when `districtRevision` moves; painting calls `touchDistricts`, so it does | No change; the browser case now asserts one sprite standing and visible |

## Checks after the fixes

- `npx tsc -b --force` clean, `npm run lint` clean.
- `npx vitest run` — **1,764 passed in 103 files**.
- `npm run build` clean (bundle-size warning only).
- `npx playwright test tests/e2e/phase13.spec.ts tests/e2e/phase13b.spec.ts` — **4 passed**, empty
  console in each, 1440 px and 375 px.

## Still not checked

- Hiring a manager needs 6,000 residents; the unlocked branch is unit-tested and shown as locked in
  the browser. The unlocked/hired screen has not been seen in play.
- The whole browser suite was not re-run, only the Phase 13 and 13B cases.
- No phone hardware was used; 375 px is the emulated viewport the project uses elsewhere.

## Second pass, same evening (the audit the owner asked for)

Re-played the committed build at 1440 × 900 and 375 × 740 looking for what the first pass and the
commits had left. Three things were wrong in play, all now fixed with tests:

1. **A refused placement said the wrong thing.** A red pill for a landmark, a yard piece or a surface
   printed the card's own line ("Founders' Monument · Footprint 1 × 1 · free", "Brick · 0 cells · free")
   with no reason, while every other tool shows the refusal. The pill and the panel's status line now
   read "This city already has its landmark." / "These cells already have this surface." whenever the
   hover is red. The Phase 13B browser case asserts it right after the monument is built.
2. **The Landmarks panel printed its hint twice** while a card was in hand. The duplicate paragraph is
   gone; the status line still carries the hint before the first hover.
3. **The manager tab in Sandbox was wrong on both counts**: it offered the 6,000-resident gate (which a
   Sandbox city can never pass, because hiring is refused there) and the generic "trade and joint
   projects cost nothing" note that belongs to the other tabs. The tab now says only "Sandbox needs no
   manager: power and water cost nothing here." with no gate, no progress and no fee.

Also adjusted by eye: a district name was a fixed 512 px slab, so "Old Town" painted a wide black
rectangle over a third of the screen. The label is now measured and drawn as a compact rounded chip
(~115 × 38 px at the 400 m zoom) in the district's colour, so short names no longer reserve empty space.

Checks after the second pass: `npx tsc -b` clean, `npm run lint` clean, **1,790 unit tests in 103 files**,
`npm run build` clean, `npx playwright test tests/e2e/phase13b.spec.ts tests/e2e/phase13.spec.ts
--workers=1` **4 passed** at 1440 px and 375 px with an empty console. Not verified: the hired manager
screen (needs 6,000 residents) and the full browser suite.
