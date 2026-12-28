import release from '../data/release.json';

/**
 * The boot marker behind the update rollback (pwa-release.md §15, owner answer 18).
 *
 * A build writes "starting" before React mounts and "ok" once the title screen has rendered. A new
 * build that never gets to "ok" is counted; on the second failed start the page asks the service
 * worker to fall back to the previous build's cache. The record is small, plain JSON and tolerant of
 * junk, because it lives in a place a player (or another version) may have written to.
 */

export const BOOT_KEY = 'terra-nova.boot';
export const BOOT_FAILURE_LIMIT = 2;

export interface BootRecord {
  build: string;
  /** How many starts of this exact build failed to reach the title screen. */
  failures: number;
  /** True once this build rendered the title screen. */
  ok: boolean;
}

function isRecord(value: unknown): value is BootRecord {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.build === 'string' &&
    typeof record.failures === 'number' &&
    Number.isFinite(record.failures) &&
    typeof record.ok === 'boolean'
  );
}

export function parseBoot(raw: string | null): BootRecord | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * What this start means. A start of the same build that never finished counts a failure; on the
 * second, `rollback` is true and the count starts again so a rolled-back build is not fought over.
 */
export function decideBoot(
  previous: BootRecord | null,
  build: string,
  limit = BOOT_FAILURE_LIMIT,
): { record: BootRecord; rollback: boolean } {
  if (!previous || previous.build !== build) return { record: { build, failures: 0, ok: false }, rollback: false };
  if (previous.ok) return { record: { build, failures: 0, ok: false }, rollback: false };
  const failures = previous.failures + 1;
  return { record: { build, failures: failures >= limit ? 0 : failures, ok: false }, rollback: failures >= limit };
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

function safeStorage(store?: Store): Store | null {
  if (store) return store;
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function readBoot(store?: Store): BootRecord | null {
  const storage = safeStorage(store);
  if (!storage) return null;
  try {
    return parseBoot(storage.getItem(BOOT_KEY));
  } catch {
    return null;
  }
}

export function writeBoot(record: BootRecord, store?: Store): void {
  const storage = safeStorage(store);
  if (!storage) return;
  try {
    storage.setItem(BOOT_KEY, JSON.stringify(record));
  } catch {
    // A full or blocked storage only costs the rollback; the game still runs.
  }
}

/** Called before the first render. Returns whether this start should roll back to the last build. */
export function markBootStart(build: string, store?: Store): { rollback: boolean; record: BootRecord } {
  const { record, rollback } = decideBoot(readBoot(store), build);
  writeBoot(record, store);
  return { rollback, record };
}

/** Called once the title screen has rendered: this build is good. */
export function markBootSuccess(build: string, store?: Store): void {
  writeBoot({ build, failures: 0, ok: true }, store);
}

/** The build this page is running (injected by Vite; "dev" under the dev server). */
export function currentBuild(): string {
  return typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : `dev-${release.version}`;
}
