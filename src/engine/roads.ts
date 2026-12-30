import roadsData from '../data/roads.json';
import type { Command, UndoCheck } from './commands';
import { JUNCTION_RULES, angleBetween, armDirection, cellAt, islandAt, isJunctionNode, junctionNodes, segmentCut } from './junctions';
import { buildRefusal } from './ladder';
import type { PreviewResult } from './preview';
import { arcThrough, centrePath, fitPencilTrail, lineCells, pieceLength, shapeCells, trailTightestBend, type PencilConstants, type Pt,
  endDirection,
} from './roadCurve';
import { directionAlong, lineCuts, lineLength, nearestOnLine, pointAlong, stretchMid, type RoadLine } from './roadCross';
import { mergeRoutes, type MergeTarget } from './roadMerge';
import { refundAmount } from './refunds';
import {
  BRIDGE_VARIANTS,
  bridgeStyleForSpan,
  bridgeVariantFor,
  deckHeightFor,
  pierPoints,
  rampMetersFor,
  structureCostMult,
  STRUCTURE_RULES,
  TUNNEL_RULES,
  VIADUCT_RULES,
  waterRunAlong,
  type StructureKind,
  type WaterRun,
} from './structures';
import { MODES } from './wizard';
import type { RoadChange, RoadEdge, RoadJunction, RoadNode, RoadProfile, RoadSide, SavedRoadEdge, SavedRoadNetwork } from './roadGraph';

export type { RoadProfile, RoadSide };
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
/** Pencil Curve numbers: point spacing, smoothing, fit tolerance and joint rule (all in `roads.json`). */
export const ROAD_PENCIL = roadsData.pencil as PencilConstants;
export const ROAD_TYPES = roadsData.types as RoadType[];
export const ROAD_TABS = roadsData.tabs as string[];
/** The road a new city already has, from the map's entrance to the start cell (C-2.6). */
export const STARTING_ROAD = roadsData.startingRoad as { typeId: string };
const BY_ID = new Map(ROAD_TYPES.map((type) => [type.id, type]));

export function roadType(id: string): RoadType | undefined {
  return BY_ID.get(id);
}

export function isRoadTool(tool: string | null | undefined): boolean {
  return tool === ROAD_TOOL;
}

export function roadUnlocked(
  type: RoadType,
  mode: ModeId,
  residents: number,
  /** Everything the city has already unlocked (P-7.4): an unlock is never taken back. */
  unlocked?: readonly string[],
): boolean {
  return mode === 'sandbox' || Boolean(unlocked?.includes(`road:${type.id}`)) || residents >= type.unlockResidents;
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

export { lineCells };

/** The cells a straight road claims (see `shapeCells`). Wide roads claim every cell under their ribbon. */
export function segmentCells(
  size: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  widthCells: number,
): { cells: TileCoord[]; outside: boolean } {
  return shapeCells(size, { x: ax, z: az }, { x: bx, z: bz }, null, widthCells);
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

/** Steepest grade along a straight road or an arc (an arc is measured along the curve itself). */
export function gradeAlongShape(world: TerrainWorld, a: Pt, b: Pt, mid: Pt | null): number {
  if (!mid || !arcThrough(a, mid, b)) return gradeAlong(world, a.x, a.z, b.x, b.z);
  const path = centrePath(a, b, mid, roadsData.gradeSampleMeters);
  let worst = 0;
  for (let i = 1; i < path.length; i += 1) {
    const run = Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z) || 1;
    const rise = Math.abs(world.heightAt(path[i].x / CELL_METERS, path[i].z / CELL_METERS) - world.heightAt(path[i - 1].x / CELL_METERS, path[i - 1].z / CELL_METERS));
    worst = Math.max(worst, (rise / run) * 100);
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
  return snapAtPoint(world, tile, tileCentre(tile));
}

/**
 * The road point on a cell that touches `tile` (one cell away, straight across), if any is within
 * `limit`. Cell centres are 8 m apart while the end snap reach is 6 m, so without this a drag started
 * on the empty cell beside a road end could never join it: the two would stay separate points and the
 * one-cell gap could not be closed (owner report 2026-11-15).
 */
function touchingNode(world: TerrainWorld, centre: Pt, limit: number, excludeNodeId?: string, skipEdges?: ReadonlySet<string>): RoadNode | null {
  let best: { node: RoadNode; distance: number } | null = null;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as Array<[number, number]>) {
    const tx = Math.floor(centre.x / roadsData.cellMeters) + dx;
    const tz = Math.floor(centre.z / roadsData.cellMeters) + dz;
    if (!world.inBounds(tx, tz)) continue;
    for (const id of world.roads.edgesAtCell(world.cellIndex(tx, tz))) {
      const edge = world.roads.edges.get(id);
      if (!edge || skipEdges?.has(id)) continue;
      for (const nodeId of [edge.from, edge.to]) {
        const node = world.roads.nodes.get(nodeId);
        if (!node || node.id === excludeNodeId) continue;
        const distance = Math.hypot(node.x - centre.x, node.z - centre.z);
        if (distance > limit) continue;
        if (!best || distance < best.distance) best = { node, distance };
      }
    }
  }
  return best ? best.node : null;
}

/** The line a road edge runs along: a straight stretch or an arc. */
const edgeLine = (edge: RoadEdge, from: RoadNode, to: RoadNode): RoadLine => ({
  a: from,
  b: to,
  mid: edge.curve ? { x: edge.curve.cx, z: edge.curve.cz } : null,
});

/**
 * Snap a point (not always a tile centre: the end of a rounded corner) to the roads on the cell under it.
 * `skipEdges` are roads this drag has only just laid, which its own next point must not grab.
 */
export function snapAtPoint(world: TerrainWorld, tile: TileCoord, centre: Pt, skipEdges?: ReadonlySet<string>): RoadSnap {
  const free: RoadSnap = { kind: 'free', x: centre.x, z: centre.z, reachEdges: [] };
  const snapToNode = (node: RoadNode): RoadSnap => nodeSnap(world, node);
  const edgeIds = world.roads.edgesAtCell(world.cellIndex(tile.x, tile.z)).filter((id) => !skipEdges?.has(id));
  if (edgeIds.length === 0) {
    // Empty ground: a road point right next door still joins, so a one-cell gap can be filled.
    const touching = touchingNode(world, centre, roadsData.cellMeters + 0.5, undefined, skipEdges);
    return touching ? snapToNode(touching) : free;
  }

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
    if (edge.structure) continue; // A bridge, viaduct or tunnel is joined at its ends, never on its side.
    const hit = nearestOnLine(edgeLine(edge, from, to), centre);
    if (!bestSide || hit.distance < bestSide.distance) bestSide = { edge, x: hit.x, z: hit.z, distance: hit.distance };
  }
  const reach = roadsData.snap.endMeters;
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
  /** Cosmetic surface id from `roads.json` `surfaces` (F-2.5); the new road is drawn in it. */
  surface?: string;
  /**
   * Shift+V: allow any type up to the override grade, at the override price. It rides on the drag's
   * own options because the default "follow ground" profile has no height design to carry it.
   */
  steepOverride?: boolean;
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
  /** Arcs and rounded corners: how far the road turns and its tightest radius (metres). */
  curve?: { turnDegrees: number; radius: number };
  /** Height profile chosen for the drag, and the side treatment stored on its edges (C-2.2.4). */
  profile?: RoadProfile;
  side?: RoadSide;
  /** Level or constant-grade roads: the deepest cut and highest fill along the drag (metres). */
  cutMeters?: number;
  fillMeters?: number;
  /** Level profile: the flat height the road is pinned to (metres above sea level), for the pill. */
  levelMeters?: number;
  /** The structure this drag builds (C-2.4): a bridge, a viaduct or a tunnel. */
  structure?: StructureKind | null;
  /** A bridge's deck height (metres above sea level) and the water span it crosses. */
  deckMeters?: number;
  structureSpanMeters?: number;
  /** Bridge style chosen by its span: beam / arch / cable. */
  bridgeStyle?: string;
  /** The drag was bent so that a crossing too close or too flat goes through one junction. */
  merged?: boolean;
  /** Ids of the edges in `change` that are the new road itself (not the pieces of a road it cut). */
  newEdgeIds?: string[];
  /** The two end tiles of the road as planned, when they are not the tiles the player pressed and let go on. */
  movedEnds?: [TileCoord, TileCoord];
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
  mid: Pt | null = null,
  design?: { profile?: RoadProfile; levels?: number[]; side?: RoadSide; structure?: StructureKind | null },
): RoadEdge {
  const cells = shapeCells(world.size, from, to, mid, type.widthCells).cells.map((cell) => world.cellIndex(cell.x, cell.z));
  return {
    id,
    from: from.id,
    to: to.id,
    typeId: type.id,
    curve: mid ? { cx: mid.x, cz: mid.z } : null,
    profile: design?.profile ?? template?.profile ?? 'follow',
    levels: design?.levels ? [...design.levels] : [...(template?.levels ?? [])],
    structure: design?.structure ?? template?.structure ?? null,
    surface: template?.surface ?? 'asphalt',
    sideL: design?.side ?? template?.sideL ?? 'auto',
    sideR: design?.side ?? template?.sideR ?? 'auto',
    builtDay: template?.builtDay ?? day,
    cells,
  };
}

function nodeSnap(world: TerrainWorld, node: RoadNode): RoadSnap {
  return { kind: 'node', x: node.x, z: node.z, nodeId: node.id, reachEdges: world.roads.edgesAtNode(node.id).map((edge) => edge.id) };
}

/** Two roads between the same ends are one road when their middles are this close (metres). */
const SAME_LINE_METERS = 2;

/** The edge that joins exactly these two nodes along this line, if there is one. */
function edgeBetween(world: TerrainWorld, a: string | undefined, b: string | undefined, mid: Pt | null = null): RoadEdge | undefined {
  if (!a || !b) return undefined;
  for (const edge of world.roads.edgesAtNode(a)) {
    if (!((edge.from === a && edge.to === b) || (edge.from === b && edge.to === a))) continue;
    const from = world.roads.nodes.get(edge.from);
    const to = world.roads.nodes.get(edge.to);
    if (!from || !to) continue;
    // A bend and the straight line under it share both ends and are still two roads.
    const middle = pointAlong({ a: from, b: to, mid }, 0.5);
    if (nearestOnLine(edgeLine(edge, from, to), middle).distance <= SAME_LINE_METERS) return edge;
  }
  return undefined;
}

/** Stable key for a map point, so two descriptions of one junction share one node. */
const pointKey = (point: Pt): string => `${Math.round(point.x * 10) / 10},${Math.round(point.z * 10) / 10}`;

/**
 * A place where this drag meets an existing road (straight or curved) that is not one of its own ends: the old
 * road is cut there and a junction node is built (step C-2.3). `snappedNode` is set when the cut
 * lands on a node that is already there, so no second node is made a hair away.
 */
interface RoadCut {
  edge: RoadEdge;
  at: Pt;
  /** How far along the cut edge the point sits (0..1), so its pieces keep their order. */
  alongEdge: number;
  snappedNode?: RoadNode;
  /** The direction each new road arm leaves the junction in (for the arm-angle rule). */
  directions: Pt[];
}

const unitDir = (a: Pt, b: Pt): Pt => {
  const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return { x: (b.x - a.x) / length, z: (b.z - a.z) / length };
};

/**
 * Design heights for a piece cut out of an existing road: a road with a chosen profile keeps its
 * height line across the cut (`from` and `to` are the piece's shares of the original edge).
 */
function pieceDesign(
  edge: RoadEdge,
  from: number,
  to: number,
): { profile?: RoadProfile; levels?: number[]; side?: RoadSide; structure?: StructureKind | null } | undefined {
  if (edge.profile === 'follow') return undefined;
  const levelAt = (t: number): number => edge.levels[0] + (edge.levels[edge.levels.length - 1] - edge.levels[0]) * t;
  return { profile: edge.profile, levels: [levelAt(from), levelAt(to)], side: edge.sideL, structure: edge.structure ?? null };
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
      /** The point on the arc between the two ends (null = straight), and the heights chosen for them. */
      mid: Pt | null;
      heights?: { from: number; to: number };
      replace?: RoadEdge;
      /** Chosen height profile only: deepest cut and highest fill against the ground (metres). */
      cut?: number;
      fill?: number;
      /** Structure built on this stretch (C-2.4), and a bridge's deck height. */
      structure?: StructureKind | null;
      deck?: number;
    };

/**
 * A drag that runs along a road and one tile past its end wants that tile. The empty tile touches the
 * road's end, so its point snapped back onto that end and the road came out zero metres long ("too
 * short", or "already a street here"; improvement plan C6). When the end it snapped to lies on the drag
 * itself, the tile keeps its own centre, or takes the next road straight ahead when it fills a gap.
 */
function growPastEnd(world: TerrainWorld, snap: RoadSnap, tile: TileCoord, other: RoadSnap, otherTile: TileCoord): RoadSnap {
  if (snap.kind !== 'node' || world.roads.edgesAtCell(world.cellIndex(tile.x, tile.z)).length > 0) return snap;
  const centre = tileCentre(tile);
  const back = tileCentre(otherTile);
  const onDrag = distanceToSegment(snap.x, snap.z, back.x, back.z, centre.x, centre.z);
  if (onDrag.distance > 0.5 || Math.hypot(snap.x - centre.x, snap.z - centre.z) <= roadsData.snap.endMeters) return snap;
  const ahead = touchingNode(world, centre, roadsData.cellMeters + 0.5, snap.nodeId);
  if (ahead && ahead.id === other.nodeId) return snap;
  const straight = ahead && distanceToSegment(centre.x, centre.z, back.x, back.z, ahead.x, ahead.z).distance < 0.5;
  return straight ? nodeSnap(world, ahead) : { kind: 'free', x: centre.x, z: centre.z, reachEdges: [] };
}

/**
 * A street drawn on the empty tiles right beside an equally long one touches both of its ends, so both of
 * its points jumped sideways onto the old street and nothing was built. When the two jumps are the same
 * step sideways, the player means a second street: both points keep their own tiles.
 */
function keepBeside(world: TerrainWorld, start: RoadSnap, startTile: TileCoord, end: RoadSnap, endTile: TileCoord): [RoadSnap, RoadSnap] {
  const empty = (tile: TileCoord) => world.roads.edgesAtCell(world.cellIndex(tile.x, tile.z)).length === 0;
  if (start.kind !== 'node' || end.kind !== 'node' || !empty(startTile) || !empty(endTile)) return [start, end];
  const from = tileCentre(startTile);
  const to = tileCentre(endTile);
  const jump = { x: start.x - from.x, z: start.z - from.z };
  const same = Math.hypot(end.x - to.x - jump.x, end.z - to.z - jump.z) < 0.5;
  const sideways = Math.abs(jump.x * (to.x - from.x) + jump.z * (to.z - from.z)) < 0.5;
  if (!same || !sideways || Math.hypot(jump.x, jump.z) < 0.5) return [start, end];
  return [
    { kind: 'free', x: from.x, z: from.z, reachEdges: [] },
    { kind: 'free', x: to.x, z: to.z, reachEdges: [] },
  ];
}

/**
 * How far to the side a road end pulls this end of a drag along the grid (whole tiles), or null when it does
 * not: the tile is empty and the road end lies in the next row, not in the drag's own.
 */
function sideStep(world: TerrainWorld, tile: TileCoord, snap: RoadSnap, otherTile: TileCoord): TileCoord | null {
  if (snap.kind !== 'node' || world.roads.edgesAtCell(world.cellIndex(tile.x, tile.z)).length > 0) return null;
  const step = { x: Math.floor(snap.x / CELL_METERS) - tile.x, z: Math.floor(snap.z / CELL_METERS) - tile.z };
  const aside = otherTile.z === tile.z ? step.x === 0 && step.z !== 0 : otherTile.x === tile.x && step.z === 0 && step.x !== 0;
  return aside ? step : null;
}

/** Rules for a straight road from one tile to another. Pure: nothing is changed. */
export function planRoad(
  world: TerrainWorld,
  typeId: string,
  startTile: TileCoord,
  endTile: TileCoord,
  options: RoadPlanOptions,
  midTile: TileCoord | null = null,
  shapeOptions: BetweenOptions = {},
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

  let start = snapPoint(world, startTile);
  let end = snapPoint(world, endTile);
  // A drag that starts on the empty cell between two road ends can grab the same end with both of
  // its points, which would make it zero metres long. The start then takes the other road end it
  // touches, so filling the gap joins both roads instead of refusing (owner report 2026-11-15).
  if (start.kind === 'node' && end.kind === 'node' && start.nodeId === end.nodeId) {
    const other = touchingNode(world, tileCentre(startTile), roadsData.cellMeters + 0.5, start.nodeId);
    if (other) start = nodeSnap(world, other);
  }
  if (!midTile) {
    if (shapeOptions.ownRow) {
      if (sideStep(world, startTile, start, endTile)) start = { kind: 'free', ...tileCentre(startTile), reachEdges: [] };
      if (sideStep(world, endTile, end, startTile)) end = { kind: 'free', ...tileCentre(endTile), reachEdges: [] };
    }
    [start, end] = keepBeside(world, start, startTile, end, endTile);
    end = growPastEnd(world, end, endTile, start, startTile);
    start = growPastEnd(world, start, startTile, end, endTile);
  }
  // Both ends on the same road side: treat the second as a free point (no double split).
  if (start.kind === 'side' && end.kind === 'side' && start.edgeId === end.edgeId) {
    end = { ...end, kind: 'free', edgeId: undefined, reachEdges: [] };
  }
  return planBetween(world, type, start, end, ends, options, {
    mid: midTile ? tileCentre(midTile) : null,
    ...shapeOptions,
  });
}

export interface BetweenOptions {
  /** A point on the road between its ends: the road is the arc through the three points. */
  mid?: Pt | null;
  /** The corner arc of a rounded L: shrunk to fit, so the minimum radius never refuses it. */
  rounded?: boolean;
  /** Designed heights (metres above sea level) at the two ends: a constant-grade or level stretch. */
  heights?: { from: number; to: number };
  /** Which profile the heights belong to, and the side treatment to store on the edge. */
  profile?: RoadProfile;
  side?: RoadSide;
  /** Shift+V: up to the override limit on any type, at the override cost multiplier. */
  steepOverride?: boolean;
  /** One stretch of a longer drag: snapping its joints may leave it shorter than the shortest road. */
  part?: boolean;
  /** Where the whole drag crosses a road: around each, the two roads may share cells. */
  crossings?: RoadCrossing[];
  /** The stretches this drag laid just before this one; they touch it, so they are not in its way. */
  ownEdges?: ReadonlySet<string>;
  /** Both ends keep their own row: a road end one tile to the side does not pull on them. */
  ownRow?: boolean;
}

/** A place where a drag crosses a road, and how far from it the two bands still overlap (metres). */
export interface RoadCrossing {
  at: Pt;
  reach: number;
}

/** The shortest stretch a longer drag may leave between two of its joints (metres). */
const MIN_PART_METERS = 2;

/** How far two bands at the flattest allowed angle still share cells (cells). */
const FLAT_REACH_CELLS = 3.5;

/** Two bands that cross at a flat angle share cells for longer than two that cross squarely. */
function crossingReach(first: Pt, second: Pt, cells: number): number {
  const sine = Math.abs(first.x * second.z - first.z * second.x);
  return Math.min(CELL_METERS * FLAT_REACH_CELLS, Math.max(CELL_METERS * 1.5, (CELL_METERS * cells) / Math.max(sine, 0.1) + CELL_METERS / 2));
}

/** Longest arc turn allowed (degrees); beyond it the road nearly closes on itself. */
const MAX_TURN_DEGREES = 270;

/**
 * Compare a chosen height profile with the ground under it: the deepest cut and highest fill, and
 * whether the road would run under the ground (a cut or a tunnel, which is step 2.4 work).
 */
function designAgainstGround(world: TerrainWorld, a: Pt, b: Pt, mid: Pt | null, heights: { from: number; to: number }) {
  const path = centrePath(a, b, mid, 4);
  const tolerance = roadsData.profile.belowGroundToleranceMeters;
  let cut = 0;
  let fill = 0;
  let below = false;
  const bad: TileCoord[] = [];
  for (let i = 0; i < path.length; i += 1) {
    const t = path.length === 1 ? 0 : i / (path.length - 1);
    const design = heights.from + (heights.to - heights.from) * t;
    const ground = world.heightAt(path[i].x / CELL_METERS, path[i].z / CELL_METERS);
    cut = Math.max(cut, ground - design);
    fill = Math.max(fill, design - ground);
    if (ground - design <= tolerance) continue;
    below = true;
    const cell = { x: Math.floor(path[i].x / CELL_METERS), z: Math.floor(path[i].z / CELL_METERS) };
    if (world.inBounds(cell.x, cell.z) && !bad.some((other) => other.x === cell.x && other.z === cell.z)) bad.push(cell);
  }
  return { cut: Math.max(0, cut), fill: Math.max(0, fill), below, bad };
}

// ---- Structures (C-2.4): bridges, viaducts, tunnels ---------------------------

/** A road edge's own height a fraction of the way along it, or the ground there when it follows it. */
export function edgeHeightAt(world: TerrainWorld, edge: RoadEdge, from: RoadNode, to: RoadNode, t: number): number {
  if (edge.profile !== 'follow' && edge.levels.length >= 2) {
    return edge.levels[0] + (edge.levels[edge.levels.length - 1] - edge.levels[0]) * t;
  }
  return world.heightAt((from.x + (to.x - from.x) * t) / CELL_METERS, (from.z + (to.z - from.z) * t) / CELL_METERS);
}

/**
 * Price of a stretch with its structure multiplier. A bridge pays the extra multiplier only on the
 * water tiles it spans (spec road-structures.md aspect 19); a viaduct or a tunnel pays it on every
 * tile of the structure.
 */
function structureRaw(
  world: TerrainWorld,
  type: RoadType,
  cells: TileCoord[],
  lengthMeters: number,
  structure: StructureKind | null | undefined,
  spanMeters: number | null | undefined,
  mode: ModeId,
): number {
  const base = rawPrice(world, type, lengthMeters, 0, cells, mode);
  if (!structure) return base;
  if (structure === 'bridge') {
    const variant = (spanMeters ? bridgeStyleForSpan(spanMeters) : null) ?? BRIDGE_VARIANTS[0];
    const wet = cells.filter((cell) => world.isWater(cell.x, cell.z));
    return base + (variant.costMult - 1) * rawPrice(world, type, wet.length * CELL_METERS, 0, wet, mode);
  }
  return base * structureCostMult(structure);
}

interface StructureConflict {
  reasonKey: string;
  reasonVars?: Record<string, string | number>;
  badTiles: TileCoord[];
}

/**
 * How much space two decks need between them before they may cross (owner report 2026-11-16: a bridge
 * drawn a little above another one put its deck and railings straight through the lower bridge).
 * One deck may pass over another only when it clears it by the structure clearance in data.
 */
const STRUCTURE_DECK_CLEARANCE = Math.max(VIADUCT_RULES.clearanceMeters, STRUCTURE_RULES.bridge.clearanceMeters);

/** The height of an edge's deck at the point nearest `at`: a bridge is level, a viaduct may slope. */
function edgeDeckHeight(world: TerrainWorld, edge: RoadEdge, from: RoadNode, to: RoadNode, at: Pt): number {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const lengthSq = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((at.x - from.x) * dx + (at.z - from.z) * dz) / lengthSq));
  return edgeHeightAt(world, edge, from, to, t);
}

/**
 * Two structures may not cut through each other. A deck may cross another only when the two surfaces
 * clear each other by `STRUCTURE_DECK_CLEARANCE`; the cells both structures claim are where to look,
 * which also catches a corner or an arc landing on the other deck (the old check only looked where
 * the two straight centre lines crossed, and skipped arcs entirely).
 */
function deckConflict(
  world: TerrainWorld,
  cells: TileCoord[],
  heightAt: (point: Pt) => number,
  skipEdgeId: string | null,
  /** Ends where this road deliberately meets another (a bridge extended from a bridge's end). */
  joins: Pt[] = [],
): StructureConflict | null {
  const net = world.roads;
  for (const cell of cells) {
    if (!world.inBounds(cell.x, cell.z)) continue;
    for (const id of net.edgesAtCell(world.cellIndex(cell.x, cell.z))) {
      if (id === skipEdgeId) continue;
      const edge = net.edges.get(id);
      if (!edge || !edge.structure) continue;
      const from = net.nodes.get(edge.from);
      const to = net.nodes.get(edge.to);
      if (!from || !to) continue;
      // Meeting an end node of the other structure is a join, not a collision.
      if (joins.some((end) => Math.hypot(end.x - from.x, end.z - from.z) < 0.6 || Math.hypot(end.x - to.x, end.z - to.z) < 0.6)) continue;
      const centre = tileCentre(cell);
      const gap = heightAt(centre) - edgeDeckHeight(world, edge, from, to, centre);
      // Nearly the same height: they belong in one junction, which structures do not make.
      if (Math.abs(gap) < 0.5) return { reasonKey: 'msg.structures.sameLevel', badTiles: [cell] };
      // Close but not equal: one deck would cut through the other's railings and fascia.
      if (Math.abs(gap) < STRUCTURE_DECK_CLEARANCE) {
        return {
          reasonKey: 'msg.structures.bridgeClearance',
          reasonVars: { metres: STRUCTURE_DECK_CLEARANCE },
          badTiles: [cell],
        };
      }
    }
  }
  return null;
}

/**
 * What a structure may not do (spec road-structures.md aspect 3): two structures crossing at one
 * level, too little room under a viaduct, a pier on a building, a pier in deep water, or a ramp
 * that does not fit before a junction.
 */
function structureConflict(
  world: TerrainWorld,
  type: RoadType,
  start: RoadSnap,
  end: RoadSnap,
  mid: Pt | null,
  structure: StructureKind,
  heightAt: (point: Pt) => number,
  lengthMeters: number,
): StructureConflict | null {
  const net = world.roads;
  const ourLine: RoadLine = { a: start, b: end, mid };
  for (const edge of edgesNear(world, shapeCells(world.size, start, end, mid, 1).cells)) {
    const ea = net.nodes.get(edge.from);
    const eb = net.nodes.get(edge.to);
    if (!ea || !eb) continue;
    for (const cut of lineCuts(ourLine, edgeLine(edge, ea, eb))) {
      const otherHeight = edgeHeightAt(world, edge, ea, eb, cut.u);
      const ours = heightAt(cut.at);
      const cell = cellAt(world, cut.at);
      // Two structures cutting through each other is `deckConflict`'s job, so it also catches the
      // shapes whose two centre lines do not cross.
      if (structure === 'viaduct' && !edge.structure && ours - otherHeight < VIADUCT_RULES.clearanceMeters) {
        return { reasonKey: 'msg.structures.clearance', badTiles: [cell] };
      }
    }
  }
  // Piers stand every `pierSpacingMeters` along a viaduct or a bridge; they may not hit a building
  // and may not stand in very deep water.
  if (structure === 'viaduct' || structure === 'bridge') {
    for (const point of pierPoints(start, end, mid, VIADUCT_RULES.pierSpacingMeters)) {
      const cell = cellAt(world, point);
      if (!world.inBounds(cell.x, cell.z)) continue;
      const occupant = world.occupantAt(cell.x, cell.z);
      if (occupant) {
        return { reasonKey: 'msg.structures.pierBlocked', reasonVars: { name: occupant.nameKey }, badTiles: [cell] };
      }
      if (structure === 'bridge' && world.isWater(cell.x, cell.z)) {
        const depth = world.waterLevelAt(cell.x, cell.z) - world.cellHeight(cell.x, cell.z);
        if (depth > 20) return { reasonKey: 'msg.structures.waterTooDeep', badTiles: [cell] };
      }
    }
  }
  // A viaduct that ends at a junction needs room to ramp down before the junction.
  if (structure === 'viaduct') {
    for (const snap of [start, end]) {
      if (snap.kind !== 'node' || !snap.nodeId) continue;
      const node = net.nodes.get(snap.nodeId);
      if (!node) continue;
      if (net.edgesAtNode(node.id).length < 2) continue;
      const ground = world.heightAt(node.x / CELL_METERS, node.z / CELL_METERS);
      const rise = heightAt(snap) - ground;
      if (rise <= 0.2) continue;
      if (lengthMeters < rampMetersFor(rise, type.maxGradePercent)) {
        return { reasonKey: 'msg.structures.rampTooShort', badTiles: [cellAt(world, snap)] };
      }
    }
  }
  return null;
}

/**
 * Dragging along a bridge, viaduct or tunnel replaces it: the road type is kept, the new deck is
 * built in one undo step, and only the difference is charged (C-2.4).
 */
function planStructureReplacement(
  world: TerrainWorld,
  edge: RoadEdge,
  mid: Pt | null,
  options: RoadPlanOptions,
  shapeOptions: BetweenOptions,
  structure: StructureKind,
  deckMeters: number | undefined,
): RoadPlan | null {
  const net = world.roads;
  const from = net.nodes.get(edge.from);
  const to = net.nodes.get(edge.to);
  const oldType = roadType(edge.typeId);
  if (!from || !to || !oldType) return null;
  const cells = edge.cells.map((index) => world.cellFromIndex(index));
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const oldMid = edge.curve ? { x: edge.curve.cx, z: edge.curve.cz } : null;
  const oldRun = edge.structure === 'bridge' ? waterRunAlong(world, from, to, oldMid) : null;
  const newRun = structure === 'bridge' ? waterRunAlong(world, from, to, mid) : null;
  const oldRaw = structureRaw(world, oldType, cells, length, edge.structure ?? null, oldRun?.meters, options.mode);
  const newRaw = structureRaw(world, oldType, cells, length, structure, newRun?.meters, options.mode);
  const deck = structure === 'bridge' ? deckMeters ?? newRun?.deckMeters ?? 0 : undefined;
  const levels =
    structure === 'bridge' && deck !== undefined
      ? [deck, deck]
      : shapeOptions.heights
        ? [shapeOptions.heights.from, shapeOptions.heights.to]
        : undefined;
  // Raising or lowering a deck may not drive it through another structure's deck either.
  const deckAt = (point: Pt): number => {
    if (!levels || levels.length < 2) return world.heightAt(point.x / CELL_METERS, point.z / CELL_METERS);
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const lengthSq = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((point.x - from.x) * dx + (point.z - from.z) * dz) / lengthSq));
    return levels[0] + (levels[levels.length - 1] - levels[0]) * t;
  };
  const deckHit = deckConflict(world, cells, deckAt, edge.id);
  if (deckHit) {
    return refuse(oldType.id, cells, deckHit.reasonKey, deckHit.reasonVars, {
      lengthMeters: length,
      badTiles: deckHit.badTiles,
      structure,
    });
  }
  const next = buildEdge(world, net.newEdgeId(), from, to, oldType, options.day, edge, mid, {
    profile: structure === 'bridge' ? 'level' : shapeOptions.profile ?? 'level',
    levels,
    side: shapeOptions.side && shapeOptions.side !== 'auto' ? shapeOptions.side : undefined,
    structure,
  });
  if (options.surface) next.surface = options.surface;
  const difference = wholeCoins(newRaw - oldRaw);
  // The failure ladder has the last word on money (P-5.8): in the red, no new road starts.
  const refusal = buildRefusal(world, options.money, difference);
  if (refusal) {
    return refuse(oldType.id, cells, refusal, { cost: difference }, { lengthMeters: length, cost: difference });
  }
  return {
    allowed: true,
    reasonKey: null,
    tiles: cells,
    typeId: oldType.id,
    lengthMeters: length,
    gradePercent: 0,
    cost: difference,
    change: { addNodes: [], removeNodes: [], addEdges: [next], removeEdges: [edge] },
    trees: [],
    structure,
    deckMeters: deck,
    structureSpanMeters: newRun?.meters,
    bridgeStyle: structure === 'bridge' && newRun ? bridgeStyleForSpan(newRun.meters)?.id : undefined,
  };
}

/**
 * A drag that starts part-way along a road and runs on past that road's own end is an extension: the
 * part on the old road is there already, so the new road starts at the end. A better road type keeps
 * its point, because that drag also means to upgrade.
 */
function slideToRoadEnd(world: TerrainWorld, type: RoadType, snap: RoadSnap, other: RoadSnap): RoadSnap {
  if (snap.kind !== 'side' || !snap.edgeId) return snap;
  const edge = world.roads.edges.get(snap.edgeId);
  const owner = edge && roadType(edge.typeId);
  if (!edge || !owner || edge.curve || edge.structure || owner.upgradeRank < type.upgradeRank) return snap;
  for (const nodeId of [edge.from, edge.to]) {
    const node = world.roads.nodes.get(nodeId);
    if (!node) continue;
    const hit = distanceToSegment(node.x, node.z, snap.x, snap.z, other.x, other.z);
    if (hit.distance < 0.5 && hit.t > 0 && hit.t < 1) return nodeSnap(world, node);
  }
  return snap;
}

/** Rules for one road (a line or an arc) between two snapped points. Pure: nothing is changed. */
export function planBetween(
  world: TerrainWorld,
  type: RoadType,
  startSnap: RoadSnap,
  endSnap: RoadSnap,
  ends: TileCoord[],
  options: RoadPlanOptions,
  shapeOptions: BetweenOptions = {},
): RoadPlan {
  const typeId = type.id;
  const arc = shapeOptions.mid ? arcThrough(startSnap, shapeOptions.mid, endSnap) : null;
  const mid = arc ? (shapeOptions.mid as Pt) : null;
  const start = mid ? startSnap : slideToRoadEnd(world, type, startSnap, endSnap);
  const end = mid ? endSnap : slideToRoadEnd(world, type, endSnap, startSnap);
  const chord = Math.hypot(end.x - start.x, end.z - start.z);
  const length = arc ? arc.length : chord;
  if (chord < (shapeOptions.part ? MIN_PART_METERS : roadsData.minLengthMeters)) {
    return refuse(typeId, ends, 'msg.roads.tooShort', undefined, { lengthMeters: length });
  }

  const shape = shapeCells(world.size, start, end, mid, type.widthCells);
  if (shape.outside) return refuse(typeId, shape.cells.length ? shape.cells : ends, 'msg.place.outOfBounds');
  // A road may not start or end in a roundabout's centre island: it would cut the island in two.
  for (const snap of [start, end]) {
    if (islandAt(world, snap)) {
      return refuse(typeId, shape.cells, 'msg.junctions.insideRoundabout', undefined, {
        lengthMeters: length,
        badTiles: [cellAt(world, snap)],
      });
    }
  }
  const curveStats = arc ? { turnDegrees: arc.turnDegrees, radius: arc.radius } : undefined;
  if (arc && !shapeOptions.rounded) {
    if (arc.turnDegrees > MAX_TURN_DEGREES) {
      // The two ends come round to meet: the cells near the ends are the fault.
      const reach = type.widthCells * CELL_METERS;
      const bad = shape.cells.filter((cell) => {
        const c = tileCentre(cell);
        return Math.hypot(c.x - start.x, c.z - start.z) <= reach || Math.hypot(c.x - end.x, c.z - end.z) <= reach;
      });
      return refuse(typeId, shape.cells, 'msg.roads.invalidShape', undefined, { lengthMeters: length, badTiles: bad, curve: curveStats });
    }
    if (arc.radius < type.minRadiusMeters) {
      return refuse(typeId, shape.cells, 'msg.roads.tooSharp', { radius: Math.ceil(type.minRadiusMeters) }, { lengthMeters: length, curve: curveStats });
    }
  }
  const net = world.roads;
  const line: RoadLine = { a: start, b: end, mid };
  /** The point on this road half-way between two points of it (null on a straight road). */
  const midBetween = (from: Pt, to: Pt): Pt | null =>
    mid && from === start && to === end ? mid : mid ? stretchMid(line, from === start ? 0 : nearestOnLine(line, from).t, to === end ? 1 : nearestOnLine(line, to).t) : null;

  // ---- Structures (C-2.4): a bridge over water, a viaduct above the ground, a tunnel below it.
  const heights = shapeOptions.heights;
  const levelProfile = shapeOptions.profile === 'level';
  const groundDesign = heights ? designAgainstGround(world, start, end, mid, heights) : null;
  const wetCells = shape.cells.filter((cell) => world.isWater(cell.x, cell.z));
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const chordSq = Math.max(dx * dx + dz * dz, 1e-6);
  const heightAtPoint = (point: Pt): number => {
    if (!heights) return world.heightAt(point.x / CELL_METERS, point.z / CELL_METERS);
    const t = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.z - start.z) * dz) / chordSq));
    return heights.from + (heights.to - heights.from) * t;
  };
  let structure: StructureKind | null = null;
  let waterRun: WaterRun | null = null;
  let deckMeters: number | undefined;
  const unlocked = (residents: number) => options.mode === 'sandbox' || options.residents >= residents;
  if (heights && levelProfile && groundDesign?.below) {
    // Below the ground: a tunnel. Tunnels may not go under water in this version (spec, PROPOSED).
    structure = 'tunnel';
    if (wetCells.length > 0) {
      return refuse(typeId, shape.cells, 'msg.structures.tunnelWater', undefined, { lengthMeters: length, badTiles: wetCells });
    }
    if (!unlocked(TUNNEL_RULES.unlockResidents)) {
      return refuse(typeId, shape.cells, 'msg.lock.population', { n: TUNNEL_RULES.unlockResidents }, { lengthMeters: length });
    }
    if ((groundDesign?.cut ?? 0) > TUNNEL_RULES.maxDepthMeters || length > TUNNEL_RULES.maxLengthMeters) {
      return refuse(typeId, shape.cells, 'msg.structures.tunnelLimit', undefined, { lengthMeters: length });
    }
    for (const snap of [start, end]) {
      const cell = cellAt(world, snap);
      if (world.inBounds(cell.x, cell.z) && world.slopePercent(cell.x, cell.z) > TUNNEL_RULES.portalMaxSlopePercent) {
        return refuse(typeId, shape.cells, 'msg.structures.portalSteep', undefined, { lengthMeters: length, badTiles: [cell] });
      }
    }
  } else if (wetCells.length > 0) {
    // Water: a bridge, instead of refusing the crossing.
    waterRun = waterRunAlong(world, start, end, mid);
    const variant = waterRun ? bridgeVariantFor(waterRun.meters, type.maxSpanMeters) : null;
    if (!waterRun || !variant) {
      return refuse(typeId, shape.cells, 'msg.roads.spanTooLong', undefined, { lengthMeters: length, badTiles: wetCells });
    }
    if (!unlocked(variant.unlockResidents)) {
      return refuse(typeId, shape.cells, 'msg.lock.population', { n: variant.unlockResidents }, { lengthMeters: length });
    }
    structure = 'bridge';
    deckMeters = Math.max(waterRun.deckMeters, heights ? Math.max(heights.from, heights.to) : 0);
  } else if (heights && levelProfile && groundDesign && groundDesign.fill >= VIADUCT_RULES.minHeightMeters) {
    // Held above the ground: a viaduct on piers.
    if (!unlocked(VIADUCT_RULES.unlockResidents)) {
      return refuse(typeId, shape.cells, 'msg.lock.population', { n: VIADUCT_RULES.unlockResidents }, { lengthMeters: length });
    }
    if (groundDesign.fill > VIADUCT_RULES.maxHeightMeters) {
      return refuse(typeId, shape.cells, 'msg.structures.tooHigh', undefined, { lengthMeters: length });
    }
    structure = 'viaduct';
  }
  if (structure) {
    const ourHeight = structure === 'bridge' ? () => deckMeters ?? 0 : heightAtPoint;
    const conflict =
      structureConflict(world, type, start, end, mid, structure, ourHeight, length) ??
      deckConflict(world, shape.cells, ourHeight, null, [start, end]);
    if (conflict) {
      return refuse(typeId, shape.cells, conflict.reasonKey, conflict.reasonVars, {
        lengthMeters: length,
        badTiles: conflict.badTiles,
        structure,
      });
    }
  }

  // Drawing along a road that is already there (same type or better): nothing to build, free (P2-B-04).
  const coverage = shape.cells.map((cell) => net.edgesAtCell(world.cellIndex(cell.x, cell.z)));
  // A short stretch straight ACROSS a wide road, or over the gap between two road ends, also lies on road
  // cells only, but it is new road.
  const runsAlong = [0.1, 0.5, 0.9].every((share) => {
    const at = pointAlong(line, share);
    const heading = directionAlong(line, share);
    const cell = cellAt(world, at);
    if (!world.inBounds(cell.x, cell.z)) return false;
    return net.edgesAtCell(world.cellIndex(cell.x, cell.z)).some((id) => {
      const edge = net.edges.get(id);
      const from = edge && net.nodes.get(edge.from);
      const to = edge && net.nodes.get(edge.to);
      if (!edge || !from || !to || shapeOptions.ownEdges?.has(id)) return false;
      const other = edgeLine(edge, from, to);
      const nearest = nearestOnLine(other, at);
      if (nearest.distance > CELL_METERS / 2) return false;
      const along = directionAlong(other, nearest.t);
      return Math.abs(heading.x * along.x + heading.z * along.z) > Math.SQRT1_2;
    });
  });
  if (shape.cells.length > 0 && (runsAlong || !shapeOptions.part) && coverage.every((ids) => ids.length > 0)) {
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
      // Dragging along a bridge (or a viaduct / tunnel) replaces it: same road type, one undo step,
      // and only the difference is charged (owner piece C-2.4).
      const covered = [...net.edges.values()].filter(
        (edge) => edge.structure && shape.cells.every((cell) => net.edgesAtCell(world.cellIndex(cell.x, cell.z)).includes(edge.id)),
      );
      if (covered.length === 1 && structure) {
        const replacement = planStructureReplacement(world, covered[0], mid, options, shapeOptions, structure, deckMeters);
        if (replacement) return replacement;
      }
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
  // Only roads near this one can meet it, so a big city costs no more than a small one.
  const nearby = edgesNear(world, shape.cells);
  for (const node of shapeOptions.rounded ? [] : nodesOf(world, nearby)) {
    if (node.id === start.nodeId || node.id === end.nodeId) continue;
    const hit = nearestOnLine(line, node);
    if (hit.distance > 2 || hit.t <= 0 || hit.t >= 1) continue;
    if (Math.hypot(node.x - start.x, node.z - start.z) < 2 || Math.hypot(node.x - end.x, node.z - end.z) < 2) continue;
    interior.push({ t: hit.t, node });
  }
  interior.sort((a, b) => a.t - b.t);
  const chain = [start, ...interior.map((item) => nodeSnap(world, item.node)), end];
  const matches = chain.slice(1).some((snap, i) => edgeBetween(world, chain[i].nodeId, snap.nodeId, midBetween(chain[i], snap)));
  // A straight drag across a point where roads already meet (a T, or two pieces end to end) joins them
  // there. No edge is cut, so without this the drag was refused although it crosses straight over.
  // Roundabouts keep their own rules, and a bridge, viaduct or tunnel never joins what it passes.
  const joinsNode = (snap: RoadSnap) =>
    Boolean(snap.nodeId) &&
    !net.junctions.has(snap.nodeId as string) &&
    net.edgesAtNode(snap.nodeId as string).some((edge) => !edge.structure);
  if (matches) points.push(...chain.slice(1));
  else if (!structure) points.push(...chain.slice(1, -1).filter(joinsNode), end);
  else points.push(end);

  const spans: Span[] = [];
  // A refused stretch does not stop the others being checked: every offending cell is collected.
  const failures: RoadPlan[] = [];

  // ---- Crossings become junctions (C-2.3). ------------------------------------
  // Where a stretch crosses an existing road, the old road is cut there and one junction node is built,
  // instead of refusing. Lines and arcs cut each other alike (`roadCross.ts`).
  const cutsByPoint = new Map<string, RoadCut>();
  const spanCutKeys: string[][] = [];
  {
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      const stretch: RoadLine = { a, b, mid: midBetween(a, b) };
      const found = new Map<string, { edge: RoadEdge; at: Pt; along: number; alongEdge: number; directions: Pt[] }>();
      const addCut = (edge: RoadEdge, at: Pt, along: number, alongEdge: number, directions: Pt[]) => {
        const key = pointKey(at);
        const hit = found.get(key);
        if (hit) hit.directions.push(...directions);
        else found.set(key, { edge, at, along, alongEdge, directions: [...directions] });
      };
      const existingHere = edgeBetween(world, a.nodeId, b.nodeId, stretch.mid);
      // Roads that only pass over or under each other make no junction (C-2.4): neither a new road under an
      // old deck, nor a new viaduct or tunnel over or under an old road.
      const passes = structure === 'viaduct' || structure === 'tunnel';
      for (const edge of passes ? [] : nearby) {
        if (edge.structure) continue;
        if (existingHere && edge.id === existingHere.id) continue;
        const ea = net.nodes.get(edge.from);
        const eb = net.nodes.get(edge.to);
        if (!ea || !eb) continue;
        if (!edge.curve && !stretch.mid) {
          const cut = segmentCut(a, b, ea, eb);
          if (cut) addCut(edge, cut.at, cut.alongNew, cut.alongEdge, [unitDir(b, a)]);
          continue;
        }
        const other = edgeLine(edge, ea, eb);
        for (const cut of lineCuts(stretch, other)) {
          const heading = directionAlong(stretch, cut.t);
          addCut(edge, cut.at, cut.t, cut.u, [{ x: -heading.x, z: -heading.z }]);
        }
      }
      // The drag's own side snaps cut their edge too: that is a T junction.
      for (const [snap, other] of [[a, b], [b, a]] as const) {
        if (snap.kind !== 'side' || !snap.edgeId) continue;
        const edge = net.edges.get(snap.edgeId);
        const ea = edge && net.nodes.get(edge.from);
        const eb = edge && net.nodes.get(edge.to);
        if (!edge || !ea || !eb) continue;
        // The corner of an L runs on from the road it touches, so no arm angle is asked of it.
        const directions = shapeOptions.rounded ? [] : [stretch.mid ? endDirection(a, b, stretch.mid, snap === a) : unitDir(snap, other)];
        addCut(edge, { x: snap.x, z: snap.z }, snap === a ? 0 : 1, nearestOnLine(edgeLine(edge, ea, eb), snap).t, directions);
      }
      // In the order the drag meets them, whatever order the roads were built in.
      spanCutKeys.push([...found.entries()].sort((p, q) => p[1].along - q[1].along).map(([key]) => key));
      for (const cut of found.values()) {
        const key = pointKey(cut.at);
        const merged = cutsByPoint.get(key);
        if (merged) {
          for (const d of cut.directions) {
            if (!merged.directions.some((o) => Math.abs(o.x - d.x) < 1e-6 && Math.abs(o.z - d.z) < 1e-6)) merged.directions.push(d);
          }
        } else {
          cutsByPoint.set(key, { edge: cut.edge, at: cut.at, alongEdge: cut.alongEdge, directions: [...cut.directions] });
        }
      }
    }
    // A cut that lands on a node that is already there joins it instead of making a second node
    // a hair away. Only nodes on the cut edge itself count (its ends, or an older cut point).
    for (const cut of cutsByPoint.values()) {
      const ea = net.nodes.get(cut.edge.from);
      const eb = net.nodes.get(cut.edge.to);
      if (!ea || !eb) continue;
      let best: { node: RoadNode; distance: number } | null = null;
      for (const node of nodesOf(world, nearby)) {
        if (Math.hypot(node.x - cut.at.x, node.z - cut.at.z) > JUNCTION_RULES.splitSnapMeters) continue;
        const onEdge = nearestOnLine(edgeLine(cut.edge, ea, eb), node).distance < 0.5;
        if (!onEdge) continue;
        const distance = Math.hypot(node.x - cut.at.x, node.z - cut.at.z);
        if (distance <= JUNCTION_RULES.splitSnapMeters && (!best || distance < best.distance)) best = { node, distance };
      }
      if (best) cut.snappedNode = best.node;
    }
    // The junction rules for every cut: the arm angle, and how close junctions may sit.
    for (const cut of cutsByPoint.values()) {
      const cell = cellAt(world, cut.at);
      const at = cut.snappedNode ? { x: cut.snappedNode.x, z: cut.snappedNode.z } : cut.at;
      const edgeDir = directionAlong(edgeLine(cut.edge, net.nodes.get(cut.edge.from) as RoadNode, net.nodes.get(cut.edge.to) as RoadNode), cut.alongEdge);
      if (cut.directions.length === 0) continue;
      if (cut.snappedNode) {
        for (const direction of cut.directions) {
          for (const arm of net.edgesAtNode(cut.snappedNode.id)) {
            const armDir = armDirection(world, cut.snappedNode, arm, true);
            if (armDir && angleBetween(direction, armDir) < JUNCTION_RULES.minArmAngleDeg) {
              failures.push(refuse(typeId, shape.cells, 'msg.roads.angleTooTight', undefined, { lengthMeters: length, badTiles: [cell] }));
              break;
            }
          }
        }
      } else {
        for (const direction of cut.directions) {
          const angle = angleBetween(direction, edgeDir);
          if (angle < JUNCTION_RULES.minArmAngleDeg || angle > 180 - JUNCTION_RULES.minArmAngleDeg) {
            failures.push(refuse(typeId, shape.cells, 'msg.roads.angleTooTight', undefined, { lengthMeters: length, badTiles: [cell] }));
            break;
          }
        }
      }
      // A junction this drag makes must sit at least `minSpacingMeters` from every other junction.
      const makesJunction = !cut.snappedNode || !isJunctionNode(world, cut.snappedNode.id);
      if (makesJunction) {
        for (const other of junctionNodes(world)) {
          if (cut.snappedNode && other.id === cut.snappedNode.id) continue;
          if (Math.hypot(other.x - at.x, other.z - at.z) < JUNCTION_RULES.minSpacingMeters) {
            failures.push(refuse(typeId, shape.cells, 'msg.roads.junctionTooClose', { n: JUNCTION_RULES.minSpacingMeters }, { lengthMeters: length, badTiles: [cell] }));
            break;
          }
        }
        for (const [otherKey, other] of cutsByPoint) {
          if (otherKey === pointKey(cut.at)) continue;
          const otherAt = other.snappedNode ? { x: other.snappedNode.x, z: other.snappedNode.z } : other.at;
          if (Math.hypot(otherAt.x - at.x, otherAt.z - at.z) < JUNCTION_RULES.minSpacingMeters) {
            failures.push(refuse(typeId, shape.cells, 'msg.roads.junctionTooClose', { n: JUNCTION_RULES.minSpacingMeters }, { lengthMeters: length, badTiles: [cell] }));
            break;
          }
        }
      }
    }
  }
  // The chain gains the cut points, so the new road stops at each junction and resumes after it.
  if (spanCutKeys.length > 0) {
    const chained: RoadSnap[] = [];
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      chained.push(a);
      for (const key of spanCutKeys[i]) {
        const cut = cutsByPoint.get(key);
        if (!cut) continue;
        // A cut at this span's own end IS that end: the stretch starts (or ends) on the junction,
        // so no extra chain point is added here.
        if (Math.hypot(cut.at.x - a.x, cut.at.z - a.z) < 0.5 || Math.hypot(cut.at.x - b.x, cut.at.z - b.z) < 0.5) continue;
        chained.push(cut.snappedNode ? nodeSnap(world, cut.snappedNode) : { kind: 'free', x: cut.at.x, z: cut.at.z, reachEdges: [] });
      }
    }
    chained.push(points[points.length - 1]);
    points.length = 0;
    points.push(...chained);
  }
  // Edges that will be cut: their cells around the junction are road already, so they pass the
  // blocker check; cells further along them still refuse.
  const cutEdgeIds = new Set([...cutsByPoint.values()].filter((cut) => !cut.snappedNode).map((cut) => cut.edge.id));
  const crossings = shapeOptions.crossings ?? crossingsOf(world, [{ line, widthCells: type.widthCells }]);
  // Arms this drag already plans to add at each node, so two stretches through one node count twice.
  const armsAdded = new Map<string, number>();

  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    const spanMid = midBetween(a, b);
    const spanLength = lineLength({ a, b, mid: spanMid });
    const existing = edgeBetween(world, a.nodeId, b.nodeId, spanMid);
    const existingType = existing && roadType(existing.typeId);
    const cells = points.length === 2 ? shape.cells : shapeCells(world.size, a, b, spanMid, type.widthCells).cells;
    if (existing && existingType && existingType.upgradeRank >= type.upgradeRank) {
      spans.push({ kind: 'noop', existing: existingType, cells });
      continue;
    }
    const reachMeters = roadsData.joinReachMeters;
    const allowedRoad = (cell: TileCoord, index: number): boolean => {
      const owners = world.roads.edgesAtCell(index).filter((id) => !shapeOptions.ownEdges?.has(id));
      if (owners.length === 0) return true;
      if (existing && owners.includes(existing.id)) return true;
      // A cell that only a structure claims is free: this road passes underneath it (no junction).
      if (owners.length > 0 && owners.every((id) => world.roads.edges.get(id)?.structure)) return true;
      const centre = tileCentre(cell);
      // Well over the road (or well under it) is out of its way, even where the two run together for a while.
      if (structure === 'viaduct' || structure === 'tunnel') {
        const gap = Math.abs(heightAtPoint(centre) - world.heightAt(centre.x / CELL_METERS, centre.z / CELL_METERS));
        if (gap >= VIADUCT_RULES.clearanceMeters) return true;
      }
      const nearA = Math.hypot(centre.x - a.x, centre.z - a.z) <= reachMeters;
      const nearB = Math.hypot(centre.x - b.x, centre.z - b.z) <= reachMeters;
      if ((nearA && owners.some((id) => a.reachEdges.includes(id))) || (nearB && owners.some((id) => b.reachEdges.includes(id)))) return true;
      // A cell of an edge this drag cuts is free to build on around the junction itself.
      for (const id of owners) {
        if (!cutEdgeIds.has(id)) continue;
        for (const cut of cutsByPoint.values()) {
          if (!cut.snappedNode && cut.edge.id === id && Math.hypot(centre.x - cut.at.x, centre.z - cut.at.z) <= CELL_METERS * 1.5) return true;
        }
      }
      return crossings.some((crossing) => Math.hypot(centre.x - crossing.at.x, centre.z - crossing.at.z) <= crossing.reach);
    };
    const { names, protectedName, bad } = nameOfBlockers(world, cells, allowedRoad);
    const blocked = blockedPlan(typeId, shape.cells, names, protectedName, bad);
    if (blocked) {
      failures.push({ ...blocked, lengthMeters: length });
      continue;
    }
    const wet = cells.filter((cell) => world.isWater(cell.x, cell.z));
    if (wet.length > 0 && !structure) {
      failures.push(refuse(typeId, shape.cells, 'msg.place.water', undefined, { lengthMeters: length, badTiles: wet }));
      continue;
    }
    // A chosen height profile replaces the ground's grade with the road's own (C-2.2.4). A structure
    // has its own deck, which is level, so the ground's grade does not apply to it.
    const heights = shapeOptions.heights && points.length > 2 ? { from: heightAtPoint(a), to: heightAtPoint(b) } : shapeOptions.heights;
    const grade = structure
      ? 0
      : heights
        ? (Math.abs(heights.to - heights.from) / Math.max(spanLength, 1e-6)) * 100
        : gradeAlongShape(world, a, b, spanMid);
    // Steep override (Shift+V) raises the limit for any road; the cost multiplier is applied below.
    // The flag rides on the drag's own options as well as the height design: with the default
    // "follow ground" profile there is no design line, so only `options` carries it (F-2.6 bug:
    // the override did nothing unless a constant-grade or level profile was chosen).
    const steepOverride = Boolean(shapeOptions.steepOverride || options.steepOverride);
    const limit = steepOverride ? roadsData.profile.steepOverridePercent : type.maxGradePercent;
    if (!structure && grade > limit) {
      failures.push(refuse(typeId, shape.cells, 'msg.roads.tooSteep', undefined, { lengthMeters: length, gradePercent: grade, badTiles: cells }));
      continue;
    }
    const design = heights ? designAgainstGround(world, a, b, spanMid, heights) : null;
    if (!structure && design?.below) {
      failures.push(refuse(typeId, shape.cells, 'msg.roads.belowGround', undefined, { lengthMeters: length, gradePercent: grade, badTiles: design.bad }));
      continue;
    }
    // A new arm at a node this span starts or ends on (a join, or a cut that landed on a node):
    // junctions.md aspect 3 caps the arm count and refuses arms that meet at less than 20°.
    // An upgrade keeps the node's arms as they are, so it is not checked. A structure never makes a
    // junction at all (roads passing over or under each other must not join).
    let armRefusal: RoadPlan | null = null;
    if (!existing && !structure) {
      for (const [snap, other] of [[a, b], [b, a]] as const) {
        if (snap.kind !== 'node' || !snap.nodeId) continue;
        const node = net.nodes.get(snap.nodeId);
        if (!node) continue;
        const arms = net.edgesAtNode(node.id).length + (armsAdded.get(node.id) ?? 0) + 1;
        if (arms > JUNCTION_RULES.maxArms) {
          armRefusal = refuse(typeId, shape.cells, 'msg.junctions.tooManyArms', undefined, { lengthMeters: length, badTiles: [cellAt(world, node)] });
          break;
        }
        if (shapeOptions.rounded) continue;
        const direction = spanMid ? endDirection(a, b, spanMid, snap === a) : unitDir(snap, other);
        for (const arm of net.edgesAtNode(node.id)) {
          const armDir = armDirection(world, node, arm, true);
          if (armDir && angleBetween(direction, armDir) < JUNCTION_RULES.minArmAngleDeg) {
            armRefusal = refuse(typeId, shape.cells, 'msg.roads.angleTooTight', undefined, { lengthMeters: length, badTiles: [cellAt(world, node)] });
            break;
          }
        }
        if (armRefusal) break;
      }
    }
    if (armRefusal) {
      failures.push(armRefusal);
      continue;
    }
    let raw = structure
      ? structureRaw(world, type, cells, spanLength, structure, waterRun?.meters ?? spanLength, options.mode)
      : rawPrice(world, type, spanLength, grade, cells, options.mode);
    // Only a road that is steeper than its own type's limit pays the override price.
    if (!structure && grade > type.maxGradePercent) raw *= roadsData.profile.steepOverrideCostMult;
    if (existing && existingType) raw = Math.max(0, raw - rawPrice(world, existingType, spanLength, grade, cells, options.mode));
    spans.push({
      kind: existing ? 'upgrade' : 'build',
      cells,
      length: spanLength,
      grade,
      raw,
      pairs: [[a, b]],
      mid: spanMid,
      heights,
      replace: existing,
      cut: design?.cut ?? 0,
      fill: design?.fill ?? 0,
      structure,
      deck: deckMeters,
    });
    for (const snap of [a, b]) {
      if (snap.kind === 'node' && snap.nodeId) armsAdded.set(snap.nodeId, (armsAdded.get(snap.nodeId) ?? 0) + 1);
    }
  }

  if (failures.length > 0) {
    // The first refusal gives the reason; the red cells are every stretch refused for that same reason.
    const first = failures[0];
    const same = failures.filter((plan) => plan.reasonKey === first.reasonKey);
    const key = new Set<string>();
    const badTiles = same.flatMap((plan) => plan.badTiles ?? []).filter((cell) => !key.has(`${cell.x},${cell.z}`) && key.add(`${cell.x},${cell.z}`));
    // The numbers of the whole drag, so a refused road still shows its length and price (F-01, F-02).
    const wholeGrade = gradeAlongShape(world, start, end, mid);
    const wholeTrees = treesInCells(world, shape.cells);
    const wholeCost = wholeCoins(rawPrice(world, type, length, wholeGrade, shape.cells, options.mode) + wholeTrees.length * roadsData.treeClearCost);
    return { ...first, badTiles, lengthMeters: length, gradePercent: Math.max(wholeGrade, first.gradePercent), cost: wholeCost, trees: wholeTrees, curve: curveStats };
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
  const refusal = buildRefusal(world, options.money, cost);
  if (refusal) {
    return refuse(typeId, allCells, refusal, { cost }, { lengthMeters: length, gradePercent: grade, cost, trees, curve: curveStats });
  }

  // ---- The change: new nodes, new edges, junctions where roads cross, and upgrades.
  const addNodes: RoadNode[] = [];
  const addEdges: RoadEdge[] = [];
  const removeEdges: RoadEdge[] = [];
  // One node per junction: every stretch that meets there shares it.
  const cutNodeByKey = new Map<string, RoadNode>();
  for (const [key, cut] of cutsByPoint) {
    if (cut.snappedNode) continue;
    const node: RoadNode = {
      id: net.newNodeId(),
      x: cut.at.x,
      y: world.heightAt(cut.at.x / CELL_METERS, cut.at.z / CELL_METERS),
      z: cut.at.z,
    };
    cutNodeByKey.set(key, node);
    addNodes.push(node);
  }
  const made = new Map<RoadSnap, RoadNode>();
  const nodeFor = (snap: RoadSnap): RoadNode => {
    if (snap.kind === 'node' && snap.nodeId) return net.nodes.get(snap.nodeId) as RoadNode;
    const byCut = cutNodeByKey.get(pointKey(snap));
    if (byCut) return byCut;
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
  // Each cut edge is split at its cut points, in order along the road, into its pieces.
  const cutsByEdge = new Map<string, Array<{ key: string; alongEdge: number; node: RoadNode }>>();
  for (const [key, cut] of cutsByPoint) {
    if (cut.snappedNode) continue;
    let list = cutsByEdge.get(cut.edge.id);
    if (!list) {
      list = [];
      cutsByEdge.set(cut.edge.id, list);
    }
    list.push({ key, alongEdge: cut.alongEdge, node: cutNodeByKey.get(key) as RoadNode });
  }
  for (const [edgeId, list] of cutsByEdge) {
    const edge = net.edges.get(edgeId);
    const oldType = edge && roadType(edge.typeId);
    const oldA = edge && net.nodes.get(edge.from);
    const oldB = edge && net.nodes.get(edge.to);
    if (!edge || !oldType || !oldA || !oldB) continue;
    removeEdges.push(edge);
    const oldLine = edgeLine(edge, oldA, oldB);
    const anchors = [
      { node: oldA, t: 0 },
      ...list.sort((p, q) => p.alongEdge - q.alongEdge).map((cut) => ({ node: cut.node, t: cut.alongEdge })),
      { node: oldB, t: 1 },
    ];
    for (let i = 0; i < anchors.length - 1; i += 1) {
      const from = anchors[i];
      const to = anchors[i + 1];
      // A piece of an arc is an arc of the same circle, so the old road does not move when it is cut.
      const pieceMid = stretchMid(oldLine, from.t, to.t);
      addEdges.push(buildEdge(world, net.newEdgeId(), from.node, to.node, oldType, options.day, edge, pieceMid, pieceDesign(edge, from.t, to.t)));
    }
  }
  const newEdgeIds: string[] = [];
  for (const span of building) {
    const [a, b] = span.pairs[0];
    const from = nodeFor(a);
    const to = nodeFor(b);
    if (span.replace) removeEdges.push(span.replace);
    const chosenSide = shapeOptions.side && shapeOptions.side !== 'auto' ? shapeOptions.side : undefined;
    // A bridge's deck is one level height over the water; a viaduct or tunnel keeps the chosen line.
    const structureLevels =
      span.structure === 'bridge' && span.deck !== undefined
        ? [span.deck, span.deck]
        : span.heights
          ? [span.heights.from, span.heights.to]
          : undefined;
    const design =
      structureLevels || chosenSide || span.structure
        ? {
            profile:
              span.structure === 'bridge'
                ? 'level'
                : shapeOptions.heights
                  ? (shapeOptions.profile ?? 'grade')
                  : undefined,
            levels: structureLevels,
            side: chosenSide,
            structure: span.structure ?? null,
          }
        : undefined;
    const fresh = buildEdge(world, net.newEdgeId(), from, to, type, options.day, span.replace, span.mid, design);
    // A chosen surface is cosmetic (roads spec aspect 2): it only changes how the road is drawn. A
    // stretch that replaces an existing road keeps that road's own surface unless one is chosen.
    if (options.surface) fresh.surface = options.surface;
    addEdges.push(fresh);
    newEdgeIds.push(fresh.id);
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
    newEdgeIds,
    trees,
    curve: curveStats,
    cutMeters: Math.max(0, ...building.map((span) => span.cut ?? 0)),
    fillMeters: Math.max(0, ...building.map((span) => span.fill ?? 0)),
    structure,
    deckMeters,
    structureSpanMeters: waterRun?.meters,
    bridgeStyle: structure === 'bridge' && waterRun ? bridgeStyleForSpan(waterRun.meters)?.id : undefined,
  };
}

// ---- Shapes: Straight (L), Pencil Curve, Arc, Free, Shift snap -----------------

/** Drawing shapes: Straight (an L of grid legs), Free (one line at any angle), Arc (three points), Curve (the pencil trail). */
export type RoadShape = 'straight' | 'free' | 'arc' | 'curve';
export const ROAD_SHAPES: RoadShape[] = ['straight', 'free', 'arc', 'curve'];
export const DEFAULT_ROAD_SHAPE: RoadShape = 'straight';

/** Height profiles, in the order **V** cycles them, and the side treatments **M** cycles. */
export const ROAD_PROFILES: RoadProfile[] = ['follow', 'grade', 'level'];
export const ROAD_SIDES: RoadSide[] = roadsData.profile.sides as RoadSide[];

export interface RoadShapeOptions {
  /** Straight = an L of two grid legs (one leg when the drag is already on a grid line). Free = one line at any angle. */
  shape: RoadShape;
  /** Shift held: one straight line, its direction snapped to `roads.snap.angleStepDeg` steps. */
  snapAngle: boolean;
  /** Arc: the point picked on the curve between the start and the end (null before it is picked). */
  arcMid?: TileCoord | null;
  /** Curve: the trail of tiles the pointer has been over since the press, in order. */
  trail?: TileCoord[] | null;
  /** Height profile of the whole drag: follow the ground (default), one constant grade, or one level. */
  profile?: RoadProfile;
  /** Level profile: metres added to the ground height under the drag's start (multiples of the level step). */
  levelOffset?: number;
  /** Shift+V: allow up to the override grade on any type, at the override price. */
  steepOverride?: boolean;
  /** Side treatment stored on the road (auto / slope / retaining wall). */
  side?: RoadSide;
  /** Set by the planner itself: a drag along the grid keeps its own row (`BetweenOptions.ownRow`). */
  ownRow?: boolean;
}

/** The height profile chosen for a whole drag, as one design height per point on the map. */
interface DesignLine {
  profile: RoadProfile;
  side: RoadSide;
  steepOverride: boolean;
  /** The flat height of a level road, and the design heights at the drag's two ends. */
  levelMeters: number;
  heightAt: (point: Pt) => number;
}

/**
 * Work out where a drag would run for the chosen height profile (C-2.2.4). Constant grade is one tilted
 * plane between the drag's two ends; level is one flat height, the start's ground plus the stepper.
 * Returns null for `follow`, which is planned from the ground itself.
 */
function designLine(
  world: TerrainWorld,
  start: Pt,
  end: Pt,
  options: { profile?: RoadProfile; levelOffset?: number; steepOverride?: boolean; side?: RoadSide },
): DesignLine | null {
  const profile = options.profile ?? 'follow';
  if (profile === 'follow') return null;
  const startY = world.heightAt(start.x / CELL_METERS, start.z / CELL_METERS);
  const endY = world.heightAt(end.x / CELL_METERS, end.z / CELL_METERS);
  const levelY = startY + (options.levelOffset ?? 0);
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const chordSq = Math.max(dx * dx + dz * dz, 1e-6);
  return {
    profile,
    side: options.side ?? 'auto',
    steepOverride: Boolean(options.steepOverride),
    levelMeters: levelY,
    heightAt: (point) => {
      if (profile === 'level') return levelY;
      const t = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.z - start.z) * dz) / chordSq));
      return startY + (endY - startY) * t;
    },
  };
}

/** What one planned stretch needs to know about the chosen profile and side treatment. */
function betweenDesign(line: DesignLine | null, from: Pt, to: Pt, side: RoadSide = 'auto'): BetweenOptions {
  const chosen: BetweenOptions = side === 'auto' ? {} : { side };
  if (!line) return chosen;
  return {
    ...chosen,
    heights: { from: line.heightAt(from), to: line.heightAt(to) },
    profile: line.profile,
    side: side === 'auto' ? line.side : side,
    steepOverride: line.steepOverride,
  };
}

/** Put the profile, the side treatment and the cut / fill numbers onto a finished plan. */
function withDesign(plan: RoadPlan, line: DesignLine | null, pieces: RoadPlan[], side: RoadSide = 'auto'): RoadPlan {
  const base: RoadPlan = { ...plan, side };
  if (!line) return base;
  return {
    ...base,
    profile: line.profile,
    levelMeters: line.profile === 'level' ? line.levelMeters : undefined,
    cutMeters: Math.max(0, ...pieces.map((piece) => piece.cutMeters ?? 0)),
    fillMeters: Math.max(0, ...pieces.map((piece) => piece.fillMeters ?? 0)),
  };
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

/** The roads on a tile (none off the map). */
const edgesOn = (world: TerrainWorld, tile: TileCoord): RoadEdge[] =>
  world.inBounds(tile.x, tile.z) ? world.roads.edgesAtCell(world.cellIndex(tile.x, tile.z)).flatMap((id) => world.roads.edges.get(id) ?? []) : [];

/** True when a leg leaves this tile on top of the road that is already there, instead of away from it. */
function legOnRoad(world: TerrainWorld, tile: TileCoord, toward: TileCoord): boolean {
  const dx = Math.sign(toward.x - tile.x);
  const dz = Math.sign(toward.z - tile.z);
  const ahead = edgesOn(world, { x: tile.x + dx, z: tile.z + dz });
  return edgesOn(world, tile).some((edge) => {
    const from = world.roads.nodes.get(edge.from);
    const to = world.roads.nodes.get(edge.to);
    if (!from || !to || !ahead.includes(edge)) return false;
    const line = edgeLine(edge, from, to);
    const along = directionAlong(line, nearestOnLine(line, tileCentre(tile)).t);
    return Math.abs(along.x * dx + along.z * dz) > Math.SQRT1_2;
  });
}

/**
 * The corner of an L on this map. The longer leg goes first, unless that leg would run along the road the drag
 * starts on: the street then left it somewhere else than where the player pressed (players' report 2026-12-30).
 * The same for the end the player lets go on; when the two disagree, the pressed end decides.
 */
function cornerOnMap(world: TerrainWorld, start: TileCoord, end: TileCoord): TileCoord | null {
  const usual = cornerTile(start, end);
  if (!usual) return null;
  const other = usual.x === end.x ? { x: start.x, z: end.z } : { x: end.x, z: start.z };
  const fault = (corner: TileCoord) => (legOnRoad(world, start, corner) ? 2 : 0) + (legOnRoad(world, end, corner) ? 1 : 0);
  return fault(other) < fault(usual) ? other : usual;
}

const unionCells = (lists: TileCoord[][]): TileCoord[] => [...new Map(lists.flat().map((c) => [`${c.x},${c.z}`, c])).values()];

/**
 * The pieces of an L with a rounded corner. The corner cut-back `d` (also the corner radius)
 * is the type's minimum radius, shrunk when a leg is short: a short leg never refuses the L.
 * Every straight piece that is left over is at least the minimum road length.
 */
export function cornerCut(type: RoadType, firstLeg: number, secondLeg: number): number {
  const minLength = roadsData.minLengthMeters;
  const allowed = (leg: number) => (type.minRadiusMeters >= leg ? leg : Math.min(type.minRadiusMeters, leg - minLength));
  return Math.max(0, Math.min(allowed(firstLeg), allowed(secondLeg)));
}

/** Add up what several pieces of one road cost. A tree standing where two pieces meet is priced once (F-08). */
function combinePlans(world: TerrainWorld, typeId: string, plans: RoadPlan[], options: RoadPlanOptions, change: RoadChange, curve?: RoadPlan['curve'], legs?: number[]): RoadPlan {
  const tiles = unionCells(plans.map((plan) => plan.tiles));
  const lengthMeters = plans.map((plan) => plan.lengthMeters).reduce((sum, value) => sum + value, 0);
  const gradePercent = Math.max(...plans.map((plan) => plan.gradePercent));
  const legLengths = legs ?? plans.map((plan) => plan.lengthMeters);
  const trees = [...new Set(plans.flatMap((plan) => plan.trees))];
  const treeSum = plans.reduce((sum, plan) => sum + plan.trees.length, 0);
  const cost = plans.reduce((sum, plan) => sum + plan.cost, 0) - (treeSum - trees.length) * roadsData.treeClearCost;
  const structured = plans.find((plan) => plan.structure);
  const structureExtras = structured
    ? {
        structure: structured.structure,
        deckMeters: structured.deckMeters,
        structureSpanMeters: structured.structureSpanMeters,
        bridgeStyle: structured.bridgeStyle,
      }
    : {};
  const numbers = { lengthMeters, gradePercent, cost, trees, legLengths, curve, ...structureExtras };
  const moneyOnly = (plan: RoadPlan) =>
    !plan.allowed && (plan.reasonKey === 'msg.money.notEnough' || plan.reasonKey === 'msg.money.inTheRed');
  const hard = plans.filter((plan) => !plan.allowed && !moneyOnly(plan));
  if (hard.length > 0) {
    const reason = hard[0];
    const bad = hard.filter((plan) => plan.reasonKey === reason.reasonKey).flatMap((plan) => plan.badTiles ?? []);
    return { ...reason, ...numbers, tiles, badTiles: bad.length > 0 ? unionCells([bad]) : undefined };
  }
  const refusal = buildRefusal(world, options.money, cost);
  if (refusal) {
    return refuse(typeId, tiles, refusal, { cost }, numbers);
  }
  if (plans.every((plan) => plan.noop)) {
    return { ...plans[0], tiles, lengthMeters, legLengths, cost: 0, curve, ...structureExtras };
  }
  return {
    allowed: true, reasonKey: null, tiles, typeId, lengthMeters, gradePercent, cost, trees, legLengths, curve,
    ...structureExtras,
    change,
  };
}

// ---- Several stretches in one drag: planned in order on a scratch copy ---------

/** The same world with its own copy of the roads, so a drag can be tried out without touching the map. */
function scratchWorld(world: TerrainWorld): TerrainWorld {
  // Only the cells the drag changes are kept; every other cell is read from the map.
  const changed = new Map<number, boolean>();
  const roads = world.roads.fork({ claim: (index) => changed.set(index, true), release: (index) => changed.set(index, false) });
  const roadCells = { has: (index: number) => changed.get(index) ?? world.roadCells.has(index) };
  return Object.create(world, { roads: { value: roads }, roadCells: { value: roadCells } }) as TerrainWorld;
}

/**
 * The roads on these cells or right beside them. A road that meets a line has to claim a cell there (a
 * wide road's centre line runs along the edge of its band, so the cell beside counts too).
 */
function edgesNear(world: TerrainWorld, cells: TileCoord[]): RoadEdge[] {
  const near = new Map<string, RoadEdge>();
  const seen = new Set<number>();
  for (const cell of cells) {
    for (let dz = -1; dz <= 1; dz += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (!world.inBounds(cell.x + dx, cell.z + dz)) continue;
        const index = world.cellIndex(cell.x + dx, cell.z + dz);
        if (seen.has(index)) continue;
        seen.add(index);
        if (!world.roadCells.has(index)) continue;
        for (const id of world.roads.edgesAtCell(index)) {
          const edge = world.roads.edges.get(id);
          if (edge) near.set(id, edge);
        }
      }
    }
  }
  return [...near.values()];
}

/** The road points at the ends of these roads. */
function nodesOf(world: TerrainWorld, edges: RoadEdge[]): RoadNode[] {
  const nodes = new Map<string, RoadNode>();
  for (const edge of edges) {
    for (const id of [edge.from, edge.to]) {
      const node = world.roads.nodes.get(id);
      if (node) nodes.set(id, node);
    }
  }
  return [...nodes.values()];
}

/** Every place these stretches cross a road on the map, or each other. */
function crossingsOf(world: TerrainWorld, stretches: Array<{ line: RoadLine; widthCells: number }>): RoadCrossing[] {
  const found: RoadCrossing[] = [];
  const add = (first: RoadLine, second: RoadLine, cells: number) => {
    for (const cut of lineCuts(first, second)) {
      found.push({ at: cut.at, reach: crossingReach(directionAlong(first, cut.t), directionAlong(second, cut.u), cells) });
    }
  };
  for (const { line, widthCells } of stretches) {
    for (const edge of edgesNear(world, shapeCells(world.size, line.a, line.b, line.mid, 1).cells)) {
      const from = world.roads.nodes.get(edge.from);
      const to = world.roads.nodes.get(edge.to);
      if (!from || !to || edge.structure) continue;
      add(line, edgeLine(edge, from, to), (widthCells + (roadType(edge.typeId)?.widthCells ?? 1)) / 2);
    }
  }
  for (let i = 0; i < stretches.length; i += 1) {
    for (let j = i + 2; j < stretches.length; j += 1) add(stretches[i].line, stretches[j].line, stretches[i].widthCells);
  }
  return found;
}

/** One stretch of a drag: where it runs before snapping, and how its far end looks for a road. */
interface DragPiece {
  line: RoadLine;
  rounded?: boolean;
  snapEnd: (world: TerrainWorld, skipEdges: ReadonlySet<string>) => RoadSnap;
}

/** The first loose road end a stretch passes within half a cell of, well inside the stretch. */
function brushedEnd(world: TerrainWorld, line: RoadLine, skipEdges: ReadonlySet<string>, joined: ReadonlySet<string>): { node: RoadNode; t: number } | null {
  let best: { node: RoadNode; t: number } | null = null;
  for (const node of nodesOf(world, edgesNear(world, shapeCells(world.size, line.a, line.b, line.mid, 1).cells))) {
    if (joined.has(node.id) || world.roads.armCount(node.id) !== 1) continue;
    const [edge] = world.roads.edgesAtNode(node.id);
    if (edge.structure || skipEdges.has(edge.id)) continue;
    const hit = nearestOnLine(line, node);
    if (hit.t <= 0 || hit.t >= 1 || hit.distance > CELL_METERS / 2 || (best && best.t <= hit.t)) continue;
    const room = Math.min(Math.hypot(node.x - line.a.x, node.z - line.a.z), Math.hypot(node.x - line.b.x, node.z - line.b.z));
    if (room > MIN_PART_METERS) best = { node, t: hit.t };
  }
  return best;
}

/** The middle of a bend whose ends snapped somewhere else: it moves along with them, so the bend keeps its shape. */
const movedMid = (mid: Pt, was: { a: Pt; b: Pt }, a: Pt, b: Pt): Pt => ({
  x: mid.x + (a.x - was.a.x + b.x - was.b.x) / 2,
  z: mid.z + (a.z - was.a.z + b.z - was.b.z) / 2,
});

/** How many stretches back a drag's own road still touches the one being planned. */
const OWN_STRETCHES = 2;

/**
 * Plan the stretches of one drag in order, each on the roads the earlier ones leave behind. That is
 * what lets one drag cross the same road twice, cross itself (a loop) or close into a ring. The steps
 * are then folded into a single change, so the drag is still one price and one undo.
 */
function planPieces(
  world: TerrainWorld,
  type: RoadType,
  ends: TileCoord[],
  firstSnap: RoadSnap,
  pieces: DragPiece[],
  options: RoadPlanOptions,
  line: DesignLine | null,
  side: RoadSide,
): { plans: RoadPlan[]; change: RoadChange; result: TerrainWorld } {
  const scratch = scratchWorld(world);
  const net = scratch.roads;
  const crossings = crossingsOf(world, pieces.map((piece) => ({ line: piece.line, widthCells: type.widthCells })));
  const plans: RoadPlan[] = [];
  const steps: RoadChange[] = [];
  const own: string[][] = [];
  let from = firstSnap;
  const queue = [...pieces];
  // A road end is joined once: two loose ends side by side must not send the drag back and forth between them.
  const joinedEnds = new Set<string>();
  while (queue.length > 0) {
    let piece = queue.shift() as DragPiece;
    const recent = new Set(own.slice(-OWN_STRETCHES).flat());
    // A stretch that brushes past a road's end joins it there, so the part up to it is new road and the
    // part after it can run on along the road that is already there.
    const brushed = piece.rounded || pieces.length === 1 || line ? null : brushedEnd(scratch, piece.line, recent, joinedEnds);
    if (brushed) {
      joinedEnds.add(brushed.node.id);
      const { node, t } = brushed;
      const { line: whole, snapEnd } = piece;
      queue.unshift({ line: { a: node, b: whole.b, mid: stretchMid(whole, t, 1) }, snapEnd });
      piece = { line: { a: whole.a, b: node, mid: stretchMid(whole, 0, t) }, snapEnd: (at) => nodeSnap(at, node) };
    }
    const to = piece.snapEnd(scratch, recent);
    // Two joints that snapped to one road point leave nothing to build between them.
    if (to.nodeId && to.nodeId === from.nodeId && Math.hypot(piece.line.a.x - piece.line.b.x, piece.line.a.z - piece.line.b.z) > 0.5 && pieces.length > 1) continue;
    // Roads that leave a joint at a flat angle share cells for a while, like two that cross at one.
    if (to.kind !== 'free') crossings.push({ at: { x: to.x, z: to.z }, reach: CELL_METERS * FLAT_REACH_CELLS });
    const plan = planBetween(scratch, type, from, to, ends, { ...options, money: null }, {
      ...(piece.line.mid ? { mid: movedMid(piece.line.mid, piece.line, from, to) } : {}),
      ...(piece.rounded ? { rounded: true } : {}),
      part: pieces.length > 1,
      crossings,
      ownEdges: recent,
      ...betweenDesign(line, from, to, side),
    });
    plans.push(plan);
    own.push(plan.newEdgeIds ?? []);
    if (plan.change) {
      net.apply(plan.change);
      steps.push(plan.change);
    }
    // The next stretch starts where this one ended: on its node when it was built.
    let joint: RoadNode | undefined;
    for (const id of plan.newEdgeIds ?? []) {
      const edge = net.edges.get(id);
      for (const nodeId of edge ? [edge.from, edge.to] : []) {
        const node = net.nodes.get(nodeId);
        if (node && Math.hypot(node.x - to.x, node.z - to.z) < 0.5) joint = node;
      }
    }
    from = joint ? nodeSnap(scratch, joint) : to;
  }
  return { plans, change: foldChanges(steps), result: scratch };
}

/** Several edits made one after the other, as the one edit that has the same result. */
function foldChanges(steps: RoadChange[]): RoadChange {
  const addNodes = new Map<string, RoadNode>();
  const addEdges = new Map<string, RoadEdge>();
  const removeEdges = new Map<string, RoadEdge>();
  for (const step of steps) {
    for (const edge of step.removeEdges) {
      // An edge an earlier step made and this one cuts was never on the map.
      if (!addEdges.delete(edge.id)) removeEdges.set(edge.id, edge);
    }
    for (const node of step.addNodes) addNodes.set(node.id, node);
    for (const edge of step.addEdges) addEdges.set(edge.id, edge);
  }
  return { addNodes: [...addNodes.values()], removeNodes: [], addEdges: [...addEdges.values()], removeEdges: [...removeEdges.values()] };
}

const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, z: a.z - b.z });
const unit = (a: Pt): Pt => {
  const length = Math.hypot(a.x, a.z) || 1;
  return { x: a.x / length, z: a.z / length };
};
const legLength = (a: TileCoord, b: TileCoord): number => {
  const pa = tileCentre(a);
  const pb = tileCentre(b);
  return Math.hypot(pa.x - pb.x, pa.z - pb.z);
};

/** Two straight legs joined by a rounded corner, planned as one road: one price, one undo step. */
function planLegs(
  world: TerrainWorld,
  typeId: string,
  start: TileCoord,
  corner: TileCoord,
  end: TileCoord,
  options: RoadPlanOptions,
  line: DesignLine | null = null,
  side: RoadSide = 'auto',
): RoadPlan {
  const type = roadType(typeId) as RoadType;
  const ends = [start, end];
  const snapTile = (tile: TileCoord) => (at: TerrainWorld, skip: ReadonlySet<string>) => snapAtPoint(at, tile, tileCentre(tile), skip);
  /** Both legs run straight into the corner, with no rounding. */
  const squareLegs = (): RoadPlan => {
    const pieces: DragPiece[] = [
      { line: { a: tileCentre(start), b: tileCentre(corner), mid: null }, snapEnd: snapTile(corner) },
      { line: { a: tileCentre(corner), b: tileCentre(end), mid: null }, snapEnd: snapTile(end) },
    ];
    const { plans, change } = planPieces(world, type, ends, snapPoint(world, start), pieces, options, line, side);
    return withDesign(combinePlans(world, typeId, plans, options, change, undefined, [legLength(start, corner), legLength(corner, end)]), line, plans, side);
  };
  // The corner lands on the side of a road: that is a junction, so the legs run straight to it and
  // cut the road there (step C-2.3).
  if (snapPoint(world, corner).kind === 'side') return squareLegs();
  const S = tileCentre(start);
  const C = tileCentre(corner);
  const E = tileCentre(end);
  const leg1 = Math.hypot(S.x - C.x, S.z - C.z);
  const leg2 = Math.hypot(E.x - C.x, E.z - C.z);
  const d = cornerCut(type, leg1, leg2);
  // A corner whose radius is smaller than the road is wide cannot be a bend: on a wide road it drew
  // an 8 m hook that curled round and read as a circle at the end of the road (owner report
  // 2026-11-16: "why there is a circle at the end"). Those two legs run straight into the corner
  // instead, and the join patch fills the corner square, the way it already does when the corner
  // lands on a road.
  if (d < type.widthCells * CELL_METERS) return squareLegs();
  const u1 = unit(sub(S, C));
  const u2 = unit(sub(E, C));
  const t1: Pt = { x: C.x + u1.x * d, z: C.z + u1.z * d };
  const t2: Pt = { x: C.x + u2.x * d, z: C.z + u2.z * d };
  const toTile = (point: Pt): TileCoord => ({ x: Math.floor(point.x / CELL_METERS), z: Math.floor(point.z / CELL_METERS) });
  const stub1 = leg1 - d >= 1;
  const stub2 = leg2 - d >= 1;
  // The middle of the corner arc: the point on the circle nearest the corner.
  const bend = { x: u1.x + u2.x, z: u1.z + u2.z };
  const k = d - d / Math.SQRT2;
  const mid: Pt = { x: C.x + bend.x * k, z: C.z + bend.z * k };
  const snapBend = (point: Pt) => (at: TerrainWorld, skip: ReadonlySet<string>) => snapAtPoint(at, toTile(point), point, skip);
  const pieces: DragPiece[] = [];
  if (stub1) pieces.push({ line: { a: S, b: t1, mid: null }, snapEnd: snapBend(t1) });
  pieces.push({ line: { a: stub1 ? t1 : S, b: stub2 ? t2 : E, mid }, rounded: true, snapEnd: stub2 ? snapBend(t2) : snapTile(end) });
  if (stub2) pieces.push({ line: { a: t2, b: E, mid: null }, snapEnd: snapTile(end) });
  const { plans, change } = planPieces(world, type, ends, snapPoint(world, start), pieces, options, line, side);
  return withDesign(combinePlans(world, typeId, plans, options, change, { turnDegrees: 90, radius: d }, [leg1, leg2]), line, plans, side);
}

/**
 * Rules for a pencil road: the trail the pointer left, smoothed and fitted into a chain of short
 * straights and three-point arcs. Each fitted stretch is planned with the same rules as a straight
 * road or an arc (`planBetween`), then the stretches are joined into one road: one price, one undo
 * step. A trail that crosses itself makes a junction there, and one that comes back to its start closes.
 */
export function planPencil(
  world: TerrainWorld,
  typeId: string,
  trail: TileCoord[],
  options: RoadPlanOptions,
  line: DesignLine | null = null,
  side: RoadSide = 'auto',
): RoadPlan {
  const type = roadType(typeId);
  const ends = trail.length > 1 ? [trail[0], trail[trail.length - 1]] : trail;
  if (!type) return refuse(typeId, ends, 'preview.blocked');
  if (!roadUnlocked(type, options.mode, options.residents)) {
    return refuse(typeId, ends, 'msg.lock.population', { n: type.unlockResidents });
  }
  if (trail.some((tile) => !world.inBounds(tile.x, tile.z))) {
    return refuse(typeId, trail.filter((tile) => world.inBounds(tile.x, tile.z)), 'msg.place.outOfBounds');
  }
  const fit = fitPencilTrail(trail.map(tileCentre), ROAD_PENCIL, roadsData.minLengthMeters, type.minRadiusMeters);
  if (fit.pieces.length === 0) return refuse(typeId, ends, 'msg.roads.tooShort', undefined, { lengthMeters: 0 });

  const free = (point: Pt): RoadSnap => ({ kind: 'free', x: point.x, z: point.z, reachEdges: [] });
  const firstTile = trail[0];
  const lastTile = trail[trail.length - 1];
  // A joint cuts the road it crosses only when it really lies on the road line (within half a cell):
  // a trail running beside a road stays free instead of picking up a junction at every joint.
  const jointReach = roadsData.cellMeters / 2;
  const jointSnap = (world: TerrainWorld, point: Pt, skip: ReadonlySet<string>): RoadSnap => {
    const tile = { x: Math.floor(point.x / roadsData.cellMeters), z: Math.floor(point.z / roadsData.cellMeters) };
    for (const id of world.roads.edgesAtCell(world.cellIndex(tile.x, tile.z))) {
      const edge = world.roads.edges.get(id);
      const from = edge && world.roads.nodes.get(edge.from);
      const to = edge && world.roads.nodes.get(edge.to);
      if (!edge || !from || !to || skip.has(id) || edge.structure) continue;
      for (const node of [from, to]) {
        if (node && Math.hypot(node.x - point.x, node.z - point.z) <= jointReach) return nodeSnap(world, node);
      }
      const hit = nearestOnLine(edgeLine(edge, from, to), point);
      if (hit.distance <= jointReach) return { kind: 'side', x: hit.x, z: hit.z, edgeId: edge.id, reachEdges: [edge.id] };
    }
    return free(point);
  };
  // The two ends of the trail join whatever road is under them; a joint that lies on a road cuts it and
  // makes a junction there (step C-2.3).
  const last = fit.pieces.length - 1;
  const offGround = (point: Pt): boolean =>
    line !== null && Math.abs(line.heightAt(point) - world.heightAt(point.x / CELL_METERS, point.z / CELL_METERS)) >= VIADUCT_RULES.minHeightMeters;
  const pieces: DragPiece[] = fit.pieces.map((piece, index) => ({
    line: { a: piece.from, b: piece.to, mid: piece.mid },
    // A joint held above the ground, or dug under it, has no road to snap to: it is over or under it.
    snapEnd: (at, skip) => (index === last ? snapAtPoint(at, lastTile, piece.to, skip) : offGround(piece.to) ? free(piece.to) : jointSnap(at, piece.to, skip)),
  }));
  const planned = planPieces(world, type, ends, snapAtPoint(world, firstTile, fit.pieces[0].from), pieces, options, line, side);
  const plans = planned.plans.map((plan) => {
    // A bend too tight is the fault of that stretch, so only its cells turn red.
    const inTheBend = plan.reasonKey === 'msg.roads.tooSharp' || plan.reasonKey === 'msg.roads.invalidShape';
    return !plan.allowed && inTheBend && !plan.badTiles ? { ...plan, badTiles: plan.tiles } : plan;
  });
  // A trail is only ever all straight (no arc) or has at least one bend to report.
  const curve = fit.minRadius === Infinity ? undefined : { turnDegrees: fit.turnDegrees, radius: fit.minRadius };
  const tiles = unionCells(plans.map((plan) => plan.tiles));
  const fittedLength = fit.pieces.reduce((sum, piece) => sum + pieceLength(piece), 0);
  const lengthMeters = plans.reduce((sum, plan) => sum + plan.lengthMeters, 0) || fittedLength;
  // A refusal still shows what the trail is worth (F-01), even when its stretches could not be planned.
  const estimate = wholeCoins(rawPrice(world, type, fittedLength, 0, [], options.mode));
  const cost = plans.reduce((sum, plan) => sum + plan.cost, 0) || estimate;

  // A trail that bends tighter than this road can turn is refused, and the tight bend is the red cell.
  const bend = trailTightestBend(trail.map(tileCentre), ROAD_PENCIL, type.minRadiusMeters);
  if (bend.at && bend.radius < type.minRadiusMeters) {
    const point = { x: Math.floor(bend.at.x / CELL_METERS), z: Math.floor(bend.at.z / CELL_METERS) };
    return refuse(typeId, tiles, 'msg.roads.tooSharp', { radius: Math.ceil(type.minRadiusMeters) }, {
      lengthMeters,
      cost,
      badTiles: world.inBounds(point.x, point.z) ? [point] : undefined,
      curve: { turnDegrees: curve?.turnDegrees ?? 0, radius: bend.radius },
    });
  }
  return withDesign(combinePlans(world, typeId, plans, options, planned.change, curve, []), line, plans, side);
}

/** How many tiles of a drawn trail say which way its end is heading. */
const HEADING_TILES = 3;

/**
 * The road cell just past a drag's end, when that end sits on empty ground right beside a road and the
 * drag heads square at it. The two bands touch on screen, so the player means a junction. Only a
 * road crossed at more than 45 degrees counts: a parallel street next door stays its own road.
 */
function besideRoad(world: TerrainWorld, tile: TileCoord, dx: number, dz: number): TileCoord | null {
  if (!world.inBounds(tile.x, tile.z) || edgesOn(world, tile).length > 0) return null;
  const next = { x: tile.x + dx, z: tile.z + dz };
  const crosses = edgesOn(world, next).some((edge) => {
    const from = world.roads.nodes.get(edge.from);
    const to = world.roads.nodes.get(edge.to);
    if (!from || !to || edge.structure) return false;
    const other = edgeLine(edge, from, to);
    const along = directionAlong(other, nearestOnLine(other, tileCentre(next)).t);
    return Math.abs(along.x * dx + along.z * dz) < Math.SQRT1_2;
  });
  return crosses ? next : null;
}

/**
 * A drag let go just past the bank means the bank (play-test 59): the dry tile nearest the pointer, the one in
 * line with the start first. Further out the player is building a bridge, and keeps it.
 */
function bankTile(world: TerrainWorld, startTile: TileCoord, endTile: TileCoord): TileCoord {
  const wet = (tile: TileCoord) => world.isWater(tile.x, tile.z);
  if (!world.inBounds(endTile.x, endTile.z) || !world.inBounds(startTile.x, startTile.z) || !wet(endTile) || wet(startTile)) return endTile;
  if (world.roads.edgesAtCell(world.cellIndex(endTile.x, endTile.z)).length > 0) return endTile;
  const reach = roadsData.snap.bankTiles;
  let best: { tile: TileCoord; score: number } | null = null;
  for (let dz = -reach; dz <= reach; dz += 1) {
    for (let dx = -reach; dx <= reach; dx += 1) {
      const tile = { x: endTile.x + dx, z: endTile.z + dz };
      if (!world.inBounds(tile.x, tile.z) || wet(tile) || (tile.x === startTile.x && tile.z === startTile.z)) continue;
      const inLine = tile.x === startTile.x || tile.z === startTile.z;
      const score = dx * dx + dz * dz - (inLine ? 0.5 : 0);
      if (!best || score < best.score) best = { tile, score };
    }
  }
  return best?.tile ?? endTile;
}

/** True when this road stops over open water: allowed, but the player hears it before and after paying (59). */
export function endsInWater(world: TerrainWorld, plan: RoadPlan, pressedTile: TileCoord, pointedTile: TileCoord): boolean {
  if (!plan.allowed || plan.structure !== 'bridge') return false;
  const [startTile, endTile] = plan.movedEnds ?? [pressedTile, pointedTile];
  const own = new Set(plan.tiles.map((cell) => world.cellIndex(cell.x, cell.z)));
  return [startTile, endTile].some((tile) => {
    if (!world.inBounds(tile.x, tile.z)) return false;
    const cell = world.cellIndex(tile.x, tile.z);
    return own.has(cell) && world.isWater(tile.x, tile.z) && !world.roadCells.has(cell);
  });
}

/** What a small shift can cure: something in the way, or another road too close beside. */
const NUDGE_REASONS = new Set<string>(['msg.place.blocked', 'msg.roads.crossingLater']);

/**
 * A wide road between streets rarely fits on the first tile tried (play-test 98). When the drawn line is refused
 * for want of room, the nearest line that does fit is taken, up to `nudgeTiles` away, so the preview shows the road
 * that a click will build.
 */
function planNudged(world: TerrainWorld, typeId: string, startTile: TileCoord, endTile: TileCoord, options: RoadPlanOptions & RoadShapeOptions): RoadPlan | null {
  const reach = roadsData.snap.nudgeTiles;
  const steps: TileCoord[] = [];
  for (let dz = -reach; dz <= reach; dz += 1) for (let dx = -reach; dx <= reach; dx += 1) if (dx || dz) steps.push({ x: dx, z: dz });
  steps.sort((a, b) => Math.abs(a.x) + Math.abs(a.z) - Math.abs(b.x) - Math.abs(b.z));
  const moved = (tile: TileCoord, by: TileCoord) => ({ x: tile.x + by.x, z: tile.z + by.z });
  // The whole line first, so its angle stays as drawn; then one end alone.
  for (const [start, end] of [[true, true], [false, true], [true, false]]) {
    for (const by of steps) {
      const from = start ? moved(startTile, by) : startTile;
      const to = end ? moved(endTile, by) : endTile;
      if (!world.inBounds(from.x, from.z) || !world.inBounds(to.x, to.z)) continue;
      const plan = planDrawnShape(world, typeId, from, to, options);
      if (plan.allowed && !plan.noop) return plan;
    }
  }
  return null;
}

type ShapeOptions = RoadPlanOptions & RoadShapeOptions;

/** A road that can be built, or one that only the money stops: the city would still get this road. */
const isTheRoad = (plan: RoadPlan): boolean => plan.allowed || plan.reasonKey === 'msg.money.notEnough' || plan.reasonKey === 'msg.money.inTheRed';

/**
 * A wide road is two tiles across and is joined at one point, in one of its two rows. A road drawn in the other row
 * met the end at a slant, or touched it and was not joined (owner, 2026-12-30). (dx, dz) is the way from this end
 * towards the other road: the step to the row of the joining point, or null when the two do not meet end to end.
 */
function wideEndStep(world: TerrainWorld, type: RoadType, tile: TileCoord, dx: number, dz: number): TileCoord | null {
  // Where a wide road's second row lies: below a road across the map, left of one down the map (`shapeCells`).
  const secondRow = dx !== 0 ? 1 : -1;
  for (const cell of [tile, { x: tile.x + dx, z: tile.z + dz }]) {
    const here = edgesOn(world, cell);
    for (const side of [1, -1]) {
      const step = { x: Math.abs(dz) * side, z: Math.abs(dx) * side };
      const at = { x: cell.x + step.x, z: cell.z + step.z };
      // Their bands meet: the tile in front is that road's other half, or this road's own second row covers its end.
      const covers = type.widthCells > 1 && side === secondRow && here.length === 0;
      if (edgesOn(world, at).some((edge) => (covers || here.includes(edge)) && endsOn(world, edge, at, dx, dz, true))) return step;
    }
  }
  return null;
}

/** The tile of a wide road's end right in front of an end on empty ground, when the two run in line. */
function endAhead(world: TerrainWorld, tile: TileCoord, dx: number, dz: number): TileCoord | null {
  const next = { x: tile.x + dx, z: tile.z + dz };
  if (edgesOn(world, tile).length > 0) return null;
  const meets = edgesOn(world, next).some(
    (edge) => (roadType(edge.typeId)?.widthCells ?? 1) > 1 && [-1, 0, 1].some((i) => endsOn(world, edge, { x: next.x + dz * i, z: next.z + dx * i }, dx, dz, false)),
  );
  return meets ? next : null;
}

/** The roads an end tile joins: the one under it, the road end it touches, or the road right ahead of it. */
function joinedAt(world: TerrainWorld, tile: TileCoord, dx: number, dz: number): Set<string> {
  const snap = snapPoint(world, tile);
  const ahead = snap.kind === 'free' ? besideRoad(world, tile, dx, dz) : null;
  return new Set([...snap.reachEdges, ...(ahead ? edgesOn(world, ahead).map((edge) => edge.id) : [])]);
}

/** Moving an end from one tile to another gives up no road it would have joined. */
function keepsJoin(world: TerrainWorld, was: TileCoord, now: TileCoord, other: TileCoord, otherNow: TileCoord): boolean {
  const before = joinedAt(world, was, ...heading(other, was));
  if (before.size === 0) return true;
  return [...joinedAt(world, now, ...heading(otherNow, now))].some((id) => before.has(id));
}

/** A road leaves this point in the direction (dx, dz), so a drag that way runs beside it. */
function roadRunsOn(world: TerrainWorld, node: RoadNode, dx: number, dz: number): boolean {
  return world.roads.edgesAtNode(node.id).some((edge) => {
    const arm = armDirection(world, node, edge, true);
    return arm !== null && arm.x * dx + arm.z * dz > Math.SQRT1_2;
  });
}

/** The way along the grid that comes closest to the line between two tiles. */
const heading = (from: TileCoord, to: TileCoord): [number, number] =>
  Math.abs(to.x - from.x) >= Math.abs(to.z - from.z) ? [Math.sign(to.x - from.x), 0] : [0, Math.sign(to.z - from.z)];

/** One of this road's ends lies on this tile, and the road runs on from there in the direction (dx, dz). */
function endsOn(world: TerrainWorld, edge: RoadEdge, tile: TileCoord, dx: number, dz: number, loose: boolean): boolean {
  return [edge.from, edge.to].some((id) => {
    const node = world.roads.nodes.get(id);
    if (!node || edge.structure || (loose && world.roads.armCount(id) !== 1)) return false;
    return Math.floor(node.x / CELL_METERS) === tile.x && Math.floor(node.z / CELL_METERS) === tile.z && roadRunsOn(world, node, dx, dz);
  });
}

/**
 * Street ends in the row beside a drag along the grid that point at it. On screen they touch the new street,
 * so the player means to join them. Returns the step to their row, or null when there are none, or when they
 * lie on both sides.
 */
function facingEnds(world: TerrainWorld, start: TileCoord, end: TileCoord): TileCoord | null {
  const dx = Math.sign(end.x - start.x);
  const dz = Math.sign(end.z - start.z);
  const steps = Math.abs(end.x - start.x) + Math.abs(end.z - start.z);
  const sides = [{ x: dz, z: dx }, { x: -dz, z: -dx }].filter((side) => {
    // One tile over at each end still touches the corner of the street end.
    for (let i = -1; i <= steps + 1; i += 1) {
      const cell = { x: start.x + dx * i + side.x, z: start.z + dz * i + side.z };
      if (edgesOn(world, cell).some((edge) => endsOn(world, edge, cell, side.x, side.z, true))) return true;
    }
    return false;
  });
  return sides.length === 1 ? sides[0] : null;
}

/**
 * A drag along the grid beside road ends in the next row. Only one of its ends used to jump there, which built
 * the whole street at a slant, or neither did, and a street that closed a block touched both ends and joined
 * none (players' report 2026-12-30). Now the whole street moves to that row, or stays straight in its own.
 */
function planSquare(world: TerrainWorld, typeId: string, start: TileCoord, end: TileCoord, options: ShapeOptions): RoadPlan {
  const asDrawn = (ownRow = false) => planAsDrawn(world, typeId, start, end, ownRow ? { ...options, ownRow } : options);
  const inside = world.inBounds(start.x, start.z) && world.inBounds(end.x, end.z);
  const onGrid = (start.x === end.x) !== (start.z === end.z);
  if (!inside || !onGrid || (options.profile ?? 'follow') !== 'follow') return asDrawn();
  const dx = Math.sign(end.x - start.x);
  const dz = Math.sign(end.z - start.z);
  const type = roadType(typeId);
  const pull = (tile: TileCoord, other: TileCoord, way: number) => {
    const snap = snapPoint(world, tile);
    const wide = type ? wideEndStep(world, type, tile, -dx * way, -dz * way) : null;
    if (wide) return { step: wide, runsBeside: false, joins: false };
    const step = sideStep(world, tile, snap, other);
    const node = step && snap.nodeId ? world.roads.nodes.get(snap.nodeId) : undefined;
    return { step, runsBeside: Boolean(node && roadRunsOn(world, node, dx * way, dz * way)), joins: snap.kind !== 'free' && !step };
  };
  const first = pull(start, end, 1);
  const last = pull(end, start, -1);
  if (first.runsBeside || last.runsBeside) return asDrawn(true);
  const steps = [first.step, last.step].filter((step): step is TileCoord => step !== null);
  if (steps.length === 0 && (first.joins || last.joins)) return asDrawn();
  const step = steps[0] ?? facingEnds(world, start, end);
  // Two road ends on opposite sides of the drag: only a slanted street can join both.
  if (!step || steps.some((other) => other.x !== step.x || other.z !== step.z)) return asDrawn();
  const from = { x: start.x + step.x, z: start.z + step.z };
  const to = { x: end.x + step.x, z: end.z + step.z };
  // The other end stands on a road the moved street would miss: joining both matters more than the grid.
  if ((!first.step && !keepsJoin(world, start, from, end, to)) || (!last.step && !keepsJoin(world, end, to, start, from))) return asDrawn();
  if (world.inBounds(from.x, from.z) && world.inBounds(to.x, to.z)) {
    const moved = planAsDrawn(world, typeId, from, to, options);
    if (isTheRoad(moved) && !moved.noop) return { ...moved, movedEnds: [from, to] };
  }
  return asDrawn(true);
}

/** An L whose end stands beside a road end: the end moves onto it, so the last leg meets it squarely. */
function onRoadEnd(world: TerrainWorld, tile: TileCoord): TileCoord {
  if (!world.inBounds(tile.x, tile.z) || edgesOn(world, tile).length > 0) return tile;
  const snap = snapPoint(world, tile);
  return snap.kind === 'node' ? { x: Math.floor(snap.x / CELL_METERS), z: Math.floor(snap.z / CELL_METERS) } : tile;
}

/**
 * Rules for a drag in the chosen shape. Pure: nothing is changed. Straight streets are read the way a hand
 * draws them (players' report 2026-12-30): a slip of one tile on a long drag is no corner.
 */
export function planRoadShape(world: TerrainWorld, typeId: string, startTile: TileCoord, pointedTile: TileCoord, options: ShapeOptions): RoadPlan {
  if (options.shape === 'curve' || options.shape === 'arc' || options.snapAngle) return planAsDrawn(world, typeId, startTile, pointedTile, options);
  const endTile = bankTile(world, startTile, pointedTile);
  const wide = Math.abs(endTile.x - startTile.x);
  const deep = Math.abs(endTile.z - startTile.z);
  if (options.shape !== 'straight' || wide === 0 || deep === 0) return planSquare(world, typeId, startTile, endTile, options);
  if (Math.min(wide, deep) <= roadsData.snap.slipTiles && Math.max(wide, deep) >= roadsData.snap.slipMinTiles) {
    const across = wide > deep;
    // The row the player pressed on; else the row of the end they let go on, when that one joins a road.
    const lines: Array<[TileCoord, TileCoord]> = [
      [startTile, across ? { x: endTile.x, z: startTile.z } : { x: startTile.x, z: endTile.z }],
      [across ? { x: startTile.x, z: endTile.z } : { x: endTile.x, z: startTile.z }, endTile],
    ];
    for (const [index, [from, to]] of lines.entries()) {
      if (!keepsJoin(world, startTile, from, endTile, to) || !keepsJoin(world, endTile, to, startTile, from)) continue;
      const straight = planSquare(world, typeId, from, to, options);
      if (isTheRoad(straight) && (!straight.noop || index === 0)) return { ...straight, movedEnds: straight.movedEnds ?? [from, to] };
    }
  }
  if ((options.profile ?? 'follow') === 'follow') {
    const type = roadType(typeId);
    const corner = cornerOnMap(world, startTile, endTile);
    const met = (tile: TileCoord): TileCoord => {
      const step = type && corner ? wideEndStep(world, type, tile, Math.sign(tile.x - corner.x), Math.sign(tile.z - corner.z)) : null;
      return step ? { x: tile.x + step.x, z: tile.z + step.z } : onRoadEnd(world, tile);
    };
    const from = met(startTile);
    const to = met(endTile);
    if ((from !== startTile || to !== endTile) && (from.x !== to.x || from.z !== to.z)) {
      const moved = planAsDrawn(world, typeId, from, to, options);
      if (isTheRoad(moved) && !moved.noop) return { ...moved, movedEnds: [from, to] };
    }
  }
  return planAsDrawn(world, typeId, startTile, endTile, options);
}

/** Rules for a drag exactly between these tiles, with the joins and bends the junction rules allow. */
function planAsDrawn(
  world: TerrainWorld,
  typeId: string,
  startTile: TileCoord,
  pointedTile: TileCoord,
  options: ShapeOptions,
): RoadPlan {
  const endTile = options.shape === 'curve' || options.shape === 'arc' ? pointedTile : bankTile(world, startTile, pointedTile);
  const alongGround = (options.profile ?? 'follow') === 'follow';
  const drawn = options.shape === 'curve' || options.shape === 'arc';
  // An end on empty ground that runs into the side of a road joins it, or the road is refused: it would touch
  // that road on screen and still not be joined to it (owner, 2026-12-30).
  let notJoined: RoadPlan | null = null;
  const mustJoin = (tile: TileCoord, ahead: TileCoord | null) => ahead !== null && snapPoint(world, tile).kind === 'free';
  /** Both ends first, then either one; an end that has to join is never left out. */
  const joins = (from: TileCoord | null, to: TileCoord | null, planned: (a: TileCoord | null, b: TileCoord | null) => RoadPlan): RoadPlan | null => {
    const must = [mustJoin(startTile, from), mustJoin(endTile, to)];
    for (const [a, b] of [[from, to], [from, null], [null, to]]) {
      if ((!a && !b) || (!a && must[0]) || (!b && must[1])) continue;
      const joined = planned(a, b);
      if (joined.allowed) return joined;
      if (must[0] || must[1]) notJoined ??= joined;
    }
    return null;
  };
  /** The road one tile on from an end, the way the line heads there from `back`. */
  const look = (tile: TileCoord, back: TileCoord) => {
    const [x, z] = heading(back, tile);
    return x || z ? (besideRoad(world, tile, x, z) ?? endAhead(world, tile, x, z)) : null;
  };
  if (alongGround && !drawn && !options.snapAngle) {
    // Only a drag along the grid: its two ends then point the same way, whatever the shape is.
    if ((endTile.x === startTile.x) !== (endTile.z === startTile.z)) {
      const joined = joins(look(startTile, endTile), look(endTile, startTile), (a, b) => planDrawnShape(world, typeId, a ?? startTile, b ?? endTile, options));
      if (joined) return joined;
    }
  }
  const corner = options.shape === 'straight' ? cornerOnMap(world, startTile, endTile) : null;
  const slanted = !drawn && startTile.x !== endTile.x && startTile.z !== endTile.z;
  if (alongGround && (drawn || slanted) && !options.snapAngle) {
    // A pencil road, an arc, an L or a free line joins the same way: each end looks one tile on, the way the
    // line is heading there.
    const pencil = options.shape === 'curve' && options.trail && options.trail.length > 1 ? options.trail : null;
    const bend = options.arcMid ?? corner;
    const inner = pencil ?? [startTile, ...(bend ? [bend] : []), endTile];
    const last = inner.length - 1;
    const step = pencil ? HEADING_TILES : 1;
    const from = look(inner[0], inner[Math.min(step, last)]);
    const to = look(inner[last], inner[Math.max(0, last - step)]);
    const joined = joins(from, to, (a, b) =>
      planDrawnShape(world, typeId, a ?? startTile, b ?? endTile, { ...options, trail: pencil ? [...(a ? [a] : []), ...pencil, ...(b ? [b] : [])] : options.trail }),
    );
    if (joined) return joined;
  }
  const drawnPlan = planDrawnShape(world, typeId, startTile, endTile, options);
  if (drawnPlan.allowed) return notJoined && !drawnPlan.noop ? notJoined : drawnPlan;
  const merged = MERGE_REASONS.has(drawnPlan.reasonKey ?? '') ? planMerged(world, typeId, startTile, endTile, options) : null;
  if (merged) return merged;
  const wide = (roadType(typeId)?.widthCells ?? 1) > 1;
  if (!wide || drawn || options.snapAngle || !NUDGE_REASONS.has(drawnPlan.reasonKey ?? '')) return drawnPlan;
  return planNudged(world, typeId, startTile, endTile, options) ?? drawnPlan;
}

/**
 * An end of a drawn road that stops just short of another road without joining it (play-test 20k: 96): the
 * end's tile and how many empty tiles are left to it. Null when both ends join, or nothing is near.
 */
export function looseRoadEnd(world: TerrainWorld, plan: RoadPlan, pressedTile: TileCoord, pointedTile: TileCoord, options: RoadShapeOptions): { tile: TileCoord; gap: number } | null {
  if (!plan.allowed || plan.noop) return null;
  const [startTile, endTile] = plan.movedEnds ?? [pressedTile, pointedTile];
  const type = roadType(plan.typeId);
  if (!type) return null;
  const own = new Set(plan.tiles.map((cell) => world.cellIndex(cell.x, cell.z)));
  const isRoad = (cell: TileCoord) => world.inBounds(cell.x, cell.z) && world.roadCells.has(world.cellIndex(cell.x, cell.z));
  const lines = drawnLines(world, type, startTile, endTile, options);
  if (lines.length === 0) return null;
  const ends = [
    { tile: endTile, line: lines[lines.length - 1], t: 1, sign: 1 },
    { tile: startTile, line: lines[0], t: 0, sign: -1 },
  ];
  for (const { tile, line, t, sign } of ends) {
    const at = t === 1 ? line.b : line.a;
    // Joined already: the new road shares a tile with an old one right here.
    const joined = plan.tiles.some((cell) => Math.abs(cell.x - tile.x) <= 1 && Math.abs(cell.z - tile.z) <= 1 && isRoad(cell));
    if (joined || isRoad(tile)) continue;
    const way = directionAlong(line, t);
    let gap = 0;
    let previous = -1;
    for (let step = 0.5; step <= roadsData.snap.looseEndTiles + type.widthCells + 1; step += 0.5) {
      const cell = { x: Math.floor((at.x + way.x * sign * step * CELL_METERS) / CELL_METERS), z: Math.floor((at.z + way.z * sign * step * CELL_METERS) / CELL_METERS) };
      if (!world.inBounds(cell.x, cell.z)) break;
      const index = world.cellIndex(cell.x, cell.z);
      if (index === previous || own.has(index)) continue;
      previous = index;
      if (isRoad(cell)) return { tile, gap };
      gap += 1;
      if (gap > roadsData.snap.looseEndTiles) break;
    }
  }
  return null;
}

/** The refusals a bent route can solve: too flat, too close, or running over a road beside the crossing. */
const MERGE_REASONS = new Set(['msg.roads.angleTooTight', 'msg.roads.junctionTooClose', 'msg.roads.crossingLater']);

/** The drag as the player drew it, before any road pulls on it. */
function drawnLines(world: TerrainWorld, type: RoadType, startTile: TileCoord, endTile: TileCoord, options: RoadShapeOptions): RoadLine[] {
  const start = tileCentre(startTile);
  const end = tileCentre(options.snapAngle && options.shape !== 'arc' ? snapAngleTile(startTile, endTile) : endTile);
  if (options.shape === 'curve') {
    const trail = options.trail && options.trail.length > 1 ? options.trail : [startTile, endTile];
    const fit = fitPencilTrail(trail.map(tileCentre), ROAD_PENCIL, roadsData.minLengthMeters, type.minRadiusMeters);
    return fit.pieces.map((piece) => ({ a: piece.from, b: piece.to, mid: piece.mid }));
  }
  if (options.shape === 'arc' && options.arcMid) return [{ a: start, b: end, mid: tileCentre(options.arcMid) }];
  const corner = options.shape === 'straight' && !options.snapAngle ? cornerOnMap(world, startTile, endTile) : null;
  if (!corner) return [{ a: start, b: end, mid: null }];
  return [
    { a: start, b: tileCentre(corner), mid: null },
    { a: tileCentre(corner), b: end, mid: null },
  ];
}

/**
 * A drag refused for a crossing that is too close to a junction or too flat, bent so that it goes through
 * one shared junction instead (owner decision 2026-12-27, `roadMerge.ts`). Every rule still applies to the
 * bent road; null when no bend passes them, and the drag then keeps its own refusal.
 */
function planMerged(world: TerrainWorld, typeId: string, startTile: TileCoord, endTile: TileCoord, options: RoadPlanOptions & RoadShapeOptions): RoadPlan | null {
  const type = roadType(typeId);
  if (!type) return null;
  const lastTile = options.snapAngle && options.shape !== 'arc' ? snapAngleTile(startTile, endTile) : endTile;
  const lines = drawnLines(world, type, startTile, endTile, options);
  if (lines.length === 0 || !world.inBounds(lastTile.x, lastTile.z)) return null;
  // An arc picked nearly in line, with its middle beyond its end, runs round a circle bigger than the map.
  if (lines.some((line) => lineLength(line) > world.size * CELL_METERS * 4)) return null;
  const targetOf = (snap: RoadSnap): MergeTarget | null => (snap.kind === 'free' ? null : { at: { x: snap.x, z: snap.z }, nodeId: snap.nodeId ?? null });
  const firstSnap = snapPoint(world, startTile);
  const cells = lines.flatMap((line) => shapeCells(world.size, line.a, line.b, line.mid, 1).cells);
  const routes = mergeRoutes(world, {
    lines,
    // The roads one step further on count too: the junction a crossing belongs to is an end of the road it cuts.
    edges: withNeighbours(world, edgesNear(world, cells)),
    start: targetOf(firstSnap),
    end: targetOf(snapPoint(world, lastTile)),
    widthMeters: type.widthCells * CELL_METERS,
    widthOf: (edge) => (roadType(edge.typeId)?.widthCells ?? 1) * CELL_METERS,
    minRadiusMeters: type.minRadiusMeters,
  });
  const design = designLine(world, tileCentre(startTile), tileCentre(lastTile), options);
  const side = options.side ?? 'auto';
  for (const route of routes) {
    const last = route.pieces.length - 1;
    const pieces: DragPiece[] = route.pieces.map(({ line, target }, index) => ({
      line,
      snapEnd: (at, skip) => {
        if (target) return snapToTarget(at, target);
        return index === last ? snapAtPoint(at, lastTile, line.b, skip) : { kind: 'free', x: line.b.x, z: line.b.z, reachEdges: [] };
      },
    }));
    const from = route.start ? snapToTarget(world, route.start) : firstSnap;
    const { plans, change, result } = planPieces(world, type, [startTile, lastTile], from, pieces, options, design, side);
    const plan = withDesign(combinePlans(world, typeId, plans, options, change, undefined, []), design, plans, side);
    // A road the city cannot pay for yet is still the road it would get.
    if (isTheRoad(plan) && !plan.noop && keepsLimits(world, result, type, plans.flatMap((one) => one.newEdgeIds ?? []))) return { ...plan, merged: true };
  }
  return null;
}

/**
 * The approved limits, measured on the roads a bent drag would leave behind: junction spacing, the angle
 * between arms and the bend radius. Each stretch was checked as it was planned; this looks at the whole.
 */
function keepsLimits(before: TerrainWorld, after: TerrainWorld, type: RoadType, newEdgeIds: string[]): boolean {
  const net = after.roads;
  const added = newEdgeIds.map((id) => net.edges.get(id)).filter((edge): edge is RoadEdge => edge !== undefined);
  for (const edge of added) {
    const [a, b] = [net.nodes.get(edge.from), net.nodes.get(edge.to)];
    const arc = a && b && edge.curve ? arcThrough(a, { x: edge.curve.cx, z: edge.curve.cz }, b) : null;
    if (arc && arc.radius < type.minRadiusMeters - 0.01) return false;
  }
  const touched = nodesOf(after, added);
  const near = nodesOf(after, edgesNear(after, touched.flatMap((node) => cellsAround(after, node, JUNCTION_RULES.minSpacingMeters))));
  for (const node of touched) {
    if (!isJunctionNode(after, node.id)) continue;
    const wasJunction = before.roads.nodes.has(node.id) && isJunctionNode(before, node.id);
    for (const other of near) {
      if (other.id === node.id || !isJunctionNode(after, other.id)) continue;
      if (Math.hypot(other.x - node.x, other.z - node.z) >= JUNCTION_RULES.minSpacingMeters) continue;
      if (!wasJunction || !before.roads.nodes.has(other.id) || !isJunctionNode(before, other.id)) return false;
    }
    const arms = net.edgesAtNode(node.id).map((edge) => ({ edge, direction: armDirection(after, node, edge, true) }));
    for (const one of arms) {
      if (!added.includes(one.edge)) continue;
      for (const two of arms) {
        if (one !== two && one.direction && two.direction && angleBetween(one.direction, two.direction) < JUNCTION_RULES.minArmAngleDeg) return false;
      }
    }
  }
  return true;
}

/** Every map cell within `reach` metres of a point (as a square). */
function cellsAround(world: TerrainWorld, point: Pt, reach: number): TileCoord[] {
  const centre = cellAt(world, point);
  const span = Math.ceil(reach / CELL_METERS);
  const cells: TileCoord[] = [];
  for (let z = centre.z - span; z <= centre.z + span; z += 1) for (let x = centre.x - span; x <= centre.x + span; x += 1) if (world.inBounds(x, z)) cells.push({ x, z });
  return cells;
}

/** These roads and every road that shares an end with one of them. */
function withNeighbours(world: TerrainWorld, edges: RoadEdge[]): RoadEdge[] {
  const all = new Map(edges.map((edge) => [edge.id, edge]));
  for (const node of nodesOf(world, edges)) for (const edge of world.roads.edgesAtNode(node.id)) all.set(edge.id, edge);
  return [...all.values()];
}

/** The road point a bent route goes through: the one that is there, or the side of the road under it. */
function snapToTarget(world: TerrainWorld, target: MergeTarget): RoadSnap {
  const node = target.nodeId ? world.roads.nodes.get(target.nodeId) : undefined;
  if (node) return nodeSnap(world, node);
  const cell = cellAt(world, target.at);
  for (const edge of edgesNear(world, [cell])) {
    const from = world.roads.nodes.get(edge.from);
    const to = world.roads.nodes.get(edge.to);
    if (!from || !to || edge.structure) continue;
    for (const end of [from, to]) if (Math.hypot(end.x - target.at.x, end.z - target.at.z) < 0.5) return nodeSnap(world, end);
    if (nearestOnLine(edgeLine(edge, from, to), target.at).distance < 0.5) {
      return { kind: 'side', x: target.at.x, z: target.at.z, edgeId: edge.id, reachEdges: [edge.id] };
    }
  }
  return { kind: 'free', x: target.at.x, z: target.at.z, reachEdges: [] };
}

function planDrawnShape(
  world: TerrainWorld,
  typeId: string,
  startTile: TileCoord,
  endTile: TileCoord,
  options: RoadPlanOptions & RoadShapeOptions,
): RoadPlan {
  // The chosen height profile is worked out once for the whole drag (C-2.2.4).
  const startPoint = tileCentre(startTile);
  const endPoint = tileCentre(endTile);
  const line = designLine(world, startPoint, endPoint, options);
  const side = options.side ?? 'auto';
  if (options.shape === 'curve') {
    // The pencil draws the trail, not a start and an end: a short trail falls back to start → end.
    const trail = options.trail && options.trail.length > 1 ? options.trail : [startTile, endTile];
    return planPencil(world, typeId, trail, options, line, side);
  }
  if (options.shape === 'arc' && options.arcMid) {
    const plan = planRoad(world, typeId, startTile, endTile, options, options.arcMid, betweenDesign(line, startPoint, endPoint, side));
    return withDesign(plan, line, [plan], side);
  }
  const end = options.snapAngle && options.shape !== 'arc' ? snapAngleTile(startTile, endTile) : endTile;
  if (options.shape === 'straight' && !options.snapAngle) {
    const corner = cornerOnMap(world, startTile, end);
    if (corner && world.inBounds(startTile.x, startTile.z) && world.inBounds(end.x, end.z)) {
      return planLegs(world, typeId, startTile, corner, end, options, line, side);
    }
  }
  const plan = planRoad(world, typeId, startTile, end, options, null, { ...betweenDesign(line, startPoint, tileCentre(end), side), ownRow: options.ownRow });
  return withDesign(plan, line, [plan], side);
}

/** Hover before any click: can a road start on this tile? */
/**
 * Where a wide road's block starts. A road two cells wide can only sit on whole cells, so the cursor
 * is always on one corner of its square; snapping the block to the 2-tile grid keeps the green square
 * steady under the pointer and lets two wide roads meet neatly (owner decision 2026-11-15). A
 * one-cell road is returned unchanged.
 */
export function roadBlockStart(tile: TileCoord, widthCells: number): TileCoord {
  if (widthCells < 2) return tile;
  return { x: tile.x - (tile.x % widthCells), z: tile.z - (tile.z % widthCells) };
}

export function planRoadStart(world: TerrainWorld, typeId: string, tile: TileCoord, options: RoadPlanOptions): RoadPlan {
  const type = roadType(typeId);
  // A wide road claims more than one cell: the square shows the room it needs (P2-B-02). The
  // direction is not known before the drag, so it is the block containing the pointer, snapped to
  // the 2-tile grid.
  const tiles: TileCoord[] = [];
  const span = type?.widthCells ?? 1;
  const start = roadBlockStart(tile, span);
  for (let dz = 0; dz < span; dz += 1) {
    for (let dx = 0; dx < span; dx += 1) {
      if (world.inBounds(start.x + dx, start.z + dz)) tiles.push({ x: start.x + dx, z: start.z + dz });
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
  // Water under the pointer: a bridge can start here, so the hover is green and the pill shows the
  // bridge price for these tiles (owner piece C-2.4; the engine prices it, the UI only reads it).
  const wet = tiles.filter((cell) => world.isWater(cell.x, cell.z));
  if (wet.length > 0) {
    const variant = bridgeStyleForSpan(wet.length * CELL_METERS);
    if (!variant) {
      return refuse(typeId, tiles, 'msg.roads.spanTooLong', undefined, { badTiles: wet });
    }
    if (options.mode !== 'sandbox' && options.residents < variant.unlockResidents) {
      return refuse(typeId, tiles, 'msg.lock.population', { n: variant.unlockResidents }, { badTiles: wet });
    }
    const cost = wholeCoins(
      structureRaw(world, type, tiles, span * CELL_METERS, 'bridge', wet.length * CELL_METERS, options.mode),
    );
    const refusal = buildRefusal(world, options.money, cost);
    if (refusal) {
      return refuse(typeId, tiles, refusal, { cost }, { cost, structure: 'bridge' });
    }
    return {
      allowed: true,
      reasonKey: null,
      tiles,
      typeId,
      lengthMeters: 0,
      gradePercent: 0,
      cost,
      change: null,
      trees: [],
      structure: 'bridge',
      deckMeters: deckHeightFor(world, wet),
      structureSpanMeters: wet.length * CELL_METERS,
      bridgeStyle: variant.id,
    };
  }
  // One number for the pill and the toast: the least this type can cost anywhere (P2-B-07).
  const least = cheapestRoadStart(type, options.mode);
  const refusal = buildRefusal(world, options.money, least);
  if (refusal) {
    return refuse(typeId, tiles, refusal, { cost: least }, { cost: least });
  }
  return { allowed: true, reasonKey: null, tiles, typeId, lengthMeters: 0, gradePercent: 0, cost: least, change: null, trees: [] };
}

export interface RoadPreviewOptions extends RoadPlanOptions {
  dragStart?: TileCoord | null;
  shape?: RoadShape;
  snapAngle?: boolean;
  arcMid?: TileCoord | null;
  /** Curve shape: the trail of tiles under the pointer since the press. */
  trail?: TileCoord[] | null;
  /** Height profile of the drag, its level offset, the steep override and the side treatment. */
  profile?: RoadProfile;
  levelOffset?: number;
  steepOverride?: boolean;
  side?: RoadSide;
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
  // The pencil draws its trail even when the pointer comes back to where it started.
  const trailDrawn = options.shape === 'curve' && (options.trail?.length ?? 0) > 1;
  const dragging = Boolean(options.dragStart) && (!sameTile || trailDrawn);
  // Before the drag starts there is no shape to plan, but the pill still shows the chosen profile.
  const hoverLevel =
    !dragging && options.profile === 'level' ? world.heightAt(tile.x + 0.5, tile.z + 0.5) + (options.levelOffset ?? 0) : undefined;
  const plan = dragging && options.dragStart
    ? planRoadShape(world, typeId, options.dragStart, tile, {
        ...options,
        shape: options.shape ?? DEFAULT_ROAD_SHAPE,
        snapAngle: Boolean(options.snapAngle),
        arcMid: options.arcMid ?? null,
        trail: options.trail ?? null,
      })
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
      turnDegrees: plan.curve?.turnDegrees,
      radius: plan.curve?.radius,
      tileCount: plan.tiles.length,
      profile: plan.profile ?? (options.profile === 'follow' ? undefined : options.profile),
      side: plan.side ?? options.side,
      cutMeters: plan.cutMeters,
      fillMeters: plan.fillMeters,
      levelMeters: plan.levelMeters ?? hoverLevel,
      structure: plan.structure ?? undefined,
      deckMeters: plan.deckMeters,
      structureSpanMeters: plan.structureSpanMeters,
      bridgeStyle: plan.bridgeStyle,
      endsInWater: Boolean(dragging && options.dragStart && endsInWater(world, plan, options.dragStart, tile)),
      looseEnd: dragging && options.dragStart ? looseRoadEnd(world, plan, options.dragStart, tile, { ...options, shape: options.shape ?? DEFAULT_ROAD_SHAPE, snapAngle: Boolean(options.snapAngle) }) : null,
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
      const refusal = buildRefusal(world, world.treasury, cost);
      if (refusal) return { ok: false, reasonKey: refusal, reasonVars: { cost } };
      return { ok: true };
    },
  };
}

// ---- Bulldozing a road (one tile at a time) -----------------------------------

/** Shortest stretch a bulldoze may leave behind; anything shorter goes with the removed tile. */
const BULLDOZE_MIN_PIECE_METERS = 0.5;
/** A cut sits a hair inside the kept part, so the removed tile is not claimed again by rounding. */
const BULLDOZE_CUT_PAD_METERS = 0.05;

export interface RoadBulldozeOptions {
  day: number;
  mode: ModeId;
}

/** A rectangular box of tiles, both ends included. */
export interface TileBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface RoadBulldozePlan {
  allowed: boolean;
  reasonKey: string | null;
  reasonVars?: Record<string, string | number>;
  /** The tiles the drag covered (one tile for a click). */
  tiles: TileCoord[];
  /** The road type on the removed stretch (the widest one when two roads share it). */
  typeId: string | null;
  /** Full price of the road stretch removed, before the refund rate. */
  value: number;
  /** Coins given back: the road stretch plus any roundabout price (0 in Sandbox). */
  refund: number;
  /** How many of `tiles` carry road that will go. */
  tileCount: number;
  /** The roundabout's own price when its centre is in the plan (part of `refund`). */
  roundaboutRefund: number;
  /** True when the plan takes a roundabout's record away (its centre was in the box). */
  roundaboutRemoved: boolean;
  change: RoadChange | null;
}





/** Nothing goes, and why. */
function noRemoval(tiles: TileCoord[], reasonKey: string, reasonVars?: Record<string, string | number>): RoadBulldozePlan {
  return { allowed: false, reasonKey, reasonVars, tiles, typeId: null, value: 0, refund: 0, tileCount: 0, roundaboutRefund: 0, roundaboutRemoved: false, change: null };
}

/**
 * The one rule behind both bulldozes (C-2.5): every road that crosses one of `removeCells` is cut
 * back off those cells, the kept pieces are rebuilt, the stretch that went is priced and refunded,
 * and a roundabout whose centre is in the removal loses its record and its own price comes back
 * too. Pure: nothing is changed here; the whole edit comes back in the plan.
 */
function planRoadRemoval(
  world: TerrainWorld,
  removeCells: Set<number>,
  tiles: TileCoord[],
  options: RoadBulldozeOptions,
): RoadBulldozePlan {
  const none = (reasonKey: string, reasonVars?: Record<string, string | number>) => noRemoval(tiles, reasonKey, reasonVars);

  // A roundabout is a junction record, not road cells: its centre tile may hold no edge at all, so
  // a box over the middle must still remove it — and refund its own price (C-2.5). The roads that
  // meet there pass over the centre, so that cell is NOT cut: only the roundabout goes, and the arms
  // stay joined at a plain junction exactly as the roundabout tool's Remove leaves them.
  const roundabouts: Array<{ nodeId: string; record: RoadJunction }> = [];
  const roundaboutCells = new Set<number>();
  for (const [nodeId, record] of world.roads.junctions) {
    const node = world.roads.nodes.get(nodeId);
    if (!node) continue;
    const x = Math.floor(node.x / CELL_METERS);
    const z = Math.floor(node.z / CELL_METERS);
    if (!world.inBounds(x, z)) continue;
    const index = world.cellIndex(x, z);
    if (!removeCells.has(index)) continue;
    roundabouts.push({ nodeId, record });
    roundaboutCells.add(index);
  }

  const edgeIds = new Set<string>();
  let tileCount = 0;
  for (const index of removeCells) {
    const owners = world.roads.edgesAtCell(index);
    if (owners.length > 0 && !roundaboutCells.has(index)) tileCount += 1;
    for (const id of owners) edgeIds.add(id);
  }

  if (edgeIds.size === 0 && roundabouts.length === 0) return none('msg.bulldoze.nothing');

  const removeEdges: RoadEdge[] = [];
  const addEdges: RoadEdge[] = [];
  const addNodes: RoadNode[] = [];
  const touched = new Set<string>();
  const cuts: Array<{ edge: RoadEdge; from: RoadNode; to: RoadNode; type: RoadType; meters: number }> = [];
  /** Pieces that keep one of the road's own ends and stop at the cut. */
  const stubs: Array<{ piece: RoadEdge; cut: (typeof cuts)[number]; nodeId: string; meters: number }> = [];
  let value = 0;
  let refund = 0;
  let typeId: string | null = null;
  let bestCost = -1;
  const makeNode = (point: Pt): RoadNode => {
    const node: RoadNode = {
      id: world.roads.newNodeId(),
      x: point.x,
      y: world.heightAt(point.x / CELL_METERS, point.z / CELL_METERS),
      z: point.z,
    };
    addNodes.push(node);
    return node;
  };

  for (const id of edgeIds) {
    const edge = world.roads.edges.get(id);
    if (!edge) continue;
    const from = world.roads.nodes.get(edge.from);
    const to = world.roads.nodes.get(edge.to);
    const type = roadType(edge.typeId);
    if (!from || !to || !type) continue;
    const line: RoadLine = { a: from, b: to, mid: edge.curve ? { x: edge.curve.cx, z: edge.curve.cz } : null };
    const length = lineLength(line);
    if (length < 0.01) continue;

    // Every cell this edge claims that is going, as a span along the edge. One tile is one span; a
    // box may cover several, and two roads sharing a cell each get their own cut.
    /** The stretch over one tile, in metres along the road, measured the way the road runs where it passes the tile. */
    const spanOf = (index: number) => {
      const cell = world.cellFromIndex(index);
      const middle = { x: (cell.x + 0.5) * CELL_METERS, z: (cell.z + 0.5) * CELL_METERS };
      const near = nearestOnLine(line, middle);
      const way = directionAlong(line, near.t);
      const along = near.t * length + (middle.x - near.x) * way.x + (middle.z - near.z) * way.z;
      const half = ((Math.abs(way.x) + Math.abs(way.z)) * CELL_METERS) / 2;
      return [along - half, along + half].map((meters) => Math.max(0, Math.min(length, meters)));
    };
    const spans: Array<[number, number]> = [];
    for (const index of edge.cells) {
      if (!removeCells.has(index) || roundaboutCells.has(index)) continue;
      const [low, high] = spanOf(index);
      if (high - low > 0.01) spans.push([low, high]);
    }
    if (spans.length === 0) {
      // A wide road reaches a little past its own end: such a tile goes, and the road keeps its length.
      const cells = edge.cells.filter((cell) => !removeCells.has(cell) || roundaboutCells.has(cell));
      if (cells.length === edge.cells.length || cells.length === 0) continue;
      removeEdges.push(edge);
      addEdges.push({ ...edge, id: world.roads.newEdgeId(), cells });
      if (type.costPerTile > bestCost) {
        bestCost = type.costPerTile;
        typeId = type.id;
      }
      continue;
    }
    spans.sort((a, b) => a[0] - b[0]);
    const merged: Array<[number, number]> = [];
    for (const span of spans) {
      const last = merged[merged.length - 1];
      if (last && span[0] <= last[1] + 0.01) last[1] = Math.max(last[1], span[1]);
      else merged.push([span[0], span[1]]);
    }

    const cut = { edge, from, to, type, meters: merged.reduce((sum, span) => sum + (span[1] - span[0]), 0) };
    cuts.push(cut);
    if (type.costPerTile > bestCost) {
      bestCost = type.costPerTile;
      typeId = type.id;
    }

    removeEdges.push(edge);
    touched.add(edge.from);
    touched.add(edge.to);

    // What is left of the edge: the gaps between the removed spans.
    const keep: Array<[number, number]> = [];
    let cursor = 0;
    for (const [low, high] of merged) {
      if (low - cursor > BULLDOZE_MIN_PIECE_METERS) keep.push([cursor, (low - BULLDOZE_CUT_PAD_METERS) / length]);
      cursor = Math.max(cursor, high);
    }
    if (length - cursor > BULLDOZE_MIN_PIECE_METERS) keep.push([(cursor + BULLDOZE_CUT_PAD_METERS) / length, 1]);
    for (const [fa, fb] of keep) {
      if (fb <= fa) continue;
      const a = fa === 0 ? from : makeNode(pointAlong(line, fa));
      const b = fb === 1 ? to : makeNode(pointAlong(line, fb));
      const mid = stretchMid(line, fa, fb);
      const levels =
        edge.levels.length >= 2
          ? [
              edge.levels[0] + (edge.levels[edge.levels.length - 1] - edge.levels[0]) * fa,
              edge.levels[0] + (edge.levels[edge.levels.length - 1] - edge.levels[0]) * fb,
            ]
          : null;
      const piece = buildEdge(world, world.roads.newEdgeId(), a, b, type, options.day, edge, mid, levels ? { levels } : undefined);
      // The piece keeps the tiles the road had along it, never one that is going and never a new one.
      const drawn = new Set(piece.cells);
      piece.cells = edge.cells.filter((cell) => {
        if (removeCells.has(cell)) return false;
        const [low, high] = spanOf(cell);
        const along = (low + high) / 2;
        return drawn.has(cell) || (along >= fa * length && along <= fb * length);
      });
      addEdges.push(piece);
      if (!edge.structure && (fa === 0) !== (fb === 1)) stubs.push({ piece, cut, nodeId: fa === 0 ? edge.from : edge.to, meters: (fb - fa) * length });
    }
  }

  // A piece that is left only inside another road of its own junction is no road a player can see: it goes as well.
  const cutIds = new Set(removeEdges.map((edge) => edge.id));
  for (const { piece, cut, nodeId, meters } of stubs) {
    const covered = new Set<number>();
    for (const other of [...world.roads.edgesAtNode(nodeId).filter((item) => !cutIds.has(item.id)), ...addEdges]) {
      if (other !== piece && !other.structure && (other.from === nodeId || other.to === nodeId)) for (const cell of other.cells) covered.add(cell);
    }
    if (!piece.cells.every((cell) => covered.has(cell))) continue;
    addEdges.splice(addEdges.indexOf(piece), 1);
    const loose = addNodes.findIndex((node) => node.id === (piece.from === nodeId ? piece.to : piece.from));
    if (loose >= 0) addNodes.splice(loose, 1);
    cut.meters += meters;
  }

  // Money: the stretches that go, at this type's price, back at the road refund rate.
  for (const { edge, from, to, type, meters } of cuts) {
    const price = wholeCoins(rawPrice(world, type, meters, gradeAlong(world, from.x, from.z, to.x, to.z), [tiles[0]], options.mode));
    value += price;
    refund += options.mode === 'sandbox' ? 0 : refundAmount(price, 'road', { sameDay: edge.builtDay === options.day });
  }

  // Nodes left with no road at all go too (a junction record on one is pruned by the graph).
  const gone = new Set(removeEdges.map((edge) => edge.id));
  const used = new Set<string>();
  for (const edge of world.roads.edges.values()) {
    if (gone.has(edge.id)) continue;
    used.add(edge.from);
    used.add(edge.to);
  }
  for (const edge of addEdges) {
    used.add(edge.from);
    used.add(edge.to);
  }
  const removeNodes: RoadNode[] = [];
  for (const nodeId of touched) {
    if (used.has(nodeId)) continue;
    const node = world.roads.nodes.get(nodeId);
    if (node) removeNodes.push(node);
  }

  // A roundabout's own price comes back with the bulldozer (C-2.5). A node whose last road went is
  // pruned by the graph; a surviving node keeps its arms, so its record is deleted explicitly and
  // undo puts it back.
  let roundaboutRefund = 0;
  const setJunctions: NonNullable<RoadChange['setJunctions']> = [];
  for (const { nodeId, record } of roundabouts) {
    roundaboutRefund += options.mode === 'sandbox'
      ? 0
      : refundAmount(record.builtCost, 'road', { sameDay: record.builtDay === options.day });
    if (!removeNodes.some((node) => node.id === nodeId)) setJunctions.push({ nodeId, from: record, to: null });
    if (!typeId) {
      const arm = world.roads.edgesAtNode(nodeId)[0];
      typeId = arm?.typeId ?? typeId;
    }
  }

  const change: RoadChange = { addNodes, removeNodes, addEdges, removeEdges };
  if (setJunctions.length > 0) change.setJunctions = setJunctions;

  return {
    allowed: true,
    reasonKey: null,
    tiles,
    typeId,
    value,
    refund: refund + roundaboutRefund,
    tileCount,
    roundaboutRefund,
    roundaboutRemoved: roundabouts.length > 0,
    change,
  };
}

/**
 * Bulldozing a road tile (owner request 2026-11-15): the road is cut back one tile. A tile at an
 * end shortens the road, a tile in the middle splits it in two, and a tile where roads meet trims
 * every arm that runs over it. The same removal rule serves the C-2.5 drag box.
 */
export function planRoadBulldoze(world: TerrainWorld, tile: TileCoord, options: RoadBulldozeOptions): RoadBulldozePlan {
  if (!world.inBounds(tile.x, tile.z)) {
    return noRemoval([{ x: tile.x, z: tile.z }], 'msg.place.outOfBounds');
  }
  return planRoadRemoval(world, new Set([world.cellIndex(tile.x, tile.z)]), [{ x: tile.x, z: tile.z }], options);
}

/**
 * Bulldozing a drag box over many tiles (C-2.5): every road tile in the box goes in ONE edit, one
 * refund and one undo step. A building or piece of scenery in the box refuses the whole box, so a
 * road bulldozer can never quietly take something else away or leave it standing in the hole.
 */
export function planRoadBulldozeBox(world: TerrainWorld, box: TileBox, options: RoadBulldozeOptions): RoadBulldozePlan {
  const minX = Math.min(box.minX, box.maxX);
  const maxX = Math.max(box.minX, box.maxX);
  const minZ = Math.min(box.minZ, box.maxZ);
  const maxZ = Math.max(box.minZ, box.maxZ);
  const tiles: TileCoord[] = [];
  for (let z = minZ; z <= maxZ; z += 1) for (let x = minX; x <= maxX; x += 1) tiles.push({ x, z });
  const none = (reasonKey: string, reasonVars?: Record<string, string | number>) => noRemoval(tiles, reasonKey, reasonVars);
  if (minX < 0 || minZ < 0 || maxX >= world.size || maxZ >= world.size) return none('msg.place.outOfBounds');
  for (const tile of tiles) {
    const occupant = world.occupantAt(tile.x, tile.z);
    if (occupant) return none('msg.place.blocked', { name: occupant.nameKey });
  }
  return planRoadRemoval(world, new Set(tiles.map((tile) => world.cellIndex(tile.x, tile.z))), tiles, options);
}

/** The road on these tiles, whatever stands beside it: the bulldozer box counts it apart from the buildings. */
export function planRoadTiles(world: TerrainWorld, tiles: TileCoord[], options: RoadBulldozeOptions): RoadBulldozePlan {
  return planRoadRemoval(world, new Set(tiles.map((tile) => world.cellIndex(tile.x, tile.z))), tiles, options);
}

/** One undo step: the road tile that went, and the refund that came back. */
export function bulldozeRoadCommand(world: TerrainWorld, plan: RoadBulldozePlan): Command | null {
  const change = plan.change;
  if (!plan.allowed || !change) return null;
  const refund = plan.refund;
  const pay = (sign: 1 | -1) => {
    if (world.treasury !== null) world.treasury = round2(world.treasury + sign * refund);
  };
  /** Undo puts the road back, so nothing may stand on those cells now. */
  const clear = (): UndoCheck => {
    for (const edge of change.removeEdges) {
      for (const index of edge.cells) {
        const { x, z } = world.cellFromIndex(index);
        if (world.occupantAt(x, z)) return { ok: false, reasonKey: 'msg.undo.blockedByLater' };
      }
    }
    return { ok: true };
  };
  return {
    labelKey: 'cmd.bulldozeRoad',
    moneyDelta: refund,
    do: () => {
      world.roads.apply(change);
      pay(1);
      world.touch();
    },
    undo: () => {
      world.roads.revert(change);
      pay(-1);
      world.touch();
    },
    canUndo: clear,
    canRedo: clear,
  };
}

// ---- Dead ends and their turning circles (C-2.5 geometry) --------------------

/** A dead end and the turning bulb its road needs there. */
export interface TurningCircle {
  nodeId: string;
  x: number;
  z: number;
  /** Bulb radius: the road's own half width plus the data's extra radius (PROPOSED). */
  radiusMeters: number;
  typeId: string;
}

/**
 * Every dead end in the road network and the bulb it needs. Derived from the graph, never stored,
 * so a bulldoze that shortens a road or cuts a spur off leaves no floating circle and gives the new
 * end one straight away (C-2.5 geometry; F-2.5 draws it).
 */
export function turningCircles(world: TerrainWorld): TurningCircle[] {
  const extra = roadsData.turning.extraRadiusMeters;
  const circles: TurningCircle[] = [];
  for (const node of world.roads.nodes.values()) {
    const edges = world.roads.edgesAtNode(node.id);
    if (edges.length !== 1) continue;
    const type = roadType(edges[0].typeId);
    if (!type) continue;
    circles.push({
      nodeId: node.id,
      x: node.x,
      z: node.z,
      radiusMeters: (type.widthCells * CELL_METERS) / 2 + extra,
      typeId: type.id,
    });
  }
  return circles;
}

// ---- Saving -----------------------------------------------------------------

export function saveRoads(world: TerrainWorld): SavedRoadNetwork {
  return world.roads.toSaved();
}

export function restoreRoads(world: TerrainWorld, saved: SavedRoadNetwork): void {
  world.roads.restore(saved, (edge: SavedRoadEdge, from: RoadNode, to: RoadNode) => {
    const type = roadType(edge.typeId) ?? (roadType(roadsData.defaultType) as RoadType);
    return shapeCells(world.size, from, to, edge.curve ? { x: edge.curve.cx, z: edge.curve.cz } : null, type.widthCells).cells.map((cell) => world.cellIndex(cell.x, cell.z));
  });
  // Trees are not saved: cut again the ones that grew back under a restored road.
  removeTrees(
    world,
    world.trees.filter((tree) => world.roadCells.has(world.cellIndex(Math.floor(tree.x), Math.floor(tree.z)))),
  );
  world.touch();
}
