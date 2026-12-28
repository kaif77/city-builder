import { CELL_METERS, type TerrainWorld } from '../engine/world';
import { rgbOf } from './buildingModels';
import { drawnHeight } from './cityModels';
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
const SMOKE_LIGHT = rgbOf('#8a8581');
const FLAME_DEEP = rgbOf('#e8431c');
const SCORCH = rgbOf('#3a3230');
const CHARRED = rgbOf('#4a413c');

interface Buffers {
  positions: number[];
  normals: number[];
  colors: number[];
  indices: number[];
  /** Per vertex: kind (0 flame, 1 smoke, 2 ruin), a phase for the wobble, and the height along a flame. */
  fx: number[];
}

/** What the next triangles are: set before a push so the shader can move flames and smoke. */
let fxKind = 2;
let fxPhase = 0;

function pushTriangle(
  buffers: Buffers,
  a: number[],
  b: number[],
  c: number[],
  rgb: readonly [number, number, number],
  heights: readonly [number, number, number] = [0, 0, 0],
) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const nx = ab[1] * ac[2] - ab[2] * ac[1];
  const ny = ab[2] * ac[0] - ab[0] * ac[2];
  const nz = ab[0] * ac[1] - ab[1] * ac[0];
  const length = Math.hypot(nx, ny, nz);
  if (length < 1e-6) return;
  const normal = [nx / length, ny / length, nz / length];
  for (const [index, point] of [a, b, c].entries()) {
    buffers.fx.push(fxKind, fxPhase, heights[index]);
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
    pushTriangle(buffers, base[index], base[(index + 1) % 4], tip, rgb, [0, 0, 1]);
  }
}

/** A small number from the building id, so the flames differ but never flicker between rebuilds. */
function hashOf(id: string): number {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) hash = (hash * 31 + id.charCodeAt(index)) % 997;
  return hash / 997;
}

/** The flames, smoke and ruins, merged into one buffer. */
export type FireMeshData = MeshData & { fx: Float32Array };

export function buildFireMesh(world: TerrainWorld): FireMeshData {
  const buffers: Buffers = { positions: [], normals: [], colors: [], indices: [], fx: [] };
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
    const height = drawnHeight(building);
    const seed = hashOf(building.id);
    const spanX = (building.x1 - building.x0 + 1) * CELL_METERS;
    const spanZ = (building.z1 - building.z0 + 1) * CELL_METERS;
    // Several narrow tongues of three colours spread over the roof, each with its own phase, so the
    // fire reads as one living blaze from the air instead of two big wedges.
    const span = Math.min(spanX, spanZ);
    const roof = base + height * 0.7;
    const tongues = 7;
    fxKind = 0;
    for (let index = 0; index < tongues; index += 1) {
      const angle = (index / tongues) * Math.PI * 2 + seed * 6.28;
      const ring = index === 0 ? 0 : span * 0.26;
      const tx = cx + Math.cos(angle) * ring * (spanX / span);
      const tz = cz + Math.sin(angle) * ring * (spanZ / span);
      const lively = 0.7 + 0.6 * hashOf(`${building.id}:${index}`);
      fxPhase = seed * 6.28 + index * 1.7;
      const colour = index % 3 === 0 ? FLAME_CORE : index % 3 === 1 ? FLAME : FLAME_DEEP;
      pushFlame(buffers, tx, roof - (index === 0 ? 0 : 1.2), tz, span * (index === 0 ? 0.34 : 0.24), (4.5 + height * 0.55) * lively, colour);
    }
    fxKind = 1;
    const puffs = [
      { up: 9, dx: 0, dz: 0, size: 0.5, tone: SMOKE },
      { up: 14, dx: 0.12, dz: 0.08, size: 0.62, tone: SMOKE_LIGHT },
      { up: 20, dx: 0.22, dz: 0.14, size: 0.74, tone: SMOKE_LIGHT },
    ];
    puffs.forEach((puff, index) => {
      fxPhase = seed * 6.28 + index * 2.3;
      pushBox(buffers, cx + span * puff.dx, base + height + puff.up, cz + span * puff.dz, span * puff.size, 3 + index, span * puff.size, puff.tone);
    });
  }

  fxKind = 2;
  fxPhase = 0;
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
    fx: new Float32Array(buffers.fx),
  };
}
