# NEXT: review the approved designs, then go on with Phase 16 (written 2026-12-29)

Paste everything below the line into a new session opened in this folder. Best with a different model from the builder (Claude Opus 5.6).

---

The job `docs/prompts/build-approved-designs.md` is finished: all 11 parts are built on the branch `build-approved-designs` (from `fix-play-test-20k`). Nothing is
pushed or merged, and both branches are unreviewed.

READ FIRST: `AGENTS.md`, the Agent Build Spec, `docs/DECISIONS.md` (the table "Assumed, owner to confirm" at the top), `docs/PROGRESS.md`, `docs/specs/README.md` and the
specs marked "built 2026-12-29", `docs/reviews/REVIEW_PROCESS.md`, `docs/reviews/play-test-approved-designs-2026-12-29.md`. If a spec is not approved, stop and name it.

STEP 1, REVIEW. Give a 5-line plan and wait for my "go". Then review the rows "Approved designs" in `docs/reviews/CLAUDE_TEST_QUEUE.md`: read the diff, run lint,
`tsc -b`, all unit tests and the browser tests (one at a time, `--workers=1`), play it, and write pass or a list of fixes in `docs/reviews/OPEN_FIXES.md`.

STEP 2, MY ANSWERS. I test with `docs/reviews/approved-designs-checklist.md` and answer the assumed table. Put my answers in `docs/DECISIONS.md` and the specs, and change
the numbers I ask for in the data files.

STEP 3, PHASE 16 (release), only when I say so: `docs/prompts/old/2026-12-28-phase-16-continue.md`.

OPEN
- "People walk the pavements near the camera" (`improvement-plan.spec.ts:129`) fails since before this job. `phase3.spec.ts:530` sometimes fails, also before it.
- Not played by hand: a whole winter, the goat, a ruin's Rebuild button, the power store and landfill cards. Not tested: real phones, Safari, Firefox, Edge, a normal laptop.
- Only one fair play to 5,000 residents was done, at the end, not one after parts 4 and 7 as asked.
- Small findings not changed: the end of `docs/reviews/play-test-approved-designs-2026-12-29.md`.
- The download is 0.79 of 0.80 MB: new things must load after the start.
- Leave alone, not committed: the pictures in `docs/reviews/img` (browser tests rewrite them) and the owner's untracked files in `docs/plans` and `docs/prompts`.

FINISH: tests for every rule you change, small commits only after my yes, update PROGRESS.md and the spec index, and rewrite this file for the next piece of work.
