import mapConfig from '../data/mapEditor.json';
import modesData from '../data/modes.json';
import tradeData from '../data/trade.json';
import { MAX_UNDO_STEPS } from './commands';
import { TERRAIN, TERRAIN_TYPES, type EdgeConnection, type ModeId, type TileCoord } from './world';
import { brushCells, brushWeight, slopeTier } from './terrainTools';

/**
 * The map editor's model (`map-editor.md` §2, §3, §11, §21).
 *
 * A player-made map is the game's ground in the save's own units — heights a corner in metres,
 * ground types and water a cell — plus the four start conditions (name, edge links, start cell,
 * size). It never holds roads, buildings, districts or money: everything downstream builds those
 * from the ground exactly as it does on a built-in map.
 *
 * Everything here is pure except `MapHistory`, which mutates the map it is handed the way the
 * terrain editor does. No money is ever charged and no mode gate applies.
 */

export const MAP_EDITOR = mapConfig;
export const MAP_SIZES: readonly number[] = mapConfig.sizes;
export const MAP_START_MONEY = mapConfig.startMoney;
/** Water is `-Infinity` in the live arrays and `-32768` in a file, as in a city save. */
export const NO_WATER = -Infinity;

/** Which border a link sits on: north (z = 0), south (z = size), west (x = 0), east (x = size). */
export type MapSide = 'n' | 's' | 'w' | 'e';
export type MapEdgeKind = 'road' | 'water';
/** Where a map came from: drawn here, read from a file, or copied out of a saved city. */
export type MapSource = 'custom' | 'imported' | 'city';

/** One map in the player's library, and the same object a city copies into its save. */
export interface CustomMap {
  id: string;
  name: string;
  description: string;
  tags: string[];
  size: number;
  seed: number;
  /** (size + 1)² corner heights in metres. */
  heights: Float32Array;
  /** size² ground-type indexes (the same indexes `terrainTypeAt` reads). */
  types: Uint8Array;
  /** size² water levels in metres; `-Infinity` where there is no water. */
  water: Float32Array;
  edges: EdgeConnection[];
  start: { x: number; z: number };
  /** Classic/Tough start money; null means "use the mode's own base" (§2.8). */
  startMoney: number | null;
  source: MapSource;
  createdAt: string;
  updatedAt: string;
}

export interface BlankMapOptions {
  size?: number;
  name?: string;
  seed?: number;
  id?: string;
  now?: string;
}

function stamp(): string {
  return new Date().toISOString();
}

/** A new library id; the same rule the album uses for cities. */
export function freshMapId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  } catch {
    // An older browser: fall through to a stamp.
  }
  return `map-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}

export function isMapSize(size: number): boolean {
  return MAP_SIZES.includes(size);
}

/** The refusal for a size the editor does not offer, or null when it is one of the three. */
export function sizeRefusal(size: number): string | null {
  return isMapSize(size) ? null : 'msg.editor.badSize';
}

/**
 * A new map: a flat plain at the middle height, no water, no edge links, one start cell in the
 * middle and the name "Untitled Map" (§2.2). Throws for a size the editor does not offer; the
 * screens ask `sizeRefusal` first, and `resizeMap` returns the same refusal without throwing.
 */
export function createBlankMap(options: BlankMapOptions = {}): CustomMap {
  const size = options.size ?? mapConfig.defaultSize;
  if (!isMapSize(size)) throw new RangeError(`bad map size: ${size}`);
  const corners = (size + 1) * (size + 1);
  const now = options.now ?? stamp();
  const middle = Math.floor(size / 2);
  return {
    id: options.id ?? freshMapId(),
    name: options.name ?? 'Untitled Map',
    description: '',
    tags: [],
    size,
    seed: options.seed ?? 1,
    heights: new Float32Array(corners).fill(mapConfig.blankHeight),
    types: new Uint8Array(size * size),
    water: new Float32Array(size * size).fill(NO_WATER),
    edges: [],
    start: { x: middle, z: middle },
    startMoney: null,
    source: 'custom',
    createdAt: now,
    updatedAt: now,
  };
}

export type ResizeResult = { ok: true; map: CustomMap } | { ok: false; reasonKey: string };

/**
 * Resize, keeping the **middle** of the old map (§2.3, answer 10). Cells outside the new bounds are
 * dropped for good: the caller clears the undo history after the confirmation (§4, answer 11).
 */
export function resizeMap(map: CustomMap, size: number): ResizeResult {
  if (!isMapSize(size)) return { ok: false, reasonKey: 'msg.editor.badSize' };
  if (size === map.size) return { ok: true, map: { ...map, updatedAt: stamp() } };
  const from = map.size;
  const offset = Math.floor((from - size) / 2);
  const heights = new Float32Array((size + 1) * (size + 1));
  const types = new Uint8Array(size * size);
  const water = new Float32Array(size * size).fill(NO_WATER);
  for (let z = 0; z <= size; z += 1) {
    const sourceZ = z + offset;
    if (sourceZ < 0 || sourceZ > from) continue;
    for (let x = 0; x <= size; x += 1) {
      const sourceX = x + offset;
      if (sourceX < 0 || sourceX > from) continue;
      heights[z * (size + 1) + x] = map.heights[sourceZ * (from + 1) + sourceX];
    }
  }
  for (let z = 0; z < size; z += 1) {
    const sourceZ = z + offset;
    if (sourceZ < 0 || sourceZ >= from) continue;
    for (let x = 0; x < size; x += 1) {
      const sourceX = x + offset;
      if (sourceX < 0 || sourceX >= from) continue;
      types[z * size + x] = map.types[sourceZ * from + sourceX];
      water[z * size + x] = map.water[sourceZ * from + sourceX];
    }
  }
  // The start moves with the ground it marks; a start outside the new map lands on the nearest cell.
  const start = {
    x: Math.max(0, Math.min(size - 1, Math.round(map.start.x) - offset)),
    z: Math.max(0, Math.min(size - 1, Math.round(map.start.z) - offset)),
  };
  return {
    ok: true,
    map: { ...map, size, heights, types, water, start, updatedAt: stamp() },
  };
}

/** Start money is clamped, never refused: the field stops at the limit (§3). */
export function clampStartMoney(value: number | null | undefined): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  return Math.max(mapConfig.startMoney.min, Math.min(mapConfig.startMoney.max, Math.round(value)));
}

interface ModeRow {
  startMoney?: number | null;
}

/** The money a city starting on this map begins with: the map's own, or the mode's base (§2.8, §9). */
export function startMoneyFor(map: CustomMap, mode: ModeId): number | null {
  if (mode === 'sandbox') return null;
  if (map.startMoney !== null) return clampStartMoney(map.startMoney);
  const row = (modesData as Record<string, ModeRow | undefined>)[mode];
  const base = row?.startMoney;
  return typeof base === 'number' && Number.isFinite(base) ? base : null;
}

/** A cell's steepness as the game measures it: the corner spread over one cell's width, in percent. */
export function mapSlopePercent(map: CustomMap, x: number, z: number): number {
  if (x < 0 || z < 0 || x >= map.size || z >= map.size) return 0;
  const stride = map.size + 1;
  const base = z * stride + x;
  const corners = [
    map.heights[base],
    map.heights[base + 1],
    map.heights[base + stride],
    map.heights[base + stride + 1],
  ];
  const min = Math.min(...corners);
  const max = Math.max(...corners);
  return ((max - min) / TERRAIN.cellMeters) * 100;
}

/** The start must be dry, in bounds, and gentle enough to build on (§3 `msg.editor.needsStart`). */
export function startIsBuildable(map: CustomMap, cell: { x: number; z: number } = map.start): boolean {
  const x = Math.round(cell.x);
  const z = Math.round(cell.z);
  if (x < 0 || z < 0 || x >= map.size || z >= map.size) return false;
  if (Number.isFinite(map.water[z * map.size + x])) return false;
  return slopeTier(mapSlopePercent(map, x, z)).tier !== 'blocked';
}

export type ChecklistId = 'name' | 'start' | 'edge' | 'size';

export interface ChecklistRow {
  id: ChecklistId;
  ok: boolean;
  messageKey: string;
}

/** The four rows of the checklist panel, in the order the panel shows them (§2.9). */
export function checklist(map: CustomMap): ChecklistRow[] {
  const name = map.name.trim();
  return [
    { id: 'name', ok: name.length > 0, messageKey: 'msg.editor.nameEmpty' },
    { id: 'start', ok: startIsBuildable(map), messageKey: 'msg.editor.needsStart' },
    { id: 'edge', ok: hasRoadEdge(map), messageKey: 'msg.editor.needsEdge' },
    { id: 'size', ok: isMapSize(map.size), messageKey: 'msg.editor.badSize' },
  ];
}

/** The first thing blocking a save or an export, in the table's order, or null when all pass. */
export function mapRefusal(map: CustomMap): string | null {
  if (!isMapSize(map.size)) return 'msg.editor.badSize';
  if (map.name.trim().length === 0) return 'msg.editor.nameEmpty';
  if (!hasRoadEdge(map)) return 'msg.editor.needsEdge';
  if (!startIsBuildable(map)) return 'msg.editor.needsStart';
  return null;
}

function hasRoadEdge(map: CustomMap): boolean {
  return map.edges.some((edge) => edge.kind === 'road');
}

/** The heart of the fraction the edge link stores: cells a side, so all three sizes keep it in place. */
function fractionAlong(side: MapSide, cell: number, size: number): { x: number; z: number } {
  const along = (cell + 0.5) / size;
  if (side === 'n') return { x: along, z: 0 };
  if (side === 's') return { x: along, z: 1 };
  if (side === 'w') return { x: 0, z: along };
  return { x: 1, z: along };
}

/** Which cell of this side an edge's fractions sit on (the wizard and the checklist use it). */
export function edgeCellOf(edge: EdgeConnection, size: number): { side: MapSide; cell: number } {
  if (edge.z === 0) return { side: 'n', cell: Math.max(0, Math.min(size - 1, Math.floor(edge.x * size))) };
  if (edge.z === 1) return { side: 's', cell: Math.max(0, Math.min(size - 1, Math.floor(edge.x * size))) };
  if (edge.x === 0) return { side: 'w', cell: Math.max(0, Math.min(size - 1, Math.floor(edge.z * size))) };
  return { side: 'e', cell: Math.max(0, Math.min(size - 1, Math.floor(edge.z * size))) };
}

/** The link on one border cell, if there is one. */
export function edgeAt(map: CustomMap, side: MapSide, cell: number): EdgeConnection | undefined {
  if (cell < 0 || cell >= map.size) return undefined;
  const spot = fractionAlong(side, cell, map.size);
  return map.edges.find(
    (edge) =>
      (edge.kind === 'road' || edge.kind === 'water') &&
      Math.abs(edge.x - spot.x) < 0.5 / map.size &&
      Math.abs(edge.z - spot.z) < 0.5 / map.size,
  );
}

/**
 * Click a border cell to add a link, click the same cell again to remove it (§2.6, §4). One link a
 * cell: clicking with the other kind replaces it. Pure — the caller's history notes the before.
 */
export function toggleEdge(map: CustomMap, side: MapSide, cell: number, kind: MapEdgeKind): CustomMap {
  if (cell < 0 || cell >= map.size) return map;
  const spot = fractionAlong(side, cell, map.size);
  const existing = edgeAt(map, side, cell);
  const without = map.edges.filter((edge) => edge !== existing);
  if (existing && existing.kind === kind) return { ...map, edges: without, updatedAt: stamp() };
  const labelKey = kind === 'road' ? 'map.edge.countryRoad' : 'map.edge.river';
  return { ...map, edges: [...without, { kind, x: spot.x, z: spot.z, labelKey }], updatedAt: stamp() };
}

/** Every border cell that holds a link, for the editor's markers and the checklist. */
export function edgeCells(map: CustomMap): Array<{ side: MapSide; cell: number; kind: MapEdgeKind }> {
  const rows: Array<{ side: MapSide; cell: number; kind: MapEdgeKind }> = [];
  for (const edge of map.edges) {
    if (edge.kind !== 'road' && edge.kind !== 'water') continue;
    const { side, cell } = edgeCellOf(edge, map.size);
    rows.push({ side, cell, kind: edge.kind });
  }
  return rows;
}

/** The ground of a city, as far as a map may take it (`map-editor.md` §21, answer 1). */
export interface CityGroundSource {
  size: number;
  seed: number;
  heights: ArrayLike<number>;
  types: ArrayLike<number>;
  waterLevels: ArrayLike<number>;
  start: { x: number; z: number };
  /** Cells a road stands on, so the border links can be guessed from the roads that reach it. */
  roadCells?: ReadonlySet<number>;
}

/**
 * City → map: heights, ground types and water only; roads, buildings, districts and money dropped.
 * Edges are guessed from the roads that touch the border, and the city's own start cell is the
 * map's start. The result is a normal custom map that can be edited before it is saved.
 */
export function cityToMap(source: CityGroundSource, options: { name?: string; now?: string } = {}): CustomMap {
  const size = source.size;
  const now = options.now ?? stamp();
  const heights = new Float32Array((size + 1) * (size + 1));
  for (let index = 0; index < heights.length; index += 1) heights[index] = source.heights[index] ?? 0;
  const types = new Uint8Array(size * size);
  for (let index = 0; index < types.length; index += 1) types[index] = source.types[index] ?? 0;
  const water = new Float32Array(size * size).fill(NO_WATER);
  for (let index = 0; index < water.length; index += 1) {
    const level = source.waterLevels[index];
    water[index] = level === undefined || level === null ? NO_WATER : level;
  }
  const edges: EdgeConnection[] = [];
  const seen = new Set<string>();
  for (const index of source.roadCells ?? []) {
    if (index < 0 || index >= size * size) continue;
    const x = index % size;
    const z = Math.floor(index / size);
    const sides: Array<{ side: MapSide; cell: number }> = [];
    if (z === 0) sides.push({ side: 'n', cell: x });
    if (z === size - 1) sides.push({ side: 's', cell: x });
    if (x === 0) sides.push({ side: 'w', cell: z });
    if (x === size - 1) sides.push({ side: 'e', cell: z });
    for (const { side, cell } of sides) {
      const key = `${side}:${cell}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const spot = fractionAlong(side, cell, size);
      edges.push({ kind: 'road', x: spot.x, z: spot.z, labelKey: 'map.edge.countryRoad' });
    }
  }
  return {
    id: freshMapId(),
    name: options.name ?? 'Untitled Map',
    description: '',
    tags: [],
    size,
    seed: source.seed,
    heights,
    types,
    water,
    edges,
    start: {
      x: Math.max(0, Math.min(size - 1, Math.round(source.start.x))),
      z: Math.max(0, Math.min(size - 1, Math.round(source.start.z))),
    },
    startMoney: null,
    source: 'city',
    createdAt: now,
    updatedAt: now,
  };
}

interface OpenStep {
  corners: Map<number, number>;
  cells: Map<number, [number, number]>;
  edges?: EdgeConnection[];
  start?: { x: number; z: number };
}

interface MapStep {
  corners: Array<{ index: number; before: number; after: number }>;
  cells: Array<{ index: number; beforeType: number; afterType: number; beforeWater: number; afterWater: number }>;
  edges?: { before: EdgeConnection[]; after: EdgeConnection[] };
  start?: { before: { x: number; z: number }; after: { x: number; z: number } };
}

/** The cells a Ground brush covers: the game's square brush, its rim dropped when soft (§2.5). */
export function groundCells(center: TileCoord, brushKey: string, soft = true): TileCoord[] {
  const cells = brushCells(center, brushKey);
  if (!soft) return cells;
  return cells.filter((cell) => brushWeight(cell, center, brushKey, true) >= 0.5);
}

/**
 * Paint ground (and so the resource it carries, §2.5). The map's own `types` is written in place, so
 * the world the editor draws aliases it; the caller has already told the history what was there.
 * Returns how many cells changed.
 */
export function paintGround(
  map: CustomMap,
  center: TileCoord,
  groundIndex: number,
  brushKey: string,
  soft = true,
): number {
  if (groundIndex < 0 || groundIndex >= TERRAIN_TYPES.length) return 0;
  let painted = 0;
  for (const cell of groundCells(center, brushKey, soft)) {
    if (cell.x < 0 || cell.z < 0 || cell.x >= map.size || cell.z >= map.size) continue;
    const index = cell.z * map.size + cell.x;
    if (map.types[index] === groundIndex) continue;
    map.types[index] = groundIndex;
    painted += 1;
  }
  if (painted > 0) map.updatedAt = stamp();
  return painted;
}

/** One row of the Ground palette: the ground, and the resource an industry reads from it. */
export interface GroundPaletteRow {
  index: number;
  typeId: string;
  nameKey: string;
  color: string;
  /** `trade.json`'s resource key, or null for ground no industry reads. */
  resource: string | null;
  resourceNameKey: string | null;
}

interface ResourceRow {
  nameKey: string;
  terrain: string[];
}

/** The palette, in `terrain.json`'s ground order, each ground naming its resource in our words. */
export function groundPalette(): GroundPaletteRow[] {
  const resources = tradeData.resources as Record<string, ResourceRow>;
  return TERRAIN_TYPES.map((type, index) => {
    const carrier = Object.entries(resources).find(([, row]) => row.terrain.includes(type.id));
    return {
      index,
      typeId: type.id,
      nameKey: type.nameKey,
      color: type.color,
      resource: carrier ? carrier[0] : null,
      resourceNameKey: carrier ? carrier[1].nameKey : null,
    };
  });
}

/**
 * Undo for the editor (`map-editor.md` §11): one stroke is one step, and a stroke records only the
 * corners and cells it touched — a 384² map's 100 steps would otherwise hold 100 copies of 0.7 MB.
 * Edges and the start cell are tiny, so they are copied whole. Adding or removing a link and moving
 * the start are steps of their own; a name edit is not.
 */
export class MapHistory {
  private readonly undoStack: MapStep[] = [];
  private readonly redoStack: MapStep[] = [];
  private open: OpenStep | null = null;

  constructor(
    private readonly map: CustomMap,
    private readonly limit: number = MAX_UNDO_STEPS,
  ) {}

  get undoCount(): number {
    return this.undoStack.length;
  }

  get redoCount(): number {
    return this.redoStack.length;
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0 && this.open === null;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0 && this.open === null;
  }

  begin(): void {
    this.open = { corners: new Map(), cells: new Map() };
  }

  /** Call before writing a corner's height. */
  touchCorner(index: number): void {
    if (!this.open || this.open.corners.has(index)) return;
    this.open.corners.set(index, this.map.heights[index]);
  }

  /** Seed a step with a value from before a stroke, for a stroke another editor applied. */
  pickCorner(index: number, before: number): void {
    if (!this.open || this.open.corners.has(index)) return;
    this.open.corners.set(index, before);
  }

  /** Seed a cell with the ground type and water it had before a stroke another editor applied. */
  pickCell(index: number, beforeType: number, beforeWater: number): void {
    if (!this.open || this.open.cells.has(index)) return;
    this.open.cells.set(index, [beforeType, beforeWater]);
  }

  /**
   * Record a stroke the terrain editor already wrote: the values it kept from before the stroke are
   * the step's before-side, and the map holds the after-side. One stroke is one step (§11).
   */
  record(before: {
    heights: ReadonlyMap<number, number>;
    types: ReadonlyMap<number, number>;
    water: ReadonlyMap<number, number>;
  }): boolean {
    this.begin();
    for (const [index, value] of before.heights) this.pickCorner(index, value);
    // Water and ground change separately: a dug pond changes water only, so walk both lists.
    for (const index of new Set([...before.types.keys(), ...before.water.keys()])) {
      this.pickCell(
        index,
        before.types.get(index) ?? this.map.types[index],
        before.water.get(index) ?? this.map.water[index],
      );
    }
    return this.commit();
  }

  /** Call before writing a cell's ground type or water level. */
  touchCell(index: number): void {
    if (!this.open || this.open.cells.has(index)) return;
    this.open.cells.set(index, [this.map.types[index], this.map.water[index]]);
  }

  /** Call before replacing the edge links. */
  noteEdges(): void {
    if (this.open && !this.open.edges) this.open.edges = this.map.edges.map((edge) => ({ ...edge }));
  }

  /** Call before moving the start cell. */
  noteStart(): void {
    if (this.open && !this.open.start) this.open.start = { ...this.map.start };
  }

  /** Finish a stroke. Returns true when a step was recorded (nothing touched = no step). */
  commit(): boolean {
    const open = this.open;
    this.open = null;
    if (!open) return false;
    const step: MapStep = { corners: [], cells: [] };
    for (const [index, before] of open.corners) {
      const after = this.map.heights[index];
      if (after !== before) step.corners.push({ index, before, after });
    }
    for (const [index, [beforeType, beforeWater]] of open.cells) {
      const afterType = this.map.types[index];
      const afterWater = this.map.water[index];
      if (afterType !== beforeType || afterWater !== beforeWater) {
        step.cells.push({ index, beforeType, afterType, beforeWater, afterWater });
      }
    }
    if (open.edges) {
      const after = this.map.edges.map((edge) => ({ ...edge }));
      if (JSON.stringify(after) !== JSON.stringify(open.edges)) step.edges = { before: open.edges, after };
    }
    if (open.start) {
      const after = { ...this.map.start };
      if (after.x !== open.start.x || after.z !== open.start.z) step.start = { before: open.start, after };
    }
    if (step.corners.length === 0 && step.cells.length === 0 && !step.edges && !step.start) return false;
    this.undoStack.push(step);
    while (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack.length = 0;
    return true;
  }

  /** Abandon an open stroke without recording it. */
  cancel(): void {
    this.open = null;
  }

  undo(): boolean {
    const step = this.undoStack.pop();
    if (!step) return false;
    for (const cell of step.cells) {
      this.map.types[cell.index] = cell.beforeType;
      this.map.water[cell.index] = cell.beforeWater;
    }
    for (const corner of step.corners) this.map.heights[corner.index] = corner.before;
    if (step.edges) this.map.edges = step.edges.before.map((edge) => ({ ...edge }));
    if (step.start) this.map.start = { ...step.start.before };
    this.redoStack.push(step);
    return true;
  }

  redo(): boolean {
    const step = this.redoStack.pop();
    if (!step) return false;
    for (const cell of step.cells) {
      this.map.types[cell.index] = cell.afterType;
      this.map.water[cell.index] = cell.afterWater;
    }
    for (const corner of step.corners) this.map.heights[corner.index] = corner.after;
    if (step.edges) this.map.edges = step.edges.after.map((edge) => ({ ...edge }));
    if (step.start) this.map.start = { ...step.start.after };
    this.undoStack.push(step);
    return true;
  }

  /** After a resize or a fresh load the old indices mean nothing, so every step is dropped (§4). */
  clear(): void {
    this.undoStack.length = 0;
    this.redoStack.length = 0;
    this.open = null;
  }
}
