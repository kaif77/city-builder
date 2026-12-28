import { waitsForTeam } from '../engine/builders';
import { UTILITY_RULES } from '../engine/utilities';
import { CELL_METERS, type TerrainWorld } from '../engine/world';
import { appendCardModel } from './cardModel';
import { plantBase } from './plantBase';
import type { MotionSink } from './buildingModels';
import type { MeshData } from './terrainMesh';
import { SITE_STAGES, stageOf } from './buildingMesh';

/**
 * Phase 4 art: the utility plants and pylons, and the red badges that say a building is missing a
 * utility. All of it is our own simple geometry merged into two buffers, so a city of utilities is
 * still two draw calls (Phase 13 brings the catalogue models and textures).
 */

export type Rgb = [number, number, number];

function toLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function rgbOf(hex: string): Rgb {
  const value = parseInt(hex.slice(1), 16);
  return [toLinear(((value >> 16) & 255) / 255), toLinear(((value >> 8) & 255) / 255), toLinear((value & 255) / 255)];
}

/** Our own palette: power is warm, water blue, sewage grey-brown, garbage olive. */
const CATEGORY_RGB: Record<string, Rgb> = {
  power: rgbOf('#d8b25a'),
  water: rgbOf('#5c9bc4'),
  sewage: rgbOf('#8a7a64'),
  garbage: rgbOf('#94854f'),
};

const ROOF_RGB = rgbOf('#6f665a');
const PYLON_RGB = rgbOf('#8d8f93');
const PLINTH_RGB = rgbOf('#a9a69c');
/** Ground this even under a plant needs no concrete foot. */
const LEVEL_ENOUGH = 0.15;

export interface Buffers {
  positions: number[];
  normals: number[];
  colors: number[];
  indices: number[];
  /** Given only when the scene animates: turning parts and chimneys are listed here. */
  motion?: MotionSink;
}

export function pushQuad(buffers: Buffers, a: number[], b: number[], c: number[], d: number[], rgb: Rgb) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const nx = ab[1] * ac[2] - ab[2] * ac[1];
  const ny = ab[2] * ac[0] - ab[0] * ac[2];
  const nz = ab[0] * ac[1] - ab[1] * ac[0];
  const length = Math.hypot(nx, ny, nz);
  if (length < 1e-9) return;
  const base = buffers.positions.length / 3;
  for (const point of [a, b, c, d]) {
    buffers.positions.push(point[0], point[1], point[2]);
    buffers.normals.push(nx / length, ny / length, nz / length);
    buffers.colors.push(rgb[0], rgb[1], rgb[2]);
  }
  buffers.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

/** A box in map metres, given in cell coordinates (the scene is centred on the map). */
export function box(
  buffers: Buffers,
  half: number,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y0: number,
  y1: number,
  rgb: Rgb,
  top: Rgb = rgb,
) {
  const ax = x0 * CELL_METERS - half;
  const bx = x1 * CELL_METERS - half;
  const az = z0 * CELL_METERS - half;
  const bz = z1 * CELL_METERS - half;
  // Corners are listed so the computed normal points OUT of the box (they used to point in, which
  // culled the top and the walls from the camera and left every plant and service looking hollow).
  pushQuad(buffers, [ax, y1, az], [ax, y1, bz], [bx, y1, bz], [bx, y1, az], top);
  pushQuad(buffers, [ax, y0, bz], [ax, y0, az], [bx, y0, az], [bx, y0, bz], rgb);
  pushQuad(buffers, [ax, y0, az], [ax, y1, az], [bx, y1, az], [bx, y0, az], rgb);
  pushQuad(buffers, [bx, y0, bz], [bx, y1, bz], [ax, y1, bz], [ax, y0, bz], rgb);
  pushQuad(buffers, [ax, y0, bz], [ax, y1, bz], [ax, y1, az], [ax, y0, az], rgb);
  pushQuad(buffers, [bx, y0, az], [bx, y1, az], [bx, y1, bz], [bx, y0, bz], rgb);
}

/**
 * A building site for a service or a plant: a dark base, four corner posts, two rings, and walls
 * that climb inside as the days pass. `stage` is 0 to SITE_STAGES - 1 (see `stageOf`).
 */
/** A plot that waits for a team: bare ground, a low fence round it and a sign (builder-teams.md §6). */
export function drawWaiting(buffers: Buffers, half: number, record: { x0: number; z0: number; x1: number; z1: number }, ground: number) {
  const x0 = record.x0 + 0.08;
  const z0 = record.z0 + 0.08;
  const x1 = record.x1 + 0.92;
  const z1 = record.z1 + 0.92;
  const thin = 0.12 / CELL_METERS;
  box(buffers, half, x0, z0, x1, z1, ground, ground + 0.12, SITE_DARK);
  for (const y of [0.55, 1.05]) {
    for (const z of [z0, z1 - thin]) box(buffers, half, x0, z, x1, z + thin, ground + y, ground + y + 0.2, SITE_LIGHT);
    for (const x of [x0, x1 - thin]) box(buffers, half, x, z0, x + thin, z1, ground + y, ground + y + 0.2, SITE_LIGHT);
  }
  for (const [x, z] of [[x0, z0], [x1 - thin * 2, z0], [x0, z1 - thin * 2], [x1 - thin * 2, z1 - thin * 2]]) box(buffers, half, x, z, x + thin * 2, z + thin * 2, ground, ground + 1.5, SITE_DARK);
  const mid = (x0 + x1) / 2;
  const at = (z0 + z1) / 2;
  box(buffers, half, mid - thin, at, mid + thin, at + thin, ground, ground + 2.4, SITE_DARK);
  box(buffers, half, mid - 1.1 / CELL_METERS, at + thin, mid + 1.1 / CELL_METERS, at + thin * 2, ground + 1.4, ground + 2.7, SITE_LIGHT);
}

export function drawSite(
  buffers: Buffers,
  half: number,
  record: { x0: number; z0: number; x1: number; z1: number },
  ground: number,
  stage: number,
  height: number,
  wall: Rgb,
) {
  const post = 0.32 / CELL_METERS;
  const x0 = record.x0 + 0.1;
  const z0 = record.z0 + 0.1;
  const x1 = record.x1 + 0.9;
  const z1 = record.z1 + 0.9;
  const top = ground + height;
  box(buffers, half, x0 - 0.05, z0 - 0.05, x1 + 0.05, z1 + 0.05, ground, ground + 0.2, SITE_DARK);
  for (const [px, pz] of [[x0, z0], [x1 - post, z0], [x0, z1 - post], [x1 - post, z1 - post]]) {
    box(buffers, half, px, pz, px + post, pz + post, ground, top, SITE_DARK);
  }
  for (const level of [0.45, 0.85]) {
    const y = ground + height * level;
    const t = post * 0.8;
    box(buffers, half, x0, z0, x1, z0 + t, y, y + 0.26, SITE_LIGHT);
    box(buffers, half, x0, z1 - t, x1, z1, y, y + 0.26, SITE_LIGHT);
    box(buffers, half, x0, z0, x0 + t, z1, y, y + 0.26, SITE_LIGHT);
    box(buffers, half, x1 - t, z0, x1, z1, y, y + 0.26, SITE_LIGHT);
  }
  if (stage > 0) {
    box(buffers, half, x0 + post, z0 + post, x1 - post, z1 - post, ground, ground + (height * stage) / SITE_STAGES, wall);
  }
}

const SITE_DARK = rgbOf('#b8a684');
const SITE_LIGHT = rgbOf('#d8c9a8');

export function emptyBuffers(): Buffers {
  return { positions: [], normals: [], colors: [], indices: [] };
}

export function toMesh(buffers: Buffers): MeshData {
  return {
    positions: new Float32Array(buffers.positions),
    normals: new Float32Array(buffers.normals),
    colors: new Float32Array(buffers.colors),
    indices: new Uint32Array(buffers.indices),
  };
}

/** One plant's own simple shape, chosen from the card's `look`. */
function drawPlant(world: TerrainWorld, buffers: Buffers, half: number, record: { x0: number; z0: number; x1: number; z1: number; id?: string; cardId: string; daysLeft?: number; state?: string }) {
  const card = record.cardId;
  const rgb = CATEGORY_RGB[
    card.startsWith('wind') || card === 'solarFarm' || card === 'coalPlant' || card === 'gasPlant' || card === 'hydroDam' || card === 'substation'
      ? 'power'
      : card.startsWith('water')
        ? 'water'
        : card.startsWith('sewage') || card === 'treatmentPonds'
          ? 'sewage'
          : 'garbage'
  ] ?? CATEGORY_RGB.power;
  const { base: ground, low } = plantBase(world, record);
  // On a slope or in the river it stands on a concrete foot that reaches the lowest ground.
  if (ground - low > LEVEL_ENOUGH) box(buffers, half, record.x0 + 0.05, record.z0 + 0.05, record.x1 + 0.95, record.z1 + 0.95, low - 0.3, ground + 0.02, PLINTH_RGB);
  if (record.state === 'constructing' && (record.daysLeft ?? 0) > 0) {
    if (record.id && waitsForTeam(world, record.id)) return drawWaiting(buffers, half, record, ground);
    drawSite(buffers, half, record, ground, stageOf(record.daysLeft ?? 0, UTILITY_RULES.constructionDays), 5, rgb);
    return;
  }
  if (appendCardModel(buffers, world, half, card, record, ground)) return;
  const pad = 0.12;
  const x0 = record.x0 + pad;
  const z0 = record.z0 + pad;
  const x1 = record.x1 + 1 - pad;
  const z1 = record.z1 + 1 - pad;
  const midX = (x0 + x1) / 2;
  const midZ = (z0 + z1) / 2;

  if (card === 'windTurbine') {
    box(buffers, half, midX - 0.15, midZ - 0.15, midX + 0.15, midZ + 0.15, ground, ground + 13, rgb, ROOF_RGB);
    box(buffers, half, midX - 0.1, midZ - 0.35, midX + 0.1, midZ + 0.35, ground + 13, ground + 13.6, ROOF_RGB);
    return;
  }
  if (card === 'solarFarm') {
    for (let i = 0; i < 3; i += 1) {
      const rowZ0 = z0 + 0.4 + i * 1.1;
      box(buffers, half, x0 + 0.3, rowZ0, x1 - 0.3, rowZ0 + 0.7, ground + 0.3, ground + 0.7, rgbOf('#2f4a6b'));
    }
    return;
  }
  if (card === 'coalPlant' || card === 'gasPlant' || card === 'incinerator') {
    box(buffers, half, x0, z0, x1, z1, ground, ground + 6, rgb, ROOF_RGB);
    box(buffers, half, x1 - 1.1, z0 + 0.4, x1 - 0.5, z0 + 1.0, ground, ground + 14, rgbOf('#b8b2a6'));
    return;
  }
  if (card === 'hydroDam') {
    box(buffers, half, x0, z0, x1, z1, ground, ground + 7, rgbOf('#b9b3a7'), ROOF_RGB);
    return;
  }
  if (card === 'waterTower') {
    box(buffers, half, midX - 0.12, midZ - 0.12, midX + 0.12, midZ + 0.12, ground, ground + 7, rgb);
    box(buffers, half, midX - 0.8, midZ - 0.8, midX + 0.8, midZ + 0.8, ground + 7, ground + 10, rgb, ROOF_RGB);
    return;
  }
  if (card === 'landfill') {
    box(buffers, half, x0, z0, x1, z1, ground, ground + 2.4, rgb, rgbOf('#6d6440'));
    return;
  }
  if (card === 'treatmentPonds') {
    box(buffers, half, x0, z0, (x0 + x1) / 2 - 0.2, z1, ground, ground + 0.6, rgbOf('#4a6f6a'));
    box(buffers, half, (x0 + x1) / 2 + 0.2, z0, x1, z1, ground, ground + 0.6, rgbOf('#5b7f74'));
    return;
  }
  box(buffers, half, x0, z0, x1, z1, ground, ground + 4, rgb, ROOF_RGB);
}

/** Every plant and every pylon: one merged, vertex-coloured buffer. */
export function buildUtilityMesh(world: TerrainWorld, motion?: MotionSink): MeshData {
  const buffers = emptyBuffers();
  buffers.motion = motion;
  const half = (world.size * world.cellMeters) / 2;
  for (const record of world.utilities) {
    if (motion) motion.running = record.state === 'running';
    drawPlant(world, buffers, half, record);
  }
  for (const line of world.powerLines) {
    for (const cell of line.cells) {
      const ground = world.cellHeight(cell.x, cell.z);
      const x = cell.x + 0.5;
      const z = cell.z + 0.5;
      box(buffers, half, x - 0.08, z - 0.08, x + 0.08, z + 0.08, ground, ground + 9, PYLON_RGB);
      box(buffers, half, x - 0.7, z - 0.08, x + 0.7, z + 0.08, ground + 8.4, ground + 8.7, PYLON_RGB);
    }
  }
  return toMesh(buffers);
}

/** True when there is anything to draw, so the scene can skip an empty rebuild. */
export function utilityMeshEmpty(world: TerrainWorld): boolean {
  return world.utilities.length === 0 && world.powerLines.length === 0;
}

/** A cheap number that changes when a plant site moves to its next step, so the scene redraws it. */
export function utilitySiteSignature(utilities: readonly { state: string; daysLeft: number }[]): number {
  let sum = 0;
  for (const record of utilities) {
    if (record.state === 'constructing') sum = (sum * 31 + stageOf(record.daysLeft, UTILITY_RULES.constructionDays) + 1) % 1_000_003;
  }
  return sum;
}
