# Phase 15A step 4 — accessibility — for Claude review

Date: 2026-11-20 · Status: built and green, **unreviewed by Claude** · Spec:
[accessibility.md](../specs/accessibility.md) · Phase: [phase-15.md](../phases/phase-15.md) step 4

## What was built

### Colour-blind palettes and patterns

- `src/render/colorBlind.ts`: the four modes (normal, protan, deutan, tritan), a three-role status palette
  (`ok` / `warn` / `bad`) and four zone colours per deficient mode, from the Okabe–Ito family. Normal mode keeps
  `zones.json`'s own colours, so the data stays the single source for the default look.
- `zoneMesh`, `layerMesh`, `lotMesh` and the `CityScene` preview material take the mode as an argument. The zone
  overlay's per-type marks (dots, grid, diagonal, cross) and the preview hatch stay on in **every** mode, so colour
  is never the only signal. Layer ramps keep their lightness direction.
- `CityScene` rebuild keys include the mode, so changing it repaints the overlays on the next frame without rebuilding
  the scene; the canvas carries `data-color-mode` for the browser test.
- Settings → Interface: four chips, a four-swatch preview with each zone's mark, and the allowed/blocked pair.

### Remappable keys

- `src/ui/keymap.ts`: defaults from `hotkeys.json`, `remapKey` (with the collision's other action), `sanitizeKeymap`
  (unknown actions and unusable keys dropped, each action falls back to its own default), `resetKeymap`,
  `describeBinding` ("mod+z" → "Ctrl+Z") and the four display groups.
- `src/ui/hotkeys.ts` now reads a current map that `App` sets from preferences. Lookup happens when the event
  arrives, so a remap applies at once; no reload.
- Settings → Controls lists every action. A capture takes the next key; a taken key shows
  `msg.keys.conflict` with **Swap** / **Keep mine**; Esc cancels the capture and can never be bound; **Reset keys**
  restores the defaults. The map lives in preferences.

### Keyboard menus

- `src/ui/useDialogFocus.ts`: initial focus (`[data-autofocus]`, else the first control), Tab/Shift+Tab wrap, Esc
  closes the dialog and stops before the game's window listener, and focus returns to the opener. The close callback
  is held in a ref so a re-render (a slider move) never pulls focus back.
- Applied to Settings and the pause menu. Every control has a 3 px `:focus-visible` ring at every UI scale.

## Checks run

- `npx tsc -b` clean; `npx eslint src tests/e2e/phase15a.spec.ts` clean.
- `npx vitest run`: **2,090 passed in 126 files** (+27). New: `colorBlind.test.ts` 6, `keymap.test.ts` 10,
  `useDialogFocus.test.tsx` 3; Settings +6 (14), prefs +1 (9), hotkeys +1 (12).
- `E2E_PORT=4187 npx playwright test tests/e2e/phase15a.spec.ts --workers=1`: **4 passed**. The new case clicks
  Roads → K, sees the swap prompt, confirms K/T, proves Esc leaves the binding alone, reads the saved map, then
  closes and reopens Settings with Esc/Enter/Tab and checks focus.
- The step-1 case now also picks Tritanopia, checks the preview `data-mode`, the saved preference and the city
  canvas's `data-color-mode`.

## Doubts and open items

1. **Reduced motion is not built** — it is the spec's third variant but not in this step's line; it belongs with
   step 5's shake and camera work. The 15A "every variant row has a test" bar is therefore not met yet.
2. **The map editor's scene does not take the colour mode.** Its overlays (ground, edges, start) keep their colours.
   The approved answer was about game overlays; the editor would need the same palette threaded into `EditorScene`.
3. **Some keys are fixed on purpose:** Ctrl+S save, Ctrl+Shift+D developer panel and the zone brush Shift+R/F/P are
   not `hotkeys.json` entries. The approved rule ("every `hotkeys.json` entry except Esc") is met, but a player who
   remaps T may expect the zone brush keys to move too.
4. **No visual check of the 3D palettes.** The palette table and the Settings chips are tested; the WebGL overlay
   colours were not inspected in a browser. Worth a look in Deutanopia with a zoned city and a refused preview.
5. **Default keys deliberately collide** (V, M). The sanitizer validates an override against the key it would take,
   not the whole table, because the armed tool decides which meaning wins.
6. **The keyboard path was exercised in Settings only.** The pause menu shares the hook but was not click-through
   tested; the HUD and panels are native buttons and were already Tab-reachable.

## Review pass and fix (2026-11-20, owner report)

**The report:** with a road tool armed, V still cycled the height profile and the Budget key still cycled the side
treatment whatever the player had bound. That was true: `GameScreen` compared `event.key === 'v'` and intercepted
`tools.budget` by action id, so the two shared road keys bypassed the map entirely.

**Fixed, with tests:**

1. `hotkeys.ts → roadToolIntent(event)` returns `'profile' | 'side' | null` by comparing the pressed key with the
   **current** `road.profile` and `road.side` / `road.sideShift` bindings; `GameScreen` runs it first while a road tool
   is armed and the old hard-coded branches are gone. Remapping the profile off V hands V back to the Yard panel.
2. The camera had the same defect: the pan loop read `'w'`, `'s'`, `'a'`, `'d'`, `'q'`, `'e'`, `'r'`, `'f'` straight
   from the key set. `hotkeys.ts → cameraAxes()` supplies them now, matching the **key alone** so Shift+W still pans
   while Shift snaps a straight road. `CityScene` also gained its first import from `../ui` (see finding 7).
3. Settings ended a capture on the first keydown, so **Ctrl+Z could never be captured** — the Control keydown alone
   closed it. Bare modifier keys now leave the capture open.
4. Answering the swap question unmounted the conflict box and left focus on `<body>`, so the next Tab started at the
   top of the 53-row list. Focus now returns to the key row that was being edited.
5. The `sanitizeKeymap` comment claimed a collision makes the whole map the defaults; the code drops the offending
   override only. The comment now says what the code does.

**Checks:** `tsc -b` and eslint clean; unit **2,096 passed in 126 files** (+6: road intent 3, camera axes 1, settings
2); browser **10 passed** — `phase15a.spec.ts` 5, including a saved map with `road.profile: 8`, `road.side: 9` and
`camera.forward: arrowup` written before the first frame: 8 and 9 move the road, ArrowUp pans, W does not, M opens
Budget without touching the side; `phase1` Camera 2 and `phase2` profile/side 3 prove the default keys unchanged.

## Fresh-eyes findings (not fixed; for the owner's call)

1. **Other fixed key paths remain.** Ctrl+S, Ctrl+Shift+D, Ctrl+1…9 style pens, the building card's `[ ] R Tab`,
   Shift+R/F/P zone brushes and the Shift straight-line snap are not `hotkeys.json` entries, so the approved rule does
   not cover them — but a remap **can collide** with one (`remapKey` only looks at the map, never at those combos).
   Example: bind anything to `mod+s` and Ctrl+S still saves. Worth either a block list in `remapKey` or ignoring it;
   today it is a silent double action.
2. **The Settings legend shows only allowed and blocked.** `warn` is a real palette colour used by waiting lots and
   busy overlay cells, so the preview a colour-blind player uses to judge a mode does not include it. One more chip.
3. **Each zone swatch names its zone only in a `title`.** The row is one `role="img"` with a generic label, so a
   screen reader hears "Zone colour preview" and not which colour is which zone. Screen-reader play of the **map** is
   out of scope by the owner's answer; the Settings preview is not the map.
4. **The dialog has `aria-modal` but no `aria-labelledby`** pointing at its `<h2>`. Some readers announce a nameless
   dialog. Same for the pause menu.
5. **Reduced motion is still missing** (spec §19's third variant) and the map editor's own scene still ignores the
   colour mode. Both were reported before; they stay in step 5 / a later editor pass.
6. **Camera axes drop modifiers by design.** Binding `shift+w` to forward also makes plain W pan; binding `w` while
   Shift is held for a straight road must keep working, and that trade is the cheaper one.
7. **`render/CityScene.tsx` importing `../ui/hotkeys`** is the first render → ui dependency. It works and the lookup
   must happen at event/frame time anyway; if a third renderer needs it, move the reader into a small `src/input/`
   module instead.
8. **A capture swallows Tab** (`preventDefault` while capturing), so a keyboard user cancels with Esc only. That is
   the documented behaviour (Esc always cancels) but worth knowing.
9. **Still no visual inspection of the 3D palettes or of a remapped key inside the running game beyond the new
   browser case** — the colours themselves remain unit-tested only.
