import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { endsInWater, planRoadShape } from './roads';

const RULES = { mode: 'sandbox' as const, money: null, residents: 99999, day: 1, shape: 'straight' as const, snapAngle: false };
/** A river five tiles wide along the south side, rows 14 to 18. */
const river = () => {
  const water = [];
  for (let z = 14; z <= 18; z += 1) for (let x = 0; x < 40; x += 1) water.push({ x, z });
  return flatWorld({ size: 40, mode: 'sandbox', water });
};

describe('a street beside the river stays on the bank (59)', () => {
  it('a drag that ends one or two tiles into the water stops on the bank, straight', () => {
    const world = river();
    for (const z of [14, 15]) {
      const plan = planRoadShape(world, 'street', { x: 6, z: 13 }, { x: 20, z }, RULES);
      expect(plan.allowed).toBe(true);
      expect(plan.structure ?? null).toBeNull();
      expect(plan.tiles.every((tile) => tile.z === 13)).toBe(true);
    }
  });

  it('a bridge right across still works, and one that stops far out says that it ends in the water', () => {
    const world = river();
    const across = planRoadShape(world, 'street', { x: 6, z: 10 }, { x: 6, z: 22 }, RULES);
    expect(across).toMatchObject({ allowed: true, structure: 'bridge' });
    expect(endsInWater(world, across, { x: 6, z: 10 }, { x: 6, z: 22 })).toBe(false);
    const half = planRoadShape(world, 'street', { x: 6, z: 10 }, { x: 6, z: 16 }, RULES);
    expect(half).toMatchObject({ allowed: true, structure: 'bridge' });
    expect(endsInWater(world, half, { x: 6, z: 10 }, { x: 6, z: 16 })).toBe(true);
  });
});

const startPlaced = (world: ReturnType<typeof flatWorld>, x: number) => world.addBuildingCell(x, 15, 'building.name.homes', `home-${x}`);

describe('a wide road finds the line that fits (98)', () => {
  const town = () => {
    const world = flatWorld({ size: 40, mode: 'sandbox' });
    for (let x = 4; x <= 34; x += 1) {
      world.addRoadCell(x, 8);
      world.addRoadCell(x, 24);
    }
    // One tile of a home stands in the way of the line as drawn.
    startPlaced(world, 16);
    return world;
  };

  it('is built one tile beside the thing in its way, on the tiles the preview shows', () => {
    const world = town();
    const plan = planRoadShape(world, 'avenue', { x: 16, z: 9 }, { x: 16, z: 23 }, RULES);
    expect(plan.allowed).toBe(true);
    expect(plan.tiles.some((tile) => tile.x === 16 && tile.z === 15)).toBe(false);
  });

  it('still refuses, naming what is in the way, when nothing near fits', () => {
    const world = town();
    for (let x = 10; x <= 24; x += 1) if (x !== 16) startPlaced(world, x);
    const plan = planRoadShape(world, 'avenue', { x: 16, z: 9 }, { x: 16, z: 23 }, RULES);
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.place.blocked' });
  });

  it('a one-lane-each-way street is never moved from where it was drawn', () => {
    const plan = planRoadShape(town(), 'street', { x: 16, z: 9 }, { x: 16, z: 23 }, RULES);
    expect(plan.allowed).toBe(false);
  });
});
