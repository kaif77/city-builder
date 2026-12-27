# CONTINUE PHASE 16 — Release (written 2026-11-21; the spec pass is done, nothing is built)

Paste this into a new session:

---

You are working on **Terra Nova**, a calm browser city-builder in this repo, with the owner in the loop. Any model
may build Phase 16 (it is not Claude-only), but follow the Freebuff hand-off rule in `AGENTS.md` if you are not
Claude.

**Start condition:** the owner must have written **"Approve phase 15"** and answered the Phase 16 questions below.
If "Approve phase 15" is not in the chat, stop and ask before writing code. The **spec questions are already
written**; you do not re-do the spec pass.

Read, in this order: `AGENTS.md`; the Agent Build Spec; `docs/DECISIONS.md` (the new 2026-11-21 Phase 16 entry
first); `docs/PROGRESS.md` (the newest entry); `docs/specs/README.md`; `docs/phases/phase-16.md`;
`docs/reviews/phase-16-spec-pass.md`; `docs/specs/performance.md`; `docs/specs/pwa-release.md`.

**Stop and say so** if `pwa-release` is not marked **approved** in `docs/specs/README.md`. It was completed to 21
aspects on 2026-11-21 but is still a **draft** until the owner answers and signs off. Do not write code for a draft
spec.

## Where the work stands (2026-11-21)

- **Phase 15 is finished and built in full** (15A and 15B, walk and drive by Claude). Walk and drive are still
  **uncommitted** — each commit needs its own "yes".
- **The Phase 16 spec pass is done** (`docs/reviews/phase-16-spec-pass.md`): the draft `pwa-release` is now complete
  at 21/21 against the engine, six REVIEW rows explain what cannot be built as written, and **25 numbered questions
  with recommendations** wait for the owner. `performance.md` got a REVIEW block (its own text untouched).
- **No code was written** for Phase 16. The engine has no service worker, manifest, icons, error handler, crash
  service or analytics today. The build is 3.0 MB / 73 files (574 KB of JS gzipped).
- Last verified before this session: `tsc -b` and eslint clean, **2,289 unit tests in 138 files**, the five 15A/15B
  browser files green.

## What to do first

1. If the owner has not answered the 25 questions yet, print them from `docs/reviews/phase-16-spec-pass.md` (short
   form: the question, the recommended option, the plain reason) and stop. **"All recommended"** is a valid answer.
2. Write the answers into `pwa-release.md` §18 and its **Open questions**, into `performance.md`'s REVIEW block for
   questions 21–25, and into a new `DECISIONS.md` entry. Mark `pwa-release` **approved** in `docs/specs/README.md`.
3. Give the **5-line plan** (it is already in `docs/phases/phase-16.md`) and wait for the owner's **"go"**. That "go"
   covers the whole phase; build every piece in order without stopping, logging any new assumption in DECISIONS
   under "Assumed, owner to confirm".

## The six pieces (from `docs/phases/phase-16.md`)

- **P-16.1 Performance** — a real deterministic 3,000-building city; day tick and frame time at 256 and 384 per the
  `performance.md` §19 device classes; the Tourism tab and walk/drive costs never measured in Phase 15; budgets in
  `perf-budgets.json` enforced by a test; a small memory watchdog. (Questions 21–25.)
- **P-16.2 PWA shell** — manifest, our own icons from the title mark, a hand-written service worker registered only
  in production, everything precached, install button on the title screen, full offline play.
- **P-16.3 Update, rollback, Reset** — waiting-worker toast that saves before it reloads; two-failed-boot rollback;
  `Reset the app` that never touches the album.
- **P-16.4 Crash reporting** — error boundary plus startup handlers, lazy Sentry with no personal data when the
  owner's key exists, a local 20-error buffer and "Copy error details" in About.
- **P-16.5 About, Privacy, Terms, credits** — plain-language pages in i18n keys for the owner to correct; the MIT
  library lines and the `ASSETS.md` groups.
- **P-16.6 Hosting and the release checklist** — the host the owner chose; `docs/reviews/phase-16-release-checklist.md`
  all ticked; the reference comparison `docs/reviews/phase-16-vs-reference.md`.

## Open items carried in (do not lose them)

- **Unreviewed by Claude** (`docs/reviews/CLAUDE_TEST_QUEUE.md`): Phases 13, 14, all of 15A, weather, tourism, tour
  buses, walk and drive.
- **Walk/drive gaps:** cells under a bridge count as the deck; no tyre sounds, LODs or gamepad; the stuck teleport
  uses the nearest street cell. **Tourism gaps:** rail/harbour/airport access waits for 11B; hotel capacity is beds
  and staff (owner to confirm); tourism income is not on the budget chart's tooltip. **Weather gaps:** Tough × 1.25,
  forced scenario weather, season sun height and ploughed roads are in the data but not read.
- **Assumed, owner to confirm** from earlier phases: the Phase 14 PROPOSED numbers signed by "go"; Continue opens
  the album; a Sandbox city never raises the numbers stats; the album thumbnail is a top-down drawing; `ending` /
  `approvalRun` at the top level of the save; a city is taken over at most once; walk/drive's seven assumptions.
- **Recorded baseline browser failures stand** (`p36-hunt` ×2, the Phase 3 "is finished" toast,
  `phase6.spec.ts:540`); the whole browser suite has not been re-run since Phase 12.

## Rules that hold

Every player-facing string is an i18n key with original wording (English only until this phase ends); every number
lives in a data file; tests for every rule, variant row and lifecycle transition; the play-test-fix loop at 1440 px
and 375 px; the reference comparison before the "Phase 16 done" report; **never commit or push** until the owner says
"yes" for that commit; small commits by piece, code and data first.

Finish with the **"Phase 16 done"** report, statuses updated in `docs/specs/README.md`, `PROGRESS.md` and
`DECISIONS.md`, and this file rewritten for what comes next — the post-MVP language pass (Sinhala and Tamil), which
is the first work after Phase 16. Remind the owner: "The prompt for the next session is in
docs/prompts/NEXT_SESSION_PROMPT.md."
