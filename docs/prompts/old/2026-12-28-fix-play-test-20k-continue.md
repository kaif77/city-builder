# CONTINUE: fix the 20,000-resident play-test, groups 5 to 7 and the finish (written 2026-12-28)

Groups 1 to 4 of `docs/prompts/fix-play-test-20k.md` are built and committed locally. Paste everything below the line into a new session opened in this folder.

---

Continue the job in `docs/prompts/fix-play-test-20k.md`: do groups 5, 6 and 7, then the FINISH steps, in that order. Groups 1 to 4 are done. Do not ask me anything and do not stop between groups. Where this text and that file disagree, this text wins.

READ FIRST
- `AGENTS.md`, the Agent Build Spec, `docs/specs/README.md`, the newest entry of `docs/PROGRESS.md`.
- `docs/prompts/fix-play-test-20k.md`: groups 5 to 7, FOR EVERY GROUP, FINISH, NOT IN THIS JOB.
- `docs/reviews/play-test-20k-2026-12-28.md`: the findings, with a "Fixed?" column, and "Checked in the code after play".
- `docs/DECISIONS.md`: "Assumed, owner to confirm" of 2026-12-28 (every choice made so far), and each design named below.
- `docs/reviews/speed-baseline.md` and `docs/reviews/play-test-20k-checklist.md`.
- The specs: `loans-credit`, `budget-taxes`, `approval`, `population-demand`, `buildings`, `zoning`, `districts`, `water`, `power`, `parks`, `land-value`, `traffic`, `day-night`, `map-layers`, `city-info-feed`, `tutorial`. If one is not approved, name it in the report and go on with the parts that are approved.

MY ANSWERS (all 18 questions: "all recommended"). For the groups that are left:
- **City bond** (66, 70, 71): build "A City bond that fits the city": 20 days of income (7-day average) up to 1,000,000, paid back over 120 days, the same 6 %, one at a time. Bonds already taken keep their terms. Tough keeps its 2 extra points. You settle what the card shows when the bond would be smaller than the 300,000 loan.
- **Taxes** (115): each tax step changes approval more, so low tax is a real choice. Taxes on shops, offices and industry no longer touch approval (only residents count), so give them a demand cost above the default tax, as homes have. You suggest the numbers.
- **High-rise growth** (81, 92): a slower fill, and a "pause growth" switch for each district.
- **Waterworks** (62, 119): better value than the starter intake. The cemetery's reach is part of this answer too: about 10,000 people, with reach and plots as two numbers and the plots unchanged. Check in the code whether that is already done.
- **Parks inside blocks** (72): small parks and squares need no road; people reach them on foot.
- **Dam** (55): it may touch the water and looks like part of the river.
- **Homes on better land pay more tax** (127): x1.0 up to land value 40, then a straight line to x1.2 at 86 and above. Homes only; approval does not change. The home's card says "Good area: +10 % tax", and Budget day shows the total. The three numbers live in the data files. You settle what a building card promises before it is placed.
- **Level 4** (129): a very well served area without water can reach level 4; level 5 stays special.
- **Choices that make the player think** (131): part 3 only, problems seen coming ("This avenue will be full in about 3 days"; `busiestRoad` in `src/engine/cityWarnings.ts` is the place). Also check part 1: every approval tip offers at least two real choices.
- **Messages, second half** (126, group 7): up to 5 pop-ups in line; the same problem in several places is one message whose Show button steps through them; replies to my own click appear at once; small news goes straight to the list with an unread number. Residents' posts get drawn faces of our own (recorded in `docs/ASSETS.md`), about one post every 30 real seconds, fewer on Quiet and more on Chatty, at least 20 residents with several phrasings each, similar posts folded together, and thank-yous for fixed problems. It opens from a small button with a red number for open problems. City talk links to the "Raise your approval" list. You settle how the red number differs from the unread number, and what Quiet does.
- **Group 6, looks:** 76, 121 (dams buried in the bank); 12, 14, 41, 68, 77 (night brightness, black wet roads, map edge, layer colours); 52, 105 (large plants that look like cottages, repeated card pictures).
- Keep as they are: 73, 80, 94, 97, 107, 113.

RULES
- Where a number or detail is open, choose the best one: fair to the player, easy to change, closest to the approved specs. Keep every number in the data files. Write each choice in `docs/DECISIONS.md` under "Assumed, owner to confirm": what, why, where to change it.
- You may change a spec, price or number only where these answers or findings need it; update the spec too.
- Never weaken, skip or delete a test to make it pass. Old saves must still load. Do not change or delete my saved cities. Do not buy anything, create accounts or use paid services.
- Build nothing from "NOT IN THIS JOB".
- After three honest tries that fail: undo the attempt, write down what you tried, go on.
- Work only on the local branch `fix-play-test-20k`. This is my yes to small local commits there for your own work in this job, after each group passes its tests. Never push, merge, amend, tag or commit to `dev1`.
- `docs/plans/builder-teams.md`, `cat-and-goat.md` and `surprises-and-running-jokes.md` are mine and not committed: leave them alone.

TO SAVE TOKENS
- After each group: lint, `tsc -b`, the unit tests, the build, and only the browser tests for what you changed. Run all browser tests once, at the end of group 7.
- Check the game by reading its text; take screenshots only for visual fixes (group 6). Keep progress messages short.

FOR EVERY GROUP
A test for each rule, and for each bug a test that fails before the fix. Play it in the running game at desktop size, and at phone width if a panel changed. Fill the "Fixed?" column only with what you saw working. Update PROGRESS.md, DECISIONS.md, the specs and `docs/reviews/CLAUDE_TEST_QUEUE.md`, and mark the work "unreviewed".

FINISH
1. Start a new Green Valley city in Classic and play it normally to at least 5,000 residents: no developer panel, no Sandbox, no scripts and no skipped days. Check that the fixes work together. Write down anything new and fix it. If you do not reach 5,000, say how far you got and why.
2. Measure the speed again the same way and put the numbers side by side in `docs/reviews/speed-baseline.md`. Say if something became clearly slower.
3. Update `docs/reviews/play-test-20k-checklist.md` so every step matches the real buttons and wording. Remove nothing; mark steps for unfixed findings "not fixed yet".
4. Rewrite this file for what comes next (copy it to `docs/prompts/old/` first). Phase 16 is still open: its text is in `docs/prompts/old/2026-12-28-phase-16-continue.md`.
5. Give me one report in plain language: what is fixed, what is not and why; the choices you made for me, most important first; the test results and the speed before and after; how to open the game and the checklist; the "NOT IN THIS JOB" list as the next job; and what you did not check yourself.

GOOD TO KNOW
- Run browser tests against a build: `npm run build`, then `npx vite preview --port 5395`, then `E2E_PORT=5395 npx playwright test FILE --workers=1`. In parallel they fail falsely on this Mac.
- `src/engine/smoke.ts`, `approvalTips.ts`, `homeMood.ts`, `cityWarnings.ts`, `warningLog.ts`, `rebuild.ts` and `demandPace.ts` are new in this job. Messages live in `src/ui/MessageStack.tsx`, their numbers in `src/data/messages.json`.
- The first screen's download may be 0.80 MB at most (`src/data/release.json`); it is 0.73 MB now. Do not raise the limit.
- Not finished in group 4: the badge pop-up still has its own place outside the message column, and on a phone with a tall panel open the messages wait until it closes.
- The midnight pause is still far over its target in big cities. The causes are in `speed-baseline.md`; the larger speed work is not in this job.
<!-- BROWSER RUN -->
