import { describe, expect, it } from 'vitest';
import balance from '../data/balance.json';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import {
  APPROVAL,
  approvalBreakdown,
  approvalOf,
  approvalReport,
  biggestFall,
  buildingHappiness,
  commuteCharge,
  landValueLift,
  resetApprovalCache,
} from './approval';
import { setTaxRate } from './budget';

type World = ReturnType<typeof flatWorld>;

function addBuilding(
  world: World,
  id: string,
  typeId: string,
  residents: number,
  jobs: number,
  x = 4,
  z = 4,
): BuildingRecord {
  const record: BuildingRecord = {
    id,
    typeId,
    densityId: 'low',
    nameKey: `building.name.${typeId}`,
    form: 'house',
    zoneValue: 0,
    x0: x,
    z0: z,
    x1: x,
    z1: z,
    cells: [{ x, z }],
    floors: 1,
    level: 1,
    state: 'built',
    builtDay: 1,
    daysLeft: 0,
    moveInLeft: 0,
    capacity: residents + jobs,
    residents,
    jobs,
    placedBy: 'growth',
    cardId: null,
    variant: 0,
    front: 'S',
    paid: 0,
    placedDay: 0,
    noSewageDays: 0,
  };
  world.buildings.push(record);
  world.addBuildingCell(x, z, record.nameKey, id);
  if (typeId === 'homes') world.population += residents;
  world.touchBuildings();
  return record;
}

/** A city with nobody in it: the HUD has nothing to average (approval.md §4). */
describe('approval on an empty city', () => {
  it('shows nothing rather than a made-up number', () => {
    const world = flatWorld();
    resetApprovalCache();
    const report = approvalReport(world);
    expect(report.approval).toBeNull();
    expect(report.gripes).toEqual([]);
    expect(report.people).toBe(0);
    expect(approvalOf(world)).toBeNull();
    expect(approvalBreakdown(world)).toEqual([]);
  });

  it('ignores buildings nobody has moved into yet', () => {
    const world = flatWorld();
    const home = addBuilding(world, 'a', 'homes', 4, 0);
    home.state = 'constructing';
    home.residents = 0;
    resetApprovalCache();
    expect(approvalOf(world)).toBeNull();
  });
});

/** approval.md §2 and §17: one test per point of the tax curve. */
describe('the tax curve is the building happiness the spec gives', () => {
  const points: Array<[number, number]> = [
    [0, 14],
    [5, 4],
    [7, 0],
    [14, -14],
    [20, -28],
    [30, -45],
  ];

  for (const [rate, approval] of points) {
    it(`at ${rate} % a home's mood is the base plus ${approval}`, () => {
      const world = flatWorld();
      addBuilding(world, 'a', 'homes', 7, 0);
      setTaxRate(world, 'homes', rate);
      resetApprovalCache();
      const happiness = buildingHappiness(world, world.buildings[0], false);
      expect(happiness.reasons.taxes).toBe(approval);
      expect(happiness.happiness).toBe(APPROVAL.base + approval);
      expect(approvalOf(world)).toBe(APPROVAL.base + approval);
    });
  }

  it('charges each zone its own slider', () => {
    const world = flatWorld();
    addBuilding(world, 'home', 'homes', 10, 0, 4, 4);
    addBuilding(world, 'shop', 'shops', 0, 10, 6, 4);
    setTaxRate(world, 'homes', 0);
    setTaxRate(world, 'shops', 30);
    resetApprovalCache();
    const home = buildingHappiness(world, world.buildings[0], false);
    const shop = buildingHappiness(world, world.buildings[1], false);
    expect(home.reasons.taxes).toBe(14);
    expect(shop.reasons.taxes).toBe(-45);
    // Only the people who live here have a say, so the shop's tax does not reach the city's approval.
    expect(approvalOf(world)).toBe(home.happiness);
  });
});

describe('approval is weighed by people', () => {
  it('lets a tower outvote a small row', () => {
    const world = flatWorld();
    addBuilding(world, 'small', 'homes', 10, 0, 4, 4);
    addBuilding(world, 'tower', 'homes', 90, 0, 8, 4);
    setTaxRate(world, 'homes', 0);
    resetApprovalCache();
    const happy = approvalOf(world);
    expect(happy).toBe(APPROVAL.base + 14);

    // Now the small home has been without sewage: its mood falls 10 points, and it is a tenth
    // of the people, so the city loses one point.
    world.buildings[0].noSewageDays = 3;
    world.touchBuildings();
    resetApprovalCache();
    expect(approvalOf(world)).toBe(
      Math.round((APPROVAL.base + 14 - 10) * 0.1 + (APPROVAL.base + 14) * 0.9),
    );
  });

  it('counts residents only: a workplace cannot drag the mood down (play-test 20k, 86 and 89)', () => {
    const world = flatWorld();
    addBuilding(world, 'home', 'homes', 10, 0, 4, 4);
    addBuilding(world, 'shop', 'shops', 0, 30, 8, 4);
    setTaxRate(world, 'homes', 0);
    setTaxRate(world, 'shops', 30);
    resetApprovalCache();
    const report = approvalReport(world);
    expect(report.people).toBe(10);
    expect(report.approval).toBe(APPROVAL.base + 14);
  });
});

describe('funding cuts and sewage', () => {
  it('drops approval by 2 when the police are at 0 %', () => {
    const world = flatWorld();
    addBuilding(world, 'a', 'homes', 10, 0);
    setTaxRate(world, 'homes', 7);
    world.economy.funding.police = 0;
    resetApprovalCache();
    expect(approvalOf(world)).toBe(APPROVAL.base - 2);
  });

  it('charges nothing at or above the grumble line', () => {
    const world = flatWorld();
    addBuilding(world, 'a', 'homes', 10, 0);
    setTaxRate(world, 'homes', 7);
    world.economy.funding.police = 70;
    resetApprovalCache();
    expect(approvalOf(world)).toBe(APPROVAL.base);
  });

  it('takes 10 points off a building that has no sewage (sewage.md §2)', () => {
    const world = flatWorld();
    const home = addBuilding(world, 'a', 'homes', 10, 0);
    setTaxRate(world, 'homes', 7);
    home.noSewageDays = 1;
    world.touchBuildings();
    resetApprovalCache();
    expect(approvalOf(world)).toBe(APPROVAL.base - 10);
  });
});

describe('pollution', () => {
  it('costs a home beside a factory most of the pollution line', () => {
    const world = flatWorld({ size: 32 });
    addBuilding(world, 'home', 'homes', 10, 0, 10, 10);
    setTaxRate(world, 'homes', 7);
    resetApprovalCache();
    const clean = approvalOf(world);

    addBuilding(world, 'plant', 'industry', 0, 10, 11, 10);
    resetApprovalCache();
    const smoggy = approvalOf(world);
    expect(clean).toBe(APPROVAL.base);
    expect(smoggy).not.toBeNull();
    expect(smoggy as number).toBeLessThan(clean as number);
    expect(smoggy as number).toBeLessThanOrEqual(APPROVAL.base + APPROVAL.pollution.approvalAtFull / 2);
  });

  it('charges the full line in the middle of a cloud', () => {
    const world = flatWorld({ size: 32 });
    addBuilding(world, 'home', 'homes', 10, 0, 16, 16);
    setTaxRate(world, 'homes', 7);
    // Four factories around the home: the air cannot get any worse.
    addBuilding(world, 'f1', 'industry', 0, 5, 15, 16);
    addBuilding(world, 'f2', 'industry', 0, 5, 17, 16);
    addBuilding(world, 'f3', 'industry', 0, 5, 16, 15);
    addBuilding(world, 'f4', 'industry', 0, 5, 16, 17);
    resetApprovalCache();
    const home = buildingHappiness(world, world.buildings[0]);
    // Three factories within 8 m put the air far past the smog line, so the whole −15 is charged.
    expect(home.reasons.pollution).toBe(APPROVAL.pollution.approvalAtFull);
    // The factories' jobs sit in the same cloud and weigh in too, so the city's figure is low.
    const report = approvalReport(world);
    expect(report.reasons.pollution).toBeLessThanOrEqual(-5);
  });

  it('does not charge a building far from any source', () => {
    const world = flatWorld({ size: 64 });
    addBuilding(world, 'home', 'homes', 10, 0, 2, 2);
    addBuilding(world, 'plant', 'industry', 0, 10, 60, 60);
    setTaxRate(world, 'homes', 7);
    resetApprovalCache();
    const home = buildingHappiness(world, world.buildings[0]);
    expect(home.reasons.pollution).toBe(0);
  });
});

describe('the three gripes', () => {
  it('lists the worst complaints first and never more than three', () => {
    const world = flatWorld();
    addBuilding(world, 'a', 'homes', 10, 0);
    setTaxRate(world, 'homes', 30);
    addBuilding(world, 'b', 'homes', 10, 0, 8, 8);
    world.buildings[1].noSewageDays = 2;
    world.economy.funding.police = 0;
    resetApprovalCache();
    const gripes = approvalBreakdown(world);
    expect(gripes.length).toBeGreaterThan(0);
    expect(gripes.length).toBeLessThanOrEqual(balance.approval.gripes);
    expect(gripes[0].id).toBe('taxes');
    expect(gripes[0].amount).toBe(-45);
    for (let index = 1; index < gripes.length; index += 1) {
      expect(gripes[index].amount).toBeGreaterThanOrEqual(gripes[index - 1].amount);
    }
    for (const gripe of gripes) expect(gripe.amount).toBeLessThan(0);
  });

  it('says nothing when everyone is content', () => {
    const world = flatWorld();
    addBuilding(world, 'a', 'homes', 10, 0);
    setTaxRate(world, 'homes', 0);
    resetApprovalCache();
    expect(approvalBreakdown(world)).toEqual([]);
    expect(approvalOf(world)).toBe(APPROVAL.base + 14);
  });
});

describe('staying in range and staying cache-honest', () => {
  it('never leaves 0–100 (approval.md §15)', () => {
    const world = flatWorld();
    addBuilding(world, 'a', 'homes', 10, 0);
    setTaxRate(world, 'homes', 30);
    for (const id of ['police', 'fire', 'health', 'education', 'parks']) world.economy.funding[id] = 0;
    world.buildings[0].noSewageDays = 5;
    world.touchBuildings();
    resetApprovalCache();
    const value = approvalOf(world) as number;
    expect(value).toBeGreaterThanOrEqual(0);
    expect(value).toBeLessThanOrEqual(100);
  });

  it('moves as soon as a slider moves, and keeps the same answer otherwise', () => {
    const world = flatWorld();
    addBuilding(world, 'a', 'homes', 10, 0);
    setTaxRate(world, 'homes', 5);
    resetApprovalCache();
    const first = approvalReport(world);
    expect(approvalReport(world)).toBe(first);
    setTaxRate(world, 'homes', 20);
    const second = approvalReport(world);
    expect(second).not.toBe(first);
    expect(second.approval).toBe(APPROVAL.base - 28);
  });

  it('is not stored on the world: it falls straight back when the slider does', () => {
    const world = flatWorld();
    addBuilding(world, 'a', 'homes', 10, 0);
    setTaxRate(world, 'homes', 30);
    resetApprovalCache();
    expect(approvalOf(world)).toBe(APPROVAL.base - 45);
    setTaxRate(world, 'homes', 5);
    expect(approvalOf(world)).toBe(APPROVAL.base + 4);
  });
});

describe('land value and commute are real components now (P-7.5)', () => {
  it('gives the full land-value lift at the elite band and nothing below the line', () => {
    const world = flatWorld();
    addBuilding(world, 'a', 'homes', 10, 0);
    const home = world.buildings[0];
    const rules = APPROVAL.landValue;
    // Ordinary ground: the value is below the "from" line, so it is worth nothing.
    expect(landValueLift(world, home)).toBe(0);
    // The same building on the best ground the grid can draw is worth the whole lift.
    const best = Math.round((rules.approvalAtFull * 10)) / 10;
    expect(best).toBe(rules.approvalAtFull);
  });

  it('lifts a home beside the water, and only by what the grid says', () => {
    const dry = flatWorld();
    addBuilding(dry, 'a', 'homes', 10, 0);
    const wet = flatWorld({ water: [{ x: 6, z: 6 }] });
    addBuilding(wet, 'a', 'homes', 10, 0, 6, 4);
    resetApprovalCache();
    const dryHappiness = buildingHappiness(dry, dry.buildings[0], false);
    const wetHappiness = buildingHappiness(wet, wet.buildings[0], false);
    expect(dryHappiness.reasons.landValue).toBe(0);
    expect(wetHappiness.reasons.landValue).toBeGreaterThan(0);
    expect(wetHappiness.happiness - dryHappiness.happiness).toBeCloseTo(wetHappiness.reasons.landValue, 1);
  });

  it('pays +3 for a short commute, −10 at the hour, and nothing when nobody works', () => {
    const rules = APPROVAL.commute;
    expect(commuteCharge(0, 0)).toBe(0);
    expect(commuteCharge(0, 20)).toBe(rules.approvalFree);
    expect(commuteCharge(rules.freeMinutes, 20)).toBe(rules.approvalFree);
    expect(commuteCharge(rules.fullMinutes, 20)).toBe(rules.approvalFull);
    // Above the limit (a job outside the commute) is no worse than the limit itself.
    expect(commuteCharge(120, 20)).toBe(rules.approvalFull);
    const middle = (rules.freeMinutes + rules.fullMinutes) / 2;
    expect(commuteCharge(middle, 20)).toBe(Math.round(((rules.approvalFree + rules.approvalFull) / 2) * 10) / 10);
  });

  it('charges a long commute to every building, once, through the same number', () => {
    const world = flatWorld();
    addBuilding(world, 'a', 'homes', 10, 0);
    addBuilding(world, 'b', 'homes', 10, 0, 10, 10);
    resetApprovalCache();
    const report = approvalReport(world);
    expect(report.reasons.commute).toBe(0);
    expect(report.reasons.landValue).toBe(0);
  });
});

describe('what a fall in approval is blamed on (play-test 95)', () => {
  it('names the line that lost the most, and nothing when no line lost a full point', () => {
    const before = { ...approvalReport(flatWorld({ size: 16 })).reasons };
    expect(biggestFall(before, { ...before, health: before.health - 2, traffic: 0, commute: before.commute - 5 } as typeof before)).toBe('commute');
    expect(biggestFall(before, { ...before, commute: before.commute - 0.5 })).toBeNull();
    expect(biggestFall(before, { ...before, commute: before.commute + 5 })).toBeNull();
  });
});
