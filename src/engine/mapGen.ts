import { NEW_CITY_OFFSET } from './weather';
import mapsData from '../data/maps.json';
import balance from '../data/balance.json';
import { CELL_METERS, TERRAIN_TYPES, type DifficultyId, type ModeId, type SceneryInstance, type TreeInstance, type WorldInit, type WorldMeta } from './world';
import { mapWorldInit } from './mapWorld';
import type { CustomMap } from './mapEditor';

export interface MapSceneryDef {
  id: string;
  nameKey: string;
  dx: number;
  dz: number;
  w: number;
  d: number;
}

export interface MapDef {
  id: string;
  version: number;
  nameKey: string;
  descKey: string;
  defaultNameKey: string;
  tags: string[];
  sizes: number[];
  seed: number;
  startBonus: number;
  heightmap: {
    kind: 'valley' | 'hills' | 'coast' | 'twinLakes';
    baseHeight: number;
    hillHeight: number;
    noiseScale: number;
    riverWidth?: number;
    riverMeander?: number;
    streamWidth?: number;
    terraces?: boolean;
    baySize?: number;
    seaEdge?: string;
    lakes?: Array<{ x: number; z: number; radius: number }>;
    soil?: string;
  };
  waterBodies: Array<{ kind: string; levelOffset: number }>;
  edgeConnections: Array<{ kind: string; x: number; z: number; labelKey: string }>;
  startHint: { x: number; z: number };
  scenery: MapSceneryDef[];
}

export interface NewCityOptions {
  mapId: string;
  size: number;
  cityName: string;
  styleId: string;
  mode: ModeId;
  difficulty: DifficultyId;
  startYear: number;
  seed?: number;
  /**
   * A player-made map (map-editor.md §7). Its own arrays are the world, so nothing is generated:
   * no heights, no ground types, no water, no trees. Its own start and edges are used as stored.
   */
  customMap?: CustomMap;
}

export const MAPS = mapsData.maps as MapDef[];
/** Upper bound on generated trees (instanced, so cheap to draw). */
const MAX_TREES = 16000;

export function mapById(id: string): MapDef | undefined {
  return MAPS.find((map) => map.id === id);
}

function hash2(ix: number, iz: number, seed: number): number {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function fade(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise(x: number, z: number, seed: number): number {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const fx = fade(x - x0);
  const fz = fade(z - z0);
  const a = hash2(x0, z0, seed);
  const b = hash2(x0 + 1, z0, seed);
  const c = hash2(x0, z0 + 1, seed);
  const d = hash2(x0 + 1, z0 + 1, seed);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

function fbm(x: number, z: number, seed: number, octaves = 4): number {
  let total = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let normal = 0;
  for (let i = 0; i < octaves; i += 1) {
    total += valueNoise(x * frequency, z * frequency, seed + i * 97) * amplitude;
    normal += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return total / normal;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function heightAtCell(def: MapDef, u: number, v: number, seed: number, size: number): number {
  const cfg = def.heightmap;
  const noise = fbm(u * size * cfg.noiseScale, v * size * cfg.noiseScale, seed, 4);
  if (cfg.kind === 'valley') {
    const edge = Math.pow(Math.abs(u - 0.5) * 2, 2) * cfg.hillHeight * 0.55;
    const rolling = (noise - 0.5) * cfg.hillHeight * 0.35;
    return cfg.baseHeight + edge + rolling;
  }
  if (cfg.kind === 'hills') {
    const ridges = Math.abs(noise - 0.5) * 2;
    const terrace = cfg.terraces ? Math.round((cfg.baseHeight + ridges * cfg.hillHeight) / 2) * 2 : 0;
    return cfg.baseHeight + ridges * cfg.hillHeight + (cfg.terraces ? terrace * 0.15 : 0);
  }
  if (cfg.kind === 'coast') {
    const bay = (cfg.baySize ?? 0.3) + 0.12 * Math.sin(u * Math.PI * 2.2);
    const shore = v - bay; // below zero = open sea
    if (shore < 0) return -1.2 + shore * 45 + (noise - 0.5) * 1.5;
    const beach = smoothstep(0, 0.06, shore);
    const inland = smoothstep(bay, 1, v);
    return 0.8 + beach * (cfg.baseHeight - 0.8) + inland * cfg.hillHeight * 0.8 + (noise - 0.5) * 9 * beach;
  }
  // twin lakes
  let height = cfg.baseHeight + (noise - 0.5) * cfg.hillHeight * 0.55;
  for (const lake of cfg.lakes ?? []) {
    const dx = (u - lake.x) * size;
    const dz = (v - lake.z) * size;
    const distance = Math.sqrt(dx * dx + dz * dz);
    const radius = lake.radius * size;
    if (distance < radius) {
      height = Math.min(height, -3 + (distance / radius) * 2.5);
    } else if (distance < radius + 3) {
      height -= (1 - (distance - radius) / 3) * 2.5;
    }
  }
  return height;
}

interface RiverSpec {
  kind: 'river' | 'stream';
  level: number;
  width: number;
  centerAt: (v: number) => number;
}

function riverSpec(def: MapDef): RiverSpec | null {
  const cfg = def.heightmap;
  if (cfg.kind === 'valley') {
    return {
      kind: 'river',
      level: cfg.baseHeight - 1.8,
      width: cfg.riverWidth ?? 2.6,
      centerAt: (v) => 0.5 + Math.sin(v * Math.PI * 2.4) * (cfg.riverMeander ?? 0.1),
    };
  }
  if (cfg.kind === 'hills') {
    return {
      kind: 'stream',
      level: cfg.baseHeight - 1.2,
      width: cfg.streamWidth ?? 0.9,
      centerAt: (v) => 0.72 + Math.sin(v * Math.PI * 1.7) * 0.04,
    };
  }
  return null;
}

function buildHeights(def: MapDef, size: number, seed: number): Float32Array {
  const stride = size + 1;
  const heights = new Float32Array(stride * stride);
  for (let z = 0; z <= size; z += 1) {
    for (let x = 0; x <= size; x += 1) {
      heights[z * stride + x] = heightAtCell(def, x / size, z / size, seed, size);
    }
  }
  return heights;
}

function carveWater(def: MapDef, size: number, heights: Float32Array, waterLevels: Float32Array): void {
  const stride = size + 1;
  const cfg = def.heightmap;
  const seaLevel = balance.terrain.seaLevel;
  // Dig a channel with smooth banks: corners near the centre line drop to the
  // bed and ease back up over a couple of cells, so shorelines follow the land.
  const carveChannel = (level: number, widthCells: number, distanceAt: (u: number, v: number) => number) => {
    const bed = level - 1.6;
    const inner = widthCells / 2;
    const bank = 2.2;
    for (let z = 0; z <= size; z += 1) {
      for (let x = 0; x <= size; x += 1) {
        const distance = distanceAt(x / size, z / size);
        if (distance > inner + bank) continue;
        const t = smoothstep(inner, inner + bank, distance);
        const index = z * stride + x;
        heights[index] = Math.min(heights[index], bed + (Math.max(heights[index], level + 0.4) - bed) * t);
      }
    }
    for (let z = 0; z < size; z += 1) {
      for (let x = 0; x < size; x += 1) {
        if (distanceAt((x + 0.5) / size, (z + 0.5) / size) <= inner + bank) waterLevels[z * size + x] = level;
      }
    }
  };

  if (cfg.kind === 'coast') {
    for (let z = 0; z < size; z += 1) {
      for (let x = 0; x < size; x += 1) {
        const base = z * stride + x;
        const average = (heights[base] + heights[base + 1] + heights[base + stride] + heights[base + stride + 1]) / 4;
        if (average < seaLevel) waterLevels[z * size + x] = seaLevel;
      }
    }
  }

  const river = riverSpec(def);
  if (river) {
    carveChannel(river.level, river.width, (u, v) => Math.abs(u - river.centerAt(v)) * size);
  }

  if (cfg.kind === 'twinLakes') {
    const level = cfg.baseHeight - 2.4;
    for (const lake of cfg.lakes ?? []) {
      carveChannel(level, lake.radius * size * 2, (u, v) => {
        const dx = (u - lake.x) * size;
        const dz = (v - lake.z) * size;
        return Math.sqrt(dx * dx + dz * dz);
      });
    }
  }

  // Any cell whose average ground is under its water level is water.
  for (let z = 0; z < size; z += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = z * size + x;
      if (!Number.isFinite(waterLevels[index])) continue;
      const base = z * stride + x;
      const average = (heights[base] + heights[base + 1] + heights[base + stride] + heights[base + stride + 1]) / 4;
      if (average >= waterLevels[index]) waterLevels[index] = -Infinity;
    }
  }
}

function assignTypes(def: MapDef, size: number, seed: number, heights: Float32Array, waterLevels: Float32Array): Uint8Array {
  const stride = size + 1;
  const types = new Uint8Array(size * size);
  const indexById = new Map(TERRAIN_TYPES.map((type, index) => [type.id, index]));
  const cfg = def.heightmap;
  const seaLevel = balance.terrain.seaLevel;
  for (let z = 0; z < size; z += 1) {
    for (let x = 0; x < size; x += 1) {
      const cell = z * size + x;
      const base = z * stride + x;
      const corners = [heights[base], heights[base + 1], heights[base + stride], heights[base + stride + 1]];
      const height = (corners[0] + corners[1] + corners[2] + corners[3]) / 4;
      const slope = ((Math.max(...corners) - Math.min(...corners)) / CELL_METERS) * 100;
      const u = (x + 0.5) / size;
      const v = (z + 0.5) / size;
      const noise = fbm(u * size * cfg.noiseScale * 1.7, v * size * cfg.noiseScale * 1.7, seed + 555, 3);
      let id = cfg.soil ?? 'grass';

      if (Number.isFinite(waterLevels[cell])) {
        id = cfg.kind === 'coast' ? 'sand' : noise > 0.55 ? 'marsh' : 'wetland';
      } else if (height < seaLevel + 1.4) {
        id = 'sand';
      } else if (height > 150 || slope > 55) {
        id = 'snow';
      } else if (height > 95 || slope > 38) {
        id = 'rock';
      } else if (cfg.kind === 'valley') {
        // Mostly meadow, with field patches on the flat floor and gravel on steep sides.
        id = 'grass';
        if (noise > 0.64 && slope < 10) id = 'farmland';
        if (noise < 0.24 && slope > 6) id = 'clay';
        if (slope > 18) id = 'gravel';
      } else if (cfg.kind === 'hills') {
        id = noise > 0.48 ? 'forest-floor' : 'grass';
        if (noise < 0.2 && slope > 20) id = 'rock';
        if (slope > 30) id = 'gravel';
      } else if (cfg.kind === 'coast') {
        id = height < 4 ? 'sand' : noise > 0.55 ? 'forest-floor' : 'grass';
        if (slope > 25) id = 'rock';
      } else {
        id = noise > 0.55 ? 'forest-floor' : 'grass';
        if (height < seaLevel + 2.2) id = 'wetland';
        if (slope > 28) id = 'gravel';
      }
      types[cell] = indexById.get(id) ?? 0;
    }
  }
  return types;
}

function findStart(def: MapDef, size: number, heights: Float32Array, waterLevels: Float32Array): { x: number; z: number } {
  const stride = size + 1;
  const wantedX = Math.round(def.startHint.x * size);
  const wantedZ = Math.round(def.startHint.z * size);
  const isFlatLand = (x: number, z: number): boolean => {
    if (x < 2 || z < 2 || x >= size - 2 || z >= size - 2) return false;
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        if (Number.isFinite(waterLevels[(z + dz) * size + x + dx])) return false;
        const base = (z + dz) * stride + x + dx;
        const corners = [heights[base], heights[base + 1], heights[base + stride], heights[base + stride + 1]];
        const slope = ((Math.max(...corners) - Math.min(...corners)) / CELL_METERS) * 100;
        if (slope > 10) return false;
      }
    }
    return true;
  };
  for (let radius = 0; radius < Math.max(size, 48); radius += 1) {
    for (let dz = -radius; dz <= radius; dz += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== radius) continue;
        const x = wantedX + dx;
        const z = wantedZ + dz;
        if (isFlatLand(x, z)) return { x, z };
      }
    }
  }
  return { x: Math.floor(size / 2), z: Math.floor(size / 2) };
}

function placeScenery(
  def: MapDef,
  size: number,
  heights: Float32Array,
  waterLevels: Float32Array,
  start: { x: number; z: number },
): SceneryInstance[] {
  const stride = size + 1;
  const placed: SceneryInstance[] = [];
  const occupied = new Set<number>();
  for (const item of def.scenery) {
    let chosen: { x: number; z: number } | null = null;
    for (let radius = 0; radius < 12 && !chosen; radius += 1) {
      for (let dz = -radius; dz <= radius && !chosen; dz += 1) {
        for (let dx = -radius; dx <= radius && !chosen; dx += 1) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== radius) continue;
          const x = start.x + item.dx + dx;
          const z = start.z + item.dz + dz;
          if (x < 0 || z < 0 || x + item.w > size || z + item.d > size) continue;
          let ok = true;
          for (let ox = 0; ox < item.w && ok; ox += 1) {
            for (let oz = 0; oz < item.d && ok; oz += 1) {
              const index = (z + oz) * size + x + ox;
              if (occupied.has(index)) ok = false;
              if (Number.isFinite(waterLevels[index])) ok = false;
              const base = (z + oz) * stride + x + ox;
              const corners = [heights[base], heights[base + 1], heights[base + stride], heights[base + stride + 1]];
              const slope = ((Math.max(...corners) - Math.min(...corners)) / CELL_METERS) * 100;
              if (slope > 14) ok = false;
            }
          }
          if (ok) chosen = { x, z };
        }
      }
    }
    if (!chosen) continue;
    for (let ox = 0; ox < item.w; ox += 1) {
      for (let oz = 0; oz < item.d; oz += 1) occupied.add((chosen.z + oz) * size + chosen.x + ox);
    }
    placed.push({
      id: item.id,
      nameKey: item.nameKey,
      x: chosen.x,
      z: chosen.z,
      w: item.w,
      d: item.d,
      builtByPlayer: false,
    });
  }
  return placed;
}

function placeTrees(
  size: number,
  seed: number,
  heights: Float32Array,
  waterLevels: Float32Array,
  types: Uint8Array,
  scenery: SceneryInstance[],
  start: { x: number; z: number },
): TreeInstance[] {
  const stride = size + 1;
  const trees: TreeInstance[] = [];
  const occupied = new Set<number>();
  for (const item of scenery) {
    for (let dx = 0; dx < item.w; dx += 1) {
      for (let dz = 0; dz < item.d; dz += 1) occupied.add((item.z + dz) * size + item.x + dx);
    }
  }
  for (let z = 2; z < size - 2; z += 1) {
    for (let x = 2; x < size - 2; x += 1) {
      const index = z * size + x;
      if (occupied.has(index) || Number.isFinite(waterLevels[index])) continue;
      const dx = x - start.x;
      const dz = z - start.z;
      if (dx * dx + dz * dz < 64) continue;
      const type = TERRAIN_TYPES[types[index]] ?? TERRAIN_TYPES[0];
      // Trees grow in woods: a slow noise decides where the woods are.
      const wood = fbm(x * 0.06, z * 0.06, seed + 4242, 3);
      const chance = type.treeGrowth * (0.015 + 0.8 * smoothstep(0.5, 0.7, wood));
      const roll = hash2(x, z, seed + 9001);
      if (roll > chance) continue;
      const base = z * stride + x;
      const corners = [heights[base], heights[base + 1], heights[base + stride], heights[base + stride + 1]];
      const slope = ((Math.max(...corners) - Math.min(...corners)) / CELL_METERS) * 100;
      if (slope > 26) continue;
      trees.push({
        x: x + 0.5,
        z: z + 0.5,
        height: 1.2 + hash2(x, z, seed + 13) * 1.5,
        variant: Math.floor(hash2(x, z, seed + 17) * 3),
      });
      if (trees.length >= MAX_TREES) return trees;
    }
  }
  return trees;
}

/** Deterministic map generation. Same map, size and seed always give the same world. */
export function generateWorldData(options: NewCityOptions): WorldInit {
  if (options.customMap) {
    const map = options.customMap;
    if (options.size !== map.size) throw new Error(`Map ${map.id} is ${map.size}, not ${options.size}`);
    return mapWorldInit(map, {
      cityName: options.cityName,
      mode: options.mode,
      styleId: options.styleId,
      startYear: options.startYear,
    });
  }
  const def = mapById(options.mapId);
  if (!def) throw new Error(`Unknown map: ${options.mapId}`);
  if (!def.sizes.includes(options.size)) throw new Error(`Map ${def.id} does not offer size ${options.size}`);
  const seed = options.seed ?? def.seed;
  const size = options.size;
  const heights = buildHeights(def, size, seed);
  const waterLevels = new Float32Array(size * size).fill(-Infinity);
  carveWater(def, size, heights, waterLevels);
  const types = assignTypes(def, size, seed, heights, waterLevels);
  const start = findStart(def, size, heights, waterLevels);
  const scenery = placeScenery(def, size, heights, waterLevels, start);
  const trees = placeTrees(size, seed, heights, waterLevels, types, scenery, start);
  const meta: WorldMeta = {
    mapId: def.id,
    mapNameKey: def.nameKey,
    mapVersion: def.version,
    size,
    seed,
    cityName: options.cityName,
    styleId: options.styleId,
    mode: options.mode,
    difficulty: options.difficulty,
    startYear: options.startYear,
    calendarOffset: NEW_CITY_OFFSET,
    startBonus: def.startBonus,
  };
  return {
    meta,
    heights,
    types,
    waterLevels,
    trees,
    scenery,
    start,
    edgeConnections: def.edgeConnections.map((edge) => ({
      kind: edge.kind,
      x: Math.round(edge.x * size),
      z: Math.round(edge.z * size),
      labelKey: edge.labelKey,
    })),
  };
}

export function thumbnailSeed(mapId: string): number {
  return mapById(mapId)?.seed ?? 1;
}
