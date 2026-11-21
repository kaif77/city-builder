import { TerrainWorld, type ModeId, type SceneryInstance, type TreeInstance } from '../engine/world';

export interface FlatWorldOptions {
  size?: number;
  height?: number;
  mode?: ModeId;
  scenery?: SceneryInstance[];
  /** Cells that hold water at `waterLevel` (ground is dug to height - 2 there). */
  water?: Array<{ x: number; z: number }>;
  waterLevel?: number;
  startBonus?: number;
  trees?: TreeInstance[];
  /** Extra height added to each corner, for bumpy test ground (metres). */
  bumps?: (x: number, z: number) => number;
}

/** A small flat test world: every corner at `height` metres, all grass. */
export function flatWorld(options: FlatWorldOptions = {}): TerrainWorld {
  const size = options.size ?? 32;
  const height = options.height ?? 10;
  const heights = new Float32Array((size + 1) * (size + 1)).fill(height);
  if (options.bumps) {
    for (let z = 0; z <= size; z += 1) {
      for (let x = 0; x <= size; x += 1) heights[z * (size + 1) + x] += options.bumps(x, z);
    }
  }
  const waterLevels = new Float32Array(size * size).fill(-Infinity);
  const waterLevel = options.waterLevel ?? height - 0.5;
  for (const cell of options.water ?? []) {
    for (let dz = 0; dz <= 1; dz += 1) {
      for (let dx = 0; dx <= 1; dx += 1) heights[(cell.z + dz) * (size + 1) + cell.x + dx] = waterLevel - 2;
    }
    waterLevels[cell.z * size + cell.x] = waterLevel;
  }
  return new TerrainWorld({
    meta: {
      mapId: 'test',
      mapNameKey: 'map.greenValley.name',
      mapVersion: 1,
      size,
      seed: 1,
      cityName: 'Test',
      styleId: 'american-hometown',
      mode: options.mode ?? 'classic',
      difficulty: 'casual',
      startYear: 1950,
      startBonus: options.startBonus ?? 0,
    },
    heights,
    types: new Uint8Array(size * size),
    waterLevels,
    trees: options.trees ?? [],
    scenery: options.scenery ?? [],
    start: { x: Math.floor(size / 2), z: Math.floor(size / 2) },
  });
}

export function scenery(id: string, x: number, z: number, w = 1, d = 1): SceneryInstance {
  return { id, nameKey: `scenery.${id}`, x, z, w, d, builtByPlayer: false };
}
