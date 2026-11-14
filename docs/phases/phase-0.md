# Phase 0 — Project setup and tool shell

Status: built 2026-11-14, awaiting owner playtest and "Approve phase 0" · Plan source: *Agent Build Spec — Original City Builder.md* section 11

**Goal:** Vite + React + TypeScript + Three.js, tests, title screen, hotkey registry, Esc rule, i18n loader, command/undo bus, save version field, game clock.

## Specs used in this phase

Every spec below must be **approved** before building starts and **tested** before this phase is done.

| Spec | Status |
| --- | --- |
| [hud-toolbar](../specs/hud-toolbar.md) | approved |
| [bulldoze-undo](../specs/bulldoze-undo.md) | approved |
| [languages](../specs/languages.md) | approved |
| [saves](../specs/saves.md) | approved |
| [day-night](../specs/day-night.md) | approved |
| [performance](../specs/performance.md) | approved |

## Build plan (started 2026-11-14)

Working title: **Terra Nova**. Money unit: **Coins (◉)**.

1. Toolchain: Vite + React + TypeScript + Three.js; ESLint (flat config), Vitest (jsdom) and Playwright. All numbers in `src/data/*.json`.
2. Pure engine modules: game clock (24 min/day, speeds pause/×1/×2/×4, 05:30 and 18:30 phase change), command/undo bus (100 steps, redo cleared by new action), refund rules, save schema + migrations, performance budget check.
3. i18n: i18next with English/Sinhala/Tamil key files, English fallback, lazy language load, language stored in preferences. Per the owner rule of 2026-11-14, the UI offers English only until the MVP; the si/ta files are kept but hidden.
4. Shell UI: title screen with New City, HUD top/bottom bars, panels, pause menu, settings language chip (English only for now). Hotkey registry with T `,` L Z Y U O J C K V N \ B X I plus Esc order (tool → panel → pause).
5. 3D scene with an original low-poly look, camera clamped to the spec limits, and a reusable tile-snapped hover-preview system (green = allowed, red + reason = blocked) demonstrated by the bulldoze tool. Unit tests cover the green and red cases; checked in the running game.
6. Docs: PROGRESS.md, ASSETS.md, DECISIONS.md note, spec index status. Tests for every rule, variant and lifecycle transition in the six Phase 0 specs.

## Done when

- Every spec above is marked **tested** in [`/docs/specs/README.md`](../specs/README.md).
- Every validation rule, variant row and lifecycle transition in those specs has a passing test.
- Owner has played the build and approved the phase.
