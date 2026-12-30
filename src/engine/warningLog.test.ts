import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import messages from '../data/messages.json';
import en from '../i18n/locales/en.json';
import { cityWarnings, type CityWarning, type WarningId } from './cityWarnings';
import { emptyWarningLog, popupSeconds, stepNewsCards, stepWarningLog, warningsOnMap, type NewsCards } from './warningLog';

const warn = (id: WarningId): CityWarning => ({ id, level: 'now', key: `warn.${id}`, spot: null, fix: null });

describe('messages a player can keep up with (126)', () => {
  it('a problem has one row, keeps the hour it began, and moves to "Fixed today" only when it is really gone', () => {
    let log = stepWarningLog(emptyWarningLog(), [warn('noPower'), warn('moneyLow')], 10);
    log = stepWarningLog(log, [warn('noPower'), warn('moneyLow')], 14);
    expect(log.open.map((item) => [item.warning.id, item.since])).toEqual([['noPower', 10], ['moneyLow', 10]]);
    expect(log.fixed).toHaveLength(0);
    log = stepWarningLog(log, [warn('moneyLow')], 15);
    expect(log.open.map((item) => item.warning.id)).toEqual(['moneyLow']);
    expect(log.fixed.map((item) => [item.warning.id, item.at])).toEqual([['noPower', 15]]);
  });

  it('a fix that comes undone leaves "Fixed today", and a fix leaves it after one game day', () => {
    let log = stepWarningLog(emptyWarningLog(), [warn('noWater')], 1);
    log = stepWarningLog(log, [], 2);
    expect(stepWarningLog(log, [warn('noWater')], 3).fixed).toHaveLength(0);
    expect(stepWarningLog(log, [], 2 + messages.fixedStaysHours - 1).fixed).toHaveLength(1);
    expect(stepWarningLog(log, [], 2 + messages.fixedStaysHours).fixed).toHaveLength(0);
  });

  it('shows at most three on the map, worst first, and brings a closed one back when its time is up', () => {
    const list = (['fire', 'noPower', 'noWater', 'noSewage', 'moneyLow'] as const).map(warn);
    expect(warningsOnMap(list, {}, 5, 3)).toEqual({ shown: list.slice(0, 3), more: 2 });
    const closed = warningsOnMap(list, { fire: 53 }, 52, 3);
    expect(closed.shown.map((item) => item.id)).toEqual(['noPower', 'noWater', 'noSewage']);
    expect(warningsOnMap(list, { fire: 53 }, 53, 3).shown[0].id).toBe('fire');
  });

  it('a long text gets the long reading time', () => {
    expect(popupSeconds('x'.repeat(messages.popupLongFromLetters))).toBe(messages.popupSeconds);
    expect(popupSeconds('x'.repeat(messages.popupLongFromLetters + 1))).toBe(messages.popupLongSeconds);
  });

  it('every news card gets its full time in real seconds; ten at once wait their turn', () => {
    const ids = Array.from({ length: 10 }, (_, index) => `p${index}`);
    let state: NewsCards = { read: {}, done: new Set() };
    const seen = new Map<string, number>();
    for (let tick = 0; tick < 200; tick += 1) {
      const { shown } = stepNewsCards(state, ids, 0);
      expect(shown.length).toBeLessThanOrEqual(messages.newsCardsShown);
      for (const id of shown) seen.set(id, (seen.get(id) ?? 0) + 1);
      state = stepNewsCards(state, ids, 1000).state;
    }
    expect([...seen.values()]).toEqual(ids.map(() => messages.newsCardSeconds));
  });

  it('a city that loses money is warned a few days before it runs out, and told when it has', () => {
    const world = flatWorld({ size: 32, mode: 'classic' });
    world.population = 10;
    for (let x = 2; x < 30; x += 1) world.addRoadCell(x, 5);
    expect(cityWarnings(world, 1).some((item) => item.id === 'moneyLow')).toBe(false);
    world.treasury = -1;
    expect(cityWarnings(world, 1).find((item) => item.id === 'moneyLow')?.key).toBe('warn.money.empty');
  });

  it('a fall in approval within one day is a warning, a slow slide is not', () => {
    const world = flatWorld({ size: 32, mode: 'classic' });
    const day = (n: number, approval: number) => ({ day: n, income: 0, expenses: 0, net: 0, treasury: 0, approval });
    world.economy.history = [day(1, 60), day(2, 60 - messages.approvalDropPoints)];
    expect(cityWarnings(world, 3).map((item) => item.id)).toContain('approvalDrop');
    world.economy.history = [day(1, 60), day(2, 60 - messages.approvalDropPoints + 1)];
    expect(cityWarnings(world, 3).map((item) => item.id)).not.toContain('approvalDrop');
  });

  it('every warning has words for the problem, its button and its fix', () => {
    const fixed = Object.keys(en.messages.fixed).sort();
    const ids: WarningId[] = ['approvalDrop', 'buildersBusy', 'cemeteryFull', 'cemeteryLow', 'coldTomorrow', 'decision', 'emptying', 'fire', 'moneyLow', 'needBus', 'needCemetery', 'needClinic', 'needFire', 'needHighSchool', 'needPark', 'needPolice', 'needSchool', 'noPower', 'noSewage', 'noWater', 'plantBroken', 'plantNoRoad', 'plantPoor', 'roadFilling', 'roadNearFull', 'rubbishFull', 'schoolFull', 'slowGrowth', 'tallFire'];
    expect(fixed).toEqual(ids);
    for (const id of ids) if (id !== 'fire') expect(en.warn.fix).toHaveProperty(id);
  });
});
