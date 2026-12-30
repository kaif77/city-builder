# Tutorial / First Steps

Status: approved 2026-11-19 (owner: all recommended) · Phase: 15A · Owner sign-off: ☑ · Related: [city-info-feed](city-info-feed.md), [hud-toolbar](hud-toolbar.md)

## 1. Purpose
Teach a first-time player to build a living city without reading a manual: short steps that advance when the player does the thing.

## 2. Core functionality

**Changed 2026-12-28 (play-test 20k, owner's answers):** step 4 suggests a wind turbine near homes, and a coal or gas plant far away on the east side. "Skip this step" ticks one step. "Hide the guide" asks once and names Settings. Show me on the first step moves, turns and zooms the map. The clock of a new free city waits for the first building.
- 10 steps (approved 2026-11-19): look around → lay a street → paint homes → give power → bring water and sewage → speed up time → open the budget → place a school → check approval → choose a style pen.
- Each step: title, one-line instruction with hotkey, "Show me" button that highlights the button **and opens its panel**, auto-advance on the action.
- Card collapsible; "I know this, hide it" skips; restart from Settings.
- Hint strip above tool panels; tooltips on every tool with hotkey.
- F1 welcome screen; `?` key list.

## 3. Validation
Not applicable - guidance only.

## 4. Edge cases
Player does steps out of order: completed steps tick off immediately. Tutorial during a scenario: hidden.

## 5. Controls & UI
Card top-right; Show button; hide/restart.

## 6. Feedback
Highlight pulse, tick animation, guide persona posts.

## 7. Effects on other systems
None.

## 8. Game balance
Not applicable.

## 9. Game modes
Shown by default in the first Classic or Sandbox city.

## 10. Data & saving
Progress in profile.

## 11. Undo/redo
Not applicable.

## 12. Performance
Trivial.

## 13. Platforms & inputs
Touch-specific wording on phones.

## 14. Languages & accessibility
All translated; works with keyboard only.

## 15. Stability & errors
Missing highlight target → step shows text only.

## 16. Art & assets
Guide persona art (original).

## 17. Testing
- Per step (variants), Given its action, Then it ticks and the next shows.
- Given out-of-order actions, Then steps tick.
- Given hide, Then card gone; restart in settings restores.
- Playwright: a new player completes all 10 steps.

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐.

**Answers (2026-11-19, owner: all recommended):** the ten steps above are approved; the tutorial shows by default
in the first Classic, Tough or Sandbox city and never in a scenario; "Show me" pulses the matching toolbar button
**and opens its panel**, one level deep; the guide reuses an existing advisor portrait rather than new art. Each
step still needs its detection hook in a new `src/data/tutorial.json` (no tutorial system exists yet).
Questions #4–#7 in `docs/reviews/phase-15-spec-pass.md`.

**Built 2026-11-20:** the ten steps are data with signal hooks, the card is in `src/ui/TutorialCard.tsx`, progress is
in the profile (version 3) and Settings restarts it. **Both former gaps closed the same day (gap pass):** the guide
now shows **her own drawn portrait** (`src/ui/GuidePortrait.tsx`, original SVG, in `ASSETS.md`), and each ticked step
posts her line in the **feed** — ten rows in `feed-templates.json` under the `guideStep` trigger, one each, seeded
from the save so a loaded city never replays them (`feed.test.ts`). The ten-step browser playthrough is still not
automated; the six building steps' signals are unit-tested and the card, Show me, hide and restart are played.

## 19. Variants
One row per step as listed in aspect 2 with its completion trigger in `tutorial.json`.

## 20. Lifecycle
Not started → Step n → Done; Hidden ⇄ Shown.

| From | To | Condition |
| --- | --- | --- |
| Step n | Step n+1 | action done |

## 21. Combinations & conversions
Not applicable.

## Out of scope
Video tutorials.

## Open questions
1. Approve the 10 steps.
