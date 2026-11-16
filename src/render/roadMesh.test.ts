import { describe, expect, it } from 'vitest';
import { CommandBus } from '../engine/commands';
import { planRoad, roadCommand } from '../engine/roads';
import { flatWorld } from '../test/worlds';
import { buildRoadMesh } from './roadMesh';
import type { TerrainWorld } from '../engine/world';

const OPTIONS = { money: 100000, mode: 'classic' as const, residents: 20000, day: 1 };

function build(world: TerrainWorld, from: { x: number; z: number }, to: { x: number; z: number }, shape = {}) {
  const plan = planRoad(world, 'street', from, to, OPTIONS, null, shape);
  expect(plan.allowed).toBe(true);
  const command = roadCommand(world, plan);
  expect(command).toBeTruthy();
  new CommandBus().execute(command!);
  return plan;
}

function vertices(mesh: ReturnType<typeof buildRoadMesh>) {
  return Array.from({ length: mesh.positions.length / 3 }, (_, i) => ({
    x: mesh.positions[i * 3],
    y: mesh.positions[i * 3 + 1],
    z: mesh.positions[i * 3 + 2],
  }));
}

/** Is this point of the map (in cell units) under a triangle of the surface? */
function covered(mesh: ReturnType<typeof buildRoadMesh>, world: TerrainWorld, cx: number, cz: number): boolean {
  const half = (world.size * world.cellMeters) / 2;
  const px = cx * world.cellMeters - half;
  const pz = cz * world.cellMeters - half;
  const at = (i: number) => ({ x: mesh.positions[i * 3], z: mesh.positions[i * 3 + 2] });
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const a = at(mesh.indices[t]);
    const b = at(mesh.indices[t + 1]);
    const c = at(mesh.indices[t + 2]);
    const side = (p: { x: number; z: number }, q: { x: number; z: number }) => (q.x - p.x) * (pz - p.z) - (q.z - p.z) * (px - p.x);
    const s1 = side(a, b);
    const s2 = side(b, c);
    const s3 = side(c, a);
    if ((s1 >= -1e-9 && s2 >= -1e-9 && s3 >= -1e-9) || (s1 <= 1e-9 && s2 <= 1e-9 && s3 <= 1e-9)) return true;
  }
  return false;
}

describe('road band sits in with its tiles (owner report, 2026-11-15)', () => {
  it('is exactly as wide as its cells, and reaches the edge of both end tiles', () => {
    const world = flatWorld({ size: 32 });
    build(world, { x: 2, z: 5 }, { x: 6, z: 5 });
    const mesh = buildRoadMesh(world);
    const xs = vertices(mesh).map((point) => point.x);
    const zs = vertices(mesh).map((point) => point.z);
    const half = (world.size * world.cellMeters) / 2;
    // The claimed cells are 2..6 across and the row 5..6: the band covers that whole rectangle.
    expect(Math.min(...xs)).toBeCloseTo(2 * world.cellMeters - half, 4);
    expect(Math.max(...xs)).toBeCloseTo(7 * world.cellMeters - half, 4);
    expect(Math.min(...zs)).toBeCloseTo(5 * world.cellMeters - half, 4);
    expect(Math.max(...zs)).toBeCloseTo(6 * world.cellMeters - half, 4);
  });

  it('covers the middle of every claimed cell of a straight road', () => {
    const world = flatWorld({ size: 32 });
    build(world, { x: 2, z: 5 }, { x: 6, z: 5 });
    const mesh = buildRoadMesh(world);
    const claimed = new Set([...world.roads.edges.values()].flatMap((edge) => edge.cells));
    for (const cell of claimed) {
      const { x, z } = world.cellFromIndex(cell);
      expect(covered(mesh, world, x + 0.5, z + 0.5)).toBe(true);
    }
  });

  it('closes the corner where two roads meet (join patch)', () => {
    const world = flatWorld({ size: 32 });
    build(world, { x: 2, z: 5 }, { x: 5, z: 5 });
    build(world, { x: 5, z: 5 }, { x: 8, z: 7 });
    const mesh = buildRoadMesh(world);
    // Two metres out from the join, on the side neither band covers: only the patch reaches there.
    expect(covered(mesh, world, 5.5 + 0.26, 5.5 - 0.26)).toBe(true);
  });

  it('never dips under the ground on a slope', () => {
    const world = flatWorld({ size: 32, height: 10 });
    for (let x = 0; x <= world.size; x += 1) world.setCornerHeight(x, 6, 16);
    build(world, { x: 2, z: 5 }, { x: 6, z: 5 });
    const mesh = buildRoadMesh(world);
    for (const point of vertices(mesh)) {
      expect(point.y).toBeGreaterThanOrEqual(world.heightAt((point.x + (world.size * world.cellMeters) / 2) / world.cellMeters, (point.z + (world.size * world.cellMeters) / 2) / world.cellMeters) - 1e-6);
    }
  });

  it('fills the empty middle of a 3x3 ring with one tile of road', () => {
    const world = flatWorld({ size: 32 });
    build(world, { x: 2, z: 2 }, { x: 4, z: 2 });
    build(world, { x: 4, z: 2 }, { x: 4, z: 4 });
    build(world, { x: 4, z: 4 }, { x: 2, z: 4 });
    build(world, { x: 2, z: 4 }, { x: 2, z: 2 });
    // The middle tile is empty; one drag from it onto the top road fills it.
    build(world, { x: 3, z: 3 }, { x: 3, z: 2 });
    const mesh = buildRoadMesh(world);
    for (const [x, z] of [
      [3.5, 3.5],
      [3.25, 3.25],
      [3.75, 3.75],
      [3.25, 3.75],
      [3.75, 3.25],
      [3.5, 3.25],
      [3.5, 3.75],
    ]) {
      expect(covered(mesh, world, x, z)).toBe(true);
    }
  });

  it('draws a level road at its own height with a bank down to the ground', () => {
    // A 2.5 m fill is below the 4 m viaduct threshold (C-2.4), so it is an ordinary banked road.
    const world = flatWorld({ size: 32, height: 10 });
    build(world, { x: 2, z: 5 }, { x: 6, z: 5 }, { heights: { from: 12.5, to: 12.5 }, profile: 'level' as const });
    const mesh = buildRoadMesh(world);
    const points = vertices(mesh);
    const tops = points.filter((point) => Math.abs(point.y - 12.62) < 1e-6);
    const bottoms = points.filter((point) => Math.abs(point.y - 10.12) < 1e-6);
    expect(tops.length).toBeGreaterThan(2);
    expect(bottoms.length).toBeGreaterThan(0);
  });
});
