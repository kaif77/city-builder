# Phase 15A step 5 — photo mode, day/night options, reduced motion (for Claude's review)

Built 2026-11-20 by Freebuff, unreviewed by Claude.

## What is here

- `src/data/photo.json` — the five filters (tint, saturation, vignette, grain, blur), the four camera speeds, the
  export scale, the time step and the flash length.
- `src/render/photoFilter.ts` — `applyFilter` (one pixel pass), `filterCss` / `tintLayer` / `vignetteLayer` for the
  live view, `tiltShiftBlur`, `captureScale` and `photoFilename`. Pure except the 2D-canvas blit.
- `src/ui/PhotoMode.tsx` — the panel: filters, camera speed, the time-of-day slider, Save, Leave.
- `src/ui/GameScreen.tsx` — Shift+P enters and leaves, the clock stops, the HUD hides (`data-ui-hidden`), the scene
  gets the slider's clock, the camera speed and the `captureRef`; Save copies the canvas, filters the copy and
  downloads it; H hides the interface; Esc leaves photo mode first; the time button opens the cycle switch and the
  four presets.
- `src/render/CityScene.tsx` — `captureRef`, `cameraScale`, `reducedMotion` (snap flights, no pan inertia).
- `src/prefs.ts` / `src/App.tsx` / `SettingsModal` — `reducedMotion` preference, the root flag, the switch;
  `applyReducedMotion`.
- `src/audio/effects.ts` — the shutter.

## Checks run

`tsc -b` clean; eslint clean; full unit suite **2,110 passed in 128 files**; `phase15a.spec.ts` **6 passed**
(headless Chromium, `--workers=1`), including the new photo case which downloads a real `.png` and checks the console
is empty.

## Known gaps (deliberate, reported to the owner)

1. Night **window lights** and **street lamps** (day-night §2) are not built; they need new mesh work and art.
2. The ambience does not change at night (§6).
3. The **map editor's** scene still ignores the colour mode.
4. Photo mode's live preview uses CSS for saturation/tint/vignette but the **grain and tilt-shift blur only appear in
   the saved PNG** — the live canvas has no cheap way to show them.
5. The save is a download, not a share sheet (approved).
6. The 2× capture took ~1 s on the test machine; the panel disables Save while it runs but shows no spinner (§12 asks
   for one).

## Things worth a fresh pair of eyes

- Whether hiding the HUD with `display: none` on every non-canvas child can hide something that must stay (a modal
  that reports an error during photo mode).
- The capture path assumes `renderer.render` + `drawImage` in one task is enough without `preserveDrawingBuffer`.
  It passed in Chromium; Firefox and Safari were not run.
- Photo mode is not reachable from a phone without a keyboard (no button yet) — the spec says button *or* key.
