import { lotHasBuilding, lotsOf } from '../engine/lots';
import { CELL_METERS, type TerrainWorld } from '../engine/world';
import type { MeshData } from './terrainMesh';
import { overlayColors, type ColorMode } from './colorBlind';

/**
 * Small markers over lots that are not built on (zoning spec aspect 6). A waiting lot shows a
 * soft amber diamond and is staked out with corner pegs and string, so the plot is seen before its
 * builders come (owner request 2026-12-28); a lot that lost its road shows a red marker. One merged mesh, rebuilt only
 * when the lots change, so thousands of lots are still a single draw call.
 *
 * The shapes are ours: a flat diamond and a short-topped cross, drawn from geometry — no textures.
 */

const MARKER_LIFT = 0.9;
/** Half width and full height of the little standing marker, in metres. */
const MARKER_HALF = 0.55;
const MARKER_HEIGHT = 1.3;

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const rgbOf = (hex: string): [number, number, number] => {
  const value = parseInt(hex.slice(1), 16);
  return [toLinear(((value >> 16) & 255) / 255), toLinear(((value >> 8) & 255) / 255), toLinear((value & 255) / 255)];
};

const WAITING_HEX = '#f0c860';
const BLOCKED_HEX = '#d15b4a';

/** The staked-out plot: how far inside its edge the pegs stand, and their size, in metres. */
const PEG_INSET = 0.7;
const PEG_HALF = 0.14;
const PEG_HEIGHT = 1.1;
const STRING_HEIGHT = 0.8;
const STRING_THICK = 0.12;
const PEG_RGB = rgbOf('#8a6440');
const STRING_RGB = rgbOf('#f4ead2');

export function buildLotMesh(world: TerrainWorld, mode: ColorMode = 'normal'): MeshData {
  // Normal keeps the soft amber / brick red; a colour mode uses its safe warning / problem pair.
  const palette = overlayColors(mode);
  const WAITING_RGB = rgbOf(mode === 'normal' ? WAITING_HEX : palette.warn);
  const BLOCKED_RGB = rgbOf(mode === 'normal' ? BLOCKED_HEX : palette.bad);
  const positions: number[] = [];
  const colors: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const half = (world.size * world.cellMeters) / 2;

  const vertex = (x: number, y: number, z: number, rgb: readonly [number, number, number]) => {
    positions.push(x - half, y, z - half);
    colors.push(rgb[0], rgb[1], rgb[2]);
    normals.push(0, 1, 0);
    return positions.length / 3 - 1;
  };

  /** A standing strip from one ground point to another; the material draws both sides. */
  const panel = (
    ax: number, az: number, bx: number, bz: number, ay: number, by: number, tall: number, rgb: readonly [number, number, number],
  ) => {
    const p = vertex(ax, ay, az, rgb);
    const q = vertex(bx, by, bz, rgb);
    const r = vertex(bx, by + tall, bz, rgb);
    const s = vertex(ax, ay + tall, az, rgb);
    indices.push(p, q, r, p, r, s);
  };

  for (const lot of lotsOf(world)) {
    // A lot with a building on it has nothing to wait for (P-3.4).
    if (lotHasBuilding(world, lot)) continue;
    const cx = (lot.x0 + lot.x1 + 1) / 2;
    const cz = (lot.z0 + lot.z1 + 1) / 2;
    const base = world.surfaceHeightAt(Math.floor(cx), Math.floor(cz)) + MARKER_LIFT;
    const top = base + MARKER_HEIGHT;
    const rgb = lot.state === 'noAccess' ? BLOCKED_RGB : WAITING_RGB;
    const x = cx * CELL_METERS;
    const z = cz * CELL_METERS;
    const h = MARKER_HALF;

    // Two standing panels crossed at right angles, so the marker reads from any camera rotation
    // (a flat diamond on the ground was a speck from the normal zoom — found while playing).
    const a = vertex(x - h, base, z, rgb);
    const b = vertex(x + h, base, z, rgb);
    const c = vertex(x + h, top, z, rgb);
    const d = vertex(x - h, top, z, rgb);
    indices.push(a, b, c, a, c, d, a, c, b, a, d, c);
    const e = vertex(x, base, z - h, rgb);
    const f = vertex(x, base, z + h, rgb);
    const g = vertex(x, top, z + h, rgb);
    const i = vertex(x, top, z - h, rgb);
    indices.push(e, f, g, e, g, i, e, g, f, e, i, g);

    if (lot.state !== 'waiting') continue;
    const corners = [
      [lot.x0, lot.z0, 1, 1],
      [lot.x1 + 1, lot.z0, -1, 1],
      [lot.x1 + 1, lot.z1 + 1, -1, -1],
      [lot.x0, lot.z1 + 1, 1, -1],
    ].map(([gx, gz, inX, inZ]) => ({
      x: gx * CELL_METERS + inX * PEG_INSET,
      y: world.cornerHeight(gx, gz),
      z: gz * CELL_METERS + inZ * PEG_INSET,
    }));
    corners.forEach((peg, index) => {
      panel(peg.x - PEG_HALF, peg.z, peg.x + PEG_HALF, peg.z, peg.y, peg.y, PEG_HEIGHT, PEG_RGB);
      panel(peg.x, peg.z - PEG_HALF, peg.x, peg.z + PEG_HALF, peg.y, peg.y, PEG_HEIGHT, PEG_RGB);
      const next = corners[(index + 1) % corners.length];
      panel(peg.x, peg.z, next.x, next.z, peg.y + STRING_HEIGHT, next.y + STRING_HEIGHT, STRING_THICK, STRING_RGB);
    });
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    colors: new Float32Array(colors),
    indices: new Uint32Array(indices),
  };
}
