# Phase 16 — Release

Status: **specs approved 2026-11-21 (all 25 recommendations); P-16.1…P-16.5 built, P-16.6 in progress** · Plan source:
*Agent Build Spec — Original City Builder.md* section 11

**Goal:** Performance pass, PWA, crash reporting, privacy pages, credits.

## Specs used in this phase

Every spec below must be **approved** before building starts and **tested** before this phase is done.

| Spec | Status | Note |
| --- | --- | --- |
| [performance](../specs/performance.md) | approved · **tested (Phase 16)** | Six REVIEW rows from the spec pass; P-16.1 replaced the arithmetic harness with a real 3,000-building city and set the budgets from measured reality |
| [pwa-release](../specs/pwa-release.md) | approved · **built 2026-11-21, tested except hosting** | All 25 answers recorded in §18; manifest, worker, offline, update, rollback, crash buffer and About built and driven in a real browser |

The spec pass is `docs/reviews/phase-16-spec-pass.md` (engine facts, REVIEW gaps, 25 numbered questions with
recommendations); the owner took all 25 recommendations on 2026-11-21 and `pwa-release` is approved. The pieces are
built and each has its own review note (below).

## Plan (5 lines)

1. **Performance pass** — a real deterministic 3,000-building city, tick and frame measurements at 256 and 384,
   the tourism tab and walk/drive frame costs (never measured in Phase 15), the budgets in `perf-budgets.json`
   enforced by a test, and a small memory watchdog.
2. **PWA shell** — manifest, our own icons, a hand-written service worker precaching the build, install button on
   the title screen, offline play, the update toast that saves before it reloads, the rollback rule and Reset.
3. **Crash reporting** — an error boundary and startup handlers, Sentry (lazy, no personal data) when the owner's
   key exists, a local 20-error buffer and "Copy error details" in About.
4. **Legal and credits** — About, Privacy and Terms screens in plain language for the owner to correct, the asset
   and library credits from `ASSETS.md`, the release checklist in `docs/reviews/phase-16-release-checklist.md`.
5. **Close the MVP** — reference comparison (`docs/reviews/phase-16-vs-reference.md`), the release checklist all
   ticked, the hosted build played by the owner, the "Phase 16 done" report and the next prompt (post-MVP languages).

## Pieces (each gets its own tests, play-test loop, review note, queue row and tick)

| # | Piece | Status |
| --- | --- | --- |
| P-16.1 | Performance measurement city and budgets | **done 2026-11-21** — `docs/reviews/phase-16-perf-for-claude-review.md` |
| P-16.2 | PWA shell: manifest, icons, service worker, offline, install | **done 2026-11-21** — `docs/reviews/phase-16-pwa-for-claude-review.md` |
| P-16.3 | Update flow, rollback and Reset | **done 2026-11-21**, driven live (toast → reload on the new build; poisoned marker → clean reload) |
| P-16.4 | Crash reporting and the error boundary | **done 2026-11-21** — Sentry waits for a DSN, the local buffer works now |
| P-16.5 | About, Privacy, Terms and credits | **done 2026-11-21** — owner to correct the privacy and terms wording |
| P-16.6 | Hosting, release checklist, reference comparison | **preview hosted 2026-11-21** at https://terra-nova-qp3de9-preview.freebuff.site; checklist and comparison written; production + owner play open (`docs/reviews/phase-16-hosting.md`) |

## Done when

- `pwa-release` is **approved**, then both specs are marked **tested** in [`/docs/specs/README.md`](../specs/README.md).
- Every validation rule, variant row and lifecycle transition in those specs has a passing test.
- The release checklist (`docs/reviews/phase-16-release-checklist.md`) is all ticked and the build is live at a URL.
- Owner has played the hosted build and approved the phase.

## Carried in from Phase 15 (do not lose)

- Frame cost of the Tourism tab and of walk/drive in a 3,000-building city: **never measured** — P-16.1.
- Walk/drive: cells under a bridge count as the deck; no tyre sounds, LODs or gamepad; the stuck teleport uses the
  nearest street cell.
- Tourism: rail/harbour/airport access waits for Phase 11B; hotel capacity is beds and staff (owner to confirm);
  tourism income is not on the budget chart's tooltip.
- Weather: Tough × 1.25 strength, forced scenario weather, the season sun height and ploughed roads are in the data
  but not read.
- Crash reporting has been required by `AGENTS.md` since Phase 4 and does not exist — P-16.4.
