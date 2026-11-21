/**
 * Two tabs on one city (saves.md §4): the second tab is read-only.
 *
 * The first tab that opens a city writes a small lock into local storage and refreshes it while it
 * plays. A second tab sees a fresh lock and only watches. A lock is stale when it has not been
 * refreshed for `STALE_MS`, so a crashed tab never locks a city out for good.
 */

export const LOCK_PREFIX = 'terranova.lock.';
export const STALE_MS = 20000;

export interface TabLock {
  tabId: string;
  at: number;
}

export function parseLock(raw: string | null): TabLock | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<TabLock>;
    if (typeof value.tabId !== 'string' || !value.tabId) return null;
    if (typeof value.at !== 'number' || !Number.isFinite(value.at)) return null;
    return { tabId: value.tabId, at: value.at };
  } catch {
    return null;
  }
}

export function lockIsStale(lock: TabLock | null, now: number, staleMs = STALE_MS): boolean {
  if (!lock) return true;
  return now - lock.at > staleMs;
}

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function readLock(cityId: string): TabLock | null {
  const store = storage();
  if (!store) return null;
  try {
    return parseLock(store.getItem(LOCK_PREFIX + cityId));
  } catch {
    return null;
  }
}

function writeLock(cityId: string, lock: TabLock): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(LOCK_PREFIX + cityId, JSON.stringify(lock));
  } catch {
    // A full or blocked storage means no lock; the city stays writable.
  }
}

/** Take the city's write lock. False when another live tab holds it (this tab is then read-only). */
export function acquireCityLock(cityId: string, tabId: string, now = Date.now()): boolean {
  const current = readLock(cityId);
  if (current && current.tabId !== tabId && !lockIsStale(current, now)) return false;
  writeLock(cityId, { tabId, at: now });
  return true;
}

export function refreshCityLock(cityId: string, tabId: string, now = Date.now()): boolean {
  const current = readLock(cityId);
  if (current && current.tabId !== tabId && !lockIsStale(current, now)) return false;
  writeLock(cityId, { tabId, at: now });
  return true;
}

export function releaseCityLock(cityId: string, tabId: string): void {
  const current = readLock(cityId);
  if (current && current.tabId !== tabId) return;
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(LOCK_PREFIX + cityId);
  } catch {
    // Nothing to do: a stale lock expires on its own.
  }
}

const TAB_ID_KEY = 'terranova.tabId';

function freshTabId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  } catch {
    // Fall through.
  }
  return `tab-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}

/**
 * A per-tab id. It is kept in session storage, which survives a reload of the same tab but is not
 * shared between tabs, so reloading never locks a tab out of the city it was just playing (the
 * unmount that would release the lock does not run on a reload).
 */
export function makeTabId(): string {
  try {
    if (typeof sessionStorage !== 'undefined') {
      const kept = sessionStorage.getItem(TAB_ID_KEY);
      if (kept) return kept;
      const made = freshTabId();
      sessionStorage.setItem(TAB_ID_KEY, made);
      return made;
    }
  } catch {
    // Session storage blocked: a new id each load, and a stale lock expires on its own.
  }
  return freshTabId();
}
