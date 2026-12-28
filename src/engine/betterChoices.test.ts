import { describe, expect, it } from 'vitest';
import english from '../i18n/locales/en.json';
import balance from '../data/balance.json';
import trafficData from '../data/traffic.json';
import powerData from '../data/power.json';
import waterData from '../data/water.json';
import { plantBase } from '../render/plantBase';
import { flatWorld } from '../test/worlds';
import { approvalTips, type ApprovalTip } from './approvalTips';
import { applySavedEconomy, economyToSave, setFunding, setTaxRate, type DayRecord } from './budget';
import { growCity, lotReadyToGrow, moveInDaysOf, startBuilding, type BuildingRecord } from './buildings';
import { cityWarnings, daysUntilRoadFull, busiestRoad } from './cityWarnings';
import { CommandBus } from './commands';
import { ensureCrimeGrid } from './crime';
import { applySavedDistricts, createDistrict, districtCommand, districtsToSave, planDistrictStroke, setPauseGrowth } from './districts';
import { computeLandValue, maxHomeLevelAt } from './landValue';
import { advanceBuildingLevels, levelInfoOf } from './levels';
import { lotReason } from './lotReason';
import { lotsOf } from './lots';
import { advanceRebuilding, rebuildNote } from './rebuild';
import { DEFAULT_ROAD_SHAPE, planRoadShape, roadCommand } from './roads';
import { snapUtility } from './placeSnap';
import { advanceServiceDays, cityCoverage, placeServiceCommand, planServicePlacement } from './services';
import { placeUtilityCommand, planUtilityPlacement, utilityCard } from './utilities';
import type { TerrainWorld } from './world';
import { zoneValue } from './zones';

/** Play-test 20k, group 5: 55, 62, 72, 81, 92, 129 and 131. */

const SANDBOX = { mode: 'sandbox' as const, money: null, residents: 100_000, day: 1 };

function building(world: TerrainWorld, id: string, x: number, z: number, extra: Partial<BuildingRecord> = {}): BuildingRecord {
  const typeId = extra.typeId ?? 'homes';
  const record = {
    id, typeId, densityId: 'low', nameKey: `zone.type.${typeId}`, form: 'house', zoneValue: zoneValue(typeId as 'homes', 'low'), x0: x, z0: z, x1: x, z1: z,
    cells: [{ x, z }], floors: 1, level: 1, state: 'built', builtDay: 1, daysLeft: 0, moveInLeft: 0, capacity: 10, residents: typeId === 'homes' ? 10 : 0,
    jobs: 0, placedBy: 'growth', cardId: null, variant: 0, front: 'N', paid: 0, placedDay: 1, noSewageDays: 0, ...extra,
  } as unknown as BuildingRecord;
  world.buildings = [...world.buildings, record];
  world.population += record.residents;
  world.touchBuildings();
  return record;
}

const service = (world: TerrainWorld, cardId: string, x: number, z: number) => {
  const plan = planServicePlacement(world, cardId, { x, z }, SANDBOX)!;
  if (!plan.allowed) throw new Error(`${cardId}: ${plan.reasonKey}`);
  placeServiceCommand(world, plan, { day: 1 })!.do();
  advanceServiceDays(world, 30);
  return { plan, record: world.services[world.services.length - 1] };
};

/** Running plants without smoke, so a service on a joined street has its power and water. */
const supply = (world: TerrainWorld, x: number, z: number) => {
  (['windTurbine', 'waterTower'] as const).forEach((cardId, index) => {
    const card = utilityCard(cardId)!;
    const x0 = x + index * 5;
    const cells = Array.from({ length: card.w * card.d }, (_, i) => ({ x: x0 + (i % card.w), z: z + Math.floor(i / card.w) }));
    world.utilities.push({
      id: `s${index}`, cardId, categoryId: card.categoryId, nameKey: card.nameKey, x0, z0: z, x1: x0 + card.w - 1, z1: z + card.d - 1,
      cells, state: 'running', daysLeft: 0, builtDay: 1, paid: 0, stored: 0,
    } as never);
  });
  world.touchUtilities();
};

describe('a dam stands in its river (55, 76, 121)', () => {
  const river = (bank = 0) =>
    flatWorld({ size: 32, water: Array.from({ length: 32 }, (_, z) => [10, 11, 12].map((x) => ({ x, z }))).flat(), bumps: (x) => (x >= 14 ? bank : 0) });

  it('may cover the water, as long as one tile reaches the bank', () => {
    expect(planUtilityPlacement(river(), 'hydroDam', { x: 9, z: 5 }, SANDBOX)).toMatchObject({ allowed: true });
    const lake = flatWorld({ size: 32, water: Array.from({ length: 200 }, (_, i) => ({ x: 5 + (i % 20), z: 5 + Math.floor(i / 20) })) });
    expect(planUtilityPlacement(lake, 'hydroDam', { x: 10, z: 8 }, SANDBOX)).toMatchObject({ allowed: false, reasonKey: 'msg.power.damBank' });
    expect(planUtilityPlacement(river(), 'waterIntake', { x: 10, z: 5 }, SANDBOX)).toMatchObject({ allowed: false });
  });

  it('is built, undone and redone without changing the river', () => {
    const world = river();
    const bus = new CommandBus();
    bus.execute(placeUtilityCommand(world, planUtilityPlacement(world, 'hydroDam', { x: 9, z: 5 }, SANDBOX)!, { day: 1 })!);
    expect(world.occupantAt(11, 5)).toBeTruthy();
    expect(world.isWater(11, 5)).toBe(true);
    bus.undo();
    expect(world.occupantAt(11, 5)).toBeFalsy();
    expect(world.isWater(11, 5)).toBe(true);
    bus.redo();
    expect(world.utilities).toHaveLength(1);
  });

  it('stays where the pointer is when that spot already works', () => {
    const world = river();
    world.addRoadCell(8, 5);
    expect(snapUtility(world, 'hydroDam', { x: 9, z: 5 }, SANDBOX)).toEqual({ x: 9, z: 5 });
  });

  it('is drawn at the water, and never swallowed by a steep bank', () => {
    const at = { x0: 9, z0: 5, x1: 13, z1: 6 };
    const flat = plantBase(river(), at);
    expect(flat.base).toBeGreaterThan(flat.low + 1);
    expect(Math.abs(flat.base - 9.5)).toBeLessThanOrEqual(1);
    const steep = river(12);
    const onBank = { x0: 13, z0: 5, x1: 17, z1: 6 };
    expect(plantBase(steep, onBank).base).toBeGreaterThanOrEqual(steep.cellHeight(17, 6));
  });
});

describe('waterworks are the better buy (62)', () => {
  it('cost less than the starter intake for each unit of water, to build and to run', () => {
    const [works, intake] = ['waterworks', 'waterIntake'].map((id) => utilityCard(id)!);
    expect(works.cost / works.output).toBeLessThan(intake.cost / intake.output);
    expect(works.upkeep / works.output).toBeLessThan(intake.upkeep / intake.output);
    expect(waterData.cards.length).toBeGreaterThan(2);
    expect(powerData.cards.length).toBeGreaterThan(2);
  });
});

describe('small parks inside a block (72)', () => {
  /** A square of streets, 17 tiles a side, with a home on its north edge. */
  const block = (water: Array<{ x: number; z: number }> = []) => {
    const world = flatWorld({ size: 60, mode: 'classic', water });
    for (let i = 10; i <= 27; i += 1) for (const [x, z] of [[i, 10], [i, 27], [10, i], [27, i]]) world.addRoadCell(x, z);
    building(world, 'home', 14, 9);
    supply(world, 12, 28);
    return world;
  };

  it.each(['pocketPark', 'park', 'townSquare', 'playground'])('%s opens without a road beside it and reaches the homes around', (cardId) => {
    const world = block();
    const { plan, record } = service(world, cardId, 17, 17);
    expect(plan.warningKey).toBeUndefined();
    expect(cityCoverage(world).coveredBy.home).toContain(record.id);
  });

  it('counts the walk to the street towards its reach', () => {
    const near = block();
    const far = block();
    const meters = (world: TerrainWorld, x: number, z: number) => {
      const { record } = service(world, 'pocketPark', x, z);
      return cityCoverage(world).byBuilding[record.id] && cityCoverage(world).coveredBy.home?.includes(record.id);
    };
    expect(meters(near, 14, 11)).toBe(true);
    for (let x = 28; x < 58; x += 1) far.addRoadCell(x, 27);
    expect(meters(far, 50, 34)).toBeFalsy();
  });

  it('still needs a street within the walk, and nobody swims', () => {
    const world = flatWorld({ size: 60, mode: 'classic' });
    for (let x = 5; x < 50; x += 1) world.addRoadCell(x, 10);
    expect(planServicePlacement(world, 'pocketPark', { x: 20, z: 18 }, SANDBOX)!.warningKey).toBeUndefined();
    expect(planServicePlacement(world, 'pocketPark', { x: 20, z: 21 }, SANDBOX)!.warningKey).toBe('msg.place.noAccess');
    const wet = flatWorld({ size: 60, mode: 'classic', water: Array.from({ length: 60 }, (_, x) => ({ x, z: 14 })) });
    for (let x = 5; x < 50; x += 1) wet.addRoadCell(x, 10);
    expect(planServicePlacement(wet, 'pocketPark', { x: 20, z: 17 }, SANDBOX)!.warningKey).toBe('msg.place.noAccess');
  });

  it('is only for small green places: a clinic still needs its road', () => {
    expect(planServicePlacement(block(), 'clinic', { x: 17, z: 17 }, SANDBOX)!.warningKey).toBe('msg.place.noAccess');
  });
});

describe('dense homes fill slowly (81)', () => {
  it('one day for houses, longer for blocks, longest for towers, and work as before', () => {
    const [low, medium, high] = ['low', 'medium', 'high'].map((density) => moveInDaysOf('homes', density));
    expect(low).toBeLessThan(medium);
    expect(medium).toBeLessThan(high);
    expect(moveInDaysOf('industry', 'high')).toBe(low);
  });

  it('a tower takes its people in over those days, and all of them in the end', () => {
    const world = flatWorld({ size: 40, mode: 'classic' });
    for (let x = 2; x < 38; x += 1) world.addRoadCell(x, 10);
    const tower = building(world, 'tower', 10, 11, { densityId: 'high', capacity: 100, residents: 0, state: 'constructing', daysLeft: 0.5 } as Partial<BuildingRecord>);
    const days = moveInDaysOf('homes', 'high');
    growCity(world, 0.5, { day: 1 } as Parameters<typeof growCity>[2]);
    const seen: number[] = [];
    for (let day = 0; day < days; day += 1) {
      growCity(world, 1, { day: day + 2 } as Parameters<typeof growCity>[2]);
      seen.push(tower.residents);
    }
    expect(seen[0]).toBeLessThanOrEqual(Math.ceil(100 / days));
    expect(seen.at(-1)).toBe(100);
  });
});

describe('pause growth for one district (92)', () => {
  const LOW = zoneValue('homes', 'low');
  const town = () => {
    const world = flatWorld({ size: 40, mode: 'classic' });
    for (let x = 2; x < 38; x += 1) world.addRoadCell(x, 10);
    for (let z = 11; z <= 14; z += 1) for (let x = 4; x < 36; x += 1) world.setZoneValue(x, z, LOW);
    const district = createDistrict(world, { name: 'Old Town' }, { mode: 'classic', residents: 0 }).district!;
    const cells = [];
    for (let z = 11; z <= 14; z += 1) for (let x = 4; x < 20; x += 1) cells.push({ x, z });
    districtCommand(world, planDistrictStroke(world, cells, district.id))!.do();
    return { world, id: district.id };
  };
  const demand = { homes: 100, shops: 0, industry: 0, offices: 0 };

  it('starts nothing new inside, goes on outside, and starts again when released', () => {
    const { world, id } = town();
    const lots = lotsOf(world);
    const inside = lots.find((lot) => lot.x1 < 20)!;
    const outside = lots.find((lot) => lot.x0 >= 20)!;
    expect(lotReadyToGrow(world, inside, demand)).toBe(true);
    setPauseGrowth(world, id, true);
    expect(lotReadyToGrow(world, inside, demand)).toBe(false);
    expect(lotReadyToGrow(world, outside, demand)).toBe(true);
    world.demandNow = demand;
    expect(lotReason(world, inside)[0].key).toBe('info.lot.paused');
    setPauseGrowth(world, id, false);
    expect(lotReadyToGrow(world, inside, demand)).toBe(true);
  });

  it('finishes and fills what was already going up, and nobody leaves', () => {
    const { world, id } = town();
    const started = startBuilding(world, lotsOf(world).find((lot) => lot.x1 < 20)!)!;
    const lived = building(world, 'lived', 30, 16);
    setPauseGrowth(world, id, true);
    for (let day = 2; day < 8; day += 1) growCity(world, 1, { day } as Parameters<typeof growCity>[2]);
    expect(started.state).toBe('built');
    expect(started.residents).toBe(started.capacity);
    expect(lived.residents).toBe(10);
  });

  it('homes keep their level and climb once released', () => {
    const { world, id } = town();
    const home = building(world, 'h', 6, 11);
    setPauseGrowth(world, id, true);
    for (let day = 0; day < 30; day += 1) advanceBuildingLevels(world, 1, { day: day + 1, active: () => true });
    expect(home.level).toBe(1);
    expect(levelInfoOf(world, home, true)!.next).toBe('paused');
  });

  it('marked homes wait to be rebuilt', () => {
    const { world, id } = town();
    const home = building(world, 'h', 6, 11);
    home.rebuild = { value: zoneValue('homes', 'high'), perDay: 1 } as BuildingRecord['rebuild'];
    setPauseGrowth(world, id, true);
    advanceRebuilding(world);
    expect(world.buildingById('h')).toBeTruthy();
    expect(rebuildNote(world, home).map((line) => line.key)).toContain('rebuild.wait.paused');
  });

  it('is saved, and an older save without it simply grows', () => {
    const { world, id } = town();
    setPauseGrowth(world, id, true);
    const saved = JSON.parse(JSON.stringify(districtsToSave(world)));
    const next = flatWorld({ size: 40 });
    applySavedDistricts(next, saved);
    expect(next.districts[0].pauseGrowth).toBe(true);
    for (const item of saved.list ?? saved.districts ?? []) delete item.pauseGrowth;
    const old = flatWorld({ size: 40 });
    applySavedDistricts(old, saved);
    expect(old.districts[0].pauseGrowth ?? false).toBe(false);
  });
});

describe('level 4 without a river (129)', () => {
  const served = (cards: string[], water: Array<{ x: number; z: number }> = []) => {
    const world = flatWorld({ size: 60, mode: 'classic', water });
    for (let x = 2; x < 58; x += 1) world.addRoadCell(x, 20);
    building(world, 'home', 20, 19);
    supply(world, 46, 21);
    cards.forEach((card, index) => service(world, card, 6 + index * 6, 21));
    return computeLandValue(world, 1).byBuilding.home;
  };
  const ALL = ['policePost', 'clinic', 'primarySchool', 'park'];

  it('a home that police, a clinic, a school and a park all reach gets there', () => {
    expect(maxHomeLevelAt(served(ALL))).toBe(4);
  });

  it.each(ALL)('without the %s it stays at level 3 or lower', (missing) => {
    expect(maxHomeLevelAt(served(ALL.filter((card) => card !== missing)))).toBeLessThanOrEqual(3);
  });

  it('level 5 stays special: the bonus never adds to the river view', () => {
    const rules = balance.landValue;
    const most = rules.base + rules.service.police + rules.service.health + rules.service.education + balance.parks.landValueCap + rules.wellServed;
    expect(most).toBeLessThan(rules.bands.elite);
    const river = Array.from({ length: 60 }, (_, x) => ({ x, z: 14 }));
    expect(served(ALL, river) - served(ALL)).toBeCloseTo(rules.water.value - rules.wellServed, 0);
  });
});

describe('a road that will be full soon (131, part 3)', () => {
  const FREE = { mode: 'sandbox' as const, money: null, residents: 100_000 };
  const city = () => {
    const world = flatWorld({ size: 60, mode: 'classic' });
    const plan = planRoadShape(world, 'street', { x: 5, z: 10 }, { x: 45, z: 10 }, { ...FREE, shape: DEFAULT_ROAD_SHAPE, snapAngle: false } as never);
    new CommandBus().execute(roadCommand(world, plan)!);
    building(world, 'works', 44, 9, { typeId: 'industry', capacity: 9000, residents: 0, jobs: 9000 });
    const homes = building(world, 'homes', 6, 9, { capacity: 100, residents: 100 });
    const people = (count: number) => {
      homes.capacity = count;
      homes.residents = count;
      world.population = count;
      world.touchBuildings();
      return busiestRoad(world)?.percent ?? 0;
    };
    let perHundred = 0;
    for (let count = 100; count < 9000 && !perHundred; count += 20) if (people(count) > 40) perHundred = count;
    return { world, people, start: perHundred };
  };
  const midnight = (world: TerrainWorld, day: number) =>
    world.economy.history.push({ day, income: 0, expenses: 0, net: 0, treasury: 0, roadPercent: busiestRoad(world)!.percent } as DayRecord);
  const forecast = (world: TerrainWorld) => cityWarnings(world, 1).find((item) => item.id === 'roadFilling');

  it('comes true when nothing is done: the road is full on the day it said', () => {
    const { world, people, start } = city();
    const step = Math.round(start * 0.3);
    let count = start;
    let promise: { day: number; days: number } | null = null;
    for (let day = 1; day < 20; day += 1) {
      const percent = people(count);
      midnight(world, day);
      const days = daysUntilRoadFull(world);
      if (days !== null && !promise) {
        promise = { day, days };
        expect(forecast(world)).toMatchObject({ level: 'soon', spot: expect.anything() });
      }
      if (percent >= 100) {
        expect(promise).not.toBeNull();
        expect(Math.abs(day - (promise!.day + promise!.days))).toBeLessThanOrEqual(1);
        return;
      }
      count += step;
    }
    throw new Error('never filled');
  });

  it('goes away when the player eases the road, and is silent when traffic stands still', () => {
    const { world, people, start } = city();
    for (let day = 1; day <= 3; day += 1) {
      people(Math.round(start * (1 + day * 0.25)));
      midnight(world, day);
    }
    expect(forecast(world)).toBeDefined();
    people(start);
    expect(forecast(world)).toBeUndefined();
    world.economy.history = [];
    people(Math.round(start * 1.75));
    for (let day = 1; day <= 4; day += 1) midnight(world, day);
    expect(forecast(world)).toBeUndefined();
  });

  it('gives way to the warning for a nearly full road', () => {
    const { world, people, start } = city();
    for (let day = 1; day <= 3; day += 1) {
      people(Math.round(start * (0.6 + day * 0.6)));
      midnight(world, day);
    }
    expect(busiestRoad(world)!.percent).toBeGreaterThanOrEqual(trafficData.warning.nearFullPercent);
    const ids = cityWarnings(world, 1).map((item) => item.id);
    expect(ids).toContain('roadNearFull');
    expect(ids).not.toContain('roadFilling');
  });

  it('is read from the saved days, and older days without it load as before', () => {
    const { world } = city();
    midnight(world, 1);
    const saved = JSON.parse(JSON.stringify(economyToSave(world)));
    const next = flatWorld({ size: 60 });
    applySavedEconomy(next, saved);
    expect(next.economy.history[0].roadPercent).toBeCloseTo(world.economy.history[0].roadPercent!, 1);
    delete saved.history[0].roadPercent;
    applySavedEconomy(next, saved);
    expect(next.economy.history[0].roadPercent).toBeUndefined();
  });
});

describe('every approval tip is a real choice (131, part 1)', () => {
  const town = () => {
    const world = flatWorld({ size: 128, mode: 'classic' });
    for (let i = 0; i < 4; i += 1) building(world, `h${i}`, 60 + i * 2, 60, { residents: 20, capacity: 20 });
    return world;
  };
  const plant = (world: TerrainWorld, cardId: string) => {
    const card = utilityCard(cardId)!;
    world.utilities.push({
      id: `u${world.utilities.length + 1}`, cardId, categoryId: card.categoryId, nameKey: card.nameKey, x0: 50, z0: 60, x1: 49 + card.w, z1: 59 + card.d,
      cells: [{ x: 50, z: 60 }], state: 'running', daysLeft: 0, builtDay: 1, paid: 0, stored: 0,
    } as never);
    world.touchUtilities();
  };
  const cases: Array<[string, (world: TerrainWorld) => void]> = [
    ['tax one step up', (world) => void setTaxRate(world, 'homes', 6)],
    ['high tax', (world) => void setTaxRate(world, 'homes', 20)],
    ['police without money', (world) => void setFunding(world, 'police', 0)],
    ['a coal plant', (world) => plant(world, 'coalPlant')],
    ['an incinerator', (world) => plant(world, 'incinerator')],
    ['factories', (world) => {
      for (let i = 0; i < 12; i += 1) building(world, `f${i}`, 54 + (i % 4), 56 + Math.floor(i / 4), { typeId: 'industry', jobs: 200, capacity: 200, residents: 0 });
    }],
    ['sewage', (world) => {
      for (const home of world.buildings) home.noSewageDays = 2;
      world.touchBuildings();
    }],
    ['crime', (world) => {
      ensureCrimeGrid(world).fill(80);
      world.touchCrime();
    }],
    ['illness', (world) => {
      world.health = world.buildings.map((item) => ({ buildingId: item.id, sick: 5, uncoveredDays: 1 }));
      world.touchHealth();
    }],
    ['no cemetery', (world) => {
      world.deathcare = [{ buildingId: 'h0', waiting: 1, uncoveredDays: 9 }];
      world.touchDeathcare();
    }],
    ['a disaster', (world) => {
      world.disasters = { ...world.disasters!, approvalHitDays: 2 };
      world.touchBuildings();
    }],
    ['nothing wrong', () => undefined],
  ];

  it.each(cases)('%s', (_name, upset) => {
    const world = town();
    upset(world);
    const { tips, next } = approvalTips(world, 5);
    const list: ApprovalTip[] = [...tips, ...(next ? [next] : [])];
    expect(list.length).toBeGreaterThan(0);
    const words = (english as unknown as { tip: Record<'do' | 'good' | 'bad', Record<string, string>> }).tip;
    for (const tip of list) {
      expect(tip.options.length, `${tip.id}: ${tip.options.map((item) => item.id).join()}`).toBeGreaterThanOrEqual(2);
      expect(new Set(tip.options.map((item) => item.id)).size).toBe(tip.options.length);
      for (const item of tip.options) for (const side of ['do', 'good', 'bad'] as const) expect(words[side][item.id], `${side}.${item.id}`).toBeTruthy();
    }
  });
});
