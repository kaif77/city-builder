# NEXT: review the play-test repairs, then build the approved designs; Phase 16 is still open (written 2026-12-29)

Finished before this: the repair job of the 20,000-resident play-test (`docs/prompts/fix-play-test-20k.md`), on the local branch
`fix-play-test-20k`. Paste everything below the line into a new session opened in this folder.

---

You are working on **Terra Nova**, a calm browser city-builder in this repo. I am the owner and not a programmer. Follow `AGENTS.md`.

READ FIRST
- `AGENTS.md`; the Agent Build Spec; `docs/specs/README.md`; the newest entry of `docs/PROGRESS.md`
- `docs/reviews/play-test-20k-2026-12-28.md`: the findings and "Fair play after the fixes"
- `docs/DECISIONS.md`: the table "Assumed, owner to confirm" of 2026-12-28, and the designs named below
- `docs/reviews/speed-baseline.md`, `docs/reviews/play-test-20k-checklist.md`, `docs/reviews/CLAUDE_TEST_QUEUE.md`
- `docs/phases/phase-16.md`, `docs/reviews/phase-16-release-checklist.md`
- every spec of the part you are about to build. If one is not "approved", stop and name it.

WHERE IT STANDS
- All seven groups of repairs are built, tested and committed locally. Nothing is pushed or merged. **Everything is unreviewed.**
- My notes on the checklist and on the assumed choices may be in this chat. Treat them as requirements.

DO THIS, IN ORDER
1. **My notes first.** Fix what I report from the checklist. Change an assumed choice only if I say so.
2. **Review.** If you are a different model from the builder (Claude Opus 5.6), review the branch with `docs/reviews/REVIEW_PROCESS.md`, group by group.
3. **The approved designs.** If I paste `docs/prompts/build-approved-designs.md`, that text wins over this step: it builds them all without stopping.
   Otherwise ask me which comes next, one question with your recommendation. These are approved by me and not built:
   - Speed: `worriedAdvisors` works out the whole crime report on every screen update (looks small, largest gain while playing); then one shared
     street walk for all services at midnight, spreading the midnight work, and the automatic speed test ("Smooth up to 50,000 residents").
   - "City needs: people ask for the necessary buildings" (City talk, which it needs, exists now)
   - "Low approval slows growth" (approval is right and explained now)
   - "Growing cities need more care"
   - "Utilities wear out: repair or replace"
   - Parts 2 and 4 of "Choices that make the player think"
   - "Each building gets its own idea, cemetery first"
   - "Animations that tell you something"
   - "Seasons you can plan for"
   - Smaller ideas: "move this factory", a bus route view, an automatic pause at milestones
4. For the chosen design: a plan of 5 lines, then wait for my "go".
5. **Phase 16 (release) is still open.** Its text is in `docs/prompts/old/2026-12-28-phase-16-continue.md`. What is left there needs me: a real
   install, the Privacy and Terms wording, the analytics and crash-report choices, playing the hosted build, the go for production.
   The hosted preview is older than these repairs.

OPEN
- "People walk the pavements near the camera" (`improvement-plan.spec.ts:129`) has failed since before this job. Cause not looked into.
- The midnight pause and the frames a second in big cities are over their targets: `docs/reviews/speed-baseline.md`.
- A road message can lie over the top bar while the pause menu is open (F16). On a phone with a tall panel open, messages wait until it closes.
- Not checked: a real phone, Safari, Firefox, Edge.

RULES
- Never push, merge, amend or tag without my own yes for it. Commit only after my yes to a list.
- Leave `docs/plans/builder-teams.md`, `cat-and-goat.md` and `surprises-and-running-jokes.md` alone; they are mine.
- Browser tests: `npm run build`, `npx vite preview --port 5395`, then `E2E_PORT=5395 npx playwright test FILE --workers=1`. In parallel they fail falsely on
  this Mac. Speed tests need a quiet computer.
- The first download may be 0.80 MB at most; it is 0.74 MB now.

FINISH WITH
Tests for every rule, variant and transition; lint, `tsc -b`, unit tests, browser tests and the build clean; a fair play-test; `PROGRESS.md`, `DECISIONS.md`, the
specs, `docs/specs/README.md` and the test queue up to date; a report in plain language; and this file rewritten for what comes next (old text to
`docs/prompts/old/` first).
