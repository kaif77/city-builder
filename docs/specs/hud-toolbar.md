# HUD, Toolbar & Camera

Status: approved · Phase: 0 (shell), 1 (camera) · Owner sign-off: ☑ 2026-11-13 · Related: [bulldoze-undo](bulldoze-undo.md), [accessibility](accessibility.md), [tutorial](tutorial.md)

## 1. Purpose
The frame around the city: top bar with key numbers, bottom tool bar, side icons, panels and camera controls. It must be readable, fast and consistent.

## 2. Core functionality

**Changed 2026-12-28 (play-test 20k, owner's answers):** Panels keep one height whatever tab is open, can be folded, and stay folded for the session. The Sandbox button is on the budget's overview tab only.
**Changed 2026-12-29:** round arrows at the edge of the screen point to serious problems out of view (three at most, one on a phone). Esc order: tool, panel, open words on the map, pause ([building-signs](building-signs.md)).
- **Top bar:** city card (name, stage, next threshold), population, money (net/day), approval, clock + weather/time, speed, undo/redo, resource meters (power, water, sewage, garbage), demand bars.
- **Left icons:** feed, advisors, region, quests, notifications.
- **Bottom bar:** Roads, Transport, Utilities, Zones, Homes, Shops, Offices, Industry, Services, Parks, Yard, Landmarks, Surfaces, Terrain, Bulldoze, More (Districts, Layers, Disasters).
- **Panels:** slide up above the bar; tabs; search; card grid; collapse/close.
- **Tool rule:** a tool stays armed until Esc/RMB; Esc cancels the tool first, then opens pause.
- **Camera:** WASD move, Q/E rotate, R/F tilt (no tool), wheel zoom to cursor, MMB or Space+LMB pan, RMB drag rotate/tilt, double-click to fly to a building, Home to centre; inertia; touch: one finger pan, two pinch/rotate.
- **Hotkeys:** see Agent Build Spec section 6; all remappable except Esc.
- Pause menu: Continue, Save, Load, Settings, Main menu, New city.

## 3. Validation
Clicking a locked category: `msg.lock.*`. Camera limits: zoom 20–1,200 m; tilt 15–89°; stays above terrain; cannot leave map + 200 m.

## 4. Edge cases
Small screens: bar scrolls horizontally; labels hide under 900 px. Panel open + tool armed: both visible. Esc order with panel and tool: tool first, then panel, then pause.

## 5. Controls & UI
This feature.

## 6. Feedback
Buttons press down; panels slide 150–250 ms; numbers count up; tooltips with hotkeys.

## 7. Effects on other systems
Entry point to all tools.

## 8. Game balance
Not applicable.

## 9. Game modes
Sandbox shows ∞ money; scenarios add objective card.

## 10. Data & saving
UI preferences (last panel, collapsed states) in local preferences.

## 11. Undo/redo
Undo/redo buttons (Ctrl+Z / Ctrl+Y) call the command log (see [bulldoze-undo](bulldoze-undo.md)).

## 12. Performance
React HUD updates ≤ 4 per second for numbers; no re-render of the 3D scene from HUD changes.

## 13. Platforms & inputs
Desktop, touch (bigger hit areas ≥ 44 px), gamepad for menus.

## 14. Languages & accessibility
All labels translated; UI scale; keyboard navigation.

## 15. Stability & errors
UI error boundary: a crashed panel closes with a toast; game keeps running.

## 16. Art & assets
Original hand-drawn-feeling icons and panels (our own design).

## 17. Testing
- Per bottom-bar category (variants), Given click or hotkey, Then its panel opens.
- Given a tool armed, When Esc, Then tool cancels; Given nothing armed, When Esc, Then pause opens.
- Camera limits per row tested.
- Given 375 px width, Then bar scrolls and labels hide.

## 18. Documentation & sign-off
Status **approved** by the owner on 2026-11-13. The Phase 0 shell (bars, panels, Esc order, hotkeys) is built and tested on 2026-11-14; camera and later-phase items remain.

**Phase 1 slice built and tested 2026-11-14:** camera over real terrain (never under the ground, map + 200 m, zoom/tilt limits), Home, zoom to cursor, inertia, double-click fly-to, touch pan/pinch/rotate; HUD city name, year, money (∞ in Sandbox), population, approval. Tests: `tests/e2e/phase1.spec.ts` (Camera), `src/render/camera.test.ts`.

## 19. Variants
One row per bottom-bar category listed in aspect 2, each with hotkey: T, `,`, L, Z, Y, U, O, J, C, K, V, N, (surfaces), `\`, B, (more), X, I.

## 20. Lifecycle
Panel: Closed → Open → Collapsed → Open → Closed. Tool: Idle → Armed → Idle.

| From | To | Condition |
| --- | --- | --- |
| Idle | Armed | card chosen |
| Armed | Idle | Esc / RMB / other tool |

## 21. Combinations & conversions
Opening a second category closes the first panel.

## Out of scope
Custom HUD layouts.

## Open questions
1. Surfaces and More hotkeys?

**Added 2026-12-28 (owner approved "map pins"):** four small meters stand beside the one "No utility" counter, one each for
power, water, sewage and garbage. Amber means nearly full, red with "!" means buildings go without. Pointing shows use and
supply; a click opens the checklist. The counter stays one number, and now counts garbage too.
