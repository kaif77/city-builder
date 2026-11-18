import { describe, expect, it } from 'vitest';
import questsData from '../data/quests.json';
import { QUESTS, QUESTS_ENABLED, QUEST_SEASON_DAYS, questsReport } from './quests';
import { flatWorld } from '../test/worlds';

/**
 * The quests shell (`city-info-feed.md` §2 and §20) — Phase 8.
 *
 * The panel and the data shape exist; the engine that offers and completes a quest is Phase 12's.
 * These cases pin the shell honestly: nothing is claimable, every row says so, and the data carries
 * the lifecycle the later engine has to follow.
 */

describe('the quests shell', () => {
  it('is an unbuilt shell, so the panel greys every row', () => {
    expect(QUESTS_ENABLED).toBe(false);
    expect(questsData.enabled).toBe(false);
    expect(QUESTS.length).toBeGreaterThan(0);
    expect(QUESTS.every((quest) => quest.built === false)).toBe(true);
    const report = questsReport(flatWorld({ size: 16 }));
    expect(report.enabled).toBe(false);
    expect(report.rows.every((row) => row.built === false)).toBe(true);
  });

  it('gives every quest a season, a goal, a reward and an i18n key for each', () => {
    for (const quest of QUESTS) {
      expect(quest.season.length).toBeGreaterThan(0);
      expect(quest.nameKey.startsWith('quests.')).toBe(true);
      expect(quest.goalKey.startsWith('quests.')).toBe(true);
      expect(quest.rewardKey.startsWith('quests.')).toBe(true);
      expect(quest.reward).toBeGreaterThan(0);
    }
    expect(new Set(QUESTS.map((quest) => quest.id)).size).toBe(QUESTS.length);
  });

  it('starts every row at “offered”, the first step of the spec’s lifecycle', () => {
    const report = questsReport();
    expect(report.rows.every((row) => row.status === 'offered')).toBe(true);
    expect(report.seasonDays).toBe(QUEST_SEASON_DAYS);
  });

  it('reads no world state, so it cannot change the simulation', () => {
    const first = questsReport(flatWorld({ size: 16 }));
    const second = questsReport();
    expect(first.rows).toEqual(second.rows);
  });
});
