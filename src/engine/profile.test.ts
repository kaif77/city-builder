import { describe, expect, it } from 'vitest';
import {
  KEEP_DAYS,
  PROFILE_KEY,
  dayBefore,
  emptyProfile,
  loadProfile,
  pruneDaily,
  recentDays,
  recordDaily,
  recordScenario,
  askForTour,
  restartTutorial,
  sanitizeProfile,
  saveProfile,
} from './profile';

/** The player's record across cities (game-modes.md §2, §4) — Phase 12, P-12.5. */

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

describe('the player profile', () => {
  it('starts empty and survives a save and load', () => {
    const storage = new MemoryStorage() as unknown as Storage;
    const profile = recordScenario(emptyProfile(), { id: 'river-bend', kind: 'campaign' }, { cleared: true, stars: 2 });
    saveProfile(profile, storage);
    expect(JSON.parse((storage as unknown as MemoryStorage).getItem(PROFILE_KEY) ?? '{}')).toBeTruthy();
    const loaded = loadProfile(storage);
    expect(loaded.campaigns['river-bend']).toEqual({ stars: 2, cleared: true });
  });

  it('never loses a star and keeps the best hours', () => {
    const first = recordScenario(emptyProfile(), { id: 'river-bend', kind: 'campaign' }, { cleared: true, stars: 3, hours: 300 });
    const worse = recordScenario(first, { id: 'river-bend', kind: 'campaign' }, { cleared: false, stars: 1, hours: 500 });
    expect(worse.campaigns['river-bend']).toEqual({ stars: 3, cleared: true, bestHours: 300 });
    const better = recordScenario(worse, { id: 'river-bend', kind: 'campaign' }, { cleared: true, stars: 1, hours: 200 });
    expect(better.campaigns['river-bend'].bestHours).toBe(200);
    expect(better.campaigns['river-bend'].stars).toBe(3);
  });

  it('keeps challenges in their own bucket and ignores the daily there', () => {
    const profile = recordScenario(emptyProfile(), { id: 'rush-hour', kind: 'challenge' }, { cleared: true, stars: 2 });
    expect(profile.challenges['rush-hour'].stars).toBe(2);
    expect(profile.campaigns).toEqual({});
    expect(recordScenario(profile, { id: 'x', kind: 'daily' }, { cleared: true, stars: 1 })).toBe(profile);
  });

  it('grows the streak only for a finished run on the day itself', () => {
    const first = recordDaily(emptyProfile(), '2026-11-19', 1200, '2026-11-19');
    expect(first.daily.streak).toBe(1);
    expect(first.daily.best['2026-11-19']).toBe(1200);
    // A second finish the same day changes nothing.
    expect(recordDaily(first, '2026-11-19', 900, '2026-11-19').daily.streak).toBe(1);
    // The next day continues it.
    const second = recordDaily(first, '2026-11-20', 900, '2026-11-20');
    expect(second.daily.streak).toBe(2);
    expect(second.daily.best['2026-11-20']).toBe(900);
    // A skipped day starts again at one.
    expect(recordDaily(second, '2026-11-22', 500, '2026-11-22').daily.streak).toBe(1);
  });

  it('replays an older day for its best score without touching the streak', () => {
    const played = recordDaily(emptyProfile(), '2026-11-19', 700, '2026-11-19');
    const replay = recordDaily(played, '2026-11-17', 1500, '2026-11-19');
    expect(replay.daily.streak).toBe(1);
    expect(replay.daily.lastDate).toBe('2026-11-19');
    expect(replay.daily.best['2026-11-17']).toBe(1500);
  });

  it('never lowers a day’s best score', () => {
    const high = recordDaily(emptyProfile(), '2026-11-19', 2000, '2026-11-19');
    const low = recordDaily(high, '2026-11-19', 100, '2026-11-19');
    expect(low.daily.best['2026-11-19']).toBe(2000);
  });

  it('keeps the last six days and forgets older ones', () => {
    let profile = emptyProfile();
    for (const date of ['2026-11-01', '2026-11-10', '2026-11-16', '2026-11-19']) {
      profile = recordDaily(profile, date, 100, '2026-11-19');
    }
    expect(Object.keys(profile.daily.best).sort()).toEqual(['2026-11-16', '2026-11-19']);
    expect(recentDays(profile, '2026-11-19')).toHaveLength(KEEP_DAYS);
    expect(recentDays(profile, '2026-11-19')[0]).toEqual({ date: '2026-11-19', best: 100 });
    expect(recentDays(profile, '2026-11-19')[5]).toEqual({ date: '2026-11-14', best: null });
  });

  it('steps back across a month boundary', () => {
    expect(dayBefore('2026-11-01')).toBe('2026-10-31');
  });

  it('loads junk as an empty profile instead of throwing', () => {
    expect(sanitizeProfile(null).daily.streak).toBe(0);
    expect(sanitizeProfile({ campaigns: 'nope' }).campaigns).toEqual({});
    const cleaned = sanitizeProfile({
      campaigns: { a: { stars: 9, cleared: 'yes' }, b: 'junk' },
      challenges: { c: { stars: 1, cleared: true } },
      daily: { best: { 'not-a-date': 5, '2026-11-19': 42 }, streak: -3, lastDate: 7 },
    });
    expect(cleaned.campaigns.a.stars).toBe(3);
    expect(cleaned.campaigns.a.cleared).toBe(false);
    expect(cleaned.campaigns.b).toBeUndefined();
    expect(cleaned.challenges.c.cleared).toBe(true);
    expect(cleaned.daily.best).toEqual({ '2026-11-19': 42 });
    expect(cleaned.daily.streak).toBe(0);
    expect(cleaned.daily.lastDate).toBeNull();
  });

  it('drops junk dates when pruning', () => {
    const profile = emptyProfile();
    profile.daily.best['2026-11-19'] = 10;
    profile.daily.best['junk'] = 10;
    expect(Object.keys(pruneDaily(profile, '2026-11-19').daily.best)).toEqual(['2026-11-19']);
  });

  it('handles a storage that refuses to write', () => {
    const broken = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
    } as unknown as Storage;
    expect(() => saveProfile(emptyProfile(), broken)).not.toThrow();
    expect(loadProfile(broken).daily.streak).toBe(0);
  });
});

describe('the guide state in the profile (tutorial.md §10)', () => {
  it('starts at the first step, shown', () => {
    expect(emptyProfile().tutorial).toEqual({ signals: [], hidden: false, tour: false });
  });

  it('keeps its signals and the hidden flag across a save', () => {
    const storage = new MemoryStorage() as unknown as Storage;
    const profile = { ...emptyProfile(), tutorial: { signals: ['look' as const, 'road' as const], hidden: true, tour: true } };
    saveProfile(profile, storage);
    expect(loadProfile(storage).tutorial).toEqual({ signals: ['look', 'road'], hidden: true, tour: true });
  });

  it('loads a version 2 profile with the guide at the first step', () => {
    const storage = new MemoryStorage() as unknown as Storage;
    (storage as unknown as MemoryStorage).setItem(
      PROFILE_KEY,
      JSON.stringify({ version: 2, campaigns: {}, daily: { best: {}, streak: 0, lastDate: null }, stats: {}, achievements: {} }),
    );
    expect(loadProfile(storage).tutorial).toEqual({ signals: [], hidden: false, tour: false });
  });

  it('loads a version 3 profile with its steps, and the quick tour not yet seen', () => {
    const old = sanitizeProfile({ version: 3, tutorial: { signals: ['look'], hidden: true } });
    expect(old.version).toBe(4);
    expect(old.tutorial).toEqual({ signals: ['look'], hidden: true, tour: false });
    expect(sanitizeProfile({ tutorial: { tour: 'yes' } }).tutorial.tour).toBe(false);
  });

  it('drops signals this build does not know', () => {
    expect(sanitizeProfile({ tutorial: { signals: ['road', 'nope', 'road'], hidden: true } }).tutorial).toEqual({
      signals: ['road'],
      hidden: true,
      tour: false,
    });
    expect(sanitizeProfile({ tutorial: 'junk' }).tutorial).toEqual({ signals: [], hidden: false, tour: false });
  });

  it('restarts the guide from Settings and keeps the rest of the profile', () => {
    const started = { ...emptyProfile(), tutorial: { signals: ['look' as const], hidden: true, tour: true } };
    const cleared = restartTutorial(started);
    expect(cleared.tutorial).toEqual({ signals: [], hidden: false, tour: true });
    expect(askForTour(started).tutorial).toEqual({ ...started.tutorial, tour: false });
    expect(cleared.version).toBe(started.version);
    expect(cleared.achievements).toEqual(started.achievements);
  });
});
