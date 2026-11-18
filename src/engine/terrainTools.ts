import balance from '../data/balance.json';
import terrainData from '../data/terrain.json';
import { MODES } from './wizard';
import {
  CELL_AREA,
  CELL_METERS,
  TERRAIN,
  type ModeId,
  type TerrainWorld,
  type TileCoord,
} from './world';

export type TerrainToolId =
  | 'raise'
  | 'lower'
  | 'level'
  | 'smooth'
  | 'slope'
  | 'flat-lot'
  | 'pond'
  | 'lake'
  | 'canal'
  | 'fill-water'
  | 'beach'
  | 'hill'
  | 'mountain'
  | 'erosion';

export interface TerrainToolDef {
  id: TerrainToolId;
  labelKey: string;
  group: 'land' | 'water' | 'landforms';
  shape: 'brush' | 'line' | 'rect' | 'stamp';
  costRule: 'cubic' | 'smooth' | 'water' | 'canal' | 'fill' | 'beach' | 'hill' | 'mountain' | 'erosion';
  rectMax?: number;
  widths?: number[];
  blocked: string[];
  locked?: true;
  /** Smallest / largest brush this tool accepts (terrain.md aspect 19). */
  brushMin?: BrushKey;
  brushMax?: BrushKey;
}

export const TERRAIN_TOOLS = terrainData.tools as TerrainToolDef[];
export const SAND_INDEX = terrainData.types.findIndex((type) => type.id === 'sand');
export const TERRAIN_TOOL_IDS = TERRAIN_TOOLS.map((tool) => tool.id);
export const TOOL_BY_ID = new Map(TERRAIN_TOOLS.map((tool) => [tool.id, tool]));

export type BrushKey = 'S' | 'M' | 'L' | 'XL';

export interface BrushSize {
  key: BrushKey;
  meters: number;
  cells: number;
}

export const BRUSH_SIZES = TERRAIN.brush.sizes as BrushSize[];
export const BRUSH_BY_KEY = new Map(BRUSH_SIZES.map((size) => [size.key, size]));

export function brushSize(key: string): BrushSize {
  return BRUSH_BY_KEY.get(key as BrushKey) ?? BRUSH_BY_KEY.get(TERRAIN.brush.defaultSize as BrushKey) ?? BRUSH_SIZES[1];
}

/** Clamp a brush size to the range the tool allows (e.g. Pond 8–24 m, Erosion 16–48 m). */
export function brushKeyForTool(tool: TerrainToolDef, key: string): BrushKey {
  const order = BRUSH_SIZES.map((size) => size.key);
  let index = order.indexOf(brushSize(key).key);
  if (tool.brushMin) index = Math.max(index, order.indexOf(tool.brushMin));
  if (tool.brushMax) index = Math.min(index, order.indexOf(tool.brushMax));
  return order[index];
}

/**
 * Metres per second a brush lifts at a given strength. `heightPerSecond` is the
 * rate at the default 50 % (terrain.md label: "Raise +2.6 m … 50 %").
 */
export function riseRate(strengthPercent: number): number {
  return TERRAIN.brush.heightPerSecond * (strengthPercent / TERRAIN.brush.defaultStrength);
}

export function isTerrainTool(tool: string | null | undefined): tool is TerrainToolId {
  return Boolean(tool && TOOL_BY_ID.has(tool as TerrainToolId));
}

export function toolUnlocked(
  tool: TerrainToolDef,
  mode: ModeId,
  residents: number,
  /** Everything the city has already unlocked (P-7.4): an unlock is never taken back. */
  unlocked?: readonly string[],
): boolean {
  if (!tool.locked) return true;
  if (mode === 'sandbox') return true;
  if (unlocked?.includes(`terrain:${tool.id}`)) return true;
  return residents >= TERRAIN.unlock.hillMountainResidents;
}

export function lockReason(tool: TerrainToolDef, mode: ModeId, residents: number): string | null {
  return toolUnlocked(tool, mode, residents) ? null : 'msg.lock.population';
}

/** Square, tile-snapped brush footprint. S = 1 cell, M = 2, L = 3, XL = 6. */
export function brushCells(center: TileCoord, brushKey: string): TileCoord[] {
  const cells = brushSize(brushKey).cells;
  const min = -Math.floor(cells / 2);
  const max = Math.floor((cells - 1) / 2);
  const out: TileCoord[] = [];
  for (let dz = min; dz <= max; dz += 1) {
    for (let dx = min; dx <= max; dx += 1) {
      out.push({ x: center.x + dx, z: center.z + dz });
    }
  }
  return out;
}

export function brushWeight(cell: TileCoord, center: TileCoord, brushKey: string, soft: boolean): number {
  const size = brushSize(brushKey).cells;
  if (!soft || size <= 1) return 1;
  const radius = size / 2;
  const dx = cell.x - center.x;
  const dz = cell.z - center.z;
  const distance = Math.sqrt(dx * dx + dz * dz);
  return Math.max(0.2, 1 - (distance / radius) * TERRAIN.brush.softEdge);
}

function lineCells(start: TileCoord, end: TileCoord, width: number): TileCoord[] {
  const cells: TileCoord[] = [];
  const seen = new Set<string>();
  const push = (x: number, z: number) => {
    const key = `${x},${z}`;
    if (seen.has(key)) return;
    seen.add(key);
    cells.push({ x, z });
  };
  let x0 = start.x;
  let z0 = start.z;
  const x1 = end.x;
  const z1 = end.z;
  const dx = Math.abs(x1 - x0);
  const dz = Math.abs(z1 - z0);
  const sx = x0 < x1 ? 1 : -1;
  const sz = z0 < z1 ? 1 : -1;
  let error = dx - dz;
  // Extra width goes across the line, never along it.
  const acrossX = dx < dz;
  for (;;) {
    for (let w = 0; w < width; w += 1) push(x0 + (acrossX ? w : 0), z0 + (acrossX ? 0 : w));
    if (x0 === x1 && z0 === z1) break;
    const doubled = error * 2;
    if (doubled > -dz) {
      error -= dz;
      x0 += sx;
    }
    if (doubled < dx) {
      error += dx;
      z0 += sz;
    }
  }
  return cells;
}

function rectCells(start: TileCoord, end: TileCoord, max: number): TileCoord[] {
  const x0 = Math.min(start.x, end.x);
  const z0 = Math.min(start.z, end.z);
  let x1 = Math.max(start.x, end.x);
  let z1 = Math.max(start.z, end.z);
  if (x1 - x0 + 1 > max) x1 = x0 + max - 1;
  if (z1 - z0 + 1 > max) z1 = z0 + max - 1;
  const out: TileCoord[] = [];
  for (let z = z0; z <= z1; z += 1) {
    for (let x = x0; x <= x1; x += 1) out.push({ x, z });
  }
  return out;
}

export function toolCells(
  tool: TerrainToolDef,
  start: TileCoord,
  end: TileCoord,
  brushKey: string,
  width = 1,
): TileCoord[] {
  if (tool.shape === 'brush') return brushCells(end, brushKeyForTool(tool, brushKey));
  if (tool.shape === 'stamp') return stampCells(end, stampDiameter(tool.id));
  if (tool.shape === 'line') return lineCells(start, end, tool.id === 'canal' ? width : 1);
  return rectCells(start, end, tool.rectMax ?? 32);
}

export function stampDiameter(toolId: TerrainToolId): number {
  return toolId === 'mountain' ? TERRAIN.forms.mountainCells : TERRAIN.forms.hillCells;
}

/** Round stamp footprint of the given diameter in cells, centred on the pointer cell. */
export function stampCells(center: TileCoord, diameter: number): TileCoord[] {
  const radius = diameter / 2;
  const reach = Math.ceil(radius);
  const out: TileCoord[] = [];
  for (let dz = -reach; dz <= reach; dz += 1) {
    for (let dx = -reach; dx <= reach; dx += 1) {
      if (Math.sqrt(dx * dx + dz * dz) <= radius) out.push({ x: center.x + dx, z: center.z + dz });
    }
  }
  return out;
}

/** Is this cell held for this tool? Each tool lists what blocks it in terrain.json. */
export function blockedFor(world: TerrainWorld, tool: TerrainToolDef, cell: TileCoord): boolean {
  const index = world.cellIndex(cell.x, cell.z);
  if (tool.blocked.includes('road') && world.roadCells.has(index)) return true;
  if (tool.blocked.includes('building') && world.occupantAt(cell.x, cell.z)) return true;
  return false;
}

export type SlopeTier = 'flat' | 'plinth' | 'lower-floor' | 'blocked';

export function slopeTier(percent: number): { tier: SlopeTier; costMult: number } {
  const slope = TERRAIN.slope;
  if (percent <= slope.flatMaxPercent) return { tier: 'flat', costMult: 1 };
  if (percent <= slope.plinthMaxPercent) return { tier: 'plinth', costMult: slope.plinthCostMult };
  if (percent <= slope.lowerFloorMaxPercent) return { tier: 'lower-floor', costMult: slope.lowerFloorCostMult };
  return { tier: 'blocked', costMult: 0 };
}

export interface TerrainPreviewOptions {
  brushKey: string;
  strength: number;
  soft: boolean;
  width?: number;
  dragStart?: TileCoord | null;
  money: number | null;
  mode: ModeId;
  residents: number;
  /** Level target picked with the eyedropper (Alt+click); defaults to the drag start. */
  targetHeight?: number | null;
  /** Height of the start cell when the stroke began (so digging does not move the target). */
  startHeight?: number;
}

export interface TerrainPreview {
  kind: 'terrain';
  tool: TerrainToolId;
  tiles: TileCoord[];
  freeCells: TileCoord[];
  allowed: boolean;
  reasonKey: string | null;
  reasonVars?: Record<string, string | number>;
  warningKey?: string;
  warningVars?: Record<string, string | number>;
  heightDelta: number;
  cost: number;
  costPerSecond: number;
  /** Cells the action really covers (Drain water: the whole water body, not the pointer box). */
  areaCells: number;
  /** Level / Flat lot / Slope: the height the ground moves to. */
  targetHeight?: number;
  brushKey: string;
  strength: number;
  locked: boolean;
}

export function costMultiplier(mode: ModeId): number {
  if (mode === 'sandbox') return 0;
  return MODES[mode]?.buildCostMult ?? 1;
}

function cellsInsideWorld(world: TerrainWorld, cells: TileCoord[]): TileCoord[] {
  const seen = new Set<string>();
  const out: TileCoord[] = [];
  for (const cell of cells) {
    if (!world.inBounds(cell.x, cell.z)) continue;
    const key = `${cell.x},${cell.z}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cell);
  }
  return out;
}

function averageDifference(world: TerrainWorld, cells: TileCoord[], targetHeight: number): number {
  if (cells.length === 0) return 0;
  let total = 0;
  for (const cell of cells) total += Math.abs(world.cellHeight(cell.x, cell.z) - targetHeight);
  return total / cells.length;
}

/**
 * The live hover rule for every terrain tool. It reports the exact footprint,
 * cost, height change, blockers and the first reason the action is refused.
 */
export function previewTerrain(
  world: TerrainWorld,
  toolId: TerrainToolId,
  pointer: TileCoord | null,
  options: TerrainPreviewOptions,
): TerrainPreview {
  const tool = TOOL_BY_ID.get(toolId) as TerrainToolDef;
  const empty: TerrainPreview = {
    kind: 'terrain',
    tool: toolId,
    tiles: [],
    freeCells: [],
    allowed: false,
    reasonKey: 'msg.place.offMap',
    heightDelta: 0,
    cost: 0,
    costPerSecond: 0,
    areaCells: 0,
    brushKey: options.brushKey,
    strength: options.strength,
    locked: !toolUnlocked(tool, options.mode, options.residents),
  };
  if (!pointer) return empty;
  if (!world.inBounds(pointer.x, pointer.z)) {
    return { ...empty, reasonKey: 'msg.place.outOfBounds', tiles: [{ x: pointer.x, z: pointer.z }] };
  }

  const start = options.dragStart ?? pointer;
  const rawCells = toolCells(tool, start, pointer, options.brushKey, options.width ?? 1);
  const brushKey = tool.shape === 'brush' ? brushKeyForTool(tool, options.brushKey) : options.brushKey;
  const tiles = cellsInsideWorld(world, rawCells);
  const startHeight = options.startHeight ?? world.cellHeight(start.x, start.z);
  const mult = costMultiplier(options.mode);
  const strength = options.strength / 100;
  const heightDeltaBase = riseRate(options.strength);
  const blockers = world.blockersIn(tiles);
  const freeCells = tiles.filter((cell) => !blockedFor(world, tool, cell));
  const locked = !toolUnlocked(tool, options.mode, options.residents);

  let heightDelta = 0;
  let cost = 0;
  let costPerSecond = 0;
  let areaCells = tiles.length;
  let targetHeight: number | undefined;
  let reasonKey: string | null = null;
  let reasonVars: Record<string, string | number> | undefined;
  let warningKey: string | undefined;
  let warningVars: Record<string, string | number> | undefined;

  if (locked) {
    reasonKey = 'msg.lock.population';
    reasonVars = { n: TERRAIN.unlock.hillMountainResidents };
  } else if (freeCells.length === 0) {
    reasonKey = 'msg.terrain.heldBy';
    reasonVars = { list: world.blockerSummary(tiles) || 'map.blocker.building' };
  } else if (tool.shape === 'brush' && world.roadCells.has(world.cellIndex(pointer.x, pointer.z))) {
    // A brush centred on a road does nothing there: red, not a green square with a footnote (P2-B-06).
    reasonKey = 'msg.terrain.heldBy';
    reasonVars = { list: world.blockerSummary(tiles) || 'map.blocker.road' };
  } else if (tool.id === 'canal' && tiles.some((cell) => world.roadCells.has(world.cellIndex(cell.x, cell.z)))) {
    reasonKey = 'msg.terrain.canalRoad';
  } else if (isDigWaterTool(tool.id) && freeCells.every((cell) => world.isWater(cell.x, cell.z))) {
    // Pond / Lake / Canal on water that is already there: nothing to do, nothing to pay.
    reasonKey = 'msg.terrain.alreadyWater';
  } else if (tool.id === 'pond' || tool.id === 'lake') {
    const level = newWaterLevel(world, tool.id, freeCells, startHeight).level;
    const floodName = world.waterWouldReach(level, freeCells);
    if (floodName) {
      reasonKey = 'msg.terrain.wouldFlood';
      reasonVars = { name: floodName };
    }
  }

  const sandIndex = SAND_INDEX;
  if (tool.costRule === 'hill' || tool.costRule === 'mountain') {
    heightDelta = tool.costRule === 'hill' ? TERRAIN.forms.hillHeight : TERRAIN.forms.mountainHeight;
    cost = tool.costRule === 'hill' ? TERRAIN.cost.hillStamp : TERRAIN.cost.mountainStamp;
  } else if (tool.costRule === 'erosion') {
    costPerSecond = TERRAIN.cost.erosionPerSecond;
    cost = costPerSecond;
  } else if (tool.costRule === 'beach') {
    const newSand = freeCells.filter((cell) => world.typeIndexAt(cell.x, cell.z) !== sandIndex);
    cost = newSand.length * CELL_AREA * TERRAIN.cost.beachPerSquareMetre;
    costPerSecond = cost;
  } else if (tool.costRule === 'fill') {
    const body = world.waterBodyCells(freeCells);
    areaCells = body.length;
    cost = body.length * CELL_AREA * TERRAIN.cost.waterFillPerSquareMetre;
    if (!reasonKey && body.length === 0) reasonKey = 'msg.terrain.noWater';
    // The sea and rivers that run off the map are fixed; one click must never erase them.
    if (!reasonKey && world.touchesEdge(body)) reasonKey = 'msg.terrain.cantDrainSea';
  } else if (tool.costRule === 'canal') {
    heightDelta = -TERRAIN.waterTools.canalDepth;
    const newCells = freeCells.filter((cell) => !world.isWater(cell.x, cell.z));
    cost = newCells.length * CELL_METERS * TERRAIN.cost.canalPerMetre;
  } else if (tool.costRule === 'water') {
    const { bed, depth } = newWaterLevel(world, tool.id, freeCells, startHeight);
    heightDelta = -depth;
    let digVolume = 0;
    let newWater = 0;
    // Cells that are already water are left alone (no dig, no charge).
    for (const cell of freeCells) {
      if (world.isWater(cell.x, cell.z)) continue;
      digVolume += Math.max(0, world.cellHeight(cell.x, cell.z) - bed) * CELL_AREA;
      newWater += 1;
    }
    cost = digVolume * TERRAIN.cost.perCubicMetre + newWater * CELL_AREA * TERRAIN.cost.waterFillPerSquareMetre;
    costPerSecond = cost;
  } else if (tool.id === 'raise' || tool.id === 'lower' || tool.id === 'smooth') {
    const brushKey = brushKeyForTool(tool, options.brushKey);
    // Price the corners the editor really moves: each corner takes the strongest
    // weight of the cells around it (same rule as TerrainEditor.apply).
    const cornerWeights = new Map<number, number>();
    for (const cell of freeCells) {
      const weight = brushWeight(cell, pointer, brushKey, options.soft);
      for (const [x, z] of [
        [cell.x, cell.z],
        [cell.x + 1, cell.z],
        [cell.x, cell.z + 1],
        [cell.x + 1, cell.z + 1],
      ]) {
        if (world.cornerLocked(x, z)) continue;
        const corner = world.cornerIndex(x, z);
        cornerWeights.set(corner, Math.max(cornerWeights.get(corner) ?? 0, weight));
      }
    }
    let weighted = 0;
    for (const weight of cornerWeights.values()) weighted += weight;
    const rise = heightDeltaBase * (tool.id === 'smooth' ? 0.5 : 1);
    heightDelta = tool.id === 'lower' ? -heightDeltaBase : rise;
    costPerSecond = weighted * CELL_AREA * heightDeltaBase * TERRAIN.cost.perCubicMetre;
    if (tool.costRule === 'smooth') costPerSecond *= TERRAIN.cost.smoothFactor;
    cost = costPerSecond;
  } else {
    // Level, Slope and Flat lot move ground toward a target height.
    const target = options.targetHeight ?? startHeight;
    targetHeight = target;
    const delta = averageDifference(world, freeCells, target);
    heightDelta = target - (freeCells.length ? world.cellHeight(pointer.x, pointer.z) : 0);
    cost = freeCells.length * CELL_AREA * delta * TERRAIN.cost.perCubicMetre * (tool.id === 'level' ? strength : 1);
    costPerSecond = cost;
  }

  cost *= mult;
  costPerSecond *= mult;

  const oneShot = tool.shape === 'line' || tool.shape === 'rect' || tool.shape === 'stamp';
  if (!reasonKey && mult > 0) {
    const money = options.money ?? 0;
    if (money <= 0 || (oneShot && cost > money)) {
      reasonKey = 'msg.money.notEnough';
      reasonVars = { cost: Math.ceil(cost) };
    }
  }

  if (!reasonKey && tool.id === 'raise' && freeCells.every((cell) => world.cellHeight(cell.x, cell.z) >= TERRAIN.maxHeight)) {
    reasonKey = 'msg.terrain.tooHigh';
  }
  if (!reasonKey && tool.id === 'lower' && freeCells.every((cell) => world.cellHeight(cell.x, cell.z) <= TERRAIN.minHeight)) {
    reasonKey = 'msg.terrain.tooDeep';
  }

  if (!reasonKey && blockers.length > 0) {
    warningKey = 'msg.terrain.heldBy';
    warningVars = { list: world.blockerSummary(tiles) };
  }
  // New water that links two bodies at different levels evens them out; the higher one drops.
  if (!reasonKey && !warningKey && isDigWaterTool(tool.id) && newWaterLevel(world, tool.id, freeCells, startHeight).mixed) {
    warningKey = 'msg.terrain.waterEvensOut';
  }

  const allowed = !reasonKey;
  return {
    kind: 'terrain',
    tool: toolId,
    tiles,
    freeCells,
    allowed,
    reasonKey,
    reasonVars,
    warningKey,
    warningVars,
    heightDelta: Math.round(heightDelta * 10) / 10,
    cost: Math.max(0, Math.round(cost)),
    costPerSecond: Math.max(0, Math.round(costPerSecond)),
    areaCells,
    targetHeight: targetHeight === undefined ? undefined : Math.round(targetHeight * 10) / 10,
    brushKey,
    strength: options.strength,
    locked,
  };
}

/** Pond, Lake and Canal dig ground and fill it with water. */
export function isDigWaterTool(toolId: TerrainToolId): boolean {
  return toolId === 'pond' || toolId === 'lake' || toolId === 'canal';
}

/**
 * Water level and bed for a Pond / Lake / Canal on these cells. New water that
 * touches existing water joins it at that body's level, so one body never has
 * two levels; otherwise the level comes from the ground where the stroke began.
 */
export function newWaterLevel(
  world: TerrainWorld,
  toolId: TerrainToolId,
  cells: TileCoord[],
  startHeight: number,
): { level: number; bed: number; depth: number; mixed: boolean } {
  const water = TERRAIN.waterTools;
  const offset = toolId === 'pond' ? water.pondWaterOffset : toolId === 'lake' ? water.lakeWaterOffset : water.canalWaterOffset;
  const depth = toolId === 'pond' ? water.pondDepth : toolId === 'lake' ? water.lakeDepth : water.canalDepth;
  const join = world.waterJoin(cells);
  const level = join ? join.level : startHeight - offset;
  return { level, bed: level - depth, depth, mixed: join?.mixed ?? false };
}

export function formatBrushMeters(key: string): number {
  return brushSize(key).meters;
}

export function terrainModeMultiplier(mode: ModeId): number {
  return costMultiplier(mode);
}

export const WATER_LEVEL_ABSENT = -Infinity;

export function isWaterTool(toolId: TerrainToolId): boolean {
  const tool = TOOL_BY_ID.get(toolId);
  return tool?.group === 'water';
}

export function terrainBalance() {
  return balance.terrain;
}
