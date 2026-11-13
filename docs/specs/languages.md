# Languages

Status: approved · Phase: 0 (framework), 15 (translations) · Owner sign-off: ☑ 2026-11-13 · Related: [accessibility](accessibility.md)

## 1. Purpose
Play in your own language. All player-facing text comes from translation files.

## 2. Core functionality
- i18next; keys like `msg.roads.tooSteep`; variables and plurals.
- Launch: English, Sinhala, Tamil (Build Guide); more later.
- Fonts with Sinhala and Tamil glyphs (e.g. Noto Sans Sinhala/Tamil, licence logged).
- Language switch in Settings → Interface; saves the city and reloads text without losing state.
- CI check: no hard-coded strings; missing keys fall back to English and are logged.

## 3. Validation
Not applicable - setting.

## 4. Edge cases
Long Tamil strings: UI must wrap; buttons grow; test at 130 % UI scale. Number/date formats per locale.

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
- Given 130 % scale and Tamil, Then no clipped text in key panels.

## 18. Documentation & sign-off
Status **approved** by the owner on 2026-11-13. Not built yet.

## 19. Variants

| Language | Launch | Font |
| --- | --- | --- |
| English | v1 | UI font |
| Sinhala | v1 | Noto Sans Sinhala |
| Tamil | v1 | Noto Sans Tamil |

## 20. Lifecycle
Not applicable - a setting.

## 21. Combinations & conversions
Not applicable.

## Out of scope
Right-to-left languages in v1.

## Open questions
1. Who translates Sinhala/Tamil?
