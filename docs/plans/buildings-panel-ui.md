# Plan — Buildings panel UI improvement

**Status: APPROVED by the owner 2026-11-17 — decisions locked in below. Awaiting the owner's "go"
to write code. No game code has been changed.**
**Written: 2026-11-17.** Follow-up to Phase 3's Buildings panel (P-3.5). Builder: Freebuff.

## Goal (plain language)

The Homes / Shops / Offices / Industry popups are small and text-only. The owner wants them to
look and feel more like the reference picture: a wide menu with a **picture of each building on a
card**, with its name, price and jobs/residents easy to scan.

**This is a look-and-feel change only.** Every game rule stays exactly as it is: the prices, the
green/red footprint preview, drag-to-size, floors, Look, Front, Move, locking, undo and saves are
untouched. If any of those change, this plan has gone too far.

## Where the code lives

- The panel: `src/ui/PlacePanel.tsx` (header + category chips lines 94–118, cards 120–156, Floors /
  Look / Front / Move row 158–227, live line and beige note 229–244).
- Its styles: `src/styles.css` lines 1707–1775 (the buildings-panel block) plus the shared
  `.tool-panel` rule at lines 327–340.
- Card data: `src/data/placedBuildings.json` (12 cards, 3 per category).
- The approved 3D models already exist and are listed in `cardModels` in that same JSON; the
  renderer bakes them into the map (`.render/buildingModels.ts`). We can make pictures from those
  models without touching them.

## Steps

1. **Decisions settled with the owner 2026-11-17** (see "Decisions locked in" below): thumbnails
   are approved as UI polish now, faithful renders of the approved models, wide bar docked above
   the toolbar, and no filters / search in this piece.

2. **Make thumbnails from our own approved models (offline, once).**
   - Add a small page/script that shows each of the 12 models on a plain cream background and
     captures a small PNG of each (we already use Playwright screenshots elsewhere).
   - Save the PNGs as game assets (e.g. `public/thumbs/`) and record every one in
     `docs/ASSETS.md` as "derived from our own approved models — ours".
   - Cards read the PNG path from data (`placedBuildings.json`), not from hard-coded code.
   - **No live 3D in the panel** — 12 extra WebGL canvases would hurt the 60 FPS target. Images
     are drawn once and cost nothing while playing.

3. **Widen and re-dock just this panel.**
   - Give `.place-panel` its own width (roughly the bar width in the reference) and keep the
     bottom position above the toolbar. Do **not** change the shared `.tool-panel` rule, so the
     other tool panels stay as they are.
   - Header gets the category name, a small model/style badge, and a Close "×" on the right.

4. **Redesign each card.** Thumbnail on top, then name, then price with a coin mark, size in tiles,
   and residents/jobs with a small people mark. Locked cards keep their clear "unlock at N people"
   badge and greyed-out look. Clicking a card still does exactly what it does today.

5. **Tidy the controls.** Show the Floors / Look / Front / Move strip only while a card is picked
   (armed), so the default menu is clean. Keep the live green/red placement line — it is useful
   feedback and stays.

6. **Shrink the big beige instructions box** (4 dense lines today) to a small "?" help button that
   opens the same text on demand. Placeholder cards still explain drag / Tab / R / Shift-drag.

7. **Style pass.** Rounded cards, clear hover / selected / locked states, consistent spacing and
   the existing cream palette. Check it at desktop size and at **375 px phone width** — the wide
   bar must scroll or wrap, never run off screen or cover the toolbar.

8. **Text and i18n.** Any new labels (e.g. filters, help title) go in `src/i18n/locales/en.json`
   only, in our own words. English only until the MVP, as AGENTS.md requires.

9. **Tests and play-test (the PLAY-TEST-FIX LOOP).**
   - Update `src/ui/PlacePanel.test.tsx` for the new layout, thumbnails and help toggle.
   - Add a browser case: open each of the four categories, see thumbnails, pick a card, place and
     undo, check the live green/red line, check 375 px, console empty.
   - Play it in the running game (draw, click, undo, redo, Esc, right-click, save/reload, refused
     and allowed cases), write any problem in `docs/reviews/`, fix it, add a test, repeat until a
     full pass finds nothing.
   - Run `npm run lint`, `npx tsc -b`, `npx vitest run`, the browser suite and `npm run build`.
   - Do the reference comparison and write `docs/reviews/phase-3-panel-vs-reference.md`
     (level only — never copy their art, text or code).

10. **Docs and hand-off.** Update `docs/PROGRESS.md`, `docs/DECISIONS.md`, `docs/ASSETS.md`, and
    add a row to `docs/reviews/CLAUDE_TEST_QUEUE.md` ("unreviewed by Claude"). Do **not** commit —
    the owner confirms each commit in chat. No change to `docs/prompts/NEXT_SESSION_PROMPT.md`
    unless the owner wants this treated as a phase.

## Decisions locked in (owner, 2026-11-17)

1. **Thumbnails now as UI polish.** The owner approved pulling card thumbnails forward from
   Phase 13 into this piece. They are pictures of our own already-approved models; no model or
   catalogue work is duplicated.
2. **Filters / search: later.** Not in this piece. Each category has only 3 cards, so they would
   add clutter without benefit; revisit when the catalogue grows.
3. **Faithful renders of the approved models.** Thumbnails are small pictures generated from the
   12 approved American Hometown models, not hand-drawn icons.
4. **Wide bar docked above the toolbar.** This is the recommended layout, like the reference; it
   leaves more map visible than a centred panel.

## Acceptance checklist (to fill when built)

- [ ] Each Homes / Shops / Offices / Industry popup shows a picture on every card.
- [ ] Panel is wide, sits above the toolbar, and fits at 375 px without covering controls.
- [ ] Price, size and residents/jobs are readable; locked cards show their unlock reason.
- [ ] Floors / Look / Front / Move appear only for the picked card; live green/red line kept.
- [ ] The 4-line beige note is replaced by a help toggle with the same guidance.
- [ ] No game rule, price, save or undo behaviour changed.
- [ ] New art recorded in ASSETS.md; all new text is English i18n keys.
- [ ] Unit + browser tests green; played in game; lint / tsc / build clean; console empty.
- [ ] Reference comparison written; PROGRESS / DECISIONS / test queue updated.
