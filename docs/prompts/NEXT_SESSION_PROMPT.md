# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 2 — Roads · review F-2.2a (Freebuff) + build C-2.2a (Claude)** · Written: 2026-11-15 · Just finished: **live road play test vs the reference, owner answers, and the Option B work split** (Freebuff builds data/text, panel UI, art and tests; see AGENTS.md "PHASE 2 EXCEPTION" and the work-split table in `docs/phases/phase-2.md`). Step 2.1 is built; its commit is still waiting for the owner's confirmation.

> **Owner notes — do these in order:**
> 1. Confirm the step 2.1 commit (old session, or tell a new Claude session "commit step 2.1") so the next work starts from a clean tree.
> 2. Open a **Freebuff** session and paste everything below the line in `docs/prompts/freebuff-phase-2-2.2a.md` (piece F-2.2a: own prices and tab names, price in the hover pill, toast amount, blank-tile fix, collapse button).
> 3. When Freebuff is done, open a **Claude** session, pick **Sonnet**, and paste the box below. It first reviews Freebuff's changes, then builds the Claude-only part of 2.2a.
> 4. After that, the prompt for C-2.2 (Opus) is kept at `docs/prompts/old/2026-11-15-phase-2-step-2.2.md`; the Claude session rewrites this file for it and adds the 2.2 items from the phase plan.

```text
CLAUDE-ONLY CHECK: Phase 2 (roads) is Claude-only (AGENTS.md, CLAUDE-ONLY PHASES).
If you are not a Claude model, stop now and tell me; do not write any code.

You are REVIEWING Freebuff's piece F-2.2a and then building piece C-2.2a ONLY of Phase 2 of
our original browser city-builder
(Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain
language. Save tokens: read only what this step needs, prefer text page reads over
screenshots, and keep replies short.

1. Read: AGENTS.md; docs/phases/phase-2.md (row 2.2a); the "2026-11-15 — Roads: owner
   answers" entry in docs/DECISIONS.md; docs/reviews/phase-2-roads-vs-cityrt-live.md
   sections 3 (rows C1, C7, C8, C12, C16-C19) and 5 (step 2.2a). Specs: docs/specs/roads.md
   aspects 3, 4, 5 (the OWNER DECISION 2026-11-15 lines). Stop and tell me if roads.md is not
   "approved".
   Code to read: src/ui/RoadPanel.tsx, src/ui/GameScreen.tsx (road parts),
   src/engine/roads.ts (planRoad, previewRoad), src/engine/preview.ts, src/data/roads.json,
   src/i18n/locales/en.json (roads keys).
   Our screenshots of the problems: docs/reviews/img/p2-R-*.jpg.

2. REVIEW F-2.2a FIRST (Freebuff's uncommitted changes). Read
   docs/prompts/freebuff-phase-2-2.2a.md (what it was allowed to do), then `git diff` and
   `git status`. Check: only allowed files changed; no road rules, geometry, graph, preview,
   input or save code touched; no price equals the old list (60, 50, 70, 90, 160, 150, 165,
   140, 180, 240, 320) and the order rule holds; tab ids and test ids unchanged; English only,
   own wording; lint, `tsc -b`, unit, browser tests and build pass; console clean. Read
   docs/reviews/f-2.2a-needs-claude.md if it exists and add those items to your C-2.2a work.
   Write the result in docs/reviews/f-2.2a-claude-review.md (pass / fix list). Fix small
   problems yourself; tell me about big ones. Then ask me to confirm the commit of F-2.2a
   (stage files by name).

3. Reply with a 5-line plan for C-2.2a and wait for my "go".

C-2.2a MUST BUILD (Claude-only parts, inside the approved 2.1 scope):
- A refused drag colours ONLY the offending cells red with hatching; the other cells stay
  neutral; the pill keeps length and price next to the reason.
- Esc during a drag cancels the drag only; a second Esc (or right-click with no drag) puts
  the tool away.
- Click without a drag shows msg.roads.tooShort in the pill for about 2 seconds.
- Crossing an existing road: until C-2.3, replace "Blocked by road" with a clear interim
  reason in our own words (crossings come in the next update).
- A faint local grid (about 5 x 5 cells) around the hover marker while a road tool is armed.
- Anything in docs/reviews/f-2.2a-needs-claude.md.
- Tests: refused drag with only bad cells red (red case) and the green case unchanged, Esc
  twice, tooShort on click, interim crossing reason. Playwright for the refused-cells case
  and Esc twice.

NOT IN THIS STEP: L-shape, pencil curve, arc, levels (2.2); crossings, roundabouts (2.3);
bridges (2.4); lamps, turning circles, far-zoom look (2.5); city link warning (2.6).

CARRIED OVER (also in docs/PROGRESS.md):
- Owner answers 2026-11-15 (all recommended): L-shape yes, pencil = Curve and 3-point = Arc,
  click = message and a turning circle on every dead end, roundabout 2 sizes x 3 islands,
  starting city link + "not linked" warning, own prices and tab names.
- Tough multiplier: roads x1.25 vs terrain x1.5 — pick one shared number later.
- Owner questions in docs/reviews/phase-1-vs-reference.md are still open. Remind me once.
- Bug B-08 (top bar overflow under ~820 px) is Phase 0 HUD work; leave it.
- Browser tests: E2E_PORT=4391 if 4173 is busy. ?quality=high for screenshots.
- DO NOT TOUCH the American Hometown building models (src/models/**, src/tools/model*,
  src/data/americanModels.json, model-preview.html, docs/specs/building-catalog.md,
  docs/specs/city-styles.md and the "Building models" parts of PROGRESS/ASSETS/DECISIONS).

RULES THAT NEVER CHANGE:
- English only until the MVP; leave the kept Sinhala/Tamil files alone.
- Never copy any existing game's name, logo, art, sprites, UI layout, text, sounds, code
  or data.
- Do NOT git commit or push until I confirm in chat. Ask each time. Stage files by name,
  never `git add -A` or `git add .`.

FINISHING C-2.2a:
- Run lint, `tsc -b`, unit tests, browser tests and build; fix every console error. Check
  the hover green and red cases in the running game, not only in code.
- Set F-2.2a and C-2.2a to "done" in the work-split table of docs/phases/phase-2.md;
  update docs/PROGRESS.md and docs/DECISIONS.md.
- Write the Freebuff prompt for the next F piece only when its Claude piece is done (F-2.2
  comes after C-2.2). Use docs/prompts/freebuff-phase-2-2.2a.md as the template: allowed files
  listed by name, forbidden files listed, tests, "STOP and write needs-claude" rule.
- Copy this file to docs/prompts/old/2026-MM-DD-phase-2-step-2.2a.md, then rewrite
  docs/prompts/NEXT_SESSION_PROMPT.md for step 2.2 (Opus), starting from
  docs/prompts/old/2026-11-15-phase-2-step-2.2.md and adding the 2.2 items marked
  "ADDED 2026-11-15" in docs/phases/phase-2.md.
- Reply: what was built (short bullets), tests run, what is next, and "The prompt for the
  next session is in docs/prompts/NEXT_SESSION_PROMPT.md."
```
