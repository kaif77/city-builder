import release from '../data/release.json';

/**
 * The client side of the offline app (pwa-release.md §2a, §2g; owner answers 4–6 and 18).
 *
 * The service worker itself is generated into `dist/sw.js` at build time (`scripts/build-sw.mjs`).
 * This module only registers it, notices a waiting update, and hands the player's decision back.
 * It is inactive under the dev server: caching Vite's modules would break hot reload.
 */

export const SW_PATH = `${import.meta.env.BASE_URL}sw.js`;
export const SW_MESSAGE_SKIP = 'SKIP_WAITING';
export const SW_MESSAGE_ROLLBACK = 'ROLLBACK';

export function cacheName(build: string, prefix: string = release.cachePrefix): string {
  return `${prefix}-${build}`;
}

export function buildFromCacheName(name: string, prefix: string = release.cachePrefix): string | null {
  const start = `${prefix}-`;
  if (!name.startsWith(start)) return null;
  const build = name.slice(start.length);
  return build.length > 0 ? build : null;
}

export function updateCheckMs(minutes: number = release.updateCheckMinutes): number {
  return Math.max(1, minutes) * 60 * 1000;
}

/** Registration is a production-only, opt-in browser feature. */
export function serviceWorkerUsable(
  env: { prod: boolean; hasServiceWorker: boolean; secure: boolean } = {
    prod: import.meta.env.PROD,
    hasServiceWorker: typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
    secure: typeof window !== 'undefined' ? window.isSecureContext : false,
  },
): boolean {
  return env.prod && env.hasServiceWorker && env.secure;
}

export interface ServiceWorkerHooks {
  /** A new build is waiting: show the update toast. */
  onUpdateReady?: () => void;
  /** The start failed twice: the previous build is being restored. */
  onRolledBack?: () => void;
  onRegistered?: (registration: ServiceWorkerRegistration) => void;
}

let registration: ServiceWorkerRegistration | null = null;
let reloading = false;

/** The waiting worker, if there is one. */
export function waitingWorker(): ServiceWorker | null {
  return registration?.waiting ?? null;
}

/**
 * Whether a waiting worker is an *update* rather than this visit's first install.
 * A first visit also fires `updatefound`; offering "a new version is ready" there would greet the
 * player with an update they never had. Only a page that was already controlled before registers
 * gets the offer (pwa-release.md §2g).
 */
export function updateOfferNeeded(controlledBefore: boolean, hasWaiting: boolean): boolean {
  return controlledBefore && hasWaiting;
}

/**
 * Register the worker and keep an eye out for updates. Returns a cleanup that removes every timer
 * and listener it added (used by tests and by a full teardown).
 */
export function startServiceWorker(hooks: ServiceWorkerHooks = {}): () => void {
  if (!serviceWorkerUsable() || typeof window === 'undefined') return () => undefined;
  const container = navigator.serviceWorker;
  // First visit installs a worker for the first time; that is not an update (see updateOfferNeeded).
  const controlledBefore = Boolean(container.controller);
  const check = () => {
    if (document.hidden) return;
    void registration?.update().catch(() => undefined);
  };
  const timer = window.setInterval(check, updateCheckMs());
  const onVisible = () => {
    if (!document.hidden) check();
  };
  document.addEventListener('visibilitychange', onVisible);
  // A reload by the new worker is the last step of an update; do it once.
  const onController = () => {
    if (reloading) window.location.reload();
  };
  container.addEventListener('controllerchange', onController);

  void container
    .register(SW_PATH)
    .then((reg) => {
      registration = reg;
      hooks.onRegistered?.(reg);
      const offer = () => {
        if (updateOfferNeeded(controlledBefore, Boolean(reg.waiting))) hooks.onUpdateReady?.();
      };
      offer();
      reg.addEventListener('updatefound', () => {
        const next = reg.installing;
        next?.addEventListener('statechange', () => {
          if (next.state === 'installed' && updateOfferNeeded(controlledBefore, Boolean(reg.waiting))) {
            hooks.onUpdateReady?.();
          }
        });
      });
    })
    .catch(() => undefined);

  container.addEventListener('message', (event: MessageEvent) => {
    if ((event.data as { type?: string } | null)?.type === 'ROLLED_BACK') hooks.onRolledBack?.();
  });

  return () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisible);
    container.removeEventListener('controllerchange', onController);
  };
}

/** Tell the waiting worker to take over; the page reloads when the new worker controls it. */
export function applyWaitingUpdate(): boolean {
  const waiting = waitingWorker();
  if (!waiting) return false;
  reloading = true;
  waiting.postMessage({ type: SW_MESSAGE_SKIP });
  // If the controller never changes (a browser quirk), reload anyway rather than hang on a toast.
  window.setTimeout(() => {
    if (reloading) window.location.reload();
  }, 1500);
  return true;
}

/**
 * The recovery after two failed starts (pwa-release.md §15, owner answer 18).
 *
 * The worker drops this build's cache and unregisters, and the page reloads to fetch a clean copy.
 * A static host only holds the newest build, so this clears a cache that cannot start rather than
 * reinstating an older one. It is skipped when there is no worker or no connection: reloading then
 * would only lose the offline copy that does work.
 */
export function requestRollback(): boolean {
  if (typeof navigator === 'undefined' || !navigator.serviceWorker?.controller) return false;
  if (navigator.onLine === false) return false;
  const worker = registration?.active ?? navigator.serviceWorker.controller;
  worker.postMessage({ type: SW_MESSAGE_ROLLBACK });
  window.setTimeout(() => window.location.reload(), 600);
  return true;
}
