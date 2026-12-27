# Phase 16 against the reference (release and quality)

Reference: the classic city-builder this project is measured against (`CityRT Analysis and Recreation Guide.md`,
`CityRT Catalog Data.md`). Phase 16 is not gameplay: it is what makes the game a *release* — speed, offline play,
updates, crash reports, legal pages. The comparison below is about that layer, plus the places where the reference's
behaviour sets an expectation the player will carry over.

| Area | The reference | Terra Nova after Phase 16 | Verdict |
| --- | --- | --- | --- |
| Load | Installed client, tens of MB, minutes on a slow connection | 2.39 MB shell (0.71 MB gzipped), 3.27 MB cached; title screen in about a second on a warm cache | **Better** — browser-sized |
| Offline | Native game, works without a network | Service worker precaches the whole build; reload with the network off draws the title screen and a city can be built and played | **Equal in effect** |
| Install | Download and install an application | Install offered where the browser supports it (Chrome/Edge); a hint elsewhere; no native splash | **Different, acceptable** |
| Updates | Patches the player must find and install | Toast within 30 minutes of a release; the save is written before the reload; never reloads on its own | **Better** |
| A build that will not start | Reinstall | Two failed starts drop the cache, unregister and reload a clean copy; Reset is the deeper recovery | **Different, honest** — a static host cannot serve the old build |
| Crash | Native crash dialog, "send report?" | Crash card instead of a white page; a local 20-entry buffer with no city name; Sentry only when a key exists | **Different, safe** |
| Speed in a big city | Smooth at the sizes it shipped with | 3,000 buildings: day tick 206 ms (256) / 290 ms (384), walk frame 0.02 ms, tour route 0.04 ms; budgets enforce it | **Comparable** — the frame rate at 384 is still the owner's play-test |
| Legal and credits | Manual, credits screen | About / Credits / Privacy / Terms in the game, licences from data, plain language | **Better** |
| Analytics | Telemetry in the native build | None. A player's city never leaves the browser; a crash report contains no city name | **Better for privacy, worse for the owner's insight** |
| Version | Numbered releases | `0.1.0` today; 1.0.0 at MVP approval (owner answer 3) | Open until approval |

## What Phase 16 does not do (kept for later, on purpose)

- No simulation worker, no LOD levels, no GPU-side culling pass (owner answer 24) — the 384 × 3,000 frame rate is a
  report, not a target.
- No background update push: the check runs in the tab, on load, every 30 minutes and on focus.
- No analytics, no session replay, no personal data in any report.
- No translations: English only until the end of the MVP (owner rule 2026-11-14), which is now.

## The one place the wording is thinner than the reference

"Rollback" restores nothing older: it clears a cache that will not start. That is what a static host allows. The About
note says exactly that, and the release checklist keeps the item open until the owner accepts the sentence.
