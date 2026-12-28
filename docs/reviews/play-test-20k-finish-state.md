# Play-test 20k job: closed on 2026-12-29

This note described a stop in the middle of the finish. The job went on from here, so the text below is history.
- Its failed browser tests were repaired or rerun; results are in the newest entry of `docs/PROGRESS.md`.
- Its five findings and eleven later ones are in `play-test-20k-2026-12-28.md`, "Fair play after the fixes".
- The city reached 5,000 residents on Day 24.

---

# Play-test 20k job: where it stopped (2026-12-28)

Groups 1 to 7 are built and committed on the local branch `fix-play-test-20k` (group 5 `a5ed21d`, group 6 `99d6d4b`, group 7 `279b75e`). All are unreviewed. The FINISH steps are not done.

## 1. Browser tests: run once, failures still open (2026-12-29)
Full run on the group 7 build, one worker: 238 passed, 28 failed, 18 skipped. The Mac was also running the fair play-test for part of it.

Then the group 4 session handed over a real bug fix, now in: in a new city, pausing by hand and then building started the clock again (`GameScreen.tsx`, `waitingRef`). Its test changes came with it (`startCity` starts the clock unless `waiting: true`).
After the fix, on a new build, these pass: `p36-hunt:63`, `p36-hunt:135`, the bulldozer box test in `playtest-20k`.

Failed in the full run and NOT rerun since the fix (it may have mended some):
- `phase2:1508` (the other session: times out even with 90 s)
- `phase3:96, 170, 277, 332, 428, 458, 530, 659, 767, 807, 878, 1152`
- `phase4:216`, `phase6:379, 548, 727, 898, 1079`, `phase7:448`, `supply:239`
- `phase10:74, 114` (the other session: the click still raises no alert, cause not found)
- `playtest-20k:430` (refused road: no refusal message appeared; compare with finding 5 below, it may be the same bug)
Still fails after the fix: `playtest-20k:348`. The other session says the camera returns within a rounding error, so compare rounded numbers.
Fails on old builds too: `improvement-plan:129`.
Also to rerun: `cityBudget.test.ts` when the Mac is quiet. The unit tests were not rerun after the clock fix; `tsc -b`, lint and the build are clean.

## 2. Fair play-test: 724 residents of 5,000, day 8
City "Amber Reach": Green Valley, Classic, Casual, 128 x 128. Money 37,156, approval 30 %. Real clicks only.
It is saved in the app's Browser pane under http://localhost:5402/, so it opens only at that address.
Next in the city: more water (35 needed, 24 made), more sewage treatment (32 needed, 20 treated), then close the old factories and the first coal plant by the entry road once the new ones in the east run.

New findings, none fixed yet:
1. "The weather turned: Rain." still pops up. Small news should go straight to the list (`GameScreen.tsx`, `weather.changed`).
2. "Road built · 1,858 This end stops 1 tile short of a road": a full stop is missing after the price (`msg.roads.looseGap`).
3. After "Show the gap", closing the card moves the messages back to the middle, over the gap. With four messages they cover the middle of the map.
4. While paused, "Road not built" stays on screen after a later road was built.
5. Seen once, not repeated: a street drawn over the river did nothing and gave no message. The same drag worked the second time.

Seen working: smoke preview before placing, wind arrows, two choices per approval tip, "Show 1 of 20", broken-road pin and "Show the gap", the utilities checklist.

## 3. Not started
Speed measured again; `play-test-20k-checklist.md` brought up to date; `NEXT_SESSION_PROMPT.md` rewritten; PROGRESS last line; the final report. The boiler house has not been seen in a grown factory park.

## 4. Clean-up when done
Preview servers on 5396, 5398 and 5402, and the git worktree `/private/tmp/claude-501/s/978262903898/scratchpad/base`. Port 5402 serves `dist-g7` in that same scratchpad folder. Keep it until the city is finished.
