import { describe, expect, it } from 'vitest';
import { captureSave } from '../save/worldState';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import { cityWarnings } from './cityWarnings';
import { createClock } from './clock';
import { rebuildRuin, ruinAt } from './disasters';
import { applySavedFires, firesToSave, startFire, stepFires } from './fire';
import { supplyPins } from '../render/supplyPins';
import { applySavedUtilities, solveUtilities, utilitiesToSave, utilityCard, type UtilityRecord } from './utilities';
import {
  advanceWear, applySavedWear, conditionOf, daysToNext, needRepair, repairAllPrice, repairCommand, repairPrice, replaceCommand, replaceOptions, workloadOf, WEAR, wearOutput,
} from './wear';
import type { ModeId, TerrainWorld } from './world';

/** Utilities wear out (`docs/specs/utility-wear.md`, owner's design of 2026-12-28). */

function plant(world: TerrainWorld, cardId: string, x: number, wear = 0, z = 12): UtilityRecord {
  const card = utilityCard(cardId)!;
  const cells = [];
  for (let dz = 0; dz < card.d; dz += 1) for (let dx = 0; dx < card.w; dx += 1) cells.push({ x: x + dx, z: z + dz });
  const record: UtilityRecord = {
    id: `u${world.nextUtilityId}`, cardId, categoryId: card.categoryId, nameKey: card.nameKey, x0: x, z0: z, x1: x + card.w - 1, z1: z + card.d - 1, cells,
    state: 'running', daysLeft: 0, builtDay: 1, paid: card.cost, stored: 0, wear,
  };
  world.nextUtilityId += 1;
  world.utilities = [...world.utilities, record];
  for (const cell of cells) world.addBuildingCell(cell.x, cell.z, record.nameKey, record.id);
  world.touchUtilities();
  return record;
}
function town(mode: ModeId = 'classic', people = 2000, capacity = 1): TerrainWorld {
  const world = flatWorld({ size: 80, mode });
  for (let x = 2; x < 78; x += 1) world.addRoadCell(x, 11);
  world.treasury = mode === 'sandbox' ? null : 1_000_000;
  world.population = people;
  // Repairs without builder teams are done at once; with teams they are tested in builders.test.ts.
  world.builders.on = false;
  world.buildings = [{ id: 'b1', typeId: 'homes', densityId: 'low', nameKey: 'x', x0: 10, z0: 10, x1: 10, z1: 10, cells: [{ x: 10, z: 10 }], state: 'built', residents: 100, jobs: 0, capacity, level: 1, paid: 0 } as unknown as BuildingRecord];
  world.touchBuildings();
  return world;
}
const options = (world: TerrainWorld) => ({ mode: world.meta.mode, residents: 99_999, money: world.treasury, day: 5 });

describe('the four conditions', () => {
  it('changes on the approved days, and only Poor and Broken cost output', () => {
    const world = town();
    const power = plant(world, 'gasPlant', 12);
    const made = solveUtilities(world).power.supply;
    for (const [wear, condition, share] of [[59, 'good', 1], [60, 'worn', 1], [89, 'worn', 1], [90, 'poor', 0.75], [119, 'poor', 0.75]] as const) {
      power.wear = wear;
      world.touchUtilities();
      expect(conditionOf(power)).toBe(condition);
      expect(wearOutput(power)).toBe(share);
      expect(solveUtilities(world).power.supply).toBeCloseTo(made * share, 6);
    }
    advanceWear(world, 10);
    expect(power.state).toBe('broken');
    expect(solveUtilities(world).power.supply).toBe(0);
  });

  it('counts for water, treatment and landfills; a Poor landfill keeps its room', () => {
    const world = town();
    const kinds = [['waterworks', 'water'], ['sewageTreatment', 'sewage']] as const;
    for (const [index, [id, kind]] of kinds.entries()) {
      if (!utilityCard(id)) continue;
      const record = plant(world, id, 14 + index * 8);
      const made = solveUtilities(world)[kind].supply;
      record.wear = 95;
      world.touchUtilities();
      expect(solveUtilities(world)[kind].supply).toBeCloseTo(made * 0.75, 6);
    }
    const dump = plant(world, 'landfill', 40);
    const before = solveUtilities(world).garbage;
    dump.wear = 95;
    world.touchUtilities();
    const after = solveUtilities(world).garbage;
    expect(after.capacity).toBeCloseTo(before.capacity * 0.75, 6);
    expect(after.storageLeft).toBe(before.storageLeft);
  });

  it('a nearly full plant wears twice as fast as one with room to spare', () => {
    const wearAfter = (capacity: number) => {
      const world = town('classic', 2000, capacity);
      const record = plant(world, 'gasPlant', 12);
      advanceWear(world, 10);
      return { wear: record.wear!, use: workloadOf(world, 'power') };
    };
    const easy = wearAfter(1);
    const perHome = 60 / (solveUtilities(((w) => (plant(w, 'gasPlant', 12), w))(town('classic', 2000, 1000))).power.demand / 1000);
    const busy = wearAfter(perHome * 0.95);
    expect(easy.use.id).toBe('easy');
    expect(busy.use.id).toBe('full');
    expect(busy.wear / easy.wear).toBeCloseTo(1.5 / 0.75, 5);
    expect(wearAfter(perHome * 0.7).use.id).toBe('normal');
  });

  it('nothing wears below 1,000 residents, in Sandbox, or while it is built', () => {
    for (const world of [town('classic', 999), town('sandbox', 5000)]) {
      const record = plant(world, 'gasPlant', 12);
      advanceWear(world, 500);
      expect(record.wear).toBe(0);
      expect(daysToNext(world, record)).toBeNull();
    }
    const world = town();
    const record = plant(world, 'gasPlant', 12);
    record.state = 'constructing';
    const post = plant(world, 'substation', 30);
    advanceWear(world, 50);
    expect(record.wear).toBe(0);
    expect(post.wear).toBe(0);
  });

  it('two plants of the same day never break together', () => {
    const world = town();
    const pair = [plant(world, 'gasPlant', 12, 119.9), plant(world, 'gasPlant', 20, 119.9), plant(world, 'gasPlant', 28, 119.9)];
    const broke: number[] = [];
    for (let day = 1; day <= 30; day += 1) {
      const { broken } = advanceWear(world, 1);
      expect(broken.length).toBeLessThanOrEqual(1);
      if (broken.length > 0) broke.push(day);
    }
    expect(broke).toHaveLength(3);
    expect(broke[1] - broke[0]).toBeGreaterThanOrEqual(WEAR.breakGapDays);
    const young = town();
    const [a, b] = [plant(young, 'gasPlant', 12), plant(young, 'gasPlant', 20)];
    advanceWear(young, 40);
    expect(a.wear).not.toBe(b.wear);
    expect(pair).toHaveLength(3);
  });
});

describe('repair', () => {
  it('costs 10, 25 and 50 % of the price, resets the wear and can be undone', () => {
    const world = town();
    const record = plant(world, 'gasPlant', 12);
    const { cost } = utilityCard('gasPlant')!;
    expect(repairPrice(world, record)).toBe(0);
    expect(repairCommand(world, [record])).toBeNull();
    for (const [wear, share] of [[60, 0.1], [90, 0.25]] as const) {
      record.wear = wear;
      expect(repairPrice(world, record)).toBe(Math.round(cost * share));
    }
    record.wear = 120;
    record.state = 'broken';
    world.touchUtilities();
    expect(repairPrice(world, record)).toBe(cost / 2);
    const command = repairCommand(world, [record])!;
    command.do();
    expect(record).toMatchObject({ state: 'running', wear: 0 });
    expect(world.treasury).toBe(1_000_000 - cost / 2);
    expect(solveUtilities(world).power.supply).toBeGreaterThan(0);
    command.undo();
    expect(record).toMatchObject({ state: 'broken', wear: 120 });
    expect(world.treasury).toBe(1_000_000);
    world.treasury = 5;
    expect(repairCommand(world, [record])).toBeNull();
  });

  it('repairs all worn plants for the total shown first', () => {
    const world = town();
    plant(world, 'gasPlant', 12, 61);
    plant(world, 'waterworks', 20, 95);
    plant(world, 'gasPlant', 30, 5);
    const total = repairAllPrice(world);
    expect(needRepair(world)).toHaveLength(2);
    repairCommand(world, needRepair(world))!.do();
    expect(world.treasury).toBe(1_000_000 - total);
    expect(needRepair(world)).toHaveLength(0);
  });

  it('automatic repair is off, costs a tenth more, and waits when there is no money', () => {
    const world = town();
    const record = plant(world, 'gasPlant', 12, 59.9);
    expect(world.wear.auto).toBe(false);
    advanceWear(world, 1);
    expect(conditionOf(record)).toBe('worn');
    world.wear.auto = true;
    world.treasury = 10;
    expect(advanceWear(world, 1)).toMatchObject({ noMoney: true, repaired: { count: 0 } });
    world.treasury = 100_000;
    const price = Math.round(utilityCard('gasPlant')!.cost * 0.1 * 1.1);
    expect(advanceWear(world, 1).repaired).toEqual({ count: 1, price });
    expect(record.wear).toBe(0);
    expect(world.treasury).toBe(100_000 - price);
  });
});

describe('a better plant on the same spot', () => {
  it('costs the difference, is built like any other, and can be undone', () => {
    const world = town();
    const old = plant(world, 'coalPlant', 20, 100);
    const found = replaceOptions(world, old, options(world));
    expect(found.length).toBeGreaterThan(0);
    for (const { card } of found) expect(card.output).toBeGreaterThanOrEqual(utilityCard('coalPlant')!.output);
    const pick = found.find((item) => item.plan.allowed)!;
    expect(pick.card.id).toBe('gasPlant');
    expect(pick.plan.price).toBe(pick.card.cost - utilityCard('coalPlant')!.cost);
    const command = replaceCommand(world, old, pick.plan, 5)!;
    command.do();
    expect(world.utilities).toHaveLength(1);
    expect(world.utilities[0]).toMatchObject({ cardId: pick.card.id, state: 'constructing', wear: 0 });
    expect(world.treasury).toBe(1_000_000 - pick.plan.price);
    command.undo();
    expect(world.utilities[0]).toBe(old);
    expect(world.occupantAt(20, 12)?.id).toBe(old.id);
    expect(world.treasury).toBe(1_000_000);
  });

  it('says why it does not fit or cannot be paid, and a landfill stays', () => {
    const world = town();
    const old = plant(world, 'windTurbine', 20);
    for (const [x, z] of [[18, 12], [22, 12], [20, 14]]) plant(world, 'windTurbine', x, 0, z);
    const blocked = replaceOptions(world, old, options(world));
    expect(blocked.filter((item) => item.card.w > 2 && item.plan.allowed)).toEqual([]);
    expect(blocked[0].plan.reasonKey).toBeTruthy();
    const poor = town();
    const coal = plant(poor, 'coalPlant', 20);
    poor.treasury = 1;
    expect(replaceOptions(poor, coal, options(poor)).every((item) => !item.plan.allowed)).toBe(true);
    expect(replaceOptions(world, plant(world, 'landfill', 40), options(world))).toEqual([]);
  });
});

describe('signs, saves and ruins', () => {
  it('a worn plant has only a sign, a poor one a warning, a broken one needs you now', () => {
    const world = town();
    const record = plant(world, 'gasPlant', 12, 61);
    const seen = () => ({ pin: supplyPins(world, solveUtilities(world), 1).find((pin) => pin.plantId === record.id)?.kind, warnings: cityWarnings(world, 1).filter((item) => item.id.startsWith('plant')).map((item) => `${item.id}:${item.level}`) });
    expect(seen()).toEqual({ pin: 'worn', warnings: [] });
    record.wear = 95;
    expect(seen()).toEqual({ pin: 'poor', warnings: ['plantPoor:soon'] });
    record.state = 'broken';
    expect(seen()).toEqual({ pin: 'broken', warnings: ['plantBroken:now'] });
  });

  it('is saved; plants of an older save start young and not all alike', () => {
    const world = town();
    for (let i = 0; i < 6; i += 1) plant(world, 'gasPlant', 6 + i * 4, 40 + i);
    world.utilities[0].state = 'broken';
    world.wear = { auto: true, gap: 3, offered: true };
    const saved = captureSave(world, createClock());
    expect(saved.wear).toEqual({ auto: true, gap: 3, offered: true });
    const list = utilitiesToSave(world);
    applySavedUtilities(world, JSON.parse(JSON.stringify(list)));
    expect(world.utilities.map((item) => item.wear)).toEqual([40, 41, 42, 43, 44, 45]);
    expect(world.utilities[0].state).toBe('broken');
    applySavedUtilities(world, list.map(({ wear: _wear, state: _state, ...rest }) => ({ ...rest, state: 'running' })));
    const ages = world.utilities.map((item) => item.wear!);
    expect(Math.max(...ages)).toBeLessThanOrEqual(WEAR.oldSaveSpreadDays);
    expect(new Set(ages).size).toBeGreaterThan(3);
    applySavedWear(world, undefined);
    expect(world.wear).toEqual({ auto: false, gap: 0, offered: false });
  });

  it('Rebuild after a fire puts the same building back for its price, also after a reload', () => {
    const world = town();
    const home = world.buildings[0];
    Object.assign(home, { level: 3, floors: 4, capacity: 60, paid: 8000, cardId: null });
    world.addBuildingCell(10, 10, 'x', 'b1');
    startFire(world, 'b1', { day: 2 });
    stepFires(world, 200, { day: 2, random: () => 1 });
    expect(world.buildings).toHaveLength(0);
    applySavedFires(world, JSON.parse(JSON.stringify(firesToSave(world))));
    const { index } = ruinAt(world, { x: 10, z: 10 })!;
    expect(rebuildRuin(world, index, {})).toMatchObject({ ok: true, price: 4000 });
    expect(world.ruins).toEqual([]);
    expect(world.buildings[0]).toMatchObject({ typeId: 'homes', level: 3, floors: 4, capacity: 60, state: 'constructing', residents: 0 });
    expect(world.occupantAt(10, 10)?.id).toBe(world.buildings[0].id);
  });
});
