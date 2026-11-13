# Decisions

Important choices and why, newest first. Plain language.

## 2026-11-13 — Owner answers to the first 10 open questions

| Topic | Decision |
| --- | --- |
| Game modes | Sandbox / Classic / Tough / Scenarios ("Career" in older documents = Classic) |
| Loans | 3 sizes, up to 3 active loans, credit rating AAA–D, city bonds later |
| Taxes | 0–30 % per zone; residents get angry above 14 % |
| Roads | Road table approved as starting values |
| Terrain | 8 m cells, cost 1 per m³ moved, heights 400 m / −60 m, hills unlock at 500 residents |
| Zone densities | Low / medium / high for every zone type |
| First content | Styles: Garden City, Lankan Fort Town, Tropical Coast. Maps: Green Valley, Tea Slopes, Coral Bay, Twin Lakes |
| Starting money | Classic 100,000; Tough 50,000; Sandbox unlimited |
| v1 scope | Deathcare, tourism, trams, rail, harbour, airport stay in v1. Outbreak mode moves to after v1 |
| Refunds | 100 % same day, 50 % later, 0 % for grown buildings |

**Why:** these choices fix the data shapes (loans, zones, modes) and the first content, so Phase 0–2 can start without guessing. Specs stay draft until each is signed off.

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
