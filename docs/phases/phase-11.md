# Phase 11 — Traffic and transit

> **CLAUDE-ONLY PHASE (owner rule, 2026-11-14):** only a Claude model may build or change this phase. Any other model must stop and tell the owner. See AGENTS.md, CLAUDE-ONLY PHASES.

Status: not started · Plan source: *Agent Build Spec — Original City Builder.md* section 11

**Goal:** Vehicles, pathfinding, congestion, parking, bus/tram/metro, rail, harbour, airport, taxis, bikes.

## Specs used in this phase

Every spec below must be **approved** before building starts and **tested** before this phase is done.

| Spec | Status |
| --- | --- |
| [traffic](../specs/traffic.md) | draft |
| [public-transport](../specs/public-transport.md) | draft |
| [external-transport](../specs/external-transport.md) | draft |
| [junctions](../specs/junctions.md) | approved |

## Done when

- Every spec above is marked **tested** in [`/docs/specs/README.md`](../specs/README.md).
- Every validation rule, variant row and lifecycle transition in those specs has a passing test.
- Owner has played the build and approved the phase.
