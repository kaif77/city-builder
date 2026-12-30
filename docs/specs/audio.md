# Audio

Status: approved 2026-11-19 (owner: all recommended) · Phase: 15A · Owner sign-off: ☑ · Related: [graphics-settings](graphics-settings.md), [accessibility](accessibility.md)

## 1. Purpose
Music and sound make the city feel alive and confirm player actions.

## 2. Core functionality
- The browser's own **Web Audio API** (no library); channels: master, music, effects, ambience; volumes 0–100 %; **F2** toggles mute (M is Budget and Shift+M is road side).
- Music: calm tracks rotating, intensity by city size/time of day.
- Effects: UI clicks, placement pops, road paint, coins at a daily close that gained, two low notes after one that lost, sirens, construction.
- Ambience: simple loops that fade with zoom (traffic, birds, water), not positional audio.

## 3. Validation
Not applicable - settings only.

## 4. Edge cases
Browser autoplay block: start audio on first click; tab hidden: fade out.

## 5. Controls & UI
Settings → Sound; **F2** key (M is Budget and Shift+M is road side).

## 6. Feedback
This feature is feedback.

## 7. Effects on other systems
None.

## 8. Game balance
Not applicable.

## 9. Game modes
Same.

## 10. Data & saving
Volumes in preferences.

## 11. Undo/redo
Not applicable.

## 12. Performance
≤ 24 simultaneous sounds; compressed audio < 15 MB total, streamed music.

## 13. Platforms & inputs
All browsers; iOS unlock on touch.

## 14. Languages & accessibility
Visual alternatives for all important sounds (alerts have text).

## 15. Stability & errors
Missing file → silent, logged.

## 16. Art & assets
Licensed or original music/SFX; licences in `ASSETS.md`.

## 17. Testing
- Per channel (variants), Given volume 0, Then that channel silent.
- Given F2, Then mute toggles.
- Given autoplay blocked, Then audio starts on first click.

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐.

**Answers (2026-11-19, owner: all recommended):** the engine is the browser's **Web Audio API direct** (no Howler,
no new dependency); ambience is **simple loops that fade with zoom**; the four channel defaults and the 15 MB total
budget are approved. **Built 2026-11-19:** every sound is **generated in code** (oscillator tone bursts, a filtered
noise ambience loop) instead of downloaded packs — original, no files, no licences (recorded in `ASSETS.md`); this
is the one change from the approved answer, made because the sound design is ours and nothing needs downloading.
The mute key is **F2**, not Shift+M: Shift+M is already `road.sideShift` in `src/data/hotkeys.json`.
**Built 2026-11-20 (gap pass):** three calm loops (morning 72 bpm, calm 66, evening 60) chosen by the game hour,
a mix that grows with the city (0.75 → 1.0 at 20,000 people) and drops to 60 % at night, and a **construction**
chime when a building finishes. A track change waits for the loop boundary.
Questions #8–#12 in `docs/reviews/phase-15-spec-pass.md`.

## 19. Variants

| Channel | Default |
| --- | --- |
| Master | 100 % |
| Music | 70 % |
| Effects | 100 % |
| Ambience | 80 % |

## 20. Lifecycle
Locked (before first interaction) → Playing ⇄ Muted.

| From | To | Condition |
| --- | --- | --- |
| Locked | Playing | first user gesture |

## 21. Combinations & conversions
Not applicable.

## Out of scope
Voice acting.

## Open questions
1. Music source (commissioned vs licensed)?
