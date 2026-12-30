import { TREE_HEIGHT, type Plant } from './nature';
import { waitsForTeam } from '../engine/builders';
import { buildingWrongZone, constructionDaysForSize, type BuildingRecord } from '../engine/buildings';
import { modelForCard, placedCard } from '../engine/placedBuildings';
import { styleLook } from '../engine/styles';
import { solveUtilities } from '../engine/utilities';
import { CELL_METERS, type TerrainWorld } from '../engine/world';
import {
  hash01,
  houseWindow,
  seedOf,
  windowThreshold,
  WINDOW_GLOW,
  glowQuad,
  type GlowBuffers,
} from './nightLights';
import { dressLevel } from './levelLook';
import { PLOT_EDGE, type HomeColour, type HomePart, type HomeShape } from './plotParts';
import type { MeshData } from './terrainMesh';
import { modelInfo, type ModelItem } from './cityModels';
import { parkedCar, type ParkedCar } from './vehicleFleet';
import { modelPaint, plotGrounds, plotOf, type ZonePiece } from './zoneModels';
import { appendBakedGlow, appendBakedModel, bakedModel, rgbOf, yawFor, type MotionSink } from './buildingModels';

/**
 * Every building of the city in one merged mesh (aspect 16 of `docs/specs/buildings.md`), except the walls
 * of those that grew on a zone: they are catalogue models drawn as shared copies (`cityModels.ts`), and this
 * builder only says which model stands where, and draws the grounds around them, the building sites and the
 * marks. A building placed by hand is its card's model, or our own simple shape when it was stretched.
 */

const FLOOR_HEIGHT = 3.2;
const WALL_INSET = 0.7;
const SCAFFOLD_POST = 0.32;

/** Wall, roof/trim and accent colour per zone type. Ours, not copied from anywhere. */
const LOOK: Record<string, { wall: string; roof: string; accent: string }> = {
  homes: { wall: '#d3b48d', roof: '#8a5a45', accent: '#b4715a' },
  shops: { wall: '#c3cfd9', roof: '#7f8b96', accent: '#4b7fbf' },
  offices: { wall: '#d5d7db', roof: '#6f7480', accent: '#7a6fb5' },
  industry: { wall: '#c0ae93', roof: '#7d6a55', accent: '#8a6a4a' },
};

const SCAFFOLD = rgbOf('#d8c9a8');
const SCAFFOLD_DARK = rgbOf('#b8a684');
// An abandoned building (P-7.3): grey walls, a dark roof and bare planks over the openings.
const BOARD_WALL = '#6d6a60';
const BOARD_ROOF = '#4a4740';
const BOARD_PLANK = '#8a6d47';
const WRONG_ZONE = rgbOf('#c75a4a');
/** The door on the front face, and the step under it: ours, darker than every wall colour. */
const DOOR = rgbOf('#5a4636');
const DOOR_STEP = rgbOf('#b9ad9a');

/**
 * A placed building's own look (the card and variant the player picked), a grown building's
 * district style pen (Phase 13), or the zone's own colour when a building has neither.
 */
function lookFor(building: BuildingRecord): { wall: string; roof: string; accent: string } {
  if (building.cardId) {
    const card = placedCard(building.cardId);
    const looks = card?.looks;
    if (looks && looks.length > 0) return looks[building.variant % looks.length];
  }
  if (building.styleId) return styleLook(building.styleId, building.typeId);
  return LOOK[building.typeId] ?? LOOK.homes;
}

interface Buffers {
  /** Walls that carry windows: where their vertices start, and two numbers for each (see `facade`). */
  facades?: Array<{ start: number; data: number[] }>;
  positions: number[];
  normals: number[];
  colors: number[];
  indices: number[];
  motion?: MotionSink;
  /** Garden trees, which the scene draws together with the woods (`nature.ts`). */
  plants?: Plant[];
  /** Cars in the car parks, which the scene draws like the ones in the streets (`vehicleFleet.ts`). */
  cars?: ParkedCar[];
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

/** A quad given counter-clockwise seen from outside, split into two triangles. */
function pushQuad(
  buffers: Buffers,
  a: number[],
  b: number[],
  c: number[],
  d: number[],
  rgb: readonly [number, number, number],
) {
  pushTriangle(buffers, a, b, c, rgb);
  pushTriangle(buffers, a, c, d, rgb);
}

/** An axis-aligned box standing on `base` at (cx, cz). */
function pushBox(
  buffers: Buffers,
  cx: number,
  base: number,
  cz: number,
  width: number,
  height: number,
  depth: number,
  rgb: readonly [number, number, number],
) {
  const hx = width / 2;
  const hz = depth / 2;
  const y0 = base;
  const y1 = base + height;
  const p = (x: number, y: number, z: number) => [cx + x, y, cz + z];
  // +X, -X
  pushQuad(buffers, p(hx, y0, -hz), p(hx, y1, -hz), p(hx, y1, hz), p(hx, y0, hz), rgb);
  pushQuad(buffers, p(-hx, y0, hz), p(-hx, y1, hz), p(-hx, y1, -hz), p(-hx, y0, -hz), rgb);
  // +Y, -Y
  pushQuad(buffers, p(-hx, y1, hz), p(hx, y1, hz), p(hx, y1, -hz), p(-hx, y1, -hz), rgb);
  pushQuad(buffers, p(-hx, y0, -hz), p(hx, y0, -hz), p(hx, y0, hz), p(-hx, y0, hz), rgb);
  // +Z, -Z
  pushQuad(buffers, p(-hx, y0, hz), p(hx, y0, hz), p(hx, y1, hz), p(-hx, y1, hz), rgb);
  pushQuad(buffers, p(hx, y0, -hz), p(-hx, y0, -hz), p(-hx, y1, -hz), p(hx, y1, -hz), rgb);
}

/** Metres of wall for each column of windows. */
const WINDOW_SPACING = 3.2;

/** How many columns and floors of windows a wall carries. */
function windowGrid(span: number, height: number): { cols: number; rows: number } {
  return { cols: Math.max(1, Math.round(span / WINDOW_SPACING)), rows: Math.max(1, Math.round(height / FLOOR_HEIGHT)) };
}

/** A box whose four walls carry windows. */
function pushWalls(
  buffers: Buffers,
  cx: number,
  base: number,
  cz: number,
  width: number,
  height: number,
  depth: number,
  rgb: readonly [number, number, number],
) {
  const start = buffers.positions.length / 3;
  pushBox(buffers, cx, base, cz, width, height, depth, rgb);
  const data: number[] = [];
  for (let index = start; index < buffers.positions.length / 3; index += 1) {
    const nx = buffers.normals[index * 3];
    const nz = buffers.normals[index * 3 + 2];
    if (Math.abs(nx) + Math.abs(nz) < 0.5) {
      data.push(-1, -1);
      continue;
    }
    const alongX = Math.abs(nz) > 0.5;
    const span = alongX ? width : depth;
    const from = alongX ? cx - width / 2 : cz - depth / 2;
    const { cols, rows } = windowGrid(span, height);
    const along = (buffers.positions[index * 3 + (alongX ? 0 : 2)] - from) / span;
    const up = (buffers.positions[index * 3 + 1] - base) / height;
    data.push(Math.min(1, Math.max(0, along)) * cols, up * rows);
  }
  buffers.facades?.push({ start, data });
}

function blend(a: readonly [number, number, number], b: readonly [number, number, number], share: number): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share, a[2] + (b[2] - a[2]) * share];
}

/** A gable roof along X: two slopes and two triangular ends, sitting on top of the walls. */
function pushGable(
  buffers: Buffers,
  cx: number,
  top: number,
  cz: number,
  width: number,
  depth: number,
  height: number,
  rgb: readonly [number, number, number],
) {
  const hx = width / 2;
  const hz = depth / 2;
  const y = top;
  const ridge = top + height;
  const p = (x: number, py: number, z: number) => [cx + x, py, cz + z];
  // +Z slope
  pushQuad(buffers, p(-hx, y, hz), p(hx, y, hz), p(hx, ridge, 0), p(-hx, ridge, 0), rgb);
  // -Z slope
  pushQuad(buffers, p(hx, y, -hz), p(-hx, y, -hz), p(-hx, ridge, 0), p(hx, ridge, 0), rgb);
  // Ends
  pushTriangle(buffers, p(hx, y, hz), p(hx, y, -hz), p(hx, ridge, 0), rgb);
  pushTriangle(buffers, p(-hx, y, -hz), p(-hx, y, hz), p(-hx, ridge, 0), rgb);
}

/**
 * The front door and its step, on the side the building faces (P-3.5 step 3). The front is saved
 * as N/E/S/W the same way a grown lot's is, so the door follows the street it was placed against.
 */
function pushDoor(
  buffers: Buffers,
  cx: number,
  base: number,
  cz: number,
  width: number,
  depth: number,
  front: string,
) {
  const doorWidth = Math.min(1.4, Math.max(0.9, width * 0.3));
  const doorHeight = Math.min(2.4, Math.max(2, FLOOR_HEIGHT * 0.72));
  const out = 0.12;
  if (front === 'N' || front === 'S') {
    const z = cz + (front === 'S' ? depth / 2 + out / 2 : -depth / 2 - out / 2);
    pushBox(buffers, cx, base, z, doorWidth, doorHeight, out, DOOR);
    pushBox(buffers, cx, base - 0.12, z + (front === 'S' ? 0.45 : -0.45), doorWidth + 0.5, 0.18, 0.9, DOOR_STEP);
    return;
  }
  const x = cx + (front === 'E' ? width / 2 + out / 2 : -width / 2 - out / 2);
  pushBox(buffers, x, base, cz, out, doorHeight, doorWidth, DOOR);
  pushBox(buffers, x + (front === 'E' ? 0.45 : -0.45), base - 0.12, cz, 0.9, 0.18, doorWidth + 0.5, DOOR_STEP);
}

/** A scaffold: four corner posts and two rings, which is what a building site looks like. */
function pushScaffold(
  buffers: Buffers,
  cx: number,
  base: number,
  cz: number,
  width: number,
  height: number,
  depth: number,
) {
  const hx = width / 2 - SCAFFOLD_POST / 2;
  const hz = depth / 2 - SCAFFOLD_POST / 2;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      pushBox(buffers, cx + sx * hx, base, cz + sz * hz, SCAFFOLD_POST, height, SCAFFOLD_POST, SCAFFOLD_DARK);
    }
  }
  for (const level of [0.45, 0.85]) {
    const y = base + height * level;
    pushBox(buffers, cx, y, cz - hz, width, SCAFFOLD_POST * 0.8, SCAFFOLD_POST * 0.8, SCAFFOLD);
    pushBox(buffers, cx, y, cz + hz, width, SCAFFOLD_POST * 0.8, SCAFFOLD_POST * 0.8, SCAFFOLD);
    pushBox(buffers, cx - hx, y, cz, SCAFFOLD_POST * 0.8, SCAFFOLD_POST * 0.8, depth, SCAFFOLD);
    pushBox(buffers, cx + hx, y, cz, SCAFFOLD_POST * 0.8, SCAFFOLD_POST * 0.8, depth, SCAFFOLD);
  }
}

/** Lit windows on one wall at most: enough to read as a lived-in block, few enough for a big city. */
const PANES_PER_FACE = 9;

/**
 * Night windows (day-night §2): lit panes on every face of a finished building. Each pane takes its
 * own switch-on point from a hash of the building and pane, so a street lights up one window at a
 * time through dusk instead of all at once, and some rooms stay dark all night.
 */
function pushWindows(
  glow: GlowBuffers | undefined,
  building: BuildingRecord,
  cx: number,
  base: number,
  cz: number,
  width: number,
  depth: number,
  height: number,
): void {
  if (!glow) return;
  const seed = seedOf(building.id);
  // Panes stand 5 cm proud of the wall, so they never fight the wall for the same pixel.
  const out = 0.05;
  for (let face = 0; face < 4; face += 1) {
    const span = face < 2 ? width : depth;
    const { cols, rows } = windowGrid(span, height);
    const cells = cols * rows;
    const wanted = Math.min(PANES_PER_FACE, cells);
    // Step through the wall's windows so the lit ones are spread over it, each on a real window.
    const first = Math.floor(hash01(seed + face * 104729) * cells);
    for (let pane = 0; pane < wanted; pane += 1) {
        const key = seed + (pane + 1) * 7919 + face * 104729;
        if (hash01(key) > 0.8) continue; // this room is dark tonight
        const threshold = windowThreshold(key + 977);
        const cell = (first + Math.floor((pane * cells) / wanted)) % cells;
        const along = span * (((cell % cols) + 0.5) / cols - 0.5);
        const floor = height / rows;
        const y0 = base + floor * (Math.floor(cell / cols) + 0.3);
        const y1 = y0 + floor * 0.5;
        const halfW = (span / cols) * 0.23;
        if (face === 0) {
          const z = cz + depth / 2 + out;
          glowQuad(glow, [cx + along - halfW, y0, z], [cx + along + halfW, y0, z], [cx + along + halfW, y1, z], [cx + along - halfW, y1, z], WINDOW_GLOW, threshold);
        } else if (face === 1) {
          const z = cz - depth / 2 - out;
          glowQuad(glow, [cx + along + halfW, y0, z], [cx + along - halfW, y0, z], [cx + along - halfW, y1, z], [cx + along + halfW, y1, z], WINDOW_GLOW, threshold);
        } else if (face === 2) {
          const x = cx + width / 2 + out;
          glowQuad(glow, [x, y0, cz + along + halfW], [x, y0, cz + along - halfW], [x, y1, cz + along - halfW], [x, y1, cz + along + halfW], WINDOW_GLOW, threshold);
        } else {
          const x = cx - width / 2 - out;
          glowQuad(glow, [x, y0, cz + along - halfW], [x, y0, cz + along + halfW], [x, y1, cz + along + halfW], [x, y1, cz + along - halfW], WINDOW_GLOW, threshold);
        }
    }
  }
}

/** Flower beds, signs, flags and parked cars. */
const BRIGHT = [rgbOf('#b8483a'), rgbOf('#2f6f8f'), rgbOf('#3f7a52'), rgbOf('#d09a33'), rgbOf('#74507f')];
const HOME_COLOURS = {
  trim: rgbOf('#f3efe4'),
  stone: rgbOf('#b7b2a6'),
  brick: rgbOf('#8f4f3b'),
  path: rgbOf('#cdbf9f'),
  hedge: rgbOf('#4f7a3a'),
  leaf: rgbOf('#6b9a4a'),
  trunk: rgbOf('#6b4a30'),
  glass: rgbOf('#5d7f92'),
  steel: rgbOf('#9aa1a6'),
  dark: rgbOf('#5c5d5f'),
} as const;
/** On ground steeper than this across the plot the yard is left out: fences would hang in the air. */
const YARD_MAX_DROP = 1.2;
/** Ground this even across a plot needs no plinth. */
const LEVEL_ENOUGH = 0.15;

/** The grounds of a zoned plot and what the building's level adds, around the models that stand on it. */
function plotShape(building: BuildingRecord, pieces: readonly ZonePiece[], seed: number, plotW: number, plotD: number): HomeShape | null {
  // The biggest model carries the marks and the additions.
  const main = [...pieces].sort((a, b) => b.w * b.d - a.w * a.d)[0];
  const info = main && modelInfo(main.model);
  if (!info) return null;
  const shape: HomeShape = {
    parts: plotGrounds(building.typeId, seed, pieces, plotD / CELL_METERS),
    body: { ...info.frame, x: main.x + info.frame.x, z: main.z + info.frame.z },
    top: { ...info.top, x: main.x + info.top.x, z: main.z + info.top.z },
    plinths: pieces.map(({ x, z, w, d }) => ({ x, z, w, d })),
  };
  if (building.state !== 'abandoned') return dressLevel(shape, building.typeId, seed, plotW, plotD, building.level);
  // P-7.3: planks across the street side, so an empty block reads at a glance.
  for (const piece of pieces) {
    const { frame } = modelInfo(piece.model)!;
    const face = Math.min(piece.z + frame.z + frame.d / 2 + 0.25, plotD / 2 - PLOT_EDGE);
    for (const up of [1.3, 2.3]) {
      const plank: HomePart = { kind: 'box', x: piece.x + frame.x, y: up, z: face, w: frame.w * 0.8, h: 0.35, d: 0.22, colour: 'trunk' };
      shape.parts.push(plank);
    }
  }
  return shape;
}

function pushPlant(
  buffers: Buffers, cx: number, y: number, cz: number, w: number, h: number, pointed: boolean, rgb: readonly [number, number, number],
) {
  const sides = 6;
  const middle = pointed ? y : y + h * 0.45;
  for (let i = 0; i < sides; i += 1) {
    const a = (i / sides) * Math.PI * 2;
    const b = ((i + 1) / sides) * Math.PI * 2;
    const from = [cx + (Math.cos(a) * w) / 2, middle, cz + (Math.sin(a) * w) / 2];
    const to = [cx + (Math.cos(b) * w) / 2, middle, cz + (Math.sin(b) * w) / 2];
    pushTriangle(buffers, to, from, [cx, y + h, cz], rgb);
    if (!pointed) pushTriangle(buffers, from, to, [cx, y, cz], rgb);
  }
}

/** A chimney, a tank or a pipe: eight sides and a lid. */
function pushDrum(buffers: Buffers, cx: number, y: number, cz: number, w: number, h: number, rgb: readonly [number, number, number]) {
  const sides = 8;
  for (let i = 0; i < sides; i += 1) {
    const a = (i / sides) * Math.PI * 2;
    const b = ((i + 1) / sides) * Math.PI * 2;
    const at = (angle: number, py: number) => [cx + (Math.cos(angle) * w) / 2, py, cz + (Math.sin(angle) * w) / 2];
    pushQuad(buffers, at(b, y), at(a, y), at(a, y + h), at(b, y + h), rgb);
    pushTriangle(buffers, at(b, y + h), at(a, y + h), [cx, y + h, cz], rgb);
  }
}

/** Turn a spot in the plot's own frame (+z is the street side) towards the street it faces. */
function turned(front: string | null, x: number, z: number): [number, number] {
  if (front === 'N') return [-x, -z];
  if (front === 'E') return [z, -x];
  if (front === 'W') return [-z, x];
  return [x, z];
}

/** From this height on (metres) a round or pointed plant in a garden is a tree and not a shrub. */
const GARDEN_TREE = 2;

/** Draw a grown building's parts. `low` is the lowest ground under the plot, for the foundation and the yard. */
function pushHome(
  buffers: Buffers,
  world: TerrainWorld,
  shape: HomeShape,
  front: string | null,
  at: { cx: number; cz: number; base: number; low: number; half: number },
  colours: Record<HomeColour, readonly [number, number, number]>,
) {
  const sideways = front === 'E' || front === 'W';
  const drop = at.base - at.low;
  // On a slope each model stands on a plinth that reaches down to the lowest ground, so nothing floats.
  if (drop > LEVEL_ENOUGH) {
    for (const lot of shape.plinths) {
      const [px, pz] = turned(front, lot.x, lot.z);
      pushBox(buffers, at.cx + px, at.low - 0.2, at.cz + pz, (sideways ? lot.d : lot.w) - 0.1, drop + 0.22, (sideways ? lot.w : lot.d) - 0.1, colours.stone);
    }
  }
  for (const part of shape.parts) {
    if (part.yard && drop > YARD_MAX_DROP) continue;
    const [px, pz] = turned(front, part.x, part.z);
    const x = at.cx + px;
    const z = at.cz + pz;
    const w = sideways ? part.d : part.w;
    const d = sideways ? part.w : part.d;
    const rgb = colours[part.colour];
    const ground = part.yard ? world.surfaceHeightAt(Math.floor((x + at.half) / CELL_METERS), Math.floor((z + at.half) / CELL_METERS)) : at.base;
    if (part.kind === 'car') {
      const [dx, dz] = turned(front, 0, 1);
      buffers.cars?.push(parkedCar(x, ground + part.y, z, Math.atan2(dx, dz)));
    } else if (part.kind === 'walls') pushWalls(buffers, x, ground + part.y, z, w, part.h, d, rgb);
    else if (part.kind === 'box') {
      // Yard pieces go a little into the ground, so gentle slopes show no gap.
      const sink = part.yard ? 0.3 : 0;
      pushBox(buffers, x, ground + part.y - sink, z, w, part.h + sink, d, rgb);
    } else if (part.kind === 'drum') pushDrum(buffers, x, ground + part.y, z, part.w, part.h, rgb);
    else if (buffers.plants && part.yard && part.h > GARDEN_TREE) {
      const tall = part.y + part.h;
      const seed = Math.round(x * 7 + z * 13 + 1e5);
      buffers.plants.push({ kind: part.kind === 'cone' ? 'pine' : seed % 3 ? 'broad' : 'slim', x, y: ground, z, size: (tall * 1.25) / TREE_HEIGHT, seed });
    } else pushPlant(buffers, x, ground + part.y, z, part.w, part.h, part.kind === 'cone', rgb);
  }
}

/** One home's finished triangles, kept so that a new house elsewhere does not work out the whole city again. */
interface HomeChunk {
  key: string;
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  indices: Uint32Array;
  facade: Float32Array;
  plants: Plant[];
  cars: ParkedCar[];
}
const homeChunks = new WeakMap<BuildingRecord, HomeChunk>();

/** Two numbers a corner: which window column and floor it is at, or -1 where there are no windows. */
function facadeOf(buffers: Buffers): Float32Array {
  const facade = new Float32Array((buffers.positions.length / 3) * 2).fill(-1);
  for (const part of buffers.facades ?? []) facade.set(part.data, part.start * 2);
  return facade;
}

/** The home as drawn last time, or drawn afresh when anything it is made from has changed. */
function homeChunk(building: BuildingRecord, key: string, draw: (buffers: Buffers) => void): HomeChunk {
  const kept = homeChunks.get(building);
  if (kept?.key === key) return kept;
  const buffers: Buffers = { positions: [], normals: [], colors: [], indices: [], facades: [], plants: [], cars: [] };
  draw(buffers);
  const chunk: HomeChunk = {
    key,
    positions: new Float32Array(buffers.positions),
    normals: new Float32Array(buffers.normals),
    colors: new Float32Array(buffers.colors),
    indices: new Uint32Array(buffers.indices),
    facade: facadeOf(buffers),
    plants: buffers.plants!,
    cars: buffers.cars!,
  };
  homeChunks.set(building, chunk);
  return chunk;
}

/** How many visible steps a building site goes through before it is finished. */
export const SITE_STAGES = 5;

/**
 * How far along a building site is, as a step from 0 to SITE_STAGES - 1. The mesh is rebuilt only
 * when this changes, so a site visibly fills in as the days pass without a rebuild every frame.
 */
export function siteStage(building: Pick<BuildingRecord, 'daysLeft' | 'cells' | 'floors'>): number {
  return stageOf(building.daysLeft, constructionDaysForSize(building.cells.length, building.floors));
}

/** The same step for any site: services and utilities pass their own total days. */
export function stageOf(daysLeft: number, totalDays: number): number {
  const total = Math.max(0.01, totalDays);
  const done = Math.min(1, Math.max(0, 1 - daysLeft / total));
  return Math.min(SITE_STAGES - 1, Math.floor(done * SITE_STAGES));
}

/** A cheap number that changes whenever any site moves to its next step. */
export function siteStageSignature(buildings: readonly BuildingRecord[]): number {
  let sum = 0;
  for (const building of buildings) {
    if (building.state === 'constructing') sum = (sum * 31 + siteStage(building) + 1) % 1_000_003;
  }
  return sum;
}

/**
 * The finished buildings nobody has a light on in: no power, or a home with nobody living in it. They
 * keep dark windows at night and their chimneys stand cold (play-test 2026-12-27: a town with no power
 * plant used to light up at dusk like any other).
 */
export function darkBuildings(world: TerrainWorld): Set<string> {
  const supply = solveUtilities(world).byBuilding;
  const dark = new Set<string>();
  for (const building of world.buildings) {
    if (building.state !== 'built') continue;
    const empty = building.typeId === 'homes' && building.residents <= 0;
    if (empty || supply[building.id]?.power === false) dark.add(building.id);
  }
  return dark;
}

export function buildBuildingMesh(
  world: TerrainWorld,
  glowTarget?: GlowBuffers,
  motion?: MotionSink,
  dark: ReadonlySet<string> = new Set(),
  models: ModelItem[] = [],
  plants: Plant[] = [],
  cars: ParkedCar[] = [],
): MeshData {
  const buffers: Buffers = { positions: [], normals: [], colors: [], indices: [], motion, facades: [] };
  const half = (world.size * world.cellMeters) / 2;
  const homes: HomeChunk[] = [];

  for (const building of world.buildings) {
    const awake = building.state === 'built' && !dark.has(building.id);
    const glow = awake ? glowTarget : undefined;
    if (motion) motion.running = awake;
    const look = lookFor(building);
    const abandoned = building.state === 'abandoned';
    const pieces = plotOf(building);
    const seed = seedOf(building.id);
    const wall = rgbOf(abandoned ? BOARD_WALL : look.wall);
    const roof = rgbOf(abandoned ? BOARD_ROOF : look.roof);
    const accent = rgbOf(abandoned ? BOARD_PLANK : look.accent);

    // A small building on a big lot keeps a yard around it: only the tall forms fill the lot.
    // (A 4-cell-wide "detached house" drawn wall to wall read as a barn while playing.)
    const spanX = building.x1 - building.x0 + 1;
    const spanZ = building.z1 - building.z0 + 1;
    const cappedCells =
      building.form === 'house' ? 2 : building.form === 'row' ? 2 : building.form === 'shop' ? 3 : Infinity;
    const width = Math.min(spanX, cappedCells) * CELL_METERS - WALL_INSET * 2;
    const depth = Math.min(spanZ, cappedCells) * CELL_METERS - WALL_INSET * 2;
    const cx = ((building.x0 + building.x1 + 1) / 2) * CELL_METERS - half;
    const cz = ((building.z0 + building.z1 + 1) / 2) * CELL_METERS - half;
    // Sit on the highest ground under the footprint, so nothing floats on a slope.
    let base = -Infinity;
    let low = Infinity;
    for (let dx = 0; dx <= building.x1 - building.x0 + 1; dx += 1) {
      for (let dz = 0; dz <= building.z1 - building.z0 + 1; dz += 1) {
        const corner = world.cornerHeight(building.x0 + dx, building.z0 + dz);
        base = Math.max(base, corner);
        low = Math.min(low, corner);
      }
    }
    const height = Math.max(FLOOR_HEIGHT, building.floors * FLOOR_HEIGHT);
    const sideways = building.front === 'E' || building.front === 'W';

    if (building.state === 'constructing') {
      // One scaffold, or one round each model that is going up on a zoned plot.
      const sites = pieces.length
        ? pieces.map((piece) => {
            const { frame } = modelInfo(piece.model)!;
            const [px, pz] = turned(building.front, piece.x + frame.x, piece.z + frame.z);
            return { x: cx + px, z: cz + pz, w: sideways ? frame.d : frame.w, h: frame.h, d: sideways ? frame.w : frame.d };
          })
        : [{ x: cx, z: cz, w: width, h: height, d: depth }];
      const stage = siteStage(building);
      if (waitsForTeam(world, building.id)) {
        // Nobody works here yet: bare ground and the four corner posts of a fence.
        pushBox(buffers, cx, base - 0.3, cz, width + 0.8, 0.5, depth + 0.8, SCAFFOLD_DARK);
        pushScaffold(buffers, cx, base + 0.2, cz, width + 0.6, 1.4, depth + 0.6);
        continue;
      }
      for (const site of sites) {
        pushBox(buffers, site.x, base - 0.3, site.z, site.w + 0.8, 0.5, site.d + 0.8, SCAFFOLD_DARK);
        pushScaffold(buffers, site.x, base + 0.2, site.z, site.w + 0.6, site.h * 0.75, site.d + 0.6);
        // The walls climb inside the scaffold, one step at a time, so progress can be seen.
        if (stage > 0) pushBox(buffers, site.x, base, site.z, site.w, (site.h * stage) / SITE_STAGES, site.d, wall);
      }
      continue;
    }

    // P-3.7: a placed card at its default size and floors draws its approved model instead of the
    // parametric shape. Stretched, winged, re-floored and grown buildings keep the shapes below, and
    // the model's own door means we do not draw ours on top.
    if (building.cardId) {
      const card = placedCard(building.cardId);
      const modelId = card ? modelForCard(card.id) : undefined;
      const atDefault =
        card && spanX === card.default.w && spanZ === card.default.d && building.floors === card.floors.default;
      if (card && modelId && atDefault) {
        const model = bakedModel(modelId);
        if (model) {
          const scale = Math.min(1, (spanX * CELL_METERS) / model.size.x, (spanZ * CELL_METERS) / model.size.z);
          appendBakedModel(buffers, model, cx, base, cz, building.front, scale);
          appendBakedGlow(glow, model, cx, base, cz, building.front, scale, undefined, (wall, index, count) => houseWindow(seed, wall, index, count));
          continue;
        }
      }
    }

    if (pieces.length > 0) {
      pieces.forEach((piece, index) => {
        const [px, pz] = turned(building.front, piece.x, piece.z);
        const at = { x: cx + px, y: base, z: cz + pz };
        const paint = abandoned
          ? { wall: BOARD_WALL, roof: BOARD_ROOF, accent: BOARD_PLANK, style: null }
          : modelPaint(building, seed, index);
        models.push({ id: building.id, model: piece.model, ...at, yaw: yawFor(building.front), seed: seed + index * 101, lit: awake, paint });
        if (!motion || !awake) return;
        for (const outlet of modelInfo(piece.model)!.smoke) {
          const [sx, sz] = turned(building.front, outlet.x, outlet.z);
          motion.smoke.push({ x: at.x + sx, y: base + outlet.y, z: at.z + sz, radius: outlet.radius });
        }
      });
      const across = (sideways ? spanZ : spanX) * CELL_METERS;
      const deep = (sideways ? spanX : spanZ) * CELL_METERS;
      const shape = plotShape(building, pieces, seed, across, deep)!;
      const key = [cx, cz, base, low, spanX, spanZ, building.front, building.typeId, building.densityId, building.state, building.level, look.wall].join();
      const pick = (salt: number) => BRIGHT[Math.floor(hash01(seed + salt) * BRIGHT.length)];
      homes.push(
        homeChunk(building, key, (target) =>
          pushHome(target, world, shape, building.front, { cx, cz, base, low, half }, {
            ...HOME_COLOURS, wall, wall2: blend(wall, HOME_COLOURS.trim, 0.5), roof, accent: pick(59), door: pick(61),
          }),
        ),
      );
      if (buildingWrongZone(world, building)) {
        const [bx, bz] = turned(building.front, shape.body.x, shape.body.z);
        const [bw, bd] = sideways ? [shape.body.d, shape.body.w] : [shape.body.w, shape.body.d];
        pushBox(buffers, cx + bx, base + FLOOR_HEIGHT - 0.7, cz + bz, bw + 0.5, 0.35, bd + 0.5, WRONG_ZONE);
      }
      continue;
    }

    const windowed = !abandoned && building.form !== 'workshop';
    (windowed ? pushWalls : pushBox)(buffers, cx, base, cz, width, height, depth, wall);

    if (abandoned) {
      // P-7.3: a boarded-up building. Two planks across the street side, so an empty block reads
      // at a glance and never looks like a working one.
      pushBox(buffers, cx, base + height * 0.42, cz + depth / 2, width * 0.72, 0.35, 0.22, accent);
      pushBox(buffers, cx, base + height * 0.6, cz + depth / 2, width * 0.72, 0.35, 0.22, accent);
      continue;
    }

    // Night windows (day-night §2) on the wall that was just drawn.
    pushWindows(glow, building, cx, base, cz, width, depth, height);

    if (building.form === 'house') {
      pushGable(buffers, cx, base + height, cz, width + 0.6, depth + 0.6, Math.min(3.2, height * 0.45), roof);
    } else if (building.form === 'row') {
      pushGable(buffers, cx, base + height, cz, width + 0.5, depth + 0.5, Math.min(2.6, height * 0.28), roof);
    } else if (building.form === 'shop') {
      // Ground-floor awning in the zone's accent colour.
      pushBox(buffers, cx, base + 0.4, cz, width + 0.5, FLOOR_HEIGHT * 0.32, depth + 0.35, accent);
      pushBox(buffers, cx, base + height, cz, width + 0.4, 0.45, depth + 0.4, roof);
    } else if (building.form === 'office') {
      pushBox(buffers, cx, base + height, cz, width + 0.35, 0.5, depth + 0.35, roof);
      // A lighter band every few floors, so a tall block does not read as one grey lump.
      const bands = Math.max(1, Math.floor(building.floors / 3));
      for (let index = 1; index <= bands; index += 1) {
        const y = base + (height * index) / (bands + 1);
        pushBox(buffers, cx, y, cz, width + 0.22, 0.3, depth + 0.22, accent);
      }
    } else if (building.form === 'workshop') {
      pushBox(buffers, cx, base + height, cz, width + 0.3, 0.4, depth + 0.3, roof);
      // A chimney at one corner.
      pushBox(
        buffers,
        cx + width * 0.3,
        base + height,
        cz - depth * 0.25,
        1.4,
        Math.max(3, height * 0.35),
        1.4,
        accent,
      );
      if (motion && awake) {
        motion.smoke.push({ x: cx + width * 0.3, y: base + height + Math.max(3, height * 0.35), z: cz - depth * 0.25, radius: 0.8 });
      }
    } else {
      pushBox(buffers, cx, base + height, cz, width + 0.3, 0.4, depth + 0.3, roof);
    }
    // The door faces the front: the nearest street for a placed building, R to turn it.
    if (building.front) pushDoor(buffers, cx, base, cz, width, depth, building.front);

    // "Wrong zone": a red band under the roof, so the mark reads from the normal camera.
    if (buildingWrongZone(world, building)) {
      pushBox(buffers, cx, base + height - 0.7, cz, width + 0.5, 0.35, depth + 0.5, WRONG_ZONE);
    }
  }

  // Everything else first, then the kept homes copied in behind it.
  let corners = buffers.positions.length / 3;
  let count = buffers.indices.length;
  const total = homes.reduce((sum, home) => sum + home.positions.length / 3, corners);
  const mesh = {
    facade: new Float32Array(total * 2),
    positions: new Float32Array(total * 3),
    normals: new Float32Array(total * 3),
    colors: new Float32Array(total * 3),
    indices: new Uint32Array(homes.reduce((sum, home) => sum + home.indices.length, count)),
  };
  mesh.facade.set(facadeOf(buffers));
  mesh.positions.set(buffers.positions);
  mesh.normals.set(buffers.normals);
  mesh.colors.set(buffers.colors);
  mesh.indices.set(buffers.indices);
  for (const home of homes) {
    plants.push(...home.plants);
    cars.push(...home.cars);
    mesh.facade.set(home.facade, corners * 2);
    mesh.positions.set(home.positions, corners * 3);
    mesh.normals.set(home.normals, corners * 3);
    mesh.colors.set(home.colors, corners * 3);
    for (let i = 0; i < home.indices.length; i += 1) mesh.indices[count + i] = home.indices[i] + corners;
    corners += home.positions.length / 3;
    count += home.indices.length;
  }
  return mesh;
}
