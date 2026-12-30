import achievementsData from '../data/achievements.json';
import trafficConfig from '../data/traffic.json';
import type { Profile, ProfileStats } from './profile';
import type { TerrainWorld } from './world';

/**
 * Badges (achievements.md §2, §19). One row per badge in `src/data/achievements.json`; one pure
 * evaluation pass reads the profile's stats and unlocks what has been reached. Nothing here changes
 * a city: a badge is a record, never money or an unlock (achievements.md §8).
 */

export interface BadgeRow {
  id: string;
  nameKey: string;
  descKey: string;
  metric: string;
  target: number;
  scope: 'any' | 'mode';
  sandbox: boolean;
  soundKey?: string;
  /** A second condition that must also be met (Car-free needs its people and its transit share). */
  requires?: { metric: string; target: number };
}

export interface RankRow {
  id: string;
  badges: number;
  nameKey: string;
}

export const BADGES = achievementsData.badges as BadgeRow[];
export const RANKS = achievementsData.ranks as RankRow[];
export const ACHIEVEMENT_IDS = BADGES.map((badge) => badge.id);
const BADGE_BY_ID = new Map(BADGES.map((badge) => [badge.id, badge]));

/** Metrics that need more than one stat (Car-free's people, and the campaign rows). */
function clearedCampaigns(profile: Profile): number {
  return Object.values(profile.campaigns).filter((record) => record.cleared).length;
}

function campaignStars(profile: Profile): number {
  return Object.values(profile.campaigns).reduce((best, record) => Math.max(best, record.stars), 0);
}

export function metricValue(profile: Profile, metric: string): number {
  if (metric === 'campaigns.cleared') return clearedCampaigns(profile);
  if (metric === 'campaigns.stars') return campaignStars(profile);
  const value = (profile.stats as unknown as Record<string, unknown>)[metric];
  if (Array.isArray(value)) return value.length;
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/** 0–1, never beyond 1; a badge with a second condition needs both (achievements.md §2.4). */
export function progressOf(badge: BadgeRow, profile: Profile): number {
  const target = Math.max(1e-9, badge.target);
  const own = Math.min(1, Math.max(0, metricValue(profile, badge.metric) / target));
  if (badge.requires) {
    const other = Math.min(1, Math.max(0, metricValue(profile, badge.requires.metric) / Math.max(1e-9, badge.requires.target)));
    return Math.min(own, other);
  }
  return own;
}

export interface EvaluationResult {
  profile: Profile;
  /** The badges unlocked by this pass, in the data's own order. */
  unlocked: string[];
}

/**
 * One pass over the badge list. Progress never falls, an unlocked badge is never taken back, and a
 * badge already in the profile is never reported again (achievements.md §3, §20).
 */
export function evaluateAchievements(profile: Profile, today: string): EvaluationResult {
  const achievements = { ...profile.achievements };
  const unlocked: string[] = [];
  for (const badge of BADGES) {
    const existing = achievements[badge.id];
    const progress = Math.max(existing?.progress ?? 0, progressOf(badge, profile));
    if (progress >= 1) {
      if (existing?.unlockedOn) {
        achievements[badge.id] = { ...existing, progress };
        continue;
      }
      achievements[badge.id] = { unlockedOn: today, progress: 1 };
      unlocked.push(badge.id);
      continue;
    }
    achievements[badge.id] = { unlockedOn: existing?.unlockedOn ?? '', progress };
  }
  return { profile: { ...profile, achievements }, unlocked };
}

export function badgeById(id: string): BadgeRow | undefined {
  return BADGE_BY_ID.get(id);
}

export function ranksFor(count: number): RankRow {
  let current = RANKS[0];
  for (const rank of RANKS) {
    if (count >= rank.badges) current = rank;
  }
  return current;
}

export function nextRank(count: number): RankRow | null {
  for (const rank of RANKS) {
    if (count < rank.badges) return rank;
  }
  return null;
}

/** The badge closest to being earned, for the Profile screen's "Next up" strip. */
export function nextUp(profile: Profile): { badge: BadgeRow; progress: number } | null {
  let best: { badge: BadgeRow; progress: number } | null = null;
  for (const badge of BADGES) {
    const record = profile.achievements[badge.id];
    if (record?.unlockedOn) continue;
    const progress = Math.max(record?.progress ?? 0, progressOf(badge, profile));
    if (!best || progress > best.progress) best = { badge, progress };
  }
  return best;
}

export interface CityStatsOptions {
  day: number;
  /** The bus share the traffic report last gave (0–1). */
  transitShare?: number;
  /** A Sandbox city records only the "made it" stats (achievements.md §9). */
  sandbox?: boolean;
  /** Real minutes played since the last snapshot. */
  minutes?: number;
  /** Style ids used by the city and its districts. */
  styles?: string[];
}

/**
 * Fold one city's readings into the player's bests. Every number only ever rises, and a Sandbox
 * city is kept out of population, treasury and transit (the exploit achievements.md §8 names).
 */
export function recordCityStats(profile: Profile, world: TerrainWorld, options: CityStatsOptions): Profile {
  const stats: ProfileStats = { ...profile.stats };
  const maps = new Set(stats.mapsPlayed);
  const styles = new Set(stats.stylesUsed);
  for (const style of options.styles ?? []) if (style) styles.add(style);
  for (const district of world.districts) if (district.styleId) styles.add(district.styleId);
  maps.add(world.meta.mapId);
  styles.add(world.styleId);

  stats.mapsPlayed = [...maps];
  stats.stylesUsed = [...styles];
  stats.biggestMap = Math.max(stats.biggestMap, world.size);
  stats.oldestCityDay = Math.max(stats.oldestCityDay, Math.floor(options.day));
  stats.minutesPlayed += Math.max(0, Math.floor(options.minutes ?? 0));

  if (options.sandbox) return { ...profile, stats };

  stats.bestPopulation = Math.max(stats.bestPopulation, Math.floor(world.population));
  if (world.treasury !== null) {
    // Borrowed money is not savings: what the bank is still owed is taken off first (play-test 71).
    const owed = world.economy.loans.reduce((sum, loan) => sum + loan.remaining, 0);
    stats.peakTreasury = Math.max(stats.peakTreasury, Math.floor(world.treasury - owed));
  }
  if (typeof options.transitShare === 'number' && Number.isFinite(options.transitShare)) {
    // Never above the engine's own cap, so the badge's target can be reached (achievements.md §19).
    const cap = transitShareCap();
    stats.maxTransitShare = Math.max(stats.maxTransitShare, Math.min(cap, Math.max(0, options.transitShare)));
  }
  return { ...profile, stats };
}

/** One more city in the album (First Plan), never a falling count. */
export function recordCitiesSaved(profile: Profile, count: number): Profile {
  return { ...profile, stats: { ...profile.stats, citiesSaved: Math.max(profile.stats.citiesSaved, Math.floor(count)) } };
}

/** A loan paid off before its final day (Debt Free). */
export function recordLoanRepaid(profile: Profile): Profile {
  return {
    ...profile,
    stats: { ...profile.stats, loansRepaidEarly: profile.stats.loansRepaidEarly + 1 },
  };
}

/** The bus share's cap, read from the traffic data; one test asserts the Car-free target is inside it. */
export function transitShareCap(): number {
  return trafficConfig.shareCap;
}
