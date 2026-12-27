# Phase 16, pieces P-16.2 and P-16.3 — the installable app, offline play and the update flow (for Claude review)

Status: **built 2026-11-21, reviewed by me, not yet Claude-reviewed · uncommitted**

## What was built

- **Manifest and icons** (`public/manifest.webmanifest`, `public/icons/*`): six PNG/SVG files drawn by
  `scripts/gen-icons.mjs` from the title-screen mark (dark sky, cream diamond, hills) — 192, 512, a maskable 512,
  the 180 apple touch icon and a 32 favicon. No native splash (owner answer 14). `index.html` links the manifest,
  the icons, the theme colour and a `<noscript>` line.
- **Service worker** (`scripts/sw-template.mjs` → `scripts/build-sw.mjs` → `dist/sw.js`): hand-written, per-build
  cache name (`terra-nova-<build>`), everything precached (81 files, 3.27 MB), navigations network-first with the
  cached shell as the offline answer, hashed assets cache-first. Registered **only in production builds**
  (`src/release/serviceWorker.ts`), so the dev server still hot-reloads.
- **Update flow** (`src/release/serviceWorker.ts`, `src/ui/UpdateToast.tsx`): check on load, every 30 minutes and
  when the tab becomes visible; a new worker waits (never `skipWaiting` on its own); the toast says a new version is
  ready, "Reload now" saves the city first (the game screen listens for `terra-nova:save-now`), all exploration modes
  are closed before the reload, and nothing reloads while a save is in flight. "Later" leaves the old build running.
- **Rollback** (`src/release/boot.ts`, `src/main.tsx`): a build writes `starting` before React mounts and `ok` once
  the title screen has drawn; two failed starts of the same build make the worker drop its cache, unregister and
  reload a clean copy. It is skipped when there is no worker or no connection, so a working offline copy is never
  thrown away.
- **Install button** on the title screen and in About, shown only where `beforeinstallprompt` fires (owner answer 8).
- **Download budgets** (`scripts/check-size.mjs`, run by `npm run build`): shell 3 MB raw / 0.8 MB gzipped, offline
  cache 6 MB. Measured 2.39 MB raw / 0.71 MB gz / 3.27 MB cached.

## How it was checked

- `tests/e2e/phase16.spec.ts` runs against the production build (the Playwright config builds and previews), which is
  the only place the worker exists: manifest and every icon answered 200, the shell draws, and **with the network
  switched off the game reloads and a new city is built offline** (3.2 s).
- The update flow was driven live: build A loaded → source touched and rebuilt → `registration.update()` → the toast
  read "A new version is ready. / Reload now / Later" → Reload now → the page came back on build B with the title
  screen. The rollback path was driven live too: a poisoned boot marker (`failures: 1`) made the next load clear the
  cache, reload, and reach the title screen with no crash card and a clean marker.
- One real bug was found and fixed while testing: the preview server sends `Vary: Origin`, and exact-request cache
  lookups miss because of it, so offline reload served the shell and then failed on every asset. Every cache lookup
  now passes `{ ignoreVary: true }`.
- `npm run lint`, `npx tsc -b` and the unit suite are clean; `npm run build` writes `dist/sw.js` and passes the size
  check.

## What to test

- `npm run build && npm run preview`, open it, then DevTools → Application: one cache named for the build, 81 entries,
  the worker activated and controlling. Reload with the network throttled to Offline: the title screen appears and a
  city can be started and played.
- Leave a city open, publish a new build, wait for the toast, press Reload now: the city reopens on the new build (the
  save is written first — check the album afterwards).
- Press Later, keep playing, then check that the update offer comes back on the next visibility change.
- Set `localStorage['terra-nova.boot']` to `{"build":"<the current build>","failures":1,"ok":false}` and reload: the
  cache is dropped, the page reloads once, the title screen appears and the marker reads `ok: true`.
- About → Install appears on Chrome/Edge (a real installable origin), not on Safari; the hint line shows instead.

## Known doubts

- The rollback clears a cache that will not start; it cannot bring back the previous release, because a static host
  only serves the newest build. The About note says exactly that ("the saved offline copy was cleared"), and Reset is
  still the deeper recovery. Claude should confirm that wording is honest enough for a player.
- Update checks run in the tab; there is no push or background sync (the spec never asked for one).
- `Vary: Origin` was found on `vite preview`; a real host may or may not send it. `ignoreVary` makes the worker
  indifferent either way, which is the right side of that risk to be on, but it means a response cached for one
  `Origin` can answer another — the worker only handles same-origin GETs, so this is acceptable.

Files: `src/data/release.json`, `src/release/{boot,crash,serviceWorker,updateGate,sentry}.ts`,
`src/ui/{UpdateToast,AboutScreen,ErrorBoundary,CrashFallback}.tsx`, `scripts/{sw-template,build-sw,gen-icons,check-size}.mjs`,
`public/manifest.webmanifest`, `public/icons/*`, `index.html`, `vite.config.ts`, `src/build.d.ts`, `src/main.tsx`,
`src/App.tsx`, `src/ui/{TitleScreen,GameScreen}.tsx`, `src/prefs.ts`, `tests/e2e/phase16.spec.ts`.
