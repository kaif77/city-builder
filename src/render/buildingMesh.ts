import { buildingWrongZone, constructionDaysForSize, type BuildingRecord } from '../engine/buildings';
import { modelForCard, placedCard } from '../engine/placedBuildings';
import { styleLook } from '../engine/styles';
import { solveUtilities } from '../engine/utilities';
import { CELL_METERS, type TerrainWorld } from '../engine/world';
import {
  hash01,
  seedOf,
  windowThreshold,
  WINDOW_GLOW,
  glowQuad,
  type GlowBuffers,
} from './nightLights';
import type { MeshData } from './terrainMesh';
import { appendBakedGlow, appendBakedModel, bakedModel, rgbOf, type MotionSink } from './buildingModels';

/**
 * Our own small parametric buildings (aspect 16 of `docs/specs/buildings.md`, Phase 3 slice).
 *
 * A grown building is a handful of boxes and one gable roof, sized to its lot and scaled by its
 * floors — no borrowed art and no catalogue models (`src/models/**` belongs to Phase 13). A
 * building under construction shows a pale scaffold instead of walls. Everything is merged into
 * one buffer, so a city of thousands of buildings is still one draw call.
 */

const FLOOR_HEIGHT = 3.2;
const WALL_INSET = 0.7;
const TALL_INSET = 1.7;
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

/** Roof materials a street mixes in with its style's own: slate, brick tile, brown shingle, zinc. */
const ROOF_MIX = [rgbOf('#5b5f66'), rgbOf('#8f4f3b'), rgbOf('#7a5c44'), rgbOf('#8b9297')];

function blend(a: readonly [number, number, number], b: readonly [number, number, number], share: number): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share, a[2] + (b[2] - a[2]) * share];
}

/** The same colour a little lighter or darker, so neighbours do not match. */
function tint(rgb: readonly [number, number, number], by: number): [number, number, number] {
  return [Math.min(1, rgb[0] * by), Math.min(1, rgb[1] * by), Math.min(1, rgb[2] * by)];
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
): MeshData {
  const buffers: Buffers = { positions: [], normals: [], colors: [], indices: [], motion, facades: [] };
  const half = (world.size * world.cellMeters) / 2;

  for (const building of world.buildings) {
    const awake = building.state === 'built' && !dark.has(building.id);
    const glow = awake ? glowTarget : undefined;
    if (motion) motion.running = awake;
    const look = lookFor(building);
    const abandoned = building.state === 'abandoned';
    // Grown neighbours differ a little in height and colour, so a district is not one flat slab
    // (play-test 2026-12-27). A placed building keeps exactly the look its card promised.
    const grown = !building.cardId && !abandoned;
    const seed = seedOf(building.id);
    const varied = (salt: number, spread: number) => (grown ? 1 + (hash01(seed + salt) - 0.5) * 2 * spread : 1);
    const wall = tint(rgbOf(abandoned ? BOARD_WALL : look.wall), varied(11, 0.16));
    const plainRoof = tint(rgbOf(abandoned ? BOARD_ROOF : look.roof), varied(23, 0.25));
    const roof = grown ? blend(plainRoof, ROOF_MIX[Math.floor(hash01(seed + 29) * ROOF_MIX.length)], 0.6) : plainRoof;
    const accent = rgbOf(abandoned ? BOARD_PLANK : look.accent);

    // A small building on a big lot keeps a yard around it: only the tall forms fill the lot.
    // (A 4-cell-wide "detached house" drawn wall to wall read as a barn while playing.)
    const spanX = building.x1 - building.x0 + 1;
    const spanZ = building.z1 - building.z0 + 1;
    const cappedCells =
      building.form === 'house' ? 2 : building.form === 'row' ? 2 : building.form === 'shop' ? 3 : Infinity;
    // Tall grown blocks step back from each other, so light and street show between them.
    const tall = grown && (building.form === 'block' || building.form === 'office');
    const inset = tall ? TALL_INSET : WALL_INSET;
    const width = Math.min(spanX, cappedCells) * CELL_METERS - inset * 2;
    const depth = Math.min(spanZ, cappedCells) * CELL_METERS - inset * 2;
    const cx = ((building.x0 + building.x1 + 1) / 2) * CELL_METERS - half;
    const cz = ((building.z0 + building.z1 + 1) / 2) * CELL_METERS - half;
    // Sit on the highest ground under the footprint, so nothing floats on a slope.
    let base = -Infinity;
    for (let dx = 0; dx <= building.x1 - building.x0 + 1; dx += 1) {
      for (let dz = 0; dz <= building.z1 - building.z0 + 1; dz += 1) {
        base = Math.max(base, world.cornerHeight(building.x0 + dx, building.z0 + dz));
      }
    }
    // Whole floors only, so the windows still line up.
    const drawnFloors = tall ? Math.max(2, Math.round(building.floors * varied(37, 0.28))) : building.floors;
    const height = Math.max(FLOOR_HEIGHT, drawnFloors * FLOOR_HEIGHT);

    if (building.state === 'constructing') {
      pushBox(buffers, cx, base - 0.3, cz, width + 0.8, 0.5, depth + 0.8, SCAFFOLD_DARK);
      pushScaffold(buffers, cx, base + 0.2, cz, width + 0.6, height * 0.75, depth + 0.6);
      // The walls climb inside the scaffold, one step at a time, so progress can be seen.
      const stage = siteStage(building);
      if (stage > 0) {
        const wallHeight = (height * stage) / SITE_STAGES;
        pushBox(buffers, cx, base, cz, width, wallHeight, depth, rgbOf(look.wall));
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
          appendBakedGlow(glow, model, cx, base, cz, building.front, scale);
          continue;
        }
      }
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
    // A stair and lift house on top, off centre and never in the same place twice.
    if (tall) {
      const top = base + height + 0.4;
      const sideX = hash01(seed + 51) > 0.5 ? 1 : -1;
      const sideZ = hash01(seed + 67) > 0.5 ? 1 : -1;
      pushBox(buffers, cx + sideX * width * 0.2, top, cz + sideZ * depth * 0.18, width * 0.3, 2.4, depth * 0.28, tint(wall, 0.86));
      pushBox(buffers, cx - sideX * width * 0.24, top, cz + sideZ * depth * 0.1, 1.5, 1.1, 1.5, accent);
    }

    // The door faces the front: the nearest street for a placed building, R to turn it.
    if (building.front) pushDoor(buffers, cx, base, cz, width, depth, building.front);

    // "Wrong zone": a red band under the roof, so the mark reads from the normal camera.
    if (buildingWrongZone(world, building)) {
      pushBox(buffers, cx, base + height - 0.7, cz, width + 0.5, 0.35, depth + 0.5, WRONG_ZONE);
    }
  }

  const facade = new Float32Array((buffers.positions.length / 3) * 2).fill(-1);
  for (const part of buffers.facades ?? []) facade.set(part.data, part.start * 2);

  return {
    facade,
    positions: new Float32Array(buffers.positions),
    normals: new Float32Array(buffers.normals),
    colors: new Float32Array(buffers.colors),
    indices: new Uint32Array(buffers.indices),
  };
}
