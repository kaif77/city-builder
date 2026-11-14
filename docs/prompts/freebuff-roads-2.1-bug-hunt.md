# Prompt for Freebuff — Phase 2 step 2.1 roads bug hunt (find and report only)

Written 2026-11-14. Paste everything below the line into a new Freebuff session.
Part A: bug hunt. Part B: comparison with the reference game (cityrt.com).
Covers what step 2.1 built: road catalogue and panel (T), straight road drawing with snapping,
live cost, green/red hover preview, roads locking terrain, undo/redo, save version 2.

---

You are testing a browser city-builder game. Your job is to PLAY the game, FIND bugs in the
new road tools (Phase 2, step 2.1), and WRITE A BUG REPORT. You must NOT fix them.

HARD RULE — READ FIRST
- Phase 2 (roads) is a Claude-only phase (see AGENTS.md, "CLAUDE-ONLY PHASES"). You are not a
  Claude model.
- Do NOT edit, create or delete any file under src/, tests/, public/ or any config file
  (package.json, vite/tsconfig/eslint/playwright configs, .claude/). Not even a one-line fix.
- The ONLY files you may create or edit are docs/reviews/phase-2-step-2.1-bug-hunt.md,
  docs/reviews/phase-2-step-2.1-vs-reference.md, screenshots OF OUR GAME under
  docs/reviews/img/ (name them p2-B-NN-*.png or p2-ref-*.png), and new reference screenshots
  in the git-ignored /screenshots folder (see PART B).
- Do NOT run git commit, push, add, stash, checkout, reset or any git command that changes
  files or history. The step 2.1 work is not committed yet; leave the working tree exactly as
  it is. `git status` / `git diff` to read are fine.
- If you think a fix is "obvious", describe it in the report instead.

READ FIRST (read only)
1. AGENTS.md
2. docs/phases/phase-2.md (step table: only 2.1 is built)
3. docs/PROGRESS.md — the "Phase 2 — Roads: step 2.1 built" section, especially
   "Known gaps in 2.1 (on purpose)". Do NOT report those gaps as bugs.
4. docs/specs/roads.md (main spec) and docs/reviews/phase-2-prep.md (the test checklist —
   rows marked 2.1 are what should work now)
5. The "Step 2.1 built" entry in docs/DECISIONS.md
6. src/data/roads.json (the real numbers: costs, snap 6 m, min length 8 m, max grade per type,
   unlock residents, widths)
7. docs/standards/REFERENCE_COMPARISON.md (rules for PART B)
8. "CityRT Analysis and Recreation Guide.md": section "F4. Roads (T)" and "D5. Roads: auto
   bridge" only

NOT BUILT YET — do not report as bugs (later steps)
- Curves, arcs, free angle, Shift 15° snap, height modes (V), level stepper, steep override (2.2)
- Junctions / crossing roads splitting, angle < 20°, 16 m spacing, roundabouts (2.3).
  Until then, dragging across an existing road more than 24 m from a join point is refused
  as "Blocked by road" — that is expected.
- Bridges, tunnels, viaducts — water is refused for now (2.4)
- Bulldozing roads, upgrading, lamps/kerbs/markings (2.5)
- Save/Load buttons (Phase 14); top bar overflow under ~820 px (known bug B-08)

HOW TO RUN
- `npm install` only if node_modules is missing, then `npm run dev` and open the URL it prints.
- Also run `npm run lint`, `npm run typecheck`, `npm test` and `npm run test:e2e`
  (use `E2E_PORT=4391 npm run test:e2e` if port 4173 is busy). Note failures; do not fix them.
- In the browser console, `window.__terra` is a debug handle on the live world (for example to
  read road cells or money). Use it to CHECK what you see, never to change game state for a
  test result you then report as a bug.

WHAT TO TEST — play it like a player, in the real browser
Start cities on several maps (Green Valley, Tea Slopes for hills, Coral Bay for sea, Twin Lakes)
in Sandbox, Classic and Tough. Record map, size, mode for every bug.

1. Road panel (key T)
   - Opens and arms the road tool at once; tabs Streets / Curbside / Wide / Highway; every card
     shows lanes, speed, cost and upkeep per tile.
   - Locked types show the residents needed and cannot be built (Classic/Tough). In Sandbox,
     are they unlocked as the spec says?
   - Esc closes the tool, then the panel. Switching to another tool (terrain `\`) disarms roads.
   - Text: typos, clipped words, wrong plurals, "1 tiles", untranslated keys like "msg.roads.x".

2. Hover preview BEFORE any click (owner's hard rule)
   - With the tool armed, a tile-snapped square follows the pointer on EVERY move.
   - Green on open flat land; red with hatching and a reason label over: scenery buildings,
     trees/woods, protected cells, water, the map edge / off the map, slopes too steep for the
     type, when money is too low, when the type is locked.
   - Is the reason the right one? (e.g. water should say water, not "blocked").
   - Wide roads (Boulevard, Four-lane, Avenue, Highway): is the square 2 cells wide?

3. Drawing straight roads (drag)
   - Short drag under 8 m → red "too short"; exactly at / just over 8 m → green.
   - Live label while dragging: type · length · cost (+ grade when over 3 %). Does the cost in
     the label equal the money actually taken on release? Check to the coin.
   - Long drags, diagonal drags, drags at every angle, drags ending off the map, drags starting
     on a red cell, very fast drags, drag then move the pointer back to the start.
   - Release on a red ghost → nothing built, no money taken. Esc mid-drag → nothing built.
   - Right-click or leaving the canvas mid-drag; switching tab/window mid-drag.
   - Does the drawn road sit on the ground everywhere (no floating, no sinking, no gaps on hills)?
   - Money edges in Classic: exactly enough money → builds; one coin short → red, nothing taken.
     Tough costs more (x1.25 for roads); Sandbox never blocks on money.

4. Snapping and joining
   - Start or end a new road within ~6 m of an existing road end → it snaps and joins.
   - Snapping from the side of a wide road near its end.
   - Ending on the side of an existing road → the old road splits in two. Check both halves
     still look and behave right, and that undo puts back ONE road.
   - Snap to a road of a different type; snap on a slope; two roads ending on the same point.

5. Undo / redo
   - One road = one undo step; refund is exact; cells free again (the hover goes green there).
   - Undo / redo several times in a row, after a side-split, after building 10 roads, mixed with
     terrain strokes. Redo charges the money again?

6. Roads lock terrain
   - After a road is built, terrain tools (Raise, Lower, Level, Pond, Canal…) over road cells
     must show red and refuse. After undoing the road, the same cells must be green again.
   - Terrain edit right next to a road: does the road float or get buried?

7. Steep ground
   - On Tea Slopes, drag each road type up a hill. Is the max grade from roads.json enforced per
     type (Highway stricter than Street)? Is the shown grade % believable?

8. Save version 2
   - If anything in the UI saves/restores (reload, unsaved-changes prompt), check roads survive.
     The migration itself has unit tests; just report anything odd you see.

9. Visuals and performance
   - Z-fighting/flicker between road and ground, roads showing through hills, gaps where two
     roads join, wrong colour per type.
   - Build 50+ roads on a 384 map: does dragging stutter? FPS from the developer panel if you
     can open it.

10. Phone width (~375 px) and touch if you can: can you open the panel, see the preview, draw a
    road? Second browser (Safari/Firefox) if you have one.

11. Browser console: write down EVERY error or warning, with the steps that caused it.

THE REPORT — write docs/reviews/phase-2-step-2.1-bug-hunt.md
Start with a summary table (ID, title, severity), then for each bug one section:
- ID (P2-B-01, P2-B-02, …) and a short title
- Severity: blocker / major / minor / cosmetic
- Steps to reproduce (numbered, exact: map, size, mode, road type, where you dragged, money)
- What happened vs what should happen (quote the roads.md line or prep-checklist row ID if
  one applies)
- Console errors (copy them)
- Likely cause: file and line if you can find it by reading the code (src/engine/roads.ts,
  src/engine/roadGraph.ts, src/ui/RoadPanel.tsx, src/ui/GameScreen.tsx, src/render/roadMesh.ts),
  plus your suggested fix in words (NOT applied)
- Which missing test would have caught it (unit or Playwright), in one line
- Screenshot path if you took one

End the report with: test command results (pass/fail counts), a list of things you tested that
worked fine, and anything you could not test.

PART B — COMPARE WITH THE REFERENCE GAME (cityrt.com)
Goal: check that our roads are at the same LEVEL as the reference game's roads (completeness,
flow, feedback, feel, look, robustness). This is a quality check only. Follow
docs/standards/REFERENCE_COMPARISON.md exactly.

NEVER (non-negotiable)
- Never download, scrape, save, view-source-copy or decompile cityrt.com files, code, models,
  textures, sounds or data. Never copy their names, text, icons, UI styling or art into our
  game or into a suggested fix. Describe behaviour in your own words.
- Do not log in or create an account. If the site asks for a sign-in, stop and ask the owner.
- Reference screenshots go ONLY in the git-ignored /screenshots folder, numbered after the
  last one (currently 127, so start at 128, name NNN-topic.jpg). Never put them in docs/.

SOURCES (in this order)
1. Existing reference screenshots in /screenshots: 10 (roads panel), 31 (placement grid),
   74 (road surface picker), 90 (terrain blocked by house and road), 102 + 103 (road over
   river, auto bridge), 114 (elevated road cost), 115 (road blocked: house in the way),
   116 (undo road, full refund), 117 (highway joins street).
2. The guide's "F4. Roads (T)" table.
3. If you have a browser: open cityrt.com, start a city and play the road tool yourself to
   watch the behaviour the screenshots don't show (hover before click, blocked labels, snap
   distance feel, drag on steep ground, money taken, undo).

COMPARE THESE ROWS (at least) — for each, what the reference does vs what ours does
- Road panel: number of road types and tabs, what each card tells the player (cost, upkeep,
  lanes, speed, locks), how fast you get from "open panel" to "drawing".
- Hover preview before the first click: shape, grid snap, colour, blocked reason text.
- Drawing a straight road: number of clicks/drags, live label contents, how cost is shown,
  what happens on release.
- Snapping/joining to an existing road end and to a road's side (T-join).
- Blocked cases: house/scenery in the way (115), steep slope, water, map edge, no money —
  does each give a clear reason? How does each look?
- Undo/redo and refund (116).
- Roads on hills: does the road follow the ground? Cost on slopes. Refusal when too steep.
- Terrain tools refused under roads (90).
- Look: road width, edges, how roads sit on terrain, colour per type, joins between roads.
- Feel: lag on pointer move, drag smoothness on a big map.
- Robustness: console errors, stuck states, Esc mid-drag.
- Things the reference has that come in LATER steps (curves, arcs, height V/PgUp, junctions,
  roundabouts, bridges 102/103, elevated 114, tunnels, highway joins 117, surfaces 74, lamps
  and kerbs): list them in one table with the step that will build them (2.2–2.5) and Level
  "not built yet (2.x)". Do NOT mark these "below". Flag only reference features that NO
  step in docs/phases/phase-2.md or docs/specs/roads.md covers — those go to "Owner questions".

WRITE docs/reviews/phase-2-step-2.1-vs-reference.md
- Header: date, tester (Freebuff), build (branch + `git log -1 --oneline`, note that 2.1 is
  uncommitted), which sources you used (screenshot numbers, live site yes/no).
- The table from the standard:
  | Feature | Reference does (screenshot no. / observed) | Ours does (our screenshot) | Level: below / equal / above | Fix or owner question |
- For every "below" row: what exactly is missing, which spec aspect in docs/specs/roads.md
  covers it, and a suggested fix in words (NOT applied, our own design). If the bug also
  appears in Part A, link its P2-B-NN ID instead of repeating it.
- Then the "not built yet" table, then "Owner questions" (features not in any spec).
- End with a count: rows equal or above / below / not built yet.

When done, tell the owner: "Bug report is in docs/reviews/phase-2-step-2.1-bug-hunt.md and the
reference comparison is in docs/reviews/phase-2-step-2.1-vs-reference.md. Give both to Claude to
fix — Phase 2 fixes are Claude-only." Do not change any other file.
