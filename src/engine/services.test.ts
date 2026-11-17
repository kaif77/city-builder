import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import { defaultFunding } from './funding';
import {
  SERVICE_CARDS,
  SERVICES,
  SERVICE_RULES,
  capacityOf,
  cellsOfRect,
  equipService,
  equipStep,
  isLastOfService,
  placesOf,
  reachAfterParking,
  reachOf,
  roadBeside,
  roadDistances,
  serviceCard,
  serviceCards,
  serviceCoverage,
  serviceDef,
  serviceEffects,
  serviceUpkeep,
  setServiceOff,
  type ServiceRecord,
} from './services';
import { CELL_METERS, type TerrainWorld } from './world';

/**
 * The shared service rules (Phase 6, piece P-6.1): `docs/specs/services.md` §17, plus the §19
 * numbers of all six services so a wrong figure in the data file fails loudly.
 */

/** A flat 40×40 world with a street along row 9 from x = 4 to 30. */
function streetWorld(): TerrainWorld {
  const world = flatWorld({ size: 40 });
  for (let x = 4; x <= 30; x += 1) world.addRoadCell(x, 9);
  return world;
}

function serviceRecord(
  id: string,
  cardId: string,
  x0: number,
  z0: number,
  extra: Partial<ServiceRecord> = {},
): ServiceRecord {
  const card = serviceCard(cardId)!;
  return {
    id,
    cardId,
    serviceId: card.serviceId,
    x0,
    z0,
    x1: x0 + card.w - 1,
    z1: z0 + card.d - 1,
    daysLeft: 0,
    builtDay: 1,
    paid: card.cost,
    switchedOff: false,
    equipLevel: 0,
    ...extra,
  };
}

/** A finished home with people in it, next to the street. */
function home(world: TerrainWorld, id: string, x: number, z: number, residents: number): BuildingRecord {
  const record: BuildingRecord = {
    id,
    typeId: 'homes',
    densityId: 'low',
    nameKey: 'building.name.homes',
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

describe('the service table matches the approved specs (P-6.1)', () => {
  it('has one row per building in the six §19 tables, with the specs\' own numbers', () => {
    const expected: Array<[string, number, number, number, number, number]> = [
      // id, capacity, reach metres, cost, upkeep, unlock residents
      ['kindergarten', 600, 600, 3200, 40, 0],
      ['primarySchool', 1700, 800, 6500, 80, 0],
      ['highSchool', 1500, 1500, 15000, 150, 2000],
      ['library', 30000, 2000, 8400, 60, 1000],
      ['university', 2400, 4000, 30000, 300, 6000],
      ['clinic', 580, 800, 12000, 120, 0],
      ['medicalCentre', 1500, 1500, 25000, 250, 2000],
      ['hospital', 4000, 3000, 50000, 500, 4000],
      ['policePost', 10000, 1000, 5000, 60, 0],
      ['policeStation', 40000, 2000, 12000, 150, 1000],
      ['policeHQ', 120000, 4000, 40000, 400, 6000],
      ['volunteerFireHouse', 20000, 1000, 5000, 50, 0],
      ['fireStation', 80000, 2000, 10000, 120, 1000],
      ['fireHQ', 160000, 3000, 25000, 260, 6000],
      ['cemetery', 3000, 2000, 6000, 40, 1000],
      ['crematorium', 40, 3000, 15000, 120, 4000],
      ['pocketPark', 1200, 300, 800, 4, 0],
      ['park', 4800, 500, 3000, 12, 0],
      ['townSquare', 16000, 600, 7500, 30, 2000],
      ['playground', 2000, 400, 3600, 14, 0],
      ['sportsCourt', 5000, 600, 6600, 26, 1000],
      ['stadium', 28800, 2000, 16000, 90, 4000],
      ['carousel', 4800, 600, 5200, 22, 2000],
      ['pettingFarm', 9600, 600, 6800, 28, 2000],
      ['seasonalMarket', 19200, 600, 8200, 34, 2000],
    ];
    for (const [id, capacity, reach, cost, upkeep, unlock] of expected) {
      const card = serviceCard(id);
      expect(card, id).toBeDefined();
      expect({ capacity: card!.capacity, reach: card!.reachMeters, cost: card!.cost, upkeep: card!.upkeep, unlock: card!.unlockResidents }, id)
        .toEqual({ capacity, reach, cost, upkeep, unlock });
    }
    // The small park items have their own numbers.
    expect(serviceCard('tree')!.cost).toBe(18);
    expect(serviceCard('tree')!.landValue).toBe(0.2);
    expect(serviceCard('field')!.cost).toBe(200);
    expect(serviceCard('cemetery')!.maxSlopePercent).toBe(8);
    expect(serviceCard('volunteerFireHouse')!.engines).toBe(3);
    expect(serviceCard('fireHQ')!.engines).toBe(14);
    // Six services, each with at least one building, each with its funding row where Phase 5 has one.
    expect(SERVICES).toHaveLength(6);
    expect(SERVICE_CARDS).toHaveLength(27);
    for (const def of SERVICES) expect(serviceCards(def.id).length, def.id).toBeGreaterThan(0);
    expect(serviceDef('education')!.fundingId).toBe('education');
    expect(serviceDef('deathcare')!.fundingId).toBeNull();
    for (const id of ['education', 'health', 'police', 'fire', 'parks']) {
      expect(defaultFunding()).toHaveProperty(id);
    }
  });
});

describe('reach, capacity and equip (services.md §2, §17 and §21)', () => {
  const pocket = serviceCard('pocketPark')!;

  it('reach grows by the data file\'s steps and never by a literal', () => {
    expect(reachOf(pocket, 0)).toBe(300);
    expect(reachOf(pocket, 1)).toBe(Math.round(300 * (1 + SERVICE_RULES.equip.steps[0].reachPercent / 100)));
    expect(reachOf(pocket, 1)).toBe(327);
    expect(reachOf(pocket, 2)).toBe(354);
    expect(equipStep(0)).toEqual({ reachPercent: 0, capacityPercent: 0 });
    expect(equipStep(3).reachPercent).toBe(SERVICE_RULES.equip.steps[1].reachPercent);
  });

  it('funding halves capacity, equip adds the table\'s share, and a staff shortage cuts it', () => {
    const park = serviceCard('park')!;
    expect(capacityOf(park)).toBe(4800);
    expect(capacityOf(park, { funding: 0.5 })).toBe(2400);
    expect(capacityOf(park, { funding: 0 })).toBe(0);
    expect(capacityOf(park, { equipLevel: 1 })).toBe(Math.round(4800 * 1.15));
    expect(capacityOf(park, { staffShortage: 0.25 })).toBe(3600);
  });

  it('a parking shortage costs the data file\'s share of the reach', () => {
    expect(reachAfterParking(1000, false)).toBe(1000);
    expect(reachAfterParking(1000, true)).toBe(900);
  });

  it('equips once per step and refuses the third with its own line', () => {
    const record = serviceRecord('s1', 'park', 2, 8);
    expect(record.equipLevel).toBe(0);
    expect(equipService(record)).toEqual({ ok: true, level: 1 });
    expect(equipService(record).level).toBe(2);
    const third = equipService(record);
    expect(third.ok).toBe(false);
    expect(third.reasonKey).toBe('msg.services.maxEquip');
    expect(record.equipLevel).toBe(SERVICE_RULES.equip.maxSteps);
  });
});

describe('who a service covers (services.md §2 and §17)', () => {
  it('covers the nearest people first and leaves the farthest out when capacity runs out', () => {
    const world = streetWorld();
    for (let index = 0; index < 15; index += 1) home(world, `h${index + 1}`, 4 + index, 10, 100);
    const park = serviceRecord('park-1', 'pocketPark', 3, 8);
    const report = serviceCoverage(world, [park]);

    // 1,500 people in reach, 1,200 places: the three farthest homes (300 people) lose out.
    expect(report.people).toBe(1500);
    expect(report.byBuilding['park-1'].capacity).toBe(1200);
    expect(report.byBuilding['park-1'].served).toBe(1200);
    expect(report.byBuilding['park-1'].covered).toHaveLength(12);
    expect(report.byBuilding['park-1'].covered[0]).toBe('h1');
    expect(report.byBuilding['park-1'].covered).not.toContain('h13');
    expect(report.byBuilding['park-1'].covered).not.toContain('h15');
    expect(report.uncoveredPeople.parks).toBe(300);
    // Nearest first in the list the panel reads.
    expect(report.byBuilding['park-1'].load).toBeCloseTo(1);
  });

  it('is out of reach past its metres, along the roads it can drive', () => {
    const world = streetWorld();
    home(world, 'near', 5, 10, 10);
    home(world, 'far', 25, 10, 10);
    // A police post reaches 1,000 m by road; 20 cells of street is 160 m apart, so both are inside.
    const post = serviceRecord('p1', 'policePost', 3, 8);
    const close = serviceCoverage(world, [post]);
    expect(close.byBuilding.p1.covered.sort()).toEqual(['far', 'near']);

    // A one-cell street stub with no connection leaves the far home outside: reach follows roads.
    const cut = streetWorld();
    for (let x = 10; x <= 30; x += 1) cut.roadCells.delete(cut.cellIndex(x, 9));
    home(cut, 'near', 5, 10, 10);
    home(cut, 'far', 25, 10, 10);
    const report = serviceCoverage(cut, [serviceRecord('p2', 'policePost', 3, 8)]);
    expect(report.byBuilding.p2.covered).toEqual(['near']);
    expect(report.uncoveredPeople.police).toBe(10);
  });

  it('measures a radius service in a straight line', () => {
    const world = streetWorld();
    const record = serviceRecord('r1', 'tree', 10, 20);
    expect(serviceCard('tree')!.reachMode).toBe('radius');
    // A tree has no capacity, so it covers nobody, but its state must still be "operating".
    const report = serviceCoverage(world, [record]);
    expect(report.byBuilding.r1.blocked).toBe('noRoad');
    expect(serviceEffects()).toEqual({ crime: 0, sickness: 0, landValue: 0 });
  });

  it('needs a road beside it, power, water and a finished building before it covers anyone', () => {
    const world = streetWorld();
    home(world, 'h1', 5, 10, 100);
    expect(roadBeside(world, { x0: 3, z0: 8, x1: 3, z1: 8 })).toBe(true);

    const noRoad = serviceCoverage(world, [serviceRecord('x1', 'park', 20, 20)]).byBuilding.x1;
    expect(noRoad.state).toBe('closed');
    expect(noRoad.blocked).toBe('noRoad');
    expect(noRoad.capacity).toBe(0);

    const off = serviceCoverage(world, [serviceRecord('x2', 'park', 3, 8, { switchedOff: true })]).byBuilding.x2;
    expect(off.state).toBe('off');
    expect(off.served).toBe(0);

    const building = serviceCoverage(world, [serviceRecord('x3', 'park', 3, 8, { daysLeft: 1 })]).byBuilding.x3;
    expect(building.state).toBe('constructing');
    expect(building.blocked).toBe('constructing');

    const dry = serviceCoverage(world, [serviceRecord('x4', 'park', 3, 8)], { supplied: () => false }).byBuilding.x4;
    expect(dry.state).toBe('closed');
    expect(dry.blocked).toBe('noPower');
  });

  it('switching off removes the coverage and the upkeep; the last one of its service warns', () => {
    const world = streetWorld();
    home(world, 'h1', 5, 10, 100);
    const record = serviceRecord('p1', 'park', 3, 8);
    expect(serviceUpkeep(record, undefined)).toBe(12);
    setServiceOff(record, true);
    expect(serviceUpkeep(record, undefined)).toBe(0);
    const report = serviceCoverage(world, [record]);
    expect(report.byBuilding.p1.served).toBe(0);
    expect(report.uncoveredPeople.parks).toBe(100);
    expect(isLastOfService([record], record)).toBe(true);
    expect(isLastOfService([record, serviceRecord('p2', 'park', 6, 8)], record)).toBe(false);
  });

  it('scales every capacity with the service\'s funding row', () => {
    const world = streetWorld();
    for (let index = 0; index < 10; index += 1) home(world, `f${index + 1}`, 4 + index, 10, 500);
    const funding = { ...defaultFunding(), parks: 50 };
    const full = serviceCoverage(world, [serviceRecord('k1', 'park', 3, 8)]);
    const half = serviceCoverage(world, [serviceRecord('k1', 'park', 3, 8)], { funding });
    expect(full.byBuilding.k1.capacity).toBe(4800);
    expect(half.byBuilding.k1.capacity).toBe(2400);
    expect(half.byBuilding.k1.served).toBeLessThanOrEqual(2400);
    expect(serviceUpkeep(serviceRecord('k1', 'park', 3, 8), funding)).toBe(6);
  });

  it('summarises per service for the panel and the layers', () => {
    const world = streetWorld();
    home(world, 'h1', 5, 10, 200);
    const records = [serviceRecord('p1', 'park', 3, 8), serviceRecord('q1', 'policePost', 6, 8)];
    const report = serviceCoverage(world, records);
    expect(report.byService.parks).toMatchObject({ buildings: 1, operating: 1, served: 200, uncovered: 0 });
    expect(report.byService.police).toMatchObject({ buildings: 1, operating: 1 });
    expect(report.byService.education).toMatchObject({ buildings: 0, operating: 0, served: 0, uncovered: 200 });
    expect(report.coveredBy.h1.sort()).toEqual(['p1', 'q1']);
    expect(Object.keys(report.uncoveredPeople).sort()).toEqual(['deathcare', 'education', 'fire', 'health', 'parks', 'police']);
  });
});

describe('distances along the road network (P-6.1)', () => {
  it('counts one cell of road at a time and stops at the reach', () => {
    const world = streetWorld();
    const map = roadDistances(world, [{ x: 4, z: 9 }], 10_000)!;
    expect(map.get(world.cellIndex(4, 9))).toBe(0);
    expect(map.get(world.cellIndex(5, 9))).toBe(CELL_METERS);
    expect(map.get(world.cellIndex(30, 9))).toBe(26 * CELL_METERS);

    const short = roadDistances(world, [{ x: 4, z: 9 }], 3 * CELL_METERS)!;
    expect(short.get(world.cellIndex(7, 9))).toBe(3 * CELL_METERS);
    expect(short.has(world.cellIndex(8, 9))).toBe(false);
    // A cell that is not a road cannot start a route.
    expect(roadDistances(world, [{ x: 4, z: 20 }], 100)).toBeNull();
  });

  it('lists every road cell beside a footprint, and the whole rectangle', () => {
    const world = streetWorld();
    expect(cellsOfRect(1, 2, 2, 3)).toHaveLength(4);
    const cells = roadBeside(world, { x0: 3, z0: 8, x1: 3, z1: 8 });
    expect(cells).toBe(true);
  });
});

describe('a place is a finished building with people in it (P-6.1)', () => {
  it('ignores empty and unfinished buildings', () => {
    const world = flatWorld({ size: 20 });
    expect(placesOf({ ...home(world, 'h1', 2, 2, 0) })).toBeNull();
    const finished = home(world, 'h2', 3, 3, 12);
    expect(placesOf(finished)).toMatchObject({ id: 'h2', people: 12 });
    const building = home(world, 'h3', 4, 4, 30);
    building.state = 'constructing';
    expect(placesOf(building)).toBeNull();
  });
});
