# Phase 15A step 1 — settings shell, UI scale, graphics presets (for Claude review)

Unreviewed by Claude as of 2026-11-19. Built under the Freebuff hand-off rule. Specs: graphics-settings.md §2/§19
(approved) and accessibility.md §2 (approved).

## What changed

| File | Change |
| --- | --- |
| `src/render/quality.ts` | `QualityPreset` (low/medium/high), `GRAPHICS_PLANS` (shadows, pixel-ratio cap, shadow map size, road detail), `presetFromQuality`, `isGraphicsPreset`, `resolvePreset`, `detectPreset`. `detectQuality` unchanged. |
| `src/prefs.ts` | `graphics` in preferences (null until the first launch picks), `clampUiScale` on 5 % steps, `applyUiScale` writing `--ui-scale`. |
| `src/App.tsx` | Applies the scale to the root; picks the first-launch preset once and saves it; passes both to Settings and to both GameScreen uses. |
| `src/ui/SettingsModal.tsx` | Interface section gains the UI scale slider; new Graphics section with three preset chips and a hint. |
| `src/ui/GameScreen.tsx` | Carries `uiScale`/`onUiScale`/`graphics`/`onGraphics`; `CityScene` is keyed by the preset so a change rebuilds the scene and applies at once. |
| `src/render/CityScene.tsx` | Takes a `preset` prop; shadows, pixel ratio, shadow-map size and road detail come from the plan table instead of an inline `quality === 'high'` check. A `?quality=low\|high` flag still overrides. |
| `src/styles.css` | `html { font-size: calc(16px * var(--ui-scale, 1)) }`; slider/hint styles; the modal scrolls above 86 vh. |
| `src/i18n/locales/en.json` | `settings.uiScaleHint`, `settings.graphics`, `graphicsHint`, `graphicsLow/Medium/High`. |

## Choices worth a second look

- **Preset table:** low = no shadows, 1× ratio, plain road detail; medium = shadows at 1024, 1.25× ratio; high =
  shadows at 2048, 2× ratio. Medium was not a renderer state before, so its numbers are ours; it is the only preset
  that can only come from a player's choice.
- **First launch picks once and saves.** The device check runs only while `graphics` is null, so a later weaker
  session does not silently downgrade a choice. `?quality=` still wins for testers.
- **A preset change rebuilds the 3D scene** (`key={graphics}` in GameScreen) rather than patching a live renderer.
  It applies immediately, and the camera goes back home. Live patching would mean threading the plan through the
  1,700-line draw loop.
- **UI scale is a root font size** because every panel/HUD size in `styles.css` is in rem (there are zero px
  font sizes); the 3D view is not affected, as accessibility.md §2 asks.
- Auto-drop under 25 FPS (part of plan line 1) is **not** in this step; it needs the FPS counter, which is in the
  same plan line, so both are left for a follow-up step.

## Checks run

- `npm run lint` — clean. `npx tsc -b` — clean.
- `npx vitest run` — **2,001 passed in 116 files** (11 new: prefs 2, quality 5, settings modal 4).
- `E2E_PORT=4185 npx playwright test tests/e2e/phase15a.spec.ts --workers=1` — **2 passed**: (1) scale 100 → 105 →
  130 moves the root to 20.8 px and saves, a preset is already picked, choosing Medium saves it, a reload keeps both,
  and a new city's scene reports `data-quality="medium"`; (2) at 375 px the dialog fits the width, the tallest scale
  is reachable and closable, and the page does not scroll sideways.

## Doubts / open

- The scale change is instant, and the HUD re-flows; at 130 % on a 1440 px window the top bar takes its wrap path
  (already tested at 1180 px). Not looked at on a real phone, only at 375 px in Chromium.
- A city already open keeps its camera only until the preset changes (then the scene rebuilds).
- `styles.css` still has px paddings and radii, so the scale is not perfectly proportional at 85 %; text and
  buttons grow/shrink as intended.
