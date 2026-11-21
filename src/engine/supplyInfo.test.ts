import { describe, expect, it } from 'vitest';
import { CommandBus } from './commands';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import { advanceUtilities, placeUtilityCommand, planUtilityPlacement, roadNear, ROAD_NONE, ROAD_OK, solveUtilities } from './utilities';
import { buildingSupplyInfo, plantInfo, supplyTargetAt, utilityChecklist, CHECKLIST_ORDER } from './supplyInfo';
import { layerView } from './layers';

const SANDBOX = { mode: 'sandbox' as const, money: null, residents: 99999, day: 1 };
type World = ReturnType<typeof flatWorld>;

function plant(world: World, cardId: string, x: number, z: number) {
  const plan = planUtilityPlacement(world, cardId, { x, z }, SANDBOX);
  if (!plan?.allowed) throw new Error(`cannot place ${cardId}`);
  const command = placeUtilityCommand(world, plan, { day: 1 });
  if (command) new CommandBus().execute(command);
}

function home(world: World, id: string, x: number, z: number): BuildingRecord {
  const record: BuildingRecord = {
    id, typeId: 'homes', densityId: 'low', nameKey: 'building.name.homes', form: 'house', zoneValue: 0,
    x0: x, z0: z, x1: x, z1: z, cells: [{ x, z }], floors: 1, level: 1, state: 'built', builtDay: 1, daysLeft: 0,
    moveInLeft: 0, capacity: 5, residents: 5, jobs: 0, placedBy: 'growth', cardId: null, variant: 0, front: 'S',
    paid: 0, placedDay: 0, noSewageDays: 0,
  };
  world.buildings.push(record);
  world.addBuildingCell(x, z, record.nameKey, id);
  world.population += 5;
  world.touchBuildings();
  return record;
}

function finishPlants(world: World) {
  for (const record of world.utilities) {
    if (roadNear(world, record.cells)) continue;
    world.addRoadCell(record.x1 + 1, record.z0);
  }
  advanceUtilities(world, 5);
}

describe('the utilities checklist (R1)', () => {
  it('lists power, water, sewage, garbage in that order', () => {
    expect(CHECKLIST_ORDER).toEqual(['power', 'water', 'sewage', 'garbage']);
    const world = flatWorld({ size: 32, mode: 'sandbox' });
    expect(utilityChecklist(world).rows.map((row) => row.kind)).toEqual(CHECKLIST_ORDER);
  });

  it('is all good with no buildings, and marks nothing as next', () => {
    const world = flatWorld({ size: 32, mode: 'sandbox' });
    const list = utilityChecklist(world);
    expect(list.built).toBe(0);
    expect(list.rows.every((row) => !row.next && row.missing === 0)).toBe(true);
  });

  it('marks the first row with a problem as "next" and counts what is missing', () => {
    const world = flatWorld({ size: 32, mode: 'sandbox' });
    for (let x = 5; x <= 12; x += 1) world.addRoadCell(x, 10);
    home(world, 'h1', 6, 9);
    home(world, 'h2', 8, 9);
    const list = utilityChecklist(world);
    const power = list.rows.find((row) => row.kind === 'power');
    const water = list.rows.find((row) => row.kind === 'water');
    expect(power).toMatchObject({ missing: 2, next: true });
    expect(water).toMatchObject({ missing: 2, next: false });
    expect(list.allGood).toBe(false);
    // Power arrives: water becomes the next thing to do.
    plant(world, 'windTurbine', 14, 8);
    finishPlants(world);
    const after = utilityChecklist(world);
    expect(after.rows.find((row) => row.kind === 'power')?.missing).toBeLessThan(2);
  });
});

describe('one building, one plant (R3)', () => {
  it('says which utility a building lacks and how far the nearest plant is', () => {
    const world = flatWorld({ size: 40, mode: 'sandbox' });
    for (let x = 4; x <= 30; x += 1) world.addRoadCell(x, 10);
    const house = home(world, 'h1', 6, 9);
    let info = buildingSupplyInfo(world, house);
    expect(info.rows.find((row) => row.kind === 'power')).toMatchObject({ ok: false, hasSource: false, nearestTiles: null });
    plant(world, 'windTurbine', 30, 5);
    finishPlants(world);
    info = buildingSupplyInfo(world, house);
    const power = info.rows.find((row) => row.kind === 'power');
    expect(power?.hasSource).toBe(true);
    expect(power?.nearestTiles).toBeGreaterThan(10);
  });

  it('reports a plant\'s rating, the city totals and the buildings in reach', () => {
    const world = flatWorld({ size: 32, mode: 'sandbox' });
    for (let x = 4; x <= 16; x += 1) world.addRoadCell(x, 10);
    home(world, 'h1', 6, 9);
    plant(world, 'windTurbine', 8, 5);
    finishPlants(world);
    const info = plantInfo(world, world.utilities[0]);
    expect(info?.kind).toBe('power');
    expect(info?.output).toBeGreaterThan(0);
    expect(info?.citySupply).toBeGreaterThan(0);
    expect(info?.inReach).toBeGreaterThanOrEqual(0);
  });

  it('finds the building or plant on a tile, and nothing on empty ground', () => {
    const world = flatWorld({ size: 32, mode: 'sandbox' });
    const house = home(world, 'h1', 6, 9);
    plant(world, 'windTurbine', 14, 14);
    expect(supplyTargetAt(world, { x: house.x0, z: house.z0 })).toEqual({ type: 'building', id: 'h1' });
    expect(supplyTargetAt(world, { x: world.utilities[0].x0, z: world.utilities[0].z0 })?.type).toBe('plant');
    expect(supplyTargetAt(world, { x: 1, z: 1 })).toBeNull();
  });
});

describe('road-wise coverage (R2)', () => {
  it('marks a road beside an unserved building red, and a road a plant feeds green', () => {
    const world = flatWorld({ size: 40, mode: 'sandbox' });
    for (let x = 4; x <= 30; x += 1) world.addRoadCell(x, 10);
    home(world, 'h1', 6, 9);
    const before = solveUtilities(world).power.roads;
    expect(before?.get(10 * world.size + 6)).toBe(ROAD_NONE);
    plant(world, 'windTurbine', 8, 11);
    finishPlants(world);
    const after = solveUtilities(world).power.roads;
    expect(after?.get(10 * world.size + 6)).toBe(ROAD_OK);
  });

  it('paints those roads into the power layer, behind the buildings', () => {
    const world = flatWorld({ size: 40, mode: 'sandbox' });
    for (let x = 4; x <= 30; x += 1) world.addRoadCell(x, 10);
    home(world, 'h1', 6, 9);
    const view = layerView(world, 'power');
    const roadValue = view.grid[10 * view.res + 6];
    expect(roadValue).toBeGreaterThan(0.9);
  });
});
