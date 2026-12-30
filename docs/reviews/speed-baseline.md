# Speed baseline, 2026-12-28

Targets: `docs/DECISIONS.md`, "Smooth up to 50,000 residents". `perf-budgets.json` was not changed.

## How it was measured

- Computer: Mac with an Apple M4 chip, 10 cores, 16 GB. This is faster than a "normal laptop", so a normal laptop will do worse than this.
- Production build in Playwright's Chromium using the real graphics chip (ANGLE Metal, Apple M4), 1440 x 900, high graphics, speed 1x for
  frames, 4x to reach midnight. Nothing else of ours was running. One run per city, so differences of about 10% are noise.
- Cities: `src/test/speedCity.ts`, on flat 256 x 256 ground, with streets, plants and services. "High-rise" is mostly high density; "mixed" is
  mostly Low homes. They are built by script, not played.
- Repeat it: `npx vite-node scripts/speed/day.ts --save FOLDER`, then `node scripts/speed/browser.mjs URL FOLDER high`.

## In the browser

"Before" is the game before this job. "After" has the faster lookups.

| City | Buildings | Frames a second (target 60) | Midnight pause before | after (target under 100 ms) | Opens in (target under 5 s) |
|---|---|---|---|---|---|
| High-rise 10,000 | 336 | 60 | 100 ms | 133 ms | 1.2 s |
| High-rise 25,000 | 901 | 56 | 200 ms | 217 ms | 1.0 s |
| High-rise 50,000 | 1,835 | **29** | 667 ms | **617 ms** | 1.2 s |
| Mixed 10,000 | 971 | 57 | 350 ms | **333 ms** | 1.0 s |
| Mixed 25,000 | 2,425 | **16** | 800 ms | **650 ms** | 1.4 s |
| Mixed 50,000 | 4,844 | **7** | 2,017 ms | **1,833 ms** | 2.0 s |

Phone-size window (390 x 800) with low graphics, **on the same computer, not a phone**, target 30 up to 25,000: high-rise 25,000 gave 58,
mixed 25,000 gave **17**. Low graphics did not help, because the time is not spent on drawing (see below).

## The midnight sums alone, without the screen

Middle value of 4 days.

| City | Before | After |
|---|---|---|
| High-rise 10,000 | 132 ms | 126 ms |
| High-rise 25,000 | 280 ms | 254 ms |
| High-rise 50,000 | 523 ms | 479 ms |
| Mixed 10,000 | 292 ms | 277 ms |
| Mixed 25,000 | 808 ms | 724 ms |
| Mixed 50,000 | 1,784 ms | 1,594 ms |

## Result

- **Met:** opening a saved city, everywhere. Frames a second up to 10,000, and nearly (56) in the 25,000 high-rise city.
- **Missed:** the midnight pause in every city. Frames a second in the 25,000 mixed city and in both 50,000 cities.
- The repeated searches were real but small: removing them saves about 5 to 11% of the midnight sums. **The guess in DECISIONS that they were
  the main cause was wrong.**
- Results are unchanged: 30 days of two 10,000 cities gave the same saved city every day with the old and the new code, and
  `src/engine/lookup.test.ts` repeats that comparison on smaller cities every time the tests run.

## What takes the time (measured with a profiler)

1. **While playing (frames a second):** in the 25,000 mixed city about 70% of the time goes to one thing. Every time the screen updates,
   `GameScreen` asks `worriedAdvisors`, which works out the whole city's crime report, which works out service coverage for every building.
   It should be worked out only when the city changes. This is the first thing to fix next, and looks small.
2. **At midnight:** walking the streets from every service building to find who it reaches (`roadDistances`, `distanceTo` and
   `serviceCoverage` in `services.ts`, about 1,000 of 1,600 ms). Health, budget, crime and deathcare each do it again for the same streets.
   Then the drive to work (`commuteField`, about 200 ms). Sharing one walk between them would help most.

Neither is fixed here: the owner kept larger speed work for a later job.

## Not measured

- A real phone, a normal or older laptop, Safari, Firefox and Edge.
- Other maps with hills, water and trees, and 384 x 384 maps.
- Memory use, and long play sessions.

## Measured again after all seven groups (2026-12-29)

Same computer, same scripts, same cities. This time the owner's own browser was playing video beside it, so everything is slower than on 2026-12-28.
To be fair, the **first version** (group 1, commit `9a0719d`, "after" in the table above) was measured again under the same conditions.
"Now" is commit `653f137`, measured twice.

| City | Frames a second: 12-28 / first version today / now | Midnight pause: 12-28 / first version today / now | Opens in: 12-28 / first version today / now |
|---|---|---|---|
| High-rise 10,000 | 60 / 60 / 60, 60 | 133 / 150 / 100, 83 ms | 1.2 / 1.1 / 1.1, 1.1 s |
| High-rise 25,000 | 56 / 56 / 56, 32 | 217 / 283 / 300, 300 ms | 1.0 / 1.0 / 1.1, 1.1 s |
| High-rise 50,000 | 29 / 19 / 23, 21 | 617 / 800 / 717, 833 ms | 1.2 / 1.7 / 1.6, 1.9 s |
| Mixed 10,000 | 57 / 25 / 45, 40 | 333 / 433 / 500, 500 ms | 1.0 / 1.4 / 1.3, 1.4 s |
| Mixed 25,000 | 16 / 13 / 14, 13 | 650 / 950 / 1,000, 1,400 ms | 1.4 / 3.2 / 1.9, 1.9 s |
| Mixed 50,000 | 7 / 6 / 6, 6 | 1,833 / 2,267 / 2,333, 2,167 ms | 2.0 / 2.6 / 2.4, 2.5 s |

Midnight sums alone, 12-28 / first version today / now (four runs, lowest to highest):

| City | 12-28 | First version today | Now |
|---|---|---|---|
| High-rise 10,000 | 126 | 140 | 135 to 193 ms |
| High-rise 25,000 | 254 | 281 | 285 to 370 ms |
| High-rise 50,000 | 479 | 1,104 (one disturbed run) | 542 to 611 ms |
| Mixed 10,000 | 277 | 331 | 313 to 331 ms |
| Mixed 25,000 | 724 | 883 | 862 to 913 ms |
| Mixed 50,000 | 1,594 | 1,928 | 1,874 to 2,132 ms |

Phone-size window, low graphics: high-rise 25,000 gives 58 (was 58), mixed 25,000 gives 15 (was 17).

**Result.** The numbers are lower than on 2026-12-28, but the unchanged first version is lower by about as much, so most of it is the busier computer.
Nothing became clearly slower through groups 2 to 7. Runs differ by up to half on this computer today, so a small loss (about 10 %) cannot be ruled out; repeat it
once with nothing else running. The targets missed before are still missed, for the same two reasons as above.

## After the speed work (2026-12-29, branch `build-approved-designs`)

Same computer, scripts and cities. `node scripts/speed/browser.mjs URL FOLDER high --check` fails when a target is missed.

| City | Frames a second: before / now | Midnight pause: before / now | Opens in |
|---|---|---|---|
| High-rise 10,000 | 60 / 60 | 83 to 133 / **17 ms** | 1.1 s |
| High-rise 25,000 | 56 / **60** | 217 to 300 / **50 ms** | 1.0 s |
| High-rise 50,000 | 21 to 29 / **60** | 617 to 833 / **50 ms** | 1.0 s |
| Mixed 10,000 | 40 to 57 / **60** | 333 to 500 / **33 ms** | 1.0 s |
| Mixed 25,000 | 13 to 16 / **60** | 650 to 1,400 / **50 ms** | 1.2 s |
| Mixed 50,000 | 6 to 7 / **60** | 1,833 to 2,333 / **67 ms** (up to 90 in other runs) | 1.4 s |

All the midnight sums together, mixed 50,000: 1,594 to 2,377 ms before, about 340 ms now. **Every target is met on this computer.** A normal laptop,
a phone, Safari, Firefox and Edge are still not measured.

## After part 11 (2026-12-29, end of the job)

This Mac was busy (macOS was scanning photos), so the part 8 build and the final build were measured in turns, three times each. Lowest to highest:

| City | Part 8 build: frames, midnight | Final build: frames, midnight |
|---|---|---|
| High-rise 50,000 | 44 to 60, 33 to 50 ms | 43 to 54, 33 to 67 ms |
| Mixed 25,000 | 31 to 52, 50 to 117 ms | 55 to 60, 50 ms |
| Mixed 50,000 | 30 to 51, 117 to 150 ms | 48 to 50, 133 to 150 ms |

No loss from parts 9 to 11 can be seen. **`--check` failed in this state** for these three cities, for both builds alike: run it once more on a quiet Mac.
The three smaller cities gave 60 frames and 17 to 33 ms.
