# Phase 12 — the Cleared screen, the Daily score screen, the whole browser suite and a fresh-eyes review

Freebuff, 2026-11-19, after the "Phase 12 done" report. This closes the two screens that report listed as
**not verified**, re-runs the whole browser suite, and reviews the phase's code with fresh eyes.

## 1. The two screens, played in the running build (vite, `http://localhost:5183`)

**How the endings were reached — read this first.** A full honest campaign is hours of play (River Bend's
last stage wants 2,000 residents and ◉ 250 a day). To test the *screens*, the city's readings were set from
the browser console (`world.scenario.stage`, `world.population`, a trade contract for a positive daily balance,
two decrees for approval), and then the **real runner** — the hourly tick of `advanceScenario` — cleared the
stage and raised the events. No game file was changed for this, and nothing here depends on the setup for the
result: the popup, the stars, the score, the profile write and the feed posts are the engine's own output.

**Campaign — River Bend, Casual.** Started through the wizard (Scenarios tab → River Bend → "River Bend ·
Casual" · ◉ 60,000 → Build here), dismissed the briefing, then set the last stage. One game hour later:

- the **Cleared** popup: kicker `RIVER BEND`, title **Cleared**, big stars `★☆☆`, the line "The city's
  yours, keep playing.", and two buttons — **Keep playing** and **Leave and keep the city**;
- the objective card disappeared (a finished run has no card);
- `localStorage['terranova.profile.v1']` gained `campaigns["river-bend"] = { cleared: true, stars: 1 }` — the
  star rule held: only the bonus of the stage that cleared was met, so no second star, and stages 0–1 had no
  par mark, so no third;
- two feed posts were really written by the clear: `scenarioStage` (severity 1) and `scenarioCleared`
  (severity 2, `once`), both under City Hall;
- **Keep playing** closed the overlay and left the city running.

**Daily Challenge — 2026-11-19.** Started through the wizard (Challenges tab → the daily card), purse
◉ 80,000, three goals and two bonuses, 360 hours, the goal reading "Keep the day in the black · holding… N h to
go" while the net was positive. When it cleared:

- the popup read **Today's challenge is done**, stars `★★☆`, **Score: 1786**, and a single button — **Leave
  and keep the city** (a daily has no "keep playing");
- the score is the spec's formula from the live readings: 3 goals × 100 + 1 bonus × 50 + 1,500 ÷ 10 +
  356 h left × 2 + ◉ ~74,000 ÷ 1,000 + 2 stars × 250 ≈ 1,786;
- the profile stored the day's best and the streak: `daily.best["2026-11-19"] = 1786`, `lastDate` the same
  day, `streak: 1`, with the date and seed (`2026-11-19`, 597778) kept on the run.

**Console:** no errors across either run.

## 2. The whole browser suite (first full run since Phase 12)

`npx playwright test --workers=1` — **162 passed, 7 failed, 18 skipped (27.4 min)**. Classification:

| Failure | Cause | Action |
| --- | --- | --- |
| `p36-hunt.spec.ts:63` (population 0) | recorded baseline | none (baseline) |
| `p36-hunt.spec.ts:132` (phone toast over the bar) | recorded baseline | none (baseline) |
| `phase1.spec.ts:49` — summary money 50,000 where 55,000 was expected | **real regression from Phase 12** | fixed |
| `phase3.spec.ts:659` ("is finished" toast) | recorded baseline | none (baseline) |
| `phase6.spec.ts:140` — Parks expects `data-panel="services"` | a test left behind by the **baseline fix of 2026-11-19** (the panel now says `parks`, correctly) | fixed |
| `phase6.spec.ts:540` (ill count 128 vs 160) | recorded baseline | none (baseline) |
| `phase8.spec.ts:71` — Quests "greyed shell" | **Phase 12 finished the quests engine**, so the shell is gone | fixed |

After the fixes: `phase1.spec.ts:49`, `phase6.spec.ts:140`, `phase8.spec.ts:71` and the whole of
`phase12.spec.ts` — **6 passed (29.4 s)**.

### The three fixes

1. **The map's start bonus was lost from the wizard summary.** `startMoneyOf` (new in P-12.6) replaced
   `startMoneyWithBonus(mode, map.startBonus)`, so a free-play city on Twin Lakes (+10 %) showed ◉ 50,000 in the
   summary while the city actually started with ◉ 55,000 — the summary lied. `startMoneyOf` now adds the
   map's bonus for **free play only** (a scenario brings its own purse). Test: two cases in
   `wizardScenario.test.ts` (Tough/Twin Lakes 55,000, Classic 110,000, Sandbox null, a scenario's purse
   unchanged).
2. **Two feed strings used double braces** — `feed.post.scenarioStage` and `feed.post.scenarioCleared` wrote
   `{{stage}}` / `{{stars}}`, but this project interpolates with single braces, so a stage clear would have
   read "Stage cleared in {{stage}}". Both are `{stage}` / `{stars}` now, and the check is simple:
   `grep '{{' src/i18n/locales/en.json` finds nothing.
3. **Two browser cases asserted behaviour the game no longer has**: the Phase 8 quests shell (now the real
   seasonal quest: status "Running", "days left") and the Phase 6 Parks panel id (now `parks`, the baseline
   fix's intent). Both tests were updated to the current, correct behaviour — the code was right.

## 3. Fresh-eyes review: simplifications made

- `ScenarioEvent` dropped **`'goalLost'`**, a kind nothing ever emitted.
- `applySavedScenario` ends with a line that cloned the state into itself — a no-op — removed, along with the
  `clone` helper that nothing else used.
- `currentStages` had a condition (`stageIds[index] !== stage.id`) that could never matter next to the fork
  index; it now reads as what it does: patch the stage after the fork when a fork was chosen.
- `scoreOf`'s bonus count had a ternary whose "no bonuses" branch was already zero.
- `setScenarioPopup(state?.kind === 'daily' ? 'cleared' : 'cleared')` — both branches were `'cleared'`.
- `ScenarioPanel.goalVars` passed `n` and `hours` that no goal string uses; only `value` and `service` remain.
- Two dead English keys removed: `quests.coming` (the shell's line) and the old `questPaid` (the engine uses
  `quests.toastPaid`).

Nothing changed in behaviour; `npx tsc -b`, lint, the scenario and UI unit tests and the Phase 12 browser file
were re-run after these edits.

## 4. Gaps found and **not** fixed (recorded, not hidden)

1. **A saved scenario is not loaded back into play.** `applySavedScenario` exists, is tested, and is called
   only by tests: nothing in `src/` builds a `TerrainWorld` from a `SaveData` yet, for any field. Save/Load in
   the menu is Phase 14's, so this is pre-wiring, not a Phase 12 hole — but the "unknown scenario id shows a
   notice" half of spec §15 cannot happen until then either.
2. **After "Keep playing" the city's mode stays `'scenario'`.** The card is hidden and the run is finished, so
   nothing breaks (the scenario mode row has no failure rule and Classic's economy), but `meta.mode` no longer
   describes the city. A one-line change in `handleScenarioContinue` would set it to `classic`; it needs the
   owner's word because it changes what the Budget panel says about a finished story.
3. **The Cleared popup shows no score for a campaign** (only the daily's), which is the spec's wording; the
   campaign's own number is the stars.
4. **Approval in a scenario is the whole city's**, so a story whose goal is approval can be moved by a decree
   bought before the goal is read — the numbers are honest, the design is just loose.
