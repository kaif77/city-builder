# Phase 13 vs the reference — level check (2026-11-19)

Level only; no art, text, layout or code was copied. Reference behaviour was read from
`screenshots/` and the analysis guide.

| Area | Reference | Ours (Phase 13) | Verdict |
| --- | --- | --- | --- |
| Style pens | A row of style cards; a pen paints the style onto an area | Pen chips with their gate, a district carries its pen, new buildings wear it, Ctrl/⌘+1…9 | **level** (four looks vs their many; content grows later) |
| Style preview | A picture per style in the card | Name + accent swatch only | **below** — a real thumbnail needs the art pass; recorded, not fixed (approved specs do not require it in 13) |
| Districts | Named areas with colour, taxes, policies, heritage | Named areas with colour, pen, ±5 tax, policies storage, heritage, protection, Rebuild now, delete, merge | **level** (manager and policy effects are 13B) |
| District overlay + names | Coloured overlay; names float on the map | Coloured overlay while the panel/brush is on; **names are not drawn on the map yet** | **below** — the panel lists names, the map does not float them |
| Painting feel | Drag paints a trail | Press/release paints one square of 1/3/5 cells; no trail | **below** for feel (safe, undoable); a trail is 13B polish |
| Tax panel | Per-district sliders with a warning window | Four rows with the live rate and the ±5 limit enforced | **level** |

## Fixed during the phase
None of the "below" rows are inside the approved Phase 13 scope (map name sprites and a drag trail are
listed for later polish in `districts.md` §5/§12 which the owner approved with the spec; the sprite work
is art). They are listed for Phase 13B.
