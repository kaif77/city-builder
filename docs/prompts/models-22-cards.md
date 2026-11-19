# Finish the 22 box-shaped cards, and the 5–8 missing industry looks (written 2026-11-19)

Paste this into a new session:

---

You are working on **Terra Nova**, a calm browser city-builder in this repo, with the owner in the loop.
Read `AGENTS.md`, then `CLAUDE.md`, then the five most recent entries of `docs/PROGRESS.md`, then
`docs/reviews/2026-11-19-sandbox-all-cards-and-utility-coverage.md` (section 2 is your task list) and
`docs/specs/building-catalog.md` (section 19 and the model rules near line 60–80). Then answer with a 5-line plan
and wait for the owner's "go".

## The job

Replace the placeholder **boxes** with original, approved-quality models, in the same style as the 40 American
Hometown models in `src/models/american/` (built in code with `src/models/kit.ts`; read two of them first, for
example `engineHouse.ts` and `sewagePlant.ts`).

The 22 cards that still draw plain boxes (`src/render/serviceMesh.ts`, `src/render/utilityMesh.ts`):

| Group | Cards |
| --- | --- |
| Education | library, university |
| Health | hospital |
| Police / Fire | police HQ, fire HQ |
| Death care | cemetery, crematorium |
| Parks | carousel, petting farm, seasonal market (tree and field stay simple on purpose) |
| Power | solar farm, coal plant, hydro dam, substation |
| Water | artesian well, water intake, waterworks |
| Sewage | sewage outfall, small treatment plant, treatment ponds |
| Garbage | recycling centre, incinerator |

Second part, if time allows: **industry cards that share one look.** Five cards use the Machine Shop (workshop, farm
fields, forestry plot, ore mine, oil well) and seven use the Freight Warehouse (factory, food plant, sawmill, steel
works, refinery, general factory, large plant). Give the ore mine, oil well, forestry plot, farm fields, sawmill,
refinery and steel works their own silhouette first.

## Rules (from AGENTS.md; do not skip)

- **Originality:** your own shapes, names and colours. Do not copy any game's art, sprites or layout.
- **Approval first:** each new model needs the owner's approval of a preview sheet before it is wired in. Build
  models in batches of about four, open `/model-preview.html`, post the sheet, and wait for "approve" per batch. Add
  approved models to `src/data/americanModels.json` with `approved: <date>`.
- **Budget:** at most 5,000 triangles each (15,000 for landmarks). Flat-colour bake works today, so choose clear
  colours; textures arrive with the Phase 13 atlas.
- **Wiring:** add each card to `src/data/cardModels.json` (the card → model map), and keep the box as fallback.
  Models only scale down to fit the card's footprint, so build them at the card's own size in
  `src/data/services.json`, `power.json`, `water.json`, `sewage.json` and `garbage.json`.
- **Thumbnails:** regenerate with `node scripts/gen-thumbs.mjs`; check the card pictures in the Services, Parks and
  Utilities panels.
- **Record:** every asset in `docs/ASSETS.md`; choices in `docs/DECISIONS.md`; a row in
  `docs/reviews/CLAUDE_TEST_QUEUE.md`; update `docs/PROGRESS.md`.
- **Tests:** extend `src/models/american/models.test.ts` and `src/render/cardModel.test.ts` (every mapped model exists
  and is approved; the mesh stays inside its footprint).
- **Play it:** place every new card in Sandbox beside a street, skip days (Ctrl+Shift+D) so construction finishes,
  look from the normal camera and from the closest zoom, and fix what looks wrong. No console errors.
- Never `git commit` or `git push`; the owner says "yes" for each commit.

## Finish

Report: per-model status (approved / waiting), the cards still on boxes, lint + `tsc -b` + `vitest` + browser
results, and the suggested commits in order (data and code first, docs after).
