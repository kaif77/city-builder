import { describe, expect, it } from 'vitest';
import balance from '../data/balance.json';
import trafficData from '../data/traffic.json';
import type { BuildingRecord } from './buildings';
import { demandFor } from './buildings';
import { cityWarnings } from './cityWarnings';
import { CommandBus } from './commands';
import { advanceDemand, demandFromSave, demandReasons } from './demandPace';
import { riverSpots, snapService, snapUtility } from './placeSnap';
import { populationReport } from './population';
import { DEFAULT_ROAD_SHAPE, looseRoadEnd, planRoadShape, roadCommand } from './roads';
import { utilityChecklist } from './supplyInfo';
import { advanceUtilities, placeUtilityCommand, planUtilityPlacement, powerTomorrow, solveUtilities, startJoinedPlants } from './utilities';
import { advanceWeatherDays, weatherOf, weatherTomorrow } from './weather';
import { planZoneStroke, zoneValue } from './zones';
import { zoneNeeds } from './zoneNeeds';
import { supplyPins } from '../render/supplyPins';
import { flatWorld } from '../test/worlds';
import { captureSave, worldFromSave } from '../save/worldState';
import { createClock } from './clock';
import { buildWorldSync } from './mapBuilder';

const FREE = { mode: 'sandbox' as const, money: null, residents: 99999, day: 1 };
type World = ReturnType<typeof flatWorld>;

function plant(world: World, cardId: string, x: number, z: number) {
  const plan = planUtilityPlacement(world, cardId, { x, z }, FREE);
  if (!plan?.allowed) throw new Error(`cannot place ${cardId}: ${plan?.reasonKey}`);
  new CommandBus().execute(placeUtilityCommand(world, plan, { day: 1 })!);
  return world.utilities[world.utilities.length - 1];
}

function building(world: World, id: string, x: number, z: number, over: Partial<BuildingRecord> = {}): BuildingRecord {
  const record: BuildingRecord = {
    id, typeId: 'homes', densityId: 'low', nameKey: 'building.name.house', form: 'house', zoneValue: zoneValue('homes', 'low'),
    x0: x, z0: z, x1: x, z1: z, cells: [{ x, z }], floors: 1, level: 1, state: 'built', builtDay: 1, daysLeft: 0,
    moveInLeft: 0, capacity: 5, residents: 5, jobs: 0, placedBy: 'growth', cardId: null, variant: 0, front: 'S',
    paid: 0, placedDay: 0, noSewageDays: 0, ...over,
  };
  world.buildings.push(record);
  world.addBuildingCell(x, z, record.nameKey, id);
  world.population += record.residents;
  world.touchBuildings();
  return record;
}

const street = (world: World, z = 10, from = 4, to = 24) => {
  for (let x = from; x <= to; x += 1) world.addRoadCell(x, z);
};

describe('a finished plant with no road (play-test 45, 49, 50, 75)', () => {
  function idleTurbine() {
    const world = flatWorld({ size: 40, mode: 'classic' });
    street(world);
    const record = plant(world, 'windTurbine', 14, 14);
    advanceUtilities(world, 9);
    expect(record.state).toBe('waitingRoad');
    return { world, record };
  }

  it('gets a pin, a checklist line and a warning with its place', () => {
    const { world, record } = idleTurbine();
    const pins = supplyPins(world, solveUtilities(world), 1);
    expect(pins.filter((pin) => pin.plantId === record.id)).toHaveLength(1);
    const list = utilityChecklist(world);
    expect(list.rows[0]).toMatchObject({ kind: 'power', next: true });
    expect(list.rows[0].waiting).toEqual([record]);
    expect(list.allGood).toBe(false);
    expect(cityWarnings(world, 1).find((item) => item.id === 'plantNoRoad')).toMatchObject({ level: 'now', vars: { n: 1 }, spot: { x: record.x0 } });
  });

  it('starts the moment a road touches it, without waiting for time to run', () => {
    const { world, record } = idleTurbine();
    expect(startJoinedPlants(world)).toBe(false);
    world.addRoadCell(record.x0 - 1, record.z0);
    expect(startJoinedPlants(world)).toBe(true);
    expect(record.state).toBe('running');
    expect(supplyPins(world, solveUtilities(world), 1).some((pin) => pin.plantId)).toBe(false);
    expect(cityWarnings(world, 1).some((item) => item.id === 'plantNoRoad')).toBe(false);
  });
});

describe('the checklist knows what is being built (play-test 36)', () => {
  it('says how much is coming and when, and stops asking for more once that is enough', () => {
    const world = flatWorld({ size: 40, mode: 'classic' });
    street(world);
    building(world, 'h1', 6, 9);
    const record = plant(world, 'windTurbine', 14, 8);
    const row = utilityChecklist(world).rows[0];
    expect(row.coming).toEqual({ output: 4, days: record.daysLeft });
    expect(row).toMatchObject({ covered: true, next: false });
    expect(utilityChecklist(world).rows[1]).toMatchObject({ kind: 'water', next: true });
  });

  it('still asks for more when what is coming is too little', () => {
    const world = flatWorld({ size: 40, mode: 'classic' });
    street(world);
    building(world, 'big', 6, 9, { capacity: 4000, residents: 4000 });
    plant(world, 'windTurbine', 14, 8);
    expect(utilityChecklist(world).rows[0]).toMatchObject({ covered: false, next: true });
  });
});

describe('what a new district will want (play-test 38)', () => {
  it('counts the empty plots and the stroke in hand against what is spare', () => {
    const world = flatWorld({ size: 40, mode: 'classic' });
    street(world);
    expect(zoneNeeds(world).every((item) => item.need === 0 && item.enough)).toBe(true);
    const value = zoneValue('industry', 'medium');
    const before = zoneNeeds(world, { value, cells: 100 });
    expect(before.find((item) => item.kind === 'power')).toMatchObject({ spare: 0, enough: false });
    // 100 tiles are about 20 plots of 40 jobs, at 0.017 MW a job.
    expect(before[0].need).toBeCloseTo(20 * 40 * 0.017, 5);
    const record = plant(world, 'coalPlant', 10, 12);
    world.addRoadCell(record.x0 - 1, record.z0);
    advanceUtilities(world, 30);
    expect(zoneNeeds(world, { value, cells: 100 })[0].enough).toBe(true);
  });
});

describe('the demand bars do not jump (play-test 35, 65, 111)', () => {
  const crowd = () => {
    const world = flatWorld({ size: 40, mode: 'classic' });
    street(world);
    for (let x = 5; x < 15; x += 1) building(world, `h${x}`, x, 9);
    return world;
  };

  it('walks at most the set pace an hour, reaches the formula, and never moves without the clock', () => {
    const world = crowd();
    advanceDemand(world, 'classic', 0);
    const start = demandFor(world, 'classic').homes;
    building(world, 'works', 20, 9, { typeId: 'industry', capacity: 200, residents: 0, jobs: 200, zoneValue: zoneValue('industry', 'low') });
    expect(demandFor(world, 'classic').homes).toBe(start);
    advanceDemand(world, 'classic', 0);
    expect(demandFor(world, 'classic').homes).toBe(start);
    advanceDemand(world, 'classic', 1);
    expect(demandFor(world, 'classic').homes).toBeCloseTo(start + balance.demand.pacePerHour, 5);
    advanceDemand(world, 'classic', 100);
    expect(demandFor(world, 'classic').homes).toBe(100);
  });

  it('gives the reasons in words, with the numbers of the same report', () => {
    const world = crowd();
    const out = populationReport(world).unemployed;
    expect(out).toBeGreaterThan(0);
    expect(demandReasons(world, 'homes')).toContainEqual({ up: false, key: 'demand.why.homes.unemployed', vars: { n: out } });
    expect(demandReasons(world, 'shops')).toContainEqual({ up: true, key: 'demand.why.shops.none', vars: undefined });
    expect(demandReasons(world, 'offices').some((line) => line.key.endsWith('noSchool'))).toBe(true);
    for (const type of ['homes', 'shops', 'industry', 'offices'] as const) expect(demandReasons(world, type).length).toBeGreaterThan(0);
  });

  it('is saved, and an older save without it starts from the formula', () => {
    const world = buildWorldSync({ mapId: 'green-valley', size: 128, cityName: 'Bars', styleId: 'garden-city', mode: 'classic', difficulty: 'casual', startYear: 1950 });
    world.demandNow = { homes: 42, shops: 7, industry: 50, offices: 3 };
    const save = captureSave(world, createClock());
    expect(save.demandNow).toEqual(world.demandNow);
    expect(worldFromSave(save).world.demandNow).toEqual(world.demandNow);
    delete save.demandNow;
    expect(worldFromSave(save).world.demandNow).toBeNull();
    expect(demandFromSave(undefined)).toBeNull();
    expect(demandFromSave({ homes: 'x' })).toBeNull();
    expect(demandFromSave({ homes: 900, shops: -4, industry: 1, offices: 1 })).toEqual({ homes: 100, shops: 0, industry: 1, offices: 1 });
  });
});

describe('snow is said a day before (play-test 120)', () => {
  /** A winter day after which the saved roll brings snow. */
  function eveOfSnow(world: World) {
    const state = weatherOf(world, 3);
    Object.assign(state, { season: 'winter', climate: 'cold', state: 'clear', auto: true, hoursLeft: 12 });
    for (let seed = 1; seed < 500; seed += 1) {
      state.seed = seed;
      if (weatherTomorrow(world, 3).state === 'snow') return;
    }
    throw new Error('no snow in 500 seeds');
  }

  it('forecasts exactly what the next midnight brings', () => {
    const world = flatWorld({ size: 40, mode: 'classic' });
    eveOfSnow(world);
    for (let seed = 1; seed < 60; seed += 1) {
      Object.assign(weatherOf(world), { state: 'clear', seed, hoursLeft: 12, season: 'winter' });
      const said = weatherTomorrow(world, 3).state;
      advanceWeatherDays(world, 1, 4);
      expect(weatherOf(world).state).toBe(said);
    }
  });

  it('warns with the numbers when the plants will not do, and stays silent when they will', () => {
    const world = flatWorld({ size: 40, mode: 'classic' });
    street(world);
    const record = plant(world, 'coalPlant', 10, 12);
    world.addRoadCell(record.x0 - 1, record.z0);
    advanceUtilities(world, 30);
    const home = building(world, 'big', 6, 9, { capacity: 1, residents: 1 });
    eveOfSnow(world);
    expect(cityWarnings(world, 3).some((item) => item.id === 'coldTomorrow')).toBe(false);
    const made = solveUtilities(world).power.supply;
    home.capacity = Math.floor((made * 0.95) / 0.02);
    world.touchBuildings();
    const next = powerTomorrow(world, 3);
    expect(next.need).toBeCloseTo(next.needNow * 1.1, 5);
    expect(next.need).toBeGreaterThan(made);
    expect(cityWarnings(world, 3).find((item) => item.id === 'coldTomorrow')).toMatchObject({ key: 'warn.powerTomorrow.cold', level: 'now' });
  });
});

describe('a road that is nearly full (play-test 93)', () => {
  it('is named before it jams, and does not blink around the line', () => {
    const world = flatWorld({ size: 60, mode: 'classic' });
    const plan = planRoadShape(world, 'street', { x: 5, z: 10 }, { x: 45, z: 10 }, { ...FREE, shape: DEFAULT_ROAD_SHAPE, snapAngle: false });
    new CommandBus().execute(roadCommand(world, plan)!);
    building(world, 'works', 44, 9, { typeId: 'industry', capacity: 9000, residents: 0, jobs: 9000, zoneValue: zoneValue('industry', 'low') });
    const homes = building(world, 'homes', 6, 9, { capacity: 100, residents: 100 });
    const at = (people: number) => {
      homes.capacity = people;
      homes.residents = people;
      world.population = people;
      world.touchBuildings();
      return cityWarnings(world, 1).find((item) => item.id === 'roadNearFull');
    };
    expect(at(100)).toBeUndefined();
    let first = 0;
    for (let people = 200; people < 9000 && !first; people += 50) if (at(people)) first = people;
    expect(first).toBeGreaterThan(0);
    const warning = at(first)!;
    expect(warning.key).toBe('warn.road.near');
    expect(Number(warning.vars!.percent)).toBeGreaterThanOrEqual(trafficData.warning.nearFullPercent);
    expect(warning.spot).not.toBeNull();
    at(first - 50);
    expect(cityWarnings(world, 1, new Set(['roadNearFull'])).some((item) => item.id === 'roadNearFull')).toBe(true);
    expect(at(first * 3)!.key).toBe('warn.road.full');
  });
});

describe('a grown city without a cemetery is told (play-test 109)', () => {
  it('speaks from the set number of residents on', () => {
    const world = flatWorld({ size: 40, mode: 'classic' });
    world.population = balance.deathcare.remindFromResidents - 1;
    expect(cityWarnings(world, 1).some((item) => item.id === 'noCemetery')).toBe(false);
    world.population += 1;
    expect(cityWarnings(world, 1).find((item) => item.id === 'noCemetery')).toMatchObject({ level: 'soon' });
  });
});

describe('plants and stations snap to a road one tile away (play-test 74)', () => {
  it('moves one tile when that joins the road, and never moves a spot that works', () => {
    const world = flatWorld({ size: 40, mode: 'classic' });
    street(world);
    const near = snapUtility(world, 'windTurbine', { x: 12, z: 12 }, FREE);
    expect(near).toEqual({ x: 12, z: 11 });
    expect(snapUtility(world, 'windTurbine', near, FREE)).toEqual(near);
    expect(snapUtility(world, 'windTurbine', { x: 12, z: 20 }, FREE)).toEqual({ x: 12, z: 20 });
    expect(snapService(world, 'clinic', { x: 12, z: 12 }, FREE)).toEqual({ x: 12, z: 11 });
  });
});

describe('the banks where a riverside plant may stand (play-test 39, 63)', () => {
  const river = () => flatWorld({ size: 40, mode: 'classic', water: Array.from({ length: 40 }, (_, x) => ({ x, z: 20 })) });

  it('marks every spot that touches the water, and only the ones by a road once there is one', () => {
    const world = river();
    const all = riverSpots(world, 'sewageOutfall', { x: 15, z: 22 });
    expect(all.length).toBeGreaterThan(10);
    expect(all.some((cell) => world.isWater(cell.x, cell.z))).toBe(false);
    for (let z = 21; z <= 30; z += 1) world.addRoadCell(15, z);
    const joined = riverSpots(world, 'sewageOutfall', { x: 15, z: 22 });
    expect(joined.length).toBeGreaterThan(0);
    expect(joined.length).toBeLessThan(all.length);
    for (const cell of joined) {
      const plan = planUtilityPlacement(world, 'sewageOutfall', cell, FREE);
      if (plan?.allowed && !plan.warningKey) return;
    }
    throw new Error('no marked tile is a real spot');
  });

  it('pulls a near miss onto the bank beside the road', () => {
    const world = river();
    for (let z = 21; z <= 30; z += 1) world.addRoadCell(15, z);
    const at = snapUtility(world, 'sewageOutfall', { x: 17, z: 22 }, FREE);
    const plan = planUtilityPlacement(world, 'sewageOutfall', at, FREE)!;
    expect(plan).toMatchObject({ allowed: true, warningKey: undefined });
  });
});

describe('a loose road end says so (play-test 96)', () => {
  const draw = (world: World, a: { x: number; z: number }, b: { x: number; z: number }, shape: 'straight' | 'free' = 'straight') => {
    const options = { ...FREE, shape, snapAngle: false };
    const plan = planRoadShape(world, 'street', a, b, options);
    const loose = looseRoadEnd(world, plan, a, b, options);
    return { plan, loose };
  };
  const avenue = () => {
    const world = flatWorld({ size: 60, mode: 'classic' });
    new CommandBus().execute(roadCommand(world, draw(world, { x: 5, z: 30 }, { x: 50, z: 30 }).plan)!);
    return world;
  };

  it('counts the empty tiles left to the road ahead', () => {
    const world = avenue();
    expect(draw(world, { x: 20, z: 10 }, { x: 20, z: 28 }).loose).toMatchObject({ gap: 1 });
    expect(draw(world, { x: 20, z: 10 }, { x: 20, z: 20 }).loose).toBeNull();
    expect(draw(world, { x: 20, z: 10 }, { x: 20, z: 30 }).loose).toBeNull();
  });

  it('joins a slanted road or an L that ends right beside a road', () => {
    const world = avenue();
    const joined = (plan: ReturnType<typeof draw>['plan']) => plan.allowed && plan.tiles.some((cell) => cell.z === 30);
    expect(joined(draw(world, { x: 12, z: 12 }, { x: 20, z: 29 }, 'free').plan)).toBe(true);
    expect(joined(draw(world, { x: 8, z: 22 }, { x: 30, z: 29 }).plan)).toBe(true);
  });

  it('leaves a parallel street next door alone', () => {
    const world = avenue();
    expect(draw(world, { x: 10, z: 28 }, { x: 30, z: 28 }).loose).toBeNull();
  });
});

describe('zoning over standing buildings (play-test 56, 101)', () => {
  it('counts the buildings that stay, for a new zone and for no zone', () => {
    const world = flatWorld({ size: 40, mode: 'classic' });
    street(world);
    for (let x = 5; x <= 8; x += 1) {
      world.zones[world.cellIndex(x, 9)] = zoneValue('homes', 'low');
      building(world, `h${x}`, x, 9);
    }
    const rules = { mode: 'classic' as const, residents: 5000 };
    const stroke = (tool: 'zone' | 'dezone', value: number) => planZoneStroke(world, tool, { x: 5, z: 9 }, { x: 7, z: 9 }, value, rules);
    expect(stroke('zone', zoneValue('shops', 'low')).standing).toBe(3);
    expect(stroke('dezone', 0).standing).toBe(3);
    expect(stroke('zone', zoneValue('homes', 'low')).standing).toBe(0);
  });
});
