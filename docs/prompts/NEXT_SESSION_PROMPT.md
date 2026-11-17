# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **finish Phase 4 (Claude review + owner approval), then Phase 5 — Economy** · Written: 2026-11-17 · Just finished: **Phase 4 build (P-4.1 … P-4.6), by Freebuff, UNREVIEWED by Claude** — report `docs/reviews/p-4-phase-for-claude-review.md`, pictures `docs/reviews/img/ui-utilities-*.png`, `ui-layer-power-*.png`.

> **Owner notes:**
> 1. **Nothing is committed.** The Phase 4 build and the P-3.6 finish work are both uncommitted; the owner said "don't commit yet". Every commit needs a fresh "yes" in chat, and files are staged by name (never `git add -A` / `git add .`). Check `git status` first.
> 2. **Phase 4 is built but not approved.** Do not start Phase 5 until the owner writes "Approve phase 4". Use the time instead to read `docs/reviews/p-4-phase-for-claude-review.md` and fix what the owner reports.
> 3. Five decisions in the Phase 4 build are waiting on a yes/no (water towers needing a road within one tile; no eviction on losing power; the centred utility panel; the untuned `utilityUse` numbers; the browser test covering only the "stands empty" half). Ask the owner about the road rule first — it is the one a player can feel.
> 4. Run the browser suite only after stopping any stale server on the port (`lsof -ti tcp:4391 | xargs kill -9`), with `E2E_PORT=4391`. Long runs go in the background and are read from the log.
> 5. **Outbreak / zombie mode stays out of the MVP** (owner instruction 2026-11-17, DECISIONS).
> 6. Every piece or fix a non-Claude builder finishes adds a row to `docs/reviews/CLAUDE_TEST_QUEUE.md` in the same session, and is marked "unreviewed by Claude" in `docs/PROGRESS.md`.

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md (rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for finishing PHASE 4 of our original browser city-builder (Terra Nova; money is Coins ◉).
I am the owner and not a programmer; explain in plain language, keep replies short. Work under AGENTS.md's
FREEBUFF HAND-OFF RULE, PLAY-TEST-FIX LOOP and DEFINITION OF DONE.

1. READ FIRST: AGENTS.md (ORIGINALITY RULES, PLACEMENT PREVIEW, FREEBUFF HAND-OFF RULE, PLAY-TEST-FIX LOOP,
   DEFINITION OF DONE); the top two sections of docs/DECISIONS.md; the top of docs/PROGRESS.md;
   docs/phases/phase-4.md; docs/reviews/p-4-phase-for-claude-review.md; docs/specs/README.md; and the six Phase 4
   specs power.md, water.md, sewage.md, garbage.md, pollution.md, map-layers.md. Then read src/engine/utilities.ts,
   src/engine/layers.ts, src/engine/buildings.ts (isActive), src/ui/UtilityPanel.tsx, src/ui/LayersPanel.tsx and the
   Phase 4 parts of src/ui/GameScreen.tsx / src/render/CityScene.tsx.
2. STOP if any of those six specs is not "approved" (they are approved 2026-11-17); name the ones that are not.
3. Give me a 5-line plan and wait for my "go" before coding.
4. WHAT PHASE 4 IS: power, water, sewage, garbage, air and dirty-water pollution, and six map layers. Utilities
   never block building — a finished building with no power or no water is inactive (no residents, no jobs) and
   turns active by itself when supply arrives; sewage empties homes after 14 days; one top-bar counter counts all
   three. Garbage is coverage only (facility circle AND a road route, no trucks). Noise comes from road type and
   industry only; wind is fixed east.
5. WHAT IS LEFT: whatever I report from playing it, plus the five open decisions listed above. Play it in the
   running game (place a plant, drag a power line, layer on/off, 1440 and 375 px, empty console), run lint,
   `npx tsc -b`, `npx vitest run`, `E2E_PORT=4391 npx playwright test tests/e2e/phase4.spec.ts` and
   `npm run build`, fix what you find, add a test for each fix, then report.
6. Do NOT start Phase 5 (Economy) until I write "Approve phase 4". When that happens, write the Phase 5 plan in
   docs/phases/phase-5.md and rewrite this file as the Phase 5 starting prompt (copy this one to
   docs/prompts/old/ first).
7. FINISHING STEPS: tests for every rule, variant and transition; small commits only after my "yes"; the
   "Phase N done" report; status updates in docs/specs/README.md; a Claude test-queue row for every piece; and
   rewriting this file again.
```
