# Audio

Status: draft · Phase: 15 · Owner sign-off: ☐ · Related: [graphics-settings](graphics-settings.md), [accessibility](accessibility.md)

## 1. Purpose
Music and sound make the city feel alive and confirm player actions.

## 2. Core functionality
- Howler.js; channels: master, music, effects, ambience; volumes 0–100 %; M toggles mute.
- Music: calm tracks rotating, intensity by city size/time of day.
- Effects: UI clicks, placement pops, road paint, coins at daily close, sirens, construction.
- Ambience: positional city sounds by zoom (traffic, birds, water).

## 3. Validation
Not applicable - settings only.

## 4. Edge cases
Browser autoplay block: start audio on first click; tab hidden: fade out.

## 5. Controls & UI
Settings → Sound; M key.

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
