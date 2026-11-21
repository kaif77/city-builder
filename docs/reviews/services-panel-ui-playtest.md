# Services panel UI — play-test and verification note (2026-11-18)

Builder: Freebuff (opencode). Reviewer: pending (REVIEW_PROCESS.md). Status: unreviewed by Claude.

## What changed

The Services menu now looks like the Buildings menu: a wide bar above the toolbar, a baked picture on every
service card, plain glyphs on the six service tabs and the same round help/close buttons. The 27 pictures are
rendered once from the game's own procedural service art by `src/tools/serviceThumbGen.ts` /
`service-thumb-gen.html` and baked into `public/thumbs/` by `scripts/gen-thumbs.mjs`. No game rule, price,
save format or undo behaviour changed.

## Play-test findings and fixes

1. **Wide bar covered the Parks area drag.** After the panel became wide and gained thumbnails, the Phase 6
   area-generator browser case failed with "That area is too small for a park." Probe at 1280x720: the panel
   ran from y=196 to y=635 while the 4x4 drag ended at y=219, so the last part of the drag landed on the panel.
   Fix: while `fillAreaArmed`, the panel gets the `filling` class and the card strip, coverage line and placed
   list are hidden; the header, the Fill an area button and the live line stay. This is the same fold the Road
   panel already uses for the roundabout tool. A new unit case and a browser assertion cover it. Re-ran the
   Phase 6 case: pass.
2. **Full browser suite failures are pre-existing.** With 3 workers: 136 passed, 6 failed. All six reproduce on
   a clean worktree at the same commit (`502cd57`): the two `phase0` cases that expect `data-panel="parks"`
   while the Services panel has always reported `services`, two `p36-hunt` cases (growth population and a toast
   offset at 375 px), one Phase 2 side-treatment case and one Phase 3 "is finished" toast case. The earlier
   load-related timeouts (30 s mouse/wheel caps) disappeared at 3 workers. None touch this UI change.

## Verification

- `npm run lint` clean; `npx tsc -b` clean; `npx vitest run` 1229 passed; `npm run build` clean (via webServer).
- All eight `tests/e2e/panel-ui.spec.ts` cases pass, including the two new Services cases.
- All Phase 6 services browser cases pass, including the area generator.
- New screenshots: `docs/reviews/img/ui-services-panel-1440.png`, `ui-services-panel-375.png`.
