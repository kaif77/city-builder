# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The
agent rewrites this file at the end of every phase, so it always holds the prompt for the next piece of work.

Current target: **Phase 10 — Disasters, WHOLE PHASE** · Written: 2026-11-18 · Just finished: **Phase 9 (industry,
trade and neighbours)**, P-9.1 … P-9.7, built 2026-11-18, **unreviewed by Claude, uncommitted**, waiting for the
owner's play and "Approve phase 9". The prompt this replaced (Phase 9, whole phase) is in
`docs/prompts/old/2026-11-18-phase-9-whole-phase.md`.

**Where things stand:** Phase 9 is built and green (1,401 unit tests in 84 files, 3 new browser cases plus the 5
Phase 8 cases re-run, lint / `tsc -b` / build clean). Save version is **17**. Nothing is committed yet. The Claude
test queue holds rows for P-4.x through P-9.7 waiting for the weekly Claude pass.

> **Owner notes:**
> 1. **Commits: the owner says "yes" in chat, every time.** Never commit or push on your own. Stage by name, never
>    `git add -A` / `git add .`; `.claude/` is never staged. At the end, list the suggested commits in order.
> 2. Run the browser suite with **`--workers=1`**; it serves `dist`, so `npm run build` first.
> 3. A non-Claude builder adds a row to `docs/reviews/CLAUDE_TEST_QUEUE.md` in the same session and marks the work
>    "unreviewed by Claude" in `docs/PROGRESS.md`.
> 4. **Outbreak / zombie mode stays out of the MVP** (owner instruction 2026-11-17, DECISIONS).
> 5. The owner is not a programmer: explain in plain words what the player sees change.
> 6. **Phase 10's two specs are still DRAFTS.** Expect to stop at STEP B until the owner approves them.

```text
CLAUDE TEST QUEUE: every piece you finish (and every fix) adds a row to docs/reviews/CLAUDE_TEST_QUEUE.md
(rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for **PHASE 10 — DISASTERS**, in **WHOLE-PHASE MODE** (rule in AGENTS.md), of our original
browser city-builder (Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain
language, keep replies short.

STEP A — READ (no code yet): AGENTS.md (whole-phase rule, Claude-only phases, Freebuff hand-off and
reference-comparison rules); the Agent Build Spec section 11 and the phase list; docs/phases/phase-10.md;
docs/specs/README.md and EVERY spec the phase file names (today disasters.md and fire.md); the newest sections of
docs/DECISIONS.md (2026-11-18 — Phase 9 built is newest); the top of docs/PROGRESS.md (the "PHASE 9 DONE" block);
docs/reviews/phase-9-vs-reference.md and docs/reviews/p-9.{1,2,3,4,5,6}-for-claude-review.md. Then the code Phase 10
will grow: src/engine/{fire,approval,utilities,budget,feed,progression}.ts, src/data/{fire,feed-templates,balance,
saves}.json, src/ui/GameScreen.tsx, the panels, src/i18n/locales/en.json, and the fire tests and browser cases.
Also open the reference screenshots named in docs/reviews/phase-6-vs-reference.md for fires (104–106 area) and any
disaster screens in /screenshots.

STEP B — STOP IF A SPEC IS NOT APPROVED. Phase 10's specs (disasters.md, fire.md) are drafts. If any spec the
phase file names is still marked draft when you read it, say so in one line, name it, and wait: I will approve it
(or ask you to bring it to the FEATURE_STANDARD first). Do not build a phase on a draft spec. Never delete
owner-written spec text; mark doubts with "REVIEW:" and the reason.

STEP C — QUESTIONS FIRST, ALL OF THEM IN ONE LIST, THEN MY "go" FOR THE WHOLE PHASE. Before any code, ask me every
open question for every piece of Phase 10: each with 2–3 options, a recommended default and a plain-words reason.
Include every PROPOSED number, every REVIEW line, and everything carried over at the foot of this prompt. Then stop
and wait. When I answer, record the answers in docs/DECISIONS.md and the phase file, give me a 5-line plan for the
whole phase, and treat my "go" as the go for every piece.

STEP D — BUILD. Phase 10 must deliver, in plain language:
- **Fire that spreads** between neighbours, not just one building at a time: wind or direction, a limit, and engines
  that reach it by road — the Phase 6 fire rules say which half is already built (risk roll, burning, engines,
  ruin) and which is this phase's (spread, the disaster tool, ruin cleanup).
- **The other disasters** the approved spec lists: tornado, earthquake, meteor and flood, each with its warning,
  its damage and its aftermath tools.
- **Aftermath tools:** cleanup, repair or replace what the disaster broke, with the prices in data.
- **The developer panel hooks** the spec asks for: spawn a disaster, skip to it, and see the result.
- Feed posts through Phase 8's rules for every disaster (cooldowns, folds, severity, Show), every string an i18n
  key, the phone layout at 375 px, and every rule in data files.

STEP E — FOR EVERY PIECE, WITHOUT STOPPING TO ASK: tests for every rule, variant and transition; the play-test-fix
loop in the running game (1440 px and 375 px, console empty); lint, `npx tsc -b`, `npx vitest run`, the browser
suite with `--workers=1` after `npm run build`; a docs/reviews/<piece>-for-claude-review.md note; a
CLAUDE_TEST_QUEUE row; "unreviewed by Claude" in PROGRESS.md; the row ticked in docs/phases/phase-10.md. If a
failure cannot be fixed after 3 honest attempts, or a spec turns out wrong, stop and write it up.

STEP F — FINISH with ONE "Phase 10 done" report: how to play it, what was built, the acceptance checklist, an
"Assumed, owner to confirm" list, open issues, and the suggested commits in order (small, by piece, code and data
first, docs after). Write docs/reviews/phase-10-vs-reference.md and fix every "below" row inside the approved
specs; mark each spec **tested** in docs/specs/README.md; then rewrite this file as the whole-phase prompt for
Phase 11 (copy this one to docs/prompts/old/2026-11-18-phase-10-whole-phase.md first). Never commit or push: I say
"yes" for each commit. Do not start Phase 11 until I write "Approve phase 10".

Carried over from Phase 9 (also in docs/PROGRESS.md):
- Nothing from Phase 7, 8 or 9 is committed, and P-7.2 … P-9.7 are waiting in the Claude test queue.
- Phase 9's open issues: chain art is the parametric/model stand-in until Phase 13; the Industry tab sits inside
  the Region panel rather than its own panel; a joint project lifts the neighbour's target and our homes demand,
  but the city has no stored growth target of its own.
- Fire spread over a whole city and the disaster tool were deliberately left for Phase 10 (DECISIONS, Phase 6).
  Phase 6 built the daily risk roll, the burning state, engines by road time, the extinguish and the 3-hour ruin.
- The feed's `dealRequest`, `neighbourNews` and `shelvesEmpty` templates are on; new disaster posts should follow
  the same data-driven rule and turn on only when their trigger fires.
- Still open from Phase 7: the commute's free end pays +3 (approved, kept); the elite land-value band (86) needs
  water + a park + all three services on one cell.
- No sound yet (owner answer 18 of Phase 8); quests are a greyed shell until Phase 12.
```
