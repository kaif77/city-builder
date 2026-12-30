# NEXT: review the approved designs and the Living Map, then go on with Phase 16 (written 2026-12-29)

Paste everything below the line into a new session opened in this folder. Best with a different model from the builder (Claude Opus 5.6).

---

UPDATE 2026-12-30: all branches are joined in `main`, pushed, and published at https://kaif77.github.io/city-builder/ (every change of `main` publishes). STEP 2 below is done: skip it. The better look, steps 1 to 4, also waits for a review (`docs/reviews/better-look-*-for-claude-review.md`), and so does the quick tour (`docs/reviews/quick-tour-for-claude-review.md`). About 1.5 KB of the download limit are free.

Two jobs are finished and unreviewed. (1) `docs/prompts/build-approved-designs.md`, all 11 parts, branch `build-approved-designs` (from `fix-play-test-20k`). (2) The Living Map, the new
frame around the city for the whole game, branch `living-map`, cut from commit `0ca6324` of `build-approved-designs`. Nothing is pushed or merged. `build-approved-designs` may hold newer
builder-team work that `living-map` does not have: look at both with `git log` first.

READ FIRST: `AGENTS.md`, the Agent Build Spec, `docs/DECISIONS.md` (the first two sections), `docs/PROGRESS.md`, `docs/specs/README.md`, `docs/specs/hud-toolbar.md` section 22, the specs
marked "built 2026-12-29", `docs/reviews/REVIEW_PROCESS.md`, `docs/reviews/play-test-living-map-2026-12-29.md`, `docs/reviews/play-test-approved-designs-2026-12-29.md`.
If a spec is not approved, stop and name it.

STEP 1, REVIEW. Give a 5-line plan and wait for my "go". Then review the rows "Approved designs" and "Living Map" in `docs/reviews/CLAUDE_TEST_QUEUE.md`: read the diff, run lint, `tsc -b`,
all unit tests and the browser tests (`E2E_GPU=1`, `--workers=1`; at most three groups side by side), play it, and write pass or a list of fixes in `docs/reviews/OPEN_FIXES.md`.

STEP 2, JOIN THE BRANCHES. Ask me first. Expect conflicts in `GameScreen.tsx`, `BuildersPanel.tsx`, `styles.css`, `en.json` and `approved-designs.spec.ts`. Run every test again afterwards.

STEP 3, MY ANSWERS. I test with `docs/reviews/approved-designs-checklist.md` and answer the assumed table. Put my answers in `docs/DECISIONS.md`, the specs and the data files.

STEP 4, PHASE 16 (release), only when I say so: `docs/prompts/old/2026-12-28-phase-16-continue.md`.

OPEN
- Smoke haze, a trial (2026-12-30, not committed): waits for the owner's eye and a review, `docs/reviews/smoke-haze-for-claude-review.md`.
- "People walk the pavements near the camera" (`improvement-plan.spec.ts`) failed on and off since before both jobs; it passed in the last full run. `phase3.spec.ts:530` failed sometimes before them.
- The font of the Living Map drawing (Outfit) is not in the game: downloading it needs my yes, and it must fit the size limit.
- The download is a few bytes under 0.80 MB: new things must load after the start.
- `scripts/trimThree.ts` leaves out parts of the 3D library. After an update of `three` the build stops until its list is checked.
- Not played by hand: a whole winter, the goat, a ruin's Rebuild, the power store and landfill cards. Not tested: real phones, Safari, Firefox, Edge, a normal laptop.
- Leave alone, not committed: the pictures in `docs/reviews/img` (browser tests rewrite them) and my untracked files in `docs/plans` and `docs/prompts`.

FINISH: tests for every rule you change, small commits only after my yes, update PROGRESS.md and the spec index, and rewrite this file for the next piece of work.
