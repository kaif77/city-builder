# PWA & Release

Status: approved · Phase: 16 · Owner sign-off: ☑ 2026-11-21 (all 25 recommendations) · Related: [saves](saves.md), [performance](performance.md)

> **Spec pass 2026-11-21, answered the same day.** Every claim below was checked against the engine. The game had
> **no** service worker, manifest, app icon, crash report or analytics code when this spec was written; the build is a
> plain Vite bundle in `dist/`. **The owner answered all 25 questions with the recommended option on 2026-11-21**
> ("take all 25 recommendations") and marked this spec **approved**; every PROPOSED number below is now signed off.
> The rows marked **REVIEW** are kept as a record of what is thinner than the wording suggests, with the approved
> handling next to each. The questions and the reasoning are in `docs/reviews/phase-16-spec-pass.md`.

## 1. Purpose
Ship the game publicly: installable, works offline, with crash reporting, privacy pages and a credits screen.
A player opens one link, the game downloads once, they can add it to their home screen, play on a train with no
signal, and the owner can see errors that happened on machines they never touched — without collecting anything
about the player.

## 2. Core functionality

**a. PWA: manifest, service worker caching game files; install prompt; offline play after first load.**
- `public/manifest.webmanifest` (new): name "Terra Nova", short name "Terra Nova", `start_url` `/`, `scope` `/`,
  `display` `standalone`, background `#23303a`, theme `#23303a` (matches `index.html`), the icons of §16, and
  `orientation` `any` (the game already plays at 375 px wide and wider).
- A service worker (`public/sw.js`, hand-written — PROPOSED, question 4) registers **only in the production build**
  (`import.meta.env.PROD`), so the dev server's hot module reload is never cached.
- On install it precaches the built shell: `index.html`, the hashed `assets/*.js` and `assets/*.css`, the map worker
  chunk, the two language chunks (`si`, `ta`), the manifest, the icons and the 69 thumbnails in `dist/thumbs`
  (PROPOSED: precache everything, question 5 — the whole build is 3.0 MB / 73 files today).
- Fetch: hashed `assets/*` and `thumbs/*` are **cache-first** (their names change when they change); `index.html`
  and any navigation are **network-first with a cache fallback**, so the newest build wins when online and the
  cached shell still answers offline. Everything else is network, falling back to cache.
- An install button appears in the title screen only when the browser offers `beforeinstallprompt`
  (Chrome, Edge, Android). Firefox desktop and iOS Safari have no such event; they read the per-platform table in
  About instead (§19). No nagging banners.
- Offline play after the first load needs nothing else: the whole game is client-side and the album is IndexedDB.

**b. Hosting: Cloudflare Pages or Netlify, preview link per push.** (Owner's original wording.)
- The build is a static SPA (`npm run build` → `dist/`, 3.0 MB): any static host serves it. The host is question 1.
- `vite build` has no `base` override today, so the game must sit at the domain root (`/`), not in a sub-folder.
  Changed 2026-12-30: `TERRA_NOVA_BASE=/city-builder/` builds it for a sub-folder, and GitHub Pages publishes `main` (`docs/DECISIONS.md`).
- REVIEW: "preview link per push" is a Cloudflare Pages / Netlify / Vercel feature that needs the owner's account
  connected to the Git repo. The agent-managed Freebuff Sites path deploys on request instead (no per-push hook).
  The spec keeps the per-push preview only if the owner picks a Git-connected host.

**c. Crash reporting (e.g. Sentry free tier) without personal data.**
- Today there is **no** error capture at all: no `window.onerror`, no `unhandledrejection` handler, no React error
  boundary (`src/main.tsx` renders `App` bare). AGENTS.md has required this since Phase 4; it is Phase 16's job.
- PROPOSED: `@sentry/browser` loaded as a **lazy chunk** after the title screen is interactive, configured with
  `sendDefaultPii: false`, no Session Replay, no tracing, `beforeSend` stripping the city name, save contents and any
  player text, and sampling the same error once a session. Sentry's free Developer plan is 1 user, 5,000 errors a
  month, 30-day retention (checked 2026-11-21).
- PROPOSED: a local ring buffer of the last 20 errors in `localStorage` (`terra-nova.errors`), shown in About behind
  a "Copy error details" button, so the owner can paste a report even with no service configured.
- Numbers live in a new `src/data/release.json`: `crash.sampleRate`, `crash.bufferSize`, `crash.dsn` (empty by
  default — the game runs fine without it).

**d. Privacy policy and terms (plain language, owner reviews), linked from main menu.**
- Two new screens, `PrivacyScreen` and `TermsScreen`, opened from the title screen footer (next to the existing
  footer line) and from About. Their text is i18n keys (`legal.privacy.*`, `legal.terms.*`) written by the agent for
  the owner to read and correct; the owner's edits are final.
- The privacy page states the facts the engine can prove: cities, maps and settings stay in this browser
  (IndexedDB / localStorage); there are no accounts, no cookies for tracking, no ads; the analytics beacon (if any)
  is aggregate and cookieless; error reports carry the app version, the save version, the graphics preset and the
  last error lines, never the city or the player; clearing site data deletes the cities.

**e. Credits/About screen listing asset licences (from `ASSETS.md`).**
- `AboutScreen`: name, version (from `src/data/release.json`, PROPOSED `version` + `build`), the sentence "All art,
  music, sound and code in this game were made for it", the runtime libraries with their licences (React, React DOM,
  i18next, react-i18next and three.js — all MIT), a link to Credits (full list built from the `ASSETS.md` rows,
  copied into `src/data/credits.json` so it is testable), and the Privacy and Terms links.
- `ASSETS.md` records every asset as "Ours (4BEX)"; there are **no third-party art, sound or model files** today,
  so credits list our own work plus the five MIT libraries.

**f. Privacy-friendly analytics (anonymous).**
- PROPOSED: Cloudflare Web Analytics — free, cookieless, no client-side state and no fingerprinting (checked
  2026-11-21), enabled with one beacon script on the host's side or one snippet in `index.html`. It needs the owner's
  Cloudflare account. If the owner does not want an account before the MVP review, no analytics ships and this row
  is marked as deferred (question 12).

**g. Update flow: "A new version is ready — reload" toast; saves migrated.**
- The build writes `release.json` (`version`, `build`, `builtAt`) — PROPOSED, generated by a small build script.
- The service worker keeps each build in its own cache (`terra-nova-<build>`). A new build's worker installs, then
  **waits**: it never calls `skipWaiting` on its own.
- The page checks for an update on load, every 30 minutes and when the tab becomes visible again (PROPOSED). When a
  waiting worker is found, one toast appears: `msg.release.updateReady` "A new version is ready." with a
  `msg.release.reload` "Reload now" button.
- Tapping Reload **saves the city first** through the existing autosave path (`saves.md`), then tells the waiting
  worker to take over and reloads. Nothing is ever reloaded without the player tapping, and never mid-drag.
- Saves are unaffected: the save file keeps its version and its migrations (`saves.md`), so an old city opens in the
  new build.

## 3. Validation

For players there is almost nothing to block — this is shipping, not building. These are the cases that still need
a rule and an exact message (all new keys in `src/i18n/locales/en.json`):

| Case | Rule | i18n key | English text |
| --- | --- | --- | --- |
| First visit with no signal and nothing cached | The shell is not in any cache; the page cannot load | `msg.release.offlineFirst` | "Connect once to download the game, then it works offline." |
| Install pressed on a browser with no install event (Firefox desktop) | The button is not drawn; About shows the table instead | `msg.release.noInstall` | "This browser plays Terra Nova in a tab. Use Chrome or Edge to install it, or your phone's browser to add it to the home screen." |
| Install pressed on iOS Safari | No `beforeinstallprompt`; About shows the steps | `msg.release.installHintiOS` | "On iPhone or iPad, tap Share, then Add to Home Screen." |
| Update toast tapped while a city is open and dirty | Save first, then reload; if the save fails the reload is cancelled | `msg.release.saveThenReload` | "Saving your city before the update…" |
| The cache cannot store the files (quota, private browsing) | The game plays online; one line in About says so | `msg.release.cacheFull` | "The game could not keep its files for offline play. It still plays, but needs a connection next time." |
| Reset the app | Asks first; cities, maps and profile stay, settings go back to default | `msg.release.resetConfirm` | "Reset the app? Your cities and maps stay. Settings go back to their defaults." |
| Error details copied | Confirmation, no sound | `msg.release.copied` | "Error details copied." |

**Release checklist (must be all ticked before the owner is told the phase is done).** Every row becomes a test or
a checked fact in `docs/reviews/phase-16-release-checklist.md`:

| # | Check |
| --- | --- |
| 1 | `tsc -b`, eslint, the whole unit suite and the build are clean on the released commit. |
| 2 | The built game opens from the host's URL, console empty, at 1440 px and 375 px. |
| 3 | Offline: after one visit, a reload with the network off opens the title screen and plays a city. |
| 4 | Install: Chrome/Edge offer the install button; the installed window opens standalone with the right icon. |
| 5 | Update: a new build raises one toast; Reload saves the city and the city still opens afterwards. |
| 6 | Old save: a `.city` file from save version 27 opens in the released build. |
| 7 | Crash report: a deliberately thrown test error appears in the error service with no city name in it. |
| 8 | Privacy and Terms open from the title screen and read correctly; they state what the code actually does. |
| 9 | Credits list every library licence and link to `ASSETS.md`'s asset groups. |
| 10 | The first load is under the §12 budget (measured, not estimated). |
| 11 | The performance targets of `performance.md` are measured on a 3,000-building city and recorded. |
| 12 | The owner has played the hosted build and said it is ready. |

## 4. Edge cases

| Area | Situation | What happens |
| --- | --- | --- |
| Offline, first launch | No cache, no connection | The browser's own offline page; the game cannot show its own message before it is downloaded. README/first-visit copy says "connect once". REVIEW: the message in §3 can only be shown by a page that is already cached, so it belongs on the *second* visit when the cache was cleared — the honest v1 puts the sentence on the store/link page and in About. |
| Offline, later | Airplane mode, train, tunnel | Title screen, album, a saved city, the map editor, a new city (all client data) work; only Sentry and analytics are skipped. |
| Update while playing | Toast while a city runs | Nothing changes until the player taps Reload; the old build keeps running. If they ignore it, the toast goes and comes back next check (PROPOSED: at most once every 30 minutes). |
| Update mid-drag or in a dialog | Player is mid street-drag or a modal is open | The toast waits: it is queued until the pointer is up and no modal is open. |
| Two tabs / two installed windows | The same city open twice | The existing two-tab write lock (`tabLock.ts`) already makes the second window read-only; the update toast behaves the same in both. |
| Private browsing / blocked storage | IndexedDB and localStorage throw | The album already falls back in memory; the service worker may fail to cache — the §3 `cacheFull` line appears and the game still plays online. |
| Service worker unsupported | Old browser, or `file://` | The game plays normally online; no install button; About says so. |
| Storage quota | The cache fills the browser's quota | Install silently keeps a smaller precache (shell + assets, no thumbnails) and cards load from the network; `cacheFull` only if even that fails. |
| Broken new build | The new build throws during startup | Rollback (§15): the second failed boot restores the previous cache and shows one line in About. |
| Old worker, new page | A page from build A talks to a worker from build B | The page only messages the worker it registered; a waiting worker is never activated without the toast. |
| Clock and time zone | Update check times | The 30-minute check uses `performance.now`, not the wall clock. |
| Save/load | Loading a city saved before the update | Save version 27 opens; migrations run as today. Nothing in the PWA touches the save. |
| Language | Sinhala/Tamil chunk not yet cached | Cached on first use; precached at install too (8 KB each). |
| Interruptions | Esc, tab hidden, phone lock | No update is applied while hidden; the check resumes on `visibilitychange`. |
| Map editor / test play | Offline | Both work; the library and drafts are in IndexedDB. |

## 5. Controls & UI

- **Title screen:** one new row under the language picker — `Install` (`msg.release.install`, only when the browser
  offers it), and a footer row of three text buttons: `About`, `Privacy`, `Terms`. The existing footer keeps its
  line. No new keyboard shortcut.
- **About screen** (modal, keyboard-trapped like Settings, closes on Esc): name, version and build date, the
  "made for this game" sentence, the library list, Credits, Privacy, Terms, `Reset the app`, `Copy error details`
  (only when the local error buffer has something).
- **Update toast:** bottom-centre, above the HUD, one action button; dismissible; `role="status"` so a screen reader
  announces it; never steals focus; never appears over photo mode's panel (PROPOSED: hidden while photo mode is on).
- **Touch:** the toast and the About buttons are at least 44 px tall; the title screen's new row wraps at 375 px.
- **Installed window:** `display: standalone`; the game's own title screen is the start; there is no browser back
  button, so the existing Esc / pause paths are the only way out of a city (already true).

## 6. Feedback

- Update toast (one at a time), install success (`msg.release.installed` "Terra Nova is installed." — no sound),
  the copied confirmation, and the About version line.
- No new sounds: the service worker, install and update are silent except the existing button click.
- The first offline visit shows the game's normal `LoadingScreen`.

## 7. Effects on other systems

| System | Direction | Effect |
| --- | --- | --- |
| Saves / album | PWA → saves | The service worker must never cache save traffic (there is none — IndexedDB). Clearing site data deletes cities; the privacy page says so. |
| Autosave | update → saves | Tapping Reload flushes the save before the reload. |
| Languages | PWA → i18n | `si` / `ta` chunks are separate files; both are precached so a language switch works offline. |
| Thumbnails | PWA → UI | 956 KB of PNGs; precached (question 5) so cards look right offline. |
| Audio | PWA → audio | Unlock still needs a gesture; an installed window counts as a browser tab. |
| Grants/performance | PWA → performance | The SW adds one cache lookup per asset; the update check is idle work every 30 minutes. |
| Crash reporting | all systems → release | The error handler wraps startup and the scene; a scene crash must not take the city with it (error boundary keeps the HUD and offers Save). |
| Map editor / library | PWA → editor | Drafts and maps live in the same database; both work offline; the one-minute draft prompt is unaffected. |

## 8. Game balance

Not applicable - shipping adds no costs or rewards and no simulation rule changes. One exploit to note: none found.
The service worker cannot alter the city or the economy; a player with offline play has no advantage because there
is no multiplayer, no leaderboard and no clock that rewards idling (the clock is the player's own).

## 9. Game modes

Same in every mode. Sandbox, Classic, Tough, scenarios, the map editor and test play all load from the same shell.
The update toast and About work everywhere; nothing in the release layer reads the mode.

## 10. Data & saving

- **The save format does not change in this phase.** Save version stays 27 (`src/data/saves.json → currentVersion`)
  unless another piece of Phase 16 changes it; any change carries a migration and a test (`saves.md`).
- New non-save data: `src/data/release.json` (`version`, `build`, `builtAt`, `crash.dsn`, `crash.bufferSize`,
  `crash.sampleRate`, `updateCheckMinutes`, `cachePrefix`), all PROPOSED except the version, which follows
  `package.json` at release.
- Service worker state: one cache per build (`terra-nova-<build>`), plus `terra-nova-meta` holding
  `lastGoodBuild` and `bootFailures`. Old caches are deleted only after a new build has booted once
  (PROPOSED: question 18).
- Preferences (`localStorage`) and the album (IndexedDB, database version 2 with `cities` and `customMaps` stores) are
  untouched by install and update; `Reset the app` clears caches and preferences, never the album.
- The privacy page names exactly these three stores.

## 11. Undo/redo

Not applicable - nothing here is a build action, so nothing enters the undo stack. `Reset the app` is **not**
undoable as a whole, which is why it asks first and why it deliberately leaves cities, maps and the profile alone.
A player who wants their settings back can set them again or use the existing Reset in Settings → Controls.

## 12. Performance

Measured on the current build (2026-11-21, `dist/`):

| File | Raw | Gzipped |
| --- | --- | --- |
| `assets/index-*.js` | 2.00 MB | 574 KB |
| `assets/index-*.css` | 84 KB | 16 KB |
| `assets/mapWorker-*.js` | 44 KB | 11 KB |
| `index.html` | 0.5 KB | 0.3 KB |
| 69 thumbnails (`thumbs/`) | 956 KB | (PNG, already compressed) |
| **Whole build** | **3.0 MB, 73 files** | about 1.6 MB over the wire |

- The approved first-load budget stays: **≤ 25 MB before play** (owner's line) — the shell is about 0.6 MB gzipped,
  and precaching everything adds the 956 KB of thumbnails, still a fraction of it.
- PROPOSED new CI budget in `src/data/release.json → budgets`: shell ≤ 3 MB raw / ≤ 800 KB gzipped, whole precache
  ≤ 6 MB, so a future dependency cannot quietly double the download. A unit test reads the `dist` sizes.
- The service worker adds no per-frame cost; the update check is a `fetch` of `sw.js` (no-cache) on load, every
  30 minutes and on visibility, at most a few KB.
- The installed launch is the same as a warm browser cache: shell from disk, then the 3D scene. First frame is
  unchanged from today's `npm run preview`.
- 384×384 with 3,000 buildings is the performance spec's job, not this layer's; this spec only must not make it worse.

## 13. Platforms & inputs

| Platform | Install path | Offline | Update toast | Notes |
| --- | --- | --- | --- | --- |
| Desktop Chrome / Edge | install button (`beforeinstallprompt`) | yes | yes | standalone window, own icon |
| Android Chrome / Edge / Samsung | install button, or menu → Add to Home screen | yes | yes | maskable icon used |
| iOS / iPadOS Safari | Share → Add to Home Screen | yes | yes (no install event) | no `beforeinstallprompt`; splash is the game's `LoadingScreen`; storage may be evicted after long disuse |
| macOS Safari 17+ | File → Add to Dock | yes | yes | behaves like an app window |
| Desktop Firefox | bookmark only, no install | yes (tab) | yes | `REVIEW`: no install path, as the spec's own table says |
| Every browser, no SW | plays online | no | yes | shell from the HTTP cache only |

Mouse, keyboard, touch and gamepad-less play are unchanged. The About and Legal screens must be keyboard-only
usable (Esc closes, Tab is trapped, focus returns to the opener) like Settings already is.

## 14. Languages & accessibility

- "Privacy pages translated" (owner's line) conflicts with the standing rule in `AGENTS.md`: **English only until
  the MVP ends**, and the MVP ends with this phase. REVIEW: the pages ship with every string as an i18n key, English
  only now; `si` and `ta` arrive in the first post-MVP language pass, like the rest of the game.
- All new strings are i18n keys; the existing `noLiteralText` test keeps that honest.
- The About, Privacy and Terms screens follow the accessibility spec: UI scale from the root font size, 3 px focus
  ring, focus trapped and restored, Esc closes, colour modes do not matter (no colour carries meaning there).
- The update toast is `role="status"`, reachable by keyboard, and does not move focus.
- Long text wraps: the legal pages are plain paragraphs at 375 px with no horizontal scroll.

## 15. Stability & errors

- **Crash capture:** the Sentry SDK (lazy chunk, PROPOSED) plus a React error boundary around `GameScreen` and
  `App`, so a scene error shows a small "Something went wrong — save your city" card with the existing Save button
  instead of a black screen. Startup errors before React mounts are caught by `window.addEventListener('error')` and
  `'unhandledrejection'`.
- **Data on a crash:** the album's autosave already runs every real minute and on `pagehide`; the boundary offers a
  manual save first. A crash never writes a half city: `captureSave` builds the whole `SaveData` before writing.
- **Service worker rollback if a broken release is detected** (owner's line): PROPOSED rule — the new build's worker
  activates, the page records a boot attempt; two failed boots inside 15 seconds each (a marker written before React
  mounts, cleared once the title screen renders) restore the previous build's cache and unregister the new worker
  once. About then shows one quiet line: "The last update did not start, so the game went back to the previous
  version." `lastGoodBuild` is only replaced by a build that booted.
- **Manual escape hatch:** `Reset the app` in About (asks first, keeps the album) clears caches, the worker and
  preferences — the fix for any cache state a player can reach.
- **No city is ever at risk:** the release layer touches no save code; the worst case is losing the cache, not the city.

## 16. Art & assets

- **App icons (all sizes)** (owner's line): PROPOSED set — `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`
  (safe area 80 %), `apple-touch-icon-180.png`, `favicon-32.png` and `icon.svg`. All drawn from the game's own title
  mark (the ◇ diamond and the title sky colours), generated by a script (`scripts/gen-icons.mjs`, Playwright like
  `gen-thumbs.mjs`) so they are reproducible and ours. No generated-image service, no third-party icon pack.
- **Splash** (owner's line): REVIEW — iOS startup images need a dozen fixed sizes and are fragile. PROPOSED: no
  native splash; the game's existing `LoadingScreen` is the splash, and the manifest's `background_color` gives the
  installed window the right colour before first paint.
- Every new file is added to `docs/ASSETS.md` with "Ours (4BEX)".
- Detail bar / LODs: not applicable - icons and a manifest are not 3D art. No model or texture is added.

## 17. Testing

Given / When / Then, one per rule, variant row and lifecycle transition (owner's original three kept first):

1. **Given** a first load, **When** the network is then turned off and the page reloaded, **Then** the title screen
   opens and a saved city plays. *(owner's row)*
2. **Given** a new version, **When** the app checks, **Then** one toast shows and the save loads after reload.
   *(owner's row)*
3. **Given** a thrown test error, **Then** it appears in crash reporting. *(owner's row)*
4. Given a build without a DSN, **When** an error is thrown, **Then** nothing is sent and the local buffer holds it.
5. Given a city open and dirty, **When** Reload is tapped, **Then** the city is saved before the reload and opens
   again in the new build.
6. Given a city open, **When** an update is available, **Then** nothing reloads on its own for 10 minutes of play.
7. Given a browser with no install event (Firefox), **Then** no install button is drawn and About shows the table.
8. Given iOS Safari, **Then** About shows the Share → Add to Home Screen steps.
9. Given an installed window, **Then** it opens at `/` in standalone mode with the 192/512 icons and the theme
   colour.
10. Given cache storage that refuses writes, **Then** the game still plays and `cacheFull` is shown in About.
11. Given two failed boots of a new build, **Then** the previous cache is restored and About says so.
12. Given `Reset the app` confirmed, **Then** caches and preferences are cleared and the album still lists the city.
13. Given the built `dist/`, **Then** its sizes are inside the `release.json` budgets.
14. Given the About screen opened by keyboard only, **Then** focus is trapped, Esc closes and focus returns.
15. Given `npm run dev`, **Then** no service worker is registered (hot reload never cached).
16. Given an offline app with Sinhala/Tamil selected, **Then** the language still loads from the precache.

## 18. Documentation & sign-off

Status **approved 2026-11-21** — the owner answered all 25 questions with the recommended option and said "go".
Owner sign-off ☑.

| # | Question | Answer (2026-11-21) |
| --- | --- | --- |
| 1 | Host | Freebuff Sites now; Cloudflare Pages later if per-push previews are wanted |
| 2 | Domain | Ship on the host's address; buy a name after the MVP review |
| 3 | Version | 1.0.0 when the owner approves the MVP |
| 4 | Service worker | Hand-written, no new dependency |
| 5 | Offline scope | Everything, thumbnails included |
| 6 | Update | Check on load / 30 min / visibility; one toast; save before reload; never automatic |
| 7 | Install button | Only where the browser supports it; About holds the per-browser table |
| 8 | Phone nudge | Only in About |
| 9 | Crash reporting | Sentry free (owner's account) with the local buffer as the fallback |
| 10 | Report contents | Version, save version, map size, preset and the last error lines — no city, save or typed text |
| 11 | Local error list | Last 20 errors + "Copy error details" in About |
| 12 | Analytics | Cloudflare Web Analytics if the owner makes an account, otherwise none |
| 13 | Privacy contact | A dedicated address once the domain exists; the owner's email until then |
| 14 | Terms | A short plain-language Terms beside Privacy |
| 15 | Credits | Our own work plus the five MIT libraries and the `ASSETS.md` groups |
| 16 | Legal languages | English now; Sinhala and Tamil in the first post-MVP pass |
| 17 | Icons and splash | Six icons from our title mark; no native splash |
| 18 | Broken-update net | Last good build restored after two failed boots, plus Reset |
| 19 | First-load budget | 25 MB stays as the hard limit, with the CI size checks |
| 20 | Update toast in a city | Yes, postponed during drags and panels, hidden in photo/walk/drive |

This spec is marked **built** and then **tested** in `docs/specs/README.md` when the rows of §3 and §17 pass.
Related: [saves](saves.md), [performance](performance.md), `docs/ASSETS.md`,
`docs/standards/FEATURE_STANDARD.md`.

## 19. Variants

| Platform | Install path | Offline | Icon used | Update toast |
| --- | --- | --- | --- | --- |
| Desktop Chrome/Edge | install button | yes | 192 / 512 | yes |
| Android (Chrome, Edge, Samsung) | add to home screen, or install button | yes | maskable 512 | yes |
| iOS Safari | share → add to home | yes | apple-touch 180 | yes |
| macOS Safari 17+ | add to dock | yes | 192 / 512 | yes |
| Firefox desktop | bookmark (no install) | yes, tab only | favicon 32 | yes |
| Any browser, service worker blocked | none | no | favicon 32 | no (no worker to compare) |

## 20. Lifecycle

```
Not installed → First load (downloading the shell) → Ready (cached, no worker waiting)
   → Installed (standalone window) ⇄ Offline (no connection)
   → Update available (new worker waiting) → Reloading (city saved) → Updated
   → Rolled back (two failed boots) → Ready
   → Reset (About) → First load
```

| From | To | Condition | What blocks it | Saves and money |
| --- | --- | --- | --- | --- |
| Not installed | First load | the player opens the URL | no connection and no cache | none yet |
| First load | Ready | the worker installed and the title screen rendered | install failed (quota) → still Ready, online only | untouched |
| Ready | Installed | player taps Install (or the OS's Add to Home Screen) | browser has no install path (Firefox) | untouched |
| Installed | Offline | the connection drops | — | untouched; the city keeps running |
| Offline | Installed | connection returns | — | untouched |
| Installed | Update available | a new build is deployed and the check finds a waiting worker | no waiting worker | untouched |
| Update available | Reloading | the player taps Reload | the save fails → reload cancelled, stays on the old build | saved once before the reload |
| Reloading | Updated | the new worker activates and the page reloads | — | untouched (same save, new build) |
| Update available | (dismissed) | the player ignores the toast | — | untouched; asked again in 30 minutes |
| Updated | Rolled back | two failed boots in 15 s | — | untouched |
| Any | Reset | About → Reset, confirmed | — | cities, maps and profile kept |
| Installed | Removed | the player uninstalls, or clears site data | — | **cities are lost** if site data is cleared (privacy page says so) |

## 21. Combinations & conversions

| Combination | What happens |
| --- | --- |
| Installed app + the same city in a browser tab | The existing two-tab lock makes the second window read-only; saves never interleave. |
| Update + an open custom map in the editor | The editor reloads with the new build; the unsaved-draft prompt already covers the loss (saves at most a minute). |
| Update + walk/drive mode running | Photo/walk/drive are not saved; the toast is hidden until the mode ends (PROPOSED), then the map returns. |
| Install + cleared site data | The installed icon stays until the OS removes it; the album is empty — the same as a fresh install. |
| Offline + a map imported from a `.map` file | Works: file reading is local; the library is in IndexedDB. |
| Offline + first time in Sinhala/Tamil | Works, from the precache. |
| Update + an old `.city` file | Opens under the save migrations (version 27 → current). |
| Two installed copies (e.g. Chrome and Edge) | Two separate albums, separate caches; no interaction. |
| PWA + `?quality=low` / `?quality=high` URL | The URL override still wins; the query string is not cached as a separate entry (`index.html` is network-first). |

## Out of scope
App stores, paid extras (only if owner asks). Also out of scope: push notifications, background sync, native
wrappers (Capacitor/Electron), player accounts, cloud saves, and any analytics of what a player does in the city.

## Open questions

Answered on 2026-11-21 — nothing is open. The owner took every recommendation on all 25 questions; the table is in
§18 and the reasoning in `docs/reviews/phase-16-spec-pass.md`. The two original questions: **domain** — a free
address first, a name after the MVP review; **analytics** — Cloudflare Web Analytics if the owner creates the free
account, otherwise none for the MVP.
