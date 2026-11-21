import { beforeEach, describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import type { TerrainWorld } from './world';
import { pollutionGrids } from './utilities';
import { resetTrafficCache, trafficReport } from './traffic';
import { resetTransitReport } from './transit';

/**
 * P-11.5: a jammed street is louder and dirtier than an empty one. The traffic solve leaves its
 * congestion factors in `congestionState`, and the pollution pass reads that stamp to add the busy
 * street's noise and exhaust (`traffic.json` → noise / exhaust).
 */

function street(world: TerrainWorld, fromX: number, toX: number, z: number): void {
  for (let x = fromX; x <= toX; x += 1) world.addRoadCell(x, z);
}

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

function workplace(world: TerrainWorld, id: string, x: number, z: number, jobs: number): BuildingRecord {
  const record = home(world, id, x, z, 0);
  record.typeId = 'shops';
  record.capacity = jobs;
  record.jobs = jobs;
  return record;
}

/** One street with a lot of commuters at one end and the jobs at the other: it jams. */
function jammedCity(): TerrainWorld {
  const world = flatWorld({ size: 40 });
  street(world, 2, 34, 6);
  for (let index = 0; index < 40; index += 1) home(world, `h${index}`, 2, 5, 100);
  workplace(world, 'shop', 34, 5, 4000);
  return world;
}

function sum(grid: Float32Array): number {
  let total = 0;
  for (let index = 0; index < grid.length; index += 1) total += grid[index];
  return Math.round(total * 1000) / 1000;
}

beforeEach(() => {
  resetTrafficCache();
  resetTransitReport();
});

describe('a jammed street raises noise and smog (P-11.5)', () => {
  it('adds noise and exhaust once the traffic model reports busy cells', () => {
    const world = jammedCity();
    const before = pollutionGrids(world);
    const noiseBefore = sum(before.noise);
    const airBefore = sum(before.air);

    const report = trafficReport(world);
    expect(report.roadCells).toBeGreaterThan(0);
    expect(report.busyCells).toBeGreaterThan(0);
    expect(report.jammedCells).toBeGreaterThan(0);

    const after = pollutionGrids(world);
    expect(sum(after.noise)).toBeGreaterThan(noiseBefore);
    expect(sum(after.air)).toBeGreaterThan(airBefore);
  });

  it('keeps the noise term off a street with no traffic', () => {
    const world = flatWorld({ size: 20 });
    street(world, 2, 16, 6);
    const before = pollutionGrids(world);
    const noiseBefore = sum(before.noise);
    // Nothing is employed, so no car trips: the solve publishes free flow everywhere.
    const report = trafficReport(world);
    expect(report.busyCells).toBe(0);
    const after = pollutionGrids(world);
    expect(sum(after.noise)).toBe(noiseBefore);
  });
});
