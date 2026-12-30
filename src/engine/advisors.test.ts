import { describe, expect, it } from 'vitest';
import balance from '../data/balance.json';
import { ADVISOR_IDS, ADVISORS, advisorMood, advisorReports, visibleAdvisors, worriedAdvisors } from './advisors';
import { budgetForecast } from './budget';
import { persona } from './feed';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';

/**
 * The five advisors (`city-info-feed.md` §2 and §19) — Phase 8.
 *
 * Every mood is read from a live engine number and compared with the thresholds in
 * `balance.json → advisors`, so these cases read the data file instead of repeating its numbers.
 */

type World = ReturnType<typeof flatWorld>;

function addHome(world: World, id = 'h1', residents = 20): BuildingRecord {
  const record: BuildingRecord = {
    id,
    typeId: 'homes',
    densityId: 'low',
    nameKey: 'zone.type.homes',
    form: 'house',
    zoneValue: 0,
    x0: 4,
    z0: 4,
    x1: 4,
    z1: 4,
    cells: [{ x: 4, z: 4 }],
    floors: 1,
    level: 1,
    state: 'built',
    builtDay: 1,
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
  world.addBuildingCell(4, 4, record.nameKey, id);
  world.population += residents;
  world.touchBuildings();
  return record;
}

describe('the five advisors (owner answer 2026-11-18)', () => {
  it('reports all five, in the spec’s order, each with a real persona', () => {
    const world = flatWorld({ size: 16 });
    const reports = advisorReports(world);
    expect(reports.map((entry) => entry.id)).toEqual([...ADVISOR_IDS]);
    expect(reports).toHaveLength(5);
    for (const entry of reports) {
      expect(persona(entry.personaId), entry.id).toBeDefined();
      expect(entry.personaId.startsWith('advisor_')).toBe(true);
      expect(entry.lineKey).toBe(`advisor.${entry.id}.${entry.mood}`);
    }
    // Transport and utilities stay separate advisors, as the owner asked.
    expect(reports.map((entry) => entry.personaId)).toContain('advisor_transport');
    expect(reports.map((entry) => entry.personaId)).toContain('advisor_utilities');
  });

  it('reads a mood from the two lines: calm, worried, then angry', () => {
    expect(advisorMood(0, 20, 45)).toBe('calm');
    expect(advisorMood(20, 20, 45)).toBe('calm');
    expect(advisorMood(21, 20, 45)).toBe('worried');
    expect(advisorMood(45, 20, 45)).toBe('worried');
    expect(advisorMood(46, 20, 45)).toBe('angry');
  });
});

describe('each advisor’s own number', () => {
  it('money reads the daily net and the treasury', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    addHome(world);
    const calm = advisorReports(world).find((entry) => entry.id === 'money')!;
    expect(calm.mood).toBe('calm');
    expect(calm.value).toBeGreaterThan(0);

    // The treasury below zero is the angry line, whatever the day's net.
    world.treasury = ADVISORS.money.angryTreasuryBelow - 1;
    expect(advisorReports(world).find((entry) => entry.id === 'money')!.mood).toBe('angry');
  });

  it('money stays calm while nobody lives here yet, whatever the upkeep (play-test 2)', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    world.population = 0;
    // A plant costs its upkeep from the first night, so the forecast is a loss.
    world.utilities = [{ id: 'u1', cardId: 'coalPlant', categoryId: 'power', nameKey: '', x0: 8, z0: 8, x1: 9, z1: 9, cells: [{ x: 8, z: 8 }], state: 'running', daysLeft: 0, builtDay: 1, paid: 0, stored: 0 }];
    expect(budgetForecast(world).net).toBeLessThan(0);
    const row = advisorReports(world).find((entry) => entry.id === 'money')!;
    expect([row.mood, row.lineKey]).toEqual(['calm', 'advisor.money.starting']);
  });

  it('utilities counts the places missing a utility', () => {
    const world = flatWorld({ size: 16 });
    // A home with no plant anywhere: missing power, water and sewage.
    addHome(world, 'h1');
    const utilities = advisorReports(world).find((entry) => entry.id === 'utilities')!;
    expect(utilities.value).toBe(1);
    expect(utilities.mood).toBe('worried');
    expect(utilities.vars.n).toBe(1);
  });

  it('transport reads the commute in minutes, and is calm when nobody works', () => {
    const world = flatWorld({ size: 16 });
    const reports = advisorReports(world);
    expect(reports.find((entry) => entry.id === 'transport')!.value).toBe(0);
    expect(reports.find((entry) => entry.id === 'transport')!.mood).toBe('calm');
    expect(balance.advisors.transport.worriedAbove).toBeLessThan(balance.advisors.transport.angryAbove);
  });

  it('safety and health read their own engines and stay inside 0–100', () => {
    const world = flatWorld({ size: 16 });
    addHome(world);
    const reports = advisorReports(world);
    const safety = reports.find((entry) => entry.id === 'safety')!;
    const health = reports.find((entry) => entry.id === 'health')!;
    expect(safety.value).toBeGreaterThanOrEqual(0);
    expect(safety.value).toBeLessThanOrEqual(100);
    expect(health.value).toBeGreaterThanOrEqual(0);
    expect(health.value).toBeLessThanOrEqual(100);
  });
});

describe('what the panel shows (spec §2, §17)', () => {
  it('Quiet keeps only the angry advisors; the other two show all five', () => {
    const world = flatWorld({ size: 16 });
    expect(visibleAdvisors(world, 'normal')).toHaveLength(5);
    expect(visibleAdvisors(world, 'chatty')).toHaveLength(5);
    expect(visibleAdvisors(world, 'quiet').every((entry) => entry.mood === 'angry')).toBe(true);
  });

  it('counts the advisors who are not calm, for the rail’s badge', () => {
    const world = flatWorld({ size: 16 });
    const calmWorld = flatWorld({ size: 16 });
    addHome(calmWorld);
    expect(worriedAdvisors(calmWorld)).toBeGreaterThanOrEqual(1);
    expect(worriedAdvisors(world)).toBeGreaterThanOrEqual(0);
  });
});
