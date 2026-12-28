# Prompt: fix everything from the 20,000-resident play-test

Written 2026-12-28. Paste everything below the line into a new session opened in this folder.

---

Fix all the findings in docs/reviews/play-test-20k-2026-12-28.md. I will test everything by hand afterwards with docs/reviews/play-test-20k-checklist.md.

READ FIRST
- AGENTS.md, the Agent Build Spec, docs/DECISIONS.md, the top entries of docs/PROGRESS.md.
- The whole findings file, including "Checked in the code after play" at the end, and its screenshots folder.
- The spec in docs/specs for each area you change. If a fix goes against an approved rule or number, ask me; do not decide silently.

RULES
- Find the real cause of each finding in the code before changing it. The notes are what a player saw, and some causes in them are guesses.
- Keep what is marked "keep": findings 73, 80, 94, 97, 107, 113.
- English only, plain player wording, and every text is an i18n key.
- Old saves must still load. Do not change or delete my saved cities; test on new cities or copies.
- Do not commit or push until I say yes.

STEP 1: QUESTIONS, BEFORE ANY CODE
Ask me these in one numbered list, plus any other question you have. Then wait. Show the recommended answer with each one, so I can reply "all recommended". The recommendations come from the play-test; they are not approved until I answer. If the code or a spec gives you a reason to disagree, say so. Every number here is PROPOSED.
1. Who does approval count? Recommended: residents only, not workers. Factories in their own smoke pull the score down however happy the homes are. (86, 89)
2. City bond: DECISIONS.md has a design marked as approved by me, "A City bond that fits the city" (20 days of income up to 1,000,000, paid back over 120 days, one at a time). Show me a short summary, settle its open detail with me (what the card shows when the bond would be smaller than the 300,000 loan), and ask me to confirm. Recommended: yes, in group 5. (66, 70, 71)
3. Taxes? Recommended: each tax step changes approval more, so low tax is a real choice. Homes tax from 1% to 3% tripled that income for one point. Suggest the numbers. (115)
4. High-rise growth? Recommended: both a slower fill and a "pause growth" switch for each district. (81, 92)
5. Offices? By the code, office demand stays at 0% for about the first 60 game days even with a finished high school, because every pupil starts at kindergarten. First reproduce this in a running city, since I had high schools and still got no offices. Recommended: some new residents arrive already educated, so offices get a small demand early and much more once a high school has pupils. The game shows the real reason and the days left on the zone button and on empty lots. This changes an approved spec, so I must agree to it and to the numbers. (82, 123)
6. Should one library cover all of Education? Recommended: no. Show and count each type of school separately. (51)
7. Waterworks price and cemetery reach? Recommended: make the waterworks better value than the starter intake, and suggest the numbers. For the cemetery, DECISIONS.md ("City needs") has a reach of about 10,000 people marked as approved by me: ask me to confirm it. Change only how many people a cemetery reaches. The card uses one number (3,000) for both reach and plots today, so split them, and leave the plots as they are: the newer design with 20 spaces is for the next job. (62, 109, 119)
8. Parks inside blocks without a road? Recommended: yes for small parks and squares, reached on foot. (72)
9. The dam? Recommended: let it touch the water and look like part of the river. Crossing the whole river can come later. (55)
10. Snow? Recommended: keep the extra 10% power use, and warn a day before. (120)
11. Which new ideas now? Recommended: the snow warning and the district needs estimate, as part of group 3. Leave "move this factory", the bus route view and auto-pause at milestones for later.
12. Health cover: DECISIONS.md has a design marked as approved by me, "Health cover lowers illness". It replaces the Phase 6 decision "Treatment is coverage, not a cure". Show me a short summary, settle its open detail with me (how small numbers of ill people are rounded), and ask me to confirm. Recommended: yes, in group 2. (124)
13. Rezoning lived-in homes to another density: DECISIONS.md has a design marked as approved by me, "Rezoning lived-in homes rebuilds them in place". Show me a short summary of it, settle its two open details with me (what counts as low demand, and what zone a home that is left alone stands on), and ask me to confirm that you should build it in this job. Recommended: yes, in group 4. (125)
14. Notifications: DECISIONS.md has two designs marked as approved by me, "Messages a player can keep up with" and its addition "City talk". Show me a short summary, settle their open details with me (how long a text earns more than 6 seconds, how the two numbers on the buttons differ, and what Quiet does to resident posts), and ask me to confirm. Recommended: yes, the first half in group 4 and the second half in group 7. (126)
15. Homes on better land pay more tax: DECISIONS.md has a design marked as approved by me. Show me a short summary, settle its one open detail with me (what a building card promises before it is placed), and ask me to confirm that you should build it in this job. Recommended: yes, together with question 3, so taxes are balanced once. (127)
16. Level 5 homes can only be reached beside water. Recommended: let a very well served area without water reach level 4, and keep level 5 special. Suggest the numbers. (129)
17. Approval tips: DECISIONS.md has a design marked as approved by me, "A "Raise your approval" list". Show me a short summary, settle its open details with me (how the gain is worked out and measured), and ask me to confirm. Recommended: yes, last in group 2, after question 12 is built. (130)
18. Choices that make players think: DECISIONS.md has a design marked as approved by me, "Choices that make the player think". It also changes question 17: tips show the gain as small, medium or large. Show me a short summary, settle its open details with me (where small, medium and large begin, and how an open decision stays hard to miss at 4x), and ask me to confirm. Recommended: build parts 1 (tips with choices) and 3 (problems seen coming) in this job. Leave parts 2 (city decisions) and 4 (districts) for later, because the design says each needs its own full spec first. (131)

NOT IN THIS JOB
These designs in DECISIONS.md are marked as approved by me, but they are new features, not repairs. Do not build them now, and do not ask me about them. List them in your final report as the next job:
- "City needs: people ask for the necessary buildings" (except how many people a cemetery reaches, question 7). It needs City talk first.
- "Low approval slows growth". It needs approval to be right and explained first.
- "Growing cities need more care".
- "Utilities wear out: repair or replace".
- Parts 2 and 4 of "Choices that make the player think".
- "Each building gets its own idea, cemetery first": the 20 cemetery spaces and their warning, then power and school, then the rest one at a time.
- "Animations that tell you something".
- From "Smooth up to 50,000 residents": spreading the midnight work over several moments, any other larger speed work, and the automatic speed test. Only the measuring and the repeated-search fix are in this job.
- Any other design in DECISIONS.md marked "design approved, NOT built" that this prompt does not name. I may keep adding designs while you work; they all wait for the next job.

STEP 2: FIX, IN THIS ORDER
Finish and test one group before starting the next. The numbers are the finding numbers.

Group 1, trust: the game must not mislead me or spend my money by accident.
- FIRST: a plain click on any building opens its card. Reproduce it, then open the existing inspector for service buildings, with only one card open at a time. Check landmarks, bus stops and decorations too: anything without a card gets a simple one with its name and what it does. Test each service type, a home, a utility, empty ground, going from one card to another, no card while a build tool is in hand, and phone width: 132
- SECOND: measure the speed before changing anything. Follow the targets in DECISIONS.md, "Smooth up to 50,000 residents": the same test cities, frames a second, midnight pause and time to open a saved city. Write the numbers, the computer used and what was not measured (such as a real phone) in docs/reviews/speed-baseline.md. Say which targets are missed and what takes the time. Do not change perf-budgets.json.
  Then, only if the midnight pause misses its target, fix the repeated searches: the daily sums look up a building or a health record by searching the whole list once for every home (`education.ts`, `population.ts`, `sickInBuilding` in `health.ts`). Each day's results must stay exactly the same: add a test that compares a city day by day, before and after. Measure again and write both numbers down. If the target is still missed, say so and go on.
- Closing any panel puts its tool away, for every tool: 84, 90
- One honest count of people in every service and layer: 37, 89, 91, 110, 118
- Headlines are current, name the real cause, use good grammar and the city's name: 15, 16, 23, 42, 46, 64, 88, 95, 104, 116, 122
- Wrong, missing or developer-style texts: 2, 7, 8, 21, 47, 48, 60, 71, 79, 85
- The Pause key pauses: 19
- Offices and schools say what they need, on the zone button and on empty lots: 51, 82, 123

Group 2, smoke and approval: I must see the cause and what to do.
- Guide step 4 and the wind direction: 17, 18
- Which plants cause the smoke, how far it reaches before placing, how long it takes to clear, and which homes are hit: 20, 28, 40, 67, 83, 99, 100, 108, 114
- Clinics and hospitals really treat people, and the health panel names the main cause of illness: 124
- Who approval counts, jobs, and how a home feels on its own card: 31, 86, 87
- One list of what raises approval, as I answered in question 17. Build it last in this group, after the causes are right: 130

Group 3, warnings before things go wrong.
- Finished plants with no road get a map pin, a checklist line and a "Show" button: 45, 49, 50, 75
- What is already being built, and what a new district will need: 36, 38
- Traffic before it jams, and snow before it cuts the power: 93, 120
- Demand bars do not jump, and say why when clicked: 35, 65, 111
- Reach and allowed tiles while placing, and snapping to a road one tile away: 9, 39, 63, 74, 96
- Locked density, zoning over standing buildings, missing cemetery, lost notices: 26, 56, 101, 109, 117

Group 4, less clicking and steadier panels.
- Box-select buildings with the bulldozer, with one clear confirmation, and no road removed by a near miss: 25, 102, 112
- Rezoning homes to another density rebuilds them in place, only if I confirm question 13; follow the DECISIONS entry and its test list: 125
- Panels and tabs do not jump, and stay collapsed: 5, 6, 10, 13, 27, 32, 43, 54, 57, 61, 78
- Messages, first half, only if I confirm question 14: real-clock timing, warnings that stay until fixed, "Needs you now" and "Fixed today": 126
- A home's card says what each level added and what the next one needs; check that a Low home at level 1 holds 5, not 10: 128
- Notices never cover panels or swallow clicks: 22, 33, 34, 44, 69, 106
- Guide and start: 1, 3, 4
- Zoning and roads: 11, 24, 58, 59, 98
- Camera: 29 (check by hand first), 30
- Bus stops and lines are easy to see: 53, 103

Group 5, balance and rules: only what I answered in Step 1.
- Questions 1 and 12 are built in group 2, questions 5 and 6 in group 1, and questions 10 and 11 in group 3. The rest is built here.
- 55, 62, 66, 70, 72, 81, 92, 115, 119, 129
- Tips with choices and problems seen coming, only if I confirm question 18; follow the DECISIONS entry and the tests for those two parts: 131
- Homes on better land pay more tax, only if I confirm question 15; follow the DECISIONS entry and its test list: 127

Group 6, looks.
- Dams buried in the bank: 76, 121
- Night brightness, black wet roads, map edge, layer colours: 12, 14, 41, 68, 77
- Large plants that look like cottages, and repeated card pictures: 52, 105

Group 7, messages, second half: only if I confirmed question 14.
- Queueing and combining pop-ups and small news in the list, then the residents' posts with drawn faces: 126

FOR EVERY GROUP
- Add an automated test for each rule you fix. For each bug, write a test that fails before the fix and passes after it.
- Play the group in the running game at desktop size, and at phone width if a panel changed. Fix what you find and play it again.
- Run lint, `tsc -b`, the unit tests and the build. Run browser tests one at a time (`--workers=1`), because they fail falsely in parallel on this Mac.
- Add a "Fixed?" column to the findings file with one value per finding: fixed, not fixed (why), or needs my decision. Do not mark anything fixed that you have not seen working in the game.
- Update PROGRESS.md and DECISIONS.md, mark the work "unreviewed" and add its row to the test queue, as AGENTS.md says. A different model reviews it later.
- Give me a short summary and the suggested commits, then go on to the next group.

If you cannot fix something after three honest tries, write down what you tried, tell me, and go on.
If the session gets too long, stop at the end of a group and write a "continue" prompt in docs/prompts/NEXT_SESSION_PROMPT.md, after copying the old one to docs/prompts/old/.

FINISH
1. Start a new Green Valley city in Classic mode and play it normally to at least 5,000 residents, without the developer panel. Check that the fixes work together and note anything new. Then measure the speed again the same way, and put all the numbers side by side in docs/reviews/speed-baseline.md. If a repair made the game clearly slower, tell me.
2. Update docs/reviews/play-test-20k-checklist.md so every step matches the real buttons and wording and my Step 1 answers. Remove nothing; mark steps for unfixed findings "not fixed yet".
3. Report what was fixed, what was not and why, the test results, and the suggested commits. Then give me the checklist.
