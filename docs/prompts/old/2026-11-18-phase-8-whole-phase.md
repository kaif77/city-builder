# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The
agent rewrites this file at the end of every piece, so it always holds the prompt for the next piece of work.

Current target: **Phase 8 — Feed and advisors, WHOLE PHASE** · Written: 2026-11-18 · Just finished: **Phase 7
(people and demand)**, P-7.1 … P-7.6, built 2026-11-18, **unreviewed by Claude, uncommitted**, waiting for the owner's
play and "Approve phase 7". The prompt this replaced (P-7.2, piece by piece) is in
`docs/prompts/old/2026-11-18-phase-7-p7.2-piece-prompt.md`.

**Where things stand:** Phase 7 is built and green (1,317 unit tests, 9 Phase 7 browser cases, lint / `tsc -b` /
build clean). Nothing is committed yet. The Claude test queue has rows for P-4.x, P-5.x, P-6.7 … P-6.10 and
P-7.1 … P-7.5 waiting for the weekly Claude pass.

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

You are the builder for **PHASE 8 — FEED AND ADVISORS**, in **WHOLE-PHASE MODE** (rule in AGENTS.md), of our
original browser city-builder (Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in
plain language, keep replies short.

STEP A — READ (no code yet): AGENTS.md (the whole-phase rule and the reference-comparison rule); the Agent Build
Spec section 11 and the phase list; docs/phases/phase-8.md; docs/specs/city-info-feed.md (the only spec the phase
plan names); docs/specs/README.md; the newest sections of docs/DECISIONS.md (2026-11-18 — Phase 7 built is
newest); the top of docs/PROGRESS.md (the "PHASE 7 DONE" block); docs/reviews/phase-7-vs-reference.md and
docs/reviews/p-7.{2,3,4,5}-for-claude-review.md. Then the code the feed and advisors will read:
src/ui/GameScreen.tsx (the toast/feed area, the panels and the hooks), src/ui/*.tsx, src/engine/{progression,
chronicle,approval,budget,population,layers}.ts, src/data/*.json, src/i18n/locales/en.json, src/styles.css.

STEP B — STOP IF A SPEC IS NOT APPROVED. Phase 8 has exactly one spec, docs/specs/city-info-feed.md, and it is
marked **draft**. If it is still draft when you read it, say so in one line, name it, and wait: the owner must
approve it (or ask you to write it to the FEATURE_STANDARD first) before any code. Do not build a phase on a
draft spec.

STEP C — QUESTIONS FIRST, ALL OF THEM IN ONE LIST, THEN MY "go" FOR THE WHOLE PHASE. Before any code, ask me
every open question for every piece of Phase 8: each with 2–3 options, a recommended default and a plain-words
reason. Include every PROPOSED number, every REVIEW line and every owner question carried forward (the list below
is a starting point, not the whole list). Then stop and wait. When I answer, record the answers in
docs/DECISIONS.md and the phase file, give me a 5-line plan for the whole phase, and treat my "go" as the go for
every piece.

STEP D — BUILD. Phase 8 must deliver, in plain language:
- **The feed**: the city talks back in short posts from City Hall, an advisor voice and ordinary citizens, with
  names, handles, an in-game timestamp, likes and reposts. Posts for the days that matter: money, tax changes,
  service shortages, big arrivals, stages, abandoned buildings, fires, sick streets, no water, no power, crime,
  a new milestone. Nothing invented and nothing repeated twice on one day. Cooldown and priority rules in data.
- **Templates and personas**: every sentence is a data template in en.json with its variables; personas (name,
  @handle, tone) live in data, not in code.
- **Advisors**: a small set of voices (money, safety, health, growth) that quote the real numbers the engines
  already produce — the feed's own posts, never a second copy of a rule. Reuse approval.ts, budget.ts,
  population.ts, crime/health/deathcare and progression.ts.
- **The ticker and the notification bell**: the short line that scrolls or cycles the newest posts, and the badge
  that says how many are unread; opening the feed clears it.
- **A quests shell**: the panel and its data shape, with no quests content beyond a placeholder line, so Phase 12
  can fill it without a redesign.
- **Graphs**: population, money and approval over time, drawn from budget.economy.history (it already carries
  income, expenses, net, treasury, population and the four bars) — the phase plan says graphs, so build the three
  small charts in a panel or the feed's own tab.
- **The Chronicle gap** (carried over): the Townsfolk panel has the history log only. If the feed's spec owns the
  rest (era name, residents by decade, homes by era, old-timers), build it here; if not, propose it as its own
  small piece and do not silently skip it.
- Keep every rule in data files, every string an i18n key, and the phone layout (375 px) working.

STEP E — FOR EVERY PIECE, WITHOUT STOPPING TO ASK: tests for every rule, variant and transition; the Play-test-fix
loop in the running game (1440 px and 375 px, console empty); lint, `npx tsc -b`, `npx vitest run`, the browser
suite with `--workers=1` after `npm run build`; a docs/reviews/<piece>-for-claude-review.md note; a
CLAUDE_TEST_QUEUE row; "unreviewed by Claude" in PROGRESS.md; the row ticked in docs/phases/phase-8.md. If a
failure cannot be fixed after 3 honest attempts, or a spec turns out wrong, stop and write it up.

STEP F — FINISH with ONE "Phase 8 done" report: how to play it, what was built, the acceptance checklist, an
"Assumed, owner to confirm" list, open issues, and the suggested commits in order (small, by piece, code and data
first, docs after). Write docs/reviews/phase-8-vs-reference.md and fix every "below" row inside the approved
specs; mark the spec **tested** in docs/specs/README.md; then rewrite this file as the whole-phase prompt for
Phase 9 (copy this one to docs/prompts/old/2026-11-18-phase-8-whole-phase.md first). Never commit or push: I say
"yes" for each commit. Do not start Phase 9 until I write "Approve phase 8".

Carried over from Phase 7 (also in docs/PROGRESS.md):
- The full chronicle screen (eras, residents by decade, homes by era, old-timers) is not built.
- The commute's free end pays +3 to any city with employment, which is the spec's range but lifts every mood by
  three. Say if you want 0 at the free end instead.
- The elite land-value band (86) needs water + a park + all three services on one cell.
- Nothing from Phase 7 is committed, and P-7.2 … P-7.5 are waiting in the Claude test queue.
```
