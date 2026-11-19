# Baseline browser fixes and a Phase 10 play-test (2026-11-19, Freebuff)

Unreviewed by Claude until the weekly review. Four regressions that had been carried as "known baseline"
failures in `phase0.spec.ts` and `phase2.spec.ts` were played, diagnosed and fixed. The baseline list said
seven; only four of the seven lived in these two spec files.

## Play-test first: the Phase 10 additions from the fresh-eyes pass

A Classic city ("Amber Reach", Green Valley, 128 cells, American Hometown) in the running dev server.

**Developer panel — Skip a day.** Ctrl+Shift+D opened the panel. With the clock running, Skip a day moved
Day 1 → Day 2 and the time of day kept ticking normally (11:08 → 12:59 over the wait). With the game paused,
Skip a day moved Day 2 → Day 3 and the clock stayed at 15:41. Exactly one game day each time; the old version
passed `MINUTES_PER_DAY * 1440` as real seconds and jumped about 24 days.

**Fire limit message.** A cottage was placed, grown to built, and 50 fire records were put in the world (the
`fire.maxFires` cap) before the Fire card was armed and the cottage clicked. The result: the toast read "The
city already has as many fires as it can handle.", no alert card appeared, `approvalHitDays` stayed 0 and the
fire count stayed 50. Clearing the fake fires and clicking again started a real fire: alert "Fire! Detached
house is on fire." with Show/Pause/Dismiss, one fire, and the 3-day approval dip. No page errors; the only
console exceptions were the synthetic pointer events' `setPointerCapture` warnings from the test scaffolding.

## The four regressions

1. **Parks category opened a panel called `services`** (`phase0.spec.ts:33` and `:41`). The bottom bar's
   Parks button set `openPanel = 'parks'`, but `ServicesPanel` hard-coded `data-panel="services"`. Fixed by
   giving the panel a `panelId` prop, `parks` or `services`, chosen by the screen.

2. **`M` no longer cycled the road's side treatment** (`phase2.spec.ts:908`). `hotkeys.json` binds both
   `tools.budget` and `road.side` to `m`, and the Budget branch ran before the road block, so the side
   treatment was unreachable by key. Fixed the way `V` already works for the height profile: while a road
   tool is armed, `M` cycles the side treatment; with any other tool it opens the Budget panel.

3. **The phone-width roundabout tap never landed** (`phase2.spec.ts:1504`). Two separate walls were in the
   way at 375 px: the toast banner ("Road built · ◉ 351") was the hit target, and once that was fixed the
   wrapped top bar's demand meter was. Fixed by making toasts click-through except their own action button,
   and by letting the wrapped top bar's read-only parts pass taps to the map while every button, link, input
   and select still takes its own.

4. **The 30 s timeout** in `phase2.spec.ts:152` was not a product bug: it ran at the same time as the unit
   suite and hit the Playwright test timeout. Alone it passes in 5.4 s.

## Checks

- `npm run lint` clean, `npx tsc -b` clean, `npx vitest run` 1,427 tests / 85 files green.
- `npm run build` clean.
- `tests/e2e/phase0.spec.ts` 10 passed (was 8 passed / 2 failed).
- `tests/e2e/phase2.spec.ts` 59 passed / 6 skipped / 1 timeout-under-load (was 58 / 6 / 2 failed); the
  timed-out case passes alone.
- `tests/e2e/phase10.spec.ts` 3 passed (unchanged by these fixes).

## Left open

- The other baseline names were not in these two specs and were not touched: two `p36-hunt` cases, the
  Phase 3 "is finished" toast and `phase6.spec.ts:540` (clinic coverage number).
- The top bar still covers a third of a phone screen. Taps pass through its read-only parts now, but the
  map under it is hidden; a smaller phone HUD is a layout decision for the owner, not a fix inside spec.
