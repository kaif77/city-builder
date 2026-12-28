import type { LayerDef, LayerView } from '../engine/layers';
import type { BuildingRecord } from '../engine/buildings';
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
const AMBER = rgbOf('#e39a35');
const GOLD = rgbOf('#e0c04a');
const WIND = rgbOf('#ffffff');
/** One wind arrow every so many tiles. */
const WIND_ARROW_TILES = 12;

const LIFT = 0.09;

type Rgb = [number, number, number];
const mix = (from: Rgb, to: Rgb, k: number): Rgb => [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, from[2] + (to[2] - from[2]) * k];

/** The colour of a value on a layer's ramp: the map, the legend and the marked homes all read this one. */
export function layerColor(ramp: LayerDef['ramp'], value: number, mode: ColorMode = 'normal'): Rgb {
  const palette = overlayColors(mode);
  const t = Math.min(1, Math.max(0, value));
  // 0.3 and less is the "served" tint, 1 is a problem: green to amber to red.
  if (ramp === 'problem') return t < 0.6 ? mix(rgbOf(palette.ok), rgbOf(palette.warn), t / 0.6) : mix(rgbOf(palette.warn), rgbOf(palette.bad), (t - 0.6) / 0.4);
  // 0 is cheap ground, 1 is the most desirable: slate to green to gold.
  if (ramp === 'value') return t < 0.6 ? mix(SLATE, rgbOf(palette.ok), t / 0.6) : mix(rgbOf(palette.ok), GOLD, (t - 0.6) / 0.4);
  // Pale, then amber, then deep brown: with only two ends, light haze and heavy smog looked alike.
  return t < 0.5 ? mix(PALE, AMBER, t / 0.5) : mix(AMBER, DEEP, (t - 0.5) / 0.5);
}

/** The same colour for the page. */
export function layerCss(ramp: LayerDef['ramp'], value: number, mode: ColorMode = 'normal'): string {
  const channel = (c: number) => Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055));
  return `rgb(${layerColor(ramp, value, mode).map(channel).join(', ')})`;
}

export function buildLayerMesh(
  world: TerrainWorld,
  view: LayerView,
  mode: ColorMode = 'normal',
  /** How tall a building is drawn; the scene knows, a test can guess. */
  heightOf: (building: BuildingRecord) => number = (building) => Math.max(1, building.floors) * 3.2,
): MeshData {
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
      quad(x, z, layerColor(view.def.ramp, value, mode));
    }
  }

  const face = (corners: ReadonlyArray<readonly [number, number, number]>, normal: Rgb, rgb: Rgb) => {
    const base = positions.length / 3;
    for (const corner of corners) {
      positions.push(corner[0] * CELL_METERS - half, corner[1], corner[2] * CELL_METERS - half);
      normals.push(...normal);
      colors.push(...rgb);
    }
    indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  };
  // A coloured case round each marked building: four walls and a lid, a little bigger than the house.
  for (const { building, value } of view.tall ?? []) {
    const rgb = layerColor(view.def.ramp, value, mode);
    const [x0, x1, z0, z1] = [building.x0 - 0.02, building.x1 + 1.02, building.z0 - 0.02, building.z1 + 1.02];
    const y0 = world.cellHeight(building.x0, building.z0);
    const y1 = y0 + heightOf(building) + 0.4;
    face([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0], rgb);
    face([[x0, y0, z1], [x0, y1, z1], [x1, y1, z1], [x1, y0, z1]], [0, 0, 1], rgb);
    face([[x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z0]], [0, 0, -1], rgb);
    face([[x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [x1, y0, z0]], [1, 0, 0], rgb);
    face([[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], [-1, 0, 0], rgb);
  }
  if (view.wind) {
    // Arrows on the ground that point the way the smoke goes.
    const [wx, wz] = [view.wind.x, view.wind.z];
    const step = WIND_ARROW_TILES;
    for (let z = step / 2; z < world.size; z += step) {
      for (let x = step / 2; x < world.size; x += step) {
        const at = (along: number, across: number): readonly [number, number, number] => {
          const [cx, cz] = [x + wx * along - wz * across, z + wz * along + wx * across];
          return [cx, world.surfaceHeightAt(cx, cz) + LIFT * 4, cz];
        };
        face([at(-3, -0.35), at(1, -0.35), at(1, 0.35), at(-3, 0.35)], [0, 1, 0], WIND);
        face([at(1, -1.2), at(3.2, 0), at(3.2, 0), at(1, 1.2)], [0, 1, 0], WIND);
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
