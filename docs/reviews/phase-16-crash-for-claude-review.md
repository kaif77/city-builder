# Phase 16, piece P-16.4 — crash reporting and the error boundary (for Claude review)

Status: **built 2026-11-21, reviewed by me, not yet Claude-reviewed · uncommitted**

## What was built

- **`src/ui/ErrorBoundary.tsx`** wraps the whole app; a crash inside a screen shows `src/ui/CrashFallback.tsx`
  ("Something went wrong", Reload, Open About) rather than a white page, and records the error.
- **`src/release/crash.ts`**: a local ring buffer of the last 20 errors in `localStorage`
  (`terra-nova.crashes`), recording kind (error / rejection / boundary), message, stack, a **context line with no
  personal data** (`256 map · high graphics · save 27`) and a timestamp. Redaction removes the city name and caps a
  message at 2,000 characters. `crashReportText` turns the buffer into a report a player can paste.
- **Startup handlers**: `window.onerror`, `unhandledrejection` and the boundary all feed that buffer.
- **Sentry** (`src/release/sentry.ts`): loaded by dynamic import only when `crash.dsn` in `src/data/release.json` is
  not empty, using the owner's free account (answer 9). No personal data, no session replay, no breadcrumbs from
  storage. With the DSN empty — as it ships — nothing is fetched and the local buffer is the whole mechanism.
- **"Copy error details"** in About, which copies `crashReportText(...)`, never the city.

## How it was checked

`src/release/crash.test.ts` (7 tests): the context line never contains the city name; redaction and the length cap;
the cap of 20 keeps the newest; junk JSON in the key is ignored; clearing works; the report text contains the version
and no city name. `tsc -b`, eslint and the unit suite are clean. The boundary itself is exercised in the app by the
rollback browser test (no crash card on a clean load).

## What to test

- Throw from a screen (`throw new Error('test')` in a component render) and confirm the crash card, then Reload.
- Check `localStorage['terra-nova.crashes']` holds the last 20 only, newest last, each `{at, kind, message, stack,
  context}`.
- About → Copy error details with a city loaded: the pasted text must contain the map size and graphics preset and
  **not** the city name.
- With a DSN in `src/data/release.json`, rebuild and crash once: one event in Sentry, no city name, no breadcrumbs.
  With the DSN empty, confirm the network tab never requests the Sentry chunk.

## Known doubts

- The Sentry client is in the build (a 340 KB chunk, 114 KB gzipped) but is never fetched until a DSN exists — so the
  download budget includes a file most players will not download. It is inside the 3 MB shell line either way.
- The error buffer is `localStorage`, so it shares the quota with saves; a full storage loses crash records, not
  saves (the write is wrapped).
- Reporting is opt-in by the owner's key, not by a player consent screen. The Privacy page says so.

Files: `src/release/crash.ts`, `src/release/crash.test.ts`, `src/release/sentry.ts`, `src/ui/ErrorBoundary.tsx`,
`src/ui/CrashFallback.tsx`, `src/main.tsx`, `src/App.tsx`, `src/data/release.json`.
