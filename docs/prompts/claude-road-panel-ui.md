# Hand-off prompt — build the road panel in the terrain panel's style

Paste the block below into a new **Claude (Sonnet)** session. Do not paste it into a
non-Claude model: Phase 2 is Claude-only (AGENTS.md, CLAUDE-ONLY PHASES), and this work is
inside Phase 2 step 2.1's UI.

Written 2026-11-14 by Freebuff (prep only, no code written).

---

You are working on **Phase 2, roads** of our browser city-builder (`citybuilder`), as a
Claude model — this phase is Claude-only, so you are the one who builds it. This session
has **one job: make the road panel (key `T`) use the same tile layout as the terrain panel
(key `\`)**, so the two panels feel like one game. Do not build curves, junctions, bridges
or surfaces; those are steps 2.2–2.5.

**Read first, and only these:**

1. `AGENTS.md` (rules, Claude-only phases, no commits without the owner's OK).
2. `docs/reviews/road-panel-ui-prep.md` — the whole brief: measured side-by-side of the two
   panels, the target layout + ASCII sketch, the 12 icon descriptions, the settings-row
   slots, tooltip/live-strip contents, the acceptance checklist, and a 5-step plan
   (section 12). Follow it; it was written so you do not have to re-derive the design.
3. `docs/specs/roads.md` — aspect 5 (Controls & UI) only, including the new PROPOSED lines.
4. `src/ui/RoadPanel.tsx`, `src/ui/TerrainPanel.tsx` (copy the terrain tile markup/classes),
   the `.terrain-*` and `.road-*` blocks in `src/styles.css`, and `src/data/roads.json`.
5. `docs/reviews/phase-2-step-2.1-bug-hunt.md` — only **P2-B-12** (capacity never shown) and
   **P2-B-13** (Sandbox hides the price). Both are closed by this work.
6. `docs/phases/phase-2.md` (step table) and `docs/prompts/NEXT_SESSION_PROMPT.md` (where we
   are).

**Decisions already made** (2026-11-14, recorded in the review file section 13, the spec
aspect 5 and `docs/DECISIONS.md`; they are Freebuff's recommended answers applied on the
owner's instruction, so if the owner contradicts one, follow the owner and say so):

- Each tile shows a **short name** per type (`road.short.<id>`); the approved full name goes
  in the tooltip and stays everywhere else.
- Every tile shows its **price** (`road.tile.price` = "{cost} / tile"); in Sandbox the price
  stays and a small "Free" tag (`road.panel.freeShort`) appears. A road tile is therefore
  ≈ 62 px tall at 100 % (terrain tile 46 px + one 0.72rem line) — that is intended.
- Capacity reads **"{n} veh/h"** (`road.panel.capacity`). The numbers already exist in
  `roads.json`; nothing new is needed for them.
- One icon per type, **generated from data** (`widthCells`, `lanes`, `oneWay`, `color`, and
  a new optional `icon` object for median / sidewalk / bays / trees / ramp). No letters, no
  numbers, no real-world signs or shields.
- Group headings inside the Streets tab only: Two-way / One-way / People only.
- The settings row under the tiles is styled like the terrain settings row and stays empty
  in this session (step 2.2 puts the shape buttons and level stepper in it, 2.5 the surface
  picker).

**Work it as the 5 steps in section 12 of the review file**, in order, keeping the game
playable after each: (A) data + i18n keys and their tests, (B) `RoadGlyph` component and
its unit tests, (C) panel markup (tiles, headings, tooltip, live strip on hover/arm),
(D) the `.road-*` styles and the 375 px tab wrap, (E) lint, typecheck, unit tests, e2e.

**Rules that do not bend:**

- Keep these test ids working untouched: `tool-panel`, `panel-close`, `road-card-<id>`,
  `road-tab-<tab>`, `road-live`. `tests/e2e/phase2.spec.ts` lines 60–65 must pass without
  edits if you can manage it; if a test must change, change it in the same commit-worthy
  group and say why.
- Do not edit `.terrain-*` CSS rules; the shared tile classes mean the terrain panel must be
  re-checked after step D and still look identical.
- English only; every string an i18n key with our own wording; no copying of any game's
  names, art, icons, styling or text.
- Run `npm run lint`, `npm run typecheck`, `npm test` and `E2E_PORT=<free port> npm run
  test:e2e`, and check the panel at 1440 × 900 and 375 × 720 (measured boxes and font
  sizes, not just a look) before saying it is done.
- **No `git commit`, push, amend, merge or tag** until the owner confirms in chat, each
  time. Leave step 2.1's other uncommitted work alone otherwise.
- Keep the diff to this job: no refactoring of TerrainPanel, no new dependencies.

**Acceptance:** the 13 lines in section 10 of `docs/reviews/road-panel-ui-prep.md`, ticked
or explained one by one.

**When finished:** update `docs/PROGRESS.md` (close P2-B-12 and P2-B-13, note the panel
change), add or amend the `docs/DECISIONS.md` entry if the owner changed any answer, mark
the spec status honestly (`roads.md` aspect 5 items are built and tested, phase status
stays as `docs/phases/phase-2.md` shows), rewrite
`docs/prompts/NEXT_SESSION_PROMPT.md` as "continue Phase 2, step 2.2", and give the owner a
short report: what changed, the acceptance checklist, and anything left open.
