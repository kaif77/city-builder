import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import release from '../data/release.json';
import credits from '../data/credits.json';
import {
  SW_MESSAGE_ROLLBACK,
  SW_MESSAGE_SKIP,
  SW_PATH,
  applyWaitingUpdate,
  buildFromCacheName,
  cacheName,
  requestRollback,
  serviceWorkerUsable,
  updateCheckMs,
  updateOfferNeeded,
} from './serviceWorker';

const root = process.cwd();

describe('the offline app (pwa-release.md §2a, §2g; owner answers 4–6)', () => {
  it('names one cache per build and reads the build back', () => {
    expect(cacheName('1.0.0-abc')).toBe('terra-nova-1.0.0-abc');
    expect(buildFromCacheName('terra-nova-1.0.0-abc')).toBe('1.0.0-abc');
    expect(buildFromCacheName('something-else')).toBeNull();
    expect(buildFromCacheName(`${release.cachePrefix}-`)).toBeNull();
  });

  it('checks for updates on the approved interval', () => {
    expect(updateCheckMs()).toBe(release.updateCheckMinutes * 60 * 1000);
    expect(updateCheckMs(0)).toBe(60 * 1000);
  });

  it('registers only in production, on a secure page, with a service worker', () => {
    expect(serviceWorkerUsable({ prod: true, hasServiceWorker: true, secure: true })).toBe(true);
    expect(serviceWorkerUsable({ prod: false, hasServiceWorker: true, secure: true })).toBe(false);
    expect(serviceWorkerUsable({ prod: true, hasServiceWorker: false, secure: true })).toBe(false);
    expect(serviceWorkerUsable({ prod: true, hasServiceWorker: true, secure: false })).toBe(false);
  });

  it('offers an update only to a page that was already controlled (not a first install)', () => {
    expect(updateOfferNeeded(true, true)).toBe(true);
    expect(updateOfferNeeded(true, false)).toBe(false);
    expect(updateOfferNeeded(false, true)).toBe(false);
    expect(updateOfferNeeded(false, false)).toBe(false);
  });

  it('does nothing when there is no waiting worker', () => {
    expect(applyWaitingUpdate()).toBe(false);
    expect(requestRollback()).toBe(false);
  });

  it('uses the agreed message names', () => {
    expect(SW_PATH).toBe('/sw.js');
    expect(SW_MESSAGE_SKIP).toBe('SKIP_WAITING');
    expect(SW_MESSAGE_ROLLBACK).toBe('ROLLBACK');
  });

  it('ships the manifest the page links to, with icons that exist and the right colours', () => {
    const index = readFileSync(join(root, 'index.html'), 'utf8');
    expect(index).toContain('rel="manifest" href="/manifest.webmanifest"');
    const manifest = JSON.parse(readFileSync(join(root, 'public/manifest.webmanifest'), 'utf8')) as {
      name: string;
      start_url: string;
      display: string;
      theme_color: string;
      background_color: string;
      icons: Array<{ src: string; sizes: string; purpose: string }>;
    };
    expect(manifest.name).toBe('Terra Nova');
    // Read from where the manifest lies, so the game also works in a sub-folder such as GitHub Pages.
    expect(manifest.start_url).toBe('./');
    expect(manifest.icons.every((icon) => !icon.src.startsWith('/'))).toBe(true);
    expect(manifest.display).toBe('standalone');
    expect(manifest.theme_color).toBe('#23303a');
    expect(manifest.background_color).toBe('#23303a');
    for (const icon of manifest.icons) {
      expect(existsSync(join(root, 'public', icon.src.replace(/^\//, ''))), icon.src).toBe(true);
    }
    expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
    for (const size of ['192x192', '512x512']) {
      expect(manifest.icons.some((icon) => icon.sizes === size)).toBe(true);
    }
  });

  it('keeps the offline copy inside the folder the game lies in', async () => {
    const file = '../../scripts/sw-template.mjs';
    const { renderServiceWorker } = (await import(/* @vite-ignore */ file)) as {
      renderServiceWorker: (options: { build: string; prefix: string; precache: string[]; base?: string }) => string;
    };
    /** Runs the worker's text and says which requests it answers itself. */
    const answers = (base: string | undefined, path: string) => {
      const listeners: Record<string, (event: unknown) => void> = {};
      const self = { addEventListener: (name: string, run: (event: unknown) => void) => (listeners[name] = run), location: { origin: 'https://a.test' } };
      const caches = { match: () => Promise.resolve('cached') };
      new Function('self', 'caches', renderServiceWorker({ build: '1', prefix: 'p', precache: [], base }))(self, caches);
      let answered = false;
      listeners.fetch!({ request: { method: 'GET', mode: 'no-cors', url: `https://a.test${path}` }, respondWith: () => (answered = true) });
      return answered;
    };
    expect(answers(undefined, '/thumbs/park.png')).toBe(true);
    expect(answers('/city-builder/', '/city-builder/thumbs/park.png')).toBe(true);
    expect(answers('/city-builder/', '/city-builder/assets/index.js')).toBe(true);
    expect(answers('/city-builder/', '/thumbs/park.png')).toBe(false);
  });

  it('credits every runtime library with its licence and a link', () => {
    const names = credits.libraries.map((library) => library.name);
    for (const required of ['React', 'React DOM', 'three.js', 'i18next', 'react-i18next']) {
      expect(names).toContain(required);
    }
    for (const library of credits.libraries) {
      expect(library.licence.length).toBeGreaterThan(0);
      expect(library.url.startsWith('https://')).toBe(true);
    }
    expect(credits.ownWork.length).toBeGreaterThan(0);
    expect(credits.assetGroups.length).toBeGreaterThan(0);
  });
});
