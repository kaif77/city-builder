import { describe, expect, it } from 'vitest';
import { CommandBus } from './commands';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import { advanceUtilities, placeUtilityCommand, planUtilityPlacement, roadNear, utilityCard, ROAD_NONE, ROAD_OK, solveUtilities } from './utilities';
import {
  buildingSupplyInfo, housesServed, lackingBuildings, nextOf, plantInfo, supplyNews, supplyNumber, supplyTargetAt, utilityChecklist,
  utilityMeters, CHECKLIST_ORDER, type UtilityMeter,
} from './supplyInfo';
import { payUpkeep } from './budget';
import { weatherOf } from './weather';
import { planPlacement } from './placed';
import { placedCard } from './placedBuildings';
import { firstLack, pinCell, pinCountText, supplyPins } from '../render/supplyPins';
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

describe('why a building goes without (owner play-test 2026-12-28)', () => {
  const town = () => {
    const world = flatWorld({ size: 64, mode: 'classic' });
    for (let x = 2; x <= 40; x += 1) world.addRoadCell(x, 9);
    return world;
  };
  const reason = (world: World, house: BuildingRecord) => buildingSupplyInfo(world, house).rows[0].reason;

  it('walks through none, going up, no road, connected, full and too far', () => {
    const world = town();
    const house = home(world, 'h1', 20, 10);
    expect(reason(world, house)).toBe('none');
    plant(world, 'windTurbine', 4, 20);
    expect(reason(world, house)).toBe('building');
    advanceUtilities(world, 5);
    expect(reason(world, house)).toBe('noRoad');
    // A plant that cannot run costs nothing.
    expect(payUpkeep(world).utilities).toBe(0);
    plant(world, 'windTurbine', 4, 7);
    advanceUtilities(world, 5);
    expect(reason(world, house)).toBe('ok');
    expect(payUpkeep(world).utilities).toBe(utilityCard('windTurbine')?.upkeep);
    const late = home(world, 'late', 6, 10);
    late.capacity = 900;
    late.builtDay = 4;
    world.touchBuildings();
    expect(reason(world, late)).toBe('full');
    expect(reason(world, house)).toBe('ok');
    expect(reason(world, home(world, 'lost', 55, 50))).toBe('reach');
  });

  it('warns before the click that the plants are full, with the figures, counting what is still going up', () => {
    const world = town();
    plant(world, 'windTurbine', 4, 7);
    plant(world, 'waterTower', 8, 7);
    const plan = () => planPlacement(world, placedCard('cottage')!, { x: 20, z: 10 }, { x: 20, z: 10 }, 2, { mode: 'classic', money: 1e6, residents: 0 });
    // The plants are not finished yet, but they are coming: no false alarm.
    expect(plan().warningKey).toBeUndefined();
    const big = home(world, 'big', 30, 10);
    big.capacity = 198;
    big.state = 'constructing';
    world.touchBuildings();
    expect(plan()).toMatchObject({ allowed: true, warningKey: 'msg.place.powerFull', warningVars: { used: 4, made: 4 } });
  });

  it('tells a plant with no street that it will not run', () => {
    const plan = planUtilityPlacement(town(), 'windTurbine', { x: 20, z: 30 }, SANDBOX);
    expect(plan).toMatchObject({ allowed: true, warningKey: 'msg.utility.noRoad' });
  });
});

describe('the meters, the early warning and Show next', () => {
  it('goes from idle to fine to nearly full to short', () => {
    const world = flatWorld({ size: 40, mode: 'classic' });
    for (let x = 2; x <= 36; x += 1) world.addRoadCell(x, 9);
    const power = () => utilityMeters(world)[0];
    expect(power()).toMatchObject({ kind: 'power', state: 'idle', percent: 0 });
    plant(world, 'windTurbine', 4, 7);
    advanceUtilities(world, 5);
    const house = home(world, 'h1', 20, 10);
    const states = [100, 180, 210].map((capacity) => {
      house.capacity = capacity;
      world.touchBuildings();
      return power().state;
    });
    expect(states).toEqual(['ok', 'near', 'short']);
  });

  it('explains a dark house on a foggy day, and warns on the clear day before', () => {
    const world = flatWorld({ size: 40, mode: 'classic' });
    for (let x = 2; x <= 36; x += 1) world.addRoadCell(x, 9);
    plant(world, 'windTurbine', 4, 7);
    advanceUtilities(world, 5);
    const house = home(world, 'h1', 20, 10);
    house.capacity = 150; // 3 MW: fine at 4, not at the 2.4 that fog leaves
    world.touchBuildings();
    const sky = weatherOf(world);
    const power = () => utilityMeters(world)[0];
    expect(power()).toMatchObject({ state: 'near', weather: true, missing: 0 });
    expect(power().worst).toBeCloseTo(2.4);
    expect(supplyNews([power()], new Set())?.kind).toBe('power');
    sky.state = 'fog';
    expect(power()).toMatchObject({ state: 'short', weather: true, missing: 1 });
    expect(buildingSupplyInfo(world, house).rows[0].reason).toBe('weather');
    // Too much even on a good day is not the weather's fault.
    house.capacity = 300;
    world.touchBuildings();
    expect(buildingSupplyInfo(world, house).rows[0].reason).toBe('full');
    // Weather that is only for show changes nothing.
    sky.cosmetic = true;
    house.capacity = 150;
    world.touchBuildings();
    expect(power()).toMatchObject({ state: 'ok', weather: false });
  });

  it('says a utility is nearly full once, and again only after it was well below the line', () => {
    const told = new Set<UtilityMeter['kind']>();
    const at = (percent: number, made = 4): UtilityMeter[] => [{ kind: 'power', used: (made * percent) / 100, made, percent, missing: 0, worst: made, weather: false, state: 'ok' }];
    expect(supplyNews(at(84), told)).toBeNull();
    expect(supplyNews(at(85), told)?.kind).toBe('power');
    expect(supplyNews(at(97), told)).toBeNull();
    expect(supplyNews(at(82), told)).toBeNull();
    expect(supplyNews(at(90), told)).toBeNull();
    expect(supplyNews(at(50), told)).toBeNull();
    expect(supplyNews(at(90), told)?.kind).toBe('power');
    // No plant at all is not "nearly full".
    expect(supplyNews(at(100, 0), new Set())).toBeNull();
  });

  it('walks round the buildings that lack one utility', () => {
    const world = flatWorld({ size: 32, mode: 'sandbox' });
    ['a', 'b', 'c'].forEach((id, i) => home(world, id, 6 + i * 2, 9));
    const ids = lackingBuildings(world, 'garbage');
    expect(ids).toEqual(['a', 'b', 'c']);
    expect([null, 'a', 'c', 'gone'].map((id) => nextOf(ids, id))).toEqual(['a', 'b', 'a', 'a']);
    expect(nextOf([], 'a')).toBeNull();
  });

  it('tells how many houses a plant carries', () => {
    expect(housesServed(utilityCard('windTurbine')!)).toBe(33);
    expect(housesServed(utilityCard('waterTower')!)).toBe(100);
    expect(housesServed(utilityCard('substation')!)).toBeNull();
    expect([3.94, 239.6].map(supplyNumber)).toEqual([3.9, 240]);
  });
});

describe('the pins on the map', () => {
  it('shows the first thing to fix, joins close ones and leaves served buildings alone', () => {
    const world = flatWorld({ size: 64, mode: 'sandbox' });
    for (let x = 2; x <= 60; x += 1) world.addRoadCell(x, 9);
    [10, 11, 12, 50].forEach((x) => home(world, `h${x}`, x, 10));
    expect(supplyPins(world, solveUtilities(world), 1).map((pin) => [pin.kind, pin.count])).toEqual(Array(4).fill(['power', 1]));
    const far = supplyPins(world, solveUtilities(world), 16);
    expect(far.map((pin) => pin.count)).toEqual([3, 1]);
    expect(far[0].x).toBeCloseTo(11.5);
    plant(world, 'windTurbine', 4, 7);
    plant(world, 'waterTower', 8, 7);
    advanceUtilities(world, 5);
    expect(firstLack(solveUtilities(world), 'h10')).toBe('sewage');
    world.buildings.length = 0;
    world.touchBuildings();
    expect(supplyPins(world, solveUtilities(world), 1)).toEqual([]);
  });

  it('joins more the farther the camera is, with few different labels', () => {
    expect([60, 130, 260, 1040, 99_999].map(pinCell)).toEqual([1, 1, 2, 8, 64]);
    expect([1, 2, 9, 10, 47, 250].map(pinCountText)).toEqual(['', '2', '9', '10+', '40+', '99+']);
  });
});
