# Phase 14 spec pass — what the engine says about the three drafts (2026-11-19)

Docs only; no code was written. This note is for the owner's answers and for Claude's review of the
spec text. It lists every place where the draft specs did not match the code, and what was done.

## 1. Status check (the stop rule)

| Spec | File header | `docs/specs/README.md` | Verdict |
| --- | --- | --- | --- |
| saves | approved 2026-11-13 | approved, tested Phase 0 slice | may build |
| game-modes | approved 2026-11-19, built & tested Phase 12 | approved, tested Phase 12 | may build |
| achievements | draft | draft | **blocked** |
| map-editor | draft | draft | **blocked** |

`docs/phases/phase-14.md` carried a stale table saying `game-modes: draft`. The spec file and the index
are the authority (and the index is the stated authority in `docs/specs/README.md`); both say approved.
Corrected in the phase file. Nothing else in the phase file had to change for this.

## 2. Achievements — spec vs engine

| Spec claim | Engine fact | Action |
| --- | --- | --- |
| Many Pens: districts in 7 styles | `styles.json` holds **4** styles; the ten later ones are Phase 15 art and absent | REVIEW + PROPOSED target 3; owner question |
| Car-free: transit share ≥ 60 % | `traffic.ts` clamps bus share to **0.5** (`Math.min(0.5, bus.share)`) | REVIEW + PROPOSED 40 %; owner question |
| Survivor: 5 outbreak nights | outbreak mode is out of the MVP (existing REVIEW 2026-11-17) | kept deferred; 14 badges in the MVP |
| Profile: rank, minutes played, best population, styles used | `profile.ts` v1 holds campaigns, challenges, daily only | spec now defines a `stats` block and profile v2 (additive) |
| Debt Free: repay 3 loans early | `payOffLoan` exists with an early-payoff fee; nothing counts repayments | spec adds a counter, PROPOSED |
| Profile saved separately from cities | true today (`terranova.profile.v1` in localStorage) | spec keeps it, sets `version: 2` |
| Badge popup with sound | no audio system until Phase 15 | spec: silent now, `soundKey` in data |

## 3. Map editor — spec vs engine

| Spec claim | Engine fact | Action |
| --- | --- | --- |
| "Resource painter (ore, oil, farmland, forest)" | resources are **terrain types** (`trade.json → resources`); the ground painter already paints them | spec says so plainly; owner question 2 |
| Terrain tools, free | `TerrainEditor` + `terrainTools` exist with brushes, previews, 100-step undo | reused as-is |
| Edge connection points | `world.edgeConnections` + `cityLink.ts` read the road edge; `maps.json` stores fractions | editor paints border cells; at least one road link |
| Start conditions (start money/year) | `maps.json` has `startHint`, `startBonus`, no start money; `startMoneyWithBonus` reads mode + bonus | spec adds a clamped start-money field; no start year (the wizard owns it) |
| Size choice 128/256/384 | `maps.json → sizes`; generation refuses a size a map does not list | kept |
| Export `.map`, import to the map list | `generateWorldData` requires a `maps.json` entry; there is no library | spec adds a stored-array path, a library, and the custom map inside the city save |
| A city on a custom map | saves store `world: { seed }` only | spec: `world.customMap` inside the save |
| File caps 1 / 3 / 6 MB | raw arrays: 0.6 / 1.9 / 4.3 MB | PROPOSED keep; owner question 5 |
| Undo 100 steps | `terrain.json` already carries the cap | kept |

## 4. Saves and modes — gaps found while reading (no spec change; for the build)

- **No world is ever built from a `SaveData`.** The album piece needs `worldFromSave(save)` before any
  card can be played; the pause menu's save is a toast today.
- **Terrain is not in the save** (`world: { seed }`). A loaded city would lose every terraforming stroke.
  Fix inside the saves piece: store heights/types/water compressed, keep `CURRENT_SAVE_VERSION` as the
  only version literal in tests. Compression should keep a 384² city under the approved 3 MB.
- **`modes.json → failureMonths` (12 / 6) is never read.** The approved failure ladder in
  `game-modes.md` §19 has no screen and no trigger number; one new number (the approval level) needs
  the owner's answer.
- **Tough is otherwise complete in data**: ×1.25 build cost, ×1.25 upkeep, +2 interest, random disasters
  on. Weather strength is Phase 15 and is not part of this phase.
- **No IndexedDB at all**; the album, the map library and the editor draft share one database, which is
  the simplest way to respect Safari's quota.

## 5. The owner's answers (2026-11-19)

All 16 answered with the recommended option ("take all recommended"): 8 map-editor, 7 achievements, 1 for
the Classic/Tough ending. Both REVIEW impossibilities are settled the recommended way — Many Pens targets
**3 styles**, Car-free **40 % at 20,000 people** — and the Classic/Tough city now ends at **approval below
35 % for 12 / 6 months**. The full table is in `docs/DECISIONS.md` and `docs/phases/phase-14.md`.

Two follow-up corrections were made in the specs at the owner's request:

- **`map-editor.md` file sizes** were four to six times too large. One cell is 5 bytes on disk (height 2,
  type 1, water 2): **80 KB / 320 KB / 720 KB** raw, about **0.1 / 0.4 / 0.9 MB** as a `.map`. The editor's
  1.3 MB figure is memory (32-bit arrays), now labelled as such.
- **`saves.md` §10** now states that `world` stores the city's **heights, types and water** (and
  `customMap` for a player-made map), not only the seed — with the v23 → next-version migration, the 3 MB
  budget and a ground round-trip test in §17.

## 6. Not done in this pass

- No spec is marked approved; both drafts keep their status until the owner writes the approval line.
- No code, no tests, no phase status change (Phase 14 has not started), nothing committed.
