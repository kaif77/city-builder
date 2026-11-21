import type { TerrainWorld } from '../engine/world';
import type { MeshData } from './terrainMesh';

/**
 * The district overlay (Phase 13, P-13.2): one merged, flat, see-through mesh over every cell that
 * belongs to a named district, in that district's own colour. It is one draw call and does no
 * per-frame work, so it can stay visible while the Districts panel is open on a big map.
 *
 * The City's own unpainted land is left clear, so the map still reads as a map.
 */

const DISTRICT_LIFT = 0.07;

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

function rgbOf(hex: string): [number, number, number] {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#8a94a0';
  const value = parseInt(clean.slice(1), 16);
  return [toLinear(((value >> 16) & 255) / 255), toLinear(((value >> 8) & 255) / 255), toLinear((value & 255) / 255)];
}

export function buildDistrictMesh(world: TerrainWorld): MeshData {
  const positions: number[] = [];
  const colors: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  const half = (world.size * world.cellMeters) / 2;
  const rgbById = new Map<number, [number, number, number]>();
  for (const district of world.districts) rgbById.set(district.id, rgbOf(district.color));

  const metre = world.cellMeters;
  const corner = (cx: number, cz: number) => ({
    x: cx * metre - half,
    y: world.surfaceHeightAt(cx, cz) + DISTRICT_LIFT,
    z: cz * metre - half,
  });

  for (let z = 0; z < world.size; z += 1) {
    for (let x = 0; x < world.size; x += 1) {
      const id = world.districtCells[z * world.size + x] ?? 0;
      if (!id) continue;
      const rgb = rgbById.get(id);
      if (!rgb) continue;
      const a = corner(x, z);
      const b = corner(x + 1, z);
      const c = corner(x + 1, z + 1);
      const d = corner(x, z + 1);
      const base = positions.length / 3;
      for (const point of [a, b, c, d]) {
        positions.push(point.x, point.y, point.z);
        colors.push(rgb[0], rgb[1], rgb[2]);
        normals.push(0, 1, 0);
      }
      indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    colors: new Float32Array(colors),
    indices: new Uint32Array(indices),
  };
}
