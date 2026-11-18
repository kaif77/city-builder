# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The
agent rewrites this file at the end of every phase, so it always holds the prompt for the next piece of work.

Current target: **Phase 9 — Industry, trade & neighbours, WHOLE PHASE** · Written: 2026-11-18 · Just finished:
**Phase 8 (feed and advisors)**, P-8.1 … P-8.5, built 2026-11-18, **unreviewed by Claude, uncommitted**, waiting for
the owner's play and "Approve phase 8". The prompt this replaced (Phase 8, whole phase) is in
`docs/prompts/old/2026-11-18-phase-8-whole-phase.md`.

**Where things stand:** Phase 8 is built and green (1,367 unit tests in 81 files, 5 new browser cases, lint / `tsc -b`
/ build clean). Save version is **16**. Nothing is committed yet. The Claude test queue holds rows for P-4.x through
P-8.5 waiting for the weekly Claude pass.

> **Owner notes:**
> 1. **Commits: the owner says "yes" in chat, every time.** Never commit or push on your own. Stage by name, never
>    `git add -A` / `git add .`; `.claude/` is never staged. At the end, list the suggested commits in order.
> 2. Run the browser suite with **`--workers=1`**; it serves `dist`, so `npm run build` first.
> 3. A non-Claude builder adds a row to `docs/reviews/CLAUDE_TEST_QUEUE.md` in the same session and marks the work
>    "unreviewed by Claude" in `docs/PROGRESS.md`.
> 4. **Outbreak / zombie mode stays out of the MVP** (owner instruction 2026-11-17, DECISIONS).
> 5. The owner is not a programmer: explain in plain words what the player sees change.

```text
CLAUDE TEST QUEUE: every piece you finish (and every fix) adds a row to docs/reviews/CLAUDE_TEST_QUEUE.md
(rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for **PHASE 9 — INDUSTRY, TRADE AND NEIGHBOURS**, in **WHOLE-PHASE MODE** (rule in
AGENTS.md), of our original browser city-builder (Terra Nova; money is Coins ◉). I am the owner and not a
programmer; explain in plain language, keep replies short.

STEP A — READ (no code yet): AGENTS.md (the whole-phase rule, the Claude-only phases and the reference-comparison
rule); the Agent Build Spec section 12 and the phase list; docs/phases/phase-9.md; docs/specs/README.md and EVERY
spec the phase file names (today that is industry-trade.md, which is still **draft**); the newest sections of
docs/DECISIONS.md (2026-11-18 — Phase 8 built is newest); the top of docs/PROGRESS.md (the "PHASE 8 DONE" block);
docs/reviews/phase-8-vs-reference.md and docs/reviews/p-8.{1,2,3,4,5}-for-claude-review.md. Then the code Phase 9
will grow: src/engine/{feed,chronicle,budget,population,progression,utilities,roads}.ts, src/data/*.json,
src/ui/GameScreen.tsx and the panels, src/i18n/locales/en.json.

STEP B — STOP IF A SPEC IS NOT APPROVED. Phase 9's spec(s) are drafts. If any spec the phase file names is still
marked draft when you read it, say so in one line, name it, and wait: I will approve it (or ask you to bring it to
the FEATURE_STANDARD first). Do not build a phase on a draft spec. Never delete owner-written spec text; mark doubts
with "REVIEW:" and the reason.

STEP C — QUESTIONS FIRST, ALL OF THEM IN ONE LIST, THEN MY "go" FOR THE WHOLE PHASE. Before any code, ask me every
open question for every piece of Phase 9: each with 2–3 options, a recommended default and a plain-words reason.
Include every PROPOSED number, every REVIEW line and every owner question carried forward from Phase 8 (the list at
the foot of this prompt). Then stop and wait. When I answer, record the answers in docs/DECISIONS.md and the phase
file, give me a 5-line plan for the whole phase, and treat my "go" as the go for every piece.

STEP D — BUILD. Phase 9 must deliver, in plain language:
- **Industry that works with the city**: freight, the trade demand the industry bar already rises with, and the
  numbers in data files, not code.
- **Neighbours**: the neighbouring towns the game already gestures at (the feed's "neighbour news" and "deal
  request" templates are in the data marked unbuilt, and the commute model already speaks of jobs in a neighbour
  town). They should become real: who they are, what they want, what a deal pays, and what the city gets back.
- **The region screen** the left rail already has as a greyed button (Phase 8 left it disabled on purpose).
- Feed posts for deals and neighbour news through the same rules Phase 8 built (cooldowns, folds, severity, Show),
  every string an i18n key, and the phone layout at 375 px.
- Keep every rule in data files and every number out of the components.

STEP E — FOR EVERY PIECE, WITHOUT STOPPING TO ASK: tests for every rule, variant and transition; the Play-test-fix
loop in the running game (1440 px and 375 px, console empty); lint, `npx tsc -b`, `npx vitest run`, the browser
suite with `--workers=1` after `npm run build`; a docs/reviews/<piece>-for-claude-review.md note; a
CLAUDE_TEST_QUEUE row; "unreviewed by Claude" in PROGRESS.md; the row ticked in docs/phases/phase-9.md. If a failure
cannot be fixed after 3 honest attempts, or a spec turns out wrong, stop and write it up.

STEP F — FINISH with ONE "Phase 9 done" report: how to play it, what was built, the acceptance checklist, an
"Assumed, owner to confirm" list, open issues, and the suggested commits in order (small, by piece, code and data
first, docs after). Write docs/reviews/phase-9-vs-reference.md and fix every "below" row inside the approved specs;
mark each spec **tested** in docs/specs/README.md; then rewrite this file as the whole-phase prompt for Phase 10
(copy this one to docs/prompts/old/2026-11-18-phase-9-whole-phase.md first). Never commit or push: I say "yes" for
each commit. Do not start Phase 10 until I write "Approve phase 9".

Carried over from Phase 8 (also in docs/PROGRESS.md):
- Nothing from Phase 7 or Phase 8 is committed, and P-7.2 … P-8.5 are waiting in the Claude test queue.
- The feed's `dealRequest` and `neighbourNews` templates are in src/data/feed-templates.json marked `built: false`,
  with keys and vars ready; Phase 9 should turn them on.
- The left rail's Region button is disabled and says "Arrives in a later phase"; Phase 9 owns that screen.
- The approval graph starts on the first day played after Phase 8 and skips days with no stored mood.
- Still open from Phase 7: the commute's free end pays +3 (approved, kept); the elite land-value band (86) needs
  water + a park + all three services on one cell.
- No sound yet (owner answer 18 of Phase 8); quests are a greyed shell until Phase 12.
```
