# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 2 — Roads · piece F-2.2 (road panel settings row: shape buttons, height profile, level stepper, side treatment, side-view profile in the pill; Freebuff builds, Claude reviews the result later)** · Written: 2026-11-15 · Just finished: **C-2.2.4 (height profiles, level stepper, steep override, side treatment; built by Freebuff, UNREVIEWED by Claude — `docs/reviews/c-2.2.4-for-claude-review.md`)**.

> **Owner notes:**
> 1. C-2.2.4 is **not committed** yet. Ask me before every commit, and stage files by name.
> 2. Open a **Freebuff** session and paste the box below (owner rule 2026-11-15, FREEBUFF HAND-OFF RULE in AGENTS.md). Claude reviews C-2.2.4 and this piece afterwards.
> 3. Play first: press **T**, then **V** twice for a level road, **PgUp** a few times, drag; then **M** once for a slope; **Shift+V** for the override.
> 4. `docs/reviews/OPEN_FIXES.md` holds review rows; a Claude review of C-2.2.4 may add rows there — fix those first next time.

```text
HAND-OFF CHECK: Phase 2 was Claude-only, but the owner's FREEBUFF HAND-OFF RULE (AGENTS.md, 2026-11-15)
lets you build its UI, data, text, art and tests. Read that rule first. You are NOT Claude: mark every
change you make in this piece "unreviewed by Claude" in docs/PROGRESS.md, so a Claude review can follow.

FIRST, BEFORE ANY NEW WORK: open docs/reviews/OPEN_FIXES.md. Fix every row marked OPEN (details are in the
verdict file named in that row), add a test for each, mark the row FIXED with today's date, and tell the owner
a Claude re-review is needed. Only then start the piece below.

You are building Phase 2, PIECE F-2.2 (the road panel's settings row) of our original browser city-builder
(Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain language. Be careful
and test everything: no Claude is checking while you work. Read only what this step needs, text page reads
over screenshots, short replies.

1. Read: AGENTS.md; docs/phases/phase-2.md (row F-2.2 and the rules table); the "Piece C-2.2.4" and
   "Piece C-2.2.3" entries at the top of docs/DECISIONS.md; docs/reviews/c-2.2.4-for-claude-review.md;
   docs/specs/roads.md aspects 2, 3 and 4. Code: src/ui/RoadPanel.tsx (the empty settings row:
   data-testid "road-settings", and the shape button "road-shape"), src/ui/GameScreen.tsx (roadShape,
   roadProfile, levelOffset, steepOverride, roadSide state, the road.panel.* and road.preview.* label
   functions, and the window.__terraRoad hook), src/engine/roads.ts (ROAD_SHAPES, ROAD_PROFILES,
   ROAD_SIDES, ROAD_RULES.profile, RoadPreviewInfo), src/data/hotkeys.json, src/i18n/locales/en.json.

2. Reply with a 5-line plan and wait for my "go".

BUILD (F-2.2) — the road panel's settings row, the same for all four shapes:
- Shape buttons Straight (L) / Free angle / Arc / Pencil curve in the row, the current one showing as
  pressed; clicking one sets the shape (today only the single "Shape: … · G" cycle button exists). Keep
  the G key working and keep the same test id for the group so the existing browser tests still find it.
- Height profile: three buttons or one cycling button for Follow ground / Constant grade / Level, wired to
  the state C-2.2.4 added (V). Show which one is on.
- Level stepper in the row: a "−" and "+" button around the current level height in metres, 5.4 m a click,
  disabled (with a short reason in the tooltip) unless the profile is Level; Shift-click for 1 m and
  Alt+Shift-click for 0.5 m if the click modifiers can be read, otherwise just the 5.4 m step and say so.
- Side treatment: one cycling button for Auto / Slope / Retaining wall (M / Shift+M).
- A small side-view profile drawing in the live pill when the level is not 0 (and while dragging a grade or
  level road): a tiny inline SVG of the road line against a ground line, built ONLY from the numbers the
  plan already gives (RoadPreviewInfo.levelMeters, cutMeters, fillMeters, gradePercent) — no new geometry
  in the engine, no numbers recomputed in the UI.
- While you are here: make the road tool's state readable to the panel without duplicating it — extend
  window.__terraRoad with setProfile / setLevelOffset / setSide (it already has the getters) if the panel
  needs it, or pass the existing React callbacks down. Do not move road rules into the panel.
- Every number comes from src/data (roads.json profile block) and every player string is an English i18n
  key of our own wording (reuse road.shape.*, road.profile.*, road.side.* from C-2.2.4).

NOT NOW: bridges, viaducts, tunnels (2.4); junctions and roundabouts (2.3); wall and bank art (2.5);
street furniture and bulldoze (2.5); any change to how a road is planned, priced or saved.

CARRIED OVER (do not break these):
- C-2.2.4 added the profiles, the stepper, Shift+V and the side data; read §3 and §5 of
  docs/reviews/c-2.2.4-for-claude-review.md before touching any of it. Its engine work is Claude-review
  pending: do not change road rules, only wire the panel.
- Known and accepted: F-10 (the "Road built" toast covers the live line for ~2.4 s); a level road across
  rising ground is refused (cutting is 2.4); the wide-road ribbon at a tight bend can sit on a different
  side of the centre line per stretch; curved roads join only at their ends until 2.3; a pencil corner made
  of two straight runs is refused as "too tight".
- Owner questions still open (remind me once, do not build): Phase 1 reference questions in
  docs/reviews/phase-1-vs-reference.md (more maps, Flood tool, auto contours, map "block" edges);
  bug B-08 top bar overflow under ~820 px (Phase 0 HUD, leave unless I say).
- Browser tests: E2E_PORT=4391 if 4173 is busy. REVIEW_SHOTS=1 makes the review pictures.
- DO NOT TOUCH the American Hometown building models (src/models/**, src/tools/model*,
  src/data/americanModels.json, model-preview.html, docs/specs/building-catalog.md,
  docs/specs/city-styles.md and the "Building models" parts of PROGRESS/ASSETS/DECISIONS).

RULES THAT NEVER CHANGE:
- English only until the MVP; leave the kept Sinhala/Tamil files alone.
- Never copy any existing game's name, logo, art, sprites, UI layout, text, sounds, code or data.
- Do NOT git commit or push until I confirm in chat. Ask each time. Stage files by name,
  never `git add -A` or `git add .`.

FINISHING PIECE F-2.2:
- Run lint, `tsc -b`, unit tests, browser tests and build; fix every console error.
- Write docs/reviews/f-2.2-for-claude-review.md: files changed, tests added, doubts, and anything that
  needs a road-rules change (hand it to Claude instead of doing it).
- Set F-2.2 to "done (unreviewed by Claude)" in docs/phases/phase-2.md; update docs/PROGRESS.md and
  docs/DECISIONS.md.
- Copy this file to docs/prompts/old/2026-MM-DD-phase-2-piece-F-2.2.md, then rewrite
  docs/prompts/NEXT_SESSION_PROMPT.md for C-2.3 (crossings and junctions; Claude builds it, after
  reviewing C-2.2.4 and F-2.2).
- Reply: what was built (short bullets), tests run, what is next, and "The prompt for the
  next session is in docs/prompts/NEXT_SESSION_PROMPT.md."
- At step 2.6 only: reference comparison (docs/standards/REFERENCE_COMPARISON.md →
  docs/reviews/phase-2-vs-reference.md), specs marked "tested (Phase 2 slice)", the full
  "Phase 2 done" report, and a Phase 3 prompt.
```
