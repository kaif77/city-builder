# Phase 16, piece P-16.5 — About, Privacy, Terms and credits (for Claude review)

Status: **built 2026-11-21, reviewed by me, not yet Claude-reviewed · uncommitted**

## What was built

- **`src/ui/AboutScreen.tsx`**: a dialog reachable from the title screen and from the crash card, with four tabs:
  About (version, build, install, reset, rolled-back and cache-full notes), Credits, Privacy, Terms. `useDialogFocus`
  traps Tab and closes on Esc, the same rule as Settings.
- **`src/data/credits.json`**: the libraries (React, React DOM, three.js, i18next, react-i18next, Sentry — MIT and
  BSD licences) with links, our own work (code, models, art, sound, music), and the asset groups. Rendered from the
  data file, so a new dependency cannot be shipped uncredited without the file changing.
- **Privacy and Terms** in plain language for the owner to correct: no account, cities stay in this browser, no
  analytics unless one is added, error reports contain no city name, and the game is offered as it is.
- **Reset** clears the preferences, the boot marker and the cache-backed offline copy but **never the album**
  (owner answer 18). It asks twice.
- All player-facing strings are i18n keys (`about.*`, `credits.*`, `legal.*`, `update.*`, `error.crash*`), English only
  until the end of the MVP.

## How it was checked

`src/ui/AboutScreen.test.tsx` (6 tests): version and build shown; the four tabs switch; privacy and terms contain
their real sentences; install appears only with a prompt (hint otherwise); the rolled-back and cache-full notes
appear only when set; Esc and the close button close it; Copy error details writes a report with no city name.
`tests/e2e/phase16.spec.ts` opens About at 1440 px and at 375 px, checks the licence lines, the privacy text, Esc, a
clean console and no sideways scroll on the phone. The i18n literal-text scanner passes over the new screens.

## What to test

- Title screen → About: all four tabs, the version line, the credits list, the two links per library open in a new
  tab, and the closing behaviour (Esc, the X button, and Back to the game) at 1440 px and 375 px.
- Where an install prompt exists (Chrome/Edge): Install appears in About and on the title screen, and the button
  hides after installing. On Safari only the hint line is shown.
- Reset: it must clear preferences (graphics goes back to the first-launch guess) and **not** remove the album's
  cities; the second press must be required.
- Read the Privacy and Terms text aloud as the owner: this is the one place where the owner's wording matters more
  than mine. Correct it directly in `src/i18n/locales/en.json`.

## Known doubts

- The Privacy page is a statement of current behaviour, not legal advice; there is no contact address until the owner
  gives one (question 15 was answered with "the About page is enough for now").
- The Credits page lists libraries and our own work but not the per-file asset groups in `docs/ASSETS.md` one by one;
  it links the categories instead.
- Reset does not clear the crash buffer (`terra-nova.crashes`), because those entries are what a report needs. Say so
  if that is wrong.

Files: `src/ui/AboutScreen.tsx`, `src/ui/AboutScreen.test.tsx`, `src/data/credits.json`,
`src/i18n/locales/en.json`, `src/styles.css`, `src/ui/TitleScreen.tsx`, `src/App.tsx`.
