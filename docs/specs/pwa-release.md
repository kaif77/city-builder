# PWA & Release

Status: draft · Phase: 16 · Owner sign-off: ☐ · Related: [saves](saves.md), [performance](performance.md)

## 1. Purpose
Ship the game publicly: installable, works offline, with crash reporting, privacy pages and a credits screen.

## 2. Core functionality
- PWA: manifest, service worker caching game files; install prompt; offline play after first load.
- Hosting: Cloudflare Pages or Netlify, preview link per push.
- Crash reporting (e.g. Sentry free tier) without personal data.
- Privacy policy and terms (plain language, owner reviews), linked from main menu.
- Credits/About screen listing asset licences (from `ASSETS.md`).
- Privacy-friendly analytics (anonymous).
- Update flow: "A new version is ready — reload" toast; saves migrated.

## 3. Validation
Not applicable for players. Release checklist must be all ticked.

## 4. Edge cases
Offline first launch: "Connect once to download the game." Update while playing: never force reload.

## 5. Controls & UI
Install button in menu; About screen; Privacy link.

## 6. Feedback
Update toast.

## 7. Effects on other systems
Caching affects asset loading.

## 8. Game balance
Not applicable.

## 9. Game modes
Same.

## 10. Data & saving
Service worker version; saves unaffected.

## 11. Undo/redo
Not applicable.

## 12. Performance
First load ≤ 25 MB before play; rest lazy.

## 13. Platforms & inputs
Chrome, Edge, Firefox, Safari; Android/iOS add-to-home.

## 14. Languages & accessibility
Privacy pages translated.

## 15. Stability & errors
Service worker rollback if a broken release is detected.

## 16. Art & assets
App icons (all sizes), splash.

## 17. Testing
- Given first load then offline, Then the game opens and plays.
- Given a new version, Then the toast shows and the save loads after reload.
- Given a thrown test error, Then it appears in crash reporting.

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐.

## 19. Variants

| Platform | Install path |
| --- | --- |
| Desktop Chrome/Edge | install button |
| Android | add to home screen |
| iOS Safari | share → add to home |
| Firefox desktop | bookmark (no install) |

## 20. Lifecycle
Not installed → Installed → Update available → Updated.

| From | To | Condition |
| --- | --- | --- |
| Installed | Update available | new service worker |

## 21. Combinations & conversions
Not applicable.

## Out of scope
App stores, paid extras (only if owner asks).

## Open questions
1. Domain name?
2. Analytics provider?
