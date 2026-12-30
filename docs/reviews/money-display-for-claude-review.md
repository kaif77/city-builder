# Money that players see and care about: for review

Built 2026-12-30 by Claude Opus 5.6, unreviewed. Specs: `hud-toolbar.md` §22 (the money button), `budget-taxes.md` §6, `tutorial.md` §22, `audio.md` §2.

**Files:** `cityStory.ts` (`moneyState`), `budget.ts` (`lines`, `biggestLines`, `closeSound`), `feed.ts` (money leads), `effects.ts` (`loss`), `Rings.tsx`, `StoryPanel.tsx`, `StatDelta.tsx`, `GameScreen.tsx`, `quickTour.json`, `living-map.css`, `styles.css`, `vite.config.ts`, `cityMotion.ts` (only how it reads its data file).

**Play:** start a new city: gold coin, "−24 a day", no red. Build something: a white figure. Let a small city lose money at 4x: red figure, low notes, the reason first in the headlines. Click the money: "What comes next". Go into debt. Repeat at 375 px, also with a tool in the hand.

**Found while playing, repaired**
- The day's money was never the headline at 4x: other midnight news stood before it.
- On phones, gains and losses were never shown: the figure sat in a part that is hidden there.
- The figure covered half of the second line, then a headline. It now takes the second line's place.
- In debt with a daily gain, the Money page said that nothing needs you.

**Doubts**
- The sounds were not listened to by a person. Tests check only which one plays.
- Casual cities get starter help, so many new players see a gain first and may meet the red figure late.
- Reasons in the day's message are put together when it is written, so old messages keep their language.
- Not tested: real phones, a screen reader, Safari, Firefox, Edge; no fair play-test to 5,000 residents.
