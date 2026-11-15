# Open fixes from Claude reviews (living list)

**Rule:** reviews run in opencode (docs/reviews/REVIEW_PROCESS.md). Whenever a reviewer (Claude or another model) reviews a Freebuff change and finds a fix, Claude writes the details in its own
`docs/reviews/<piece>-claude-verdict.md` AND adds one row here. The builder (Freebuff) reads this file at the
start of every session, fixes every OPEN row (with a test), marks it FIXED with the date, and asks for a Claude
re-review. Never delete rows; Claude marks them VERIFIED after re-review.

| ID | Piece | Status | Summary | Details |
| --- | --- | --- | --- | --- |
| C-2.2.3-F1 | Pencil curve | VERIFIED 2026-11-15 (reviewed, pass) | Last fitted stretch can be under 8 m, so a normal drag (e.g. 45° staircase) is refused "too short". Fixed: `fitPencilTrail` takes `minPieceMeters` and drops the anchor before the last one while that stretch would be under 8 m, so the last stretch absorbs the stub. Proven: with the argument set to 0 the 11-tile staircase test fails, with it the road builds; three tests added (staircase, straight 4/6/8/10 tiles, no stretch under 8 m). In commit e9d994d and `c-2.2.3-for-claude-review.md` §6. Re-checked 2026-11-15: `fitPencilTrail` / `minPieceMeters` present in `src/engine/roadCurve.ts` (lines 307–333), `roadPencil.test.ts` (27 tests) passes in the full run. | c-2.2.3-claude-verdict.md |
| C-2.2.4 | Height profile, level stepper, override, sides | VERIFIED 2026-11-15 (reviewed, pass) | opencode (GLM) reviewed commit a5135b5: full diff of roads/roadGraph/preview/GameScreen, data files, all suites clean (lint, tsc -b, 688 unit, 60 e2e + 3 skipped, build). One throwaway probe (arc bulge heights, hover-vs-drag level) passed and was deleted. Verdict: pass. | c-2.2.4-review-verdict.md |
| F-2.2 | Road panel settings row, pill side view, B03/B04 fixes | VERIFIED 2026-11-15 (reviewed, pass) | opencode (GLM) reviewed commits e31c9ee + 8e092b0: panel reads the same numbers as the keys (no rules duplicated in UI), sketch reads only plan numbers, B03 snapping neighbours-only and B03/B04 tests present, all suites clean. Verdict: pass. | f-2.2-review-verdict.md |
