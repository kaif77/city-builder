/**
 * The player's own record across cities — Phase 12, P-12.5.
 *
 * Campaign stars, challenge clears and the Daily Challenge's best scores and streak belong to the
 * player, not to a city: a new city must not forget that a campaign was finished. They therefore
 * live in browser storage, not in the save file (owner answer 2026-11-19), with the same
 * "junk loads as empty, never throws" rule the saves follow.
 */

export const PROFILE_KEY = 'terranova.profile.v1';
export const PROFILE_VERSION = 1;

export interface CampaignRecord {
  stars: number;
  cleared: boolean;
  /** The best (lowest) game hours a full clear took, for the ★★★ line. */
  bestHours?: number;
}

export interface DailyRecord {
  /** Local best per UTC date, newest kept only (`KEEP_DAYS`). */
  best: Record<string, number>;
  /** Days finished in a row, ending on `lastDate`. */
  streak: number;
  /** The UTC date of the last finished daily, or null. */
  lastDate: string | null;
}

export interface Profile {
  version: number;
  campaigns: Record<string, CampaignRecord>;
  challenges: Record<string, CampaignRecord>;
  daily: DailyRecord;
}

/** The daily keeps the last six days, as the spec asks (replay the last 6 days). */
export const KEEP_DAYS = 6;

export function emptyProfile(): Profile {
  return { version: PROFILE_VERSION, campaigns: {}, challenges: {}, daily: { best: {}, streak: 0, lastDate: null } };
}

function storageLike(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function loadProfile(storage: Storage | null = storageLike()): Profile {
  if (!storage) return emptyProfile();
  try {
    const text = storage.getItem(PROFILE_KEY);
    if (!text) return emptyProfile();
    return sanitizeProfile(JSON.parse(text));
  } catch {
    return emptyProfile();
  }
}

export function saveProfile(profile: Profile, storage: Storage | null = storageLike()): void {
  if (!storage) return;
  try {
    storage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // A full or blocked storage must never break the game; the record simply is not kept.
  }
}

/** Junk in, empty out. Every field is read defensively. */
export function sanitizeProfile(raw: unknown): Profile {
  const empty = emptyProfile();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return empty;
  const entry = raw as Record<string, unknown>;
  const readRecords = (value: unknown): Record<string, CampaignRecord> => {
    const out: Record<string, CampaignRecord> = {};
    if (!value || typeof value !== 'object' || Array.isArray(value)) return out;
    for (const [id, record] of Object.entries(value as Record<string, unknown>)) {
      if (!record || typeof record !== 'object') continue;
      const item = record as Record<string, unknown>;
      const stars = Number(item.stars);
      out[id] = {
        stars: Number.isFinite(stars) ? Math.min(3, Math.max(0, Math.floor(stars))) : 0,
        cleared: item.cleared === true,
        ...(Number.isFinite(Number(item.bestHours)) ? { bestHours: Math.max(0, Number(item.bestHours)) } : {}),
      };
    }
    return out;
  };
  const dailyRaw = (entry.daily && typeof entry.daily === 'object' ? entry.daily : {}) as Record<string, unknown>;
  const best: Record<string, number> = {};
  if (dailyRaw.best && typeof dailyRaw.best === 'object' && !Array.isArray(dailyRaw.best)) {
    for (const [date, score] of Object.entries(dailyRaw.best as Record<string, unknown>)) {
      const value = Number(score);
      if (/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(value)) best[date] = Math.max(0, Math.floor(value));
    }
  }
  return {
    version: PROFILE_VERSION,
    campaigns: readRecords(entry.campaigns),
    challenges: readRecords(entry.challenges),
    daily: {
      best,
      streak: Number.isFinite(Number(dailyRaw.streak)) ? Math.max(0, Math.floor(Number(dailyRaw.streak))) : 0,
      lastDate: typeof dailyRaw.lastDate === 'string' ? dailyRaw.lastDate : null,
    },
  };
}

/** Forget the days older than the last six, counted back from `today`. */
export function pruneDaily(profile: Profile, today: string): Profile {
  const keep = new Set<string>();
  const base = Date.parse(`${today}T00:00:00Z`);
  for (let index = 0; index < KEEP_DAYS; index += 1) {
    keep.add(new Date(base - index * 86_400_000).toISOString().slice(0, 10));
  }
  const best: Record<string, number> = {};
  for (const [date, score] of Object.entries(profile.daily.best)) {
    if (keep.has(date)) best[date] = score;
  }
  return { ...profile, daily: { ...profile.daily, best } };
}

/** Yesterday's UTC date. */
export function dayBefore(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
}

/**
 * Record a finished daily.
 *
 * - The day's best never goes down.
 * - The streak grows only when the run is *that day's* challenge and the last finish was the day
 *   before; replaying an older day raises its best and changes nothing else (owner answer).
 */
export function recordDaily(profile: Profile, date: string, score: number, today: string): Profile {
  const cleanScore = Math.max(0, Math.floor(score));
  const best = Math.max(profile.daily.best[date] ?? 0, cleanScore);
  const next: Profile = { ...profile, daily: { ...profile.daily, best: { ...profile.daily.best, [date]: best } } };
  if (date === today) {
    if (next.daily.lastDate === date) return pruneDaily(next, today);
    const continues = next.daily.lastDate === dayBefore(date);
    next.daily = {
      ...next.daily,
      streak: continues ? next.daily.streak + 1 : 1,
      lastDate: date,
    };
  }
  return pruneDaily(next, today);
}

/** Record a campaign or challenge result, keeping the best stars ever earned. */
export function recordScenario(
  profile: Profile,
  def: { id: string; kind: 'campaign' | 'challenge' | 'daily' },
  result: { cleared: boolean; stars: number; hours?: number },
): Profile {
  if (def.kind === 'daily') return profile;
  const bucket = def.kind === 'campaign' ? 'campaigns' : 'challenges';
  const old = profile[bucket][def.id];
  const stars = Math.max(old?.stars ?? 0, Math.min(3, Math.max(0, Math.floor(result.stars))));
  const cleared = Boolean(old?.cleared) || result.cleared;
  const bestHours = Math.min(
    old?.bestHours ?? Number.POSITIVE_INFINITY,
    Number.isFinite(result.hours ?? Number.NaN) ? (result.hours as number) : Number.POSITIVE_INFINITY,
  );
  return {
    ...profile,
    [bucket]: {
      ...profile[bucket],
      [def.id]: {
        stars,
        cleared,
        ...(Number.isFinite(bestHours) ? { bestHours } : {}),
      },
    },
  };
}

/** The six days a player may replay, newest first, with the best score if one was played. */
export function recentDays(profile: Profile, today: string): Array<{ date: string; best: number | null }> {
  const out: Array<{ date: string; best: number | null }> = [];
  for (let index = 0; index < KEEP_DAYS; index += 1) {
    const date = new Date(Date.parse(`${today}T00:00:00Z`) - index * 86_400_000).toISOString().slice(0, 10);
    out.push({ date, best: profile.daily.best[date] ?? null });
  }
  return out;
}
