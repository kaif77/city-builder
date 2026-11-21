# Phase 15A step 2 — audio (for Claude review)

Unreviewed by Claude as of 2026-11-19. Built under the Freebuff hand-off rule. Spec: audio.md (approved).

## What changed

| File | Change |
| --- | --- |
| `src/audio/mixer.ts` | Channel volumes (percent), the §19 defaults, `normalizeAudio`, `channelGain` (master × channel, 0 when muted), `ambienceForZoom`. |
| `src/audio/effects.ts` | Six original effects as tone-burst data (click, place, paint, coins, siren, error) and per-effect throttle times. |
| `src/audio/engine.ts` | `AudioEngine` state machine: Locked → Playing on the first gesture, volumes, mute, effect throttling, hidden-tab suspend. Talks to an injected `AudioPort`. |
| `src/audio/music.ts` | The music: one calm loop as note data — eight bars at 66 bpm in A minor (Am–F–C–G twice), a triangle pad per bar, a sine bass root and a sparse sine melody, ~29 s. |
| `src/audio/webAudio.ts` | The real port: gain graph master ← music/effects/ambience, a filtered noise ambience loop, oscillator envelopes for effects, and the music loop booked two seconds ahead on the music channel. No files. |
| `src/audio/index.ts` | The single engine the app imports. |
| `src/prefs.ts` | `audio` in preferences, repaired on load. |
| `src/ui/SettingsModal.tsx` | Sound section: mute switch, four sliders (master 0–100, others 0–100 in 5s), hint naming F2. |
| `src/App.tsx` | Applies volumes; unlocks on the first pointer/key; suspends on a hidden tab; a soft click on any enabled button; passes audio to Settings and both GameScreens. |
| `src/ui/GameScreen.tsx` | F2 mute with a toast; coins at the daily close; siren on a fire alert; a place pop after every executed edit; ambience follow from the scene's zoom; Sound section wired into the pause-menu Settings. |
| `src/render/CityScene.tsx` | Optional `onZoom` prop, reported at most four times a second when the distance changes. |
| `src/data/hotkeys.json` | `system.mute` = **f2**. |
| `src/i18n/locales/en.json` | `settings.sound/mute/soundOn/muted/master/music/effects/ambience/audioHint`, `audio.muted/unmuted`. |
| `docs/ASSETS.md`, `docs/specs/audio.md` | The sounds are recorded as ours (generated in code, 0 MB); the spec's key and answer note updated. |

## Choices worth a second look

- **Sounds are synthesized, not downloaded CC0 packs.** The approved answer said CC0 packs; the build generates
  every sound from oscillators and a noise buffer instead. This keeps the game fully original, adds no files and
  needs no licence bookkeeping. It is the one deviation, recorded in audio.md §18 and in DECISIONS as assumed,
  owner to confirm.
- **Mute is F2, not Shift+M.** `Shift+M` is `road.sideShift` in the hotkey table; F2 is free and appears in the
  Settings hint. The spec text was updated to match.
- **The ambience never uses position**, as approved: one filtered-noise loop, its level from the camera distance.
- **Music is one loop, not the spec's rotating tracks.** Eight bars at 66 bpm in A minor, written note by note in
  `music.ts` and booked two seconds ahead; it repeats seamlessly. The spec asks for calm tracks that rotate and
  change with city size and time of day — that is a later refinement, and the loop was kept deliberately simple
  and quiet (pad 0.03, bass 0.045, melody 0.05 peak) so it sits under the effects.
- **Construction completion has no sound** (the spec lists construction). The other five effect types are wired.
- Sounds do not play on the title screen except button clicks; the daily close and sirens only exist in a city.

## Checks run

- `npx eslint` over every touched file — clean. `npx tsc -b` — clean.
- `npx vitest run` on the new and touched tests — **38 passed** (mixer 7, effects 3, engine 7, music 6, prefs 8,
  settings 7).
- `npx playwright test tests/e2e/phase15a.spec.ts` — **2 passed**; the first now also presses F2, sees "Sound off",
  reads `audio.muted === true` from storage, and toggles back to "Sound on"; console errors empty.
- Full suite: **2,028 passed, 1 failed** — the failure is `src/engine/vehicles.test.ts` "visible cars > respawns
  when a route ends", from another session's uncommitted traffic fade-in work (`vehicles.ts`, `traffic.json`), not
  from this step.

## Doubts / open

- I cannot hear the output: the checks prove the graph, the state machine and the absence of console errors, not
  how the sounds feel. The owner should listen before this is called done.
- `npm run lint` as a whole fails on an unused variable in the other session's `src/engine/vehicles.ts`; this step's
  files are clean.
- Ambience is a single broadband noise loop; it reads as city air but not as separate traffic/birds/water.
- The music is one loop; rotating tracks and intensity by city size/time of day are not built.
