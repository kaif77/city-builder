# Accessibility

Status: approved 2026-11-19 (owner: all recommended) · Phase: 15A · Owner sign-off: ☑ · Related: [languages](languages.md), [graphics-settings](graphics-settings.md), [hud-toolbar](hud-toolbar.md)

## 1. Purpose
More people can play comfortably: colour-blind safe overlays, larger UI, remappable keys, reduced motion.

## 2. Core functionality
- Colour-blind modes (protan, deutan, tritan) for overlays, zones and ghost previews; patterns in addition to colour everywhere.
- UI scale 85–130 %.
- Remappable keyboard shortcuts; full keyboard navigation of menus.
- Reduced motion: no screen shake, softer camera, no head bob.
- Subtitles/text for important sounds.

## 3. Validation
Key remap conflict: `msg.keys.conflict` → "{key} is already used for {action}. Swap them?"

Shared keys (owner rule 2026-11-20): the armed road tool takes the keys the map gives `road.profile` and
`road.side` / `road.sideShift`, so a remap moves the road key and hands its default back to the panel that owned
it (V → Yard, M → Budget). No key is read from a hard-coded letter.

## 4. Edge cases
Remapping Esc: not allowed (always cancel/pause).
Two actions may hold the same default key in different modes (V = Yard/road profile, M = Budget/road side), so
only a remap may not steal a key another action still holds; a stored map with that shared default stays valid.

## 5. Controls & UI
Settings → Interface / Controls.

## 6. Feedback
Preview of colour mode.

## 7. Effects on other systems
All UI and overlays.

## 8. Game balance
Not applicable.

## 9. Game modes
Same.

## 10. Data & saving
Preferences.

## 11. Undo/redo
"Reset to defaults" for keys.

## 12. Performance
No cost.

## 13. Platforms & inputs
Keyboard-only path through all menus.

## 14. Languages & accessibility
This feature.

## 15. Stability & errors
Invalid key map → defaults.

## 16. Art & assets
Patterns and palettes.

## 17. Testing
- Per colour mode (variants), overlays use the safe palette and patterns.
- Given a conflicting remap, Then the swap prompt.
- Given Esc remap attempt, Then refused.
- Keyboard-only Playwright run through menus.

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐.

**Answers (2026-11-19, owner: all recommended):** colour-blind palettes and patterns apply to **overlays, zones
and the green/red preview**, not a whole-UI re-theme; the stored **85–130 % scale is applied to the HUD and panels**
(not the 3D view); **every `hotkeys.json` entry is remappable except Esc**; keyboard-only reaches menus, HUD and
panels, while placing on the 3D map still needs a pointer, and screen-reader play of the map stays out of scope.
`src/prefs.ts` already stores `uiScale` but nothing applies it yet (questions #13–#16).

## 19. Variants

| Option | Values |
| --- | --- |
| Colour mode | normal, protan, deutan, tritan |
| UI scale | 85, 100, 115, 130 % |
| Reduced motion | on/off |

## 20. Lifecycle
Not applicable - settings.

## 21. Combinations & conversions
Not applicable.

## Out of scope
Screen-reader play of the 3D map.

## Open questions
None.
