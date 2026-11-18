# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 6 — Services, piece P-6.9 (parks)** ·
Written: 2026-11-18 · Just finished: **P-6.8**, deathcare.

**Where things stand:** Phase 5 is approved and closed. Phase 6's specs are approved (2026-11-17) and
`docs/phases/phase-6.md` holds the ten-piece plan. **P-6.1 to P-6.8 are built and uncommitted**:
service data and the coverage engine; service buildings and the Services panel (save v9); extensions and
the inspector; police and the crime grid (v10); fire, ruins and the Firefighters layer (v11); health and
the Health layer (v12); education, terms and the Education layer (v13); and now **deathcare** — deaths,
cemetery plots, the crematorium's daily 40, the three-day complaint, the flat-ground rule, the memorial
park, and **save version 14**. Parks already have all eleven of their §19 cards in `services.json` and
their tab in the Services panel; what is missing is their own piece.

> **Owner notes:**
> 1. One piece per session, in order. **P-6.1 to P-6.8 are uncommitted** — if I say yes, commit them
>    first (code and data, then the docs; stage by name, never `git add -A` / `git add .`, `.claude/` never).
> 2. **Commits: I say "yes" in chat, every time.**
> 3. Run the browser suite with **`--workers=1`**, and note that the suite builds `dist` first: a run
>    started while a build is in flight can serve a stale page.
> 4. Every piece or fix a non-Claude builder finishes adds a row to `docs/reviews/CLAUDE_TEST_QUEUE.md` in the
>    same session and is marked "unreviewed by Claude" in `docs/PROGRESS.md`.
> 5. **Open owner questions** (also in `docs/PROGRESS.md`): the Approval stat on phone screens; base 50 and
>    the noise line (8, full 20); "debt/income > 3" as years or days; greyed or hidden policy rows; the bank
>    on the Overview; a red treasury in the top bar; the 48-million-by-year-50 finding; parking cutting a
>    hospital's reach; the crime weights; the fire rates; the sickness rates; and from P-6.8: **is 0.8 % a
>    year the right death rate, and should a memorial park join the parks service later?**
> 6. **Outbreak / zombie mode stays out of the MVP** (owner instruction 2026-11-17, DECISIONS).
> 7. Worth telling me in plain words when you finish: what a park really does for a street, how many trees
>    a park area can hold without slowing the game, and whether park spam is stopped by the bonus cap.

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md
(rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for PHASE 6 (Services), piece **P-6.9 parks**, of our original browser city-builder
(Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain language, keep replies short.
Work under AGENTS.md's FREEBUFF HAND-OFF RULE, PLAY-TEST-FIX LOOP and DEFINITION OF DONE.

1. READ FIRST: AGENTS.md; docs/phases/phase-6.md (the P-6.9 row and "Rules to test"); docs/specs/parks.md
   (every aspect; §2, §3, §4, §8, §10, §17 and §19-§21 matter most); docs/specs/services.md §2, §7 and §20
   (the shared coverage rules this piece must reuse); docs/specs/map-layers.md (the Parks layer Phase 6 owes);
   docs/specs/decoration-surfaces.md (trees and fields); docs/specs/population-demand.md; the newest sections
   of docs/DECISIONS.md (P-6.8 is newest); the top of docs/PROGRESS.md; then the code: src/engine/deathcare.ts
   and src/engine/education.ts (the two newest engines and their data notes), src/engine/services.ts
   (`cityCoverage`, `coveredBy`, capacity, `landValue` on the cards and `serviceEffects`), src/engine/approval.ts,
   src/engine/layers.ts + src/data/layers.json + src/ui/LayersPanel.tsx (the Education/Health layers are the
   shape), src/ui/ServicesPanel.tsx (the parks tab already has eleven cards), src/ui/GameScreen.tsx (the day
   tick, the toast with Show, the `__terra*` test hooks, the parks button), the save files (version 14) and
   src/i18n/locales/en.json.

2. STOP if docs/specs/parks.md is not "approved" (it is, 2026-11-17) or if the 50-year balance test fails on
   a clean checkout — report either and stop.

3. THIS SESSION BUILDS ONLY P-6.9:
   - **The eleven park items** in src/data/services.json already carry their §19 cost, capacity, reach and
     land value. Make them behave: walking reach through the shared solve, crowding where the farthest homes
     lose their place first (the solve already does this — prove it), and upkeep through the funding row.
   - **The land-value bonus and its cap** (§2 and §8): parks raise the value of the streets they cover, with a
     cap so park spam cannot run away. There is no land-value grid until Phase 7 — decide and record in
     DECISIONS how you read it now (a derived per-building number is the pattern P-6.7 and P-6.8 used).
   - **Trees and fields** (§2, §4 and §10): the tree and field cards exist; trees under power lines are
     allowed and trees on roads are blocked, and trees are instanced points so a park area can hold many.
   - **The area generator** (§2 and §3): draw an area, the game fills it with paths, trees and benches; a
     1×1 area is refused with `msg.parks.tooSmall`. Read how the zone/bulldoze strokes and the placement
     preview work before choosing where it lives; it must obey the placement preview rule (green footprint,
     red + reason).
   - **A memorial park counts as a park** (owner decision 2026-11-18): a closed cemetery (deathcare.md §4
     and §21, parks.md §21) joins the parks coverage with a **smaller** bonus than a real park, and keeps
     its +5 land value. Record for Phase 7 that the land value must not be credited twice.
   - **The Parks layer** (map-layers.md): headline (homes a park covers / homes crowded out), a legend with
     colour plus hatching, one plain sentence, the worst streets pinned, and a "Build parks…" shortcut that
     opens Services on its parks tab. Add the en.json keys.
   - Tough and Sandbox keep their rules (§9: same; Sandbox free).
   - English strings for every new label, state, message and layer sentence in en.json.

4. RULES THAT MUST NOT BREAK: Sandbox free; every charge and refund through `world.treasury`; services never
   block building; approval stays derived; the switch stays a setting with no undo; park coverage is
   simulation, never an undo step; loans, policies, the budget panel, the failure ladder and the 50-year test
   keep their rules; every balance number in `src/data/*.json`; the coverage solve keeps its farthest-first
   rule and its tests green; crime, fire, health, education and deathcare keep their own rules and save
   blocks; save version 15 only if the parks genuinely need a new block (a version 14 save must load), and
   otherwise stay at 14.

5. FINISHING STEPS: a test for every rule above (§17: capacity, reach and bonus per variant; a 1×1 generator
   area is refused; crowding uncovers the farthest; the bonus cap; trees under lines allowed and on roads
   blocked; the layer's numbers and shortcut; a save round-trip if anything is stored), extend
   tests/e2e/phase6.spec.ts with the real flow (draw a park area through the generator or build a park from
   the Parks layer's own button, watch homes get covered and the land-value number rise, crowd it and see the
   farthest home lose its place, then read the Parks layer), at 1440 px and 375 px with an empty console;
   run lint, `npx tsc -b`, `npx vitest run`, `E2E_PORT=4391 npx playwright test tests/e2e/phase6.spec.ts
   --workers=1` and `npm run build`; play it at 1440 px and 375 px with an empty console and look at the
   screenshots; write docs/reviews/p-6.9-for-claude-review.md and the Claude test-queue row; update
   docs/PROGRESS.md as "unreviewed by Claude", docs/DECISIONS.md for every choice the specs leave open, and
   docs/phases/phase-6.md's piece row. Then rewrite this file as the **P-6.10** prompt (phase finish). Wait
   for my "yes" before committing anything.
```
