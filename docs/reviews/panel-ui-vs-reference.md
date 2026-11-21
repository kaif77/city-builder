# Panel UI vs the reference (level only)

**Date: 2026-11-17.** Build: the wide Buildings and Utilities panels (commits `9b68c19`, `ee3adf6`) and the header fix for Roads, Terrain and Zones (`1597e74`, `caa7427`, `f110087`).

The two owner pictures were used only to understand the layout idea: a wide menu docked above the
toolbar, with a picture on each building card, the price and jobs easy to read, category chips and
a help/close control at the right. No reference art, text, colours or code was copied. Our own
models, our own palette and our own English wording are used throughout.

| Area | Reference level | Ours | Verdict |
| --- | --- | --- | --- |
| Wide menu above the toolbar | Yes | Yes, 1080 px bar for Buildings and Utilities | Equal |
| Picture on each card | Yes, rendered buildings | Yes, PNGs baked once from our approved models (Buildings) and from our own utility art (Utilities) | Equal for the level shown |
| Category chips with hotkeys | Yes | Yes; hotkey chip in the title and on each category tab | Equal |
| Price and jobs on the card | Yes, coin and people icons | Yes, coin mark and output/people icon | Equal |
| Horizontal scroll arrow when there are many cards | Yes | Yes, shown when a category has more than four cards (Power has six) | Equal |
| Help / Close at the right of the header | Yes | Yes, round "?" and "×" buttons at the far right on all five panels we touched | Equal |
| Compact guidance | Tooltip above the panel | Opt-in "?" panel holds the same drag / shortcut guidance | Equal in level |
| Filter chips (All / Stretchable / Ready-Made) and search | Yes | Not built — owner chose "later" because each category has only three cards | Below, intentionally out of scope |
| Number of cards and art richness | Dozens of cards, detailed art | 3–6 cards per category, simple flat-shaded renders; full catalogue is Phase 13 | Below, intentionally out of scope |
| Style badge | Yes ("European") | No style selector — that is a Phase 13 catalogue feature | Below, intentionally out of scope |

Nothing inside the approved Phase 3 / Phase 4 rules is below the reference: prices, refusals,
green/red previews, floors, looks, front, stretch, move, utility capacity and layers are unchanged.
The "below" rows are all Phase 13 catalogue work or features the owner explicitly deferred.

Pictures: `docs/reviews/img/ui-buildings-panel-1440.png`, `ui-buildings-help-1440.png`,
`ui-buildings-panel-375.png`, `ui-utilities-panel-1440.png`, `ui-utilities-panel-375.png`,
`ui-roads-panel-1440.png`, `ui-terrain-panel-1440.png`, `ui-zones-panel-1440.png`.
