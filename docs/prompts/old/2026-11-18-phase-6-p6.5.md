# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 6 — Services, piece P-6.5 (fire)** ·
Written: 2026-11-17 · Just finished: **P-6.4**, police and crime.

**Where things stand:** Phase 5 is approved and closed. Phase 6's specs are approved (2026-11-17) and
`docs/phases/phase-6.md` holds the ten-piece plan. **P-6.1 to P-6.4 are built and uncommitted**: the service data
file and coverage engine; real service buildings, the Services panel and save version 9; the inspector, buyable
extensions and live parking; then the crime grid, police coverage, the crime approval component and the Police layer,
with save version **10**. Nothing of P-6.5 exists yet: no fire risk roll, no burning buildings, no flames, no
engines, no Fire layer and no fire alert.

> **Owner notes:**
> 1. One piece per session, in order. **P-6.1 to P-6.4 are uncommitted** — if I say yes, commit them first
>    (code and data, then the docs; stage by name, never `git add -A` / `git add .`, `.claude/` never).
> 2. **Commits: I say "yes" in chat, every time.**
> 3. Run the browser suite with **`--workers=1`**. With the default five workers the Phase 1/2 canvas tests time out
>    on this machine. Stop a stale server on the port first.
> 4. Every piece or fix a non-Claude builder finishes adds a row to `docs/reviews/CLAUDE_TEST_QUEUE.md` in the same
>    session and is marked "unreviewed by Claude" in `docs/PROGRESS.md`.
> 5. **Open owner questions** (also in `docs/PROGRESS.md`): should the Approval stat show on phone screens? Are base
>    50 and the noise line (8, full 20) the right feel? "Debt/income > 3" as years or days? Greyed policy rows or
>    hidden? Bank on the Overview or its own tab? A red treasury in the top bar too? And the 50-year finding: a
>    built-out small city banks about 48 million coins by year 50 — raise upkeep in Phase 6 or wait for Phase 16?
>    From P-6.3: should parking really cut a hospital's reach by 10 % before visitor cars exist? From P-6.4: are the
>    crime weights and the 85 % police cut the right feel, and should a station that is still being built hold crime
>    down?
> 6. **Outbreak / zombie mode stays out of the MVP** (owner instruction 2026-11-17, DECISIONS).
> 7. Worth telling me in plain words when you finish: how often fires actually happen in a city I am playing, what a
>    fire station saves me, and what a burnt block costs in people.

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md
(rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for PHASE 6 (Services), piece **P-6.5 fire**, of our original browser city-builder (Terra Nova;
money is Coins ◉). I am the owner and not a programmer; explain in plain language, keep replies short. Work under
AGENTS.md's FREEBUFF HAND-OFF RULE, PLAY-TEST-FIX LOOP and DEFINITION OF DONE.

1. READ FIRST: AGENTS.md; docs/phases/phase-6.md (the P-6.5 row and "Rules to test"); docs/specs/fire.md (every
   aspect; §2, §4, §9, §10, §17, §19-§21 matter most); docs/specs/services.md §2, §7 and §20 (the shared coverage
   rules this piece must reuse — an engine's road time is a road time, not a second router); docs/specs/disasters.md
   (the Fire tool that starts a fire on purpose, and why it is only a seam here); docs/specs/map-layers.md (the layer
   format and its headline/legend/one-sentence rule); the newest sections of docs/DECISIONS.md (P-6.4 is newest); the
   top of docs/PROGRESS.md; then the code: src/engine/crime.ts (the newest per-day engine, and the shape P-6.5 should
   follow), src/engine/services.ts (`cityCoverage`, `coveredBy`, `serviceEffects`), src/engine/approval.ts (how a
   component lands and how the gripe list is built), src/engine/buildings.ts and src/engine/placed.ts (building
   records, what removes one and what grows back), src/data/balance.json (where risk numbers go),
   src/engine/layers.ts + src/data/layers.json + src/ui/LayersPanel.tsx (how a layer is drawn, and the buildTab/
   buildLabelKey shortcut P-6.4 added), src/render (where flames and smoke must be drawn, and the instanced/pooled
   style used there), src/ui/GameScreen.tsx (the day and hour ticks, the feed, and the alert with Show), the save
   files, and src/i18n/locales/en.json.

2. STOP if docs/specs/fire.md is not "approved" (it is, 2026-11-17) or if the 50-year balance test fails on a clean
   checkout — report either and stop.

3. THIS SESSION BUILDS ONLY P-6.5:
   - **Fire risk, per building, per day** (fire.md §2): `balance.json → fire.baseRisk` (0.0005), × 3 for an
     abandoned building (it cannot happen yet — see the P-6.4 precedent: keep the multiplier in the data marked
     unbuilt), × 2 for industry. Sandbox rolls nothing.
   - **Burning**: a burning building stops working (no residents, no jobs, no coverage) and its neighbours within
     8 m catch fire once a game hour with chance `fire.spreadChance` 30 % × (1 − coverage), −50 % during a storm.
   - **Engines**: dispatched by road, arrival = the road time the coverage solve already knows; a fire goes out 15
     minutes after the first engine arrives; with no water in the network the douse takes twice as long; a fire with
     no road at all is never reached and keeps spreading.
   - **Ruin**: three hours unextinguished and the building becomes a ruin — residents gone, the lot cleared, and the
     city pays for it in people and in approval, not in a hidden number.
   - **The end of a fire**: out → a damaged building that works again after one day's repairs (fire.md §20).
   - **The Firefighters layer** (map-layers.md): headline, legend, one plain sentence, colour plus hatching, burning
     buildings pinned, and a "Build fire…" shortcut that opens Services on its fire tab. Reuse P-6.4's shortcut.
   - **One feed alert per fire** with a Show button that flies to it (§6), and `msg.fire.alreadyBurning` as the guard
     when the disaster Fire tool (Phase 10) is pointed at a building already burning — build the message and the
     guard function, leave the tool itself for Phase 10.
   - **Flames and smoke drawn for a burning building** in the existing renderer, pooled and cheap (§12: at most 50
     fires); no new art pipeline.
   - Tough: risk × 1.5 (§9). Sandbox: no random fires.
   - English strings for every new label, alert, message, layer sentence and legend step in en.json.

4. RULES THAT MUST NOT BREAK: Sandbox stays free, unpoliced and fire-free; every charge and refund through
   `world.treasury`; services never block building; approval stays derived (a component, never a stored number); the
   switch stays a setting with no undo step; a fire is an event and never becomes an undo step; loans, policies, the
   budget panel, the failure ladder and the 50-year test keep their rules; every balance number in src/data/*.json;
   the coverage solve keeps its farthest-first rule and its tests green; crime keeps its rules and its 7-day pace;
   save version 11 if fires need a block (a version 10 save must load with no fires), otherwise stay at 10.

5. FINISHING STEPS: a test for every rule above (the §17 list: coverage 100 % → out within 15 min of arrival and no
   spread; coverage 0 % → neighbours ignite at 30 % an hour; three hours → ruin; no water → twice as long; a fire
   with no road is never reached; `msg.fire.alreadyBurning`; the §19 variants' capacity and reach; Tough × 1.5;
   Sandbox rolls nothing; a fire surviving a save round-trip and a fire whose building is gone being dropped);
   extend tests/e2e/phase6.spec.ts with the real flow (put a fire station down, start a fire, watch the flames and
   the alert, open the Firefighters layer, see the fire out and the number fall, a burnt building coming back after
   its repair day), at 1440 px and 375 px with an empty console; run lint, `npx tsc -b`, `npx vitest run`,
   `E2E_PORT=4391 npx playwright test tests/e2e/phase6.spec.ts --workers=1` and `npm run build`; play it at 1440 px
   and 375 px with an empty console and look at the screenshots; write docs/reviews/p-6.5-for-claude-review.md and
   the Claude test-queue row; update docs/PROGRESS.md as "unreviewed by Claude", docs/DECISIONS.md for every choice
   the specs leave open, and docs/phases/phase-6.md's piece row. Then rewrite this file as the **P-6.6** prompt
   (health). Wait for my "yes" before committing anything.
```
