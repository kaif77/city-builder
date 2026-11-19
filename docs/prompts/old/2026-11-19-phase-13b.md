# PHASE 13B — the building catalogue, and decoration & surfaces (written 2026-11-19, after Phase 13's styles + districts were built)

Paste this into a new session:

---

You are working on **Terra Nova**, a calm browser city-builder in this repo, with the owner in the loop.
Read `AGENTS.md`, then `CLAUDE.md`, then the five most recent entries of `docs/PROGRESS.md`, then
`docs/phases/phase-13.md` and this whole message before you touch code.

## Where we are

**Phase 13 is half built.** The styles and districts pieces (P-13.1, P-13.2) shipped on 2026-11-19 and are
green: 1,598 unit tests, lint, tsc, build, and two browser cases at 1440 px and 375 px. The owner approved
`districts.md`, `building-catalog.md` and `decoration-surfaces.md` **as written** on 2026-11-19, so all four
specs in this phase are approved and **no new approval is needed to build what they describe**.

What is left is **Phase 13B**, two pieces:

- **P-13.3 Building catalogue** — `docs/specs/building-catalog.md`: the search panel (`/`), the "New"
  badge, the variant rows, and the **five landmark cards with their city-wide bonuses**. The 40 MVP
  buildings already exist; do **not** add new 3D models (each needs its own owner-approved preview sheet).
- **P-13.4 Decoration & surfaces** — `docs/specs/decoration-surfaces.md`: the ~35-item starter decor set
  (about 4 a tab) plus 8 surface materials, the yard decor tabs, decor snapped to the tile grid, the
  +0.5 / 32 m / cap +5 land-value bonus, and a surface brush with brush + rectangle + fill.

Also still owed from Phase 13 (do these first, they are small):
1. **The district manager** — designed in `districts.md` §2 (6,000 residents, 2 % fee), `built: false` in
   `src/data/districts.json → manager`.
2. **The three district-policy effects** — `highRiseBan`, `neighbourhoodWatch`, `nightShopHours` are
   `built: false` in `src/data/policies.json`; their rows already show in the district card. Give each its
   real hook (land value, crime, shop income) or leave it out — but do not ship a row that promises
   something the map does not do.
3. **District map labels** — names float on the map in the reference; ours only lists them in the panel.
   `districts.md` §5/§12 mention it. Pick it up if the catalogue work finishes cleanly.

## Before you build — the stop rule

**Do not write code until the owner has approved the plan you send back.** Read the two specs against the
code, then send **one numbered list** of every question, one answer needed per number, with your
recommendation first (`Recommended:`). If the specs truly leave nothing open, say so and ask for
"Approve phase 13B" instead. Then wait.

`AGENTS.md` also says: **never commit or push** unless the owner says "yes" per commit.

## Scope, and the honest answer about size

Four pieces in one session was not realistic in Phase 13 and it is not realistic here either. Say plainly,
in plain words, how far you can get and what would move to **13C** (likely: the full decor library, the
surface line/circle brushes, catalogue badges for buildings nobody has yet). Then build without stopping.

## Non-negotiables (from AGENTS.md)

- Money is **Coins ◉**; every number lives in a data file under `src/data/`; every player-facing string is
  an i18n key in `src/i18n/locales/en.json` — `src/i18n/noLiteralText.test.ts` fails the build on literal
  JSX text, and note that it also trips on a stray `>` … `<` in a `.tsx` expression.
- Pure engine functions, state in the world, one undo step per player action, and saves that survive a
  version bump (bump `saves.json → currentVersion`, add the migration, keep old saves loadable — the
  version is **22** today, and tests that hard-code it must read `CURRENT_SAVE_VERSION`).
- Nothing may throw on screen; a refusal is a badge/toast with its own key.
- Check `/docs/phases/phase-13.md` for the full per-piece definition of done: tests for every rule and
  variant, a play-test at 1440 px and 375 px with an empty console, `npm run lint`, `npx tsc -b`,
  `npx vitest run`, `npm run build`, a browser case with `--workers=1`, a
  `docs/reviews/<piece>-for-claude-review.md` note, a `CLAUDE_TEST_QUEUE.md` row, and "unreviewed by
  Claude" in `PROGRESS.md`.

## Useful starting points

- `src/engine/districts.ts`, `src/engine/styles.ts`, `src/engine/heritage.ts` — the shape a new engine
  piece should follow (data-first, refusal keys, save block, busy-free pure functions).
- `src/engine/policies.ts` — where a policy's `built` flag lives, and `toggleDistrictPolicy`.
- `src/engine/landValue.ts` — where the decor bonus plugs in (it already multiplies by `heritageFactorAt`).
- `src/ui/DistrictsPanel.tsx` — the panel to copy for the catalogue and the decor tabs (including its
  phone `max-height`/`overflow-y` rule; the 375 px play-test caught an unreachable panel once already).
- `src/engine/preview.ts` — the brush tool to copy for the surface brush (`DISTRICT_TOOL` is the newest
  example); `src/render/districtMesh.ts` for a code-drawn overlay.
- `tests/e2e/phase13.spec.ts` — the two-viewport browser case to copy.

## Finish with

ONE report headed **"Phase 13B done"**: what shipped, what moved to 13C and why, every check you ran with
its real result, everything you assumed and want confirmed, and the open issues. Mark the specs tested in
`docs/specs/README.md`, write `docs/reviews/phase-13b-vs-reference.md`, tick `docs/phases/phase-13.md`,
and copy this prompt to `docs/prompts/old/` before rewriting `NEXT_SESSION_PROMPT.md` for the next phase.
Then list the suggested commits and wait for a "yes" per commit.
