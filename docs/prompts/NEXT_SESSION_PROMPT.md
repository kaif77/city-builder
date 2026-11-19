# CONTINUE PHASE 14B — the map editor (written 2026-11-19)

Paste this into a new session:

---

You are working on **Terra Nova**, a calm browser city-builder in this repo, with the owner in the loop.
Read `AGENTS.md`, then the five most recent entries of `docs/PROGRESS.md`, then `docs/phases/phase-14.md`
(its **Phase 14B** section), `docs/specs/README.md` and `docs/specs/map-editor.md` in full. Also read
`docs/specs/saves.md` §10 and §21 (a custom map travels inside a city save) and
`docs/DECISIONS.md` **2026-11-19 — Phase 14 built**. There is no `CLAUDE.md`; `AGENTS.md` is the master
instruction file.

## Where the work stopped

Phase 14's saves, album, autosave, export/import, the Classic/Tough ending and the achievements are
**built, tested and green** (1,898 unit tests, 3 browser cases, lint / tsc / build clean) but **unreviewed
by Claude and uncommitted**. What is left of Phase 14 is **one piece: the map editor** (`map-editor.md`,
approved 2026-11-19). Nothing of it was started.

## What to build, in order (the step list is in `docs/phases/phase-14.md`)

1. `src/save/mapFile.ts` + `src/engine/mapEditor.ts`: the `.map` object, the four checklist rules, start
   money clamped to 20,000–200,000, resize keeping the middle, the 100-step undo, city → map conversion,
   and tests for every §3 validation row and every §17 row.
2. The map library in the album's own database (`customMaps` store): 50 maps, a map a city is playing
   cannot be deleted, one-minute drafts offered on the next visit, corrupt entries skipped.
3. The editor screen on the Phase 1 terrain engine: tools, the Ground palette naming each resource,
   Edges and Start with the green/red preview, the checklist, Details, Save / Test play / Export /
   Import / Back, at 1440 px and 375 px.
4. Test play (a throwaway Sandbox city built from stored arrays, discarded on back), the wizard's
   **Custom** section, and `world.customMap` inside a city save (the save shape already reserves it).
5. Closing pass: a `tests/e2e/phase14b.spec.ts` case, the play-test at both widths, the reference
   comparison update, a review note, a queue row, and `map-editor.md` marked tested.

## Rules that still hold

- Two tabs, autosave, the album and the ground-in-the-save work are done: build on `captureSave` /
  `worldFromSave`, do not duplicate them.
- `CURRENT_SAVE_VERSION` is **24**; tests read it, never a literal. A new save field needs its migration.
- Every player-facing string is an i18n key; the map's name and description are the player's own text.
- The editor's own tools need the green/red hover preview with a reason on red.
- `docs/reviews/` note per piece, a `CLAUDE_TEST_QUEUE.md` row, `PROGRESS.md` marked "unreviewed by
  Claude", `REFERENCE_COMPARISON.md` filled.
- **Never commit or push** until the owner says "yes" for that commit.

## Open items carried in

- **Nothing since Phase 6 is committed** except the card-model, water/treatment and landmark batches; the
  owner says "yes" per commit and a commit series is the first thing they may want.
- Phase 13 and Phase 14 are unreviewed by Claude; the Claude test queue has the rows.
- The recorded baseline browser failures stand (`p36-hunt` ×2, the Phase 3 "is finished" toast,
  `phase6.spec.ts:540`); the whole browser suite has not been re-run since Phase 12.
- The district manager and the four water/treatment cards still lack a played browser case.
- **Assumed, owner to confirm** in DECISIONS 2026-11-19 — Phase 14 built: "go" signed the eleven PROPOSED
  numbers; Continue opens the album; a Sandbox city never raises the numbers stats; the album thumbnail
  is a top-down drawing; `ending` / `approvalRun` sit at the top level of the save; a city is taken over
  at most once.

**Ask for the 5-line plan and the owner's "go" before coding.** End the session with the **"Phase 14B
done"** report, the spec statuses updated, and this file rewritten for Phase 15.
