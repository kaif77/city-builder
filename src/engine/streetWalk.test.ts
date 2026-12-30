import { describe, expect, it } from 'vitest';
import { buildSpeedCity } from '../test/speedCity';
import { flatWorld } from '../test/worlds';
import { layStreets } from '../test/perfCity';
import { streetCellsOf } from './access';
import { cityCoverage, serviceCoverage, serviceSupplyCheck } from './services';
import { frontageOf, placesReached, streetWalk } from './streetWalk';
import type { TerrainWorld } from './world';

function streets(): TerrainWorld {
  const world = flatWorld({ size: 64, mode: 'classic' });
  layStreets(world, 8);
  return world;
}

describe('one shared walk of the streets', () => {
  it('gives the shortest way along the streets, nearest first, and stops at the limit', () => {
    const world = streets();
    const start = world.cellFromIndex([...world.roadCells][0]);
    const walk = streetWalk(world, [start], 200);
    expect(walk.metres[0]).toBe(0);
    for (let i = 1; i < walk.cells.length; i += 1) {
      expect(walk.metres[i]).toBeGreaterThanOrEqual(walk.metres[i - 1]);
      expect(walk.metres[i]).toBeLessThanOrEqual(200);
    }
    // A street tile is never nearer than the straight way there.
    walk.cells.forEach((cell, i) => {
      const at = world.cellFromIndex(cell);
      expect(walk.metres[i]).toBeGreaterThanOrEqual((Math.abs(at.x - start.x) + Math.abs(at.z - start.z)) * world.cellMeters - 1e-9);
    });
  });

  it('is walked once and shared, and again after a street tile is taken, wrecked or repaired', () => {
    const world = streets();
    const cells = [...world.roadCells];
    const start = [world.cellFromIndex(cells[0])];
    const first = streetWalk(world, start, 300);
    expect(streetWalk(world, start, 300)).toBe(first);
    expect(streetWalk(world, start, 310)).not.toBe(first);

    const next = first.cells[1];
    world.wreckedCells.add(next);
    const wrecked = streetWalk(world, start, 300);
    expect(wrecked).not.toBe(first);
    expect([...wrecked.cells]).not.toContain(next);
    world.wreckedCells.delete(next);
    expect([...streetWalk(world, start, 300).cells]).toEqual([...first.cells]);

    world.roadCells.delete(next);
    expect([...streetWalk(world, start, 300).cells]).not.toContain(next);
  });

  it('counts a change of the streets, not a tile that was already there', () => {
    const world = streets();
    const before = world.roadCells.version;
    world.roadCells.add([...world.roadCells][0]);
    expect(world.roadCells.version).toBe(before);
    world.roadCells.add(world.cellIndex(1, 1));
    expect(world.roadCells.version).toBeGreaterThan(before);
  });

  it('finds each place once, at its nearest door', () => {
    const world = streets();
    const start = world.cellFromIndex([...world.roadCells][0]);
    const walk = streetWalk(world, [start], 400);
    const front = frontageOf(world, [[walk.cells[5], walk.cells[1]], [], [walk.cells[3]]]);
    expect(placesReached(walk, front, 10, 400)).toEqual([
      { place: 0, metres: walk.metres[1] + 10 },
      { place: 2, metres: walk.metres[3] + 10 },
    ]);
    expect(placesReached(walk, front, 10, 5)).toEqual([]);
  });
});

describe('the shared coverage of the city', () => {
  const fresh = (world: TerrainWorld) =>
    serviceCoverage(world, world.services, { funding: world.economy.funding, supply: serviceSupplyCheck(world) });
  const same = (world: TerrainWorld) => expect(cityCoverage(world)).toEqual(fresh(world));

  it('is worked out once, and again for everything it reads', () => {
    const world = buildSpeedCity(2500, 'mixed', 128);
    const first = cityCoverage(world);
    same(world);
    expect(cityCoverage(world)).toBe(first);

    const changes: Array<[string, () => void]> = [
      ['somebody moves out', () => { world.buildings.find((item) => item.residents > 3)!.residents -= 1; }],
      ['a building is left', () => { world.buildings.find((item) => item.state === 'built')!.state = 'abandoned'; }],
      ['pupils move up', () => { world.education.find((item) => item.at[0] > 0)!.at[0] -= 1; }],
      ['a service is switched off', () => { world.services[0].switchedOff = true; }],
      ['a service is extended', () => { world.services[1].equipLevel = 1; }],
      ['a service is being built', () => { world.services[2].daysLeft = 1; }],
      ['less money for a service', () => { for (const id of Object.keys(world.economy.funding)) world.economy.funding[id] = 50; }],
      ['a park policy', () => { world.economy.policies.city.push('petFriendlyParks'); world.economy.policies.active.push('petFriendlyParks'); }],
      ['a street is wrecked', () => { world.wreckedCells.add(streetCellsOf(world, world.services[1]).map((c) => world.cellIndex(c.x, c.z))[0]); }],
      ['a service is taken away', () => { world.services = world.services.slice(0, -1); }],
      ['a building is taken away', () => { world.buildings = world.buildings.slice(1); }],
    ];
    let last = first;
    for (const [name, change] of changes) {
      change();
      const now = cityCoverage(world);
      expect(now, name).not.toBe(last);
      expect(now, name).toEqual(fresh(world));
      last = now;
    }
  });
});
