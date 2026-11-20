import { ZONE_TYPES, zoneAtValue, type ZoneTypeDef } from '../engine/zones';
import { CELL_METERS, type TerrainWorld } from '../engine/world';
import type { MeshData } from './terrainMesh';
import { zoneColor, type ColorMode } from './colorBlind';

/**
 * The zone overlay: one merged, flat, transparent mesh over every zoned cell, rebuilt only
 * when the world changes. Each type paints its own colour and a small colour-blind pattern
 * (dots, grid, diagonal marks or a cross), both from `src/data/zones.json`.
 *
 * The overlay is a single draw call and does no per-frame work, so a zoned map costs nothing
 * beyond its geometry rebuild (zoning spec aspect 12: one overlay, no per-cell draw calls).
 */

const ZONE_LIFT = 0.06;

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

function rgbOf(hex: string): [number, number, number] {
  const value = parseInt(hex.slice(1), 16);
  return [toLinear(((value >> 16) & 255) / 255), toLinear(((value >> 8) & 255) / 255), toLinear((value & 255) / 255)];
}

const ZONE_RGB = new Map<string, [number, number, number]>();

/** Resolve a zone's colour for this mode once, so a whole overlay rebuild parses each hex once. */
function rgbFor(mode: ColorMode, type: ZoneTypeDef): [number, number, number] {
  const key = `${mode}:${type.id}`;
  const cached = ZONE_RGB.get(key);
  if (cached) return cached;
  const rgb = rgbOf(zoneColor(mode, type.id, type.color));
  ZONE_RGB.set(key, rgb);
  return rgb;
}

/** A cell-local square in 0..1 units, drawn a little darker than the zone's own colour. */
interface Mark {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

const MARK_SIZE = 0.12;

function marksFor(pattern: string): Mark[] {
  if (pattern === 'dots') {
    return [
      { x0: 0.22, z0: 0.22, x1: 0.22 + MARK_SIZE, z1: 0.22 + MARK_SIZE },
      { x0: 0.66, z0: 0.22, x1: 0.66 + MARK_SIZE, z1: 0.22 + MARK_SIZE },
      { x0: 0.22, z0: 0.66, x1: 0.22 + MARK_SIZE, z1: 0.66 + MARK_SIZE },
      { x0: 0.66, z0: 0.66, x1: 0.66 + MARK_SIZE, z1: 0.66 + MARK_SIZE },
    ];
  }
  if (pattern === 'grid') {
    return [
      { x0: 0.47, z0: 0.08, x1: 0.53, z1: 0.92 },
      { x0: 0.08, z0: 0.47, x1: 0.92, z1: 0.53 },
    ];
  }
  if (pattern === 'diag') {
    return [
      { x0: 0.14, z0: 0.14, x1: 0.26, z1: 0.26 },
      { x0: 0.38, z0: 0.38, x1: 0.5, z1: 0.5 },
      { x0: 0.62, z0: 0.62, x1: 0.74, z1: 0.74 },
      { x0: 0.26, z0: 0.62, x1: 0.38, z1: 0.74 },
      { x0: 0.62, z0: 0.26, x1: 0.74, z1: 0.38 },
    ];
  }
  // cross
  return [
    { x0: 0.44, z0: 0.16, x1: 0.56, z1: 0.84 },
    { x0: 0.16, z0: 0.44, x1: 0.84, z1: 0.56 },
  ];
}

const PATTERN_MARKS = new Map(ZONE_TYPES.map((type) => [type.id, marksFor(type.pattern)]));

export function buildZoneMesh(
  world: TerrainWorld,
  options: { pattern?: boolean; mode?: ColorMode } = {},
): MeshData {
  const pattern = options.pattern ?? true;
  const mode = options.mode ?? 'normal';
  const positions: number[] = [];
  const colors: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  // The scene is centred on the map, like the terrain and road meshes (0,0 in the middle).
  const half = (world.size * world.cellMeters) / 2;
  const corner = (cx: number, cz: number) => ({
    x: cx * CELL_METERS - half,
    y: world.surfaceHeightAt(cx, cz) + ZONE_LIFT,
    z: cz * CELL_METERS - half,
  });

  /** One flat quad over a cell-local box, in one colour (two triangles, facing up). */
  const quad = (
    x: number,
    z: number,
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    rgb: readonly [number, number, number],
  ) => {
    const a = corner(x + x0, z + z0);
    const b = corner(x + x1, z + z0);
    const c = corner(x + x1, z + z1);
    const d = corner(x + x0, z + z1);
    const base = positions.length / 3;
    for (const point of [a, b, c, d]) {
      positions.push(point.x, point.y, point.z);
      colors.push(rgb[0], rgb[1], rgb[2]);
      normals.push(0, 1, 0);
    }
    indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  };

  for (let z = 0; z < world.size; z += 1) {
    for (let x = 0; x < world.size; x += 1) {
      const value = world.zoneValueAt(x, z);
      if (value === 0) continue;
      const zone = zoneAtValue(value);
      if (!zone) continue;
      const type = ZONE_TYPES.find((entry) => entry.id === zone.typeId);
      const rgb = type ? rgbFor(mode, type) : ([0.5, 0.5, 0.5] as [number, number, number]);
      quad(x, z, 0, 0, 1, 1, rgb);
      if (!pattern) continue;
      const darker: [number, number, number] = [rgb[0] * 0.55, rgb[1] * 0.55, rgb[2] * 0.55];
      for (const mark of PATTERN_MARKS.get(zone.typeId) ?? []) {
        quad(x, z, mark.x0, mark.z0, mark.x1, mark.z1, darker);
      }
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    colors: new Float32Array(colors),
    indices: new Uint32Array(indices),
  };
}
