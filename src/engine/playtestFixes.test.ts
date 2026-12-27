import { describe, expect, it } from 'vitest';
import balance from '../data/balance.json';
import { flatWorld } from '../test/worlds';
import { BUILDING_RULES, growCity, type BuildingRecord } from './buildings';
import { industryPlacementRefusal } from './industry';
import { planPlacement } from './placed';
import { placedCard } from './placedBuildings';
import { gateResidents, progressionOf } from './progression';
import { utilityChecklist } from './supplyInfo';
import { placeUtilityCommand, planUtilityPlacement } from './utilities';
import { terrainTypeIndex, type TerrainWorld } from './world';

/** The rules changed after the Green Valley play-test (docs/plans/GAME_IMPROVEMENT_PLAN.md). */

const NONE = { homes: 0, shops: 0, offices: 0, industry: 0 };
const WANTED = { ...NONE, homes: 100 };
const OPTIONS = { mode: 'classic' as const, money: 100_000, residents: 5_000 };

function street(world: TerrainWorld): TerrainWorld {
  for (let x = 2; x <= 30; x += 1) world.addRoadCell(x, 9);
  return world;
}

function home(world: TerrainWorld, residents: number, more: Partial<BuildingRecord> = {}): BuildingRecord {
  const record = {
    id: 'h1', typeId: 'homes', densityId: 'high', nameKey: 'building.name.apartments', form: 'block', zoneValue: 0,
    x0: 10, z0: 10, x1: 11, z1: 11, cells: [{ x: 10, z: 10 }], floors: 6, level: 1, state: 'built', builtDay: 1,
    daysLeft: 0, moveInLeft: 0, capacity: 100, residents, jobs: 0, placedBy: 'player', variant: 0, front: null,
    noSewageDays: 0, declining: false, ...more,
  } as unknown as BuildingRecord;
  world.buildings.push(record);
  world.population += residents;
  return record;
}

describe('empty homes fill again (C1)', () => {
  const grow = (world: TerrainWorld, days: number, demand = WANTED, active = true) =>
    growCity(world, days, { day: 5, mode: 'classic', demand, isActive: () => active });

  it('takes in a share of its places a day while homes are wanted, and never too many', () => {
    const world = flatWorld({ size: 32 });
    const record = home(world, 50);
    grow(world, 1);
    expect(record.residents).toBe(50 + 100 * BUILDING_RULES.refillSharePerDay);
    expect(world.population).toBe(record.residents);
    grow(world, 30);
    expect(record.residents).toBe(100);
    expect(world.population).toBe(100);
  });

  it('gives the same people in small clock steps as in one day', () => {
    const world = flatWorld({ size: 32 });
    const record = home(world, 50);
    for (let step = 0; step < 100; step += 1) grow(world, 0.01);
    expect(record.residents).toBe(58);
  });

  it('waits without demand, without supply, while declining and when abandoned', () => {
    for (const [demand, active, more] of [
      [NONE, true, {}],
      [WANTED, false, {}],
      [WANTED, true, { declining: true }],
      [WANTED, true, { state: 'abandoned' }],
    ] as const) {
      const world = flatWorld({ size: 32 });
      const record = home(world, 50, more as Partial<BuildingRecord>);
      grow(world, 5, demand, active);
      expect(record.residents).toBe(50);
    }
  });
});

describe('an unlock is never taken back (F2)', () => {
  it('measures the lock against the biggest gate the city has passed', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    world.population = 7_980;
    progressionOf(world).unlocked.push('road:highway');
    expect(gateResidents(world)).toBe(10_000);
    world.population = 12_000;
    expect(gateResidents(world)).toBe(12_000);
  });

  it('stays at the live population when nothing bigger was earned', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    world.population = 50;
    expect(gateResidents(world)).toBe(50);
  });
});

describe('the supply warning before a click (F3)', () => {
  const plan = (world: TerrainWorld, x = 10) => planPlacement(world, placedCard('cottage')!, { x, z: 10 }, { x, z: 10 }, 2, OPTIONS);
  const put = (world: TerrainWorld, cardId: string, x: number, z: number) => {
    const wanted = planUtilityPlacement(world, cardId, { x, z }, { ...OPTIONS, day: 1 })!;
    placeUtilityCommand(world, wanted, { day: 1 })!.do();
    world.utilities.forEach((record) => {
      record.daysLeft = 0;
      record.state = 'running';
    });
    world.touchUtilities();
  };

  it('names what is missing, still allows it, and goes quiet once both are there', () => {
    const world = street(flatWorld({ size: 40, mode: 'classic' }));
    expect(plan(world)).toMatchObject({ allowed: true, warningKey: 'msg.place.noPowerWater' });
    put(world, 'coalPlant', 4, 5);
    expect(plan(world).warningKey).toBe('msg.place.noWater');
    put(world, 'waterTower', 9, 7);
    expect(plan(world).warningKey).toBeUndefined();
  });

  it('warns when the plants are connected but full', () => {
    const world = street(flatWorld({ size: 40, mode: 'classic' }));
    put(world, 'coalPlant', 4, 5);
    put(world, 'waterTower', 9, 7);
    home(world, 0, { capacity: 100_000, x0: 14, x1: 15, cells: [{ x: 14, z: 10 }] });
    world.touchBuildings();
    expect(plan(world).warningKey).toBe('msg.place.noPowerWater');
    const power = utilityChecklist(world).rows.find((row) => row.kind === 'power')!;
    expect(power.short).toBeCloseTo(power.demand - power.supply);
    expect(power.short).toBeGreaterThan(0);
  });
});

describe('raw industry near its resource (F4)', () => {
  const cells = [{ x: 10, z: 10 }, { x: 11, z: 11 }];
  it('lets a mine work rock within reach, and not beyond it', () => {
    const world = flatWorld({ size: 40 });
    world.types[world.cellIndex(18, 10)] = terrainTypeIndex('rock');
    expect(industryPlacementRefusal(world, 'oreMine', cells)?.key).toBe('msg.industry.noResource');
    world.types[world.cellIndex(17, 10)] = terrainTypeIndex('rock');
    expect(industryPlacementRefusal(world, 'oreMine', cells)).toBeNull();
  });

  it('counts standing trees as a forest once there are enough', () => {
    const world = flatWorld({ size: 40 });
    const tree = (x: number) => ({ ...(world.trees[0] ?? {}), x, z: 10.5 }) as (typeof world.trees)[number];
    world.trees.length = 0;
    world.trees.push(tree(8.5), tree(9.5), tree(12.5), tree(20.5));
    expect(industryPlacementRefusal(world, 'forestryPlot', cells)).not.toBeNull();
    world.trees.push(tree(13.5));
    expect(industryPlacementRefusal(world, 'forestryPlot', cells)).toBeNull();
  });

  it('keeps repeated news and the guide fold as data', () => {
    expect(balance.game.repeatNewsDays).toBe(10);
    expect(balance.game.guideFoldsAt).toBe(500);
  });
});
