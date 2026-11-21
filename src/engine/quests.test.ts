import { describe, expect, it } from 'vitest';
import questsData from '../data/quests.json';
import {
  QUESTS,
  QUESTS_ENABLED,
  QUEST_SEASON_DAYS,
  advanceQuests,
  questsReport,
  seasonIndex,
} from './quests';
import { flatWorld } from '../test/worlds';

/**
 * Seasonal quests (`city-info-feed.md` §2 and §20) — Phase 8 built the shell, Phase 12 (P-12.7)
 * the engine. Offered → Active → Done/Expired, one season at a time, the reward paid once.
 */

function worldWith(overrides: { population?: number; homes?: number; jobs?: number; treasury?: number | null }) {
  const world = flatWorld({ size: 16 });
  world.population = overrides.population ?? 0;
  world.treasury = overrides.treasury === undefined ? 50000 : overrides.treasury;
  const count = overrides.homes ?? 0;
  world.buildings = Array.from({ length: count }, (_, index) => ({
    id: `b${index}`,
    typeId: 'homes',
    state: 'built',
    x0: index,
    z0: 0,
    x1: index,
    z1: 0,
    residents: 0,
    jobs: overrides.jobs ?? 0,
  })) as never;
  return world;
}

describe('seasonal quests', () => {
  it('is on and every quest is built, one per season', () => {
    expect(QUESTS_ENABLED).toBe(true);
    expect(questsData.enabled).toBe(true);
    expect(QUESTS.every((quest) => quest.built === true)).toBe(true);
    expect(new Set(QUESTS.map((quest) => quest.season)).size).toBe(QUESTS.length);
    for (const quest of QUESTS) {
      expect(quest.nameKey.startsWith('quests.')).toBe(true);
      expect(quest.goalKey.startsWith('quests.')).toBe(true);
      expect(quest.rewardKey.startsWith('quests.')).toBe(true);
      expect(quest.reward).toBeGreaterThan(0);
      expect(quest.goalValue).toBeGreaterThan(0);
    }
  });

  it('turns the season every seasonDays days', () => {
    expect(seasonIndex(1)).toBe(0);
    expect(seasonIndex(QUEST_SEASON_DAYS)).toBe(0);
    expect(seasonIndex(QUEST_SEASON_DAYS + 1)).toBe(1);
    expect(seasonIndex(QUEST_SEASON_DAYS * 3 + 1)).toBe(3);
    expect(seasonIndex(QUEST_SEASON_DAYS * QUESTS.length + 1)).toBe(0);
  });

  it('offers the season ahead, runs the current one and expires the ones behind', () => {
    const world = worldWith({});
    // No state yet: day 1 is the first season's turn.
    const report = questsReport(world, 1);
    expect(report.rows[0].status).toBe('active');
    expect(report.rows[1].status).toBe('offered');
    expect(report.daysLeft).toBe(QUEST_SEASON_DAYS);
    expect(questsReport(world, QUEST_SEASON_DAYS + 1).rows[0].status).toBe('expired');
  });

  it('pays the active quest once when its goal is met, and never again', () => {
    const world = worldWith({ homes: 40 });
    const first = advanceQuests(world, 1);
    expect(first.paid?.id).toBe('springHomes');
    expect(world.treasury).toBe(50000 + 2500);
    const second = advanceQuests(world, 2);
    expect(second.paid).toBeNull();
    expect(world.treasury).toBe(52500);
    expect(questsReport(world, 1).rows[0].status).toBe('done');
  });

  it('pays nothing while the goal is short, and nothing in Sandbox', () => {
    const empty = worldWith({ homes: 39 });
    expect(advanceQuests(empty, 1).paid).toBeNull();
    const sandbox = worldWith({ homes: 40, treasury: null });
    const paid = advanceQuests(sandbox, 1);
    expect(paid.paid?.id).toBe('springHomes');
    expect(sandbox.treasury).toBeNull();
  });

  it('expires a season that ended without its goal and reports it', () => {
    const world = worldWith({ homes: 0 });
    advanceQuests(world, 1);
    const turn = advanceQuests(world, QUEST_SEASON_DAYS + 1);
    expect(turn.expired?.id).toBe('springHomes');
    expect(questsReport(world, QUEST_SEASON_DAYS + 1).rows[0].status).toBe('expired');
  });

  it('reads jobs and people for the other seasons', () => {
    const world = worldWith({ jobs: 300, homes: 2, population: 1200 });
    const jobsDay = QUEST_SEASON_DAYS + 1;
    const paidJobs = advanceQuests(world, jobsDay);
    expect(paidJobs.paid?.id).toBe('summerJobs');
    const peopleDay = QUEST_SEASON_DAYS * 2 + 1;
    expect(advanceQuests(world, peopleDay).paid?.id).toBe('autumnSchools');
  });
});
