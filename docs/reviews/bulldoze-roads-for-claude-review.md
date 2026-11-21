# Bulldozing a road tile — notes for the Claude review

Built 2026-11-15 by **Freebuff**, under the owner's FREEBUFF HAND-OFF RULE (AGENTS.md). **Unreviewed by
Claude.** No commit made; the owner confirms every commit in chat.

Owner report: *"why bulldoze does not allow to remove roads, should allow remove single tile as well"*.
Cause: the bulldoze tool only ever removed scenery. `previewForTool('bulldoze', …)` said "Nothing to
bulldoze here" on a road tile (a road cell is not an `occupant`), and `handleTileClick` returned early.

## What it does now

- **One click on a road tile takes that tile's road away** — the piece the owner asked for.
- A tile **at the end** shortens the road (the end node moves back).
- A tile **in the middle** splits the road in two, leaving both halves attached to their own ends.
- A tile **where roads meet** trims every arm that runs over it, and the junction node goes with it; the
  arms stay, cut back off that tile.
- A **curved** road keeps its curve: each remaining piece is still an arc through the same circle.
- **Money:** the stretch that goes is priced at the road type's per-metre price and refunded with the
  road rule (100 % the same game day, 50 % later). Sandbox moves no money.
- **Undo:** one step per click, restoring the exact graph and the money. Undo is refused
  (`msg.undo.blockedByLater`) if something now stands on the cells the road would occupy.
- **Hover preview:** green with the road's own name and the refund — "Street · Refund ◉ 59" — and red
  "Nothing to bulldoze here" off the road, as before.

## Files changed

| File | What changed |
| --- | --- |
| `src/engine/roads.ts` | `planRoadBulldoze(world, tile, {day, mode})` (pure) and `bulldozeRoadCommand(world, plan)`. The plan projects the clicked cell onto each edge that claims it, cuts the road back to either side of that stretch, rebuilds the kept pieces (curve, profile heights, surface, sides and build day preserved), drops nodes left with no road, and prices + refunds what went. Cut pieces are a hair inside the kept part and never re-claim the removed cell. |
| `src/engine/preview.ts` | The bulldoze branch now handles a road cell: runs the planner and returns `allowed`, `targetNameKey` and a `bulldoze` block (`typeId`, `value`, `refund`). |
| `src/ui/GameScreen.tsx` | The preview call now passes money/mode/residents/day; `handleTileClick` runs the road plan, executes the command, shows "Road removed · ◉ n back" and refreshes the HUD. The pill shows the road name and refund. |
| `src/i18n/locales/en.json` | `cmd.bulldozeRoad`, `toast.roadRemoved`, `toast.roadRemovedNoRefund` (our own wording). |
| `src/engine/roadBulldoze.test.ts` | **New,** 8 unit tests. |
| `tests/e2e/phase2.spec.ts` | 1 new browser test. |

## Tests

Unit: end tile shortens and refunds; middle tile splits and undo restores one piece; later day pays half
and Sandbox moves nothing; an empty tile is refused; a T-junction tile trims every arm and removes the
junction; a curved road stays curved on both pieces; a save taken after a bulldoze reloads the shortened
road; the hover preview is green on a road and red off it, and carries the type and refund.

Browser: draw a road, press **B**, hover the middle tile (green), click it, the road is cut in two and the
money comes back, then one undo restores the road and the money.

Full run: 712 unit tests, 66 browser tests (3 REVIEW_SHOTS-only skipped), lint, `tsc -b` and build clean.

## Play-test notes (live game, Classic, 128 × 128)

Hovered a road tile with **B** armed: pill "Street · Refund ◉ 59", green. Clicked a middle tile: cells
9 → 8, edges 1 → 2, treasury +◉ 59, toast "Road removed · ◉ 59 back". Undo and redo moved both the graph
and the money back and forth exactly. Removed an end tile: the road shortened, its neighbour stayed.
Built a T, then bulldozed the junction tile: the junction disappeared, all three arms stayed, cut back
off that tile. No console errors.

**One thing to know (§ for the owner):** a road's end tile is only half covered by the road (the centre
line stops at the tile centre), so removing an end tile refunds about half a tile — ◉ 33 where a full tile
is ◉ 59. That is honest rather than generous, but it may look odd; say if the whole tile should refund.

## Doubts

1. **No drag-box yet.** A click removes one tile; dragging with the bulldoze tool still does nothing.
   The spec's drag-box over roads belongs with C-2.5, where the confirm rule for more than 10 items lives.
2. **Roundabout tiles.** Bulldozing the tile a roundabout stands on removes the road there and, when the
   node goes, its record with it (a plain prune). It does **not** refund the roundabout's own price — the
   roundabout tool's "click again to remove" remains the only refunding route. Worth a decision if the
   owner expects a bulldozer to refund it.
3. **Wide roads.** Removing one tile of a two-cell road cuts the road across its full width at that
   point (there is no "half a road"), and the refund is priced on the length removed.
4. **Curves are cut by chord projection.** Precise enough for one tile (the removed stretch is a little
   longer than a tile on a tight bend) but not an exact arc-length cut; a test covers the curve case.
