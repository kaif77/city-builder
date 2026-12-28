import { describe, expect, it } from 'vitest';
import { budgetLines, type BudgetLineId } from './budgetLines';
import { budgetOverview, setFunding } from './budget';
import type { BuildingRecord } from './buildings';
import { flatWorld } from '../test/worlds';
import type { TerrainWorld } from './world';

/** Owner request 2026-12-28: the budget says how many, and which, stand behind every total. */

function building(world: TerrainWorld, id: string, typeId: string, x: number, people: number, state: BuildingRecord['state'] = 'built') {
  const home = typeId === 'homes';
  world.buildings.push({
    id, typeId, densityId: 'low', nameKey: `building.name.${typeId}`, form: 'house', zoneValue: 0, x0: x, z0: 4, x1: x, z1: 4,
    cells: [{ x, z: 4 }], floors: 1, level: 1, state, builtDay: 1, daysLeft: 0, moveInLeft: 0, capacity: 6, residents: home ? people : 0,
    jobs: home ? 0 : people, placedBy: 'player', cardId: null, variant: 0, front: 'S', paid: 0, placedDay: 0, noSewageDays: 0,
  } as unknown as BuildingRecord);
  world.touchBuildings();
}

function plant(world: TerrainWorld, id: string, cardId: string, x: number, state: 'running' | 'waitingRoad' | 'constructing') {
  world.utilities.push({
    id, cardId, categoryId: cardId === 'waterTower' ? 'water' : 'power', nameKey: `utility.name.${cardId}`, x0: x, z0: 8, x1: x + 1, z1: 9,
    cells: [{ x, z: 8 }], state, daysLeft: 0, builtDay: 1, paid: 0,
  } as never);
}

function town(): TerrainWorld {
  const world = flatWorld({ size: 32, mode: 'classic' });
  world.meta.difficulty = 'casual';
  building(world, 'h1', 'homes', 2, 6);
  building(world, 'h2', 'homes', 4, 4);
  building(world, 'h3', 'homes', 6, 0);
  building(world, 'h4', 'homes', 8, 0, 'constructing');
  building(world, 'h5', 'homes', 10, 0, 'abandoned');
  building(world, 's1', 'shops', 12, 7);
  world.population = 10;
  plant(world, 'u1', 'windTurbine', 2, 'running');
  plant(world, 'u2', 'windTurbine', 6, 'running');
  plant(world, 'u3', 'waterTower', 10, 'running');
  plant(world, 'u4', 'windTurbine', 14, 'waitingRoad');
  for (let x = 1; x < 9; x += 1) world.addRoadCell(x, 6);
  world.services.push(
    { id: 'p1', cardId: 'policeStation', serviceId: 'police', x0: 20, z0: 4, x1: 22, z1: 6, daysLeft: 0, builtDay: 1, paid: 0, switchedOff: false, equipLevel: 0 },
    { id: 'p2', cardId: 'policeStation', serviceId: 'police', x0: 24, z0: 4, x1: 26, z1: 6, daysLeft: 0, builtDay: 1, paid: 0, switchedOff: true, equipLevel: 0 },
  );
  return world;
}

const sum = (world: TerrainWorld, id: BudgetLineId) => budgetLines(world)[id].groups.reduce((total, group) => total + group.amount, 0);

describe('what stands behind a budget line', () => {
  it('always adds up to the line, at full funding and at half', () => {
    const world = town();
    for (const level of [100, 50]) {
      for (const id of ['utilities', 'roads', 'police']) setFunding(world, id, level);
      const overview = budgetOverview(world);
      for (const zone of ['homes', 'shops', 'offices', 'industry'] as const) expect(sum(world, zone)).toBeCloseTo(overview.income.byZone[zone], 1);
      for (const id of ['buildings', 'utilities', 'roads', 'services', 'policies', 'loans'] as const) {
        expect(sum(world, id), id).toBeCloseTo(overview.expenses[id], 1);
      }
    }
  });

  it('counts homes and people, and keeps the ones that pay nothing apart, with the reason', () => {
    const { homes, shops } = budgetLines(town());
    expect(homes).toMatchObject({ count: 5, people: 10 });
    expect(homes.groups[0]).toMatchObject({ count: 2, note: null });
    expect(homes.groups.slice(1).map((group) => [group.note, group.count, group.amount]).sort()).toEqual([
      ['abandoned', 1, 0], ['building', 1, 0], ['empty', 1, 0],
    ]);
    expect(shops).toMatchObject({ count: 1, people: 7 });
  });

  it('lists plants biggest cost first, and an idle one at nothing', () => {
    const { utilities } = budgetLines(town());
    expect(utilities.count).toBe(4);
    expect(utilities.groups.map((group) => [group.nameKey, group.count, group.amount, group.note])).toEqual([
      ['utility.name.windTurbine', 2, 50, null],
      ['utility.name.waterTower', 1, 20, null],
      ['utility.name.windTurbine', 1, 0, 'waitingRoad'],
    ]);
    expect(utilities.groups[0].spots.map((spot) => spot.id)).toEqual(['u1', 'u2']);
    expect(utilities.groups[0].spots[0].cells).toHaveLength(4);
  });

  it('counts road tiles, not pieces, and names a service that is switched off', () => {
    const { roads, services } = budgetLines(town());
    expect(roads.groups.reduce((total, group) => total + group.count, 0)).toBe(roads.count);
    expect(services.count).toBe(2);
    expect(services.groups.map((group) => group.note)).toEqual([null, 'off']);
  });

  it('is empty for a new city, so its lines stay plain', () => {
    const lines = budgetLines(flatWorld({ size: 16, mode: 'classic' }));
    expect(Object.values(lines).every((line) => line.groups.length === 0)).toBe(true);
  });
});
