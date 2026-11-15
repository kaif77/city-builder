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
import { refundAmount } from './refunds';
import { CELL_METERS, type ModeId, type TerrainWorld } from './world';

export const JUNCTION_RULES = junctionsData;
export const ROUNDABOUT_SIZES = junctionsData.roundabouts;
export const ISLANDS = junctionsData.islands as string[];

export interface RoundaboutSize {
  id: string;
  nameKey: string;
  radiusMeters: number;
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
  if (options.money !== null && size.cost > options.money) {
    return refuseJunction(nodeId, 'msg.money.notEnough', { cost: size.cost });
  }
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
      world.touch();
    },
    undo: () => {
      if (previous) world.roads.junctions.set(plan.nodeId, previous);
      else world.roads.junctions.delete(plan.nodeId);
      pay(-1);
      world.touch();
    },
    canRedo: () => {
      if (plan.record && !world.roads.nodes.has(plan.nodeId)) return { ok: false, reasonKey: 'msg.undo.blockedByLater' };
      if (world.treasury !== null && !plan.removing && world.treasury < plan.cost) return { ok: false, reasonKey: 'msg.money.notEnough' };
      return { ok: true };
    },
  };
}
