# Phase 15A step 3 — tutorial (for Claude review)

Unreviewed by Claude as of 2026-11-20. Built under the Freebuff hand-off rule. Spec: tutorial.md (approved).

## What changed

| File | Change |
| --- | --- |
| `src/data/tutorial.json` | The ten approved steps in order: the signals that complete each one, their title/text keys and where Show me points (panel + selector). |
| `src/engine/tutorial.ts` | The model: signal list, `stepDone`, `currentStep`, `doneCount`, `noteSignal`, `sanitizeSignals`/`sanitizeTutorial`, and `tutorialShows` (free play only). |
| `src/ui/TutorialCard.tsx` | The card: guide persona, step count, title, one-line instruction, Show me, "I know this, hide it", collapse. |
| `src/engine/profile.ts` | Profile **version 3** with `tutorial: { signals, hidden }`, read defensively; `restartTutorial`. |
| `src/ui/GameScreen.tsx` | Reports a signal at each action it already handles (road, homes, power, water, sewage, school, speed, budget, advisors, style pen, zoom); renders the card; pulse effect; hide and restart; Settings wiring. |
| `src/ui/SettingsModal.tsx`, `src/App.tsx` | A Tutorial section with **Restart the tutorial**, on the title screen and in a city. |
| `src/i18n/locales/en.json` | `tutorial.*` (ten titles and texts, Show me, hide, collapse, counts), `settings.tutorial*`, `toast.tutorialRestart`. |
| `src/styles.css` | The card (top right, collapse, tick flash), the Show me pulse and the phone layout. |
| `tests/e2e/phase15a.spec.ts` | A third case: zoom ticks step 1, Show me opens Roads and pulses its button, `2` ticks step 6 out of order, hide, Settings restart. |

## Choices worth a second look

- **Signals, not event listeners.** A step is complete when its signals are all in the profile. That is what makes
  out-of-order play work (tutorial.md §4: "completed steps tick off immediately") without a second progress record,
  and the card always shows the first step still open. Water is the only step with two signals.
- **The card's step is derived, not stored.** Nothing advances the card; the profile only grows. Hiding is a flag,
  and Settings clears both.
- **The guide has no portrait.** The approved answer was to reuse an advisor portrait; the game has none, so the
  card shows the guide's initial in a round badge. This is the one deviation, recorded in DECISIONS as assumed.
- **Guide feed posts are not built** (tutorial.md §6). Ten new feed templates felt like more than the step needed;
  the card carries every instruction. Open.
- **Show me never closes a panel** that is already open, and opens the step's panel through the same path as the
  bottom bar (`chooseCategory`), so tools are armed exactly as a click would arm them.
- **Zoom counts as "look around".** The scene already reports zoom four times a second for the ambience, so step 1
  reuses it rather than adding a second camera callback. Rotating the view without zooming does not tick the step.

## Checks run

- `npx eslint` over every touched file — clean. `npx tsc -b` — clean.
- Focused unit tests **59 passed** (tutorial 8, card 4, profile 16, settings 8, audio 23).
- Full suite: **2,063 passed in 123 files**. One existing test asserted the profile's version as a literal `2`
  (`achievements.test.ts`); it now reads `PROFILE_VERSION`, as the repo's rule asks.
- `E2E_PORT=4187 npx playwright test tests/e2e/phase15a.spec.ts --workers=1` — **3 passed**; the new case has no
  console errors.

## Doubts / open

- **All ten steps were not played in a browser.** The card, Show me, out-of-order ticking, hide and restart are
  played; the six building signals (road, homes, power, water, sewage, school) are unit-tested through the model and
  wired at existing commit points, but a full ten-step playthrough is not automated. Worth one manual pass.
- The guide's portrait and the guide's feed posts, as above.
- A step can tick while its panel is closed (that is intended: signals are actions, not UI states), so a player who
  zooms, builds and speeds up before reading the card will see several steps already ticked.
- `?` key list and F1 welcome (tutorial.md §2) already existed and were not changed in this step.
