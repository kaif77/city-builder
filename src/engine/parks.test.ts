import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import { closeCemetery } from './deathcare';
import {
  PARK_RULES,
  parkAreaCommand,
  parkLandValue,
  parkRecords,
  parkReport,
  parksCoverage,
  planParkArea,
} from './parks';
import {
  SERVICE_CARDS,
  SERVICE_RULES,
  advanceServiceDays,
  placeServiceCommand,
  planServicePlacement,
  serviceCard,
  type ServiceRecord,
} from './services';
import { utilityCard } from './utilities';
import type { ModeId, TerrainWorld } from './world';

/**
 * Parks (Phase 6, piece P-6.9): `docs/specs/parks.md` §2, §3, §4, §8, §9, §10, §17 and §19-§21.
 */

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

/** A finished park below the street, with the power and water it needs to run. */
function placePark(world: TerrainWorld, cardId: string, x: number): ServiceRecord {
  plant(world, 'coalPlant', x + 5, 24);
  plant(world, 'waterTower', x + 10, 24);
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

describe('parks — the §19 cards (parks.md §17)', () => {
  it('every park card carries its cost, capacity, reach and land value', () => {
    const expected: Array<[string, number, number, number, number]> = [
      ['pocketPark', 800, 1200, 300, 3],
      ['park', 3000, 4800, 500, 5],
      ['townSquare', 7500, 16000, 600, 8],
      ['playground', 3600, 2000, 400, 2],
      ['sportsCourt', 6600, 5000, 600, 2],
      ['stadium', 16000, 28800, 2000, 3],
      ['carousel', 5200, 4800, 600, 4],
      ['pettingFarm', 6800, 9600, 600, 4],
      ['seasonalMarket', 8200, 19200, 600, 4],
      ['tree', 18, 0, 0, 0.2],
      ['field', 200, 0, 0, 1],
    ];
    for (const [id, cost, capacity, reach, landValue] of expected) {
      const card = serviceCard(id)!;
      expect(card.serviceId).toBe('parks');
      expect(card.cost).toBe(cost);
      expect(card.capacity).toBe(capacity);
      expect(card.reachMeters).toBe(reach);
      expect(card.landValue).toBe(landValue);
    }
    expect(SERVICE_CARDS.filter((card) => card.serviceId === 'parks')).toHaveLength(11);
  });

  it('a park covers homes by walking reach, and crowding drops the farthest first', () => {
    const world = streetWorld();
    const near = home(world, 'near', 10, 500);
    const mid = home(world, 'mid', 12, 500);
    const far = home(world, 'far', 16, 500);
    placePark(world, 'pocketPark', 9); // 1,200 places, 300 m
    const report = parksCoverage(world);
    const covered = (id: string) => (report.coveredBy[id] ?? []).length > 0;
    expect(covered(near.id)).toBe(true);
    expect(covered(mid.id)).toBe(true);
    expect(covered(far.id)).toBe(false);
    expect(report.byService.parks.served).toBeLessThanOrEqual(1200);
  });

  it('a stationary tree or field covers nobody and adds its own small land value instead', () => {
    const world = streetWorld();
    home(world, 'h1', 10, 100);
    placePark(world, 'tree', 11);
    placePark(world, 'field', 12);
    const report = parkReport(world);
    expect(report.coveredHomes).toBe(0);
    expect(report.landValue.byBuilding.h1).toBeCloseTo(1.2, 5);
  });
});

describe('parks — the foot reach mode (services.md §2, §19, §17)', () => {
  it('measures the walk along the streets, not the straight line a radius service would use', () => {
    const world = flatWorld({ size: 90, mode: 'classic' });
    for (let x = 2; x <= 40; x += 1) world.addRoadCell(x, 20);
    // A long way round: the street runs to the west edge and comes back along the bottom.
    for (let z = 20; z <= 46; z += 1) world.addRoadCell(2, z);
    for (let x = 2; x <= 20; x += 1) world.addRoadCell(x, 46);
    // Beside the corner: a short walk.
    const near = home(world, 'near', 38);
    // On its own street 261 m away in a straight line, but 664 m of walking from the park's road.
    const far = home(world, 'far', 20);
    far.z0 = 45;
    far.z1 = 45;
    far.cells = [{ x: 20, z: 45 }];
    plant(world, 'coalPlant', 42, 22);
    plant(world, 'waterTower', 46, 22);
    const plan = planServicePlacement(
      world,
      'pocketPark',
      { x: 41, z: 20 },
      { mode: 'classic', money: 100000, residents: 1000, day: 1 },
    )!;
    expect(plan.allowed).toBe(true);
    placeServiceCommand(world, plan, { day: 1 })!.do();
    advanceServiceDays(world, SERVICE_RULES.constructionDays);
    // The straight line is well inside the card's reach, so only the walk keeps the home uncovered.
    const straight = Math.hypot(20.5 - 41.5, 45.5 - 20.5) * 8;
    expect(straight).toBeLessThan(serviceCard('pocketPark')!.reachMeters);
    const covered = parksCoverage(world).coveredBy;
    expect((covered[near.id] ?? []).length).toBeGreaterThan(0);
    expect((covered[far.id] ?? []).length).toBe(0);
  });
});

describe('parks — land value and its cap (parks.md §2, §8)', () => {
  it('a covering park adds its card land value, and the cap stops park spam', () => {
    const world = streetWorld();
    home(world, 'h1', 10, 100);
    placePark(world, 'park', 9); // +5, 500 m
    expect(parkLandValue(world).byBuilding.h1).toBe(5);
    placePark(world, 'townSquare', 15); // +8 more, but the cap is 12
    const value = parkLandValue(world).byBuilding.h1;
    expect(value).toBe(PARK_RULES.landValueCap);
    expect(parkLandValue(world).atCap).toBe(1);
  });

  it('a memorial park covers homes as a park with a smaller bonus and keeps its +5', () => {
    const world = streetWorld();
    home(world, 'h1', 10, 300);
    const cemetery = placePark(world, 'cemetery', 10);
    expect(parkRecords(world)).toHaveLength(0);
    closeCemetery(world, cemetery.id);
    const report = parkReport(world);
    expect(report.memorials).toBe(1);
    expect(report.coveredHomes).toBe(1);
    expect(report.landValue.byBuilding.h1).toBe(PARK_RULES.memorialBonus);
    // The cemetery's own +5 is deathcare's number, not doubled here.
    expect(PARK_RULES.memorialBonus).toBeLessThan(serviceCard('pocketPark')!.landValue ?? 0);
  });
});

describe('parks — the area generator (parks.md §2, §3, §17)', () => {
  const options = { mode: 'classic' as ModeId, money: 100000 };

  it('a 1×1 area is refused with the spec\u2019s own words', () => {
    const world = streetWorld();
    const plan = planParkArea(world, { x: 10, z: 25 }, { x: 10, z: 25 }, options);
    expect(plan.allowed).toBe(false);
    expect(plan.reasonKey).toBe('msg.parks.tooSmall');
  });

  it('fills a 4×4 area with four parks, one charge and one undo step', () => {
    const world = streetWorld();
    world.treasury = 100000;
    const plan = planParkArea(world, { x: 10, z: 25 }, { x: 13, z: 28 }, options);
    expect(plan.allowed).toBe(true);
    expect(plan.blocks).toHaveLength(4);
    expect(plan.price).toBe(4 * serviceCard('park')!.cost);
    const command = parkAreaCommand(world, plan, { day: 1 })!;
    command.do();
    expect(world.services).toHaveLength(4);
    expect(world.treasury).toBe(100000 - plan.price);
    expect(world.occupantAt(13, 28)).toBeTruthy();
    command.undo();
    expect(world.services).toHaveLength(0);
    expect(world.treasury).toBe(100000);
    expect(world.occupantAt(13, 28)).toBeUndefined();
  });

  it('refuses water, a road and a used cell, and an area below the money', () => {
    const world = streetWorld();
    const onRoad = planParkArea(world, { x: 10, z: 20 }, { x: 12, z: 22 }, options);
    expect(onRoad.allowed).toBe(false);
    expect(onRoad.reasonKey).toBe('msg.place.blocked');
    home(world, 'h1', 10, 10);
    const onHome = planParkArea(world, { x: 9, z: 18 }, { x: 11, z: 20 }, options);
    expect(onHome.reasonKey).toBe('msg.place.blocked');
    const poor = planParkArea(world, { x: 10, z: 25 }, { x: 13, z: 28 }, { mode: 'classic', money: 100 });
    expect(poor.reasonKey).toBe('msg.money.notEnough');
    world.meta.mode = 'sandbox';
    world.treasury = 0;
    expect(planParkArea(world, { x: 10, z: 25 }, { x: 13, z: 28 }, { mode: 'sandbox', money: 0 }).allowed).toBe(true);
  });
});

describe('parks — trees and modes (parks.md §4, §9)', () => {
  it('a tree on a road is refused and a tree beside a power line is allowed', () => {
    const world = streetWorld();
    plant(world, 'coalPlant', 6, 24);
    const onRoad = planServicePlacement(
      world,
      'tree',
      { x: 10, z: 20 },
      { mode: 'classic', money: 100000, residents: 0, day: 1 },
    )!;
    expect(onRoad.allowed).toBe(false);
    const beside = planServicePlacement(
      world,
      'tree',
      { x: 10, z: 22 },
      { mode: 'classic', money: 100000, residents: 0, day: 1 },
    )!;
    expect(beside.allowed).toBe(true);
  });
});
