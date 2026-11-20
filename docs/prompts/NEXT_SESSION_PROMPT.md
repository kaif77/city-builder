# CONTINUE PHASE 15 — 15B, the world half (written 2026-11-20, after the 15A gap pass)

Paste this into a new session:

---

You are working on **Terra Nova**, a calm browser city-builder in this repo, with the owner in the loop.
Read `AGENTS.md` first, then the five most recent entries of `docs/PROGRESS.md`, then
`docs/phases/phase-15.md`, `docs/specs/README.md`, and the specs this prompt names in full:
`seasons-weather.md` and `tourism.md` (what you build), and `walk-mode.md` and `drive-mode.md` (Claude's,
for context only). Read `docs/DECISIONS.md` — at least **2026-11-19 — Phase 15 spec pass answered** and
**2026-11-20 — Phase 15A gap pass** — and `docs/reviews/phase-15a-gaps-for-claude-review.md`. There is no
`CLAUDE.md`; `AGENTS.md` is the master instruction file.

## Where the work stands (verified 2026-11-20)

- **Phase 14 is finished and approved** (2026-11-19). P-14B.6 (Your maps, Make a map from this city) and the
  whole 15A half are still **uncommitted**: nothing has been committed since `dcaa743` without the owner's
  per-commit "yes". Never commit or push on your own.
- **The Phase 15 spec pass is done.** All nine drafts were completed and **approved on 2026-11-19** (owner:
  "all recommended"; 39 answers in `docs/reviews/phase-15-spec-pass.md`). Do **not** re-do the spec pass and do
  not re-open an approved number.
- **15A is built and played**: settings shell, UI scale, three graphics presets, audio, tutorial, accessibility,
  photo mode, day/night visuals, night lamps and window lights — plus the **2026-11-20 gap pass** (FPS counter and
  auto-drop, three music loops, a finished-building chime, night ambience, the guide's portrait and her feed posts).
  `tsc`, lint, 2,136 unit tests and `tests/e2e/phase15a.spec.ts` (7) are green.
- **What is left is 15B.** No season, weather, hotel, visitor or tourism code exists (checked with a search of
  `src/`).

## The builder rule for 15B — say which one you are following before you start

- `AGENTS.md` keeps **walk mode and drive mode Claude-only**, and the owner's 2026-11-19 answer #2 confirmed
  **no hand-off for 15B**. A non-Claude model must **not** write walk or drive code — not even the UI part.
- **`seasons-weather` and `tourism` are not Claude-only.** The owner's 2026-11-20 answer: a non-Claude builder
  does those two now, and Claude does walk and drive. Build them in that order, one piece at a time, each
  finished before the next starts (tests for every rule, variant row and lifecycle transition, the
  play-test-fix loop at 1440 px and 375 px, a `docs/reviews/<piece>-for-claude-review.md` note, a
  `CLAUDE_TEST_QUEUE.md` row, an "unreviewed by Claude" mark in PROGRESS, a ticked row in the phase file).

## What 15B must build (plain language, from the approved specs)

### 1. Seasons & weather (`seasons-weather.md`)

- Seasons follow the **game calendar month**; weather is one of clear, cloudy, rain, snow, fog, storm, rolled from
  a **per-map climate table** (cold / temperate / tropical; custom maps temperate), changing every 6–24 game hours,
  with an "changes on its own" switch.
- Effects are **on by default** with a cosmetics-only toggle in Settings: solar and wind multipliers, traffic slow
  down (rain −5 %, snow −20 %, fog −10 %, storm −15 %), rain halves air pollution, snow adds 10 % heating load, fog
  cuts tourism 10 %, storm halves fire spread. Every number in `src/data/weather.json`, exactly as §19's table.
- A Weather & Time panel (season and weather buttons, the auto switch), rain/snow particles, wet roads and snow on
  roofs; **Low graphics: tint only, no particles**. Tough has stronger effects and drought; a scenario may force
  weather. Save block `weather{season, state, auto, climate}` with a migration.

### 2. Tourism (`tourism.md`)

- An attractiveness score from landmarks, parks, heritage, beaches (where the map has them), weather, safety and
  cleanliness; visitors a day = attractiveness × access, and **v1 access is highway and road links only** (rail,
  harbour and airport join when Phase 11B lands).
- Visitors need hotel beds; without hotels they are day-trippers who spend 40 %. Tourism income is **capped near
  15 %** of city income. Two hotels in v1: guesthouse (20 beds, ◉ 3,000, 1,000 residents) and hotel (120 beds,
  ◉ 12,000, 4,000 residents); the grand hotel is deferred.
- Visitors are **daily counts plus a few decorative tour buses**, never agents. A Tourism tab in Townsfolk with the
  attractiveness breakdown, chronicle lines, a module toggle in Settings, and −50 % tourism for 7 days after a
  disaster. Save block `tourism{attractiveness, visitorsHistory[]}`.

### 3. Claude's half, not yours

Walk mode (F3, street-level, clock pauses, ambient walkers) and drive mode (kinematic road-following, six cars from
the eleven drawn meshes, no physics dependency). Leave both untouched and say so in your report.

## Rules that still hold

- Every player-facing string is an i18n key with original wording; every number lives in a data file.
- English only until the MVP (end of Phase 16).
- **Never commit or push** until the owner says "yes" for that commit.
- Before the "Phase 15 done" report (which needs Claude's walk and drive): `docs/reviews/phase-15-vs-reference.md`.
- Finish by updating `docs/specs/README.md` statuses, PROGRESS and DECISIONS, and rewriting this file.

## Open items carried in

- **Uncommitted and waiting for the owner's "yes":** P-14B.6, the 15A steps, the night-lights work and the 2026-11-20
  gap pass. Do not fold them into a new commit.
- **Assumed, owner to confirm** in DECISIONS: the eleven Phase 14 PROPOSED numbers signed by "go"; Continue opens the
  album; a Sandbox city never raises the numbers stats; the album thumbnail is a top-down drawing; `ending` /
  `approvalRun` sit at the top level of the save; a city is taken over at most once.
- **The 15A gap pass was not heard by ear** (no audio listened to) and the ten-second auto-drop trigger was not forced
  in a browser; both are recorded in its review note.
- Recorded baseline browser failures stand (`p36-hunt` ×2, the Phase 3 "is finished" toast, `phase6.spec.ts:540`);
  the whole browser suite has not been re-run since Phase 12.
- Phase 13, Phase 14 and all of 15A are **unreviewed by Claude**; the rows are in `docs/reviews/CLAUDE_TEST_QUEUE.md`.

**Ask for the 5-line plan and the owner's "go" before coding.** End the session with the "15B (non-Claude half)
done" report, the spec statuses updated, and this file rewritten for whatever comes next.
