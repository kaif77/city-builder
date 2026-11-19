# Phase 13 — Styles and catalogue

Status: **13 and 13B built and tested (2026-11-19)** — P-13.1 (city styles), P-13.2 (districts), P-13.3 (building
catalogue), P-13.4 (decoration & surfaces) and the three carried items (manager, policy effects, district labels).
Every 13B question is answered 1a–19a and the player-facing six 1a–6a / 5c (DECISIONS 2026-11-19). Waiting on the
owner's play and **"Approve phase 13"**.
Plan source: *Agent Build Spec — Original City Builder.md* section 11.

**Goal:** Styles, districts, catalogue growth, decoration and surfaces.

## Why the phase was split (owner asked for a plain answer, 2026-11-19)

All four pieces in one session is **not** realistic at this project's bar — every piece needs tests for
every rule, a play-test at 1440 px and 375 px, `lint` + `tsc -b` + unit + browser + build, a Claude review
note and a test-queue row. The two big engine pieces (a style pen that reaches the renderer, and districts
with painting, taxes, policies, heritage and protection) are a session on their own. So:

| Phase | Piece | Why here |
| --- | --- | --- |
| **13** (built) | P-13.1 City styles | Needs districts to paint a pen onto; built first. |
| **13** (built) | P-13.2 Districts | The heart of the phase: painting, names, colours, taxes, policies, heritage. |
| **13B** (next) | P-13.3 Building catalogue | Needs the landmark system (5 landmark cards with city-wide bonuses) and its own preview sheet. |
| **13B** (next) | P-13.4 Decoration & surfaces | Needs ~35 new prop models and a surface-material renderer; art-heavy, so it gets its own session. |

The owner's "all recommended" answers (2026-11-19) approved all four specs, so nothing is blocked —
13B is a schedule split, not an approval one.

## Specs used in this phase

Every spec below must be **approved** before building starts and **tested** before its piece is done.

| Spec | Status | Built |
| --- | --- | --- |
| [city-styles](../specs/city-styles.md) | approved (2026-11-13) · **tested for the Phase 13 slice** | ☑ P-13.1 |
| [districts](../specs/districts.md) | **approved 2026-11-19** · **tested for the Phase 13 slice** | ☑ P-13.2 |
| [building-catalog](../specs/building-catalog.md) | **approved 2026-11-19 · tested 2026-11-19** | ☑ P-13.3 |
| [decoration-surfaces](../specs/decoration-surfaces.md) | **approved 2026-11-19 · tested 2026-11-19** | ☑ P-13.4 |

## Done when

- Every spec above is marked **tested** in [`/docs/specs/README.md`](../specs/README.md).
- Every validation rule, variant row and lifecycle transition in those specs has a passing test.
- Owner has played the build and approved the phase.

## The pieces

### ☑ P-13.1 City styles (built 2026-11-19)

- [x] `src/data/styles.json` gained the unlock ladder (`freeAtStart: 4`, `stepResidents: 2,000`).
- [x] `src/engine/styles.ts`: the four pens, each pen's gate, `styleUnlocked`, `styleRefusal`
      (`msg.lock.style`), `styleChoices`, the neutral fallback that logs once per style/category, and
      `styleLook` (the wall/roof/accent a style gives each zone type).
- [x] The renderer paints a grown building with its district's pen (`src/render/buildingMesh.ts`).
- [x] The style chip row in the Districts panel, with a locked pen greyed out and its gate written on it.
- [x] Ctrl/⌘ + 1…9 picks a pen for the district in hand.
- [x] `src/engine/styles.test.ts` — 13 cases.

### ☑ P-13.2 Districts (built 2026-11-19)

- [x] `src/data/districts.json`: 64-district cap, 24-letter names, brushes 1/3/5, ±5-point tax window,
      30-year heritage rule with +5 % land value and −3 approval on revoke, Rebuild now at 10 % over 7 days.
- [x] `src/engine/districts.ts`: create, rename, colour, style, taxes, policies, heritage, delete, merge,
      painting plan + command, Rebuild now, the daily pass, and the save block.
- [x] `src/engine/heritage.ts`: the two answers other engines need without importing the districts engine.
- [x] `world.districts` + `world.districtCells` + `districtRevision`; save **version 22** and its migration.
- [x] `budget.ts` charges a building its district's rate; `landValue.ts` gives heritage +5 %;
      `approval.ts` takes the −3 revocation hit for one day; the bulldozer refuses a heritage building.
- [x] `policies.ts → toggleDistrictPolicy` for a district's own rows.
- [x] `DistrictsPanel.tsx`, the district overlay (`districtMesh.ts` + `CityScene`), the `X` hotkey and the
      More → Districts route, and the brush hover preview.
- [x] `src/engine/districts.test.ts` — 28 cases; `tests/e2e/phase13.spec.ts` — 2 browser cases.

### ☑ P-13.3 Building catalogue (built 2026-11-19)

Everything in [building-catalog](../specs/building-catalog.md) that is not already in the game: the search
panel (`/`), the "New" badge, the variant rows, the five landmark cards and their city-wide bonuses, and
the post-MVP growth of the card list.

**Answers (1a–9a):** approval + shop income instead of tourism; one landmark per city; a Landmarks tab;
`/` searches every card; the New badge reads a saved seen list; the variant stepper gains colour swatches;
post-MVP cards are data-only on approved models; all prices read the existing card functions; the landmark
unlocks are 6,000 / 8,000 / 9,000 / 12,000 / 15,000 residents.

- [x] `src/data/landmarks.json` — five cards (monument, courthouse, depot, theatre, stadium) with the
      tabled prices, sizes and bonuses. Sizes corrected to the approved table (1×1 · 3×3 · 4×2 · 2×3 · 5×5).
- [x] `src/engine/landmarks.ts` — one per city, placement, undo, and the approval / land-value / shop-income
      bonuses the other engines read.
- [x] `src/engine/catalogue.ts` — one searchable index over placed, service, landmark, decor and surface
      cards, plus the saved seen list behind the New badge (landmarks, yard pieces and surfaces, answer 3a).
- [x] `CataloguePanel` (opened with `/` or the left rail's search button), the Landmarks panel (N), and the
      swatch strip in `PlacePanel`. The building cards' looks are already swatch-based through the card's
      own `looks`; the strip reads them and shows the one in hand.
- [x] `src/render/landmarkMesh.ts` draws the five own-shape landmarks; no new model file was added.

### ☑ P-13.4 Decoration & surfaces (built 2026-11-19)

The starter decor set, the yard decor tabs, the surface brush and its materials, and the land-value bonus.

**Answers (10a–15a):** decor snaps to the tile grid; +0.5 within 32 m capped at +5; 32 items in 7 tabs;
8 materials × 3 colours at the tabled prices; brush / rectangle / fill only; surfaces are cosmetic.

**Player-facing answers (2026-11-19, second list):** 1a one colour per material in v1 (colour choice in 13C);
2a single decor placement, no rotation stored in v1, row/scatter/copy/eyedropper/size/height in 13C;
3a the New badge covers landmarks, decor and surfaces; 4a the manager is hired in Region → Manager;
**5c the manager buys the shortfall and takes its fee and does not promise funding** (overrides 16a's
funding sentence); 6a search covers name and category, no empty filters.

- [x] `src/data/decor.json` — 7 tabs and 32 items with prices, heights, colours and the 50,000-item cap.
- [x] `src/data/surfaces.json` — 8 materials, 3 colours each, price per tile.
- [x] `src/engine/decor.ts` — grid placement, refusals, undo, bulldoze removal, the +0.5 / 32 m / +5 field,
      and the refund for a prop a growing building displaces (`buildings.ts`).
- [x] `src/engine/surfaces.ts` — brush, rectangle and fill plans over one saved material map (material and
      colour in one number), each stroke one undo step.
- [x] The Yard panel (V), the Surfaces panel, the green/red hover preview for both, and the renderers
      (`decorMesh.ts`, `surfaceMesh.ts`).

### ☑ Carried items (built 2026-11-19)

- [x] **District manager (16a, modified by 5c):** 6,000-resident unlock, hired in Region → Manager, 2 % of the
      district's taxes every 30 days (minimum 200 ◉), the power/water shortfall bought at the market price, and
      take-back at any time. **5c:** it no longer promises 100 % funding, because service funding is per service
      and a per-district pass was dropped rather than half-built; the screen says exactly what it buys.
- [x] **Policy hooks (17a):** `highRiseBan` (+5 land value), `neighbourhoodWatch` (−15 % crime) and
      `nightShopHours` (+10 % shop income, +10 % noise) act inside their district; all three rows read `built: true`.
- [x] **District labels (18a):** canvas sprites above the ground, 64 at most, from the medium zoom out, switched
      in the Layers panel (`label.*.title/on/off`).

## Carried from Phase 13 into 13B — answered, building

1. **The district manager** (2 % fee, 6,000-resident unlock) was designed but not built; 13B builds it under
   answer 16a.
2. **The three district policies** were plumbed but their effects waited; 13B builds the land-value, crime
   and shop-income hooks under answer 17a and flips their `built` flag.
3. **No shipped style is locked today** (four free at the start), so `msg.lock.style` is proved by the
   engine's tests with a gated pen rather than by a card in a real save.

## 5-line plan for 13B (owner's go, 2026-11-19)

1. **Catalogue:** landmark data + engine, one searchable index and the saved seen list, then the `/` overlay
   and the swatch strip on the cards.
2. **Decor:** `decor.json` (7 tabs, 32 items), grid snapping, undo, and the +0.5 / 32 m / +5 field read by
   land value.
3. **Surfaces:** `surfaces.json` (8 materials × 3 colours), one saved material map, brush / rectangle / fill
   plans and commands.
4. **Carried items:** the manager's hire / fee / shortfall / take-back rules, the three district policy hooks,
   and district name sprites.
5. **One save bump to 23**, tests for every rule, a 1440 px and 375 px play-test, the review notes, the test
   queue row and the PROGRESS entry.

## 13B built — what shipped (2026-11-19)

- **On screen:** the `/` catalogue overlay (search, the New badge, prices read from each system), the left rail's
  search button with a count of unseen cards, the **Landmarks** panel (N) with five cards, the **Yard** panel (V)
  with seven tabs and 32 pieces, the **Surfaces** panel with eight materials × three colours and the three tools,
  the green/red hover preview for all three, and the Region panel's **Manager** tab (hire / fee / shortfall /
  take back). District names now float on the map from the medium zoom, switched in Layers.
- **Rules:** one landmark of each per city with its own bonuses; decor on the tile grid at +0.5 within 32 m
  capped at +5; decor displaced by a growing building refunded; the manager's 2 % fee every 30 days with the 200
  minimum; surfaces cosmetic, one number a cell.
- **Save:** version 23 already carried the five blocks from the engine session; nothing new was added in the
  player-facing half (no decor rotation — owner's words), so a v22 city still loads and a v23 city round-trips.
- **Checks:** `npm run lint` clean, `npx tsc -b` clean, **1,764 unit tests in 103 files**, `npm run build` clean,
  and `npx playwright test tests/e2e/phase13b.spec.ts tests/e2e/phase13.spec.ts --workers=1` **4 passed**
  (1440 px and 375 px, empty console in every case).
- **Moved to 13C:** surface colour picking, decor row/scatter/copy/eyedropper/size, decor rotation (stored), the
  surface circle and line tools, the post-MVP catalogue cards (each needs an approved model), and the full
  139-item decor library. None of them is promised by a card in this build.
- **Review pass before committing:** dead code was removed (the always-true `NEW_KINDS`, the ungated decor lock
  branch, the unused `decorValueAt`/`surfaceColourOf`, the unused stroke argument, the duplicated cell check), the
  manager's 200 ◉ minimum and 30-day period moved into `districts.json`, and one real gap was closed: a landmark
  built over a yard prop now displaces and refunds it, with undo putting both back.
- **Not checked by eye:** the frames were not reviewed on screen; the browser cases drive the real build and
  assert the counts and console only.

## Play-test pass after the commits (2026-11-19)

Played at 1440 x 900 and 375 x 740. One real bug fixed: **no press started a district paint** — `DISTRICT_TOOL`
was missing from `CityScene`'s stroke list and from its released-over-a-panel abort list, so a district could
not be painted at all; the browser case had only asked for the word "tiles". The catalogue button moved from
the top bar (which overflowed at 1440 px) to the left rail; the Yard tab keys, the "1 card"/"1 cell" plurals,
the Fill cap hint, the fill-on-a-road reason and the Sandbox manager message were corrected; the landmark undo
record now reports what was paid after a displaced prop's refund, and a hand-edited save cannot stack two
props on one tile. Checks after the pass: lint clean, `tsc -b` clean, **1,764 unit tests in 103 files**, build
clean, 4 browser cases passed. Details: `docs/reviews/phase-13b-playtest.md`.
