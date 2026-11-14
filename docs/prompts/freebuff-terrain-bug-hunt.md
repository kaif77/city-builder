# Prompt for Freebuff — Phase 1 terrain bug hunt (find and report only)

Written 2026-11-14. Paste everything below the line into a new Freebuff session.

---

You are testing a browser city-builder game. Your job is to PLAY the game, FIND bugs in the terrain, and WRITE A BUG REPORT. You must NOT fix them.

HARD RULE — READ FIRST
- Phase 1 (terrain and terrain tools) is a Claude-only phase (see AGENTS.md, "CLAUDE-ONLY PHASES"). You are not a Claude model.
- Do NOT edit, create or delete any file under src/, tests/, e2e/, data/, public/ or any config file. Not even a one-line fix.
- The ONLY file you may create or edit is docs/reviews/phase-1-bug-hunt.md.
- Do NOT run git commit, git push, or any git command that changes history.
- If you think a fix is "obvious", describe it in the report instead.

READ FIRST (read only)
1. AGENTS.md
2. docs/phases/phase-1.md
3. docs/specs/terrain.md, docs/specs/maps-new-city.md, docs/specs/water.md, docs/specs/hud-toolbar.md
4. docs/PROGRESS.md (known bugs, so you don't report them twice)
5. docs/reviews/phase-1-vs-reference.md

HOW TO RUN
- `npm install` (only if node_modules is missing), then `npm run dev` and open the URL it prints (usually http://localhost:5173).
- Also run `npm run lint`, `npm run typecheck`, `npm test` and `npm run test:e2e` and note any failures (do not fix them).

WHAT TO TEST — play it like a player, in the real browser
1. New City wizard: every map (Green Valley, Tea Slopes, Coral Bay, Twin Lakes) × every size. Name validation (empty, very long, emoji, spaces only). Mode and difficulty. Back/next buttons. Loading screen.
2. Every terrain tool in the terrain panel (raise, lower, level, smooth, slope, flat lot, pond, lake, canal, fill water, beach, hill, mountain, erosion):
   - Hover preview BEFORE clicking: green where allowed, red with hatching and a reason where not. Does it follow the pointer on every move? Is it the right size for each brush size?
   - Click and drag strokes: small, long, fast, at the map edge, on water, on scenery, on steep slopes, at the max height (400 m) and min depth (−60 m).
   - Cost: does money go down by the shown estimate? Does it block when money is too low? Sandbox shows ∞ and never blocks on money?
   - Undo: one stroke = one undo, refund is exact.
   - Hill/Mountain locked below 500 residents in Classic/Tough, free in Sandbox.
3. Water: does it look right, fill correctly, leak, flicker, or float above the ground?
   WATER TOOLS ON THE SAME SPOT — test this carefully, the owner has seen bugs here.
   Use Pond, Lake and Fill Water on the SAME cells, in every order, and write down what happens each time:
   - Pond then Pond again on the same spot (and half-overlapping).
   - Pond then Lake on top; Lake then Pond on top.
   - Pond then Fill Water; Lake then Fill Water; Fill Water on dry land; Fill Water twice.
   - Pond/Lake/Fill Water on the sea (Coral Bay) and on the existing lakes (Twin Lakes).
   - Pond or Lake right next to an existing one so the edges touch — do the waters join, leave a wall, or show two levels?
   - Pond/Lake on a slope or hillside — does water stay level or tilt? Does it spill over the low side or float above it?
   - Raise, Lower, Level, Smooth, Beach and Canal on top of a pond/lake you just made — does the water follow, stay floating in the air, or get stuck underground?
   - Undo after each combination: does the ground AND the water go back exactly? Is the money refund exact? Undo twice in a row?
   - Check cost each time: does placing water where water already exists still charge money? Is the hover preview green/red correctly (e.g. red "already water")?
   - Look from low camera angles and zoomed in: gaps, flicker (z-fighting), two water surfaces on top of each other, water showing through the ground.
   For every combo, record: map, tool order, brush size, what you saw, money before/after, and a screenshot.
4. Camera: pan, rotate, zoom, tilt, Home key to centre, map edges, camera going under the terrain, trackpad and mouse wheel.
5. Visuals: holes or cracks between chunks, wrong ground colours, z-fighting/flicker, trees or scenery floating or buried after editing terrain.
6. HUD and keys: Esc closes tool then panel, tool switching, money/year/population display.
7. Phone width (resize the browser to ~375 px wide) and a second browser if you have one.
8. Performance: 384×384 map — does editing terrain stutter? Note FPS from the developer panel if you can open it.
9. Browser console: write down EVERY error or warning, with the steps that caused it.

THE REPORT — write docs/reviews/phase-1-bug-hunt.md
For each bug, one section:
- ID (B-01, B-02, …) and a short title
- Severity: blocker / major / minor / cosmetic
- Steps to reproduce (numbered, exact: map, size, tool, brush size, where you clicked)
- What happened vs what should happen (quote the spec line if one applies)
- Console errors (copy them)
- Likely cause: file and line if you can find it by reading the code, plus your suggested fix in words (NOT applied)
- Screenshot path if you took one (save under docs/reviews/img/)

End the report with: test command results (pass/fail counts), a list of things you tested that worked fine, and anything you could not test.

When done, tell the owner: "Bug report is in docs/reviews/phase-1-bug-hunt.md. Give it to Claude to fix — Phase 1 fixes are Claude-only." Do not change any other file.
