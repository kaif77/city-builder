import { CELL_METERS, type TerrainWorld } from '../engine/world';
import { rgbOf } from './buildingModels';
import type { MeshData } from './terrainMesh';

/**
 * The flames, the smoke and the burnt footprints of P-6.5 (fire.md §6 and §12).
 *
 * Drawn as one merged mesh, like the buildings: a few tapered prisms per burning building and a
 * dark slab where a ruin stands. Everything is ours — a flame is a four-sided pyramid, smoke is a
 * pale box, a ruin is a scorched pad with a pair of charred walls. At most `fire.maxFires` fires
 * exist, so the buffer stays tiny; the renderer rebuilds it only when `world.fireRevision` moves.
 */

const FLAME = rgbOf('#ff7a1a');
const FLAME_CORE = rgbOf('#ffd24a');
const SMOKE = rgbOf('#5d5a57');
const SCORCH = rgbOf('#3a3230');
const CHARRED = rgbOf('#4a413c');

interface Buffers {
  positions: number[];
  normals: number[];
  colors: number[];
  indices: number[];
}

function pushTriangle(buffers: Buffers, a: number[], b: number[], c: number[], rgb: readonly [number, number, number]) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const nx = ab[1] * ac[2] - ab[2] * ac[1];
  const ny = ab[2] * ac[0] - ab[0] * ac[2];
  const nz = ab[0] * ac[1] - ab[1] * ac[0];
  const length = Math.hypot(nx, ny, nz);
  if (length < 1e-6) return;
  const normal = [nx / length, ny / length, nz / length];
  for (const point of [a, b, c]) {
    buffers.positions.push(point[0], point[1], point[2]);
    buffers.normals.push(normal[0], normal[1], normal[2]);
    buffers.colors.push(rgb[0], rgb[1], rgb[2]);
  }
  const base = buffers.positions.length / 3 - 3;
  buffers.indices.push(base, base + 1, base + 2);
}

function pushBox(
  buffers: Buffers,
  cx: number,
  y: number,
  cz: number,
  width: number,
  height: number,
  depth: number,
  rgb: readonly [number, number, number],
) {
  const x0 = cx - width / 2;
  const x1 = cx + width / 2;
  const z0 = cz - depth / 2;
  const z1 = cz + depth / 2;
  const y0 = y;
  const y1 = y + height;
  const corners = {
    a: [x0, y0, z0],
    b: [x1, y0, z0],
    c: [x1, y0, z1],
    d: [x0, y0, z1],
    e: [x0, y1, z0],
    f: [x1, y1, z0],
    g: [x1, y1, z1],
    h: [x0, y1, z1],
  };
  const quad = (p: number[], q: number[], r: number[], s: number[]) => {
    pushTriangle(buffers, p, q, r, rgb);
    pushTriangle(buffers, p, r, s, rgb);
  };
  quad(corners.e, corners.f, corners.g, corners.h);
  quad(corners.b, corners.a, corners.e, corners.f);
  quad(corners.c, corners.b, corners.f, corners.g);
  quad(corners.d, corners.c, corners.g, corners.h);
  quad(corners.a, corners.d, corners.h, corners.e);
}

/** A four-sided pyramid: the flame. */
function pushFlame(
  buffers: Buffers,
  cx: number,
  y: number,
  cz: number,
  width: number,
  height: number,
  rgb: readonly [number, number, number],
) {
  const half = width / 2;
  const tip = [cx + width * 0.12, y + height, cz];
  const base = [
    [cx - half, y, cz - half],
    [cx + half, y, cz - half],
    [cx + half, y, cz + half],
    [cx - half, y, cz + half],
  ];
  for (let index = 0; index < 4; index += 1) {
    pushTriangle(buffers, base[index], base[(index + 1) % 4], tip, rgb);
  }
}

/** A small number from the building id, so the flames differ but never flicker between rebuilds. */
function hashOf(id: string): number {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) hash = (hash * 31 + id.charCodeAt(index)) % 997;
  return hash / 997;
}

/** The flames, smoke and ruins, merged into one buffer. */
export function buildFireMesh(world: TerrainWorld): MeshData {
  const buffers: Buffers = { positions: [], normals: [], colors: [], indices: [] };
  const half = (world.size * world.cellMeters) / 2;

  for (const fire of world.fires) {
    if (fire.out) continue;
    const building = world.buildings.find((record) => record.id === fire.buildingId);
    if (!building) continue;
    const cx = ((building.x0 + building.x1 + 1) / 2) * CELL_METERS - half;
    const cz = ((building.z0 + building.z1 + 1) / 2) * CELL_METERS - half;
    let base = -Infinity;
    for (let dx = 0; dx <= building.x1 - building.x0 + 1; dx += 1) {
      for (let dz = 0; dz <= building.z1 - building.z0 + 1; dz += 1) {
        base = Math.max(base, world.cornerHeight(building.x0 + dx, building.z0 + dz));
      }
    }
    const height = Math.max(3.2, building.floors * 3.2);
    const seed = hashOf(building.id);
    const spanX = (building.x1 - building.x0 + 1) * CELL_METERS;
    const spanZ = (building.z1 - building.z0 + 1) * CELL_METERS;
    // Wide and tall enough to read from the air (the first pass was too small to see at city zoom).
    const width = Math.min(spanX, spanZ) * 0.95;
    pushFlame(buffers, cx - width * 0.24, base + height * 0.6, cz, width, height * 1.1 + 5 + seed * 3, FLAME);
    pushFlame(buffers, cx + width * 0.28, base + height * 0.4, cz + width * 0.15, width * 0.75, height * 0.8 + 4, FLAME);
    pushFlame(
      buffers,
      cx + width * 0.02,
      base + height * 0.45,
      cz - width * 0.12,
      width * 0.5,
      height * 0.9 + 3,
      FLAME_CORE,
    );
    pushBox(buffers, cx, base + height + 7, cz, width * 0.85, 3, width * 0.85, SMOKE);
    pushBox(buffers, cx + width * 0.2, base + height + 11.5, cz + width * 0.15, width * 0.65, 2.4, width * 0.65, SMOKE);
  }

  for (const ruin of world.ruins) {
    const cx = ((ruin.x0 + ruin.x1 + 1) / 2) * CELL_METERS - half;
    const cz = ((ruin.z0 + ruin.z1 + 1) / 2) * CELL_METERS - half;
    let base = -Infinity;
    for (let dx = 0; dx <= ruin.x1 - ruin.x0 + 1; dx += 1) {
      for (let dz = 0; dz <= ruin.z1 - ruin.z0 + 1; dz += 1) {
        base = Math.max(base, world.cornerHeight(ruin.x0 + dx, ruin.z0 + dz));
      }
    }
    const width = (ruin.x1 - ruin.x0 + 1) * CELL_METERS * 0.8;
    const depth = (ruin.z1 - ruin.z0 + 1) * CELL_METERS * 0.8;
    // A scorched pad and two broken walls: a ruin you can see from the street.
    pushBox(buffers, cx, base + 0.06, cz, width, 0.25, depth, SCORCH);
    pushBox(buffers, cx - width * 0.34, base, cz, width * 0.2, 2.6, depth * 0.85, CHARRED);
    pushBox(buffers, cx + width * 0.3, base, cz + depth * 0.2, width * 0.16, 1.5, depth * 0.6, CHARRED);
    pushBox(buffers, cx + width * 0.05, base, cz - depth * 0.3, width * 0.22, 1, depth * 0.3, SCORCH);
  }

  return {
    positions: new Float32Array(buffers.positions),
    normals: new Float32Array(buffers.normals),
    colors: new Float32Array(buffers.colors),
    indices: new Uint32Array(buffers.indices),
  };
}
