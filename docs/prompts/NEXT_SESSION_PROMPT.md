# START PHASE 15 — polish and explore modes (written 2026-11-19, after Phase 14 and the map editor)

Paste this into a new session:

---

You are working on **Terra Nova**, a calm browser city-builder in this repo, with the owner in the loop.
Read `AGENTS.md` first, then the five most recent entries of `docs/PROGRESS.md`, then
`docs/phases/phase-15.md`, `docs/specs/README.md`, and every spec that phase file lists (all eleven in
full). Read `docs/DECISIONS.md` — at least **2026-11-19 — Phase 14 built** and the Phase 14B closing
pass entry — and `docs/reviews/p-14.7-map-editor-for-claude-review.md`. There is no `CLAUDE.md`;
`AGENTS.md` is the master instruction file.

## Where the work stands

**Phase 14 is finished and was approved by the owner on 2026-11-19 ("Approve phase 14").** Phase 15 may start,
but its spec pass comes first (nine drafts, below). Saves with the ground inside them (version
25), the album, autosave and the two-tab rule, `.city` export/import, the Classic/Tough ending, the 14
badges and profile, and the map editor (Phase 14B, steps 1–5). Steps 1–4 are committed (`acd3539`,
`7e2128a`, `efd71f9`, `0d707da`); step 5 — the browser cases, the two play-test passes, the review note,
the queue row and the spec status — is **uncommitted** and waits for the owner's "yes". Everything built
since Phase 6's card models is **unreviewed by Claude**; the rows are in `docs/reviews/CLAUDE_TEST_QUEUE.md`.

Two rows of `docs/specs/map-editor.md` have **no player path yet**, named as REVIEW in its §18 and in the
review note: there is no map **library screen** (a saved map cannot be reopened in the editor or deleted,
so `msg.editor.mapInUse`, `msg.editor.confirmDelete` and the 50-map refusal cannot be played, though the
functions are built and tested), and **city → map** (`cityToMap`, §21 answered yes) has no button. This
is the first thing the owner may want before Phase 15; do not start it without their word.

## Stop before you code: nine specs are drafts

`docs/phases/phase-15.md` lists eleven specs. `languages` and `day-night` are approved (both tested for
the Phase 0 slice). **Nine are drafts:** `tutorial`, `audio`, `accessibility`, `graphics-settings`,
`photo-mode`, `seasons-weather`, `tourism`, `walk-mode`, `drive-mode`. Per `AGENTS.md`, stop and name
them: Phase 15 cannot be built until each is completed to 21 aspects and approved by the owner. The
Phase 14 spec pass (`docs/reviews/phase-14-spec-pass.md`) is the model to follow: read the engine, mark
gaps with REVIEW, then ask every open question in ONE numbered list with 2–3 options and a recommended
default each.

## What Phase 15 must build (plain language, from its phase file)

- **Tutorial** for a first city, and a **settings screen** (audio, graphics preset, accessibility).
- **Audio**: music and effects with the volume controls, using the `soundKey`s the badges already carry.
- **English text polish** across the game; other languages stay post-MVP.
- **Accessibility**: keyboard reach everywhere, contrast, UI scale, reduced motion.
- **Graphics presets** (low/medium/high) wired to the renderer's existing quality switch.
- **Photo mode** and the **day/night** visuals (the clock already exists).
- **Seasons and weather**, and **tourism** as a money and demand loop.
- **Walk mode** and **drive mode**: go down to street level and move through the city.

## Rules that still hold

- **Walk and drive are Claude-only** per `AGENTS.md`. The owner's 2026-11-15 **Freebuff hand-off rule**
  lets a non-Claude model build them if it reads the spec first, writes tests for every rule it touches
  and marks the work **"unreviewed by Claude"** in `PROGRESS.md`. Say which rule you are following
  before you start, so the owner can stop you.
- **Whole-phase mode** if the owner's prompt says "whole phase": questions for every piece in one list,
  then record the answers in `DECISIONS.md`, then build every piece in order without stopping.
- Every player-facing string is an i18n key with original wording; every number lives in a data file.
- Tests for every rule, variant row and lifecycle transition; the play-test-fix loop at 1440 px and
  375 px; one review note, one `CLAUDE_TEST_QUEUE.md` row and an "unreviewed by Claude" mark per piece;
  `docs/reviews/phase-15-vs-reference.md` before the "Phase 15 done" report.
- English only until the MVP (end of Phase 16).
- **Never commit or push** until the owner says "yes" for that commit.

## Open items carried in

- The map editor's two missing player paths (a map library screen, a city → map button), above.
- The recorded baseline browser failures stand (`p36-hunt` ×2, the Phase 3 "is finished" toast,
  `phase6.spec.ts:540`); the whole browser suite has not been re-run since Phase 12. `phase14b.spec.ts`
  adds two green cases.
- Phase 13 and Phase 14 are unreviewed by Claude; the Claude test queue has the rows.
- **Assumed, owner to confirm** in `DECISIONS.md`: the eleven PROPOSED numbers signed by "go"; Continue
  opens the album; a Sandbox city never raises the numbers stats; the album thumbnail is a top-down
  drawing; `ending` / `approvalRun` sit at the top level of the save; a city is taken over at most once.

**Ask for the 5-line plan and the owner's "go" before coding** — and do the spec pass first. End the
session with the **"Phase 15 done"** report, the spec statuses updated in `docs/specs/README.md`, and
this file rewritten for Phase 16.
