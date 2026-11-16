# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 2 — Roads · piece C-2.6b (fix what F-2.6 found in the Claude-only road rules, mark the four Phase 2 specs "tested (Phase 2 slice)", write the reference-comparison report, and give the "Phase 2 done" report)** · Written: 2026-11-16 · Just finished: **F-2.6 (bug hunt, four bug fixes, the missing refused-steep-road browser case — built by Freebuff, UNREVIEWED by Claude: `docs/reviews/f-2.6-bug-hunt.md`, pictures `docs/reviews/img/f26-*.png`)**.

> **Owner notes:**
> 1. Nothing since the C-2.2.3 baseline is committed (check `git status`). Ask me before every commit, and stage files by name (never `git add -A` / `git add .`).
> 2. **Replace / Repaint is still an open question** (the approved specs are silent). Do not build it until I answer; the questions are in `docs/reviews/c-2.5-for-claude-review.md` §6 and `docs/reviews/f-2.5-for-claude-review.md` §6.
> 3. **The live side-by-side against cityrt.com was not re-run in F-2.6** — the reference now sits behind an account / anti-bot gate. If I give you my account in chat, run it; otherwise write the report from our own build and say plainly that the reference could not be opened.
> 4. The 60 fps bar was **not** verified (headless Chromium renders WebGL in software). If you can, measure on my laptop in a real browser.
> 5. **Run the browser suite only after stopping any stale `vite preview` on the port** (`lsof -ti tcp:4391`), because Playwright reuses it and will happily test an old build.
> 6. This piece ends Phase 2: read `AGENTS.md` "DEFINITION OF DONE FOR EACH PHASE" and reply with exactly its four parts.

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md (rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for Phase 2 (Roads) PIECE C-2.6b of our original browser city-builder (Terra Nova;
money is Coins ◉). I am the owner and not a programmer; explain in plain language, keep replies short.
Work under AGENTS.md's FREEBUFF HAND-OFF RULE: you may build it and mark it "unreviewed by Claude" in
docs/PROGRESS.md. This is the last piece of Phase 2.

1. READ FIRST: AGENTS.md (ORIGINALITY RULES, PLACEMENT PREVIEW, FREEBUFF HAND-OFF RULE,
   PLAY-TEST-FIX LOOP, DEFINITION OF DONE FOR EACH PHASE, the session hand-off rules); "Agent Build Spec
   — Original City Builder.md"; docs/DECISIONS.md (top entries, especially the 2026-11-16 ones);
   docs/PROGRESS.md (top entry); docs/specs/README.md; docs/specs/roads.md, road-structures.md,
   junctions.md and bulldoze-undo.md; docs/phases/phase-2.md (rows C-2.6b and the 2.6 row);
   docs/reviews/f-2.6-bug-hunt.md; docs/reviews/phase-2-roads-vs-cityrt-live.md (its 2026-11-16
   re-check); docs/reviews/phase-2-prep.md (the 2.0 checklist); docs/reviews/c-2.6-for-claude-review.md
   and the other "for-claude-review" files for Phase 2.
   STOP if any Phase 2 spec is not marked "approved" (or past it, "tested"), and name it.

2. Reply with a 5-line plan and wait for my "go" before coding.

WHAT F-2.6 SETTLED (do not re-open):
- Four bugs are fixed and tested: the steep override now works on the default "follow ground" profile;
  lamps stay off a roundabout's ring and island; the Bulldoze panel names roads and drag boxes; the
  toast and the > 10-tile confirm bar sit at the top centre, never over the tool panel.
- The browser suite has a new case: a 13.75 % street is refused, then builds after Shift+V.
- A stale `vite preview` on the test port can serve an old build; stop it before a final run.

BUILD (C-2.6b) — in plain words:
- Fix what F-2.6 left in the Claude-only road rules, at least: (a) **the junction's own asphalt is
  offset where a two-cell road (four-lane, avenue) meets it**, so the four crosswalks frame an offset
  rectangle — decide and fix inside the approved specs, or record why it stays; (b) the **junctions
  spec says crosswalks on every non-highway arm, but roundabout arms carry none** — either draw them
  or write the exception into the spec (mark it REVIEW if it needs my sign-off).
- Make the **60 fps / 384 map** check on a real GPU if the owner can provide one; report the number or
  say plainly it was not measured.
- Re-run the **reference comparison** (docs/standards/REFERENCE_COMPARISON.md) if the owner gives
  access to the reference; write `docs/reviews/phase-2-vs-reference.md` with level rows only, and fix
  every "below" row inside the approved specs.
- Mark the four Phase 2 specs **"tested (Phase 2 slice)"** in docs/specs/README.md (and each spec's
  status line) once their rules, variants and transitions have passing tests; list any row that is
  deliberately not in Phase 2 (wear, wrecked, signals behaviour) so it is not silently missing.
- Give the **"Phase 2 done" report** in the exact four parts AGENTS.md asks for, with how to play it and
  the known issues.

NOT NOW: traffic, signals or pathfinding (Phase 11); Replace / Repaint (open question); the American
Hometown building models (do not touch src/models/**, src/tools/model*, src/data/americanModels.json,
model-preview.html, docs/specs/building-catalog.md or docs/specs/city-styles.md); other languages;
trade/rail/port edge connections; Phase 3 zoning.

RULES THAT NEVER CHANGE:
- English only until the MVP; leave the kept Sinhala/Tamil files alone.
- Never copy any existing game's name, logo, art, sprites, UI layout, text, sounds, code or data.
- Do NOT git commit or push until I confirm in chat. Ask each time. Stage files by name.
- Browser tests: E2E_PORT=4391 if 4173 is busy; stop any stale preview server on that port first;
  REVIEW_SHOTS=1 makes the review pictures.

CARRIED OVER — open questions and known limits:
- Replace / Repaint: undefined in the approved specs, deliberately unbuilt.
- The turning-circle radius 2.5 m is PROPOSED; nothing visual uses it (dead ends are the road's width,
  closed by a kerb — owner decision 2026-11-16).
- Roundabout costs/unlocks are PROPOSED (small ◉ 4,000 / 2,000 residents, large ◉ 7,000 / 4,000).
- Crossing a CURVED road, or cutting the same straight edge twice in one drag, says
  msg.roads.crossingLater.
- Three of the four maps cannot use their named road entrance and fall back to the nearest edge
  (docs/reviews/c-2.6-for-claude-review.md).
- Bug B-08 top-bar overflow under ~820 px (Phase 0 HUD); the panel covers much of the map at 375 px.

FINISHING PIECE C-2.6b:
- Every fix gets a test that fails before it, and the browser suite stays green (run it after stopping
  any stale preview server).
- Play it in the running game (desktop and 375 px), console error-free.
- Run npm run lint, npx tsc -b, npx vitest run, E2E_PORT=4391 npx playwright test and npm run build.
- Write docs/reviews/f-2.6b-for-claude-review.md (what was fixed, tests, doubts, pictures
  docs/reviews/img/f26b-*.png), the reference report if it could be made, update docs/PROGRESS.md
  ("unreviewed by Claude"), the C-2.6b row in docs/phases/phase-2.md, docs/DECISIONS.md,
  docs/specs/README.md and docs/reviews/CLAUDE_TEST_QUEUE.md.
- Copy this file to docs/prompts/old/2026-MM-DD-phase-2-piece-C-2.6b.md, then rewrite
  docs/prompts/NEXT_SESSION_PROMPT.md as the **Phase 3** starting prompt (the owner starts every phase
  in a new session; the prompt must name Phase 3, the files to read, the "stop if a spec is not
  approved" rule, the 5-line plan + "go" step, what Phase 3 builds in plain words from
  docs/phases/phase-3.md and docs/specs/zoning.md + buildings.md, carried-over open questions, and the
  same finishing steps).
- Reply: the "Phase 2 done" report in the four parts, the tests run, and "The prompt for the next
  session is in docs/prompts/NEXT_SESSION_PROMPT.md."
```
