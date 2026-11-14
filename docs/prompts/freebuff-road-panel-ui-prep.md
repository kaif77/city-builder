# Prompt for Freebuff — road panel UI prep (no code)

Written 2026-11-14. Paste everything below the line into a new Freebuff session.
Purpose: the road panel (step 2.1) does not match the terrain panel's look. Freebuff prepares
the design notes and spec text; Claude then builds it in one short session.

---

You are preparing a UI change for a browser city-builder game. You write NOTES AND SPEC TEXT
ONLY. You must NOT write code.

HARD RULE — READ FIRST
- Phase 2 (roads) is a Claude-only phase (AGENTS.md, "CLAUDE-ONLY PHASES"), and that includes
  "just the UI part". You are not a Claude model.
- Do NOT edit, create or delete any file under src/, tests/, public/ or any config file.
- You MAY edit only:
  - docs/reviews/road-panel-ui-prep.md (create it: your main output)
  - docs/specs/roads.md, aspect "5. Controls & UI" only: ADD lines marked "PROPOSED:" and
    "REVIEW:". Never delete or reword existing text.
  - docs/DECISIONS.md: add one entry marked "PROPOSED (needs owner OK)".
  - screenshots of OUR game in docs/reviews/img/ (name them ui-*.png).
- No git commands that change files or history. Step 2.1 is still uncommitted; leave it.

WHY THIS IS NEEDED
The terrain panel (key `\`) uses small square tool tiles: an icon on top, a one-word name,
grouped under small headings (Land / Water / Landforms), then a settings row (Size, Strength,
Edge), then a live status strip. The road panel (key T) instead shows wide info cards with a
flat grey bar where an icon should be, then 3 lines of very small faded text (lanes, speed,
cost, upkeep), and no settings row. The two panels should feel like one game.

READ FIRST (read only)
1. AGENTS.md
2. src/ui/TerrainPanel.tsx and src/ui/RoadPanel.tsx (to describe current layout, not to edit)
3. src/styles.css — the `.terrain-*`, `.brush-*` and `.road-*` rules
4. src/data/roads.json (the 12 road types: lanes, oneWay, widthCells, speed, cost, upkeep,
   color, tab, unlockResidents)
5. docs/specs/roads.md aspect 5 (Controls & UI) and aspect 6 (Feedback)
6. docs/reviews/phase-2-step-2.1-bug-hunt.md — bugs P2-B-11, P2-B-12, P2-B-13 are about the
   panel; fold them into your plan
7. docs/standards/FEATURE_STANDARD.md (how specs are written)
8. Reference screenshots /screenshots/10-roads-panel.jpg and 16-terrain-tools.jpg — for
   LAYOUT LOGIC only. Never copy their art, icons, styling or text.

ALSO LOOK AT THE GAME
Run `npm run dev`, start a city, open the terrain panel and the road panel at desktop width
and at 375 px. Take screenshots of both (docs/reviews/img/ui-terrain-*.png, ui-roads-*.png).

WRITE docs/reviews/road-panel-ui-prep.md WITH THESE PARTS
1. Side-by-side table: terrain panel vs road panel, row by row (tile size, icon, name, text
   size, grouping, settings row, live strip, locked look, armed look, 375 px layout). Mark each
   row "match" or "differs" and say what the road panel should do.
2. Target layout for the road panel, in words plus a small ASCII sketch:
   - Tiles in the terrain style: icon, name, ONE short line (price per tile; in Sandbox show
     the price too, e.g. struck through or "free" next to it — fixes P2-B-13).
   - Lanes, speed, capacity, cost and upkeep move to the hover tooltip AND to the live strip
     when a tile is hovered/armed (spec aspect 5 says "Tooltip on cards"; add capacity — fixes
     P2-B-12; capacity numbers do not exist in roads.json yet, so mark them PROPOSED).
   - Group headings inside a tab where it helps (e.g. Streets: Two-way / One-way / People only).
   - An empty settings row under the tiles, reserved for step 2.2 (Straight / Curve / Arc /
     Free, level stepper) and 2.5 (surface). Name what goes where; do not design 2.2 behaviour.
   - Same armed (dark) and locked (hatched + "500 people") look as terrain tiles.
3. One icon description per road type (all 12), our own design, drawn from plain shapes like
   the terrain glyphs or as a tiny top-down SVG: road width, number of lanes as lane lines,
   one-way arrow, trees for tree-lined, people/dots for walking street, parking bays,
   highway shield-free (no real-world signs or logos). Say which roads.json fields drive it so
   it can be generated from data, not hand-drawn per type.
4. Acceptance checklist for Claude (short, testable lines), e.g. "tile height equals terrain
   tile height", "no text under 0.7rem on tiles", "Sandbox tile shows the price",
   "tooltip lists lanes, speed, capacity, cost, upkeep", "fits 375 px without horizontal
   scroll", "existing Playwright test ids road-card-<id> and road-tab-<id> still work".
5. A shared rule for ALL future build panels (Zones, Utilities, Services…): same tile, same
   settings row, same live strip. Write it as a PROPOSED paragraph Claude or the owner can
   copy into docs/standards/FEATURE_STANDARD.md (do NOT edit that file yourself).
6. Step list for Claude (3–6 small steps, files to touch, which tests to update), so Claude
   can do it in ONE Sonnet session without re-reading everything.
7. Open questions for the owner (max 3, each with 2–3 options and your recommendation).

THEN
- Add to docs/specs/roads.md aspect 5 a few "PROPOSED:" lines summarising the target layout,
  and a "REVIEW:" line noting that the panel look was never specified (cause of the mismatch).
- Add one PROPOSED entry to docs/DECISIONS.md: "Build panels share the terrain panel's tile
  layout" with the reason.

RULES THAT NEVER CHANGE
- English only. All wording your own. Never copy any existing game's name, art, icons, UI
  styling, text or sounds.

When done, tell the owner: "Road panel UI notes are in docs/reviews/road-panel-ui-prep.md.
Answer the open questions, then give it to Claude (Sonnet) to build — roads UI is Claude-only."
Do not change any other file.
