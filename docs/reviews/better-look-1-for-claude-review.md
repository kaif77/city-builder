# Better look, step 1: for review

Built 2026-12-29 by Claude Opus 5.6. Another model must review it.

## What to look at
- `src/render/sceneLook.ts`: the contrast curve goes into the 3D library's `CustomToneMapping` slot; the corner shade is worked out from the depth of the picture.
- It marks its picture with the library's `isXRRenderTarget`, so that colours and see-through parts come out exactly as on the canvas. Check this when three.js (0.169) is updated.
- On High the canvas has no edge smoothing of its own: the picture is smoothed (4 samples) before it gets there.

## Problems found while playing it, and repaired
1. Grass too bright, with stripes: another noise, and quieter ground colours.
2. Faint bands on flat ground: the shade read between two depth points. It now reads the middle of one.
3. Streaks on pavements: the pattern of the shade had 4 directions instead of 16.
4. 8 ms a frame too slow on a sharp screen: the shade is now sized by the window, not by the pixels.

## Doubts
- Speed is measured on the owner's M4 only, on a street of 31 buildings.
- The numbers for contrast and shade are a matter of taste.
- No fair play-test to 5,000 residents was done for this step.
