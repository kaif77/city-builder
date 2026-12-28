# Phase 15 — Polish and explore modes

> **CLAUDE-ONLY PHASE (owner rule, 2026-11-14):** only a Claude model may build or change the walk and drive modes in this phase (the rest of Phase 15 may use other models). Any other model must stop and tell the owner. See AGENTS.md, CLAUDE-ONLY PHASES. **Confirmed for 15B on 2026-11-19** (question #2: no hand-off).

Status: **all of 15A and 15B built (walk and drive on 2026-11-21); waiting for the owner to play it and say "Approve phase 15".** Plan
source: *Agent Build Spec — Original City Builder.md* section 11. The spec pass, the engine gaps and the 39 answers
are in [`docs/reviews/phase-15-spec-pass.md`](../reviews/phase-15-spec-pass.md).

**Goal:** Tutorial, audio, settings, English text polish (other languages are post-MVP), accessibility, graphics presets, photo mode, day/night visuals, seasons and weather, tourism, walk, drive. (Outbreak mode moved to after v1 on 2026-11-13.)

## The split (approved 2026-11-19, question #1)

Phase 15 is two halves. **15A** ships first and needs no Claude-only work; **15B** is the heavy expansion half.

- **15A — settings, onboarding and photo mode:** tutorial, audio, settings shell, accessibility, graphics presets,
  photo mode, day/night polish.
- **15B — the world half:** seasons and weather, tourism, walk mode, drive mode. Walk and drive stay **Claude-only**
  (question #2), so 15B is built by Claude.

## 15A plan (five lines, no building until the owner says go)

1. **Settings shell and preferences:** add Sound, Graphics and Controls sections beside Language; apply the stored
   UI scale (85–130 %) to the HUD and panels; three graphics presets over `detectQuality` with capability auto-pick
   and a once-per-session auto-drop under 25 FPS.
2. **Audio:** a Web Audio engine with master/music/effects/ambience channels, Shift+M mute, CC0 packs logged in
   `ASSETS.md`, simple zoom-faded ambience loops, within the approved 15 MB budget.
3. **Tutorial:** `tutorial.json` with the ten approved steps and their detection hooks, the guide card reusing an
   advisor portrait, "Show me" pulsing the button and opening its panel, free-play-only default and a Settings restart.
4. **Accessibility:** colour-blind palettes and patterns for overlays, zones and the build preview; the Controls
   section remaps every `hotkeys.json` entry except Esc; menus, HUD and panels reachable from the keyboard.
5. **Photo mode and day/night polish:** Shift+P free camera with five tint filters, a time-of-day override that
   leaves the simulation alone, desktop-only 2× PNG download; then the phase's unit and browser cases, the spec
   rows marked tested, a play-test, a review note and a "15A done" report.

## 15A steps

| Step | What | Status |
| --- | --- | --- |
| 1 | Settings shell, UI scale on the HUD and panels, three graphics presets | **done 2026-11-19, unreviewed by Claude** |
| 2 | Audio: Web Audio channels, F2 mute, code-made sounds, ambience, one music loop | **done 2026-11-19, unreviewed by Claude** (one loop, not rotating tracks) |
| 3 | Tutorial: ten steps, guide card, Show me | **done 2026-11-20, unreviewed by Claude** (no portrait art; no guide feed posts) |
| 4 | Accessibility: colour-blind palettes and patterns, remappable keys, keyboard menus | **done 2026-11-20, unreviewed by Claude** (reduced motion left for step 5; map editor scene not covered) — review pass 2026-11-20: road profile/side and camera keys read the player's map |
| 5 | Photo mode and day/night polish | **done 2026-11-20, unreviewed by Claude**; night lights added 2026-11-20 (lamps at dusk, windows one by one) |

**Gap pass 2026-11-20 (unreviewed by Claude):** the four rows the steps left open are now built — the FPS counter
and the once-a-session auto-drop (graphics-settings §2/§4), three music loops with a mix by city size and time plus
a finished-building chime (audio §2), the night change to the ambience (day-night §6), and the guide's portrait and
her ten feed posts (tutorial §6/§16). Note: `docs/reviews/phase-15a-gaps-for-claude-review.md`.
Step 1 left the FPS counter and the auto-drop under 25 FPS for a later step (both need the counter first).
Step 4 left **reduced motion** (the spec's third variant) for step 5, and the colour modes reach the game scene, not
the map editor's own scene. Its review pass (2026-11-20) found and fixed two remap gaps — the road tool's V/M and the
3D camera's WASD — plus the modifier capture and the lost focus after the swap question; see
[`docs/reviews/phase-15a-step4-for-claude-review.md`](../reviews/phase-15a-step4-for-claude-review.md).
Step 5 added photo mode, the time-of-day options and reduced motion; its night window lights and street lamps
(day-night §2) were built the same day and are noted in
[`docs/reviews/phase-15a-step5-night-lights-for-claude-review.md`](../reviews/phase-15a-step5-night-lights-for-claude-review.md).

## 15B steps

| Step | What | Status |
| --- | --- | --- |
| 1 | Seasons and weather: data, engine, effects, panel, save 26 | **done 2026-11-20, unreviewed by Claude** — rain/snow particles, wet roads and roof snow are built; the effects switch is in Settings; the season sun height, Tough × 1.25 and forced scenario weather are still open |
| 2 | Tourism: hotels, attractiveness, visitors, income cap, the Tourism tab | **done 2026-11-21, unreviewed by Claude** — save 27; the decorative tour buses were added the same day (one loop through the landmarks' roadside cells, up to three buses, off with the module); the rail/harbour/airport access terms are open |
| 3 | Walk mode | **done 2026-11-21 (built by Claude)** — F3 / button, fly-down, clock pause, collision, cliff and stuck recovery, ambient people, comfort option, touch stick, footsteps; not built: tunnels have no real sidewalk geometry, no LODs; see `docs/reviews/phase-15b-walk-drive-for-claude-review.md` |
| 4 | Drive mode | **done 2026-11-21 (built by Claude)** — picker with six cars and eight colours, kinematic follower over bridges / viaducts / tunnels, chase and bumper cameras, brake, reset, fall reset, edge turn-back, touch pedals, engine hum, traffic gives way; not built: tyre sounds, gamepad |

## Specs used in this phase

Every spec below must be **approved** before building starts and **tested** before its half is done.

| Spec | Status |
| --- | --- |
| [tutorial](../specs/tutorial.md) | approved 2026-11-19 — 15A |
| [audio](../specs/audio.md) | approved 2026-11-19 — 15A |
| [languages](../specs/languages.md) | approved (English only; other languages moved to post-MVP on 2026-11-14) |
| [accessibility](../specs/accessibility.md) | approved 2026-11-19 — 15A |
| [graphics-settings](../specs/graphics-settings.md) | approved 2026-11-19 — 15A |
| [photo-mode](../specs/photo-mode.md) | approved 2026-11-19 — 15A |
| [day-night](../specs/day-night.md) | approved — 15A polish |
| [seasons-weather](../specs/seasons-weather.md) | approved 2026-11-19 — 15B |
| [tourism](../specs/tourism.md) | approved 2026-11-19, built 2026-11-21 — 15B |
| [walk-mode](../specs/walk-mode.md) | approved 2026-11-19, built 2026-11-21 — 15B, Claude-only |
| [drive-mode](../specs/drive-mode.md) | approved 2026-11-19, built 2026-11-21 — 15B, Claude-only |

## Done when

- Every spec above is marked **tested** in [`/docs/specs/README.md`](../specs/README.md).
- Every validation rule, variant row and lifecycle transition in those specs has a passing test.
- Owner has played the build and approved the phase (each half reported separately).
