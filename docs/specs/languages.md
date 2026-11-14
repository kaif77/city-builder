# Languages

Status: approved · Phase: 0 (framework; English only), post-MVP (other languages) · Owner sign-off: ☑ 2026-11-13 · Related: [accessibility](accessibility.md)

## 1. Purpose
Play in your own language. All player-facing text comes from translation files.

## 2. Core functionality
- i18next; keys like `msg.roads.tooSteep`; variables and plurals.
- **Owner decision 2026-11-14: English is the only language until the MVP is built (end of Phase 16). Sinhala, Tamil and more come after the MVP.** The original wish (English, Sinhala, Tamil at launch) is kept below as the post-MVP target.
- Post-MVP target: English, Sinhala, Tamil, then more.
- Post-MVP: fonts with Sinhala and Tamil glyphs (e.g. Noto Sans Sinhala/Tamil, licence logged).
- Language switch in Settings → Interface; saves the city and reloads text without losing state.
- Until the MVP, new keys need English only; other-language files are not extended or tested.
- CI check: no hard-coded strings; missing keys fall back to English and are logged.

## 3. Validation
Not applicable - setting.

## 4. Edge cases
Post-MVP: long Tamil strings: UI must wrap; buttons grow; test at 130 % UI scale. Number/date formats per locale.

## 5. Controls & UI
Language dropdown in settings and main menu.

## 6. Feedback
Instant switch.

## 7. Effects on other systems
All UI text, feed templates, tutorial.

## 8. Game balance
Not applicable.

## 9. Game modes
Same.

## 10. Data & saving
Language in preferences; saves are language-neutral (store keys, not text).

## 11. Undo/redo
Not applicable.

## 12. Performance
Language files lazy-loaded (< 200 KB each).

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
This feature.

## 15. Stability & errors
Missing key → English fallback.

## 16. Art & assets
Fonts with licences.

## 17. Testing
- Per language (variants), Given switch, Then every screen shows no missing keys (snapshot).
- CI lint: no literal UI strings.
- Post-MVP: given 130 % scale and Tamil, Then no clipped text in key panels.

## 18. Documentation & sign-off
Status **approved** by the owner on 2026-11-13. The Phase 0 loader, English UI, fallback and key-coverage checks are built and tested on 2026-11-14. Per the owner rule of 2026-11-14, only English is selectable until the MVP; the Sinhala/Tamil files are kept but hidden, and final translation review moves to post-MVP.

## 19. Variants

| Language | Launch | Font |
| --- | --- | --- |
| English | v1 | UI font |
| Sinhala | post-MVP (moved 2026-11-14) | Noto Sans Sinhala |
| Tamil | post-MVP (moved 2026-11-14) | Noto Sans Tamil |
| More | post-MVP | to decide |

## 20. Lifecycle
Not applicable - a setting.

## 21. Combinations & conversions
Not applicable.

## Out of scope
Right-to-left languages in v1.

## Open questions
1. Who translates Sinhala/Tamil? (post-MVP; not needed before then)
