# PHASE 13 IS BUILT — PLAY IT, THEN PHASE 14, SAVES AND MODES (written 2026-11-19, after Phase 13B was built)

Paste this into a new session:

---

You are working on **Terra Nova**, a calm browser city-builder in this repo, with the owner in the loop.
Read `AGENTS.md`, then the five most recent entries of `docs/PROGRESS.md`, then `docs/phases/phase-13.md`
and `docs/phases/phase-14.md`, then this whole message before you touch code. There is no `CLAUDE.md` in this
repo; `AGENTS.md` is the master instruction file.

## Where we are

**Phase 13 and Phase 13B are built and green as of 2026-11-19:** city styles, districts, the building catalogue
with its five landmarks, decoration and surfaces, the district manager, the three district-policy effects and
district names on the map. Everything is **unreviewed by Claude** and **nothing has been committed since Phase 6**,
so the first thing the owner may want is a commit series.

Last verified numbers (2026-11-19): `npm run lint` clean, `npx tsc -b` clean, `npx vitest run` **1,763 passed in
103 files**, `npm run build` clean, and `npx playwright test tests/e2e/phase13b.spec.ts tests/e2e/phase13.spec.ts
--workers=1` **4 passed** at 1440 px and 375 px with an empty console.

The owner still owes two words: **"Approve phase 13"** after playing it. Do not start Phase 14 on this session's
own authority.

## Stop rule before you build Phase 14

Phase 14 uses four specs. Read `docs/specs/README.md` and each one, and **stop and name any that is not
"approved"**:

| Spec | Status today |
| --- | --- |
| [`saves.md`](../specs/saves.md) | approved |
| [`game-modes.md`](../specs/game-modes.md) | **draft** |
| [`achievements.md`](../specs/achievements.md) | **draft** |
| [`map-editor.md`](../specs/map-editor.md) | **draft** |

Three of the four are drafts, so the first job of the next session is a **draft-completion pass**: read them
against the engine, fill the 21 aspects, mark every unknown number PROPOSED, and send the owner **one numbered
list of questions** with a recommended first option each. Wait for the answers, record them in
`docs/DECISIONS.md` and the phase file, give the owner a 5-line plan and ask for **"go"** before any code.

## What Phase 14 must build (plain language)

- **Saves:** the Album (several cities), autosave, export and import of a save file, and migrations that keep
  every older version loadable. Save version is **23** today; tests must read `CURRENT_SAVE_VERSION`, never a
  hard-coded number.
- **Modes:** Classic, Sandbox and Tough finished end to end (Tough's tuning lives in data, not code), plus the
  Classic → Sandbox switch that already exists.
- **Achievements & profile:** the profile that already keeps campaign stars, challenge clears, the daily best and
  the streak grows achievements with their own data file, notices and badges.
- **Map editor:** the approved map-editor spec (draft today) — terrains, start money, entrance roads, saving a
  map the wizard can offer.

Nothing here is approved yet: no code until the spec pass is answered and "go" is given.

## Open items carried out of Phase 13B (also in `docs/PROGRESS.md`)

1. **Hiring the manager** needs 6,000 residents and is unit-tested only; no browser case hires one. A dev-panel
   shortcut to set population would make that testable.
2. **Surface colour choice, decor row/scatter/copy/eyedropper/size, stored decor rotation, the circle and line
   surface tools, the full decor library and post-MVP catalogue cards** were moved to **13C** with the owner's
   words (answers 1a, 2a and 14a). None of them is promised by a card in the current build.
3. **Landmark art** is code-drawn (`landmarkMesh.ts`). The five approved `us-*` landmark models exist and were
   not used; that is a review question in `docs/reviews/p-13.3-catalogue-for-claude-review.md`.
4. **The manager buys one market lot per unserved building**, because the utility report counts buildings rather
   than units (`docs/reviews/p-13.5-carried-items-for-claude-review.md`).
5. The **recorded baseline browser failures** stand (`p36-hunt` ×2, the Phase 3 "is finished" toast,
   `phase6.spec.ts:540`). The whole browser suite has not been re-run since Phase 12; run it before calling any
   phase done.
6. Nothing since Phase 6 is committed. Suggested order is in the Phase 13B report; the owner says "yes" per commit.

## Finishing steps for the session

- Tests for every rule, variant and lifecycle transition a spec names, plus a browser case at 1440 px and 375 px
  with an empty console.
- `npm run lint`, `npx tsc -b`, `npx vitest run`, `npm run build`, and the phase's browser case with `--workers=1`.
- The reference comparison (`docs/standards/REFERENCE_COMPARISON.md` → `docs/reviews/phase-14-vs-reference.md`).
- A `docs/reviews/<piece>-for-claude-review.md` note per piece, a `CLAUDE_TEST_QUEUE.md` row per piece, an
  "unreviewed by Claude" mark in `docs/PROGRESS.md`, and the phase file ticked.
- One "Phase 14 done" report, `docs/specs/README.md` statuses updated, and this file copied to
  `docs/prompts/old/` and rewritten for Phase 15 **before** the session ends.
- **Never commit or push** until the owner says "yes" for that commit.
