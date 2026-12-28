import zoneData from '../data/zones.json';
import type { Command } from './commands';
import type { ModeId, TerrainWorld, TileCoord } from './world';

/**
 * Zoning rules (aspect 2 of `docs/specs/zoning.md`). The numbers live in
 * `src/data/zones.json`; nothing here is hard-coded except the shape of a cell value.
 *
 * A zone cell stores `(typeIndex + 1) << 4 | densityIndex`, so 0 means "unzoned" and a
 * whole map fits the byte array `TerrainWorld.zones` whatever the density count.
 */

export interface ZoneTypeDef {
  id: string;
  nameKey: string;
  color: string;
  /** Colour-blind pattern drawn over the cell: dots, grid, diag or cross. */
  pattern: string;
  unlocks: Record<string, number>;
}

export interface ZoneDensityDef {
  id: string;
  nameKey: string;
}

export const ZONE_TYPES = zoneData.types as ZoneTypeDef[];
export const ZONE_DENSITIES = zoneData.densities as ZoneDensityDef[];
export const ZONE_RULES = {
  maxDepthCells: zoneData.maxDepthCells,
  maxSlopePercent: zoneData.maxSlopePercent,
  costPerCell: zoneData.costPerCell,
  /** Phase 3 decides a lot on road access + demand only; Phase 4 turns this on. See DECISIONS 2026-11-16. */
  requiresUtilities: zoneData.requiresUtilities,
} as const;

export const ZONE_TOOL = 'zone';
export const DEZONE_TOOL = 'dezone';

/** The three brushes of the approved spec: a rectangle drag, a whole closed block, a free line. */
export const ZONE_BRUSHES = ['rect', 'fill', 'paint'] as const;
export type ZoneBrush = (typeof ZONE_BRUSHES)[number];

export function isZoneBrush(value: string | null | undefined): value is ZoneBrush {
  return value === 'rect' || value === 'fill' || value === 'paint';
}

export function isZoneTool(tool: string | null | undefined): boolean {
  return tool === ZONE_TOOL || tool === DEZONE_TOOL;
}

export function zoneType(id: string): ZoneTypeDef | undefined {
  return ZONE_TYPES.find((type) => type.id === id);
}

export function zoneDensity(id: string): ZoneDensityDef | undefined {
  return ZONE_DENSITIES.find((density) => density.id === id);
}

/** The byte a cell holds for this type and density. */
export function zoneValue(typeId: string, densityId: string): number {
  const typeIndex = ZONE_TYPES.findIndex((type) => type.id === typeId);
  const densityIndex = ZONE_DENSITIES.findIndex((density) => density.id === densityId);
  if (typeIndex < 0 || densityIndex < 0) return 0;
  return ((typeIndex + 1) << 4) | densityIndex;
}

/** What a stored byte means, or null for an unzoned cell. */
export function zoneAtValue(value: number): { typeId: string; densityId: string } | null {
  const type = ZONE_TYPES[(value >> 4) - 1];
  const density = ZONE_DENSITIES[value & 15];
  if (!type || !density) return null;
  return { typeId: type.id, densityId: density.id };
}

/** Residents needed before this type and density may be painted (0 = from the start). */
export function zoneUnlock(typeId: string, densityId: string): number {
  return zoneType(typeId)?.unlocks[densityId] ?? 0;
}

/** Residents needed before this type may be painted at all: its easiest density decides. */
export function zoneTypeUnlock(typeId: string): number {
  return Math.min(...ZONE_DENSITIES.map((density) => zoneUnlock(typeId, density.id)));
}

/**
 * The density to use when the player picks a type: the one in hand when it is open for that type,
 * else the densest one that is. So "high" in hand never makes an open type look locked.
 */
export function openDensity(typeId: string, wantedId: string, residents: number): string {
  if (residents >= zoneUnlock(typeId, wantedId)) return wantedId;
  const open = ZONE_DENSITIES.filter((density) => residents >= zoneUnlock(typeId, density.id));
  return open[open.length - 1]?.id ?? wantedId;
}

/**
 * How far a cell is from the nearest road frontage, in cells, counting a road tile as 0.
 * A square (Chebyshev) measure, so a block is zoned as deep as it is wide: 4 rows behind
 * the street, as the spec's `maxDepthCells` says.
 */
export function frontageDistance(world: TerrainWorld, x: number, z: number): number {
  const reach = ZONE_RULES.maxDepthCells;
  let best = Infinity;
  for (let dz = -reach; dz <= reach; dz += 1) {
    for (let dx = -reach; dx <= reach; dx += 1) {
      const cx = x + dx;
      const cz = z + dz;
      if (!world.inBounds(cx, cz)) continue;
      if (!world.roadCells.has(world.cellIndex(cx, cz))) continue;
      best = Math.min(best, Math.max(Math.abs(dx), Math.abs(dz)));
    }
  }
  return best;
}

/** True when a road frontage is close enough for a lot to reach it. */
export function hasFrontage(world: TerrainWorld, x: number, z: number): boolean {
  return frontageDistance(world, x, z) <= ZONE_RULES.maxDepthCells;
}

/**
 * Cells a zone brush will not paint because they are not open land (spec §3).
 *
 * **A building is not one of them.** Every brush paints the cells under a building: that is how a
 * building becomes "wrong zone" (§21, owner decision 2026-11-16), and a brush that silently kept
 * the cells the player dragged over would be lying about what it did. Roads, scenery and water
 * still stop a brush; roads and scenery are counted as skipped.
 */
export function zoneOccupied(world: TerrainWorld, x: number, z: number): boolean {
  const index = world.cellIndex(x, z);
  if (world.roadCells.has(index)) return true;
  const occupant = world.occupantAt(x, z);
  if (!occupant) return false;
  // A building's own cells are paintable (wrong zone); scenery is not.
  return occupant.kind !== 'building';
}

export interface ZonePlanOptions {
  mode: ModeId;
  residents: number;
}

export interface ZonePlan {
  tool: 'zone' | 'dezone';
  /** Which brush made the plan (so the toast and the label can say it). */
  brush: ZoneBrush;
  value: number;
  /** The footprint shown under the pointer, clipped to the map. */
  tiles: TileCoord[];
  /** The cells this stroke really writes (occupied and already-correct cells are left out). */
  cells: TileCoord[];
  /** Cells inside the footprint that were left alone because something stands there. */
  skipped: number;
  /** Cells that already carry exactly this type and density (nothing to write). */
  already: number;
  /** Tiles left out because they are too far from a road, too steep or wet. */
  leftOut?: number;
  /** Buildings under the brush that keep standing on ground whose zone this stroke changes. */
  standing: number;
  cost: number;
  allowed: boolean;
  reasonKey: string | null;
  reasonVars?: Record<string, string | number>;
}

function rect(start: TileCoord, end: TileCoord): TileCoord[] {
  const x0 = Math.min(start.x, end.x);
  const z0 = Math.min(start.z, end.z);
  const x1 = Math.max(start.x, end.x);
  const z1 = Math.max(start.z, end.z);
  const out: TileCoord[] = [];
  for (let z = z0; z <= z1; z += 1) {
    for (let x = x0; x <= x1; x += 1) out.push({ x, z });
  }
  return out;
}

/** A trail may cross itself; a cell is written once however often the pointer passed over it. */
function dedupe(tiles: TileCoord[]): TileCoord[] {
  const seen = new Set<number>();
  const out: TileCoord[] = [];
  for (const cell of tiles) {
    const key = cell.z * 4096 + cell.x;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cell);
  }
  return out;
}

/** Ground a fill can spread over: inside the map, dry, and nothing standing on it. */
export function fillable(world: TerrainWorld, x: number, z: number): boolean {
  return world.inBounds(x, z) && !world.isWater(x, z) && !zoneOccupied(world, x, z);
}

/**
 * Every free cell reachable from `start` without crossing a road, a building, scenery or water
 * (the spec's "enclosed block"). Returns null when that land also reaches the map edge: an open
 * field is not a block, and filling it in one click would zone half the map by accident.
 */
export function enclosedBlock(world: TerrainWorld, start: TileCoord): TileCoord[] | null {
  if (!fillable(world, start.x, start.z)) return null;
  const seen = new Uint8Array(world.size * world.size);
  const queue: TileCoord[] = [{ x: start.x, z: start.z }];
  seen[world.cellIndex(start.x, start.z)] = 1;
  const block: TileCoord[] = [];
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    block.push(cell);
    const neighbours: TileCoord[] = [
      { x: cell.x + 1, z: cell.z },
      { x: cell.x - 1, z: cell.z },
      { x: cell.x, z: cell.z + 1 },
      { x: cell.x, z: cell.z - 1 },
    ];
    for (const next of neighbours) {
      if (!world.inBounds(next.x, next.z)) return null;
      const index = world.cellIndex(next.x, next.z);
      if (seen[index] || !fillable(world, next.x, next.z)) continue;
      seen[index] = 1;
      queue.push(next);
    }
  }
  return block;
}

/** Grown buildings on these cells whose own zone is not `value`: a brush never takes them down itself. */
function standingOn(world: TerrainWorld, cells: TileCoord[], value: number): number {
  const seen = new Set<string>();
  for (const cell of cells) {
    const occupant = world.occupantAt(cell.x, cell.z);
    if (occupant?.kind !== 'building' || seen.has(occupant.id)) continue;
    const building = world.buildingById(occupant.id);
    if (building && building.placedBy !== 'player' && building.zoneValue !== value) seen.add(occupant.id);
  }
  return seen.size;
}

/**
 * The rule for one zone (or de-zone) stroke over an explicit list of cells: a rectangle, a
 * freehand trail or a whole block. The reason is read from the cell under the pointer, so a red
 * square says why *this* spot cannot be zoned; cells merely occupied are skipped and counted.
 */
export function planZoneCells(
  world: TerrainWorld,
  tool: 'zone' | 'dezone',
  brush: ZoneBrush,
  tilesIn: TileCoord[],
  pointer: TileCoord,
  value: number,
  options: ZonePlanOptions,
): ZonePlan {
  const base: ZonePlan = {
    tool,
    brush,
    value,
    tiles: [],
    cells: [],
    skipped: 0,
    already: 0,
    standing: 0,
    cost: 0,
    allowed: false,
    reasonKey: null,
  };
  const tiles = dedupe(tilesIn.filter((cell) => world.inBounds(cell.x, cell.z)));
  if (tiles.length === 0) return { ...base, reasonKey: 'msg.place.offMap' };

  if (tool === 'dezone') {
    const cells = tiles.filter((cell) => world.zoneValueAt(cell.x, cell.z) !== 0);
    if (cells.length === 0) return { ...base, tiles, reasonKey: 'msg.zoning.nothing' };
    return { ...base, tiles, cells, standing: standingOn(world, cells, 0), allowed: true };
  }

  const picked = zoneAtValue(value);
  if (!picked) return { ...base, tiles, reasonKey: 'msg.zoning.nothing' };

  const unlock = zoneUnlock(picked.typeId, picked.densityId);
  if (options.mode !== 'sandbox' && options.residents < unlock) {
    return { ...base, tiles, reasonKey: 'msg.lock.population', reasonVars: { n: unlock } };
  }

  const paintable = (cell: TileCoord) =>
    !world.isWater(cell.x, cell.z) &&
    world.slopePercent(cell.x, cell.z) <= ZONE_RULES.maxSlopePercent &&
    !zoneOccupied(world, cell.x, cell.z) &&
    hasFrontage(world, cell.x, cell.z) &&
    world.zoneValueAt(cell.x, cell.z) !== value;

  // Whatever can be painted is painted (play-test findings 24 and 58): one corner too far from a road no
  // longer refuses the whole box. Only when nothing at all fits does the tile under the pointer say why.
  const cells = tiles.filter(paintable);
  const skipped = tiles.filter((cell) => zoneOccupied(world, cell.x, cell.z)).length;
  const already = tiles.filter((cell) => world.zoneValueAt(cell.x, cell.z) === value).length;
  // Painting the same zone over itself changes nothing, so the square stays green and the
  // label says so rather than calling a legal spot "nothing to zone" (found while playing).
  let reasonKey: string | null = null;
  const alreadyZoned = cells.length === 0 && already === tiles.length;
  if (cells.length === 0 && !alreadyZoned) {
    if (world.isWater(pointer.x, pointer.z)) reasonKey = 'msg.zoning.water';
    else if (world.slopePercent(pointer.x, pointer.z) > ZONE_RULES.maxSlopePercent) reasonKey = 'msg.zoning.tooSteep';
    else if (!hasFrontage(world, pointer.x, pointer.z)) reasonKey = 'msg.zoning.noRoad';
    else reasonKey = 'msg.zoning.nothing';
  }
  const leftOut = tiles.length - cells.length - skipped - already;
  const cost = Math.round(cells.length * ZONE_RULES.costPerCell);
  return { ...base, tiles, cells, skipped, already, leftOut, standing: standingOn(world, cells, value), cost, allowed: !reasonKey, reasonKey };
}

/** Rectangle brush: the cells between where the drag began and the pointer. */
export function planZoneStroke(
  world: TerrainWorld,
  tool: 'zone' | 'dezone',
  start: TileCoord,
  end: TileCoord,
  value: number,
  options: ZonePlanOptions,
): ZonePlan {
  return planZoneCells(world, tool, 'rect', rect(start, end), end, value, options);
}

/** Paint brush: the cells the pointer passed over, in order, written once. */
export function planZoneTrail(
  world: TerrainWorld,
  tool: 'zone' | 'dezone',
  trail: TileCoord[],
  value: number,
  options: ZonePlanOptions,
): ZonePlan {
  const pointer = trail[trail.length - 1];
  if (!pointer) {
    return {
      tool,
      brush: 'paint',
      value,
      tiles: [],
      cells: [],
      skipped: 0,
      already: 0,
      standing: 0,
      cost: 0,
      allowed: false,
      reasonKey: 'msg.place.offMap',
    };
  }
  return planZoneCells(world, tool, 'paint', trail, pointer, value, options);
}

/**
 * Fill brush: the whole closed block the pointer stands in. Refused with a reason when the click
 * is not on open ground or when that ground leaks to the map edge.
 */
export function planZoneFill(
  world: TerrainWorld,
  tool: 'zone' | 'dezone',
  pointer: TileCoord,
  value: number,
  options: ZonePlanOptions,
): ZonePlan {
  const empty = (reasonKey: string): ZonePlan => ({
    tool,
    brush: 'fill',
    value,
    tiles: [{ ...pointer }],
    cells: [],
    skipped: 0,
    already: 0,
    standing: 0,
    cost: 0,
    allowed: false,
    reasonKey,
  });
  if (!world.inBounds(pointer.x, pointer.z)) return empty('msg.place.offMap');
  if (world.isWater(pointer.x, pointer.z)) return empty('msg.zoning.water');
  if (zoneOccupied(world, pointer.x, pointer.z)) return empty('msg.zoning.fillBlocked');
  const block = enclosedBlock(world, pointer);
  if (!block) return empty('msg.zoning.fillOpen');
  return planZoneCells(world, tool, 'fill', block, pointer, value, options);
}

/** One brush stroke is one undo step, however many cells it painted. */
export function zoneCommand(world: TerrainWorld, plan: ZonePlan): Command | null {
  if (!plan.allowed || plan.cells.length === 0) return null;
  const before = plan.cells.map((cell) => world.zoneValueAt(cell.x, cell.z));
  const after = plan.value;
  const apply = (value: number, cells: TileCoord[]) => {
    for (const cell of cells) world.setZoneValue(cell.x, cell.z, value);
    world.markCellsDirty(cells);
    world.touch();
  };
  return {
    labelKey: plan.tool === 'dezone' ? 'cmd.dezone' : 'cmd.zone',
    moneyDelta: 0,
    do: () => apply(after, plan.cells),
    undo: () => {
      plan.cells.forEach((cell, index) => world.setZoneValue(cell.x, cell.z, before[index]));
      world.markCellsDirty(plan.cells);
      world.touch();
    },
  };
}

/** Count of painted cells, for the panel's own line. */
export function zonedCellCount(world: TerrainWorld): number {
  let count = 0;
  for (let index = 0; index < world.zones.length; index += 1) {
    if (world.zones[index] !== 0) count += 1;
  }
  return count;
}

/**
 * Zones in a save: a flat list of `index, value, index, value …`. The `zones` field has
 * been in the save shape since version 2 and was empty until now, so older saves load as
 * an unzoned city with no migration needed.
 */
export function zonesToSave(world: TerrainWorld): { tiles: number[] } {
  const tiles: number[] = [];
  for (let index = 0; index < world.zones.length; index += 1) {
    const value = world.zones[index];
    if (value !== 0) tiles.push(index, value);
  }
  return { tiles };
}

export function applySavedZones(world: TerrainWorld, saved: { tiles?: number[] } | undefined): void {
  world.zones.fill(0);
  world.touchZoneRevision();
  const tiles = saved?.tiles ?? [];
  for (let i = 0; i + 1 < tiles.length; i += 2) {
    const index = tiles[i];
    const value = tiles[i + 1];
    if (!Number.isInteger(index) || index < 0 || index >= world.zones.length) continue;
    if (!Number.isInteger(value) || value < 0 || value > 255) continue;
    world.zones[index] = value;
  }
  world.touchZoneRevision();
  world.touch();
}
