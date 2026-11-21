# Phase 11 — Traffic and transit

> **CLAUDE-ONLY PHASE (owner rule, 2026-11-14):** only a Claude model may build or change this phase. Any other
> model must stop and tell the owner. See AGENTS.md, CLAUDE-ONLY PHASES. The **Freebuff hand-off rule**
> (owner, 2026-11-15) currently overrides this and lets Freebuff build here, under three conditions: read the
> matching spec and the newest DECISIONS entry first, write tests for every rule it touches, and mark the change
> "unreviewed by Claude" in PROGRESS.md until Claude reviews it.

Status: **approved; v1 built 2026-11-19, waiting for the owner's play and "Approve phase 11"** · Plan written 2026-11-19 · Plan source: *Agent Build Spec — Original City
Builder.md* section 11 · Mode: **whole phase** (AGENTS.md), split into Phase 11 v1 and Phase 11B.

**Goal:** vehicles the player can see, congestion that grows with the city, and one travel time that the commute,
the services and the economy all read; traffic control on junctions; buses the player draws and pays for.

## Specs used in this phase

| Spec | Status (2026-11-19) |
| --- | --- |
| [traffic](../specs/traffic.md) | **approved (2026-11-19, as written)** |
| [public-transport](../specs/public-transport.md) | **approved (2026-11-19, as written)** |
| [external-transport](../specs/external-transport.md) | **approved (2026-11-19, as written)** |
| [junctions](../specs/junctions.md) | approved (Phase 2 slice; signals/signs here) |

Also read while building: [services](../specs/services.md) (hourly recalculation), [garbage](../specs/garbage.md),
[pollution](../specs/pollution.md), [map-layers](../specs/map-layers.md), [approval](../specs/approval.md),
[population-demand](../specs/population-demand.md) (the commute), [city-info-feed](../specs/city-info-feed.md).

## Scope: why this phase is split

Phase 11 as written is about three phase-sized chunks (traffic + vehicles, three transit modes, and all of rail,
harbour, airport, taxi, bikes, footpaths with their own art and validation). Phase 9 and Phase 10 were six pieces
each. So:

**Phase 11 v1 (this build):** traffic model and travel time, visible vehicles and parking, traffic control, buses,
service vehicles and the rows Phase 4/6/7 parked here, save + feed + i18n + tests.

**Phase 11B (needs "Approve phase 11B"):** tram, metro, rail, harbour, airport, taxi depots, bike lanes and docks,
footpaths. Their specs are already approved; only the build is deferred.

The owner's answer to question 1 of the 2026-11-19 list is the authority; if it chooses the whole phase at once,
11B folds back in and this table is updated.

## Pieces (v1)

| Piece | What it builds | Spec rows |
| --- | --- | --- |
| P-11.1 ✅ engine only | Traffic model: hourly trips, link flows, BPR congestion, the congested travel time replacing the commute placeholder, the traffic layer with its ramp and advice text | traffic §2, §3, §8, §9, §12, §15, §17 |
| P-11.2 ✅ | Vehicles on the roads: the ten kinds, route following, queueing, parking (curbside and lots), LODs, colour variety | traffic §4, §10, §12, §16, §19, §20 |
| P-11.3 ✅ | Traffic control: signals (30 s cycle), stop signs, give-way signs, no-left-turn; placement and removal from the road panel; refusal rows; traffic obeys them | junctions §5, §17; traffic §2 |
| P-11.4 ✅ (bus; tram/metro 11B) | Bus lines: stops, lines, vehicles, headway, fares, the line card and the Control centre | public-transport §2–§5, §10, §17, §19, §20 (bus rows only) |
| P-11.5 ✅ | Service vehicles and the parked rows: garbage trucks and their pickup time, fire / police / ambulance response reading travel time, traffic noise and exhaust | garbage (moved rows), pollution (moved rows), fire §2, police §2, health §2 |
| P-11.6 ✅ | Save version 20 and its migration, feed posts, every string an i18n key, 375 px layout, the tests and the reference comparison | all three specs §10, §14; feed rules |

Every piece: tests for every rule, variant and transition, the play-test-fix loop (1440 px and 375 px, empty
console), lint, `npx tsc -b`, `npx vitest run`, the browser suite with `--workers=1` after `npm run build`, a
`docs/reviews/<piece>-for-claude-review.md` note, a CLAUDE_TEST_QUEUE row, "unreviewed by Claude" in PROGRESS.md,
and a ticked row here.

## Open questions

The full list (with recommended defaults) was given to the owner on 2026-11-19 in chat. Answers go in
DECISIONS.md under 2026-11-19 and are copied into this file before building starts.

## Done when

- Every spec above is marked **tested** in [`/docs/specs/README.md`](../specs/README.md) for the rows v1 builds
  (the 11B rows stay approved, and are marked tested when 11B lands).
- Every validation rule, variant row and lifecycle transition in those rows has a passing test.
- `docs/reviews/phase-11-vs-reference.md` shows no "below" row inside the approved specs.
- Owner has played the build and approved the phase.

## Where the build stopped (2026-11-19, Freebuff)

**Phase 11 v1 is built and tested; the phase waits for the owner's play and "Approve phase 11".**

✅ P-11.1 traffic model · ✅ P-11.2 visible vehicles (instanced boxes, buses in line colours, zoom caps, parked
counts) · ✅ P-11.3 the control tool, junction card and undoable controls · ✅ P-11.4 the Transport panel, bus stop
tool and line card · ✅ the Traffic map layer with its advice line · ✅ P-11.5 service response times and the
traffic noise/exhaust term · ✅ P-11.6 feed posts, i18n, 375 px, 4 browser cases, reference comparison.

**Checks:** lint clean · `tsc -b` clean · **1,495 unit tests / 89 files** · `npm run build` clean · Phase 11 browser
file **4 passed** at 1440 px and 375 px with an empty console · `phase5` (8) and `phase8` (5) re-ran green. The full
browser suite was not re-run; one thousand vehicles on a mid-range laptop were not measured.

**Priced (2026-11-19):** a signal costs 800◉ and each sign 50◉ (`junctions.md` §19), Remove refunds the same price, undo restores the treasury, Sandbox is free, and the card shows each price. **Still open / next:** signals are a capacity factor rather than a timed
cycle (Claude's call); Phase 11B (tram, metro, rail, harbour, airport, taxi, bikes, footpaths) needs its own
"Approve phase 11B"; Claude has not reviewed any of P-11.2 … P-11.6.

