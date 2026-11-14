# Phase 2 — Roads

> **CLAUDE-ONLY PHASE (owner rule, 2026-11-14):** only a Claude model may build or change this phase. Any other model must stop and tell the owner, except for the no-code prep step 2.0 below. See AGENTS.md, CLAUDE-ONLY PHASES.

Status: not started · Plan source: *Agent Build Spec — Original City Builder.md* section 11

**Goal:** Road catalogue, drawing, snapping, slope/angle/water checks, junctions, roundabouts, bridges, viaducts, tunnels.

## Specs used in this phase

Every spec below must be **approved** before building starts and **tested** before this phase is done.

| Spec | Status |
| --- | --- |
| [roads](../specs/roads.md) | approved |
| [road-structures](../specs/road-structures.md) | approved |
| [junctions](../specs/junctions.md) | approved |
| [bulldoze-undo](../specs/bulldoze-undo.md) | approved |

## Steps (one Claude session each, owner rule 2026-11-14 to save tokens)

| Step | What | Who | Model | Status |
| --- | --- | --- | --- | --- |
| 2.0 | Prep: check the 4 specs for gaps (mark `REVIEW:`), list every validation rule / variant / transition as a test checklist in `docs/reviews/phase-2-prep.md`, note which Phase 1 hooks roads must use (`TerrainWorld.addRoadCell`, `roadCells`, `window.__terra`). No code. | Freebuff (or Claude) | DeepSeek / Sonnet | not started |
| 2.1 | Road catalogue in data files, road graph data model, save/version hook, straight road drawing with snapping, min length, live cost, green/red hover preview, roads lock terrain. Road panel (T). | Claude | Sonnet | not started |
| 2.2 | Curves (3-point), arcs, free angle, 15° Shift snap, min curve radius, height profile (V modes, level stepper, steep override, side treatment), all "blocked" messages. | Claude | Opus | not started |
| 2.3 | Junctions and roundabouts (`junctions.md`): split roads on crossing, angle < 20° and too-close refusals. | Claude | Opus | not started |
| 2.4 | Bridges (beam/arch/cable by span), viaducts with piers, tunnels with portals, over/under passes (`road-structures.md`). | Claude | Opus | not started |
| 2.5 | Bulldoze roads with refunds and one-step undo (`bulldoze-undo.md`); street furniture (lamps, kerbs, crosswalks, lane markings). | Claude | Sonnet | not started |
| 2.6 | Finish: missing tests from the 2.0 checklist, Playwright (road drag, bridge over river, refused steep road, undo), lint/tsc/build, console clean, reference comparison, docs, "Phase 2 done" report. | Claude | Sonnet | not started |

Each step ends with tests for what it built, an owner commit confirmation, and a rewritten `docs/prompts/NEXT_SESSION_PROMPT.md` for the next step.

## Done when

- Every spec above is marked **tested** in [`/docs/specs/README.md`](../specs/README.md).
- Every validation rule, variant row and lifecycle transition in those specs has a passing test.
- Owner has played the build and approved the phase.
