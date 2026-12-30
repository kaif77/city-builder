# Quick tour of the screen: for review

Built 2026-12-30 by Claude Opus 5.6, unreviewed. Spec: `docs/specs/tutorial.md` §22.

**Files:** `src/data/quickTour.json` (cards, selectors, sizes), `src/engine/quickTour.ts` (where the card stands), `src/ui/living/QuickTour.tsx`, `tourOpens` in `src/engine/tutorial.ts`, profile version 4 in `src/engine/profile.ts`, `GameScreen.tsx`, `App.tsx`, `SettingsModal.tsx`, texts in `locales/late/tour.json`.

**Play:** clear the browser's data, start a new city, and go through the cards at 1440 and 375 px. Try Back, Skip, Esc, the arrow keys, Tab, and a change of the window's size. Start a second city: no tour. Settings, Show the quick tour: from a running city, and from the title screen.

**Found while playing, repaired:** on the last card the tip of the sign touched the text, and the buttons broke over two lines.

**Doubts**
- Players who already have cities see the tour once, in their next new city.
- Card 5 speaks of a red number. A new city has none yet: its first numbers are blue and green.
- Not tested: real phones, a screen reader, Safari, Firefox, Edge.
