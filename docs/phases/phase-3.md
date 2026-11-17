# Phase 3 — Zones, lots and buildings

Status: **Phase 3 built 2026-11-16 (P-3.1 to P-3.7, unreviewed by Claude) — approved by the owner 2026-11-17** · Plan source: *Agent Build Spec — Original City Builder.md* section 11

**Goal:** Zone brushes, lots, construction states, placed and stretchable buildings, bulldoze refunds, undo.

## Specs used in this phase

Every spec below is **approved** and must be **tested** before this phase is done.

| Spec | Status |
| --- | --- |
| [zoning](../specs/zoning.md) | approved (2026-11-16) |
| [buildings](../specs/buildings.md) | approved (2026-11-16; **levels and decline are Phase 7**) |
| [bulldoze-undo](../specs/bulldoze-undo.md) | tested (Phase 0 + Phase 2 slice: roads; buildings added here) |

## Owner decisions behind this phase (2026-11-16)

- Both specs are approved **as written**: zoning is **free**; an idle lot decays to unzoned after **60 days**; a
  building on a re-zoned cell is "wrong zone" and is abandoned after **7 days**; the 14-row building level table
  is the **starting balance** (tuned while playing); decline is **7 / 14 / 30 days**; a move after people have
  moved in costs **25 %**; construction takes about **0.5–2 days**.
- **Power and water do not exist yet** (Phase 4). In Phase 3 a lot needs **road access + demand only**; the
  utility requirement sits behind the data flag `zoning.requiresUtilities` / `buildings.requiresUtilities`
   (off), which Phase 4 turns on. No rule is rewritten when it does.

## Owner decisions on the Phase 3 finish (2026-11-17)

- **Phase 3 approved.** The owner accepted the Phase 3 done report. The P-3.6 finish work stays **uncommitted**
  until the owner confirms a commit in chat (2026-11-17: "don't commit yet").
- **Outbreak (zombie) mode excluded from the MVP** — owner instruction 2026-11-17, recorded in DECISIONS and
  `outbreak-mode.md`. No zombie feature in any MVP phase.
- **Model height:** keep each model's own height. A 6-floor apartment card draws the 3-storey Stacked Flats at the
  model's own height (shrunk to fit a larger lot, never stretched to the card's floors). Revisit in Phase 13.
- **Resizing a full building:** keep today's **move-only** rule until Phase 7, where decline and eviction live.
- **Zone thumbnails and a building inspector:** not pulled forward — thumbnails are Phase 13 art, the inspector is
  Phase 8.

## Work split (one row = one session)

Phase 3 is **not** a Claude-only phase. Every piece is built by **Freebuff** under the FREEBUFF HAND-OFF RULE,
marked "unreviewed by Claude" in `docs/PROGRESS.md`, and gets a row in `docs/reviews/CLAUDE_TEST_QUEUE.md`.
Order matters: each piece assumes the one above it.

| Piece | What | After | Status |
| --- | --- | --- | --- |
| P-3.1 | **Zone data, painting rules and the rectangle brush.** `zones` byte array in the world, the 4-cell square frontage rule, refusals (`noRoad`, `water`, `tooSteep`, `lock.population`) with occupied cells skipped and counted, the overlay (one merged mesh, type colours + colour-blind patterns), the live label, the green/red hover footprint, `Z` + the Zones panel (types, densities, De-zone), and **one undo step per stroke**. De-zone and the density locks came with it. Tests: every rule above, hover both colours, undo, save round trip (no migration needed — the field existed since v2), plus the panel and 4 browser cases. **Also fixed two play-test bugs:** the zone tool never started a stroke in `CityScene`, and the overlay was drawn off-centre. | — | done 2026-11-16, **unreviewed by Claude** (`docs/reviews/p-3.1-for-claude-review.md`, pictures `docs/reviews/img/p31-*.png`) |
| P-3.2 | **The other brushes.** Fill (an enclosed block, refused with a reason when the block is open), freehand paint along a road (a strip that follows the pointer, one undo step), and the panel's brush buttons (Rectangle / Fill / Paint) with Shift+R / Shift+F / Shift+P while the panel is open. De-zone takes the same brushes. Deferred to the piece that owns the data: **60-day idle decay** to P-3.3 (it needs lots) and **re-zoning under a building / "wrong zone"** to P-3.4 (it needs buildings). Tests: fill zones a closed block and refuses an open one, fill refuses a road or water start, paint follows a zig-zag and writes a crossed cell once, one undo per stroke, the buttons and the per-brush hint. | P-3.1 | done 2026-11-16, **unreviewed by Claude** (`docs/reviews/p-3.2-for-claude-review.md`, pictures `docs/reviews/img/p32-*.png`) |
| P-3.3 | **Lots.** Painted cells group into rectangles of 1×1 to 4×4 along the frontage (shapes from the city seed), each lot stores the road cell it faces and its side, waits with an amber marker, loses access (red marker, not buildable) when that road goes and gets it back with a new road; a lot never spans two zones, and undo restores the previous grouping. A waiting lot with no growth for **60 game days** goes back to unzoned as one undo step. Lots are rebuilt from the zone bytes, so **no save change and no migration**. Tests: shapes and coverage, seed determinism, frontage, bulldoze → no access → new road → waiting, re-zone split + undo, 59/60-day decay + undo, blocked lots never decay. | P-3.2 | done 2026-11-16, **unreviewed by Claude** (`docs/reviews/p-3.3-for-claude-review.md`, pictures `docs/reviews/img/p33-*.png`) |
| P-3.4 | **Grown buildings, construction and population.** A waiting lot with road access and demand starts construction, takes its configured days **only while the clock runs**, shows a scaffold, then becomes Built L1 and adds residents or jobs over one day; the building is saved and reloaded. Includes **simple original parametric forms** per zone type and density (our own art; the catalogue detail and the American models are Phase 13 — do not touch `src/models/**`), a **minimal demand hook** (sandbox: demand on; classic: a small rule) that Phase 7 replaces with the real [population-demand](../specs/population-demand.md) model, and **re-zoning a cell under a building** ("wrong zone": the building keeps running, will not upgrade, and clearing the mark when its own zone is painted back). Tests: growth happens only with road + demand, construction pauses with the clock, completion adds residents, save/reload keeps the building, bulldoze of a built building pays nothing (grown). | P-3.3 | done 2026-11-16, **unreviewed by Claude** (`docs/reviews/p-3.4-for-claude-review.md`, pictures `docs/reviews/img/p34-*.png`) — includes save version 5, and the demand stand-in Phase 7 replaces. Deferred: wrong-zone abandonment after 7 days (Phase 7 decline). |
| P-3.5 | **Placed buildings.** The Housing / Shops / Offices / Industry cards (`Y U O J`), drag an outline with a green/red footprint and live size, **stretch** (min/max per card), floors `[` `]`, wing (Shift+drag), cut (Ctrl+drag), rotate front (**R**), variant (**Tab**), price scaling with size, every validation row of the spec, and bulldoze / refund / undo (placed same day 100 %, later 50 %). Tests: one per validation row, price scales, rotate and variant, undo of place / stretch / move, refund rules. | P-3.4 | **steps 2–4 built 2026-11-16** (panel, footprint, refusals; stretch, floors, front, look; wing, cut, move) — unreviewed by Claude, `docs/reviews/p-3.5-for-claude-review.md`. **Nothing left in P-3.5.** |
| P-3.7 | **Model hookup slice (owner request 2026-11-16): one approved American Hometown model per card at the card's default size.** Each Building card shows the approved model that matches it (cottage → Clapboard Family Home, corner shop → Corner Diner, and so on) and a hand-placed building of that card's **default size and floors** draws that model instead of the parametric shape. Stretched outlines, other floors and grown lots keep the parametric form. The 40 models in `src/models/**` are **read-only** here (`buildLod`/`build` are called, never edited); a small adapter bakes each model's LOD0 into the game's merged vertex buffer, so the city stays one draw call. Tests: the card→model map is complete and each id exists in `americanModels.json`; a default-size placed building draws its model's triangle/colour signature; a stretched one falls back to the parametric form; the merged mesh still has one buffer and no materials. **Not in this piece:** LOD switching by distance, colour variants in game, thumbnails, instancing, the full catalogue (Phase 13). | P-3.5 | **built 2026-11-16** (unreviewed by Claude — `docs/reviews/p-3.7-for-claude-review.md`) |
| P-3.6 | **Phase finish:** bug hunt over every new tool, the missing tests from the specs' aspect 17, the reference comparison ([REFERENCE_COMPARISON](../standards/REFERENCE_COMPARISON.md)) written to `docs/reviews/phase-3-vs-reference.md`, lint / `tsc -b` / unit / browser / build, console clean, specs marked **tested**, PROGRESS + DECISIONS + phase-3 report, and the **"Phase 3 done"** report in the four parts AGENTS.md asks for. | P-3.7 | done 2026-11-16 | **done 2026-11-16** (bug hunt, B-08 fixed, specs tested, reference comparison; unreviewed by Claude — `docs/reviews/p-3.6-for-claude-review.md`) |

Each piece ends with: tests for every rule it touches (failing first), a play-test in the running game
(desktop and 375 px, console empty), `npm run lint`, `npx tsc -b`, `npx vitest run`,
`E2E_PORT=4391 npx playwright test`, `npm run build`, a `docs/reviews/p-3.N-for-claude-review.md`, the PROGRESS
entry marked "unreviewed by Claude", a Claude-test-queue row, and a rewritten
`docs/prompts/NEXT_SESSION_PROMPT.md`. The owner confirms every commit in chat.

## Done when

- Every spec above is marked **tested** in [`/docs/specs/README.md`](../specs/README.md).
- Every validation rule, variant row and lifecycle transition in those specs has a passing test (the level and
  decline rows belong to Phase 7 and are listed as deferred).
- Owner has played the build and approved the phase.
