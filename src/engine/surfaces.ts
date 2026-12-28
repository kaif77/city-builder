import surfaceData from '../data/surfaces.json';
import type { Command } from './commands';
import type { ModeId, TerrainWorld, TileCoord } from './world';
import { redoCheck } from './redoCheck';

/**
 * Ground surfaces (Phase 13B, `docs/specs/decoration-surfaces.md` §18).
 *
 * A surface is a material painted on a cell: lawn, sand, asphalt, brick, tiles, decking, stone or
 * a sports colour. It is **cosmetic** (owner answer 15a): it never changes land value, taxes or
 * growth. One material is saved per cell, in `world.surfaces`, and 0 means "the ground's own".
 *
 * The three tools are the approved ones (answer 14a): a brush (one cell or a dragged square), a
 * rectangle, and a fill that floods every connected cell of the same material. A stroke is one
 * charge and one undo step.
 */

export interface SurfaceMaterial {
  id: string;
  nameKey: string;
  price: number;
  colors: string[];
}

export const SURFACE_RULES = surfaceData.rules as { maxFillCells: number };
export const SURFACE_MATERIALS = surfaceData.materials as SurfaceMaterial[];

const MATERIAL_BY_ID = new Map(SURFACE_MATERIALS.map((material, index) => [material.id, { material, index }]));

/** Every material offers three colours, so one saved byte holds both (8 × 3 = 24 values). */
export const SURFACE_COLOURS_PER_MATERIAL = 3;

export function surfaceMaterial(id: string | null | undefined): SurfaceMaterial | undefined {
  return id ? MATERIAL_BY_ID.get(id)?.material : undefined;
}

/**
 * The saved number for a material and one of its colours: 0 is no surface, 1–24 a material and a
 * colour (1–3 the first material's three, 4–6 the second's, and so on).
 */
export function surfaceMaterialNumber(id: string, colourIndex = 0): number {
  const entry = MATERIAL_BY_ID.get(id);
  if (!entry) return 0;
  const colour = Math.max(0, Math.min(SURFACE_COLOURS_PER_MATERIAL - 1, Math.floor(colourIndex)));
  return entry.index * SURFACE_COLOURS_PER_MATERIAL + colour + 1;
}

export function surfaceMaterialByNumber(
  value: number,
): { material: SurfaceMaterial; colourIndex: number } | undefined {
  if (!Number.isInteger(value) || value <= 0) return undefined;
  const slot = value - 1;
  const material = SURFACE_MATERIALS[Math.floor(slot / SURFACE_COLOURS_PER_MATERIAL)];
  if (!material) return undefined;
  return { material, colourIndex: slot % SURFACE_COLOURS_PER_MATERIAL };
}

export type SurfaceTool = 'brush' | 'rect' | 'fill';

/** The tool that paints a material. Its own three modes live in `SurfaceTool`. */
export const SURFACE_TOOL = 'surface:paint';

export interface SurfacePlan {
  cells: TileCoord[];
  /** The saved material-and-colour number (see `surfaceMaterialNumber`). */
  material: number;
  colourIndex: number;
  price: number;
  allowed: boolean;
  reasonKey: string | null;
  reasonVars?: Record<string, string | number>;
}

/** Why a cell cannot be painted, or null. A road has its own surface, so it says so by name. */
function paintRefusal(world: TerrainWorld, x: number, z: number): string | null {
  if (!world.inBounds(x, z)) return 'msg.place.outside';
  if (world.isWater(x, z)) return 'msg.surface.water';
  if (world.roadCells.has(world.cellIndex(x, z))) return 'msg.surface.onRoad';
  if (world.occupantAt(x, z)) return 'msg.surface.onBuilding';
  return null;
}

/**
 * The cells one stroke covers, before the plan drops the unpaintable ones.
 *
 * Brush: the trail the pointer has drawn (or the one cell under it). Rectangle: every cell between
 * the press and the release. Fill: the connected run of the same material as the pressed cell.
 */
export function surfaceStrokeCells(
  world: TerrainWorld,
  tool: SurfaceTool,
  start: TileCoord,
  end: TileCoord,
  trail: TileCoord[],
): TileCoord[] {
  if (tool === 'fill') return surfaceFill(world, start);
  if (tool === 'rect') return surfaceRect(start, end);
  if (trail.length > 0) return trail.map((cell) => ({ x: Math.round(cell.x), z: Math.round(cell.z) }));
  return [{ x: start.x, z: start.z }];
}

function priceOf(world: TerrainWorld, material: number, cells: number, mode: ModeId): number {
  if (mode === 'sandbox' || world.treasury === null) return 0;
  const def = surfaceMaterialByNumber(material)?.material;
  return def ? Math.round(def.price * cells) : 0;
}

/** A rectangle of cells between two corners, in row order. */
export function surfaceRect(from: TileCoord, to: TileCoord): TileCoord[] {
  const x0 = Math.min(from.x, to.x);
  const x1 = Math.max(from.x, to.x);
  const z0 = Math.min(from.z, to.z);
  const z1 = Math.max(from.z, to.z);
  const cells: TileCoord[] = [];
  for (let z = z0; z <= z1; z += 1) {
    for (let x = x0; x <= x1; x += 1) cells.push({ x, z });
  }
  return cells;
}

/** The connected cells sharing the start cell's material, for the fill tool. */
export function surfaceFill(world: TerrainWorld, start: TileCoord): TileCoord[] {
  // A cell that cannot be painted comes back on its own, so the plan names the real reason (a road
  // keeps its own surface) instead of a bare "blocked".
  if (paintRefusal(world, start.x, start.z) !== null) return [{ x: start.x, z: start.z }];
  const grid = world.surfaces;
  if (!grid) return [];
  const target = grid[world.cellIndex(start.x, start.z)];
  const size = world.size;
  const seen = new Set<number>();
  const out: TileCoord[] = [];
  const queue: TileCoord[] = [start];
  while (queue.length > 0 && out.length < SURFACE_RULES.maxFillCells) {
    const cell = queue.pop() as TileCoord;
    const index = world.cellIndex(cell.x, cell.z);
    if (seen.has(index)) continue;
    seen.add(index);
    if (paintRefusal(world, cell.x, cell.z) !== null) continue;
    if (grid[index] !== target) continue;
    out.push(cell);
    if (cell.x > 0) queue.push({ x: cell.x - 1, z: cell.z });
    if (cell.x < size - 1) queue.push({ x: cell.x + 1, z: cell.z });
    if (cell.z > 0) queue.push({ x: cell.x, z: cell.z - 1 });
    if (cell.z < size - 1) queue.push({ x: cell.x, z: cell.z + 1 });
  }
  return out;
}

/**
 * What a stroke would paint. `cells` are the raw cells the tool covers; the plan drops anything
 * unpaintable, so the preview and the charge agree.
 */
export function planSurface(
  world: TerrainWorld,
  cells: TileCoord[],
  materialId: string,
  options: { mode: ModeId; colour?: number },
): SurfacePlan {
  const colourIndex = Math.max(0, Math.min(SURFACE_COLOURS_PER_MATERIAL - 1, Math.floor(options.colour ?? 0)));
  const material = surfaceMaterialNumber(materialId, colourIndex);
  const plan: SurfacePlan = { cells: [], material, colourIndex, price: 0, allowed: false, reasonKey: null };
  if (material === 0) return { ...plan, reasonKey: 'msg.surface.unknown' };
  const seen = new Set<number>();
  const write: TileCoord[] = [];
  let already = 0;
  let refusal: string | null = null;
  for (const cell of cells) {
    const why = paintRefusal(world, cell.x, cell.z);
    if (why) {
      refusal ??= why;
      continue;
    }
    const index = world.cellIndex(cell.x, cell.z);
    if (seen.has(index)) continue;
    seen.add(index);
    if ((world.surfaces?.[index] ?? 0) === material) {
      already += 1;
      continue;
    }
    write.push({ x: cell.x, z: cell.z });
  }
  if (write.length === 0) {
    return {
      ...plan,
      cells: [],
      reasonKey: already > 0 ? 'msg.surface.already' : (refusal ?? 'msg.surface.blocked'),
    };
  }
  const price = priceOf(world, material, write.length, options.mode);
  if (options.mode !== 'sandbox' && world.treasury !== null && world.treasury < price) {
    return { ...plan, cells: write, price, reasonKey: 'msg.money.notEnough', reasonVars: { cost: price } };
  }
  return { ...plan, cells: write, price, allowed: true };
}

/** Paint the plan: one charge, one undo step that puts the old materials back exactly. */
export function surfaceCommand(world: TerrainWorld, plan: SurfacePlan): Command | null {
  if (!plan.allowed || plan.cells.length === 0) return null;
  if (!world.surfaces) world.surfaces = new Uint8Array(world.size * world.size);
  const grid = world.surfaces;
  const before = plan.cells.map((cell) => grid[world.cellIndex(cell.x, cell.z)] ?? 0);
  const pay = (sign: 1 | -1) => {
    if (world.treasury === null || plan.price === 0) return;
    world.treasury = Math.round((world.treasury - sign * plan.price) * 100) / 100;
  };
  return {
    labelKey: 'cmd.surface',
    moneyDelta: -plan.price,
    canUndo: () => ({ ok: true }),
    canRedo: () => redoCheck(world, [], plan.price),
    do: () => {
      for (const cell of plan.cells) grid[world.cellIndex(cell.x, cell.z)] = plan.material;
      world.markCellsDirty(plan.cells);
      world.touchSurfaces();
      pay(1);
    },
    undo: () => {
      plan.cells.forEach((cell, index) => {
        grid[world.cellIndex(cell.x, cell.z)] = before[index] ?? 0;
      });
      world.markCellsDirty(plan.cells);
      world.touchSurfaces();
      pay(-1);
    },
  };
}

export function surfaceAt(world: TerrainWorld, x: number, z: number): number {
  if (!world.surfaces || !world.inBounds(x, z)) return 0;
  return world.surfaces[world.cellIndex(x, z)] ?? 0;
}

/** The save holds one number per cell, run-length free but only the painted ones listed. */
export function surfacesToSave(world: TerrainWorld): { res: number; cells: number[] } {
  const cells: number[] = [];
  const grid = world.surfaces;
  if (grid) {
    for (let index = 0; index < grid.length; index += 1) {
      if (grid[index] !== 0) cells.push(index, grid[index]);
    }
  }
  return { res: world.size, cells };
}

export function applySavedSurfaces(world: TerrainWorld, raw: unknown): void {
  world.surfaces = new Uint8Array(world.size * world.size);
  const grid = world.surfaces;
  if (!raw || typeof raw !== 'object') {
    world.touchSurfaces();
    return;
  }
  const data = raw as { res?: unknown; cells?: unknown };
  if (data.res !== world.size || !Array.isArray(data.cells)) {
    world.touchSurfaces();
    return;
  }
  const cells = data.cells as unknown[];
  for (let index = 0; index + 1 < cells.length; index += 2) {
    const at = Number(cells[index]);
    const value = Number(cells[index + 1]);
    if (!Number.isInteger(at) || at < 0 || at >= grid.length) continue;
    if (!Number.isInteger(value) || value <= 0 || value > SURFACE_MATERIALS.length * SURFACE_COLOURS_PER_MATERIAL) continue;
    grid[at] = value;
  }
  world.touchSurfaces();
}
