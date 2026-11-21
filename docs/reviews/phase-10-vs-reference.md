# Phase 10 — Disasters: reference comparison

Date: 2026-11-18 · Builder: Freebuff (non-Claude) · Status: **unreviewed by Claude**
Reference: `screenshots/104-fire-already-burning-label.jpg`, `105-fire-contained-with-coverage.jpg` and the
*CityRT Analysis and Recreation Guide* (F7 services, section 11 disasters). Our build was read live in the
preview (Sandbox city, 1440 px and 375 px) and through `tests/e2e/phase10.spec.ts`; no new screenshots of ours
were taken in this session.

| Feature | Reference does (104, 105 / guide) | Ours does | Level |
| --- | --- | --- | --- |
| Fire guard | Hover pill "Already burning: <house name> · Right-click / Esc to cancel" (104) | The same rule and wording in the pill (`msg.fire.alreadyBurning`, `disaster.pill.fire`); Esc and right-click still cancel | equal |
| Fire spread | Fires are contained by station coverage; the map shows burning markers (105) | Wind-weighted spread (east full, sides 65 %, west 35 %), two ignitions an hour, the 50-fire cap, engines by road time | above (a real direction and a cap the reference does not expose) |
| Where disasters live | A collapsed **Disasters** sheet at the bottom, opened from **More** (105) | A **Disasters** button on the left rail with its own panel | equal (a recorded layout difference) |
| The five disasters | Fire, tornado, earthquake, meteor, flood listed in the guide | The same five, each with its own hover footprint (building, path, 300 m ring, 40 m crater, flood reach) | equal |
| Warnings | Fire markers and the property's own label | Alert card with **Show / Pause / Dismiss**, a meteor shadow with a 10-second countdown, and a severity-2 feed post through Phase 8's rules | above |
| Aftermath | Ruins mark the map; repairs are per building (105) | Clear the rubble (all ruins, one price), rebuild one ruin by click, repair every wrecked street tile; wrecked tiles close road walks until repaired | above |
| Sandbox recovery | No restore | One-snapshot restore inside one game hour, Sandbox only | above |
| Phone | Separate mobile build (100) | The same panel at 375 px, cards scroll inside it, the alert card fits (browser case 3) | equal |
| Testing hooks | Not visible | Developer panel (Ctrl+Shift+D): spawn, next random, skip day, counts and FPS | above |

**Result:** 4 equal, 5 above, **0 below**. The one deliberate difference is the panel's home (rail, not the
More sheet); it is recorded here and in DECISIONS (Phase 10, answer 1).

## Fresh-eyes pass (2026-11-19, before the commits)

A second read of the whole phase, looking for simplification and gaps. Five fixes, all with tests or a
lint/tsc/build pass afterwards:

- **The dev panel's "Skip a day" skipped 1,440 days.** It passed `MINUTES_PER_DAY * 1440` as *real seconds*
to `advanceClock`, so one click jumped about 24 game days and ran the whole daily pass that many times. It
now adds exactly one day to the clock, at any speed and while paused.
- **A fire could be announced without starting.** At the 50-fire cap the Fire tool returned `ok` with no
fire, so the alert and feed said a building was burning when it was not, and the −10 approval dip was
charged anyway. It now refuses with `msg.disasters.fireLimit` and charges nothing (new test).
- **Dead code:** an always-identical branch in `randomTarget` (`kind === 'fire' ? built : built.length > 0 ?
built : []`), a no-op guard in the dev "next random" button, and a comment that claimed the approval dip
was counted a day at a time when it is counted per day passed.
- **A number in code:** the tornado trail cap in `GameScreen` was `24`, now `DISASTERS.tornado.maxPathCells`.
- **Five unused English strings** removed (`disaster.quiet`, `disaster.randomHint`, `disaster.arm`,
`disaster.rebuildValue`, `disaster.toastKind`).

Not changed, recorded as open: the Fire tool's hover says "Set X on fire" and then starts on release like
every other disaster, which is consistent but one click more than the old fire alert; and `aftermathPrices`
is only used by the tests (the panel reads `disasterReport`).

## What was not compared
- Art: our flames, smoke and ruins are the Phase 6 models; the reference's fire VFX were not copied or measured.
  Detailed disaster art is Phase 13's, as the specs allow.
- Sound: neither side was compared (the game has no audio until Phase 15).
