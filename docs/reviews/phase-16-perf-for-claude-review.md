# Phase 16, piece P-16.1 — the performance city and its budgets (for Claude review)

Status: **built 2026-11-21, reviewed by me, not yet Claude-reviewed · uncommitted**

## What was built

`src/test/perfCity.ts` builds a deterministic city of a given size: a street grid laid through the real
`planRoad`/`roadCommand`, zoned cells, and real `startBuilding` calls, so the simulation sees a city rather than a
loop of arithmetic (the old `src/perf/budget.ts` harness measured arithmetic — see `DECISIONS.md` 2026-11-21).
It exposes `runCityDay`, `profileCityDay` and `measureCity`.

`src/perf/cityBudget.test.ts` measures that city and compares each number to `src/data/perf-budgets.json`:

| Limit | 256 × 256 | 384 × 384 |
| --- | --- | --- |
| day tick | 300 ms (measured 198–207) | 450 ms (measured 282–290) |
| tourism tab | 30 ms (8) | 30 ms (16) |
| walk frame | 1.5 ms (0.02) | 1.5 ms |
| tour route | 2 ms (0.04) | 2 ms |

`src/perf/memoryWatch.ts` is the small watchdog from owner answer 25: it samples `performance.memory` where the
browser has it, warns once per session past the budget, and does nothing anywhere else. 7 unit tests.

## How it was checked

`npx vitest run src/perf` → 14 passed (the 384 × 3,000-building case alone takes about 90 s, which is why the two
sizes are separate tests). `profileCityDay` was used to attribute the day tick: the population census is 60–83 ms of
it, `closeDay` 18–48 ms, growth 3–13 ms, traffic 15 ms warm, tourism 10 ms, utilities 13 ms on the first call.

## What to test

- `npx vitest run src/perf` on a laptop: both sizes inside their budgets; try it with the machine busy and see how
  much headroom is left on the 256-day line.
- The city is generated, not loaded — confirm it contains roads, zoned buildings and traffic by logging
  `measureCity(256).buildings` (it should be 3,000).
- The memory watchdog: `src/perf/memoryWatch.test.ts` covers the warn-once rule and browsers without
  `performance.memory`.

## Known doubts

- The frame numbers are measured by calling the walk/tour helpers directly, not by rendering frames, so they prove
  the logic cost, not the GPU cost. Phase 16 does not add LODs (owner answer 24), so 384 × 3,000 frame rate is still
  reported by tests only through these helpers.
- Budgets were set from measured reality (day 206/290 ms), not from a target: they are regression guards, not a
  claim of 60 FPS at 384.

Files: `src/test/perfCity.ts`, `src/perf/cityBudget.test.ts`, `src/perf/memoryWatch.ts`,
`src/perf/memoryWatch.test.ts`, `src/data/perf-budgets.json`.
