import { describe, expect, it } from 'vitest';
import { CommandBus } from '../engine/commands';
import { planRoadShape, roadCommand } from '../engine/roads';
import { taperMeters, taperShare } from '../engine/roadTaper';
import type { TerrainWorld } from '../engine/world';
import { flatWorld } from '../test/worlds';
import { buildRoadMesh } from './roadMesh';

/** A wide road narrows into a small one instead of stopping with a step (owner, 2026-12-30). */
type Row = [number, number, number, number];
function road(world: TerrainWorld, typeId: string, [x0, z0, x1, z1]: Row): void {
  const plan = planRoadShape(world, typeId, { x: x0, z: z0 }, { x: x1, z: z1 }, { money: null, mode: 'sandbox', residents: 0, day: 1, shape: 'straight', snapAngle: false });
  expect(plan.allowed, plan.reasonKey ?? '').toBe(true);
  new CommandBus().execute(roadCommand(world, plan)!);
}
function made(...rows: Array<[string, Row]>): TerrainWorld {
  const world = flatWorld({ size: 64 });
  for (const [typeId, row] of rows) road(world, typeId, row);
  return world;
}
/** The drawn road's reach across the map between two distances along it, in metres. */
function reach(world: TerrainWorld, axis: 'x' | 'z', from: number, to: number): [number, number] {
  const { positions } = buildRoadMesh(world, 'low');
  let low = Infinity;
  let high = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i] + world.areaMeters / 2;
    const z = positions[i + 2] + world.areaMeters / 2;
    const [far, across] = axis === 'x' ? [x, z] : [z, x];
    if (far < from || far > to) continue;
    low = Math.min(low, across);
    high = Math.max(high, across);
  }
  return [low, high];
}
const tapers = (world: TerrainWorld) => [...world.roads.edges.values()].flatMap((edge) => [edge.from, edge.to].map((node) => taperMeters(world, edge, node))).filter((m) => m > 0);

describe('a wide road narrows into a small one', () => {
  for (const wide of ['boulevard', 'fourLane', 'avenue']) {
    for (const small of ['street', 'oneWay1']) {
      it(`${wide} into ${small}: as wide as the small road at the join, full width before it narrows`, () => {
        for (const [axis, big, thin] of [
          ['x', [10, 20, 30, 20], [30, 20, 45, 20]], ['x', [45, 20, 25, 20], [25, 20, 10, 20]],
          ['z', [20, 10, 20, 30], [20, 30, 20, 45]], ['z', [20, 45, 20, 25], [20, 25, 20, 10]],
        ] as Array<['x' | 'z', Row, Row]>) {
          const world = made([wide, big], [small, thin]);
          expect(world.roads.edges.size).toBe(2);
          expect(tapers(world)).toEqual([24]);
          const node = (axis === 'x' ? big[2] : big[3]) * 8 + 4;
          const way = Math.sign(axis === 'x' ? big[2] - big[0] : big[3] - big[1]);
          const span = (a: number, b: number) => reach(world, axis, Math.min(node + way * a, node + way * b), Math.max(node + way * a, node + way * b));
          const [low, high] = span(-1.5, 1.5);
          expect(low).toBeGreaterThanOrEqual(160 - 0.9);
          expect(high).toBeLessThanOrEqual(168 + 0.9);
          const [farLow, farHigh] = span(-60, -30);
          expect(farHigh - farLow).toBeGreaterThan(15.9);
          // Halfway it is halfway: no step anywhere.
          const [midLow, midHigh] = span(-13, -11);
          expect(midHigh - midLow).toBeGreaterThan(10.5);
          expect(midHigh - midLow).toBeLessThan(14.4);
          // The side the small road runs on along stays straight.
          expect(Math.abs(midLow - farLow) < 0.3 || Math.abs(midHigh - farHigh) < 0.3, [midLow, midHigh, farLow, farHigh].join()).toBe(true);
        }
      });
    }
  }

  it('does not narrow at a junction, a corner, a free end, a walking street or another wide road', () => {
    expect(tapers(made(['fourLane', [10, 20, 30, 20]]))).toEqual([]);
    expect(tapers(made(['fourLane', [10, 20, 30, 20]], ['fourLane', [30, 20, 45, 20]]))).toEqual([]);
    expect(tapers(made(['fourLane', [10, 20, 30, 20]], ['street', [30, 20, 45, 20]], ['street', [30, 20, 30, 10]]))).toEqual([]);
    expect(tapers(made(['fourLane', [10, 20, 30, 20]], ['street', [30, 20, 30, 10]]))).toEqual([]);
    expect(tapers(made(['fourLane', [10, 20, 30, 20]], ['pedestrian', [30, 20, 45, 20]]))).toEqual([]);
  });

  it('a short wide road narrows over a share of its length, at both ends if both run on', () => {
    const world = made(['fourLane', [20, 20, 24, 20]], ['street', [24, 20, 40, 20]], ['street', [20, 20, 6, 20]]);
    const found = tapers(world);
    expect(found).toHaveLength(2);
    for (const meters of found) expect(meters).toBeCloseTo(32 * 0.4);
  });

  it('starts and ends without a kink', () => {
    expect(taperShare(24, 30)).toBe(0);
    expect(taperShare(24, 24)).toBe(0);
    expect(taperShare(24, 12)).toBeCloseTo(0.5);
    expect(taperShare(24, 0)).toBe(1);
    expect(taperShare(0, 0)).toBe(0);
  });
});
