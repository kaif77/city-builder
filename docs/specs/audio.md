# Audio

Status: approved 2026-11-19 (owner: all recommended) · Phase: 15A · Owner sign-off: ☑ · Related: [graphics-settings](graphics-settings.md), [accessibility](accessibility.md)

## 1. Purpose
Music and sound make the city feel alive and confirm player actions.

## 2. Core functionality
- The browser's own **Web Audio API** (no library); channels: master, music, effects, ambience; volumes 0–100 %; **Shift+M** toggles mute (M is Budget).
- Music: calm tracks rotating, intensity by city size/time of day.
- Effects: UI clicks, placement pops, road paint, coins at daily close, sirens, construction.
- Ambience: simple loops that fade with zoom (traffic, birds, water), not positional audio.

## 3. Validation
Not applicable - settings only.

## 4. Edge cases
Browser autoplay block: start audio on first click; tab hidden: fade out.

## 5. Controls & UI
Settings → Sound; **Shift+M** key (M is Budget).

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
- Given M, Then mute toggles.
- Given autoplay blocked, Then audio starts on first click.

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐.

**Answers (2026-11-19, owner: all recommended):** music and effects come from **licensed CC0 packs**, each
recorded in `ASSETS.md`; the engine is the browser's **Web Audio API direct** (no Howler, no new dependency); the
mute key is **Shift+M** (M is Budget); ambience is **simple loops that fade with zoom**; the four channel defaults
and the **15 MB** total budget are approved. The repo still has no audio code — only badge `soundKey`s — so this
is entirely new (questions #8–#12).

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
