# Phase 13 — Styles and catalogue

Status: **part built (2026-11-19)** — P-13.1 (city styles) and P-13.2 (districts) are built and tested;
P-13.3 (building catalogue) and P-13.4 (decoration & surfaces) moved to **Phase 13B**.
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
| [building-catalog](../specs/building-catalog.md) | **approved 2026-11-19** | ☐ Phase 13B |
| [decoration-surfaces](../specs/decoration-surfaces.md) | **approved 2026-11-19** | ☐ Phase 13B |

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

### ☐ P-13.3 Building catalogue (Phase 13B)

Everything in [building-catalog](../specs/building-catalog.md) that is not already in the game: the search
panel (`/`), the "New" badge, the variant rows, the five landmark cards and their city-wide bonuses, and
the post-MVP growth of the card list.

### ☐ P-13.4 Decoration & surfaces (Phase 13B)

The starter decor set, the yard decor tabs, the surface brush and its materials, and the land-value bonus.

## Carried into Phase 13B (assumed, owner to confirm — see DECISIONS 2026-11-19 — Phase 13)

1. **The district manager** (2 % fee, 6,000-resident unlock) is designed but **not built**; it waits in 13B.
2. **District policies are plumbed but their effects wait**: `highRiseBan`, `neighbourhoodWatch` and
   `nightShopHours` are still `built: false` in `policies.json`, because land-value, crime and shop-income
   hooks are 13B work. The rows show in the district card greyed out with the spec's own note.
3. **No shipped style is locked today** (four free at the start), so `msg.lock.style` is proved by the
   engine's tests with a gated pen rather than by a card in a real save.
