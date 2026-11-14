import roadsData from '../data/roads.json';
import type { Command } from './commands';
import type { PreviewResult } from './preview';
import { MODES } from './wizard';
import type { RoadChange, RoadEdge, RoadNode, SavedRoadEdge, SavedRoadNetwork } from './roadGraph';
import { CELL_METERS, TERRAIN_TYPES, terrainTypeAt, type ModeId, type TerrainWorld, type TileCoord, type TreeInstance } from './world';

export const ROAD_TOOL = 'road';

export interface RoadType {
  id: string;
  nameKey: string;
  tab: string;
  lanes: number;
  oneWay: boolean;
  speedKmh: number;
  capacity: number;
  costPerTile: number;
  upkeepPerTile: number;
  maxGradePercent: number;
  minRadiusMeters: number;
  maxSpanMeters: number;
  widthCells: number;
  unlockResidents: number;
  color: string;
  /** Which road is "better" when one is drawn over another (PROPOSED, follows junctions.md order). */
  upgradeRank: number;
  /** Streets-tab heading (twoWay / oneWay / people); other tabs have none. */
  group?: string;
  /** Tile-icon extras the other fields cannot express (PROPOSED panel data). */
  icon: { surface: 'asphalt' | 'paving'; marks: RoadMark[] };
}

export type RoadMark = 'median' | 'sidewalk' | 'bays' | 'trees' | 'diagonal';
export const ROAD_MARKS: RoadMark[] = ['median', 'sidewalk', 'bays', 'trees', 'diagonal'];

export const ROAD_RULES = roadsData;
export const ROAD_TYPES = roadsData.types as RoadType[];
export const ROAD_TABS = roadsData.tabs as string[];
const BY_ID = new Map(ROAD_TYPES.map((type) => [type.id, type]));

export function roadType(id: string): RoadType | undefined {
  return BY_ID.get(id);
}

export function isRoadTool(tool: string | null | undefined): boolean {
  return tool === ROAD_TOOL;
}

export function roadUnlocked(type: RoadType, mode: ModeId, residents: number): boolean {
  return mode === 'sandbox' || residents >= type.unlockResidents;
}

export function modeCostMult(mode: ModeId): number {
  return MODES[mode]?.buildCostMult ?? 1;
}

export function slopeCostMult(gradePercent: number): number {
  for (const tier of roadsData.slopeCost) if (gradePercent <= tier.maxGradePercent) return tier.mult;
  return roadsData.slopeCost[roadsData.slopeCost.length - 1].mult;
}

const round2 = (value: number) => Math.round(value * 100) / 100;

// ---- Geometry (metres) ------------------------------------------------------

export function tileCentre(tile: TileCoord): { x: number; z: number } {
  return { x: tile.x * CELL_METERS + CELL_METERS / 2, z: tile.z * CELL_METERS + CELL_METERS / 2 };
}

function distanceToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax;
  const dz = bz - az;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lengthSq));
  const x = ax + dx * t;
  const z = az + dz * t;
  return { t, x, z, distance: Math.hypot(px - x, pz - z) };
}

/**
 * The thin, edge-joined row of cells a straight centre line passes through (a grid walk).
 * Axis-aligned roads are one cell wide; any other angle is a clean staircase where each
 * cell touches the next along an edge. Walked from the end with the smaller (x, z), so the
 * same road gives the same cells whichever way it was drawn.
 */
export function lineCells(ax: number, az: number, bx: number, bz: number): TileCoord[] {
  if (bx < ax || (bx === ax && bz < az)) [ax, az, bx, bz] = [bx, bz, ax, az];
  let cx = Math.floor(ax / CELL_METERS);
  let cz = Math.floor(az / CELL_METERS);
  const ex = Math.floor(bx / CELL_METERS);
  const ez = Math.floor(bz / CELL_METERS);
  const dx = bx - ax;
  const dz = bz - az;
  const stepX = Math.sign(dx);
  const stepZ = Math.sign(dz);
  const deltaX = dx === 0 ? Infinity : CELL_METERS / Math.abs(dx);
  const deltaZ = dz === 0 ? Infinity : CELL_METERS / Math.abs(dz);
  let maxX = dx === 0 ? Infinity : ((stepX > 0 ? (cx + 1) * CELL_METERS - ax : ax - cx * CELL_METERS) / Math.abs(dx));
  let maxZ = dz === 0 ? Infinity : ((stepZ > 0 ? (cz + 1) * CELL_METERS - az : az - cz * CELL_METERS) / Math.abs(dz));
  const cells: TileCoord[] = [];
  const limit = Math.abs(ex - cx) + Math.abs(ez - cz) + 1;
  for (let i = 0; i < limit; i += 1) {
    cells.push({ x: cx, z: cz });
    if (cx === ex && cz === ez) break;
    // A tie (a line through a cell corner) steps along x first, then z, so the walk stays edge-joined.
    const stepAlongX = cz === ez || (cx !== ex && maxX <= maxZ);
    if (stepAlongX) {
      cx += stepX;
      maxX += deltaX;
    } else {
      cz += stepZ;
      maxZ += deltaZ;
    }
  }
  return cells;
}

/**
 * The cells a straight road claims: the thin walk along its centre line (`lineCells`). Wide
 * roads also claim one extra cell on one side. PROPOSED shape rule (owner Q1).
 */
export function segmentCells(
  size: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  widthCells: number,
): { cells: TileCoord[]; outside: boolean } {
  const base = new Map<string, TileCoord>();
  for (const cell of lineCells(ax, az, bx, bz)) base.set(`${cell.x},${cell.z}`, cell);
  const all = new Map(base);
  if (widthCells >= 2) {
    // Same shape whichever way the road was drawn.
    let dx = bx - ax;
    let dz = bz - az;
    if (dx < 0 || (dx === 0 && dz < 0)) {
      dx = -dx;
      dz = -dz;
    }
    const length = Math.hypot(dx, dz) || 1;
    const nx = -dz / length;
    const nz = dx / length;
    const shiftX = Math.abs(nx) > 0.38 ? Math.sign(nx) : 0;
    const shiftZ = Math.abs(nz) > 0.38 ? Math.sign(nz) : 0;
    for (const cell of base.values()) {
      for (let step = 1; step < widthCells; step += 1) {
        const cx = cell.x + shiftX * step;
        const cz = cell.z + shiftZ * step;
        all.set(`${cx},${cz}`, { x: cx, z: cz });
      }
    }
  }
  let outside = false;
  const cells: TileCoord[] = [];
  for (const cell of all.values()) {
    if (cell.x < 0 || cell.z < 0 || cell.x >= size || cell.z >= size) outside = true;
    else cells.push(cell);
  }
  cells.sort((a, b) => a.z - b.z || a.x - b.x);
  return { cells, outside };
}

/** Steepest grade (percent) along a straight road, measured over `gradeSampleMeters` steps. */
export function gradeAlong(world: TerrainWorld, ax: number, az: number, bx: number, bz: number): number {
  const length = Math.hypot(bx - ax, bz - az);
  const step = roadsData.gradeSampleMeters;
  const count = Math.max(1, Math.ceil(length / step));
  let worst = 0;
  let previous = world.heightAt(ax / CELL_METERS, az / CELL_METERS);
  for (let i = 1; i <= count; i += 1) {
    const t = i / count;
    const h = world.heightAt((ax + (bx - ax) * t) / CELL_METERS, (az + (bz - az) * t) / CELL_METERS);
    const run = length / count;
    worst = Math.max(worst, (Math.abs(h - previous) / run) * 100);
    previous = h;
  }
  return worst;
}

// ---- Snapping ---------------------------------------------------------------

export interface RoadSnap {
  kind: 'free' | 'node' | 'side';
  x: number;
  z: number;
  nodeId?: string;
  edgeId?: string;
  /** Edges this end may overlap near its point (it is joining them). */
  reachEdges: string[];
}

export function snapPoint(world: TerrainWorld, tile: TileCoord): RoadSnap {
  const centre = tileCentre(tile);
  const free: RoadSnap = { kind: 'free', x: centre.x, z: centre.z, reachEdges: [] };
  const edgeIds = world.roads.edgesAtCell(world.cellIndex(tile.x, tile.z));
  if (edgeIds.length === 0) return free;

  let bestNode: { node: RoadNode; distance: number } | null = null;
  let bestSide: { edge: RoadEdge; x: number; z: number; distance: number } | null = null;
  for (const id of edgeIds) {
    const edge = world.roads.edges.get(id);
    const from = edge && world.roads.nodes.get(edge.from);
    const to = edge && world.roads.nodes.get(edge.to);
    if (!edge || !from || !to) continue;
    for (const node of [from, to]) {
      const distance = Math.hypot(node.x - centre.x, node.z - centre.z);
      if (!bestNode || distance < bestNode.distance) bestNode = { node, distance };
    }
    const hit = distanceToSegment(centre.x, centre.z, from.x, from.z, to.x, to.z);
    if (!bestSide || hit.distance < bestSide.distance) bestSide = { edge, x: hit.x, z: hit.z, distance: hit.distance };
  }
  const reach = roadsData.snap.endMeters;
  const snapToNode = (node: RoadNode): RoadSnap => ({
    kind: 'node',
    x: node.x,
    z: node.z,
    nodeId: node.id,
    reachEdges: world.roads.edgesAtNode(node.id).map((edge) => edge.id),
  });
  if (bestNode && bestNode.distance <= reach) return snapToNode(bestNode.node);
  if (!bestSide) return free;
  // A point on a road side that is close to its end joins the end instead.
  const from = world.roads.nodes.get(bestSide.edge.from);
  const to = world.roads.nodes.get(bestSide.edge.to);
  for (const node of [from, to]) {
    if (node && Math.hypot(node.x - bestSide.x, node.z - bestSide.z) <= reach) return snapToNode(node);
  }
  return { kind: 'side', x: bestSide.x, z: bestSide.z, edgeId: bestSide.edge.id, reachEdges: [bestSide.edge.id] };
}

// ---- Planning (validation + cost + the change to apply) ---------------------

export interface RoadPlanOptions {
  money: number | null;
  mode: ModeId;
  residents: number;
  day: number;
}

export interface RoadPlan {
  allowed: boolean;
  reasonKey: string | null;
  reasonVars?: Record<string, string | number>;
  tiles: TileCoord[];
  typeId: string;
  lengthMeters: number;
  gradePercent: number;
  /** Whole coins: the one number shown in the label, checked against money and charged. */
  cost: number;
  change: RoadChange | null;
  /** Trees cut down for this road (their price is part of `cost`). */
  trees: TreeInstance[];
  /** True when the drag only covers road that is already there (nothing to build, nothing to pay). */
  noop?: boolean;
  /** The better road already in place (for the "Already a ... here" label). */
  existingTypeId?: string;
  /**
   * When a drag is refused for a reason that sits in particular cells (a house, water, a road
   * to cross, too steep), only these cells are drawn red; the rest of `tiles` stay neutral.
   * Left out when the whole drag is at fault (money, off the map, too short).
   */
  badTiles?: TileCoord[];
  /** Length of each leg in metres when the drag is an L-shape (two legs); left out for one straight road. */
  legLengths?: number[];
}

function refuse(
  typeId: string,
  tiles: TileCoord[],
  reasonKey: string,
  reasonVars?: Record<string, string | number>,
  extra: Partial<RoadPlan> = {},
): RoadPlan {
  return { allowed: false, reasonKey, reasonVars, tiles, typeId, lengthMeters: 0, gradePercent: 0, cost: 0, change: null, trees: [], ...extra };
}

function averageTerrainMult(world: TerrainWorld, cells: TileCoord[]): number {
  if (cells.length === 0) return 1;
  let sum = 0;
  for (const cell of cells) sum += terrainTypeAt(world.types[world.cellIndex(cell.x, cell.z)]).buildCostMult;
  return sum / cells.length;
}

/** Raw (fractional) price of a road type over a stretch; `price()` rounds the total once. */
function rawPrice(world: TerrainWorld, type: RoadType, lengthMeters: number, grade: number, cells: TileCoord[], mode: ModeId): number {
  const tiles = lengthMeters / CELL_METERS;
  return type.costPerTile * tiles * slopeCostMult(grade) * averageTerrainMult(world, cells) * modeCostMult(mode);
}

/** Whole coins, so the label, the money check and the charge are the same number (P2-B-08). */
const wholeCoins = (value: number) => Math.round(value);

/** The least a road of this type can cost anywhere: one tile on the cheapest ground. */
export function cheapestRoadStart(type: RoadType, mode: ModeId): number {
  const cheapest = Math.min(...TERRAIN_TYPES.map((item) => item.buildCostMult));
  return wholeCoins(type.costPerTile * cheapest * modeCostMult(mode));
}

const ROAD_BLOCKER = 'map.blocker.road';

function nameOfBlockers(world: TerrainWorld, cells: TileCoord[], allowedRoad: (cell: TileCoord, index: number) => boolean) {
  const names: string[] = [];
  const bad: TileCoord[] = [];
  let protectedName: string | null = null;
  for (const cell of cells) {
    const occupant = world.occupantAt(cell.x, cell.z);
    if (occupant) {
      if (occupant.protected && !protectedName) protectedName = occupant.nameKey;
      if (!names.includes(occupant.nameKey)) names.push(occupant.nameKey);
      bad.push(cell);
      continue;
    }
    const index = world.cellIndex(cell.x, cell.z);
    if (world.roadCells.has(index) && !allowedRoad(cell, index)) {
      if (!names.includes(ROAD_BLOCKER)) names.push(ROAD_BLOCKER);
      bad.push(cell);
    }
  }
  return { names, protectedName, bad };
}

/**
 * Why a drag is blocked, with the offending cells in `badTiles`. Crossing an existing road is
 * not built yet (step 2.3), so a road in the way gets its own interim reason; if a building is
 * in the way too, the building is the reason named.
 */
function blockedPlan(typeId: string, tiles: TileCoord[], names: string[], protectedName: string | null, bad: TileCoord[]): RoadPlan | null {
  if (names.length === 0) return null;
  const extra = { badTiles: bad };
  if (protectedName) return refuse(typeId, tiles, 'msg.place.protected', { name: protectedName }, extra);
  const things = names.filter((name) => name !== ROAD_BLOCKER);
  if (things.length === 0) return refuse(typeId, tiles, 'msg.roads.crossingLater', undefined, extra);
  if (things.length === 1) return refuse(typeId, tiles, 'msg.place.blocked', { name: things[0] }, extra);
  return refuse(typeId, tiles, 'msg.place.blockedMore', { name: things[0], n: things.length - 1 }, extra);
}

function buildEdge(
  world: TerrainWorld,
  id: string,
  from: RoadNode,
  to: RoadNode,
  type: RoadType,
  day: number,
  template?: RoadEdge,
): RoadEdge {
  const cells = segmentCells(world.size, from.x, from.z, to.x, to.z, type.widthCells).cells.map((cell) =>
    world.cellIndex(cell.x, cell.z),
  );
  return {
    id,
    from: from.id,
    to: to.id,
    typeId: type.id,
    curve: null,
    profile: 'follow',
    levels: [],
    surface: template?.surface ?? 'asphalt',
    sideL: template?.sideL ?? 'auto',
    sideR: template?.sideR ?? 'auto',
    builtDay: template?.builtDay ?? day,
    cells,
  };
}

function nodeSnap(world: TerrainWorld, node: RoadNode): RoadSnap {
  return { kind: 'node', x: node.x, z: node.z, nodeId: node.id, reachEdges: world.roads.edgesAtNode(node.id).map((edge) => edge.id) };
}

/** The edge that joins exactly these two nodes, if there is one. */
function edgeBetween(world: TerrainWorld, a: string | undefined, b: string | undefined): RoadEdge | undefined {
  if (!a || !b) return undefined;
  for (const edge of world.roads.edges.values()) {
    if ((edge.from === a && edge.to === b) || (edge.from === b && edge.to === a)) return edge;
  }
  return undefined;
}

/** Trees standing in cells that are not road yet: they are cut for the new road. */
function treesInCells(world: TerrainWorld, cells: TileCoord[]): TreeInstance[] {
  const fresh = new Set<number>();
  for (const cell of cells) {
    const index = world.cellIndex(cell.x, cell.z);
    if (!world.roadCells.has(index)) fresh.add(index);
  }
  if (fresh.size === 0) return [];
  return world.trees.filter((tree) => fresh.has(world.cellIndex(Math.floor(tree.x), Math.floor(tree.z))));
}

type Span =
  | { refusal: RoadPlan }
  | {
      kind: 'noop';
      existing: RoadType;
      cells: TileCoord[];
    }
  | {
      kind: 'build' | 'upgrade';
      cells: TileCoord[];
      length: number;
      grade: number;
      raw: number;
      pairs: Array<[RoadSnap, RoadSnap]>;
      replace?: RoadEdge;
    };

/** Rules for a straight road from one tile to another. Pure: nothing is changed. */
export function planRoad(
  world: TerrainWorld,
  typeId: string,
  startTile: TileCoord,
  endTile: TileCoord,
  options: RoadPlanOptions,
): RoadPlan {
  const type = roadType(typeId);
  const ends = [startTile, endTile];
  if (!type) return refuse(typeId, ends, 'preview.blocked');
  if (!roadUnlocked(type, options.mode, options.residents)) {
    return refuse(typeId, ends, 'msg.lock.population', { n: type.unlockResidents });
  }
  if (!world.inBounds(startTile.x, startTile.z) || !world.inBounds(endTile.x, endTile.z)) {
    return refuse(typeId, ends, 'msg.place.outOfBounds');
  }

  const start = snapPoint(world, startTile);
  let end = snapPoint(world, endTile);
  // Both ends on the same road side: treat the second as a free point (no double split).
  if (start.kind === 'side' && end.kind === 'side' && start.edgeId === end.edgeId) {
    end = { ...end, kind: 'free', edgeId: undefined, reachEdges: [] };
  }
  const length = Math.hypot(end.x - start.x, end.z - start.z);
  if (length < roadsData.minLengthMeters) {
    return refuse(typeId, ends, 'msg.roads.tooShort', undefined, { lengthMeters: length });
  }

  const shape = segmentCells(world.size, start.x, start.z, end.x, end.z, type.widthCells);
  if (shape.outside) return refuse(typeId, shape.cells.length ? shape.cells : ends, 'msg.place.outOfBounds');
  const net = world.roads;

  // Drawing along a road that is already there (same type or better): nothing to build, free (P2-B-04).
  const coverage = shape.cells.map((cell) => net.edgesAtCell(world.cellIndex(cell.x, cell.z)));
  if (shape.cells.length > 0 && coverage.every((ids) => ids.length > 0)) {
    let best: RoadType | undefined;
    let allCovered = true;
    for (const ids of coverage) {
      let cellBest: RoadType | undefined;
      for (const id of ids) {
        const owner = roadType(net.edges.get(id)?.typeId ?? '');
        if (owner && (!cellBest || owner.upgradeRank > cellBest.upgradeRank)) cellBest = owner;
      }
      if (!cellBest || cellBest.upgradeRank < type.upgradeRank) allCovered = false;
      if (cellBest && (!best || cellBest.upgradeRank > best.upgradeRank)) best = cellBest;
    }
    if (allCovered && best) {
      return {
        allowed: true, reasonKey: null, tiles: shape.cells, typeId, lengthMeters: length, gradePercent: 0, cost: 0,
        change: null, trees: [], noop: true, existingTypeId: best.id,
      };
    }
  }

  // A drag that runs through existing road nodes is cut into stretches there, so the parts
  // that are already road are skipped (or upgraded) and only the new parts are built.
  const points: RoadSnap[] = [start];
  const interior: Array<{ t: number; node: RoadNode }> = [];
  for (const node of net.nodes.values()) {
    if (node.id === start.nodeId || node.id === end.nodeId) continue;
    const hit = distanceToSegment(node.x, node.z, start.x, start.z, end.x, end.z);
    if (hit.distance > 2 || hit.t <= 0 || hit.t >= 1) continue;
    if (Math.hypot(node.x - start.x, node.z - start.z) < 2 || Math.hypot(node.x - end.x, node.z - end.z) < 2) continue;
    interior.push({ t: hit.t, node });
  }
  interior.sort((a, b) => a.t - b.t);
  const chain = [start, ...interior.map((item) => nodeSnap(world, item.node)), end];
  const matches = chain.slice(1).some((snap, i) => edgeBetween(world, chain[i].nodeId, snap.nodeId));
  if (matches) points.push(...chain.slice(1));
  else points.push(end);

  const spans: Span[] = [];
  // A refused stretch does not stop the others being checked: every offending cell is collected.
  const failures: RoadPlan[] = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    const spanLength = Math.hypot(b.x - a.x, b.z - a.z);
    const existing = edgeBetween(world, a.nodeId, b.nodeId);
    const existingType = existing && roadType(existing.typeId);
    const cells = segmentCells(world.size, a.x, a.z, b.x, b.z, type.widthCells).cells;
    if (existing && existingType && existingType.upgradeRank >= type.upgradeRank) {
      spans.push({ kind: 'noop', existing: existingType, cells });
      continue;
    }
    const reachMeters = roadsData.joinReachMeters;
    const allowedRoad = (cell: TileCoord, index: number): boolean => {
      const owners = world.roads.edgesAtCell(index);
      if (existing && owners.includes(existing.id)) return true;
      const centre = tileCentre(cell);
      const nearA = Math.hypot(centre.x - a.x, centre.z - a.z) <= reachMeters;
      const nearB = Math.hypot(centre.x - b.x, centre.z - b.z) <= reachMeters;
      return (nearA && owners.some((id) => a.reachEdges.includes(id))) || (nearB && owners.some((id) => b.reachEdges.includes(id)));
    };
    const { names, protectedName, bad } = nameOfBlockers(world, cells, allowedRoad);
    const blocked = blockedPlan(typeId, shape.cells, names, protectedName, bad);
    if (blocked) {
      failures.push({ ...blocked, lengthMeters: length });
      continue;
    }
    const wet = cells.filter((cell) => world.isWater(cell.x, cell.z));
    if (wet.length > 0) {
      failures.push(refuse(typeId, shape.cells, 'msg.place.water', undefined, { lengthMeters: length, badTiles: wet }));
      continue;
    }
    const grade = gradeAlong(world, a.x, a.z, b.x, b.z);
    if (grade > type.maxGradePercent) {
      failures.push(refuse(typeId, shape.cells, 'msg.roads.tooSteep', undefined, { lengthMeters: length, gradePercent: grade, badTiles: cells }));
      continue;
    }
    let raw = rawPrice(world, type, spanLength, grade, cells, options.mode);
    if (existing && existingType) raw = Math.max(0, raw - rawPrice(world, existingType, spanLength, grade, cells, options.mode));
    spans.push({ kind: existing ? 'upgrade' : 'build', cells, length: spanLength, grade, raw, pairs: [[a, b]], replace: existing });
  }

  if (failures.length > 0) {
    // The first refusal gives the reason; the red cells are every stretch refused for that same reason.
    const first = failures[0];
    const same = failures.filter((plan) => plan.reasonKey === first.reasonKey);
    const key = new Set<string>();
    const badTiles = same.flatMap((plan) => plan.badTiles ?? []).filter((cell) => !key.has(`${cell.x},${cell.z}`) && key.add(`${cell.x},${cell.z}`));
    return { ...first, badTiles };
  }

  const building = spans.filter((span): span is Extract<Span, { kind: 'build' | 'upgrade' }> => 'kind' in span && span.kind !== 'noop');
  const allCells = [...new Map(spans.flatMap((span) => ('cells' in span ? span.cells : [])).map((c) => [`${c.x},${c.z}`, c])).values()];
  if (building.length === 0) {
    const noops = spans.filter((span): span is Extract<Span, { kind: 'noop' }> => 'kind' in span && span.kind === 'noop');
    const best = noops.reduce((top, span) => (span.existing.upgradeRank > top.upgradeRank ? span.existing : top), noops[0].existing);
    return {
      allowed: true, reasonKey: null, tiles: allCells, typeId, lengthMeters: length, gradePercent: 0, cost: 0,
      change: null, trees: [], noop: true, existingTypeId: best.id,
    };
  }

  const trees = [...new Set(building.flatMap((span) => treesInCells(world, span.cells)))];
  const grade = Math.max(...building.map((span) => span.grade));
  const cost = wholeCoins(building.reduce((sum, span) => sum + span.raw, 0) + trees.length * roadsData.treeClearCost);
  if (options.money !== null && cost > options.money) {
    return refuse(typeId, allCells, 'msg.money.notEnough', { cost }, { lengthMeters: length, gradePercent: grade, cost, trees });
  }

  // ---- The change: new nodes, new edges, and splits where it lands on a road side.
  const addNodes: RoadNode[] = [];
  const addEdges: RoadEdge[] = [];
  const removeEdges: RoadEdge[] = [];
  const made = new Map<RoadSnap, RoadNode>();
  const nodeFor = (snap: RoadSnap): RoadNode => {
    if (snap.kind === 'node' && snap.nodeId) return net.nodes.get(snap.nodeId) as RoadNode;
    const cached = made.get(snap);
    if (cached) return cached;
    const node: RoadNode = {
      id: net.newNodeId(),
      x: snap.x,
      y: world.heightAt(snap.x / CELL_METERS, snap.z / CELL_METERS),
      z: snap.z,
    };
    addNodes.push(node);
    made.set(snap, node);
    return node;
  };
  for (const span of building) {
    const [a, b] = span.pairs[0];
    const from = nodeFor(a);
    const to = nodeFor(b);
    for (const [snap, node] of [[a, from], [b, to]] as const) {
      if (snap.kind !== 'side' || !snap.edgeId) continue;
      const old = net.edges.get(snap.edgeId);
      const oldA = old && net.nodes.get(old.from);
      const oldB = old && net.nodes.get(old.to);
      const oldType = old && roadType(old.typeId);
      if (!old || !oldA || !oldB || !oldType) continue;
      removeEdges.push(old);
      addEdges.push(buildEdge(world, net.newEdgeId(), oldA, node, oldType, options.day, old));
      addEdges.push(buildEdge(world, net.newEdgeId(), node, oldB, oldType, options.day, old));
    }
    if (span.replace) removeEdges.push(span.replace);
    addEdges.push(buildEdge(world, net.newEdgeId(), from, to, type, options.day, span.replace));
  }

  return {
    allowed: true,
    reasonKey: null,
    tiles: allCells,
    typeId,
    lengthMeters: length,
    gradePercent: grade,
    cost,
    change: { addNodes, removeNodes: [], addEdges, removeEdges },
    trees,
  };
}

// ---- Shapes: Straight (L), Free, Shift snap ---------------------------------

/** Drawing shapes. Curve and Arc join in steps 2.2.2 and 2.2.3. */
export type RoadShape = 'straight' | 'free';
export const ROAD_SHAPES: RoadShape[] = ['straight', 'free'];
export const DEFAULT_ROAD_SHAPE: RoadShape = 'straight';

export interface RoadShapeOptions {
  /** Straight = an L of two grid legs (one leg when the drag is already on a grid line). Free = one line at any angle. */
  shape: RoadShape;
  /** Shift held: one straight line, its direction snapped to `roads.snap.angleStepDeg` steps. */
  snapAngle: boolean;
}

/** The end tile moved onto the nearest multiple of the angle step (about the start tile). */
export function snapAngleTile(start: TileCoord, end: TileCoord, stepDeg: number = roadsData.snap.angleStepDeg): TileCoord {
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  if (dx === 0 && dz === 0) return end;
  const step = (stepDeg * Math.PI) / 180;
  const angle = Math.atan2(dz, dx);
  const snapped = Math.round(angle / step) * step;
  const along = Math.hypot(dx, dz) * Math.cos(angle - snapped);
  return { x: start.x + Math.round(along * Math.cos(snapped)), z: start.z + Math.round(along * Math.sin(snapped)) };
}

/** Where the two legs of an L meet: the longer leg goes first. null when the drag is already on a grid line. */
export function cornerTile(start: TileCoord, end: TileCoord): TileCoord | null {
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  if (dx === 0 || dz === 0) return null;
  return Math.abs(dx) >= Math.abs(dz) ? { x: end.x, z: start.z } : { x: start.x, z: end.z };
}

const unionCells = (lists: TileCoord[][]): TileCoord[] => [...new Map(lists.flat().map((c) => [`${c.x},${c.z}`, c])).values()];

/** Two straight legs that meet at `corner`, planned as one road: one price, one undo step, one shared corner node. */
function planLegs(world: TerrainWorld, typeId: string, start: TileCoord, corner: TileCoord, end: TileCoord, options: RoadPlanOptions): RoadPlan {
  const first = planRoad(world, typeId, start, corner, options);
  const second = planRoad(world, typeId, corner, end, options);
  const tiles = unionCells([first.tiles, second.tiles]);
  const legLengths = [first.lengthMeters, second.lengthMeters];
  const sides = snapPoint(world, corner).kind === 'side';
  if (sides) {
    // The corner would land on the side of a road: that needs a junction (step 2.3).
    return refuse(typeId, tiles, 'msg.roads.crossingLater', undefined, { badTiles: [corner], legLengths });
  }
  const moneyOnly = (plan: RoadPlan) => !plan.allowed && plan.reasonKey === 'msg.money.notEnough';
  const hard = [first, second].filter((plan) => !plan.allowed && !moneyOnly(plan));
  if (hard.length > 0) {
    const reason = hard[0];
    const bad = hard.filter((plan) => plan.reasonKey === reason.reasonKey).flatMap((plan) => plan.badTiles ?? []);
    const badTiles = bad.length > 0 ? unionCells([bad]) : undefined;
    return { ...reason, tiles, badTiles, legLengths, lengthMeters: first.lengthMeters + second.lengthMeters };
  }
  const cost = first.cost + second.cost;
  const lengthMeters = first.lengthMeters + second.lengthMeters;
  const gradePercent = Math.max(first.gradePercent, second.gradePercent);
  const trees = [...new Set([...first.trees, ...second.trees])];
  if (options.money !== null && cost > options.money) {
    return refuse(typeId, tiles, 'msg.money.notEnough', { cost }, { lengthMeters, gradePercent, cost, trees, legLengths });
  }
  if (first.noop && second.noop) {
    return { ...first, tiles, lengthMeters, legLengths, cost: 0 };
  }
  const changes = [first.change, second.change].filter((change): change is RoadChange => change !== null);
  const addNodes: RoadNode[] = [];
  const idMap = new Map<string, string>();
  const centre = tileCentre(corner);
  for (const node of changes.flatMap((change) => change.addNodes)) {
    const twin = node.x === centre.x && node.z === centre.z ? addNodes.find((n) => n.x === centre.x && n.z === centre.z) : undefined;
    if (twin) idMap.set(node.id, twin.id);
    else addNodes.push(node);
  }
  const addEdges = changes.flatMap((change) => change.addEdges).map((edge) => ({
    ...edge,
    from: idMap.get(edge.from) ?? edge.from,
    to: idMap.get(edge.to) ?? edge.to,
  }));
  const removeEdges = [...new Map(changes.flatMap((change) => change.removeEdges).map((edge) => [edge.id, edge])).values()];
  return {
    allowed: true, reasonKey: null, tiles, typeId, lengthMeters, gradePercent, cost, trees, legLengths,
    change: { addNodes, removeNodes: [], addEdges, removeEdges },
  };
}

/** Rules for a drag in the chosen shape. Pure: nothing is changed. */
export function planRoadShape(
  world: TerrainWorld,
  typeId: string,
  startTile: TileCoord,
  endTile: TileCoord,
  options: RoadPlanOptions & RoadShapeOptions,
): RoadPlan {
  const end = options.snapAngle ? snapAngleTile(startTile, endTile) : endTile;
  if (options.shape === 'straight' && !options.snapAngle) {
    const corner = cornerTile(startTile, end);
    if (corner && world.inBounds(startTile.x, startTile.z) && world.inBounds(end.x, end.z)) {
      return planLegs(world, typeId, startTile, corner, end, options);
    }
  }
  return planRoad(world, typeId, startTile, end, options);
}

/** Hover before any click: can a road start on this tile? */
export function planRoadStart(world: TerrainWorld, typeId: string, tile: TileCoord, options: RoadPlanOptions): RoadPlan {
  const type = roadType(typeId);
  // A wide road claims more than one cell: the square shows the room it needs (P2-B-02). The
  // direction is not known before the drag, so the block reaches one cell east and south.
  const tiles: TileCoord[] = [];
  const span = type?.widthCells ?? 1;
  for (let dz = 0; dz < span; dz += 1) {
    for (let dx = 0; dx < span; dx += 1) {
      if (world.inBounds(tile.x + dx, tile.z + dz)) tiles.push({ x: tile.x + dx, z: tile.z + dz });
    }
  }
  if (!type) return refuse(typeId, tiles, 'preview.blocked');
  if (!world.inBounds(tile.x, tile.z)) return refuse(typeId, [tile], 'msg.place.outOfBounds');
  if (!roadUnlocked(type, options.mode, options.residents)) {
    return refuse(typeId, tiles, 'msg.lock.population', { n: type.unlockResidents });
  }
  for (const cell of tiles) {
    const occupant = world.occupantAt(cell.x, cell.z);
    if (occupant?.protected) return refuse(typeId, tiles, 'msg.place.protected', { name: occupant.nameKey });
    if (occupant) return refuse(typeId, tiles, 'msg.place.blocked', { name: occupant.nameKey });
  }
  if (tiles.some((cell) => world.isWater(cell.x, cell.z))) return refuse(typeId, tiles, 'msg.place.water');
  // One number for the pill and the toast: the least this type can cost anywhere (P2-B-07).
  const least = cheapestRoadStart(type, options.mode);
  if (options.money !== null && least > options.money) {
    return refuse(typeId, tiles, 'msg.money.notEnough', { cost: least }, { cost: least });
  }
  return { allowed: true, reasonKey: null, tiles, typeId, lengthMeters: 0, gradePercent: 0, cost: least, change: null, trees: [] };
}

export interface RoadPreviewOptions extends RoadPlanOptions {
  dragStart?: TileCoord | null;
  shape?: RoadShape;
  snapAngle?: boolean;
}

/** Placement preview for the road tool (hover square, or the whole ghost while dragging). */
export function previewRoad(
  world: TerrainWorld,
  typeId: string,
  tile: TileCoord | null,
  options: RoadPreviewOptions,
): PreviewResult {
  if (!tile) return { tool: ROAD_TOOL, tiles: [], allowed: false, reasonKey: 'msg.place.outOfBounds' };
  // Pressed but not moved yet: still the start square, not a "too short" error (P2-B-10).
  const sameTile = options.dragStart && options.dragStart.x === tile.x && options.dragStart.z === tile.z;
  const dragging = Boolean(options.dragStart) && !sameTile;
  const plan = dragging && options.dragStart
    ? planRoadShape(world, typeId, options.dragStart, tile, { ...options, shape: options.shape ?? DEFAULT_ROAD_SHAPE, snapAngle: Boolean(options.snapAngle) })
    : planRoadStart(world, typeId, tile, options);
  return {
    tool: ROAD_TOOL,
    tiles: plan.tiles.length ? plan.tiles : [tile],
    allowed: plan.allowed,
    reasonKey: plan.reasonKey,
    reasonVars: plan.reasonVars,
    badTiles: plan.badTiles,
    road: {
      typeId,
      lengthMeters: plan.lengthMeters,
      gradePercent: plan.gradePercent,
      cost: plan.cost,
      dragging,
      treesCleared: plan.trees.length,
      noop: Boolean(plan.noop),
      existingTypeId: plan.existingTypeId,
      legLengths: plan.legLengths,
    },
  };
}

// ---- Building ---------------------------------------------------------------

function removeTrees(world: TerrainWorld, trees: TreeInstance[]): void {
  if (trees.length === 0) return;
  const gone = new Set(trees);
  const kept = world.trees.filter((tree) => !gone.has(tree));
  world.trees.length = 0;
  world.trees.push(...kept);
}

/** One undo step: the road, the money it cost, and any road split it caused. */
export function roadCommand(world: TerrainWorld, plan: RoadPlan): Command | null {
  const change = plan.change;
  if (!plan.allowed || !change) return null;
  const cost = plan.cost;
  const trees = [...plan.trees];
  const pay = (sign: 1 | -1) => {
    if (world.treasury !== null) world.treasury = round2(world.treasury - sign * cost);
  };
  return {
    labelKey: 'cmd.road',
    moneyDelta: -cost,
    do: () => {
      world.roads.apply(change);
      removeTrees(world, trees);
      pay(1);
      world.touch();
    },
    undo: () => {
      world.roads.revert(change);
      world.trees.push(...trees);
      pay(-1);
      world.touch();
    },
    canRedo: () => {
      for (const edge of change.addEdges) {
        for (const index of edge.cells) {
          const { x, z } = world.cellFromIndex(index);
          if (world.occupantAt(x, z)) return { ok: false, reasonKey: 'msg.undo.blockedByLater' };
        }
      }
      if (world.treasury !== null && world.treasury < cost) return { ok: false, reasonKey: 'msg.money.notEnough' };
      return { ok: true };
    },
  };
}

// ---- Saving -----------------------------------------------------------------

export function saveRoads(world: TerrainWorld): SavedRoadNetwork {
  return world.roads.toSaved();
}

export function restoreRoads(world: TerrainWorld, saved: SavedRoadNetwork): void {
  world.roads.restore(saved, (edge: SavedRoadEdge, from: RoadNode, to: RoadNode) => {
    const type = roadType(edge.typeId) ?? (roadType(roadsData.defaultType) as RoadType);
    return segmentCells(world.size, from.x, from.z, to.x, to.z, type.widthCells).cells.map((cell) => world.cellIndex(cell.x, cell.z));
  });
  // Trees are not saved: cut again the ones that grew back under a restored road.
  removeTrees(
    world,
    world.trees.filter((tree) => world.roadCells.has(world.cellIndex(Math.floor(tree.x), Math.floor(tree.z)))),
  );
  world.touch();
}
