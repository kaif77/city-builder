# Phase 16 release checklist

The list that has to be all ticked before the "Phase 16 done" report. Sources: `pwa-release.md` §2, §15, §16;
`performance.md` §19; the owner's 25 answers (`pwa-release.md` §18).

## Build and tests

- [x] `npx tsc -b` clean
- [x] `npm run lint` clean
- [x] `npx vitest run` — 2,334 tests in 145 files pass
- [x] `npx playwright test tests/e2e/phase16.spec.ts` — 4 pass (manifest/icons/legal, offline play, rollback, phone)
- [x] `npm run build` writes `dist/sw.js` + `dist/release.json` and passes the size gate
- [ ] Full Playwright suite green in one run (only the Phase 16 spec was run this session)

## Performance

- [x] A real 3,000-building city is measured at 256 and 384 (day, tourism tab, walk frame, tour route)
- [x] Budgets in `perf-budgets.json` and enforced by a test
- [x] Memory watchdog, warns once, silent where the API is missing
- [x] Numbers reported: day 206 ms (256) / 290 ms (384); tourism 8 / 16 ms; walk 0.02 ms; tour 0.04 ms
- [ ] Frame rate of a full render at 384 × 3,000 on the owner's machine (owner play, not a test)

## PWA and offline

- [x] Manifest + six icons + theme colour + `<noscript>`; every icon served 200
- [x] Service worker registered only in production builds
- [x] Whole build precached (81 files, 3.27 MB)
- [x] Offline reload draws the shell and a city can be built and played with the network off
- [x] Install offered only where `beforeinstallprompt` fires; hint line elsewhere
- [x] Download budgets enforced by the build (2.39 MB raw / 0.71 MB gz / 3.27 MB cached against 3 / 0.8 / 6)
- [ ] Real install on Chrome/Edge and on an Android phone (owner)

## Updates and rollback

- [x] Check on load, every 30 minutes, and on tab focus
- [x] New worker waits; the toast never reloads on its own
- [x] Reload now saves the city first and closes any exploration mode
- [x] First visit never shows the update toast
- [x] Two failed starts clear the cache and reload a clean copy; skipped offline
- [x] Reset clears preferences and the offline copy, never the album
- [ ] Owner-run update on the hosted URL with a city open (the toast and the reload were driven live, without a city)

## Crash reporting

- [x] Error boundary with a crash card
- [x] Startup handlers record errors and rejections
- [x] Local 20-entry buffer, no city name, copyable report in About
- [ ] One Sentry event with the owner's DSN (no DSN yet; the free account is the owner's)

## Legal, credits and privacy

- [x] About, Credits, Privacy, Terms screens
- [x] Credits from `src/data/credits.json`, every library with a licence and a link
- [x] Every player-facing string an i18n key
- [ ] Owner has read and corrected the Privacy and Terms wording
- [ ] Analytics decision (Cloudflare Web Analytics or none) — none is used today

## Hosting and close-out

- [x] Preview hosted and published at https://terra-nova-qp3de9-preview.freebuff.site
- [x] Update flow and first-visit behaviour checked on the live origin
- [ ] Owner has played the hosted build and approved the phase
- [ ] Production deployment and publish (needs the owner's explicit go)
- [ ] Version set to 1.0.0 at MVP approval (`release.json` and `package.json` still say 0.1.0)
- [ ] Commits: each piece committed after the owner says "yes"
- [ ] `docs/reviews/phase-16-vs-reference.md` reviewed by the owner
- [ ] "Phase 16 done" report and the next session prompt
