# Claude test queue (weekly) — owner rule 2026-11-15

**Plan:** this week the owner builds with Freebuff (and reviews with opencode). At the **end of the week** the owner
tests everything below with a **Claude model** in one go.

**Baseline (last version tested and reported by Claude):** piece **C-2.2.3 Pencil curve**, commit `e9d994d`, with its
F1 fix (`docs/reviews/c-2.2.3-claude-verdict.md`). Everything built after it is *not yet Claude-tested*, even where
opencode (GLM) already reviewed it.

## Rule for Freebuff (and every non-Claude builder)
When you finish any piece, fix or owner-reported bug that changes the game, **add one row to the table below in the
same session** (newest at the bottom): piece ID, commit hash or "uncommitted", date, files touched, what to test
(play steps + the rules/tests involved), and known doubts. Never remove a row; Claude marks it TESTED. Also say
"added to the Claude test queue" in your report. Mark the matching PROGRESS.md entry "unreviewed by Claude".

## Queue (not yet Claude-tested)
| Piece | Commit | Date | Review so far | What Claude should test |
| --- | --- | --- | --- | --- |
| C-2.2.4 height profile, level stepper, steep override, side treatment | a5135b5 | 2026-11-15 | opencode (GLM) pass | V cycles profile; ground/viaduct/tunnel levels, override, side treatment; costs, undo/redo, save round trip. docs/reviews/c-2.2.4-for-claude-review.md |
| F-2.2 panel settings row + pill side view; B03 gap-cell join, B04 road band | e31c9ee, 8e092b0 | 2026-11-15 | opencode (GLM) pass | Panel reads same numbers as keys; joining a road one cell away; road band sits on its tiles. docs/reviews/f-2.2-for-claude-review.md |
| C-2.3 junctions: crossings become junctions, angle/spacing refusals, roundabouts | uncommitted | 2026-11-15 | none | Crossing split, refusals, roundabouts, undo/redo, save migration (src/save/migrations.ts changed). docs/reviews/c-2.3-for-claude-review.md |
| Bulldoze a road tile | uncommitted | 2026-11-15 | none | Remove single tile, graph split/heal, refund, undo/redo. docs/reviews/bulldoze-roads-for-claude-review.md |
| F-2.3 roundabout tool: panel tile, green/red footprint hover, popover (2 sizes x 3 islands, locked size, remove + refund), island models, ring and crosswalk paint | uncommitted | 2026-11-15 | none | Arm the Roundabout tile; hover empty ground (red + reason) and a crossing (green footprint); click a junction, pick large + fountain (◉ 7,000), undo; click the roundabout again and remove for the refund; check the ring, the three islands and the paint on every non-highway arm; 375 px width. Files: src/ui/RoundaboutPopover.tsx, src/ui/RoadPanel.tsx, src/ui/GameScreen.tsx, src/engine/junctions.ts (roundaboutHover, islandAt), src/engine/preview.ts, src/engine/roadGraph.ts (markChanged), src/engine/roads.ts (island refusal), src/render/roadMesh.ts, src/data/junctions.json, en.json, styles.css. docs/reviews/f-2.3-for-claude-review.md and the adversarial play-test in docs/reviews/f-2.3-playtest.md (eight bugs fixed while playing and testing, plus the owner's 2026-11-15 decision that wide roads snap to a 2-tile block so the green hover square stays under the pointer: road started inside the island, panel hid the map at 375 px, card lingered after an empty click, large roundabout buried a parallel road, crosswalk stripes fell off the asphalt on a wide crossing (now a zebra with bars along the traffic), and — from a second owner screenshot — a straight road vanished when zoomed in because it was drawn as one flat quad over rolling ground (it now steps every 3 m, drapes across its width, and reads the terrain triangles via surfaceHeightAt); crosswalk stripes and roundabout arms were off by half a cell where a two-cell road was involved (the walk now shifts with its drawn band, arms are clipped onto the circle, and the roundabout is a solid disc raised to the highest ground under it)) |

| C-2.4 bridges, viaducts, tunnels | uncommitted | 2026-11-16 | none | Drag a street across a river (green hover, "Beam bridge", price; build + undo); hover water with no money (red); level step up for a viaduct, step down for a tunnel (both undo); check piers every 24 m, railings, portal frames; a span over the type's maximum refuses with msg.roads.spanTooLong; a tunnel under water refuses with msg.structures.tunnelWater; save version 3 → 4 migration. Files: src/data/structures.json, src/engine/structures.ts (new), src/engine/roads.ts, src/engine/roadGraph.ts, src/engine/preview.ts, src/render/roadMesh.ts, src/ui/GameScreen.tsx, src/data/saves.json, src/save/migrations.ts, en.json; tests src/engine/structures.test.ts, src/render/structureMesh.test.ts, tests/e2e/phase2.spec.ts (REVIEW_SHOTS picture case added 2026-11-16). docs/reviews/c-2.4-for-claude-review.md |

## End-of-week Claude test prompt
```text
You are the Claude TESTER. Read AGENTS.md, docs/reviews/CLAUDE_TEST_QUEUE.md, OPEN_FIXES.md and each "for-claude-review"
file in the queue. For every row: run tsc -b, eslint, vitest, playwright; read the diff since the baseline commit
(`git diff e9d994d..HEAD -- src tests`); probe with throwaway tests and play the feature in the browser. Write
docs/reviews/week-YYYY-MM-DD-claude-test.md (per row: pass / fixes), add fixes to OPEN_FIXES.md, mark rows TESTED.
Then set the new baseline commit at the top of the queue file. Do not edit src/ or tests/ unless the owner asks.
```
