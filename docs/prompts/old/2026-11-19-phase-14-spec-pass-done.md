# CONTINUE PHASE 14 — the spec pass is done; build starts on "Approve phase 13" and "go" (written 2026-11-19)

Paste this into a new session:

---

You are working on **Terra Nova**, a calm browser city-builder in this repo, with the owner in the loop.
Read `AGENTS.md`, then the five most recent entries of `docs/PROGRESS.md`, then `docs/phases/phase-14.md`,
`docs/specs/README.md` and these four specs in full: `saves.md`, `game-modes.md`, `achievements.md`,
`map-editor.md`. Then read `docs/DECISIONS.md` **2026-11-19 — Phase 14 spec pass** and
`docs/reviews/phase-14-spec-pass.md`. There is no `CLAUDE.md` in this repo; `AGENTS.md` is the master
instruction file.

## Where the work stopped

The Phase 14 **spec pass is finished**. No Phase 14 code exists and none was started.

- `saves.md` and `game-modes.md` were already **approved**; they still are. The stale table in the phase
  file that called `game-modes` a draft has been corrected — the spec file and the index are the authority.
- `achievements.md` and `map-editor.md` were drafts. Both are now **21/21 complete**, written against the
  engine, and **every question is answered**: the owner took the recommended option on all 16 (8 map
  editor, 7 achievements, 1 for the Classic/Tough ending), recorded in `docs/DECISIONS.md` and
  `docs/phases/phase-14.md` with the locked 5-line plan.
- Two spec problems the owner raised are fixed: the **map file sizes** were overstated four to six times
  (a cell is 5 bytes on disk, so the arrays are 80 KB / 320 KB / 720 KB and a `.map` about
  0.1 / 0.4 / 0.9 MB, with the 1 / 3 / 6 MB caps kept as ceilings), and **`saves.md` §10 now stores the
  city's own ground** (heights, types, water, plus `customMap` for a player-made map) instead of only the
  seed, which had been silently losing every terraforming stroke.

**Two things still gate the build, in this order:**

1. The owner still owes **"Approve phase 13"** after playing Phase 13B. Phase 13 is built and green but
   unreviewed by Claude and uncommitted since Phase 6.
2. After that, the owner's **"go"** for Phase 14 — their "take all recommended" answered the questions; it
   did not start the phase.

Do not write Phase 14 code until both words are in the chat, in that order. If they arrive, re-read the
5-line plan in `docs/phases/phase-14.md`, confirm it, and build.

## Spec status to check first (the stop rule)

| Spec | Status in the file | Blocks the build? |
| --- | --- | --- |
| [`saves.md`](../specs/saves.md) | **approved**, tested for the Phase 0 slice; §10/§12/§17 gained the terrain note | no |
| [`game-modes.md`](../specs/game-modes.md) | **approved 2026-11-19**, tested for Phase 12; the modes half is this phase | no |
| [`achievements.md`](../specs/achievements.md) | **draft, 21/21, all 7 questions answered** — needs the owner's approval line | only that line |
| [`map-editor.md`](../specs/map-editor.md) | **draft, 21/21, all 8 questions answered** — needs the owner's approval line | only that line |

If either draft is still marked draft when "go" arrives, ask the owner for the approval line in one
sentence; do not re-derive the spec.

**Eleven numbers are still PROPOSED** and are listed at the end of each draft's Open questions (and in a
short table in `docs/phases/phase-14.md`), ready for one-line sign-off: Hour Planner's one-minute counter,
Debt Free counting early payoffs only, the 5-second popup; the 128-cell default map, resize keeping the
middle, cut cells not being undoable, the 100-step undo, map edits affecting only new cities, no
`startBonus` on custom maps, custom maps counting for badges, and the four map sources. Do not ask them
again as new questions — they are written and waiting for a yes with the spec.

## What Phase 14 must build (plain language)

1. **Saves that actually work.** Today a pause-menu "Save" is only a toast and nothing builds a live world
   from a `SaveData`. Build that, and store the city's ground in the save, with a version bump and a
   migration that regenerates ground for a save that only has `{seed}`. Save version is **23** today;
   tests must read `CURRENT_SAVE_VERSION`, never a literal.
2. **The Album.** IndexedDB with several cities, cards (thumbnail, name, mode, map, residents, money, day,
   last saved), Play / Rename / Duplicate / Export / Delete, a storage meter, Continue and Load Game on the
   title screen and Load in the pause menu no longer placeholders.
3. **Autosave and the safety net.** Every real minute and on tab close, last 3 kept, Ctrl+S, "saved just
   now", an unsaved-changes prompt on leaving, two tabs with the second read-only, thumbnails at 256×160.
4. **Export and import.** A `.city` file, import with a new id on a duplicate, `tooNew` and `badFile`, and a
   fixture for every released save version loaded through its migrations.
5. **Modes finished end to end.** Tough's tuning in data (already ×1.25 costs/upkeep, +2 interest, random
   disasters), the new ending — approval below **35 %** on a month's last day for **12 months** in Classic
   or **6** in Tough, with its takeover screen — and Sandbox's rules kept as they are.
6. **Achievements and the profile.** Profile v1 → v2 (keep stars, clears, daily, streak; add `stats` and
   `achievements`), `src/data/achievements.json` with **14** badges (Survivor deferred), one evaluation pass
   on the day tick / save / scenario end, the popup (silent, `soundKey` ready), the feed post and the Profile
   screen with ranks 0 / 5 / 10 / 13. Many Pens targets **3 styles**; Car-free **40 % at 20,000**.
7. **The map editor.** Its own screen on the existing terrain engine: ground types *are* the resources,
   border road/water links, a start cell, a clamped start-money field, the checklist, test play, a `.map`
   file, a 50-map library, a one-minute draft, city → map conversion, and the wizard's **Custom** section.
   A city on a custom map carries its ground inside its save.

## Open items carried in (also in `docs/PROGRESS.md`)

- **Nothing since Phase 6 is committed.** The owner says "yes" per commit; a commit series is the first
  thing they may want, before or after Phase 14.
- **Hiring the district manager** (6,000 residents) is unit-tested only — no browser case hires one. A
  developer-panel shortcut to set population would make it testable.
- **Moved to 13C, not promised by any card:** surface colour choice, decor row/scatter/copy/eyedropper/size,
  stored decor rotation, the circle and line surface tools, the full 139-item decor library, post-MVP
  catalogue cards.
- **Landmark art** is code-drawn (`landmarkMesh.ts`); the five approved `us-*` landmark models exist unused —
  a review question in `docs/reviews/p-13.3-catalogue-for-claude-review.md`.
- **The other session's water / treatment art batch is carried, and it is no longer uncommitted.** Its four
  models (`src/models/american/{clearwellWaterworks,headwallOutfall,lagoonPonds,neighbourhoodTreatment}.ts`) and
  their `cardModels.json` rows (`waterworks`, `sewageOutfall`, `smallTreatment`, `treatmentPonds`) are committed
  — models in `263f0e0`, rows and regenerated thumbnails in `31c903e`, assets recorded in `ceb245c` — so the tree
  is clean apart from docs. Outstanding: **none of those four cards has been played in-game**; they need flat or
  river ground, so only unit tests, the preview sheet and the baked thumbnails have seen them.
- **The recorded baseline browser failures stand** (`p36-hunt` ×2, the Phase 3 "is finished" toast,
  `phase6.spec.ts:540`). The whole browser suite has not been re-run since Phase 12; run it before calling
  any phase done.
- **Phase 13 is unreviewed by Claude.** Claude's review of the 13 / 13B diff is still outstanding.

## Finishing steps for the session

- Tests for every rule, variant and lifecycle transition each spec names, plus a browser case at 1440 px and
  375 px with an empty console.
- `npm run lint`, `npx tsc -b`, `npx vitest run`, `npm run build`, and the phase's browser case with
  `--workers=1`.
- The reference comparison: `docs/standards/REFERENCE_COMPARISON.md` → `docs/reviews/phase-14-vs-reference.md`.
- A `docs/reviews/<piece>-for-claude-review.md` note per piece, a `CLAUDE_TEST_QUEUE.md` row per piece, an
  "unreviewed by Claude" mark in `docs/PROGRESS.md`, and the phase file ticked.
- One **"Phase 14 done"** report; `docs/specs/README.md` statuses moved to built/tested; this file copied to
  `docs/prompts/old/` before it is rewritten for Phase 15.
- **Never commit or push** until the owner says "yes" for that commit.
