# Phase 16, piece P-16.6 — hosting (Freebuff Sites)

Status: **preview hosted and played 2026-11-21 · production not deployed**

## Where it lives

| | Value |
| --- | --- |
| Site ID | `7b5d2f4a-1c6e-4a39-9c2d-5a8e3f1b0d74` (`Terra Nova`) |
| Preview URL (published) | https://terra-nova-qp3de9-preview.freebuff.site |
| Production URL (not deployed, not published) | https://terra-nova-qp3de9.freebuff.site |
| Manifest | `sites.deploy.json` → `deploy/worker.js` + `./dist` |
| Hosting shape | static Vite build served by a pass-through Worker over `env.ASSETS` (`spa: true`) |

The owner's answer 1 (Freebuff Sites now, Cloudflare Pages later) is what this uses; the domain is deferred, so the
`freebuff.site` address is the address for now.

## How to deploy

1. `npm run build` (type-check, Vite build, `dist/sw.js`, size gate — all four must pass).
2. Deploy `sites.deploy.json` to the **preview** environment with a fresh `requestId`.
3. Publish the preview if it was unpublished. Production is a separate environment and is **not** deployed: the owner
   has not authorized publishing there, and the hosted build has not been played and approved yet at 1.0.0.

Re-deploying is what a new build means in practice: the service worker sees the new `sw.js` (its content changes with
the build id), goes to `waiting`, and the player gets the toast.

## What was checked on the live origin (2026-11-21)

- `/` 200 `text/html`; `/manifest.webmanifest` 200 `application/manifest+json`; `/sw.js` 200 `text/javascript`;
  `/release.json` 200 `application/json`; `/icons/icon-192.png` 200 `image/png`; `/thumbs/us-clapboard-home.png`
  200 `image/png`. The title screen renders with its real text and the language row.
- First visit in a clean browser: **no update toast** (a bug found here — the first install fired `updatefound` and the
  toast greeted a new player with an update they never had; the offer is now gated on the page having been controlled
  before it registered).
- On a controlled page with a waiting worker: the toast appears; **Reload now** moved the page to the new build id
  (`0.1.0-mwqlru8e`) and the title screen came back with no toast and the worker in control.
- A missing file falls through to `index.html` (the asset bundle's SPA behaviour), which is why a wrong thumbnail name
  answered 200 `text/html` during the check; the real thumbnail answers `image/png`.

## Still open

- Production deploy and publish — needs the owner's explicit "publish it" once they have played the preview.
- A custom domain, when the owner picks one: add it in Sites, then the manifest's `start_url` and `theme_color` stay as
  they are (both are origin-independent).
- Offline play on the hosted origin was verified locally against the same build; the hosted SW answered every request
  correctly, but the offline reload itself was not repeated on `freebuff.site` in this session.
