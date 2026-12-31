# Smoke haze (trial): for review

Built 2026-12-30 by Claude Opus 5.6, unreviewed. Spec: `docs/specs/pollution.md` §6. Choices: top of `docs/DECISIONS.md`.

**Files:** `src/render/smokeHaze.ts` (the haze), `src/render/cityMotion.ts` (long puffs), numbers in `src/data/pollution.json` `haze` and `src/data/motion.json` `trails`, `CityScene.tsx`, `prefs.ts`, `App.tsx`, `GameScreen.tsx`, `SettingsModal.tsx`, `en.json`, `vite.config.ts` (`trimOwnShaders`).

**Play:** a town with factories and a coal plant. Look at it by day, at night and in rain; open Map views, Air pollution, then Land value; switch Smoke haze off in Settings; bulldoze the smoke. Again on Low graphics and with Reduce motion.

**Found while playing, repaired**
- The dark brown of the sketch looked like the bare patches of the ground: lighter now.
- 62 % in the Air pollution view hid the wind arrows and the legend's colours: 40 % now.
- The haze stained the sky behind the edge of the map: it fades before the edge.

**Changed the same day (owner's request): clearer drifting wisps**, still 30 % and 40 % at most. `smokeHaze.ts` (`wispShare` and the shader), `pollution.json`; before and after: `docs/reviews/img/smoke-haze-wisps.jpg`. On open land the picture changes about three times as much in four seconds as before. Still soft on dry, brown ground.

**Measured** (before the wisps changed)**:** drawing a picture took the same time with and without it (7 to 8 ms, 1440 x 900, High, a small town, this Mac). In a 3,000-building city it costs under 0.2 ms a picture, about 20 ms when the smoke changes, and the smoke itself 76 to 115 ms to work out if nothing else asked first; big cities ask every 5 seconds only.

**Doubts**
- The owner raised the normal game from 20 % to 30 %: at 20 % it was very soft.
- Homes at the thin edge can be in heavy smoke with little haze over them.
- Long puffs come only from buildings with a chimney; many factory models have none.
- Not measured: a normal laptop, a real phone, a big city's frame rate with haze. Not tested: Safari, Firefox, Edge.
