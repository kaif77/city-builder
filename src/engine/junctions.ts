/**
 * Junctions and roundabouts (step C-2.3). A junction is a road node with three or more arms; the
 * graph already builds one wherever roads split or meet. This module carries the rules about how
 * junctions may be made (arm angle, spacing, arm count), the roundabout records, and the geometry
 * helpers the road planner uses when a new road crosses an old one.
 *
 * Positions are metres on the map, like the road graph. Pure planning: nothing here changes the
 * world except through a returned Command.
 */
import junctionsData from '../data/junctions.json';
import type { Command } from './commands';
import { endDirection, type Pt } from './roadCurve';
import type { RoadEdge, RoadJunction, RoadNode } from './roadGraph';
import { buildRefusal } from './ladder';
import { refundAmount } from './refunds';
import { CELL_METERS, type ModeId, type TerrainWorld } from './world';

export const JUNCTION_RULES = junctionsData;
export const ROUNDABOUT_SIZES = junctionsData.roundabouts;
export const ISLANDS = junctionsData.islands as string[];

export const ROUNDABOUT_TOOL = 'roundabout';

/** The roundabout tool (F-2.3): click a junction to choose a size and an island. */
export function isRoundaboutTool(tool: string | null | undefined): boolean {
  return tool === ROUNDABOUT_TOOL;
}

export interface RoundaboutSize {
  id: string;
  nameKey: string;
  radiusMeters: number;
  /** Width of the carriageway ring; what is left inside it is the centre island. */
  ringMeters: number;
  cost: number;
  unlockResidents: number;
  rampArms: boolean;
}

export function roundaboutSize(id: string): RoundaboutSize | undefined {
  return ROUNDABOUT_SIZES.find((size) => size.id === id) as RoundaboutSize | undefined;
}

export function roundaboutUnlocked(size: RoundaboutSize, mode: ModeId, residents: number): boolean {
  return mode === 'sandbox' || residents >= size.unlockResidents;
}

/** The roundabout record on a node, if there is one. */
export function roundaboutAt(world: TerrainWorld, nodeId: string): RoadJunction | undefined {
  return world.roads.junctions.get(nodeId);
}

/** A node is a junction when three or more roads meet there, or a roundabout stands on it. */
export function isJunctionNode(world: TerrainWorld, nodeId: string): boolean {
  return world.roads.edgesAtNode(nodeId).length >= 3 || world.roads.junctions.has(nodeId);
}

/** All junction nodes (3+ arms or a roundabout record) on the map. */
export function junctionNodes(world: TerrainWorld): RoadNode[] {
  const out: RoadNode[] = [];
  for (const node of world.roads.nodes.values()) {
    if (isJunctionNode(world, node.id)) out.push(node);
  }
  return out;
}

/** What the UI needs to know about one junction: where it is, its arms, and its roundabout. */
export interface RoadJunctionInfo {
  id: string;
  x: number;
  z: number;
  arms: number;
  roundabout: { size: string; island: string } | null;
}

/** The junction list for the panel and tests, in a plain serializable shape. */
export function junctionList(world: TerrainWorld): RoadJunctionInfo[] {
  return junctionNodes(world).map((node) => {
    const record = world.roads.junctions.get(node.id);
    return {
      id: node.id,
      x: node.x,
      z: node.z,
      arms: world.roads.edgesAtNode(node.id).length,
      roundabout: record ? { size: record.size, island: record.island } : null,
    };
  });
}

export type JunctionList = RoadJunctionInfo[];

/** The node nearest `point` that is a junction, within `reach` metres (null when none). */
export function nearestJunction(world: TerrainWorld, point: Pt, reach: number): RoadNode | null {
  let best: { node: RoadNode; distance: number } | null = null;
  for (const node of junctionNodes(world)) {
    const distance = Math.hypot(node.x - point.x, node.z - point.z);
    if (distance > reach) continue;
    if (!best || distance < best.distance) best = { node, distance };
  }
  return best ? best.node : null;
}

/** Angle between two direction vectors, in degrees (0..180). */
export function angleBetween(a: Pt, b: Pt): number {
  const dot = (a.x * b.x + a.z * b.z) / ((Math.hypot(a.x, a.z) || 1) * (Math.hypot(b.x, b.z) || 1));
  return (Math.acos(Math.max(-1, Math.min(1, dot))) * 180) / Math.PI;
}

/** The direction a road leaves a node in, along one of its edges (follows curves). */
export function armDirection(world: TerrainWorld, node: RoadNode, edge: RoadEdge, leaving: boolean): Pt | null {
  const from = world.roads.nodes.get(edge.from);
  const to = world.roads.nodes.get(edge.to);
  if (!from || !to) return null;
  const atFrom = edge.from === node.id;
  return endDirection(from, to, edge.curve ? { x: edge.curve.cx, z: edge.curve.cz } : null, atFrom === leaving);
}

/**
 * Where a straight edge would be cut: the point and how far along the edge it sits (0..1).
 * null when the two segments do not cross inside both of them.
 */
export function segmentCut(
  a: Pt,
  b: Pt,
  c: Pt,
  d: Pt,
): { at: Pt; alongNew: number; alongEdge: number } | null {
  const rX = b.x - a.x;
  const rZ = b.z - a.z;
  const sX = d.x - c.x;
  const sZ = d.z - c.z;
  const denom = rX * sZ - rZ * sX;
  if (Math.abs(denom) < 1e-9) return null;
  const qX = a.x - c.x;
  const qZ = a.z - c.z;
  const alongEdge = (qX * rZ - qZ * rX) / -denom;
  const alongNew = (qZ * sX - qX * sZ) / denom;
  if (alongNew <= 0 || alongNew >= 1 || alongEdge <= 0 || alongEdge >= 1) return null;
  return { at: { x: a.x + rX * alongNew, z: a.z + rZ * alongNew }, alongNew, alongEdge };
}

/** The cell a map point sits in. */
export function cellAt(_world: TerrainWorld, point: Pt): { x: number; z: number } {
  return { x: Math.floor(point.x / CELL_METERS), z: Math.floor(point.z / CELL_METERS) };
}

/** Cells whose centre lies inside the roundabout circle. */
export function roundaboutFootprint(world: TerrainWorld, node: RoadNode, radiusMeters: number): Array<{ x: number; z: number }> {
  const cells: Array<{ x: number; z: number }> = [];
  const reach = Math.ceil(radiusMeters / CELL_METERS) + 1;
  const cx = Math.floor(node.x / CELL_METERS);
  const cz = Math.floor(node.z / CELL_METERS);
  for (let dz = -reach; dz <= reach; dz += 1) {
    for (let dx = -reach; dx <= reach; dx += 1) {
      const x = cx + dx;
      const z = cz + dz;
      if (!world.inBounds(x, z)) continue;
      const centre = { x: x * CELL_METERS + CELL_METERS / 2, z: z * CELL_METERS + CELL_METERS / 2 };
      if (Math.hypot(centre.x - node.x, centre.z - node.z) <= radiusMeters) cells.push({ x, z });
    }
  }
  return cells;
}

/** Steepest ground slope across the roundabout footprint, as a percentage (the 6 % rule). */
export function roundaboutSlope(world: TerrainWorld, node: RoadNode, radiusMeters: number): number {
  let worst = 0;
  const steps = 8;
  for (let i = 0; i < steps; i += 1) {
    const angle = (i / steps) * Math.PI;
    const ax = node.x + Math.cos(angle) * radiusMeters;
    const az = node.z + Math.sin(angle) * radiusMeters;
    const bx = node.x - Math.cos(angle) * radiusMeters;
    const bz = node.z - Math.sin(angle) * radiusMeters;
    const rise = Math.abs(world.heightAt(ax / CELL_METERS, az / CELL_METERS) - world.heightAt(bx / CELL_METERS, bz / CELL_METERS));
    worst = Math.max(worst, (rise / (radiusMeters * 2)) * 100);
  }
  return worst;
}

/** Blocks inside the roundabout footprint: named occupants, water or ground too steep. */
export function roundaboutBlockers(
  world: TerrainWorld,
  node: RoadNode,
  radiusMeters: number,
): { reasonKey: string; reasonVars?: Record<string, string | number>; bad: Array<{ x: number; z: number }> } | null {
  const cells = roundaboutFootprint(world, node, radiusMeters);
  const bad: Array<{ x: number; z: number }> = [];
  for (const cell of cells) {
    if (world.occupantAt(cell.x, cell.z) || world.isWater(cell.x, cell.z)) bad.push(cell);
  }
  if (bad.length > 0) return { reasonKey: 'msg.junctions.roundaboutNoRoom', bad };
  // A different road inside the circle would be buried by the ring and the island (found by playing
  // F-2.3). Only the arms that meet at THIS junction may stand inside the footprint.
  const own = new Set<number>();
  for (const edge of world.roads.edgesAtNode(node.id)) {
    for (const cell of edge.cells) own.add(cell);
  }
  const overRoad: Array<{ x: number; z: number }> = [];
  for (const cell of cells) {
    const index = world.cellIndex(cell.x, cell.z);
    if (!world.roadCells.has(index) || own.has(index)) continue;
    overRoad.push(cell);
  }
  if (overRoad.length > 0) return { reasonKey: 'msg.junctions.roundaboutOverRoad', bad: overRoad };
  const slope = roundaboutSlope(world, node, radiusMeters);
  if (slope > junctionsData.roundaboutMaxSlopePercent) {
    return { reasonKey: 'msg.junctions.roundaboutSteep', bad: [], };
  }
  return null;
}

// ---- Roundabout planning ------------------------------------------------------

export interface JunctionPlanOptions {
  money: number | null;
  mode: ModeId;
  residents: number;
  day: number;
}

export interface JunctionPlan {
  allowed: boolean;
  reasonKey: string | null;
  reasonVars?: Record<string, string | number>;
  nodeId: string;
  /** Whole coins charged (a conversion) or refunded (a removal). */
  cost: number;
  /** The record this plan sets, or null when it removes one. */
  record: RoadJunction | null;
  badTiles?: Array<{ x: number; z: number }>;
  removing?: boolean;
}

function refuseJunction(
  nodeId: string,
  reasonKey: string,
  reasonVars?: Record<string, string | number>,
  bad?: Array<{ x: number; z: number }>,
): JunctionPlan {
  return { allowed: false, reasonKey, reasonVars, nodeId, cost: 0, record: null, badTiles: bad };
}

/**
 * Clicking a junction with the roundabout tool: converting a plain junction builds the roundabout
 * of the chosen size and island; clicking an existing roundabout removes it again (owner decision
 * 2026-11-15). Pure: nothing is changed.
 */
export function planRoundabout(
  world: TerrainWorld,
  nodeId: string,
  sizeId: string,
  islandId: string,
  options: JunctionPlanOptions,
): JunctionPlan {
  const node = world.roads.nodes.get(nodeId);
  if (!node) return refuseJunction(nodeId, 'msg.junctions.needJunction');
  const existing = world.roads.junctions.get(nodeId);
  if (existing) {
    return planRoundaboutRemoval(world, nodeId, options);
  }
  const size = roundaboutSize(sizeId);
  if (!size) return refuseJunction(nodeId, 'msg.junctions.needJunction');
  if (!ISLANDS.includes(islandId)) return refuseJunction(nodeId, 'msg.junctions.needJunction');
  if (!roundaboutUnlocked(size, options.mode, options.residents)) {
    return refuseJunction(nodeId, 'msg.lock.population', { n: size.unlockResidents });
  }
  const edges = world.roads.edgesAtNode(nodeId);
  if (edges.length < 3) return refuseJunction(nodeId, 'msg.junctions.needJunction');
  const nodePoint: Pt = { x: node.x, z: node.z };
  for (const edge of edges) {
    if (edge.typeId === 'highway') return refuseJunction(nodeId, 'msg.junctions.roundaboutHighway', undefined, [{ x: Math.floor(node.x / CELL_METERS), z: Math.floor(node.z / CELL_METERS) }]);
    if (edge.typeId === 'ramp' && !size.rampArms) return refuseJunction(nodeId, 'msg.junctions.rampNeedsLarge', undefined, [cellAt(world, nodePoint)]);
  }
  const blockers = roundaboutBlockers(world, node, size.radiusMeters);
  if (blockers) {
    return refuseJunction(nodeId, blockers.reasonKey, { size: size.id }, blockers.bad);
  }
  // A roundabout is a new build: the failure ladder refuses it while the city is in the red (P-5.8).
  const refusal = buildRefusal(world, options.money, size.cost);
  if (refusal) return refuseJunction(nodeId, refusal, { cost: size.cost });
  const record: RoadJunction = {
    nodeId,
    kind: 'roundabout',
    size: size.id,
    island: islandId,
    builtCost: size.cost,
    builtDay: options.day,
    controls: {},
  };
  return { allowed: true, reasonKey: null, nodeId, cost: size.cost, record };
}

/** Removing a roundabout: back to a plain junction, with a refund like a bulldozed road (J-09). */
export function planRoundaboutRemoval(world: TerrainWorld, nodeId: string, options: JunctionPlanOptions): JunctionPlan {
  const existing = world.roads.junctions.get(nodeId);
  const node = world.roads.nodes.get(nodeId);
  if (!existing || !node) return refuseJunction(nodeId, 'msg.junctions.needJunction');
  const refund = refundAmount(existing.builtCost, 'road', { sameDay: existing.builtDay === options.day });
  return { allowed: true, reasonKey: null, nodeId, cost: refund, record: null, removing: true };
}

/** What the map and the popover need to know about the junction under the pointer. */
export interface RoundaboutHoverInfo {
  nodeId: string;
  sizeId: string;
  islandId: string;
  arms: number;
  allowed: boolean;
  /** Coins charged (a build) or refunded (a removal) when the plan is allowed. */
  cost: number;
  /** The chosen size's price, or the refund an existing roundabout would give back. */
  price: number;
  removing: boolean;
}

export interface RoundaboutHover {
  /** The cells the roundabout would cover (or does cover, when it would be removed). */
  tiles: Array<{ x: number; z: number }>;
  allowed: boolean;
  reasonKey: string | null;
  reasonVars?: Record<string, string | number>;
  /** Cells that block the plan (a building, scenery or water), for the red footprint. */
  badTiles?: Array<{ x: number; z: number }>;
  info: RoundaboutHoverInfo | null;
}

/**
 * The roundabout whose centre island holds this point, if any. Roads may meet a roundabout at its
 * ring, never in the middle of it (found by playing F-2.3: a drag from the island centre built a
 * stub straight across the island).
 */
export function islandAt(world: TerrainWorld, point: Pt): RoadJunction | null {
  for (const record of world.roads.junctions.values()) {
    const node = world.roads.nodes.get(record.nodeId);
    const size = roundaboutSize(record.size);
    if (!node || !size) continue;
    const inner = Math.max(2, size.radiusMeters - size.ringMeters);
    if (Math.hypot(point.x - node.x, point.z - node.z) < inner) return record;
  }
  return null;
}

/**
 * The roundabout tool's hover rule (owner PLACEMENT PREVIEW rule): find the junction under the
 * tile and ask the same planner a click uses, so the panel, the pill and the map never disagree.
 * Pure: nothing is changed.
 */
export function roundaboutHover(
  world: TerrainWorld,
  tile: { x: number; z: number },
  sizeId: string,
  islandId: string,
  options: JunctionPlanOptions,
): RoundaboutHover {
  const point = { x: (tile.x + 0.5) * CELL_METERS, z: (tile.z + 0.5) * CELL_METERS };
  const node = nearestJunction(world, point, junctionsData.roundaboutPickReachMeters);
  if (!node) {
    return {
      tiles: [{ x: tile.x, z: tile.z }],
      allowed: false,
      reasonKey: 'msg.junctions.noJunctionHere',
      info: null,
    };
  }
  const plan = planRoundabout(world, node.id, sizeId, islandId, options);
  const existing = world.roads.junctions.get(node.id);
  // A removal uses the roundabout that is there, not the size the panel happens to hold.
  const size = roundaboutSize(existing ? existing.size : sizeId) ?? roundaboutSize(sizeId);
  const radius = size?.radiusMeters ?? 16;
  const price = existing ? plan.cost : (size?.cost ?? 0);
  return {
    tiles: roundaboutFootprint(world, node, radius),
    allowed: plan.allowed,
    reasonKey: plan.reasonKey,
    reasonVars: plan.reasonVars,
    badTiles: plan.badTiles,
    info: {
      nodeId: node.id,
      sizeId,
      islandId,
      arms: world.roads.edgesAtNode(node.id).length,
      allowed: plan.allowed,
      cost: plan.cost,
      price,
      removing: Boolean(plan.removing),
    },
  };
}

/** One undo step for a roundabout conversion or removal. */
export function roundaboutCommand(world: TerrainWorld, plan: JunctionPlan): Command | null {
  if (!plan.allowed) return null;
  const previous = world.roads.junctions.get(plan.nodeId) ?? null;
  /** Positive when money leaves (a conversion), negative when it comes back (a refund). */
  const charge = plan.removing ? -plan.cost : plan.cost;
  const pay = (sign: 1 | -1) => {
    if (world.treasury !== null) world.treasury += -sign * charge;
  };
  return {
    labelKey: plan.removing ? 'cmd.roundaboutRemoved' : 'cmd.roundabout',
    moneyDelta: -charge,
    do: () => {
      if (plan.record) world.roads.junctions.set(plan.nodeId, plan.record);
      else world.roads.junctions.delete(plan.nodeId);
      pay(1);
      // The ring, the island and the crosswalk paint follow the records, so the mesh must rebuild.
      world.roads.markChanged();
      world.touch();
    },
    undo: () => {
      if (previous) world.roads.junctions.set(plan.nodeId, previous);
      else world.roads.junctions.delete(plan.nodeId);
      pay(-1);
      world.roads.markChanged();
      world.touch();
    },
    canRedo: () => {
      if (plan.record && !world.roads.nodes.has(plan.nodeId)) return { ok: false, reasonKey: 'msg.undo.blockedByLater' };
      if (!plan.removing) {
        const refusal = buildRefusal(world, world.treasury, plan.cost);
        if (refusal) return { ok: false, reasonKey: refusal, reasonVars: { cost: plan.cost } };
      }
      return { ok: true };
    },
  };
}
