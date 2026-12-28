# Phase 16 — spec pass (2026-11-21)

Phase 16 uses two specs. `performance` is **approved**; **`pwa-release` is a draft**, so per `AGENTS.md` the phase
cannot be built until it is complete, checked against the engine and signed off. The owner's prompt for this session
said exactly that, so this session is the spec pass: the draft was read against the code, completed to 21 aspects
(`docs/specs/pwa-release.md`), every row that cannot be built as written is marked **REVIEW**, and every number this
pass adds is marked **PROPOSED**. **No code was written.** The owner's answers to the 25 questions below are the
approval the spec is waiting for.

Two things the pass found that matter:

- **The game has no release layer at all today** — no service worker, no manifest, no app icon, no favicon, no
  `window.onerror`, no React error boundary, no crash report and no analytics. AGENTS.md has asked for crash
  reporting since Phase 4; Phase 16 is where it finally lands.
- **`performance.md` is approved but its budget file measures a placeholder, not a city** (question 21). The
  "tested (Phase 0 slice)" row in the spec index refers to a harness that runs arithmetic, not the engine. The real
  performance work is the first piece of Phase 16, and it needs the owner's answers too.

## What the engine already has (checked 2026-11-21)

| System | Reality today |
| --- | --- |
| Build | Vite 5 + React 18, `npm run build` → `dist/`: **2.00 MB JS (574 KB gzipped)**, 84 KB CSS, 44 KB map worker, 69 thumbnails (956 KB), **3.0 MB / 73 files** in all |
| Service worker | **None.** No `manifest.webmanifest`, no icons, no `beforeinstallprompt`, no `navigator.serviceWorker` anywhere. `index.html` has only charset, viewport, theme colour and title |
| Hosting | No host config in the repo (no `wrangler`, `netlify.toml`, `vercel.json`). `vite.config.ts` sets no `base`, so the game must sit at a domain root |
| Saves | IndexedDB album (database version 2, `cities` + `customMaps`), save **version 27**, autosave every real minute and on `pagehide`, two-tab write lock, `.city` import/export. Nothing here needs the network |
| Preferences | `localStorage` (`src/prefs.ts`), plus the profile and a separate walk/drive preference file |
| Errors | **No** handler, **no** error boundary, **no** crash service. `src/main.tsx` renders `App` bare |
| Analytics | **None** |
| Languages | English bundled; `si` and `ta` are lazy 8 KB chunks. English only until the MVP ends — which is this phase |
| Assets | `ASSETS.md` lists every asset as "Ours (4BEX)"; there are **no third-party art, model or sound files**. Runtime libraries are React, React DOM, i18next, react-i18next and three.js, all MIT |
| Performance | `src/data/perf-budgets.json` exists and `src/perf/budget.ts` reads it, but the "test city" is a loop of arithmetic; simulation runs on the **main thread** (the only Worker builds maps); the renderer's only level-of-detail is a `detail === 'high'` switch on road trimming, glow and bay ticks; no memory watchdog |

## Gaps marked REVIEW in the spec

1. **"Preview link per push"** needs a Git-connected host (Cloudflare Pages / Netlify / Vercel) and the owner's
   account. The agent-managed Sites path deploys on request instead. Kept only if the owner picks such a host.
2. **The offline-first-launch message cannot be shown by the game itself** — with nothing cached there is no page to
   show it. The sentence belongs on the link/store copy and in About; the spec says so plainly rather than promising
   a message the browser cannot draw.
3. **"Privacy pages translated"** conflicts with the standing English-only rule (`AGENTS.md`), which runs exactly to
   the end of this phase. The pages ship as i18n keys in English; Sinhala and Tamil follow in the first post-MVP
   language pass.
4. **Native splash images** (iOS startup images) need a dozen fixed sizes and break quietly. Proposed: none; the
   game's own `LoadingScreen` plus the manifest background colour is the splash.
5. **Crash reporting needs an account** the agent cannot create (Sentry's free Developer plan: 1 user, 5,000 errors a
   month, 30 days). Without it the game still ships, with the local error buffer only.
6. **Analytics needs the owner's Cloudflare account** (free, cookieless Web Analytics). Without it, none ships.

## `performance.md` gaps (approved spec, notes only, owner text untouched)

Marked in the spec as REVIEW lines:

- **The target is stated twice, differently.** `performance.md` §2/§19 say 60 FPS at **384×384 with 3,000
  buildings** on a mid laptop; `AGENTS.md`'s quality bar says 60 FPS at **256×256 with 3,000** and 384×384 "smoothly
  playable". `AGENTS.md` says the spec wins — recorded in `DECISIONS.md`; the question is what we report and what
  CI enforces.
- **The budget harness is a placeholder.** `simulateTestCityTick` sums `i * 31 + tick * 17` over 128×128 cells; it
  never builds a city, runs a system or draws a frame. So the current CI numbers prove nothing about the game.
- **No simulation worker.** §2 lists "worker simulation"; the only Worker generates maps. The tick runs on the main
  thread inside `requestAnimationFrame`.
- **No 3 levels of detail.** §16 of the standard and §2 of the spec ask for three; the renderer has one `detail`
  flag that only trims road decoration.
- **No memory watchdog.** §15 asks for one ("logs and reduces detail before a crash"); nothing reads memory today.

## The question list (owner answers needed)

Each question gives the recommended option first. Answering **"all recommended"** signs every number this pass
added to `pwa-release.md` and the five performance calls below. Plain-language reasons are chosen for a player, not
a programmer.

### Hosting and address

1. **Where does the game live?**
   *(a)* **Freebuff Sites** — I deploy it from this repo and hand you a public link; no account, no DNS work for you;
   custom domain can be attached later. *(b)* **Cloudflare Pages** — free (500 builds a month, unlimited static
   requests, commercial use is not barred), and it gives a preview link on every push, but you must connect your
   GitHub repo to your Cloudflare account once. *(c)* Netlify (same shape as b). *(d)* Vercel — free Hobby plan, but
   Vercel's terms put commercial use behind the paid Pro plan, so I do not recommend it for a game we may sell.
   **Recommended: (a) now, (b) when you want per-push previews.** Reason: (a) gets you a playable link this week
   with nothing to learn; (b) can take over the same build later without changing a line of code.
2. **A domain name now?** *(a)* Ship on the free host's own address, buy a name after you have played the MVP.
   *(b)* Buy one now (I suggest five original names, you pick). **Recommended: (a).** Reason: a name is a yearly
   cost and a DNS afternoon; a free link tells us whether the game is ready before you spend it.
3. **Version number at release.** *(a)* Keep `0.1.0` during Phase 16 and call the MVP **1.0.0** when you approve it.
   *(b)* Stay `0.x` for a while. **Recommended: (a).** Reason: the version shows in About and in every error report,
   so a clean 1.0.0 marks "this is the MVP" for you and for future bug reports.

### The installable app

4. **How is the offline cache written?** *(a)* A small hand-written service worker (~120 lines, no new dependency).
   *(b)* The `vite-plugin-pwa` package with Workbox. **Recommended: (a).** Reason: the game has one page and hashed
   files, so the caching rules fit in a page you can read; (b) adds a large build-time dependency for the same
   result, and this project has kept its dependency list tiny on purpose.
5. **How much works offline?** *(a)* Everything: title, album, saved cities, new cities, the map editor, the map
   library, both extra languages, and the building card pictures (precache all 956 KB of thumbnails).
   *(b)* The game only; pictures load again when online. **Recommended: (a).** Reason: the whole download is about
   1.6 MB; a train ride should not show empty cards, and nothing in the game needs the network anyway.
6. **When is the update toast shown, and what does Reload do?** *(a)* Check on load, every 30 minutes and when you
   come back to the tab; one toast; tapping **Reload now** saves the city first, then reloads; nothing ever reloads
   by itself. *(b)* Auto-reload when the game is idle. **Recommended: (a).** Reason: (b) can throw away a drag or a
   thought; (a) makes the update your decision and guarantees the save.
7. **Where is the Install button, and what about browsers that cannot install?** *(a)* A button on the title screen
   only when the browser offers installing (Chrome, Edge, Android); About holds the per-browser instructions for iOS
   and Firefox; no pop-ups, no nagging. *(b)* Always show a button that opens instructions. **Recommended: (a).**
   Reason: a button that does nothing on Firefox is worse than none, and the instructions stay one click away.
8. **Do we say anything about installing on a phone?** *(a)* Only inside About (Share → Add to Home Screen).
   *(b)* A one-time line on the title screen after a few visits. **Recommended: (a).** Reason: this is a calm game;
   a nudge on the title screen is noise, and the player who wants an icon will look for it.

### Errors and numbers

9. **Who sets up crash reporting?** *(a)* You create a free Sentry account (1 user, 5,000 errors a month, 30 days)
   and paste the project key; I wire it in. *(b)* Ship without a service; the game keeps its own error list and you
   copy it from About when something goes wrong. **Recommended: (a), with (b) as the fallback until you do it.**
   Reason: (a) is the only way you see errors from other people's machines; (b) still covers your own testing.
10. **What may an error report contain?** *(a)* The app version, save version, map size, graphics preset and the
    last error lines — never the city name, never the save, never anything you typed. *(b)* Also a screenshot.
    **Recommended: (a).** Reason: enough to fix a bug, nothing that identifies a player; (b) can contain anything on
    screen, including a city someone would rather keep.
11. **Do we also keep a local error list in the player's browser?** *(a)* Yes, the last 20 errors, behind
    "Copy error details" in About. *(b)* No. **Recommended: (a).** Reason: it is a few KB, it works with no account,
    and it is how you or a player can hand me a real report.
12. **Analytics?** *(a)* Cloudflare Web Analytics — free, cookieless, no personal data, one beacon, needs your
    Cloudflare account. *(b)* None until after the MVP review. *(c)* A paid privacy service (Plausible, from about
    $9 a month). **Recommended: (a) if you make the account, otherwise (b).** Reason: at MVP you need to know
    "did anyone open it", not what they clicked; (c) costs money for the same answer.

### The legal and credits pages

13. **Which contact address goes on the privacy page?** *(a)* A dedicated address on your domain once you have one
    (e.g. `hello@`). *(b)* Your personal email for now. **Recommended: (a), or (b) until the domain exists.**
    Reason: a contact address is a promise to answer; a dedicated one keeps your inbox separate and can be handed on.
14. **Terms as well as privacy?** *(a)* A short plain-language Terms (no warranty, play fair, do not resell the
    game) beside the privacy page. *(b)* Privacy only for the MVP. **Recommended: (a).** Reason: two short pages
    cost an hour and cover the obvious questions when the game is public.
15. **What do the credits say?** *(a)* "All art, music, sound and code were made for this game", plus the five MIT
    libraries (React, React DOM, i18next, react-i18next, three.js) with their licences, plus the asset groups from
    `ASSETS.md`. *(b)* Just the libraries. **Recommended: (a).** Reason: the licence record is already written; the
    screen just shows it, and the MIT lines are a legal requirement.
16. **Languages on the legal pages.** *(a)* English now, keys ready, Sinhala and Tamil in the first post-MVP pass
    (this matches the standing rule). *(b)* Translate the legal pages before the MVP. **Recommended: (a).**
    Reason: the rule says English until the MVP ends, and this phase is the end; translating three pages now would
    delay the release for text that is about to be rewritten anyway.

### The icons, the safety net, and the download

17. **The app icons and splash.** *(a)* Six icons drawn from the game's own title mark (the diamond and the sky
    colours) by a small script I write, and **no** native splash — the game's loading screen is the splash.
    *(b)* A fancy splash image set. **Recommended: (a).** Reason: our own mark is recognisable, reproducible and
    needs no art service; native splash sets are the most fragile part of a PWA for no visible gain.
18. **How hard should the "broken update" safety net be?** *(a)* Keep the previous build's files; if a new build
    fails to start twice in a row within 15 seconds, go back to the previous one automatically; plus a **Reset the
    app** button in About that never touches cities. *(b)* Only the Reset button. **Recommended: (a).** Reason: (a)
    means one bad release cannot lock anyone out; (b) is simpler but asks a player to fix it by hand.
19. **The first-load budget.** The approved line is "≤ 25 MB before play"; the real shell is about **0.6 MB
    gzipped / 2.1 MB raw**, and precaching everything (pictures included) is about 1.6 MB over the wire.
    *(a)* Keep 25 MB as the hard limit and add a CI check of shell ≤ 3 MB raw / 800 KB gzipped / whole precache
    ≤ 6 MB. *(b)* Only the 25 MB limit. **Recommended: (a).** Reason: 25 MB would never catch a dependency that
    doubled our download; a tight check catches it on the day it happens.
20. **Do you want the update toast inside a game at all?** *(a)* Yes, but postponed while a drag or a panel is
    active, hidden in photo/walk/drive mode, and never forced. *(b)* Only on the title screen. **Recommended: (a).**
    Reason: most play happens inside a city, so (b) would hide updates from the only player who is playing.

### Performance (the approved spec's open ends)

21. **Which target do we build and report against?** *(a)* Test **both**: 60 FPS at 256×256 with 3,000 buildings
    (the `AGENTS.md` quality bar) and "smoothly playable" (≥ 30 FPS) at 384×384 with 3,000, reported per device
    class from `performance.md` §19. *(b)* Only the spec's 60 FPS at 384×384/3,000 (which may not be reachable on an
    integrated laptop). **Recommended: (a).** Reason: (a) is honest on real hardware and matches the bar the owner
    wrote; the gap between the two documents is recorded in `DECISIONS.md`.
22. **The CI performance test.** *(a)* Build a real, deterministic 3,000-building city in a test (the generator
    already exists) and measure the day tick and a render pass against `perf-budgets.json`; fail over the 10 %
    tolerance. *(b)* Keep the arithmetic placeholder and measure by hand in the browser only. **Recommended: (a).**
    Reason: the placeholder passes even if the engine gets ten times slower — it protects nothing.
23. **Levels of detail.** *(a)* No LODs in the MVP; make the existing distances and detail flags data-driven and
    record the gap, then measure whether 3,000 buildings hold the target. *(b)* Build three LOD levels per model in
    this phase. **Recommended: (a).** Reason: the renderer already merges buildings per chunk, which is what keeps
    big cities fast; (b) is weeks of model work before we know whether it is needed.
24. **The simulation thread.** *(a)* Keep the tick on the main thread this phase, measure it, and move it into a
    worker only if the measurement says we must. *(b)* Move it into a worker now. **Recommended: (a).** Reason:
    a worker is a large, risky change to every system; the measurement decides, not the wish list.
25. **The memory watchdog.** *(a)* A small check (about 20 lines): if `performance.memory` is available and the heap
    passes a data-file threshold, drop one preset and log it once, as the spec says. *(b)* Leave it out of the MVP.
    **Recommended: (a).** Reason: it is cheap and it is the one guard against a phone tab being killed mid-city.

## After the answers

The answers go into `docs/DECISIONS.md` and into `pwa-release.md` §18 (and the five performance ones into
`performance.md`'s REVIEW block and `docs/phases/phase-16.md`). Then `pwa-release` is marked **approved** in
`docs/specs/README.md`, the phase plan becomes a build plan, and the owner's **"go"** on the answers is the go for
the whole phase. The build order will be: performance measurement first, then PWA shell, then crash reporting, then
the legal and credits screens — each with its own tests, play-test loop and review note.
