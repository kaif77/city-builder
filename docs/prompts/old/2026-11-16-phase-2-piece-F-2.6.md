# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 2 — Roads · piece F-2.6 (bug hunt, the live comparison against the reference again, and the missing Playwright tests from the 2.0 checklist)** · Written: 2026-11-16 · Just finished: **C-2.6 (a starting road from a map-edge entrance and the "Not linked to the city yet" warning) — built by Freebuff, UNREVIEWED by Claude: `docs/reviews/c-2.6-for-claude-review.md`; pictures `docs/reviews/img/c26-*.png`**.

> **Owner notes:**
> 1. C-2.6 is **not committed yet** (nor were the earlier pieces: check `git status`). Ask me before every commit, and stage files by name (never `git add -A` / `git add .`).
> 2. **Replace / Repaint is still an open question** (the approved bulldoze spec is silent). Do not build it until I answer; the question is in `docs/reviews/c-2.5-for-claude-review.md` §6 and `docs/reviews/f-2.5-for-claude-review.md` §6.
> 3. **F-2.6 is a bug hunt, not a feature.** Do not start new road features. Find what is broken in what exists, write it in `docs/reviews/`, fix the small ones with a test, and leave anything in Claude-only logic that needs a design choice in the notes for C-2.6b.
> 4. **The one road entrance per map** is the owner's answer to the Q5 gap and is recorded in `docs/DECISIONS.md` (2026-11-16). Three of the four maps cannot use their named entrance (cliff or sea too wide to bridge) and fall back to the nearest edge — judgement on that is in `docs/reviews/c-2.6-for-claude-review.md`, doubts 1–4.
> 5. The live comparison file is `docs/reviews/phase-2-roads-vs-cityrt-live.md`. Its "below" rows are the bug list for this piece; re-run it against both games (see `docs/standards/REFERENCE_COMPARISON.md`), and remember: compare behaviour only, never copy art, text, sounds or data.
> 6. Play every fix in the running game (the PLAY-TEST-FIX LOOP in AGENTS.md) and record any new art in `docs/ASSETS.md`.

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md (rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder (Freebuff) for Phase 2 (Roads) PIECE F-2.6 of our original browser city-builder
(Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain language, keep
replies short. Work under AGENTS.md's FREEBUFF HAND-OFF RULE: you may build it, mark the fixes
"unreviewed by Claude" in docs/PROGRESS.md, and a Claude session reviews it afterwards.

1. READ FIRST: AGENTS.md (ORIGINALITY RULES, PLACEMENT PREVIEW, FREEBUFF HAND-OFF RULE,
   PLAY-TEST-FIX LOOP); "Agent Build Spec — Original City Builder.md"; docs/DECISIONS.md (top entries);
   docs/PROGRESS.md (top entry); docs/specs/README.md; docs/specs/roads.md (all 21 aspects);
   docs/specs/road-structures.md, junctions.md and bulldoze-undo.md (they are all Phase 2);
   docs/phases/phase-2.md (rows F-2.6 and C-2.6b, and the 2.0 checklist in
   docs/reviews/phase-2-prep.md); docs/reviews/phase-2-roads-vs-cityrt-live.md;
   docs/reviews/c-2.6-for-claude-review.md and docs/reviews/phase-2-vs-reference.md if it exists.
   STOP if any Phase 2 spec is not marked "approved" (or past it, "tested"), and name it.

2. Reply with a 5-line plan and wait for my "go" before coding.

BUILD (F-2.6) — in plain words:
- BUG HUNT, not a new feature. Play every road tool end to end at 1440 px and 375 px: straight, L, free,
  arc, pencil, the four height profiles, junctions, roundabouts, bridges, viaducts, tunnels, bulldoze
  (click and box), undo/redo, save and reload, the starting road, the "not linked" warning. Also read the
  console for errors and watch the frame rate on a 384 map. Write what you find in
  docs/reviews/f-2.6-bug-hunt.md (what you did, what you expected, what happened, with pictures
  docs/reviews/img/f26-*.png), fix every small bug with a test, then play and test again from the start.
- Anything that needs a design choice, or that lives in the Claude-only rules (road shapes and geometry,
  the graph, placement checks and refusal reasons, which cells a road claims, levels/bridges/tunnels,
  junction and roundabout placement, drag input, undo records, save format), write it in
  docs/reviews/f-2.6-bug-hunt.md under "for C-2.6b" instead of redesigning it.
- MISSING PLAYWRIGHT TESTS from the 2.0 checklist: road drag and release, a bridge over a river, a
  refused steep road, undo of a road, and any other checklist row with no browser case yet. Add them to
  tests/e2e/phase2.spec.ts in the existing style.
- LIVE COMPARISON RE-RUN: fill in docs/reviews/phase-2-roads-vs-cityrt-live.md again by playing the
  reference (cityrt.com) and our build side by side, level only, and fix the "below" rows that are small
  and inside the approved specs.

NOT NOW: traffic, signals or pathfinding (Phase 11); Replace / Repaint (open question); the American
Hometown building models (do not touch src/models/**, src/tools/model*, src/data/americanModels.json,
model-preview.html, docs/specs/building-catalog.md or docs/specs/city-styles.md); other languages;
trade/rail/port edge connections.

RULES THAT NEVER CHANGE:
- English only until the MVP; leave the kept Sinhala/Tamil files alone.
- Never copy any existing game's name, logo, art, sprites, UI layout, text, sounds, code or data.
- Do NOT git commit or push until I confirm in chat. Ask each time. Stage files by name.
- Browser tests: E2E_PORT=4391 if 4173 is busy; REVIEW_SHOTS=1 makes the review pictures.

FINISHING PIECE F-2.6:
- Every bug you fix gets a test that fails before the fix, and the browser suite stays green.
- Play it in the running game after the fixes (desktop and 375 px), console error-free.
- Run npm run lint, npx tsc -b, npx vitest run, E2E_PORT=4391 npx playwright test and npm run build.
- Write docs/reviews/f-2.6-bug-hunt.md (what was found, what was fixed, what is left for C-2.6b, with
  pictures docs/reviews/img/f26-*.png), update docs/reviews/phase-2-roads-vs-cityrt-live.md, and update
  docs/PROGRESS.md ("unreviewed by Claude"), the F-2.6 row in docs/phases/phase-2.md and
  docs/reviews/CLAUDE_TEST_QUEUE.md.
- Copy this file to docs/prompts/old/2026-MM-DD-phase-2-piece-F-2.6.md, then rewrite
  docs/prompts/NEXT_SESSION_PROMPT.md for **C-2.6b** (fix what F-2.6 found in the Claude-only code, spec
  status "tested (Phase 2 slice)" in docs/specs/README.md, the reference comparison report
  docs/reviews/phase-2-vs-reference.md, and the "Phase 2 done" report, then a Phase 3 prompt).
- Reply: what was found and fixed (short bullets), tests run, what is left for C-2.6b, and "The prompt
  for the next session is in docs/prompts/NEXT_SESSION_PROMPT.md."
```
