/**
 * The player's own record across cities — Phase 12, P-12.5.
 *
 * Campaign stars, challenge clears and the Daily Challenge's best scores and streak belong to the
 * player, not to a city: a new city must not forget that a campaign was finished. They therefore
 * live in browser storage, not in the save file (owner answer 2026-11-19), with the same
 * "junk loads as empty, never throws" rule the saves follow.
 */

import achievementsData from '../data/achievements.json';
import { emptyTutorial, sanitizeTutorial, type TutorialState } from './tutorial';

export const PROFILE_KEY = 'terranova.profile.v1';
/** Version 3 adds the tutorial state (tutorial.md §10), version 4 whether the quick tour was seen (§22); the key stays. */
export const PROFILE_VERSION = 4;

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

export interface ProfileStats {
  /** The best ever seen, never a falling number. */
  bestPopulation: number;
  peakTreasury: number;
  minutesPlayed: number;
  oldestCityDay: number;
  biggestMap: number;
  mapsPlayed: string[];
  stylesUsed: string[];
  loansRepaidEarly: number;
  citiesSaved: number;
  maxTransitShare: number;
}

export interface AchievementRecord {
  unlockedOn: string;
  progress: number;
}

export interface Profile {
  version: number;
  campaigns: Record<string, CampaignRecord>;
  challenges: Record<string, CampaignRecord>;
  daily: DailyRecord;
  /** Version 2: the running bests every badge reads. */
  stats: ProfileStats;
  /** Version 2: `{ id: { unlockedOn, progress } }`, never unset once earned. */
  achievements: Record<string, AchievementRecord>;
  /** Version 3: the first-steps guide's signals and whether the player hid it. */
  tutorial: TutorialState;
}

/** The daily keeps the last six days, as the spec asks (replay the last 6 days). */
export const KEEP_DAYS = 6;

export function emptyStats(): ProfileStats {
  return {
    bestPopulation: 0,
    peakTreasury: 0,
    minutesPlayed: 0,
    oldestCityDay: 0,
    biggestMap: 0,
    mapsPlayed: [],
    stylesUsed: [],
    loansRepaidEarly: 0,
    citiesSaved: 0,
    maxTransitShare: 0,
  };
}

export function emptyProfile(): Profile {
  return {
    version: PROFILE_VERSION,
    campaigns: {},
    challenges: {},
    daily: { best: {}, streak: 0, lastDate: null },
    stats: emptyStats(),
    achievements: {},
    tutorial: emptyTutorial(),
  };
}

/** Settings → Tutorial: the card comes back at the first step. */
export function restartTutorial(profile: Profile): Profile {
  return { ...profile, tutorial: { ...emptyTutorial(), tour: profile.tutorial.tour } };
}

/** Settings → Tutorial, from the title screen: the quick tour opens with the next new city. */
export function askForTour(profile: Profile): Profile {
  return { ...profile, tutorial: { ...profile.tutorial, tour: false } };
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
    // A version 1 profile has neither block: it loads with empty ones and keeps its stars.
    stats: readStats(entry.stats),
    achievements: readAchievements(entry.achievements),
    // A version 1 or 2 profile has no guide state: it starts at the first step. A version 3 one has not seen the quick tour.
    tutorial: sanitizeTutorial(entry.tutorial),
  };
}

function wholeNumber(value: unknown, fallback = 0): number {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.floor(number)) : fallback;
}

function readSet(value: unknown, limit = 64): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !item) continue;
    if (!out.includes(item)) out.push(item.slice(0, 64));
    if (out.length >= limit) break;
  }
  return out;
}

export function readStats(raw: unknown): ProfileStats {
  const empty = emptyStats();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return empty;
  const item = raw as Record<string, unknown>;
  const share = Number(item.maxTransitShare);
  return {
    bestPopulation: wholeNumber(item.bestPopulation),
    peakTreasury: wholeNumber(item.peakTreasury),
    minutesPlayed: wholeNumber(item.minutesPlayed),
    oldestCityDay: wholeNumber(item.oldestCityDay),
    biggestMap: wholeNumber(item.biggestMap),
    mapsPlayed: readSet(item.mapsPlayed),
    stylesUsed: readSet(item.stylesUsed),
    loansRepaidEarly: wholeNumber(item.loansRepaidEarly),
    citiesSaved: wholeNumber(item.citiesSaved),
    maxTransitShare: Number.isFinite(share) ? Math.min(1, Math.max(0, share)) : 0,
  };
}

function readAchievements(raw: unknown): Record<string, AchievementRecord> {
  const out: Record<string, AchievementRecord> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  // A badge id this build no longer knows is dropped (achievements.md §4); a new one starts at 0.
  const known = new Set((achievementsData.badges as Array<{ id: string }>).map((badge) => badge.id));
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!known.has(id)) continue;
    if (!value || typeof value !== 'object') continue;
    const item = value as Record<string, unknown>;
    const progress = Number(item.progress);
    out[id] = {
      unlockedOn: typeof item.unlockedOn === 'string' ? item.unlockedOn : '',
      progress: Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0,
    };
  }
  return out;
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
