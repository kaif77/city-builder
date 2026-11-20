import type { LayerView } from '../engine/layers';
import { CELL_METERS, type TerrainWorld } from '../engine/world';
import type { MeshData } from './terrainMesh';
import { overlayColors, type ColorMode } from './colorBlind';

/**
 * The map-layer tint (map-layers.md): one flat, see-through quad per grid cell whose value is not
 * zero, in a ramp that reads without guessing — green for "fine" and red for "a problem" on the
 * utility layers, pale to deep for the pollution layers. Colour-blind safe: the ramp changes
 * lightness as well as hue, and every layer also carries a legend in words.
 */

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

function rgbOf(hex: string): [number, number, number] {
  const value = parseInt(hex.slice(1), 16);
  return [toLinear(((value >> 16) & 255) / 255), toLinear(((value >> 8) & 255) / 255), toLinear((value & 255) / 255)];
}

const PALE = rgbOf('#e8efd6');
const DEEP = rgbOf('#7a3b1f');
// The land-value ramp (map-layers.md, land-value.md §14): slate for cheap ground, green for a good
// street, gold for the best. Lightness climbs with the value, so it reads without judging hue.
const SLATE = rgbOf('#5d6b7d');
const GOLD = rgbOf('#e0c04a');

const LIFT = 0.09;

export function buildLayerMesh(
  world: TerrainWorld,
  view: LayerView,
  mode: ColorMode = 'normal',
): MeshData {
  const palette = overlayColors(mode);
  const GREEN = rgbOf(palette.ok);
  const AMBER = rgbOf(palette.warn);
  const RED = rgbOf(palette.bad);
  const LUSH = GREEN;
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const { grid, res } = view;
  if (res <= 0) {
    return {
      positions: new Float32Array(0),
      normals: new Float32Array(0),
      colors: new Float32Array(0),
      indices: new Uint32Array(0),
    };
  }
  const half = (world.size * world.cellMeters) / 2;
  const cell = world.size / res;

  const quad = (x: number, z: number, rgb: readonly [number, number, number]) => {
    const x0 = x * cell;
    const x1 = x0 + cell;
    const z0 = z * cell;
    const z1 = z0 + cell;
    const corners: Array<[number, number]> = [
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1],
    ];
    const base = positions.length / 3;
    for (const [cx, cz] of corners) {
      positions.push(cx * CELL_METERS - half, world.surfaceHeightAt(cx, cz) + LIFT, cz * CELL_METERS - half);
      normals.push(0, 1, 0);
      colors.push(rgb[0], rgb[1], rgb[2]);
    }
    indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  };

  for (let z = 0; z < res; z += 1) {
    for (let x = 0; x < res; x += 1) {
      const value = grid[z * res + x];
      if (value <= 0.01) continue;
      if (view.def.ramp === 'problem') {
        // 0.3 and less is the "served" tint, 1 is a problem: mix green → amber → red.
        const t = Math.min(1, Math.max(0, value));
        const rgb: [number, number, number] =
          t < 0.6
            ? [GREEN[0] + (AMBER[0] - GREEN[0]) * (t / 0.6), GREEN[1] + (AMBER[1] - GREEN[1]) * (t / 0.6), GREEN[2] + (AMBER[2] - GREEN[2]) * (t / 0.6)]
            : [AMBER[0] + (RED[0] - AMBER[0]) * ((t - 0.6) / 0.4), AMBER[1] + (RED[1] - AMBER[1]) * ((t - 0.6) / 0.4), AMBER[2] + (RED[2] - AMBER[2]) * ((t - 0.6) / 0.4)];
        quad(x, z, rgb);
      } else if (view.def.ramp === 'value') {
        // 0 is cheap ground, 1 is the most desirable: slate → green → gold.
        const t = Math.min(1, Math.max(0, value));
        const from = t < 0.6 ? SLATE : LUSH;
        const to = t < 0.6 ? LUSH : GOLD;
        const k = t < 0.6 ? t / 0.6 : (t - 0.6) / 0.4;
        quad(x, z, [
          from[0] + (to[0] - from[0]) * k,
          from[1] + (to[1] - from[1]) * k,
          from[2] + (to[2] - from[2]) * k,
        ]);
      } else {
        const t = Math.min(1, value);
        quad(x, z, [PALE[0] + (DEEP[0] - PALE[0]) * t, PALE[1] + (DEEP[1] - PALE[1]) * t, PALE[2] + (DEEP[2] - PALE[2]) * t]);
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
