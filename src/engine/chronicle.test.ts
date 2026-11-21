import { describe, expect, it } from 'vitest';
import balance from '../data/balance.json';
import {
  advanceChronicle,
  chronicleEntries,
  chronicleOf,
  chronicleReport,
  chronicleYear,
  foundCity,
  recordStage,
} from './chronicle';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord, Demand } from './buildings';

/**
 * The city chronicle (`city-info-feed.md` §2, `progression.md` §6) — Phase 7, piece P-7.5.
 *
 * Four kinds of day are written down and nothing else: the founding, a stage, a big arrival and a
 * big demand swing. The thresholds are `balance.json → chronicle`, so these tests read them from
 * the data file rather than repeating the numbers.
 */

const RULES = balance.chronicle;
const FLAT: Demand = { homes: 0, shops: 0, industry: 0, offices: 0 };

function demand(overrides: Partial<Demand> = {}): Demand {
  return { ...FLAT, ...overrides };
}

describe('the city chronicle (P-7.5)', () => {
  it('writes the founding line once, and never twice', () => {
    const world = flatWorld();
    expect(foundCity(world, 1, 1950)?.textKey).toBe('chronicle.founded');
    expect(foundCity(world, 1, 1950)).toBeNull();
    const entries = chronicleOf(world).entries;
    expect(entries).toHaveLength(1);
    expect(entries[0].vars.name).toBe(world.meta.cityName);
    expect(entries[0].year).toBe(1950);
  });

  it('writes a stage line with the stage’s own name key', () => {
    const world = flatWorld();
    recordStage(world, 40, 1951, 'stage.village');
    const entry = chronicleOf(world).entries[0];
    expect(entry.kind).toBe('stage');
    expect(entry.vars.stage).toBe('stage.village');
    expect(entry.day).toBe(40);
  });

  it('says nothing on the first day it is asked, then compares with that day', () => {
    const world = flatWorld();
    const first = advanceChronicle(world, 1, 1950, 0, demand());
    expect(first).toEqual([]);
    expect(chronicleOf(world).snapshot).toEqual({ population: 0, demand: FLAT });
  });

  it('writes a big arrival, and only above both the people and the share line', () => {
    const world = flatWorld();
    advanceChronicle(world, 1, 1950, 0, demand());
    // One person is a large share of nothing, but not enough people.
    expect(advanceChronicle(world, 2, 1950, 1, demand())).toEqual([]);
    // Ten out of one is both enough people and a big enough jump.
    const small = advanceChronicle(world, 3, 1950, 1 + RULES.arrival.people, demand());
    expect(small.filter((entry) => entry.kind === 'arrival')).toHaveLength(1);
    expect(small[0].vars.n).toBe(RULES.arrival.people);

    // A big city adding the same number of people is ordinary growth, not a line.
    advanceChronicle(world, 4, 1950, 10000, demand());
    const city = advanceChronicle(world, 5, 1950, 10000 + RULES.arrival.people, demand());
    expect(city.filter((entry) => entry.kind === 'arrival')).toHaveLength(0);
  });

  it('writes a line when a bar swings by the threshold, up or down', () => {
    const world = flatWorld();
    advanceChronicle(world, 1, 1950, 10, demand({ homes: 50 }));
    const up = advanceChronicle(world, 2, 1950, 10, demand({ homes: 50 + RULES.demand.swing }));
    expect(up).toHaveLength(1);
    expect(up[0].kind).toBe('demand');
    expect(up[0].textKey).toBe('chronicle.demandUp');
    expect(up[0].vars.what).toBe('demand.type.homes');
    expect(up[0].vars.n).toBe(RULES.demand.swing);

    const down = advanceChronicle(world, 3, 1950, 10, demand({ homes: 50 }));
    expect(down[0].textKey).toBe('chronicle.demandDown');
    expect(down[0].vars.n).toBe(RULES.demand.swing);

    // A smaller move than the threshold is not worth a line.
    advanceChronicle(world, 4, 1950, 10, demand({ homes: 10 }));
    const quiet = advanceChronicle(world, 5, 1950, 10, demand({ homes: 10 + RULES.demand.swing - 1 }));
    expect(quiet).toEqual([]);
  });

  it('keeps the newest lines first and never grows past its cap', () => {
    const world = flatWorld();
    for (let day = 1; day <= RULES.maxEntries + 20; day += 1) {
      recordStage(world, day, 1950, 'stage.village');
    }
    expect(chronicleOf(world).entries).toHaveLength(RULES.maxEntries);
    const listed = chronicleEntries(world);
    expect(listed[0].day).toBe(RULES.maxEntries + 20);
    expect(chronicleEntries(world, 5)).toHaveLength(5);
    expect(chronicleEntries(world, 5)[4].day).toBe(RULES.maxEntries + 16);
  });

  it('works the year out the same way the HUD does', () => {
    const world = flatWorld();
    expect(chronicleYear(world, 1)).toBe(world.meta.startYear);
    expect(chronicleYear(world, balance.time.daysPerYear + 1)).toBe(world.meta.startYear + 1);
  });

  it('makes its block on first use, so an older save needs no migration', () => {
    const world = flatWorld();
    expect(world.chronicle).toBeNull();
    expect(chronicleOf(world).entries).toEqual([]);
    expect(world.chronicle).not.toBeNull();
  });
});

describe('the Chronicle screen (Phase 8)', () => {
  function built(
    world: ReturnType<typeof flatWorld>,
    id: string,
    builtDay: number,
    residents: number,
    x: number,
  ): BuildingRecord {
    const record: BuildingRecord = {
      id,
      typeId: 'homes',
      densityId: 'low',
      nameKey: 'zone.type.homes',
      form: 'house',
      zoneValue: 0,
      x0: x,
      z0: 4,
      x1: x,
      z1: 4,
      cells: [{ x, z: 4 }],
      floors: 1,
      level: 1,
      state: 'built',
      builtDay,
      daysLeft: 0,
      moveInLeft: 0,
      capacity: residents,
      residents,
      jobs: 0,
      placedBy: 'growth',
      cardId: null,
      variant: 0,
      front: 'S',
      paid: 0,
      placedDay: 0,
      noSewageDays: 0,
    };
    world.buildings.push(record);
    return record;
  }

  it('puts each standing home in the decade it was built, oldest era first', () => {
    const world = flatWorld({ size: 16 });
    const perYear = balance.time.daysPerYear;
    built(world, 'a', 1, 10, 4);
    built(world, 'b', perYear * 12 + 3, 30, 6);
    const report = chronicleReport(world, perYear * 20);
    expect(report.foundedYear).toBe(world.meta.startYear);
    expect(report.currentYear).toBe(world.meta.startYear + 19);
    expect(report.eras).toHaveLength(2);
    expect(report.eras[0].year).toBe(world.meta.startYear);
    expect(report.eras[0].homes).toBe(1);
    expect(report.eras[0].residents).toBe(10);
    expect(report.eras[1].year).toBe(world.meta.startYear + 10);
    expect(report.eras[1].residents).toBe(30);
  });

  it('counts only homes that still stand and still have people in them', () => {
    const world = flatWorld({ size: 16 });
    built(world, 'empty', 1, 0, 4);
    const gone = built(world, 'gone', 1, 40, 6);
    gone.state = 'abandoned';
    expect(chronicleReport(world, 30).eras).toEqual([]);
  });

  it('names the oldest buildings as old-timers once they reach the age line', () => {
    const world = flatWorld({ size: 16 });
    const perYear = balance.time.daysPerYear;
    built(world, 'young', perYear * 5, 5, 4);
    built(world, 'old', 2, 20, 6);
    const report = chronicleReport(world, perYear * (balance.chronicle.oldTimerYears + 2));
    expect(report.oldTimers).toHaveLength(1);
    expect(report.oldTimers[0].year).toBe(world.meta.startYear);
    expect(report.oldTimers[0].residents).toBe(20);
    // Long before that, nobody is an old-timer yet.
    expect(chronicleReport(world, perYear * 3).oldTimers).toEqual([]);
  });

  it('shows the history log newest first, the same lines the Townsfolk panel has', () => {
    const world = flatWorld({ size: 16 });
    recordStage(world, 10, 1950, 'stage.village');
    recordStage(world, 20, 1950, 'stage.town');
    const report = chronicleReport(world, 25);
    expect(report.entries[0].day).toBe(20);
    expect(report.entries).toHaveLength(2);
  });
});
