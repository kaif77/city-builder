import { describe, expect, it } from 'vitest';
import { approvalSeries, approvalWaiting, cityGraphs, moneySeries, populationSeries } from './graphs';
import { applySavedEconomy, closeDay, economyToSave } from './budget';
import { flatWorld } from '../test/worlds';

/**
 * The three graphs (`city-info-feed.md` §2 and §10) — Phase 8.
 *
 * Population and money come from the same day record the close writes; approval comes from the
 * optional number the owner approved adding to that record. A day without it is skipped, not drawn
 * as a zero.
 */

describe('the graphs’ sources', () => {
  it('draws population and money from every closed day, oldest first', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    world.population = 10;
    closeDay(world, 1);
    world.population = 25;
    closeDay(world, 2);
    expect(populationSeries(world)).toEqual([
      { day: 1, value: 10 },
      { day: 2, value: 25 },
    ]);
    expect(moneySeries(world)).toHaveLength(2);
    expect(moneySeries(world)[1].value).toBe(world.treasury);
  });

  it('records the mood in the day record when the close is given it', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    closeDay(world, 1, 62);
    closeDay(world, 2, 58);
    expect(world.economy.history[0].approval).toBe(62);
    expect(approvalSeries(world)).toEqual([
      { day: 1, value: 62 },
      { day: 2, value: 58 },
    ]);
  });

  it('leaves out a day with no stored mood instead of drawing it as zero', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    closeDay(world, 1, null);
    closeDay(world, 2, 44);
    closeDay(world, 3, null);
    expect(world.economy.history[0].approval).toBeUndefined();
    expect(approvalSeries(world)).toEqual([{ day: 2, value: 44 }]);
    expect(approvalWaiting(world)).toBe(false);
  });

  it('says the approval graph is waiting when no day has a mood', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    closeDay(world, 1);
    expect(approvalSeries(world)).toEqual([]);
    expect(approvalWaiting(world)).toBe(true);
    expect(cityGraphs(world).population).toHaveLength(1);
  });

  it('keeps the mood through a save and load', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    closeDay(world, 1, 51);
    const loaded = flatWorld({ size: 16, mode: 'classic' });
    applySavedEconomy(loaded, economyToSave(world));
    expect(approvalSeries(loaded)).toEqual([{ day: 1, value: 51 }]);
  });

  it('drops a junk mood rather than drawing it', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    applySavedEconomy(world, {
      history: [
        { day: 1, income: 0, expenses: 0, net: 0, treasury: 100, approval: 'high' },
        { day: 2, income: 0, expenses: 0, net: 0, treasury: 100, approval: 70 },
      ],
    });
    expect(approvalSeries(world)).toEqual([{ day: 2, value: 70 }]);
  });

  it('draws nothing for a city that has never closed a day', () => {
    const world = flatWorld({ size: 16 });
    expect(cityGraphs(world)).toEqual({ population: [], money: [], approval: [] });
  });
});
