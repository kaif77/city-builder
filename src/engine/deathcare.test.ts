import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { approvalReport, resetApprovalCache } from './approval';
import type { BuildingRecord } from './buildings';
import {
  DEATHCARE,
  advanceDeathcareDays,
  applySavedDeathcare,
  buryAt,
  cemeteryPlots,
  closeCemetery,
  deathcareLandValue,
  deathcareReport,
  deathcareToSave,
  deathsFor,
} from './deathcare';
import {
  SERVICE_RULES,
  advanceServiceDays,
  applySavedServices,
  placeServiceCommand,
  planServicePlacement,
  serviceCard,
  servicesToSave,
} from './services';
import { utilityCard } from './utilities';
import type { ModeId, TerrainWorld } from './world';

/**
 * Deathcare (Phase 6, piece P-6.8): `docs/specs/deathcare.md` §2, §3, §4, §7, §10, §17 and §19-§21,
 * with the happiness complaint from `approval.md` §19.
 */

/** A flat world with a street along row 20; homes sit above it, the cemetery below. */
function streetWorld(mode: ModeId = 'classic', size = 90): TerrainWorld {
  const world = flatWorld({ size, mode });
  for (let x = 2; x < size - 2; x += 1) world.addRoadCell(x, 20);
  return world;
}

function home(world: TerrainWorld, id: string, x: number, residents = 40): BuildingRecord {
  const record: BuildingRecord = {
    id,
    typeId: 'homes',
    densityId: 'low',
    nameKey: 'zone.type.homes',
    form: 'house',
    zoneValue: 0,
    x0: x,
    z0: 19,
    x1: x,
    z1: 19,
    cells: [{ x, z: 19 }],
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
    front: 'N',
    paid: 0,
    placedDay: 1,
    noSewageDays: 0,
  };
  world.buildings = [...world.buildings, record];
  world.population += residents;
  return record;
}

function plant(world: TerrainWorld, cardId: string, x0: number, z0: number) {
  const card = utilityCard(cardId)!;
  const cells: Array<{ x: number; z: number }> = [];
  for (let z = z0; z < z0 + card.d; z += 1) {
    for (let x = x0; x < x0 + card.w; x += 1) cells.push({ x, z });
  }
  world.utilities.push({
    id: `u${world.nextUtilityId}`,
    cardId: card.id,
    categoryId: card.categoryId,
    nameKey: card.nameKey,
    x0,
    z0,
    x1: x0 + card.w - 1,
    z1: z0 + card.d - 1,
    cells,
    state: 'running',
    daysLeft: 0,
    builtDay: 1,
    paid: 0,
    stored: 0,
  });
  world.nextUtilityId += 1;
  world.touchUtilities();
}

/** A finished deathcare building below the street, with the power and water it needs to run. */
function placeBuilding(world: TerrainWorld, cardId: string, x: number) {
  plant(world, 'coalPlant', x + 4, 24);
  plant(world, 'waterTower', x + 9, 24);
  const plan = planServicePlacement(
    world,
    cardId,
    { x, z: 21 },
    { mode: world.meta.mode, money: world.treasury, residents: 100000, day: 1 },
  )!;
  expect(plan.allowed).toBe(true);
  placeServiceCommand(world, plan, { day: 1 })!.do();
  advanceServiceDays(world, SERVICE_RULES.constructionDays);
  return world.services[world.services.length - 1];
}

describe('deathcare — deaths, plots and collection (deathcare.md §2, §10 and §19)', () => {
  it('people pass away at the yearly rate, spread over days and carried in fractions', () => {
    const world = streetWorld();
    home(world, 'h1', 10, 4000);
    // 4,000 people at 0.8 % a year is 32 deaths a year: about one every 12 days.
    const one = deathsFor(4000, 12, 0);
    expect(one.died).toBe(1);
    advanceDeathcareDays(world, 30, { day: 31 });
    expect(deathcareReport(world).waiting).toBeGreaterThan(0);
  });

  it('a cemetery collects by road and spends one plot for each body', () => {
    const world = streetWorld();
    const building = home(world, 'h1', 10, 400);
    const cemetery = placeBuilding(world, 'cemetery', 10);
    buryAt(world, building.id, 5);
    const events = advanceDeathcareDays(world, 1, { day: 2 });
    expect(events.collected).toBeGreaterThanOrEqual(5);
    expect(cemeteryPlots(cemetery).used).toBeGreaterThanOrEqual(5);
    expect(deathcareReport(world).waiting).toBe(0);
  });

  it('the crematorium handles its card\u2019s 40 a day, and keeps going the next day', () => {
    const world = streetWorld();
    const building = home(world, 'h1', 10, 4000);
    placeBuilding(world, 'crematorium', 10);
    buryAt(world, building.id, 50);
    const first = advanceDeathcareDays(world, 1, { day: 2 });
    expect(first.collected).toBe(40);
    expect(deathcareReport(world).waiting).toBe(10);
    const second = advanceDeathcareDays(world, 1, { day: 3 });
    expect(second.collected).toBeGreaterThanOrEqual(10);
    expect(deathcareReport(world).waiting).toBe(0);
  });

  it('a full cemetery stops accepting new bodies (§20)', () => {
    const world = streetWorld();
    const building = home(world, 'h1', 10, 400);
    const cemetery = placeBuilding(world, 'cemetery', 10);
    cemetery.plotsUsed = serviceCard('cemetery')!.capacity; // 3,000 plots, all used
    buryAt(world, building.id, 3);
    advanceDeathcareDays(world, 1, { day: 2 });
    expect(deathcareReport(world).waiting).toBeGreaterThanOrEqual(3);
    expect(cemeteryPlots(cemetery).used).toBe(3000);
  });
});

describe('deathcare — the three-day complaint and the park (deathcare.md §2, §4, §7, §17)', () => {
  it('three days with a body nobody collects costs 15 happiness', () => {
    const world = streetWorld();
    const building = home(world, 'h1', 10, 400);
    resetApprovalCache();
    const before = approvalReport(world);
    expect(before.reasons.deathcare).toBe(0);

    buryAt(world, building.id, 1);
    advanceDeathcareDays(world, 2, { day: 3 });
    resetApprovalCache();
    expect(approvalReport(world).reasons.deathcare).toBe(0); // two days is not yet three

    const events = advanceDeathcareDays(world, 1, { day: 4 });
    expect(events.uncollected.map((item) => item.id)).toEqual(['h1']);
    resetApprovalCache();
    const after = approvalReport(world);
    expect(after.reasons.deathcare).toBe(-DEATHCARE.happinessPenalty);
    expect(after.approval!).toBeLessThan(before.approval!);
    expect(DEATHCARE.happinessPenalty).toBe(15);
  });

  it('a cemetery on ground steeper than 8 % is refused with its own words (§3)', () => {
    const world = flatWorld({ size: 60, bumps: (x) => x * 2 });
    for (let x = 2; x < 58; x += 1) world.addRoadCell(x, 20);
    const plan = planServicePlacement(
      world,
      'cemetery',
      { x: 20, z: 2 },
      { mode: 'classic', money: world.treasury, residents: 5000, day: 1 },
    )!;
    expect(plan.allowed).toBe(false);
    expect(plan.reasonKey).toBe('msg.deathcare.flat');

    // The crematorium has no flat-ground rule of its own.
    expect(serviceCard('crematorium')!.maxSlopePercent).toBeUndefined();
  });

  it('a closed cemetery becomes a memorial park: it stops collecting and its land value flips', () => {
    const world = streetWorld();
    const building = home(world, 'h1', 10, 400);
    const cemetery = placeBuilding(world, 'cemetery', 10);
    expect(deathcareLandValue(world)).toBe(DEATHCARE.landValue.cemetery);

    expect(closeCemetery(world, cemetery.id)).toBe(true);
    expect(cemetery.closedAsPark).toBe(true);
    expect(deathcareLandValue(world)).toBe(DEATHCARE.landValue.memorialPark);

    buryAt(world, building.id, 2);
    advanceDeathcareDays(world, 1, { day: 2 });
    expect(deathcareReport(world).waiting).toBeGreaterThanOrEqual(2);
  });

  it('Sandbox still buries its people, and its buildings are free', () => {
    const world = streetWorld('sandbox');
    const building = home(world, 'h1', 10, 400);
    const plan = planServicePlacement(
      world,
      'cemetery',
      { x: 10, z: 21 },
      { mode: 'sandbox', money: null, residents: 0, day: 1 },
    )!;
    expect(plan.allowed).toBe(true);
    expect(plan.price).toBe(0);
    const cemetery = placeBuilding(world, 'cemetery', 10);
    buryAt(world, building.id, 4);
    advanceDeathcareDays(world, 1, { day: 2 });
    expect(cemeteryPlots(cemetery).used).toBeGreaterThanOrEqual(4);
  });
});

describe('deathcare — the save (deathcare.md §10)', () => {
  it('a save round-trips the waiting dead, the carried fraction and the plots', () => {
    const world = streetWorld();
    const building = home(world, 'h1', 10, 400);
    const cemetery = placeBuilding(world, 'cemetery', 10);
    buryAt(world, building.id, 7);
    advanceDeathcareDays(world, 1, { day: 2 });
    cemetery.plotsUsed = 7;
    world.deathsCarried = 0.4;

    const savedServices = servicesToSave(world);
    const fresh = streetWorld();
    home(fresh, 'h1', 10, 400);
    applySavedServices(fresh, JSON.parse(JSON.stringify(savedServices)));
    expect(fresh.services[0].plotsUsed).toBe(7);

    const saved = deathcareToSave(world);
    applySavedDeathcare(fresh, JSON.parse(JSON.stringify(saved)));
    expect(fresh.deathcare).toHaveLength(world.deathcare.length);
    expect(fresh.deathsCarried).toBeCloseTo(0.4);

    applySavedDeathcare(fresh, null);
    expect(fresh.deathcare).toEqual([]);
    applySavedDeathcare(fresh, 'junk');
    expect(fresh.deathcare).toEqual([]);
    applySavedDeathcare(fresh, {
      waiting: [null, 'x', { waiting: 4 }, { buildingId: 'h9', waiting: -2, uncoveredDays: 'x' }],
      carried: 'no',
    });
    expect(fresh.deathcare).toEqual([]);
    expect(fresh.deathsCarried).toBe(0);
  });

  it('a closed cemetery keeps its flag through the service save', () => {
    const world = streetWorld();
    const cemetery = placeBuilding(world, 'cemetery', 10);
    closeCemetery(world, cemetery.id);
    const fresh = streetWorld();
    applySavedServices(fresh, JSON.parse(JSON.stringify(servicesToSave(world))));
    expect(fresh.services[0].closedAsPark).toBe(true);
  });
});
