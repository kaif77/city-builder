import { describe, expect, it } from 'vitest';
import balance from '../data/balance.json';
import { flatWorld } from '../test/worlds';
import { BUILDING_RULES, growCity, type BuildingRecord } from './buildings';
import { industryPlacementRefusal } from './industry';
import { planPlacement } from './placed';
import { placedCard } from './placedBuildings';
import { advanceProgression, gateResidents, progressionOf } from './progression';
import { PEOPLE, createCrowd, crowdSize, stepCrowd } from './crowd';
import { planRoadShape, roadCommand } from './roads';
import { SERVICE_CARDS, placeServiceCommand, planServicePlacement, reachCells } from './services';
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

describe('what is announced as now open (C8)', () => {
  it('names each thing once, landmarks too, and stays quiet about old ground', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    world.population = 8_000;
    advanceProgression(world);
    expect(advanceProgression(world).unlocked).toEqual([]);
    world.population = 12_000;
    expect(advanceProgression(world).unlocked.map((gate) => gate.key)).toContain('landmark:theater');
    // A card that an update adds under a gate already passed is usable, but it is not today's news.
    const state = progressionOf(world);
    state.unlocked = state.unlocked.filter((key) => key !== 'placed:townhouse');
    expect(advanceProgression(world).unlocked).toEqual([]);
    expect(state.unlocked).toContain('placed:townhouse');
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

describe('one more tile of road (C6)', () => {
  const ROAD = { ...OPTIONS, money: 1_000_000, day: 1, shape: 'straight' as const, snapAngle: false };
  const draw = (world: TerrainWorld, a: [number, number], b: [number, number], type = 'street') => {
    const plan = planRoadShape(world, type, { x: a[0], z: a[1] }, { x: b[0], z: b[1] }, ROAD);
    roadCommand(world, plan)?.do();
    return plan;
  };

  it.each([
    ['from the end tile', [15, 20], [16, 20]],
    ['back onto the end tile', [16, 20], [15, 20]],
    ['from a tile before the end', [13, 20], [16, 20]],
    ['past the other end', [6, 20], [4, 20]],
  ] as Array<[string, [number, number], [number, number]]>)('adds one tile: %s', (_name, a, b) => {
    for (const type of ['street', 'avenue']) {
      const world = flatWorld({ size: 48 });
      draw(world, [5, 20], [15, 20], type);
      const before = world.roadCells.size;
      const plan = draw(world, a, b, type);
      expect(plan).toMatchObject({ allowed: true, lengthMeters: 8 });
      expect(plan.noop).toBeFalsy();
      expect(plan.cost).toBeGreaterThan(0);
      expect(world.roadCells.size).toBeGreaterThan(before);
    }
  });

  it('still joins two roads across a one-tile gap, from either side', () => {
    for (const [a, b] of [[[15, 20], [16, 20]], [[13, 20], [16, 20]], [[16, 20], [17, 20]]] as Array<[[number, number], [number, number]]>) {
      const world = flatWorld({ size: 48 });
      draw(world, [5, 20], [15, 20]);
      draw(world, [17, 20], [25, 20]);
      expect(draw(world, a, b).allowed).toBe(true);
      expect(world.roadCells.has(world.cellIndex(16, 20))).toBe(true);
      expect(world.roads.nodes.size, `${a}`).toBe(4);
    }
  });

  it('refuses the extension over a building, and a press without a drag is still too short', () => {
    const world = flatWorld({ size: 48 });
    draw(world, [5, 20], [15, 20]);
    const tower = planUtilityPlacement(world, 'waterTower', { x: 16, z: 20 }, { ...OPTIONS, mode: 'sandbox', day: 1 })!;
    placeUtilityCommand(world, tower, { day: 1 })!.do();
    expect(draw(world, [15, 20], [16, 20]).allowed).toBe(false);
    expect(draw(world, [30, 30], [30, 30]).reasonKey).toBe('msg.roads.tooShort');
  });
});

describe('what a new service reaches (E6)', () => {
  const service = (world: TerrainWorld, cardId: string) => {
    const plan = planServicePlacement(world, cardId, { x: 10, z: 10 }, { ...OPTIONS, mode: 'sandbox', day: 1 })!;
    placeServiceCommand(world, plan, { day: 1 })!.do();
    return reachCells(world, world.services[0]);
  };

  it('follows the street for a clinic, and is nothing without a street', () => {
    const cells = service(street(flatWorld({ size: 40 })), 'clinic');
    expect(cells.length).toBeGreaterThan(10);
    expect(cells.every((cell) => cell.z === 9)).toBe(true);
    expect(Math.min(...cells.map((cell) => cell.meters))).toBe(0);
    expect(service(flatWorld({ size: 40 }), 'clinic')).toEqual([]);
  });

  it('never passes the card\'s own reach', () => {
    for (const card of SERVICE_CARDS.filter((item) => item.w <= 4)) {
      const cells = service(street(flatWorld({ size: 40 })), card.id);
      expect(Math.max(0, ...cells.map((cell) => cell.meters)), card.id).toBeLessThanOrEqual(card.reachMeters);
    }
  });
});

describe('people on the pavements (E5)', () => {
  const VIEW = { x: 16, z: 9, radius: 20, count: 30 };
  /** A repeatable stand-in for Math.random. */
  const dice = () => {
    let seed = 7;
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  };

  it('grows with the city, thins out at night, and is nobody from far away or in an empty city', () => {
    expect(crowdSize(100_000, 100, 1)).toBe(PEOPLE.max);
    expect(crowdSize(100_000, 100, 0)).toBe(Math.round(PEOPLE.max * PEOPLE.nightShare));
    expect(crowdSize(100_000, PEOPLE.maxZoom + 1, 1)).toBe(0);
    expect(crowdSize(0, 100, 1)).toBe(0);
  });

  it('keeps everybody on the outer edge of a street for minutes of walking', () => {
    const world = street(flatWorld({ size: 40 }));
    for (let z = 10; z <= 30; z += 1) world.addRoadCell(16, z);
    const sim = createCrowd();
    const random = dice();
    let moved = 0;
    for (let step = 0; step < 3000; step += 1) {
      const before = new Map(sim.walkers.map((walker) => [walker.id, walker.px + walker.pz]));
      stepCrowd(sim, world, 0.05, VIEW, random);
      for (const walker of sim.walkers) {
        expect(world.roadCells.has(world.cellIndex(Math.floor(walker.px), Math.floor(walker.pz)))).toBe(true);
        if (Math.abs((before.get(walker.id) ?? 0) - walker.px - walker.pz) > 0.001) moved += 1;
      }
    }
    expect(sim.walkers).toHaveLength(VIEW.count);
    expect(moved).toBeGreaterThan(10_000);
  });

  it('sends people home when their street is bulldozed, and never uses a highway', () => {
    const world = street(flatWorld({ size: 40 }));
    const sim = createCrowd();
    for (let step = 0; step < 50; step += 1) stepCrowd(sim, world, 0.05, VIEW, dice());
    world.roadCells.clear();
    stepCrowd(sim, world, 0.05, VIEW, dice());
    expect(sim.walkers).toHaveLength(0);
    const fast = flatWorld({ size: 40 });
    roadCommand(fast, planRoadShape(fast, 'highway', { x: 4, z: 9 }, { x: 30, z: 9 }, { ...OPTIONS, mode: 'sandbox', day: 1, shape: 'straight', snapAngle: false }))!.do();
    for (let step = 0; step < 50; step += 1) stepCrowd(sim, fast, 0.05, VIEW, dice());
    expect(sim.walkers).toHaveLength(0);
  });
});
