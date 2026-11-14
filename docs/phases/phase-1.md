# Phase 1 — World: terrain, maps, camera

> **CLAUDE-ONLY PHASE (owner rule, 2026-11-14):** only a Claude model may build or change this phase. Any other model must stop and tell the owner. See AGENTS.md, CLAUDE-ONLY PHASES.

Status: built and tested, waiting for owner approval (2026-11-14) · Plan source: *Agent Build Spec — Original City Builder.md* section 11

**Goal:** Height map, ground types, water, terrain tools with cost and blocking, map picker and New City wizard, camera controls.

## Specs used in this phase

Every spec below must be **approved** before building starts and **tested** before this phase is done.

| Spec | Status |
| --- | --- |
| [terrain](../specs/terrain.md) | tested (Phase 1 slice) |
| [maps-new-city](../specs/maps-new-city.md) | tested (Phase 1 slice) |
| [hud-toolbar](../specs/hud-toolbar.md) | tested (Phase 0 + Phase 1 slice) |

## Plan (2026-11-14)

1. **World data.** Add `balance.json → terrain` numbers (8 m cells, 400 m / −60 m limits, costs, brush sizes and strengths, slope tiers), `terrain.json` (10 ground types and 14 tool rows) and `maps.json` (four maps, sizes, seeds, generator descriptors, edge connections, start hints and original scenery).
2. **World engine.** Build `TerrainWorld`: corner height grid, ground-type cells, water levels, trees, scenery occupancy, road/building occupancy hooks, treasury and city metadata. Add a deterministic map generator for Green Valley, Tea Slopes, Coral Bay and Twin Lakes, with a Web Worker for 128/256/384 generation and a sync fallback used by tests.
3. **Terrain editor.** Add pure tools for raise, lower, level, smooth, slope, flat lot, pond, lake, canal, fill water, beach, hill, mountain and erosion. Every tool has a footprint preview, cost estimate, blocked reason and soft/hard brush edge. One stroke = one undo step with exact refund; later builds on the same cells block undo. Hill/Mountain stay locked below 500 residents in Classic/Tough and are free in Sandbox (owner choice A, 2026-11-14).
4. **New City wizard.** Three steps: map, city details, start. Four original maps with per-map sizes, name validation, style pen (American Hometown default, owner decision 2026-11-14), mode, difficulty, start year and summary. Loading shows staged text and tips, then opens the world. Scenery buildings are marked not player-built (owner choice A).
5. **Rendering and HUD.** Chunked heightmap meshes with ground-type colours, water slabs, low-poly trees, original scenery buildings, elevation view, camera limits above terrain, Home to centre, and the green/red hover preview on every terrain tool. HUD shows city name, year, money (∞ in Sandbox), population and approval; Esc/tool/panel order is unchanged.
6. **Tests and verification.** Unit tests for every tool variant, cost, brush variant, blocked case, map × size, wizard validation and lifecycle, undo and preview. Browser tests for the wizard, each terrain tool panel, green/red previews and a real raise/lower stroke. Run lint, typecheck, unit tests, browser tests, build and the game; fix every console error.
7. **Docs.** Mark terrain, maps-new-city and hud-toolbar built/tested (Phase 1 slice) in the specs index; update PROGRESS, DECISIONS and ASSETS; copy this prompt to `docs/prompts/old/` and rewrite `NEXT_SESSION_PROMPT.md` for Phase 2.

## Progress (2026-11-14, finished; approved by the owner 2026-11-14)

- Steps 1–7: **done**. The engine bugs found while testing were fixed (undo data was wiped after a stroke, pond/beach charged every frame, Level/Pond chased a moving start height, a 2-wide canal was one cell too long, Coral Bay had no sea, the 24×24 demo world is no longer used).
- Tests: 465 unit tests and 28 browser tests pass; lint, type check and build are clean; no console errors.
- Reference comparison done: [`docs/reviews/phase-1-vs-reference.md`](../reviews/phase-1-vs-reference.md) (0 rows below, 4 owner questions).
- Not part of this phase and untouched: the American Hometown building models (`src/models/**` etc.).

## Done when

- Every spec above is marked **tested** in [`/docs/specs/README.md`](../specs/README.md).
- Every validation rule, variant row and lifecycle transition in those specs has a passing test.
- Owner has played the build and approved the phase.
