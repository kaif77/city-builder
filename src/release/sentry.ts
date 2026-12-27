import release from '../data/release.json';
import type { CrashEntry } from './crash';

/**
 * The error service (pwa-release.md §2c; owner answers 9 and 10).
 *
 * Sentry is loaded as its own chunk and only when the owner has put a key (a DSN) in
 * `src/data/release.json`. With no key the whole module is never fetched: the game keeps its local
 * error list and About's copy button, and the download stays small.
 *
 * What is sent: the message, the stack, the release and the context line. What is not: the city
 * name, the save, anything the player typed, the user, the request and the breadcrumb trail.
 */

const dsn = (release.crash.dsn ?? '').trim();

export function crashServiceConfigured(): boolean {
  return dsn.length > 0;
}

type Client = typeof import('@sentry/browser');
let client: Client | null = null;
let starting: Promise<boolean> | null = null;

/** Start the service once. Resolves true only when it is really running. */
export function startCrashService(): Promise<boolean> {
  if (!crashServiceConfigured()) return Promise.resolve(false);
  if (client) return Promise.resolve(true);
  if (starting) return starting;
  starting = import('@sentry/browser')
    .then((Sentry) => {
      Sentry.init({
        dsn,
        release: `${release.crash.release}@${release.version}`,
        sendDefaultPii: false,
        tracesSampleRate: 0,
        replaysSessionSampleRate: 0,
        beforeSend(event) {
          delete event.user;
          delete event.request;
          event.breadcrumbs = [];
          return event;
        },
      });
      client = Sentry;
      return true;
    })
    .catch(() => false);
  return starting;
}

/** Send one local crash entry (used by the window handlers and the error boundary). */
export function reportToCrashService(entry: CrashEntry): void {
  if (!client) return;
  client.captureMessage(entry.message, {
    level: 'error',
    tags: { kind: entry.kind, context: entry.context },
    fingerprint: [entry.kind, entry.message],
    extra: entry.stack ? { stack: entry.stack } : undefined,
  });
}
