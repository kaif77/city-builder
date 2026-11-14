# Prompt for Freebuff — Phase 2, piece F-2.2a (code allowed, limited files)

Written 2026-11-15. Paste everything below the line into a new Freebuff session, **after** the
step 2.1 commit is confirmed (clean tree). When Freebuff is done, open a short Claude (Sonnet)
session and say: "Review Freebuff's F-2.2a changes against docs/prompts/freebuff-phase-2-2.2a.md".

---

You are building a small, safe piece of Phase 2 (roads) of our original browser city-builder,
Terra Nova (money is Coins ◉). I am the owner and not a programmer; explain in plain language and
keep replies short.

READ THIS RULE FIRST
- Phase 2 is a Claude-only phase, with ONE exception (AGENTS.md, "PHASE 2 EXCEPTION", owner rule
  2026-11-15). You may build ONLY the items in "WHAT TO BUILD" below, in ONLY these files:
  - src/data/roads.json — the "costPerTile" (and "upkeep" if it is per tile) numbers of each type,
    and nothing else in that file.
  - src/i18n/locales/en.json — English strings only.
  - src/ui/RoadPanel.tsx and src/ui/RoadGlyph*.tsx — panel layout and text.
  - src/styles.css — the `.road-*` rules only.
  - src/ui/GameScreen.tsx — ONLY two places: the `roadLabel` text function (around line 540) and
    the `showToast(t('toast.roadBuilt'))` line (around line 310). Read values that already exist;
    do not add new road rules or checks.
  - Tests: src/ui/*.test.tsx (new or existing), src/i18n/i18n.test.ts,
    src/engine/roads.test.ts and src/engine/roadFixes.test.ts ONLY to update numbers or tab
    labels that changed, tests/e2e/phase2.spec.ts.
  - docs/DECISIONS.md, docs/PROGRESS.md, docs/specs/roads.md (aspect 5 line marked REVIEW only).
- NEVER edit: src/engine/** (except the two test files above, numbers only), src/save/**,
  src/render/**, src/data/saves.json, any other part of GameScreen.tsx, roadGraph, preview,
  pointer/Esc/drag handling. If something you need is there, STOP and write it in
  docs/reviews/f-2.2a-needs-claude.md instead.
- English only. Never copy any other game's names, text, numbers, art or layout.
- Do NOT run git commit, push, add, stash, reset or checkout. Leave all changes uncommitted.

READ FIRST (only these)
1. AGENTS.md (whole file).
2. docs/reviews/phase-2-roads-vs-cityrt-live.md: section 3 rows C1, C17, C18, C19; section 4
   (originality); section 6 answers.
3. docs/DECISIONS.md, the top entry "2026-11-15 — Roads: owner answers".
4. src/data/roads.json, src/ui/RoadPanel.tsx, src/styles.css (.road-* rules), the road keys in
   src/i18n/locales/en.json ("roads", "road", "toast").
5. Our screenshots of the problems: docs/reviews/img/p2-R-hover-no-price.jpg,
   p2-R-selected-tile-blank.jpg, p2-R-built-plain-ribbon.jpg.

WHAT TO BUILD
1. OWN PRICES (owner Q6). Today our prices equal another game's list exactly
   (60, 50, 70, 90, 160, 150, 165, 140, 180, 240, 320). Make our own curve and write the rule in
   DECISIONS.md, for example: price = base × lanes-factor × width-factor × extras (parking,
   trees, median), rounded to a multiple of 5. Rules: no type may keep its old number or take
   any number from the old list; keep the order (walking/one-way cheapest, highway dearest);
   keep every price within ±25 % of today's so the money balance still works; ramp included.
   Show the old → new table in DECISIONS.md.
2. OWN TAB NAMES (owner Q6). Change only the English labels of the four tabs (keys under
   "road.tab" in en.json); keep the ids (streets, curbside, wide, highway) and every
   data-testid. Pick short names in your own words (ideas: "Local", "Main streets", "Big roads",
   "Motorway" — choose your own). Update the REVIEW line in docs/specs/roads.md aspect 5 with
   the new names.
3. PRICE BEFORE THE FIRST CLICK (row C1). In `roadLabel`, when not dragging, show the type and
   its price per tile, e.g. "Street · ◉ 55 / tile · drag to draw". Use the same price the panel
   tile shows (catalogue cost, and the Sandbox "Free" rule already used by the panel). Add/adjust
   the en.json key; keep `{type}`.
4. TOAST WITH THE AMOUNT (row C19). After building, the toast reads e.g. "Road built · ◉ 908"
   (Sandbox: "Road built"). Use the cost already returned by the build result; if it is not
   available at that line without changing other code, STOP and write it in the needs-claude
   file instead.
5. BLANK SELECTED TILE (row C17). Clicking the road tile that is already armed turns it blank
   white (name and price vanish). Find the CSS/state cause in RoadPanel.tsx / styles.css and fix
   it so the armed tile always shows its icon, name and price. When the armed tile is clicked
   again, show a short hint in the live line in your own words, e.g. "Already in use — press
   Esc to put it away".
6. COLLAPSE BUTTON (row C18). Add a small collapse/expand button in the road panel header. When
   collapsed, hide the tabs and tiles; keep the header, the (empty for now) settings row and the
   live line visible, so more of the map is free. The road tool stays armed. Remember the
   choice for this session only (React state; no save changes). Give it data-testid
   "road-collapse" and an aria-label in en.json.

TESTS (must pass)
- Unit: a test that every road price differs from the old list and keeps the order rule; a
  RoadPanel test that the armed tile still shows name and price after a second click; a test
  that collapse hides the tiles and keeps the live line.
- Update existing tests that check old prices or tab labels (numbers and labels only).
- Playwright (tests/e2e/phase2.spec.ts): hover over free ground with Street armed → pill shows
  the price per tile (green case still green); collapse button hides tiles; red cases from 2.1
  still red. Use E2E_PORT=4391 if 4173 is busy.
- Run: `npm run lint`, `npx tsc -b`, `npm test`, `npm run test:e2e`, `npm run build`.
  All must pass; the browser console must stay clean.

CHECK IN THE RUNNING GAME (not only in code)
Start the dev server, open a Classic city, press T, hover the map: the pill shows the price; draw a
road: the toast shows the amount; click the armed Street tile twice: it stays readable; collapse and
expand the panel. Save 3 screenshots in docs/reviews/img/ named f22a-*.png (our game only).

FINISH
- Add a short entry to docs/DECISIONS.md (prices rule + table, tab names) and a line to
  docs/PROGRESS.md ("F-2.2a built by Freebuff, waiting for Claude review").
- In docs/phases/phase-2.md, set F-2.2a status to "built, waiting for Claude review".
- Reply with: what changed (plain bullets), the old → new price table, the new tab names, test
  results, anything you stopped on (needs-claude file), and the files you changed.
