# Open fixes from Claude reviews (living list)

**Rule:** reviews run in opencode (docs/reviews/REVIEW_PROCESS.md). Whenever a reviewer (Claude or another model) reviews a Freebuff change and finds a fix, Claude writes the details in its own
`docs/reviews/<piece>-claude-verdict.md` AND adds one row here. The builder (Freebuff) reads this file at the
start of every session, fixes every OPEN row (with a test), marks it FIXED with the date, and asks for a Claude
re-review. Never delete rows; Claude marks them VERIFIED after re-review.

| ID | Piece | Status | Summary | Details |
| --- | --- | --- | --- | --- |
| C-2.2.3-F1 | Pencil curve | FIXED 2026-11-15, needs Claude re-review | Last fitted stretch can be under 8 m, so a normal drag (e.g. 45° staircase) is refused "too short". Fixed: `fitPencilTrail` takes `minPieceMeters` and drops the anchor before the last one while that stretch would be under 8 m, so the last stretch absorbs the stub. Proven: with the argument set to 0 the 11-tile staircase test fails, with it the road builds; three tests added (staircase, straight 4/6/8/10 tiles, no stretch under 8 m). In commit e9d994d and `c-2.2.3-for-claude-review.md` §6. | c-2.2.3-claude-verdict.md |
