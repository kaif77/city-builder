# Phase 2 — Roads

> **CLAUDE-ONLY PHASE (owner rule, 2026-11-14):** only a Claude model may build or change this phase. Any other model must stop and tell the owner. See AGENTS.md, CLAUDE-ONLY PHASES.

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

## Done when

- Every spec above is marked **tested** in [`/docs/specs/README.md`](../specs/README.md).
- Every validation rule, variant row and lifecycle transition in those specs has a passing test.
- Owner has played the build and approved the phase.
