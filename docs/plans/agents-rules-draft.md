# Draft: new wording for AGENTS.md

**Status: all seven approved by the owner on 2026-12-28 and now in AGENTS.md and the Build Guide.** Written 2026-12-28 after the 20,000-resident play-test.
Kept as the record of what each rule replaced. AGENTS.md is the rule to follow.

## 1. Who may build what

**Replaces:** CLAUDE-ONLY PHASES and everything indented under it, except the PLAY-TEST-FIX LOOP, which stays as it is.

> - WHO BUILDS AND WHO REVIEWS (owner rule): any model may build or fix any part of the game. Before changing roads,
>   terrain, traffic, walk and drive, or saves, read the matching spec and the latest DECISIONS entry, and write a test for
>   every rule you touch. A different model from the builder reviews each change: it reads the diff, runs lint, `tsc -b` and
>   the tests, and says pass or lists fixes in /docs/reviews/OPEN_FIXES.md, following /docs/reviews/REVIEW_PROCESS.md.
>   Until then the change is marked "unreviewed" in /docs/PROGRESS.md and has a row in /docs/reviews/CLAUDE_TEST_QUEUE.md.

**What you give up:** the hard stop that keeps other models away from the most difficult code. The hand-off rule of
2026-11-15 already lifted it, so daily work changes little. The review now also applies to work done by Claude.

## 2. Small fixes

**Adds to:** "Feature specs are required before building".

> - SMALL FIXES (owner rule): a bug fix, a text change or a look fix that follows an approved spec does not need a new
>   21-aspect spec, a phase plan or a reference comparison. It needs a test that fails before the fix and passes after it
>   (for text or looks, a check in the running game), and one line in the findings file or PROGRESS.md. If the fix changes
>   an approved rule, price or number, ask the owner first and update the spec.

**What you give up:** less paperwork to look back on for small changes.

## 3. Commits

**Replaces:** the rule that starts "NEVER run `git commit` or `git push`".

> - NEVER run `git commit`, `git push`, or an amend, merge or tag until the owner has confirmed in chat. Show a short
>   summary and the list of suggested commits. One "yes" covers exactly the commits in that list and nothing added later.
>   Pushing, amending, merging and tagging are not covered by a yes to commits; each needs its own.

**What you give up:** the chance to stop between two commits of the same list. The matching last sentence of
WHOLE-PHASE MODE step 6 ("the owner says yes for each commit") changes to "the owner says yes to the list".

## 4. Fair play-test

**Adds to:** WORKFLOW, next to "Before saying a phase is done".

> - FAIR PLAY-TEST (owner rule): before a phase or a large group of fixes is called done, play a new Classic city to at
>   least 5,000 residents using only what a player has: no developer panel, Sandbox, scripts or skipped days. Write
>   problems down while playing. If the target is not reached, say how far it got and why.

**What it costs:** in this play-test, 5,000 residents took about 42 minutes.

## 5. A shorter PROGRESS.md

**Replaces:** "Keep /docs/PROGRESS.md updated: what is done, what is next, known bugs."

> - Keep /docs/PROGRESS.md short: what is done, what is next and known bugs, newest first, for about the last two weeks.
>   Move older entries unchanged to /docs/progress-archive/YYYY-MM.md. Never delete them. A known bug that is still open
>   stays in PROGRESS.md however old it is.

**What you give up:** older history is one click further away. The first move is a separate job and has not been done.

## 6. Comparing with the other game

**Replaces:** REFERENCE COMPARISON.

> - REFERENCE COMPARISON (owner rule): compare with the reference game only when a new feature is built or when the owner
>   asks, following /docs/standards/REFERENCE_COMPARISON.md. It is not needed for fixes. The fair play-test decides whether
>   the game is good enough. Compare level only; never copy their art, styling, text, sounds, code or data.

**What you give up:** a regular check against a finished game, also for phases built by a non-Claude model.

## 7. New: every bad number explains itself

**Adds to:** QUALITY BAR.

> - Every bad number or warning tells the player why it happened, where it is and what to do, as the Traffic layer does. If
>   the game does not know the cause, it says so and never guesses.

## Not changed

Original art, text and code only. English only until the MVP. No commit without the owner's yes. Old saves must load. Questions
before code. A test for every rule. "Approve phase N" before the next phase.
