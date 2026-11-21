import { describe, expect, it } from 'vitest';
import { CommandBus } from '../engine/commands';
import { planRoad, roadCommand, roadType } from '../engine/roads';
import { buildChunkMesh } from './terrainMesh';
import { flatWorld } from '../test/worlds';
import { buildRoadMesh } from './roadMesh';

const OPTIONS = { money: 100000, mode: 'classic' as const, residents: 20000, day: 1 };
const LIFT = 0.12;

/**
 * Rolling but legal ground with saddles in it. It must NOT be separable (a plain sin(x) + cos(z)
 * makes the bilinear height and the terrain triangles agree exactly, which would hide the bug).
 */
const bumps = (x: number, z: number) => Math.sin((x * 0.7 + z * 1.3) / 3.1) * 0.6 + Math.cos((x - z) / 2.7) * 0.4;

const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const roadRgb = (id: string) => {
  const n = parseInt(roadType(id)!.color.slice(1), 16);
  return [linear(((n >> 16) & 255) / 255), linear(((n >> 8) & 255) / 255), linear((n & 255) / 255)];
};
const near = (a: number, b: number) => Math.abs(a - b) < 0.01;

describe('road drapes over bumpy ground (F-2.3 follow-up)', () => {
  it('reads the ground the way the terrain triangles do, not bilinearly', () => {
    const world = flatWorld({ size: 16, bumps });
    // Every sample lies on the terrain mesh's own surface.
    const mesh = buildChunkMesh(world, 0, 0);
    const half = (world.size * world.cellMeters) / 2;
    const m = world.cellMeters;
    const at = (i: number) => ({ x: mesh.positions[i * 3], y: mesh.positions[i * 3 + 1], z: mesh.positions[i * 3 + 2] });
    for (let cz = 0.5; cz < world.size - 0.5; cz += 1.7) {
      for (let cx = 0.5; cx < world.size - 0.5; cx += 1.3) {
        const px = cx * m - half;
        const pz = cz * m - half;
        let found = false;
        for (let t = 0; t < mesh.indices.length && !found; t += 3) {
          const a = at(mesh.indices[t]);
          const b = at(mesh.indices[t + 1]);
          const c = at(mesh.indices[t + 2]);
          const area = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
          if (Math.abs(area) < 1e-9) continue;
          const wa = ((b.z - c.z) * (px - c.x) + (c.x - b.x) * (pz - c.z)) / area;
          const wb = ((c.z - a.z) * (px - c.x) + (a.x - c.x) * (pz - c.z)) / area;
          const wc = 1 - wa - wb;
          if (wa < -1e-9 || wb < -1e-9 || wc < -1e-9) continue;
          const y = wa * a.y + wb * b.y + wc * c.y;
          // Positions are stored as 32-bit floats, so a millimetre is as close as it gets.
          expect(Math.abs(world.surfaceHeightAt(cx, cz) - y), `at ${cx},${cz}`).toBeLessThan(1e-3);
          found = true;
        }
        expect(found, `sample ${cx},${cz} is on the terrain`).toBe(true);
      }
    }
    // And it really differs from the bilinear height on this ground: the two are not interchangeable.
    let differs = 0;
    for (let cz = 0.25; cz < world.size; cz += 0.5) {
      for (let cx = 0.25; cx < world.size; cx += 0.5) {
        if (Math.abs(world.surfaceHeightAt(cx, cz) - world.heightAt(cx, cz)) > 0.005) differs += 1;
      }
    }
    expect(differs).toBeGreaterThan(20);
  });

  it('keeps a wide boulevard above the ground, so it never disappears when zoomed in', () => {
    const world = flatWorld({ size: 32, bumps });
    const plan = planRoad(world, 'fourLane', { x: 3, z: 16 }, { x: 28, z: 16 }, OPTIONS);
    expect(plan.allowed).toBe(true);
    new CommandBus().execute(roadCommand(world, plan)!);
    const mesh = buildRoadMesh(world);
    const half = (world.size * world.cellMeters) / 2;
    const m = world.cellMeters;
    const rgb = roadRgb('fourLane');

    let surface = 0;
    for (let i = 0; i < mesh.positions.length / 3; i += 1) {
      if (!near(mesh.colors[i * 3], rgb[0]) || !near(mesh.colors[i * 3 + 1], rgb[1]) || !near(mesh.colors[i * 3 + 2], rgb[2])) continue;
      surface += 1;
      const x = mesh.positions[i * 3] + half;
      const z = mesh.positions[i * 3 + 2] + half;
      // Every piece of asphalt is above the drawn ground under it, never below: the band sits LIFT
      // over it, and a turning-circle bulb (F-2.5) sits on the highest ground under its whole circle,
      // so at a dead end on bumpy ground it can stand a little higher than the ground under itself.
      const clearance = mesh.positions[i * 3 + 1] - world.surfaceHeightAt(x / m, z / m);
      expect(clearance).toBeGreaterThanOrEqual(LIFT - 0.001);
      expect(clearance).toBeLessThanOrEqual(LIFT + 1.5);
    }
    expect(surface).toBeGreaterThan(100);

    // Nothing of the ground sticks up through the asphalt inside the road's own footprint.
    const at = (i: number) => ({ x: mesh.positions[i * 3], y: mesh.positions[i * 3 + 1], z: mesh.positions[i * 3 + 2] });
    // The road is two cells wide on cells 16–17 (a two-cell road is offset half a cell), so aim
    // the samples at the asphalt itself, not at the grass beside it.
    for (let cz = 16.15; cz < 17.85; cz += 0.2) {
      for (let cx = 4; cx < 27; cx += 0.7) {
        const px = cx * m - half;
        const pz = cz * m - half;
        let top = -Infinity;
        for (let t = 0; t < mesh.indices.length; t += 3) {
          const a = at(mesh.indices[t]);
          const b = at(mesh.indices[t + 1]);
          const c = at(mesh.indices[t + 2]);
          const area = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
          if (Math.abs(area) < 1e-9) continue;
          const wa = ((b.z - c.z) * (px - c.x) + (c.x - b.x) * (pz - c.z)) / area;
          const wb = ((c.z - a.z) * (px - c.x) + (a.x - c.x) * (pz - c.z)) / area;
          const wc = 1 - wa - wb;
          if (wa < -1e-9 || wb < -1e-9 || wc < -1e-9) continue;
          top = Math.max(top, wa * a.y + wb * b.y + wc * c.y);
        }
        expect(top, `surface at ${cx.toFixed(1)},${cz.toFixed(1)}`).toBeGreaterThan(world.surfaceHeightAt(cx, cz) + 0.05);
      }
    }
  });
});
