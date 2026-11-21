import { afterEach, describe, expect, it } from 'vitest';
import {
  acquireCityLock,
  lockIsStale,
  makeTabId,
  parseLock,
  refreshCityLock,
  releaseCityLock,
  STALE_MS,
} from './tabLock';

afterEach(() => {
  try {
    localStorage.clear();
  } catch {
    // No storage in this environment.
  }
});

describe('the two-tab lock (saves.md §4)', () => {
  it('reads only well-formed locks', () => {
    expect(parseLock(null)).toBeNull();
    expect(parseLock('junk')).toBeNull();
    expect(parseLock('{"tabId":"","at":1}')).toBeNull();
    expect(parseLock('{"tabId":"a","at":"soon"}')).toBeNull();
    expect(parseLock('{"tabId":"a","at":10}')).toEqual({ tabId: 'a', at: 10 });
  });

  it('treats a missing lock and an old one as free', () => {
    expect(lockIsStale(null, 1000)).toBe(true);
    expect(lockIsStale({ tabId: 'a', at: 1000 }, 1000 + STALE_MS + 1)).toBe(true);
    expect(lockIsStale({ tabId: 'a', at: 1000 }, 1000 + 100)).toBe(false);
  });

  it('gives the city to the first tab and makes the second read-only', () => {
    expect(acquireCityLock('city', 'tab-a', 1000)).toBe(true);
    expect(acquireCityLock('city', 'tab-b', 1001)).toBe(false);
    // The first tab can always refresh its own lock.
    expect(refreshCityLock('city', 'tab-a', 2000)).toBe(true);
    // A different city is a different lock.
    expect(acquireCityLock('other', 'tab-b', 1001)).toBe(true);
  });

  it('hands the city to a new tab once the old one is stale', () => {
    acquireCityLock('city', 'tab-a', 1000);
    expect(acquireCityLock('city', 'tab-b', 1000 + STALE_MS + 1)).toBe(true);
  });

  it('frees the lock when the tab releases it', () => {
    acquireCityLock('city', 'tab-a', 1000);
    releaseCityLock('city', 'tab-a');
    expect(acquireCityLock('city', 'tab-b', 1001)).toBe(true);
  });

  it('never lets another tab release a live lock', () => {
    acquireCityLock('city', 'tab-a', 1000);
    releaseCityLock('city', 'tab-b');
    expect(acquireCityLock('city', 'tab-b', 1001)).toBe(false);
  });

  it('keeps the same tab id across a reload, so the reloaded tab reclaims its own lock', () => {
    sessionStorage.clear();
    const before = makeTabId();
    expect(makeTabId()).toBe(before);
    acquireCityLock('city', before, 1000);
    // After a reload the old page never released the lock, but the id is the same.
    expect(acquireCityLock('city', makeTabId(), 1001)).toBe(true);
    sessionStorage.clear();
    expect(makeTabId()).not.toBe(before);
  });
});
