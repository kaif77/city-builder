# Prompt: build the designs and fun features the owner approved

Written 2026-12-29. Changed the same day: the owner wants all parts built without stopping, with the recommended answers used by default.
Paste everything below the line into a new session opened in this folder. If a session ends early, paste it again: it goes on from where it stopped.

---

You are working on **Terra Nova**, a calm browser city-builder in this repo. I am the owner and not a programmer. Follow `AGENTS.md`.
Build every unfinished part of the list below, in order, without stopping to ask me.

NO STOPPING
- Do not wait for answers, a "go" or a spec approval. For every question, take your own recommended answer and go on. By pasting this prompt I approve
  the specs you write from these designs, with your recommended numbers, for this job only.
- Write each choice in `docs/DECISIONS.md` in one table, "Assumed, owner to confirm": the question, what you chose, why, and which data file changes it.
- Keep what I already agreed. If two designs clash, or one clashes with an approved rule, choose the smallest change that keeps my agreed numbers, and
  write it in the table.
- After a part, give a short summary and start the next one at once. Do not end your turn between parts.
- If something cannot be fixed after three honest tries, write down what you tried, leave the game working without it, and go on.
- Never do these, even to avoid stopping: push, merge, tag, amend, publish, spend money, delete or change my saved cities, delete files that are not
  yours, or skip or weaken a test to make it pass. If a step needs one of them, leave it out, list it in the report and go on.

READ FIRST
- `AGENTS.md`, the Agent Build Spec, the newest entries of `docs/PROGRESS.md`, `docs/prompts/NEXT_SESSION_PROMPT.md`.
- For each part, only the `docs/DECISIONS.md` entries, plan files and specs it names. Do not read the whole of DECISIONS.md: it is very long.
- `docs/reviews/speed-baseline.md` for part 1 and for anything drawn on the map or worked out every day.

BEFORE PART 1
- Check that no other session is changing code in this folder. If files change that you did not touch, leave them alone and say so in the report.
- Make a new branch `build-approved-designs` from `fix-play-test-20k` and work there. If it exists already, go on with it. Leave changes that are
  not yours uncommitted.
- Run the tests once to see what already fails. Fix real faults the repairs left; list the rest as known. The repairs are unreviewed: say so, go on.

THE HOLD
- `docs/plans/builder-teams.md`, `cat-and-goat.md` and `surprises-and-running-jokes.md` say "ON HOLD". By pasting this prompt I lift that hold for all
  three. Change the note in each file when you start on it. This also replaces the line in `NEXT_SESSION_PROMPT.md` about leaving them alone.

THE PARTS, IN ORDER
Look in `docs/PROGRESS.md`, `git log` and the code to see which are done. Titles in quotes are entries in `docs/DECISIONS.md`.

1. **Speed.** "Smooth up to 50,000 residents": the work repeated on every screen update (`worriedAdvisors`), one shared street walk for services,
   the midnight work spread out, the automatic speed test. Everything later adds load, so this is first.
2. **Seasons.** "Seasons you can plan for": the date, a 5-day forecast, the snow warning. Building a power plant takes 1 day, so 5 days is enough
   notice. A simple snow warning exists already: extend it, do not make a second one.
3. **City needs and growth.** "City needs: people ask for the necessary buildings", then "Low approval slows growth".
4. **More to do in a big city.** "Growing cities need more care", "Utilities wear out: repair or replace", and parts 2 and 4 of "Choices that make
   the player think".
5. **Builder teams, the base.** `docs/plans/builder-teams.md`, step 1 of its "Suggested order": teams, waiting in line, the counter, private builders,
   the Builders' yard. Repairs from part 4 use the teams.
6. **Builder teams, the choices.** Step 2 of the same list: names, stars, two teams on one job, build speed, "Built by", big projects, the plaque, the
   gold helmet.
7. **Builder teams, pure fun.** Step 3: poke a builder, tea breaks, oops moments, the 8 personalities, outfits.
8. **Animations.** "Animations that tell you something". Reuse the workers and trucks of part 7.
9. **Each building gets its own idea.** "Each building gets its own idea, cemetery first": the cemetery's 20 spaces and its warning, then power and
   school, then the rest one at a time.
10. **The city cat, then the runaway goat.** `docs/plans/cat-and-goat.md`.
11. **Surprises and running jokes.** `docs/plans/surprises-and-running-jokes.md`: the mayor's statue, Gary and the roundabout, the wrong delivery, then
    the other jokes. The big one comes last because it needs the others.

NOT IN THIS JOB
- Everything in `docs/plans/ideas-for-later.md`, and every idea a plan lists as "for a later version".
- Phase 16 (release). The rule of at most 5 buildings for each catalogue category stays until the MVP.

HOW TO DO A PART
1. **Check first.** Compare the design with the code as it is now. The designs were written before the repairs, so some may be partly built. Do
   not build anything twice.
2. **Questions.** List the open questions for the part, choose the recommended answer for each, and write them in the table.
3. **Spec.** Update or write the spec (`docs/standards/FEATURE_STANDARD.md`). Mark numbers I have not agreed as PROPOSED and the spec as "approved by the
   owner's prompt of 2026-12-29, numbers to confirm". Then build it.
4. **Build in small pieces.** Write a test for every rule, variant and change of state.
5. **Play it** in the running game, at desktop size and at phone width. Fix what you find and play again.

RULES
- Every number is in the data files with a short note, so it is easy to change later.
- Old saves must load. Never change or delete my saved cities; test on new cities or copies.
- A new player's first steps must never get stuck, and Sandbox stays free of limits where a plan says so.
- Fun things never punish the player, never look like a fault, can be turned off, and stop during a fire or disaster.
- No flashing or flickering. Follow Reduced motion and the sound settings.
- Messages use the message system that exists, with its limits. Do not add another kind of pop-up.
- Original work only: our own models, names, jokes and sounds, recorded in `docs/ASSETS.md`. English only.
- Measure the speed before and after each part. If it gets worse, fix that before calling the part done.
- Commits: by pasting this prompt I say yes to local commits on the branch `build-approved-designs`, small ones, only of your own files, after the checks
  pass. This covers nothing else: never push, merge, amend or tag.

SAVE TOKENS
- While working, run only the tests for what you changed. Run lint, `tsc -b`, all unit tests and the build at the end
  of each part, and the full browser tests after parts 4, 7 and 11.
- Browser tests one at a time: `npm run build`, `npx vite preview --port 5395`, then `E2E_PORT=5395 npx playwright test FILE --workers=1`.
- Read the page as text where you can; take screenshots only for looks. Keep progress messages short.

FINISH EACH PART, THEN GO ON
1. Play the new part in the running game as a normal player, without the developer panel. After parts 4, 7 and 11, play a new Classic city to at least
   5,000 residents.
2. Update PROGRESS.md, DECISIONS.md, the specs and their index, and the test queue. Mark the work "unreviewed"; a different model reviews it.
3. Rewrite `docs/prompts/NEXT_SESSION_PROMPT.md` (the first time, copy the old one to `docs/prompts/old/`): which parts are done, exactly where you are,
   open problems, and "follow docs/prompts/build-approved-designs.md". Then a new session can go on if this one is cut off.
4. Commit, and start the next part.

FINISH THE JOB, AFTER PART 11
Report in plain language: what is new and how to try each thing, the "Assumed, owner to confirm" table, what is not done and why, test results, speed before
and after, and a checklist for testing by hand in `docs/reviews/`. Be honest about anything unfinished or untested.
