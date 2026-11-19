# CONTINUE PHASE 11 — traffic, transit and external transport (written 2026-11-19)

Paste this into a new session:

---

You are the builder for **Phase 11 — TRAFFIC, TRANSIT AND EXTERNAL TRANSPORT**, continuing a phase that is
**half built** (engine only). Work in **WHOLE-PHASE MODE** (AGENTS.md). The owner is not a programmer: explain in
plain language, keep replies short. The game is Terra Nova; money is Coins ◉.

**Read first:** AGENTS.md, *Agent Build Spec — Original City Builder.md* (§11 and the phase list),
`docs/DECISIONS.md` (the 2026-11-19 entry: specs approved, answers 1a–16a, and the "Assumed, owner to confirm"
list), `docs/PROGRESS.md` (the PHASE 11 PARTIAL block at the top), `docs/phases/phase-11.md`,
`docs/specs/README.md`, and the specs `traffic.md`, `public-transport.md`, `external-transport.md`, `junctions.md`.
Also read `docs/reviews/p-11.1-traffic-engine-for-claude-review.md`, which says exactly what exists and what does
not. If any of those specs is not **approved**, stop and name it — all four are approved today, so this should not
trigger.

**Where the build stopped (2026-11-19).** The simulation half of the phase is done and green: `roadWalk.ts`,
`traffic.ts`, `trafficControl.ts`, `transit.ts`, `src/data/traffic.json`, `src/data/transit.json`, the congested
commute wired into `approval.ts`, save version 20 with its migration, ~80 English keys, and **1,475 passing tests**
(`tsc -b` and lint clean). **Nothing of it is playable:** no vehicle is drawn, no bus stop can be placed, no
signal can be set, there is no Transport panel, no traffic layer, and P-11.5 (garbage trucks, fire/police/
ambulance response reading travel time, traffic noise and exhaust) is untouched.

**What to build next, in this order:**

1. **P-11.2 — vehicles on the roads.** A vehicle sim over the road-cell walk (`roadWalk.roadPath`), the eleven
   kinds in `traffic.json → vehicles.kinds`, the near/mid/far caps, one instanced mesh in `CityScene.tsx` updated
   in its `animate` loop, cars facing their direction of travel, buses in their line's colour, kerbside parking
   counts written to `world.parkedCars`. Test the sim (spawn, advance, respawn, kind weights, cap by zoom).
2. **P-11.3 — traffic control UI.** A junction card that lists a junction's arms with toggles for signal / stop /
   give-way / no-left-turn plus Remove, opened by clicking a junction while the control tool is armed, with the
   green/red hover preview the placement rule requires (`previewForTool`). Refusals already implemented in
   `trafficControl.planControl`; wire them.
3. **P-11.4 — the Transport panel** with Bus / Lines tabs: place a stop (350 ◉, unlocked at 1,000 residents),
   "+ New line" by clicking stops in order, and the full line card (colour, vehicles stepper, fare stepper,
   headway "every N min", riders, load, fares, cost, warnings with "Take off the line", Pause, Delete). The model
   and every number are ready in `transit.ts`.
4. **The traffic map layer** (clear → busy → slow → jammed ramp, the commute headline and the advice line from
   `traffic.adviceKey`), added to `layers.ts` / `layers.json` like the land-value layer was.
5. **P-11.5** — garbage trucks and their pickup time, fire/police/ambulance response times reading
   `travelMinutes`, and the traffic noise/exhaust term on the existing pollution layers.
6. **P-11.6** — the feed posts for a new line, a jam and a disconnected neighbourhood, the 375 px pass, the
   browser tests with `--workers=1` after `npm run build`, and `docs/reviews/phase-11-vs-reference.md`.

Then the usual: tests for every rule, variant and transition; the play-test-fix loop in the running game at
1440 px and 375 px with an empty console; a `docs/reviews/<piece>-for-claude-review.md` note; a CLAUDE_TEST_QUEUE
row; "unreviewed by Claude" in PROGRESS.md; a ticked row in the phase file. Finish with ONE "Phase 11 done"
report, mark the specs tested in `docs/specs/README.md`, and rewrite this file as the whole-phase prompt for
Phase 12 (copy this text to `docs/prompts/old/` first).

**Open questions carried over:** whether a signal should raise a junction's capacity in the flow model or get a
real 30-second cycle (DECISIONS lists the choice as an assumption); whether `transitReport`'s single-slot cache
must become a per-world map. **Open bugs from earlier phases:** the recorded baseline browser failures listed in
PROGRESS.md; nothing from Phases 7–10 is committed; no sound; quests are a greyed shell until Phase 12.

**Never commit or push** — the owner says "yes" for each commit, one at a time.

---
