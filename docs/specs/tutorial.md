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

## 22. Quick tour of the screen — approved by the owner 2026-12-30, built the same day, unreviewed
The ten steps teach how to build; nothing explains the screen of the Living Map. Before the first step a new player gets a short tour: one small card beside the thing it is about, the rest of the screen a little darker.

| Card | Points at | Text |
|---|---|---|
| 1 | The middle | Welcome! Here is your screen, in six short stops. |
| 2 | The money (added 2026-12-30, owner) | Your money. Building costs coins, and taxes bring them in. Below it you see what a day earns or costs. |
| 3 | The three rings | People, mood and supplies. Orange means it needs you. Click a ring to see why. |
| 4 | The tool wheel (phone: the helmet, which opens it) | Everything you build is here. Start with Roads, then Build. |
| 5 | Pause and speed | Stop time to think, or run it faster. Time waits until you build something. |
| 6 | The icons on the right (phone: the menu) | City news, goals, builders and search. The red number counts what needs you. |
| 7 | The middle, with a picture of a sign | A sign over a roof means something is wrong there. Click it to see why and how to fix it. |

- **Buttons:** Next, Back, and **Skip the tour** on every card. Esc skips too; the arrow keys and Enter go on. The last card says "Start building" and June Pell's ten steps take over. Skipping the tour does not hide the ten steps.
- **When:** once, in the first free city of a player who has never finished or skipped it. Not in scenarios, test play, or when a saved city is loaded. Settings, under Tutorial, gets "Show the quick tour": in a city it opens at once, from the title screen it opens with the next new city.
- **Saving:** one yes/no in the profile, with a migration. City saves do not change.
- **Edge cases:** the thing to point at is missing: the card stands in the middle. The window is resized: the card moves along. A panel is open: it closes first. While the tour is open the map does not react, and time does not run.
- **Access:** focus stays in the card and a screen reader reads it; Reduced motion: no sliding. Buttons at least 44 px high at 375 px.
- **Size:** loads after the start; texts go in the late text file. It took 2.1 KB of the 3.7 KB that were free.
- **Tests:** each card at 1440 and 375 px; Next, Back, Skip and Esc from every card; never twice; not in a scenario or a loaded city; again from Settings; an old profile still loads.

## Out of scope
Video tutorials.

## Open questions
1. Approve the 10 steps.
