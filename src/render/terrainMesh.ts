import { TERRAIN_TYPES, type TerrainWorld } from '../engine/world';

/**
 * Pure geometry builders for the terrain. They only produce typed arrays, so
 * they can be unit-tested without a GPU. One chunk = 32 × 32 cells; only the
 * chunks a stroke touched are rebuilt (terrain.md aspect 12).
 */

export interface MeshData {
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  indices: Uint32Array;
  /** Two numbers a vertex for walls with windows: columns along the wall and floors up it; −1 for none. */
  facade?: Float32Array;
  /** Four numbers a vertex for a road: what it is made of and where on the road it is (`roadSurface.ts`). */
  road?: Float32Array;
}

/** sRGB (as written in terrain.json) → linear, which is what the lit shader expects. */
const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const TYPE_RGB = TERRAIN_TYPES.map((type) => {
  // `ground` is the calmer colour on the map; `color` stays the one of lists and swatches.
  const value = parseInt((type.ground ?? type.color).slice(1), 16);
  return [toLinear(((value >> 16) & 255) / 255), toLinear(((value >> 8) & 255) / 255), toLinear((value & 255) / 255)];
});
const ROCK_RGB = TYPE_RGB[TERRAIN_TYPES.findIndex((type) => type.id === 'rock')] ?? [0.55, 0.55, 0.54];
const SAND_RGB = TYPE_RGB[TERRAIN_TYPES.findIndex((type) => type.id === 'sand')] ?? [0.85, 0.77, 0.55];

function hash(x: number, z: number): number {
  let h = Math.imul(x, 73856093) ^ Math.imul(z, 19349663);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** World metres → scene units: x/z centred on the map, y = height in metres. */
export function cellToScene(world: TerrainWorld, cx: number, cz: number): { x: number; z: number } {
  const half = (world.size * world.cellMeters) / 2;
  return { x: cx * world.cellMeters - half, z: cz * world.cellMeters - half };
}

export function sceneToCell(world: TerrainWorld, x: number, z: number): { x: number; z: number } {
  const half = (world.size * world.cellMeters) / 2;
  return { x: (x + half) / world.cellMeters, z: (z + half) / world.cellMeters };
}

/** Colour at a corner: blend of the four cells around it, steep ground turns rocky, shores sandy. */
export function cornerColor(world: TerrainWorld, x: number, z: number, out: number[]): void {
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  let wet = false;
  for (let dz = -1; dz <= 0; dz += 1) {
    for (let dx = -1; dx <= 0; dx += 1) {
      const cx = x + dx;
      const cz = z + dz;
      if (!world.inBounds(cx, cz)) continue;
      const rgb = TYPE_RGB[world.types[world.cellIndex(cx, cz)]] ?? TYPE_RGB[0];
      r += rgb[0];
      g += rgb[1];
      b += rgb[2];
      n += 1;
      if (world.isWater(cx, cz)) wet = true;
    }
  }
  if (n === 0) {
    out[0] = TYPE_RGB[0][0];
    out[1] = TYPE_RGB[0][1];
    out[2] = TYPE_RGB[0][2];
    return;
  }
  r /= n;
  g /= n;
  b /= n;
  // Steepness from the neighbouring corners (rise over 16 m).
  const hx = world.cornerHeight(Math.min(world.size, x + 1), z) - world.cornerHeight(Math.max(0, x - 1), z);
  const hz = world.cornerHeight(x, Math.min(world.size, z + 1)) - world.cornerHeight(x, Math.max(0, z - 1));
  const slope = Math.sqrt(hx * hx + hz * hz) / (2 * world.cellMeters);
  const rock = Math.min(1, Math.max(0, (slope - 0.45) / 0.5));
  r += (ROCK_RGB[0] - r) * rock;
  g += (ROCK_RGB[1] - g) * rock;
  b += (ROCK_RGB[2] - b) * rock;
  if (wet) {
    // Wet bank: a touch of sand, slightly darker.
    r = r * 0.55 + SAND_RGB[0] * 0.35;
    g = g * 0.55 + SAND_RGB[1] * 0.35;
    b = b * 0.55 + SAND_RGB[2] * 0.35;
  }
  const jitter = 0.94 + hash(x, z) * 0.1;
  out[0] = Math.min(1, r * jitter);
  out[1] = Math.min(1, g * jitter);
  out[2] = Math.min(1, b * jitter);
}

/** Smooth height-field ground mesh for one chunk (shared corners → no seams). */
export function buildChunkMesh(world: TerrainWorld, chunkX: number, chunkZ: number): MeshData {
  const cells = world.chunkCells;
  const x0 = chunkX * cells;
  const z0 = chunkZ * cells;
  const x1 = Math.min(world.size, x0 + cells);
  const z1 = Math.min(world.size, z0 + cells);
  const w = x1 - x0 + 1;
  const d = z1 - z0 + 1;
  const positions = new Float32Array(w * d * 3);
  const normals = new Float32Array(w * d * 3);
  const colors = new Float32Array(w * d * 3);
  const indices = new Uint32Array((w - 1) * (d - 1) * 6);
  const m = world.cellMeters;
  const half = (world.size * m) / 2;
  const rgb = [0, 0, 0];
  let v = 0;
  for (let z = z0; z <= z1; z += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const h = world.cornerHeight(x, z);
      positions[v * 3] = x * m - half;
      positions[v * 3 + 1] = h;
      positions[v * 3 + 2] = z * m - half;
      const hl = world.cornerHeight(Math.max(0, x - 1), z);
      const hr = world.cornerHeight(Math.min(world.size, x + 1), z);
      const hu = world.cornerHeight(x, Math.max(0, z - 1));
      const hd = world.cornerHeight(x, Math.min(world.size, z + 1));
      let nx = (hl - hr) / (2 * m);
      let ny = 1;
      let nz = (hu - hd) / (2 * m);
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx /= len;
      ny /= len;
      nz /= len;
      normals[v * 3] = nx;
      normals[v * 3 + 1] = ny;
      normals[v * 3 + 2] = nz;
      cornerColor(world, x, z, rgb);
      colors[v * 3] = rgb[0];
      colors[v * 3 + 1] = rgb[1];
      colors[v * 3 + 2] = rgb[2];
      v += 1;
    }
  }
  let i = 0;
  for (let z = 0; z < d - 1; z += 1) {
    for (let x = 0; x < w - 1; x += 1) {
      const a = z * w + x;
      const b = a + 1;
      const c = a + w;
      const e = c + 1;
      // Split each quad along the flatter diagonal for nicer ridges.
      const ha = positions[a * 3 + 1];
      const hb = positions[b * 3 + 1];
      const hc = positions[c * 3 + 1];
      const he = positions[e * 3 + 1];
      if (Math.abs(ha - he) <= Math.abs(hb - hc)) {
        indices.set([a, c, e, a, e, b], i);
      } else {
        indices.set([a, c, b, b, c, e], i);
      }
      i += 6;
    }
  }
  return { positions, normals, colors, indices };
}

/** Highest water level among a cell and its 8 neighbours, or -Infinity. */
function nearbyWaterLevel(world: TerrainWorld, x: number, z: number): number {
  let level = -Infinity;
  for (let dz = -1; dz <= 1; dz += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      if (world.isWater(x + dx, z + dz)) level = Math.max(level, world.waterLevelAt(x + dx, z + dz));
    }
  }
  return level;
}

/** Metres the water sheet goes under the ground at the far side of a bank tile. */
const SHORE_DIP = 0.4;

/** True when one of the four tiles around a corner holds water. */
function touchesWater(world: TerrainWorld, cornerX: number, cornerZ: number): boolean {
  for (let z = cornerZ - 1; z <= cornerZ; z += 1) for (let x = cornerX - 1; x <= cornerX; x += 1) if (world.isWater(x, z)) return true;
  return false;
}

/**
 * Flat water surfaces for one chunk. Water also spreads one cell onto the
 * bank; the ground hides it where the bank is higher, which gives a natural shoreline.
 */
export function buildWaterMesh(world: TerrainWorld, chunkX: number, chunkZ: number): MeshData | null {
  const cells = world.chunkCells;
  const x0 = chunkX * cells;
  const z0 = chunkZ * cells;
  const x1 = Math.min(world.size, x0 + cells);
  const z1 = Math.min(world.size, z0 + cells);
  const quads: number[] = [];
  for (let z = z0; z < z1; z += 1) {
    for (let x = x0; x < x1; x += 1) {
      const level = world.isWater(x, z) ? world.waterLevelAt(x, z) : nearbyWaterLevel(world, x, z);
      if (!Number.isFinite(level)) continue;
      // Skip bank cells that stand fully above the water.
      if (!world.isWater(x, z)) {
        const low = Math.min(
          world.cornerHeight(x, z),
          world.cornerHeight(x + 1, z),
          world.cornerHeight(x, z + 1),
          world.cornerHeight(x + 1, z + 1),
        );
        if (low >= level) continue;
      }
      quads.push(x, z, level);
    }
  }
  if (quads.length === 0) return null;
  const count = quads.length / 3;
  const positions = new Float32Array(count * 4 * 3);
  const normals = new Float32Array(count * 4 * 3);
  const colors = new Float32Array(count * 4 * 3);
  const indices = new Uint32Array(count * 6);
  const m = world.cellMeters;
  const half = (world.size * m) / 2;
  for (let q = 0; q < count; q += 1) {
    const x = quads[q * 3];
    const z = quads[q * 3 + 1];
    const level = quads[q * 3 + 2] + 0.05;
    const corners = [
      [x, z],
      [x + 1, z],
      [x, z + 1],
      [x + 1, z + 1],
    ];
    for (let c = 0; c < 4; c += 1) {
      const base = (q * 4 + c) * 3;
      positions[base] = corners[c][0] * m - half;
      // Away from the open water the sheet dips under the ground, so low land beside a river ends in a
      // smooth shore instead of a saw-tooth of square tiles (play-test 20k: 12).
      const dips = !world.isWater(x, z) && !touchesWater(world, corners[c][0], corners[c][1]);
      positions[base + 1] = dips ? Math.min(level, world.cornerHeight(corners[c][0], corners[c][1]) - SHORE_DIP) : level;
      positions[base + 2] = corners[c][1] * m - half;
      normals[base + 1] = 1;
      // Deeper water is darker; shallow edges are lighter and greener.
      const depth = Math.max(0, level - world.cornerHeight(corners[c][0], corners[c][1]));
      const t = Math.min(1, depth / 6);
      // Soft white foam where the water is very shallow at the shore.
      const foam = Math.max(0, 1 - depth / 0.45) * 0.28;
      colors[base] = toLinear(0.3 - 0.2 * t + (0.88 - 0.3) * foam);
      colors[base + 1] = toLinear(0.56 - 0.24 * t + (0.92 - 0.56) * foam);
      colors[base + 2] = toLinear(0.68 - 0.14 * t + (0.9 - 0.68) * foam);
    }
    const v = q * 4;
    indices.set([v, v + 2, v + 3, v, v + 3, v + 1], q * 6);
  }
  return { positions, normals, colors, indices };
}

/** Earth walls around the map edge so the land reads as a finished block. */
export function buildSkirtMesh(world: TerrainWorld, depth = 30): MeshData {
  const size = world.size;
  const m = world.cellMeters;
  const half = (size * m) / 2;
  let lowest = Infinity;
  for (const h of world.heights) lowest = Math.min(lowest, h);
  const bottom = lowest - depth;
  const edges: Array<[number, number, number, number, number, number]> = [];
  for (let i = 0; i < size; i += 1) {
    edges.push([i, 0, i + 1, 0, 0, -1]);
    edges.push([i + 1, size, i, size, 0, 1]);
    edges.push([0, i + 1, 0, i, -1, 0]);
    edges.push([size, i, size, i + 1, 1, 0]);
  }
  const positions = new Float32Array(edges.length * 4 * 3);
  const normals = new Float32Array(edges.length * 4 * 3);
  const colors = new Float32Array(edges.length * 4 * 3);
  const indices = new Uint32Array(edges.length * 6);
  edges.forEach(([ax, az, bx, bz, nx, nz], e) => {
    const cell = { x: Math.min(size - 1, Math.min(ax, bx)), z: Math.min(size - 1, Math.min(az, bz)) };
    const water = world.isWater(cell.x, cell.z) ? world.waterLevelAt(cell.x, cell.z) : -Infinity;
    const top = [Math.max(water, world.cornerHeight(ax, az)), Math.max(water, world.cornerHeight(bx, bz))];
    const pts = [
      [ax, top[0], az],
      [bx, top[1], bz],
      [ax, bottom, az],
      [bx, bottom, bz],
    ];
    pts.forEach((p, c) => {
      const base = (e * 4 + c) * 3;
      positions[base] = p[0] * m - half;
      positions[base + 1] = p[1];
      positions[base + 2] = p[2] * m - half;
      normals[base] = nx;
      normals[base + 2] = nz;
      const dark = c < 2 ? 1 : 0.55;
      colors[base] = toLinear(0.47 * dark);
      colors[base + 1] = toLinear(0.36 * dark);
      colors[base + 2] = toLinear(0.26 * dark);
    });
    const v = e * 4;
    // Seen from outside: turned the other way, only the inside of the far wall showed, as a black wedge (12).
    indices.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], e * 6);
  });
  return { positions, normals, colors, indices };
}

/** Draped footprint for the hover preview: one quad per tile, lifted just above the ground. */
export function buildFootprintMesh(world: TerrainWorld, tiles: Array<{ x: number; z: number }>, lift = 0.35): {
  positions: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
} {
  const m = world.cellMeters;
  const half = (world.size * m) / 2;
  const positions = new Float32Array(tiles.length * 4 * 3);
  const uvs = new Float32Array(tiles.length * 4 * 2);
  const indices = new Uint32Array(tiles.length * 6);
  tiles.forEach((tile, t) => {
    const corners = [
      [tile.x, tile.z],
      [tile.x + 1, tile.z],
      [tile.x, tile.z + 1],
      [tile.x + 1, tile.z + 1],
    ];
    corners.forEach(([cx, cz], c) => {
      const water = world.isWater(tile.x, tile.z) ? world.waterLevelAt(tile.x, tile.z) : -Infinity;
      const base = (t * 4 + c) * 3;
      positions[base] = cx * m - half;
      positions[base + 1] = Math.max(world.cornerHeight(cx, cz), water) + lift;
      positions[base + 2] = cz * m - half;
      uvs[(t * 4 + c) * 2] = cx / 2;
      uvs[(t * 4 + c) * 2 + 1] = cz / 2;
    });
    const v = t * 4;
    indices.set([v, v + 2, v + 3, v, v + 3, v + 1], t * 6);
  });
  return { positions, uvs, indices };
}

/**
 * Where a camera ray meets the ground, in cell units, or null. Marches over the
 * height field (no GPU picking), then refines by bisection.
 */
export function rayHitTerrain(
  world: TerrainWorld,
  origin: { x: number; y: number; z: number },
  direction: { x: number; y: number; z: number },
  maxDistance = 8000,
): { x: number; z: number; y: number } | null {
  const half = (world.size * world.cellMeters) / 2;
  const heightAtScene = (sx: number, sz: number) => {
    const cx = (sx + half) / world.cellMeters;
    const cz = (sz + half) / world.cellMeters;
    if (cx < 0 || cz < 0 || cx > world.size || cz > world.size) return -Infinity;
    const ix = Math.min(world.size - 1, Math.floor(cx));
    const iz = Math.min(world.size - 1, Math.floor(cz));
    const ground = world.heightAt(cx, cz);
    return world.isWater(ix, iz) ? Math.max(ground, world.waterLevelAt(ix, iz)) : ground;
  };
  const step = world.cellMeters / 2;
  let previous = 0;
  for (let t = 0; t <= maxDistance; t += step) {
    const px = origin.x + direction.x * t;
    const py = origin.y + direction.y * t;
    const pz = origin.z + direction.z * t;
    const ground = heightAtScene(px, pz);
    if (py <= ground) {
      let lo = previous;
      let hi = t;
      for (let i = 0; i < 12; i += 1) {
        const mid = (lo + hi) / 2;
        const g = heightAtScene(origin.x + direction.x * mid, origin.z + direction.z * mid);
        if (origin.y + direction.y * mid <= g) hi = mid;
        else lo = mid;
      }
      const hx = origin.x + direction.x * hi;
      const hz = origin.z + direction.z * hi;
      return { x: (hx + half) / world.cellMeters, z: (hz + half) / world.cellMeters, y: origin.y + direction.y * hi };
    }
    previous = t;
    // Ray heading up and above every possible hill: give up early.
    if (direction.y >= 0 && py > 450) return null;
  }
  return null;
}
