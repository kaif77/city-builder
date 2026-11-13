# Decisions

Important choices and why, newest first. Plain language.

## 2026-11-13 — Every feature needs a complete spec before it is built

**Decision:** We added a standard (`/docs/standards/FEATURE_STANDARD.md`) with 21 aspects every feature spec must cover: purpose, rules, blocked cases with exact player messages, edge cases, controls, feedback, effects on other systems, balance, game modes, saved data, undo, performance, platforms, languages and accessibility, error handling, art, tests, sign-off, variants, lifecycle, and combinations. One spec per feature lives in `/docs/specs/` (57 drafted, index in `/docs/specs/README.md`).

**Why:** AI agents fill gaps with guesses. Writing down every type of road, every state a building can be in, and every case the game must refuse (too steep, on water, no money) before coding means fewer bugs, fewer arguments later, and tests that prove each rule works.

**Rules that come with it:**
- A feature is built only after its spec is **approved** by the owner.
- Validation, undo, performance and tests must cover **every variant and every lifecycle transition**, not just the feature in general.
- A phase is done only when all its specs are **tested**.
- Numbers we could not confirm are marked **PROPOSED** and listed as open questions.

**Also decided in this audit:**
- The 17-phase plan from *Agent Build Spec — Original City Builder.md* is used for phase numbers (it supersedes the Build Guide's 14 phases).
- Game modes are named Sandbox / Classic / Tough / Scenarios (Classic replaces "Career"). Pending owner confirmation.
- `AGENTS.md` was created from the Build Guide's Master instructions, with the spec rule appended.
- Research screenshots of the reference game are git-ignored and must never be published.
