# Phase 0.5 — Art style test

Status: approved 2026-11-14 · Main look: **Tropical Coast** · Plan source: *Agent Build Spec — Original City Builder.md* section 11

**Goal:** Style scene with three look options; owner picks one.

## Specs used in this phase

Every spec below must be **approved** before building starts and **tested** before this phase is done.

| Spec | Status |
| --- | --- |
| [city-styles](../specs/city-styles.md) | approved |

## Plan (written 2026-11-14)

This phase is the **look slice only**. Full style content, district painting and
unlocks stay for Phase 13.

1. **Config first.** Add `src/data/styles.json` in the approved spec shape
   (`id`, `nameKey`, `descKey`, `palette`, `roofKit`, `facadeKit`,
   `streetFurniture`, `landmarks`, `buildingDefs`, `unlock`). It also holds the
   shared street-block plan and every size. Three shipping styles: Garden City,
   Lankan Fort Town, Tropical Coast, plus a neutral fallback style.
2. **Data module.** `src/styleTest/styles.ts` loads and validates the file and
   supplies the lookups the scene needs (building, furniture and landmark). A
   missing model uses the neutral look and is logged; no crash.
3. **Low-poly block builder.** `src/render/styleBlock.ts` builds the same small
   street block (two homes, a shop, a workshop, an office, kerbs, furniture and
   one landmark) from Three.js primitives. Only our own geometry; no downloaded
   art. Palette, roof shape, facade details, furniture and landmark change per
   style so the three looks are clearly different.
4. **Style test screen.** A new screen opened from the title screen:
   - **Tabs (default):** one block, flip between the three looks, with the style
     name and one-line description.
   - **Side by side:** all three blocks at once.
   - Back returns to the title screen.
   English i18n keys only; no Sinhala or Tamil work.
5. **Tests.**
   - Unit: data shape, all three variants, no missing models, furniture
     coverage, distinct looks, neutral fallback with a logged warning, key
     coverage, the locked-style message key.
   - Browser: open the screen, flip all three tabs, side-by-side shows three
     blocks, back returns, no console errors and no missing i18n keys.
   - The Phase 0 green/red hover-preview tests stay in place and must keep
     passing.
6. **Docs.** Record the chosen look after the owner decides, plus asset notes in
   `ASSETS.md`, then update `PROGRESS.md`, `DECISIONS.md`, the specs index and
   the next-session prompt.

## Done when

- Every spec above is marked **tested** in [`/docs/specs/README.md`](../specs/README.md).
- Every validation rule, variant row and lifecycle transition in those specs has a passing test.
- Owner has played the build and approved the phase.
