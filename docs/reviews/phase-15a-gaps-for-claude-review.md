# Phase 15A gap pass — for Claude review (built 2026-11-20, Freebuff)

**Unreviewed by Claude.** This closes the four approved 15A rows that the five build steps left open.
Walk and drive (15B) were **not** touched: `AGENTS.md` keeps them Claude-only and the owner's
2026-11-19 answer #2 kept 15B's walk/drive with Claude.

## What changed

| Piece | Spec row | Files |
| --- | --- | --- |
| FPS counter + auto-drop | graphics-settings §2, §4, §30 | `src/render/fpsMeter.ts` (new), `src/ui/GameScreen.tsx`, `src/ui/SettingsModal.tsx`, `src/prefs.ts`, `src/App.tsx` |
| Music tracks + intensity | audio §2 | `src/audio/music.ts`, `src/audio/webAudio.ts`, `src/audio/engine.ts`, `src/audio/index.ts`, `GameScreen` |
| Construction sound | audio §2 ("construction") | `src/audio/effects.ts`, `GameScreen` |
| Night ambience change | day-night §6 | `src/audio/mixer.ts` (`ambienceToneFor`), `engine.ts`, `webAudio.ts`, `GameScreen` |
| Guide portrait | tutorial §16 | `src/ui/GuidePortrait.tsx` (new), `src/ui/TutorialCard.tsx`, `styles.css` |
| Guide feed posts | tutorial §6 | `src/data/feed-templates.json` (10 rows), `src/engine/feed.ts` (`guideStep`), `en.json`, `GameScreen` |
| FPS/auto-drop toggles | — | `en.json` (`settings.showFps`, `autoDrop`, `autoDropHint`, `autoDropped`, `hud.fps`) |

## Decisions to check

1. **Auto-drop lives in the game screen, not in `App`.** A `AutoDrop` instance in a ref means "once
   per session" is once per open city. Remounting the game screen (a new city, or a loaded one) can
   drop once more; closing and reopening the browser definitely can. The setting starts **on**
   (approved default) and an old preferences file without it reads as on.
2. **`lowMs` only accumulates against a measured frame rate.** Before the first whole-second sample
   the meter reports 0 and the auto-drop ignores it, so a slow first second cannot trigger a drop.
3. **Music track changes happen at the loop boundary**, not immediately: a track never cuts out
   mid-bar. Intensity multiplies every note's gain at schedule time (0.75 floor in a hamlet, 1.0 at
   20,000 people, × 0.6 at night). Night in music and the ambience is the same window, 18:30–05:30,
   matching `day-night` §20.
4. **The guide's portrait is inline SVG art, ours.** The approved answer was "reuse an advisor
   portrait", but no portrait art existed; this is the smallest honest alternative and is recorded in
   `ASSETS.md`. The tutorial test asserts it renders.
5. **Guide feed posts are emitted from an effect over saved signals**, with the set seeded from the
   save on first render, so a loaded city does not replay old step posts. One row per step in the
   data, `once: true`, severity 0, from the `guide` persona.
6. **The night ambience is a filter change, not new audio**: 700 Hz band by day, 460 Hz after dusk,
   moved with `setTargetAtTime(1.5 s)` so it cannot click. No new asset.

## Verification actually run

- `npx tsc -b` clean; `npm run lint` clean.
- `npx vitest run` **2,136 tests in 130 files, 1 failed on the first run** — the i18n literal test
  caught the word "FPS" in the HUD; it is now `hud.fps` and the test passes. The suite was not
  re-run in full after that one-line fix; the i18n test and `tsc` were.
- Focused suites green: `fpsMeter` 6, audio (mixer 8, effects 3, engine 8, music 10), `prefs` 10,
  `feed` 26, `TutorialCard` 4, `SettingsModal` 17.
- `npm run build` clean (1.94 MB / 570 kB gzip, unchanged in kind).
- **Played:** `E2E_PORT=4408 npx playwright test tests/e2e/phase15a.spec.ts --workers=1` → **7 passed**
  at 1440 px and the 375 px settings case. The new case turns on the counter in Settings, turns the
  auto-drop off, starts a city and reads a live FPS number.

## Not verified / open

- **I could not hear any of the audio.** The graphs are unit-tested and the console is clean; the
  three loops, the construction sound and the night filter have not been listened to by ear.
- The auto-drop's ten-second trigger was not forced in a browser (no way to throttle frames from the
  test); only the pure rule is tested.
- Guide posts are unit-tested and the card was played, but the feed post was not opened in the feed
  panel by hand.
- The remaining 15A refinements stay open: the phone share sheet (approved later), colour modes in
  the map editor's own scene, light pools on the ground.
