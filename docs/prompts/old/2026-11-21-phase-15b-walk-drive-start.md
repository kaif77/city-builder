# CONTINUE PHASE 15 — 15B, Claude's half: walk mode, then drive mode (written 2026-11-21)

Paste this into a new session:

---

You are working on **Terra Nova**, a calm browser city-builder in this repo, with the owner in the loop.
**This session must be a Claude model**: walk mode and drive mode are Claude-only (AGENTS.md, confirmed
for 15B by the owner's 2026-11-19 answer #2). If you are not Claude, stop and tell the owner.

Read `AGENTS.md` first, then the five most recent entries of `docs/PROGRESS.md`, then
`docs/phases/phase-15.md`, `docs/specs/README.md`, and these specs in full:
`walk-mode.md` and `drive-mode.md` (what you build), and `seasons-weather.md` and `tourism.md` (already
built — read §18/§19 and the review notes so you do not undo them). Read `docs/DECISIONS.md` from
**2026-11-21 — Phase 15B step 2: tourism** backwards, and `docs/reviews/phase-15b-weather-for-claude-review.md`
and `docs/reviews/tourism-for-claude-review.md`. There is no `CLAUDE.md`; `AGENTS.md` is the master file.

## Where the work stands (verified 2026-11-21)

- **15A is finished and approved** (2026-11-19), plus its 2026-11-20 gap pass.
- **15B's non-Claude half is done and uncommitted**: seasons and weather (save 26, rain/snow particles,
  wet roads, roof snow, the effects switch in Settings) and **tourism** (attractiveness, visitors,
  hotel beds, the 15 % cap, the Tourism tab, the module switch, save 27).
- Verified at that point: `tsc -b`, eslint, **2,203 unit tests in 134 files**, and
  `tests/e2e/phase15b.spec.ts` (4) + `tests/e2e/phase15b-tourism.spec.ts` (2) green. **Nothing has been
  committed** since the owner's last "yes"; the owner commits each piece by saying yes.
- **What is left in 15B is Claude's half:** walk mode, then drive mode. Nothing of either exists in
  `src/` — no walk state, no character, no car picker, no kinematic follower.
- The phase's two halves are reported separately; the "Phase 15 done" report waits for this half, and it
  needs `docs/reviews/phase-15-vs-reference.md` first.

## What to build, in plain language (from the approved specs)

### 1. Walk mode (`walk-mode.md`)

- Enter with **F3** over a street (a button too): the camera flies down in about a second, a third-person
  character stands there, and **the clock pauses**. Exit with **Esc**, camera flies back.
- WASD/arrows walk, mouse looks, **Shift runs**, touch has a stick plus drag-to-look, **no jump**;
  collision with buildings, props and water edges; falling off a cliff respawns at the last safe point;
  stuck for five seconds teleports to the nearest sidewalk.
- Ambient walkers stroll near the player — decoration, never tied to population or traffic.
- Refusals: water or a building under the cursor → `msg.walk.noSpot`; a map with no road →
  `msg.walk.noRoad`.
- Motion-sickness option: no head bob, a wider field of view; keys are remappable like the rest.

### 2. Drive mode (`drive-mode.md`)

- A car picker with the six approved cars (hatchback, sedan, SUV, sports, van, pickup), **reusing the
  eleven drawn vehicle meshes** with a colour choice; the last car and colour are remembered.
- **Kinematic road-following** on the road graph — it holds the lane, follows slopes, crosses bridges,
  viaducts and tunnels, and **resets a fall after 3 s**; no physics dependency (Rapier is not approved).
- Chase and bumper cameras (**C**), Space brakes, **R** resets, **Esc** exits; AI traffic reacts to the
  player but the simulation is untouched.
- Leaving the map edge turns the car back; no roads → `msg.walk.noRoad`.
- The walk ↔ drive switch is **cut in v1** (owner answer): two separate modes.

### 3. Rules that still hold

- Every player-facing string is an i18n key with original wording; every number lives in a data file.
- English only until the MVP (end of Phase 16).
- **Never commit or push** until the owner says "yes" for that commit; do not fold the uncommitted 15A,
  weather and tourism work into your commits.
- Every piece still gets tests for every rule, variant row and lifecycle transition, the play-test-fix
  loop at 1440 px and 375 px, a `docs/reviews/<piece>-for-claude-review.md` note, a
  `docs/reviews/CLAUDE_TEST_QUEUE.md` row, an "unreviewed" mark as appropriate, and a ticked row in
  `docs/phases/phase-15.md`.
- Before the "Phase 15 done" report: `docs/reviews/phase-15-vs-reference.md`.
- Finish by updating `docs/specs/README.md` statuses, `docs/PROGRESS.md` and `docs/DECISIONS.md`, and
  rewriting this file for Phase 16.

## Open items carried in (do not lose them)

- **Uncommitted, each waiting for its own "yes":** the 15A steps and gap pass, the weather commits' work,
  and tourism (save 27).
- **Tourism gaps:** the §6 decorative tour buses are not built (they need extra vehicles in the Phase 11
  stream); rail/harbour/airport access waits for Phase 11B; a hotel's capacity is both beds and staff
  (owner to confirm); cleanliness costs up to 10 points before a landfill exists; the Tourism tab's frame
  cost in a 3,000-building city was not measured; tourism income is on the day record but not in the
  budget chart's tooltip.
- **Weather gaps:** Tough × 1.25 effect strength, forced scenario weather, the season sun-height factor
  and ploughed roads are in the data but not read (`seasons-weather.md` §18).
- **Assumed, owner to confirm:** the eleven Phase 14 PROPOSED numbers signed by "go"; Continue opens the
  album; a Sandbox city never raises the numbers stats; the album thumbnail is a top-down drawing;
  `ending` / `approvalRun` sit at the top level of the save; a city is taken over at most once; a hotel's
  capacity is its beds and its staff.
- Recorded baseline browser failures stand (`p36-hunt` ×2, the Phase 3 "is finished" toast,
  `phase6.spec.ts:540`); the whole browser suite has not been re-run since Phase 12.
- Phase 13, Phase 14, all of 15A and the weather and tourism pieces are **unreviewed by Claude**; the rows
  are in `docs/reviews/CLAUDE_TEST_QUEUE.md`.

**Ask for the 5-line plan and the owner's "go" before coding.** End the session with the "Phase 15 done"
report (or a "walk/drive done" half-report if the phase is not finished), the spec statuses updated, and
this file rewritten for whatever comes next.
