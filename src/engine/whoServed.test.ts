import { describe, expect, it } from 'vitest';
import en from '../i18n/locales/en.json';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import { placeArea } from './placeArea';
import { cellsOfRect, cityCoverage, serviceCard, serviceCoverage, type ServiceRecord } from './services';
import type { UtilityRecord } from './utilities';
import { placingReasons, serviceReach, serviceReasons } from './whoServed';
import { CELL_METERS, type TerrainWorld } from './world';

/** A street along row 9, homes above it, power and water from circles that cover everything. */
function town(size = 60, supplied = true): TerrainWorld {
  const world = flatWorld({ size });
  for (let x = 2; x < size - 2; x += 1) world.addRoadCell(x, 9);
  if (supplied) for (const id of ['u1', 'u2']) {
    const power = id === 'u1';
    world.utilities.push({
      id, cardId: power ? 'gasPlant' : 'waterworks', categoryId: power ? 'power' : 'water', nameKey: 'x', x0: 30, z0: 10, x1: 30, z1: 10, cells: [{ x: 30, z: 10 }],
      state: 'running', daysLeft: 0, builtDay: 1, paid: 0, stored: 0,
    } as UtilityRecord);
  }
  world.touchUtilities();
  return world;
}

function home(world: TerrainWorld, x: number, people: number, pupils = [0, 0, 0, 0], z = 8): BuildingRecord {
  const id = `b${world.buildings.length + 1}`;
  const record = {
    id, typeId: 'homes', nameKey: 'x', x0: x, z0: z, x1: x, z1: z, cells: [{ x, z }], state: 'built', residents: people, jobs: 0, capacity: people, placedBy: 'player',
  } as unknown as BuildingRecord;
  world.buildings = [...world.buildings, record];
  world.education = [...world.education, { buildingId: id, at: pupils, graduated: 0 } as never];
  world.population += people;
  world.touchBuildings();
  return record;
}

function build(world: TerrainWorld, cardId: string, x: number, change: Partial<ServiceRecord> = {}, z = 10): ServiceRecord {
  const card = serviceCard(cardId)!;
  const record: ServiceRecord = {
    id: `s${world.services.length + 1}`, cardId, serviceId: card.serviceId, x0: x, z0: z, x1: x + card.w - 1, z1: z + card.d - 1,
    daysLeft: 0, builtDay: 1, paid: 0, switchedOff: false, equipLevel: 0, ...change,
  };
  world.services = [...world.services, record];
  world.touchServices();
  return record;
}

const spot = (cardId: string, x: number, z = 10) => {
  const card = serviceCard(cardId)!;
  return { x0: x, z0: z, x1: x + card.w - 1, z1: z + card.d - 1 };
};
const hover = (world: TerrainWorld, cardId: string, x: number, z = 10) => {
  const card = serviceCard(cardId)!;
  const at = spot(cardId, x, z);
  return placingReasons(world, card, at, serviceReach(world, card, at));
};
const after = (world: TerrainWorld, record: ServiceRecord) => serviceReasons(world, record, cityCoverage(world).byBuilding[record.id]);
const keys = (lines: Array<{ key: string }>) => lines.map((line) => line.key.replace('service.why.', ''));

describe('who a service building would cover, before it is placed', () => {
  it('counts the people without cover, and the homes that have some already', () => {
    const world = town();
    home(world, 10, 40);
    home(world, 12, 30);
    expect(serviceReach(world, serviceCard('clinic')!, spot('clinic', 14))).toMatchObject({ unit: 'people', inReach: 70, without: 70, gain: 70 });
    expect(hover(world, 'clinic', 14)).toEqual([{ key: 'service.why.gain.people', vars: { gain: 70 } }]);

    build(world, 'clinic', 14);
    home(world, 16, 5000);
    const second = serviceReach(world, serviceCard('clinic')!, spot('clinic', 20));
    expect(second.inReach).toBe(5070);
    expect(second.without).toBe(5000);
    expect(second.hadHomes.map((item) => item.x0).sort()).toEqual([10, 12]);
  });

  it('counts pupils of its own level for a school, not people', () => {
    const world = town();
    home(world, 10, 400, [9, 25, 3, 0]);
    expect(serviceReach(world, serviceCard('primarySchool')!, spot('primarySchool', 14))).toMatchObject({ unit: 'pupils', inReach: 25, gain: 25 });
    expect(serviceReach(world, serviceCard('highSchool')!, spot('highSchool', 14))).toMatchObject({ inReach: 3 });
    expect(keys(hover(world, 'primarySchool', 14))).toEqual(['gain.pupils']);
  });

  it('is what the building then really covers', () => {
    for (const cardId of ['clinic', 'primarySchool', 'policeStation', 'pocketPark', 'cemetery']) {
      const world = town();
      for (let i = 0; i < 12; i += 1) home(world, 4 + i * 4, 60 + i * 35, [i, 40 + i * 9, 2, 0]);
      const reach = serviceReach(world, serviceCard(cardId)!, spot(cardId, 20));
      const record = build(world, cardId, 20);
      const covered = serviceCoverage(world, world.services).byBuilding[record.id];
      expect(covered.served, cardId).toBe(reach.gain);
      expect(new Set(covered.covered), cardId).toEqual(new Set(reach.newHomes.map((item) => item.id)));
    }
  });

  it('says when it is too small for everybody', () => {
    const world = town();
    const card = serviceCard('primarySchool')!;
    home(world, 10, 2000, [0, card.capacity - 100, 0, 0]);
    home(world, 16, 900, [0, 400, 0, 0]);
    const lines = hover(world, 'primarySchool', 11);
    expect(lines).toEqual([{ key: 'service.why.room.pupils', vars: { gain: card.capacity - 100, without: card.capacity + 300 } }]);
  });

  it('names each reason for covering nobody', () => {
    const empty = town();
    expect(keys(hover(empty, 'clinic', 14))).toEqual(['none.people']);

    const noPupils = town();
    home(noPupils, 10, 100, [0, 0, 0, 0]);
    expect(keys(hover(noPupils, 'highSchool', 14))).toEqual(['none.pupils']);

    const done = town();
    home(done, 10, 100);
    build(done, 'clinic', 14);
    expect(keys(hover(done, 'clinic', 18))).toEqual(['already.people']);

    const tight = town();
    home(tight, 10, 99_999);
    expect(keys(hover(tight, 'clinic', 14))).toEqual(['noRoom.people']);

    const far = town(400);
    home(far, 380, 100);
    expect(keys(hover(far, 'pocketPark', 25))).toEqual(['nobodyNear.people']);

    const broke = town();
    home(broke, 10, 100);
    broke.economy.funding.health = 0;
    expect(hover(broke, 'clinic', 14)[0]).toMatchObject({ key: 'service.why.noFunding', fix: 'funding' });
  });

  it('knows a missing street from a way that is too long', () => {
    const world = town(200);
    const reach = serviceCard('kindergarten')!.reachMeters / CELL_METERS;
    // A second street next to the first, joined to it only at the far end.
    for (let x = 2; x < 198; x += 1) world.addRoadCell(x, 20);
    home(world, 5, 100, [30, 0, 0, 0], 19);
    expect(reach).toBeLessThan(200);
    expect(hover(world, 'kindergarten', 5)[0]).toMatchObject({ key: 'service.why.notJoined', fix: 'road' });
    for (let z = 10; z < 20; z += 1) world.addRoadCell(197, z);
    expect(keys(hover(world, 'kindergarten', 5))[0]).toBe('tooFar');
  });

  it('leaves the missing road to the label that says it already', () => {
    const world = town();
    home(world, 10, 100);
    expect(hover(world, 'clinic', 14, 30)).toEqual([]);
  });

  it('adds that it will wait for power, then for water', () => {
    const world = town(60, false);
    home(world, 10, 100);
    expect(hover(world, 'clinic', 14)[1]).toMatchObject({ key: 'service.why.waitsPower', fix: 'power' });
    world.utilities.push({ id: 'u9', cardId: 'gasPlant', categoryId: 'power', nameKey: 'x', x0: 30, z0: 10, x1: 30, z1: 10, cells: [{ x: 30, z: 10 }], state: 'running', daysLeft: 0, builtDay: 1, paid: 0, stored: 0 } as UtilityRecord);
    world.touchUtilities();
    expect(hover(world, 'clinic', 14)[1]).toMatchObject({ key: 'service.why.waitsWater', fix: 'water' });
  });

  it('hands the homes to the map, and changes nothing in the city', () => {
    const world = town();
    home(world, 10, 100);
    const at = spot('clinic', 14);
    const before = cityCoverage(world);
    const area = placeArea(world, { tool: 'service', tiles: cellsOfRect(at.x0, at.z0, at.x1, at.z1), allowed: true, service: { cardId: 'clinic' } } as never)!;
    expect(area.areas.find((item) => item.kind === 'gain')!.tiles).toEqual([{ x: 10, z: 8 }]);
    expect(area.areas.find((item) => item.kind === 'had')!.tiles).toEqual([]);
    expect(area.served![0].key).toBe('service.why.gain.people');
    expect(cityCoverage(world)).toBe(before);
    expect(world.services).toEqual([]);
  });
});

describe('why a building that stands covers nobody', () => {
  it('names what stops it, with the button that mends it', () => {
    const world = town();
    home(world, 10, 100);
    expect(after(world, build(world, 'clinic', 14, { daysLeft: 1.4 }))).toEqual([{ key: 'service.why.building', vars: { days: 2 } }]);
    expect(keys(after(world, build(world, 'clinic', 18, { daysLeft: 0.4 })))).toEqual(['buildingSoon']);
    expect(keys(after(world, build(world, 'clinic', 22, { switchedOff: true })))).toEqual(['off']);
    expect(after(world, build(world, 'clinic', 26, {}, 30))).toEqual([{ key: 'service.why.noRoad', fix: 'road' }]);

    const dark = town(60, false);
    expect(after(dark, build(dark, 'clinic', 14))).toEqual([{ key: 'service.why.noPower', fix: 'power' }]);
  });

  it('says nothing about a building that covers everybody in reach', () => {
    const world = town();
    home(world, 10, 100);
    expect(after(world, build(world, 'clinic', 14))).toEqual([]);
  });

  it('says how many miss out when it is full, and what low funding does', () => {
    const world = town();
    home(world, 13, 100);
    home(world, 20, 99_999);
    const clinic = build(world, 'clinic', 14);
    expect(after(world, clinic)).toEqual([{ key: 'service.why.full.people', vars: { without: 99_999 } }]);
    world.economy.funding.health = 50;
    expect(after(world, clinic)[1]).toEqual({ key: 'service.why.lowFunding', vars: { percent: 50 }, fix: 'funding' });
  });

  it('says that the homes went to a nearer one', () => {
    const world = town();
    home(world, 13, 100);
    build(world, 'clinic', 14);
    expect(keys(after(world, build(world, 'clinic', 40)))).toEqual(['already.people']);
  });

  it('has its own words for every reason', () => {
    const text = en.service.why as Record<string, unknown>;
    const source = ['none', 'already', 'nobodyNear', 'noRoom', 'full', 'gain', 'room'];
    for (const name of source) expect(Object.keys(text[name] as object).sort()).toEqual(['people', 'pupils']);
    for (const fix of ['road', 'power', 'water', 'funding']) expect(en.service.fix[fix as 'road']).toBeTruthy();
  });
});
