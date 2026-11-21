import { describe, expect, it } from 'vitest';
import { planRoadStart, roadBlockStart } from './roads';
import { flatWorld } from '../test/worlds';

const OPTIONS = { money: 100000, mode: 'classic' as const, residents: 20000, day: 1 };

describe('wide roads start on their 2-tile block (owner decision 2026-11-15)', () => {
  it('puts a wide road on the same block wherever inside it you press', () => {
    const world = flatWorld({ size: 32 });
    const block = (x: number, z: number) =>
      planRoadStart(world, 'fourLane', { x, z }, OPTIONS).tiles.map((tile) => `${tile.x},${tile.z}`).sort();
    // Every cell of the 16..17 x 10..11 block gives the same tiles.
    const a = block(16, 10);
    expect(block(17, 10)).toEqual(a);
    expect(block(16, 11)).toEqual(a);
    expect(block(17, 11)).toEqual(a);
    expect(a).toEqual(['16,10', '16,11', '17,10', '17,11']);
    // A neighbouring block does not.
    expect(block(18, 10)).not.toEqual(a);
  });

  it('leaves a one-cell road exactly where the pointer is', () => {
    expect(roadBlockStart({ x: 15, z: 11 }, 1)).toEqual({ x: 15, z: 11 });
    const world = flatWorld({ size: 32 });
    const plan = planRoadStart(world, 'street', { x: 15, z: 11 }, OPTIONS);
    expect(plan.tiles).toEqual([{ x: 15, z: 11 }]);
  });

  it('always returns whole blocks, whatever the pointer cell', () => {
    for (let x = 0; x < 20; x += 1) {
      const start = roadBlockStart({ x, z: 7 }, 2);
      expect(start.x % 2).toBe(0);
      expect(Math.abs(start.x - x)).toBeLessThanOrEqual(1);
    }
  });
});
