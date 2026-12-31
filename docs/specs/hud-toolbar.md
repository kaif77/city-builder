# HUD, Toolbar & Camera

Status: approved · Phase: 0 (shell), 1 (camera) · Owner sign-off: ☑ 2026-11-13 · Related: [bulldoze-undo](bulldoze-undo.md), [accessibility](accessibility.md), [tutorial](tutorial.md)

## 1. Purpose
The frame around the city: top bar with key numbers, bottom tool bar, side icons, panels and camera controls. It must be readable, fast and consistent.

## 2. Core functionality

**Changed 2026-12-29 (owner chose the "Living Map" design, "build it as drawn, without Toy Town's colours or grades"):** section 22 replaces the Top bar, Left icons and Bottom bar lines below, and the "bar scrolls" line of section 4. The tools, the keys and the rules of placing are the same.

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

## 22. Living Map (owner's choice, 2026-12-29)
The map fills the screen. White cards with round corners float over it. Numbers are in `src/data/livingMap.json`, looks in `src/living-map.css`.

**Where everything is**

| Was | Is now |
|---|---|
| Population, money, approval, "No utility" | At the top: Money (a coin, first and larger, see below), then three rings: People, Mood, Supplies. Each has a number and one plain line. A click opens its page of the story panel |
| Date, clock, time and weather menu | In the city card at the top left; a click on the time opens the menu |
| Step bar of the city | The People ring ("56% to Big Town") |
| 1x, 2x, 4x buttons | One button that steps 1, 2, 4. Pause has its own button; the step button starts a paused clock again |
| Demand bars | Story panel, People page. A bar still opens its reasons |
| Supply meters and the checklist | Story panel, Supplies page |
| Budget | Money ring, then "Open the budget" (the budget key works as before) |
| Approval card | Mood ring, then "All reasons and tips" |
| Residents panel | People ring, then "Meet the people" |
| Left icons | A white column on the right: city talk, quests, region, builders, search |
| Save, centre, walk, drive, advisors, city history, game menu | The menu behind the three lines at the top right |
| 16 tools and "More" | The tool wheel at the bottom right: Build, Roads, Supplies, Services, Green, Bulldoze, Map views. Each group shows its tools as tabs |

**Rules**
- A ring turns orange, and its line red, only when something is wrong: debt or more spent than earned; mood under 40; a supply nearly full or short. An empty city is not a problem.
- The story panel says the answer first, then one sentence, then a box: "Nothing needs you here", or what is wrong with **Why** and **Where** and a button to act. When the game does not know the place it says "All over the city" or gives no Show button. No grades.
- The week chart needs three closed days, and says so before that. A touched bar or point says its day and number.
- "Will be full in about N days" is an estimate from the last 7 days, shown only when the city grows and the day is at most 60 away.
- Labels on the map: red for a city warning that has a place, with its fix, Show and close buttons; dark for a fact (a good spot for homes, the fullest supply that is fine, the happiest block). A label never covers a panel, a button or another label. A warning without a label stands in the message column, so none is lost. Never both.
- The numbers on labels are those of this moment. A supply that is short never gets a "used" label.
- The city moves up a stage at midnight; the People ring stays at 100% until then.
- What a number gained or lost takes the place of its second line for 3 seconds, on phones too, and covers no headline. Green for a gain. For money, red only for a day that closed at a loss; what the player pays is white.
- Labels hide while a tool is in the hand, in photo mode and while exploring. The menu has a switch for them, kept in the browser.
- "All" cards: what can be built now comes first, locked cards after them with the residents they need.
- Under 900 px: the rings show number and name, the wheel is folded until the helmet is touched and folds again when a panel opens, panels are sheets at the bottom, and the icons and Redo are in the menu. With a tool in the hand only the money ring stays.
- Every button is at least 40 px high, most 44. With "reduce motion" nothing slides.

**Variants and transitions tested:** each ring good, bad and empty; each story page good, bad and empty; each group with and without tabs; wheel folded and open; label placed, hidden by a panel, by a tool, by the switch; phone and laptop. Tests: `cityStory.test.ts`, `mapLabels.test.ts`, `living.test.tsx`, `tests/e2e/living-map.spec.ts`.

**The money button (owner, 2026-12-30: "gold coin, Money first").** Players did not find their money, or did not see that it was money. It stands first, on soft gold, with our own gold coin and a larger number: "100,000 coins". The ring that showed the share of income spent is gone; that share is on the Money page.

| State | Second line | Phone | Orange and red? |
|---|---|---|---|
| Gain | +320 a day | Money | no |
| Loss, the money lasts more than 60 days (`story.daysAheadMost`) | −640 a day | Money | yes, once somebody lives there |
| Loss, 60 days or fewer | −640 a day, lasts 12 days | 12 days left | yes |
| Runs out at the next midnight | −640 a day, runs out tonight | Ends tonight | yes |
| Debt | 1,250 in debt; −24 a day, building is stopped | In debt | yes |
| New city without people | −24 a day | Money | no |
| Sandbox | No limit; Sandbox | Money | no |

The button and the Money page ask one function (`moneyState`), so they never disagree. Tests: `living.test.tsx`, `playtestUi.test.tsx`, `tests/e2e/money.spec.ts` at 1440, 1280, 1024 and 375 px.
