import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import {
  BADGES,
  RANKS,
  badgeById,
  evaluateAchievements,
  metricValue,
  nextRank,
  nextUp,
  progressOf,
  ranksFor,
  recordCitiesSaved,
  recordCityStats,
  recordLoanRepaid,
  transitShareCap,
} from './achievements';
import { PROFILE_VERSION, emptyProfile, sanitizeProfile, type Profile } from './profile';

const TODAY = '2026-11-19';

function withStats(overrides: Partial<Profile['stats']>): Profile {
  const profile = emptyProfile();
  return { ...profile, stats: { ...profile.stats, ...overrides } };
}

describe('the badge list (achievements.md §19)', () => {
  it('ships fourteen MVP badges, with Survivor left out', () => {
    expect(BADGES).toHaveLength(14);
    expect(badgeById('survivor')).toBeUndefined();
    expect(BADGES.map((badge) => badge.id)).toContain('many-pens');
  });

  it('asks for three styles and 40 % transit, both reachable', () => {
    expect(badgeById('many-pens')?.target).toBe(3);
    expect(badgeById('car-free')?.target).toBe(0.4);
    expect(badgeById('car-free')?.requires).toEqual({ metric: 'bestPopulation', target: 20000 });
    // The target can never sit above the engine's own cap.
    expect(badgeById('car-free')!.target).toBeLessThanOrEqual(transitShareCap());
    expect(transitShareCap()).toBe(0.5);
  });

  it('ranks at 0 / 5 / 10 / 13 badges', () => {
    expect(RANKS.map((rank) => rank.badges)).toEqual([0, 5, 10, 13]);
    expect(ranksFor(0).id).toBe('councillor');
    expect(ranksFor(4).id).toBe('councillor');
    expect(ranksFor(5).id).toBe('deputy-mayor');
    expect(ranksFor(9).id).toBe('deputy-mayor');
    expect(ranksFor(10).id).toBe('mayor');
    expect(ranksFor(13).id).toBe('governor');
    expect(nextRank(0)?.id).toBe('deputy-mayor');
    expect(nextRank(13)).toBeNull();
  });
});

describe('one evaluation pass (achievements.md §2.4, §17)', () => {
  it('unlocks nothing on an empty profile and leaves every bar at zero', () => {
    const result = evaluateAchievements(emptyProfile(), TODAY);
    expect(result.unlocked).toEqual([]);
    for (const badge of BADGES) {
      expect(result.profile.achievements[badge.id]).toMatchObject({ progress: 0, unlockedOn: '' });
    }
  });

  it('unlocks a badge once, and never reports it again', () => {
    const profile = withStats({ bestPopulation: 500 });
    const first = evaluateAchievements(profile, TODAY);
    expect(first.unlocked).toEqual(['small-town']);
    expect(first.profile.achievements['small-town']).toEqual({ unlockedOn: TODAY, progress: 1 });
    const second = evaluateAchievements(first.profile, '2026-11-20');
    expect(second.unlocked).toEqual([]);
    expect(second.profile.achievements['small-town'].unlockedOn).toBe(TODAY);
  });

  it('never goes past 1, and never falls back when a stat falls', () => {
    const above = withStats({ bestPopulation: 25000 });
    expect(progressOf(badgeById('metropolis')!, above)).toBe(1);
    const unlocked = evaluateAchievements(above, TODAY).profile;
    const fallen = { ...unlocked, stats: { ...unlocked.stats, bestPopulation: 10 } };
    const again = evaluateAchievements(fallen, '2026-11-21');
    expect(again.unlocked).toEqual([]);
    expect(again.profile.achievements['metropolis']).toMatchObject({
      unlockedOn: TODAY,
      progress: 1,
    });
  });

  it('reports two badges unlocked in one pass in the data’s own order', () => {
    const result = evaluateAchievements(withStats({ bestPopulation: 2000 }), TODAY);
    expect(result.unlocked).toEqual(['small-town', 'growing-city']);
  });

  it('records progress below the target without unlocking', () => {
    const result = evaluateAchievements(withStats({ bestPopulation: 1204 }), TODAY);
    expect(result.profile.achievements['growing-city']).toEqual({ unlockedOn: '', progress: 0.602 });
    expect(result.unlocked).toEqual(['small-town']);
  });

  it('needs both halves of Car-free', () => {
    const shareOnly = evaluateAchievements(withStats({ maxTransitShare: 0.45, bestPopulation: 5000 }), TODAY);
    expect(shareOnly.unlocked).not.toContain('car-free');
    const both = evaluateAchievements(withStats({ maxTransitShare: 0.42, bestPopulation: 20000 }), TODAY);
    expect(both.unlocked).toContain('car-free');
  });

  it('counts campaigns and their best stars', () => {
    const profile: Profile = {
      ...emptyProfile(),
      campaigns: {
        'river-bend': { stars: 2, cleared: true },
        'harbour-watch': { stars: 1, cleared: false },
      },
    };
    expect(metricValue(profile, 'campaigns.cleared')).toBe(1);
    expect(metricValue(profile, 'campaigns.stars')).toBe(2);
    const result = evaluateAchievements(profile, TODAY);
    expect(result.unlocked).toContain('story-finished');
    expect(result.unlocked).not.toContain('three-stars');
  });

  it('reads set sizes for maps and styles', () => {
    const profile = withStats({ mapsPlayed: ['a', 'b', 'c'], stylesUsed: ['x', 'y', 'z'] });
    const result = evaluateAchievements(profile, TODAY);
    expect(result.unlocked).toEqual(expect.arrayContaining(['world-traveller', 'many-pens']));
    expect(evaluateAchievements(withStats({ mapsPlayed: ['a', 'b'] }), TODAY).unlocked).not.toContain('world-traveller');
  });

  it('unlocks Debt Free after three early payoffs', () => {
    let profile = emptyProfile();
    profile = recordLoanRepaid(recordLoanRepaid(profile));
    expect(evaluateAchievements(profile, TODAY).unlocked).not.toContain('debt-free');
    profile = recordLoanRepaid(profile);
    expect(evaluateAchievements(profile, TODAY).unlocked).toContain('debt-free');
  });

  it('picks the closest locked badge for Next up', () => {
    const result = evaluateAchievements(withStats({ bestPopulation: 1500, minutesPlayed: 20 }), TODAY);
    const next = nextUp(result.profile);
    expect(next?.badge.id).toBe('growing-city');
    expect(next?.progress).toBeCloseTo(0.75, 5);
  });
});

describe('folding a city into the player’s bests (achievements.md §9)', () => {
  function city(mode: 'classic' | 'sandbox' = 'classic') {
    const world = flatWorld();
    world.meta.mode = mode;
    world.meta.mapId = 'green-valley';
    world.styleId = 'garden-city';
    world.population = 1200;
    world.treasury = 30000;
    return world;
  }

  it('does not count what the bank is still owed as savings (play-test 71)', () => {
    const rich = city();
    rich.treasury = 1_200_000;
    rich.economy.loans = [{ remaining: 1_060_000 } as (typeof rich.economy.loans)[number]];
    expect(recordCityStats(emptyProfile(), rich, { day: 40 }).stats.peakTreasury).toBe(140_000);
  });

  it('keeps the best numbers a Classic city reached', () => {
    const profile = recordCityStats(emptyProfile(), city(), { day: 40, transitShare: 0.2, minutes: 5 });
    expect(profile.stats.bestPopulation).toBe(1200);
    expect(profile.stats.peakTreasury).toBe(30000);
    expect(profile.stats.oldestCityDay).toBe(40);
    expect(profile.stats.minutesPlayed).toBe(5);
    expect(profile.stats.mapsPlayed).toEqual(['green-valley']);
    expect(profile.stats.stylesUsed).toContain('garden-city');
    // A later, smaller city never lowers a best.
    const smaller = city();
    smaller.population = 10;
    smaller.treasury = 1;
    const after = recordCityStats(profile, smaller, { day: 2 });
    expect(after.stats.bestPopulation).toBe(1200);
    expect(after.stats.peakTreasury).toBe(30000);
    expect(after.stats.oldestCityDay).toBe(40);
  });

  it('records only the "made it" stats from a Sandbox city', () => {
    const sandbox = city('sandbox');
    sandbox.treasury = null;
    const profile = recordCityStats(emptyProfile(), sandbox, { day: 40, transitShare: 0.45, sandbox: true });
    expect(profile.stats.bestPopulation).toBe(0);
    expect(profile.stats.peakTreasury).toBe(0);
    expect(profile.stats.maxTransitShare).toBe(0);
    expect(profile.stats.oldestCityDay).toBe(40);
    expect(profile.stats.mapsPlayed).toEqual(['green-valley']);
    // A Sandbox snapshot therefore cannot unlock the numbers badges.
    const result = evaluateAchievements(profile, TODAY);
    expect(result.unlocked).not.toContain('small-town');
    expect(result.unlocked).not.toContain('car-free');
  });

  it('clamps the transit share to the engine cap', () => {
    const profile = recordCityStats(emptyProfile(), city(), { day: 1, transitShare: 0.9 });
    expect(profile.stats.maxTransitShare).toBe(transitShareCap());
  });

  it('counts saved cities without ever lowering the count', () => {
    const profile = recordCitiesSaved(emptyProfile(), 2);
    expect(profile.stats.citiesSaved).toBe(2);
    expect(recordCitiesSaved(profile, 1).stats.citiesSaved).toBe(2);
  });
});

describe('profile versions (achievements.md §10)', () => {
  it('loads a version 1 profile with its stars, clears, daily and streak kept', () => {
    const old = {
      version: 1,
      campaigns: { 'river-bend': { stars: 3, cleared: true, bestHours: 200 } },
      challenges: { 'rush-hour': { stars: 2, cleared: true } },
      daily: { best: { '2026-11-19': 1786 }, streak: 4, lastDate: '2026-11-19' },
    };
    const profile = sanitizeProfile(old);
    expect(profile.version).toBe(PROFILE_VERSION);
    expect(profile.campaigns['river-bend']).toEqual({ stars: 3, cleared: true, bestHours: 200 });
    expect(profile.challenges['rush-hour'].stars).toBe(2);
    expect(profile.daily.streak).toBe(4);
    expect(profile.stats.bestPopulation).toBe(0);
    expect(profile.achievements).toEqual({});
  });

  it('drops a badge id this build no longer knows', () => {
    const profile = sanitizeProfile({
      version: 2,
      achievements: {
        'small-town': { unlockedOn: '2026-11-19', progress: 1 },
        'a-badge-from-the-future': { unlockedOn: '2026-11-19', progress: 1 },
      },
    });
    expect(Object.keys(profile.achievements)).toEqual(['small-town']);
  });

  it('loads junk as an empty profile', () => {
    expect(sanitizeProfile('junk').stats.bestPopulation).toBe(0);
    expect(sanitizeProfile({ stats: { bestPopulation: -5, maxTransitShare: 4 } }).stats).toMatchObject({
      bestPopulation: 0,
      maxTransitShare: 1,
    });
  });
});
