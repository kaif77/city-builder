import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { streetCellsOf } from './access';
import { placeServiceCommand, planServicePlacement, cityCoverage } from './services';
import { placeUtilityCommand, planUtilityPlacement, solveUtilities } from './utilities';
import type { BuildingRecord } from './buildings';
import { ZONE_RULES } from './zones';

const RICH = { mode: 'classic' as const, money: 1_000_000, residents: 100_000, day: 1 };

/** A street along z = 10, a plant, a tower and a clinic on it, and one house `row` tiles behind. */
function town(row: number, width: number, placedBy: 'growth' | 'player' = 'growth') {
  const world = flatWorld({ size: 64 });
  world.treasury = 1_000_000;
  for (let x = 2; x <= 60; x += 1) world.addRoadCell(x, 10);
  for (const [card, x] of [['coalPlant', 3], ['waterTower', 8]] as const) {
    placeUtilityCommand(world, planUtilityPlacement(world, card, { x, z: 11 }, RICH)!, { day: 1 })!.do();
  }
  for (const plant of world.utilities) Object.assign(plant, { state: 'running', daysLeft: 0 });
  placeServiceCommand(world, planServicePlacement(world, 'clinic', { x: 30, z: 11 }, RICH)!, { day: 1 })!.do();
  world.services[0].daysLeft = 0;
  const z = 10 - row;
  const cells = Array.from({ length: width }, (_, i) => ({ x: 45 + i, z }));
  const house: BuildingRecord = {
    id: 'b1', typeId: 'homes', densityId: 'low', nameKey: 'building.name.house', form: 'house', zoneValue: 16,
    x0: 45, z0: z, x1: 45 + width - 1, z1: z, cells, floors: 1, level: 1, state: 'built', builtDay: 1, daysLeft: 0,
    moveInLeft: 0, capacity: 5, residents: 4, jobs: 0, placedBy, cardId: null, variant: 0, front: 'S', paid: 0, placedDay: 0, noSewageDays: 0,
  };
  world.buildings.push(house);
  for (const cell of cells) world.addBuildingCell(cell.x, cell.z, house.nameKey, house.id);
  world.touchBuildings();
  return { world, house };
}

describe('which street a building uses (zoning.md §2)', () => {
  it.each([1, 2, 3, 4])('a grown house in row %i has power, water and a clinic', (row) => {
    const { world, house } = town(row, 1);
    const supply = solveUtilities(world).byBuilding[house.id];
    expect(supply).toMatchObject({ power: true, water: true });
    expect(cityCoverage(world).coveredBy[house.id]).toHaveLength(1);
  });

  it.each([1, 2, 3, 4])('a house %i tiles wide is covered, whatever tile its middle falls on', (width) => {
    const { world, house } = town(1, width);
    expect(cityCoverage(world).coveredBy[house.id]).toHaveLength(1);
  });

  it('stops past the zone depth, and one tile out for something the player placed', () => {
    const far = town(ZONE_RULES.maxDepthCells + 1, 1);
    expect(streetCellsOf(far.world, far.house)).toEqual([]);
    expect(solveUtilities(far.world).byBuilding[far.house.id].power).toBe(false);
    const placed = town(2, 1, 'player');
    expect(streetCellsOf(placed.world, placed.house)).toEqual([]);
    expect(solveUtilities(placed.world).byBuilding[placed.house.id].power).toBe(false);
  });

  it('takes the nearest street only, every tile of it along the footprint', () => {
    const { world, house } = town(2, 3);
    for (let x = 40; x <= 50; x += 1) world.addRoadCell(x, 6);
    const cells = streetCellsOf(world, house);
    expect(new Set(cells.map((cell) => cell.z))).toEqual(new Set([6, 10]));
    world.addRoadCell(45, 7);
    expect(streetCellsOf(world, house)).toEqual([{ x: 45, z: 7 }]);
  });
});
