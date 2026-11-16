# Bridges colliding — owner report, 2026-11-16 (Freebuff, unreviewed by Claude)

## What the owner sent
A screenshot of two bridges crossing over the same water. Where they cross, both decks and their railings
are torn into a jumble of triangles, and the crossing looks like a hole in the road.

## What was wrong
1. **The C-2.4 rule only refused decks within 1 m of each other.** A second bridge held **1 m to 6 m** above
   the first was allowed to build. Its deck is 0.8 m thick (fascia) and carries a 0.9 m railing, so at that
   height the two structures cut through each other — which is what the picture shows.
2. **The check only looked where the two straight centre lines crossed.** A drag built as an **L** puts its
   corner exactly on the other bridge, so the two lines meet at an end point and `segmentCut` returns
   nothing. The L's rounded corner is planned as an arc, and the whole check was skipped for arcs (`if (!mid)`).
3. **The bridge-replacement path had no check at all**, so dragging along a bridge to raise or lower it could
   drive it into another structure.

## What it does now
- **`deckConflict` in `src/engine/roads.ts`:** every structure plan walks the **cells it claims** and compares
  its deck height with the deck of any other structure on those cells.
  - less than **0.5 m** apart → `msg.structures.sameLevel` (old message, unchanged);
  - between 0.5 m and **6 m** → the new `msg.structures.bridgeClearance`
    ("Two decks need {metres} m between them to cross. Raise one of them, or leave a gap.");
  - 6 m or more → allowed, which is a real overpass.
- **6 m** is `STRUCTURE_DECK_CLEARANCE`, the larger of the two clearances in `src/data/structures.json`.
- A **join at another structure's end node** is not a collision: a bridge can still be grown from a bridge's
  end, and the check is skipped for that edge only.
- The same check runs on the **replacement** path (dragging along a bridge), ignoring the edge being replaced.
- Which cells a road claims, prices, the save format and the renderer are untouched.

## Tests
Five new unit cases in `src/engine/structures.test.ts`:
1. a deck 1.5 m above another bridge is refused (`bridgeClearance`);
2. a deck 8.5 m above another is allowed (a real overpass);
3. an L drag whose corner lands on a bridge is refused (the exact repro of hole 2);
4. a bridge still grows from another bridge's end;
5. dragging along a bridge to raise it 4 m under the deck above is refused.

Full run after the change: **782 unit tests**, `eslint` and `tsc -b` clean. The phase 2 browser suite passes
except one **C-2.5a bulldoze test that belongs to another, in-progress session** (it expects two `bridge`
edges after bulldozing a plain street, which cannot happen — not caused by this change).

## Played in the running game
Sandbox, Green Valley, a pond dug with the XL brush, a street bridge across it, then Height = Level and two
stepper clicks (+10.8 m). The second bridge hovers **red** with the reason in both the pill and the live line,
and the drag builds nothing. Picture: `docs/reviews/img/bridge-clearance-refused.png`.

## Open
- **A city that already has two decks cutting through each other keeps them.** The fix stops new ones; the
  way out is to bulldoze one tile of either bridge (the bulldoze tool) and redraw it at a different height or
  somewhere else. Nothing in the save format can repair a deck that was saved overlapping another one.
- The new message is English only, like the rest of the game until the MVP is finished.
- Not checked: a bridge crossing a **tunnel** at the same spot (their heights differ by far more than 6 m, so
  the rule allows it); worth one case when tunnels get traffic in Phase 11.
