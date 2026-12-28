# Play-test 20k job: where it stopped (2026-12-28)

Groups 1 to 7 are built and committed on the local branch `fix-play-test-20k` (group 5 `a5ed21d`, group 6 `99d6d4b`, group 7 `279b75e`). All are unreviewed. The FINISH steps are not done.

## 1. Browser tests: not finished
The full run (one worker) was still going, at about test 60 of 284. Failures so far, not yet looked into except where noted:
- `improvement-plan.spec.ts:129` people walk the pavements: known, fails on old commits too.
- `p36-hunt.spec.ts:63`: 0 zones where 30 or more were expected.
- `p36-hunt.spec.ts:135` (phone): the toast stayed on "Graphics lowered to Medium" and never said "placed".
- `phase10.spec.ts:74` and `:114`: cause not read yet.
The Mac was also running the fair play-test, so rerun each one alone before calling it a bug.
Also to rerun: `phase7.spec.ts:386` and `:448` at 375 px, and `cityBudget.test.ts` when the Mac is quiet.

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
