/**
 * The arms of a junction as they are DRAWN, and where the crosswalk crosses each one. The road mesh paints the
 * crosswalk from this and the traffic stops in front of it, so the two can never disagree.
 */
import junctionsData from '../data/junctions.json';
import { edgePath, endDirection, pathLength, type Pt } from './roadCurve';
import { roadType } from './roads';
import type { RoadEdge } from './roadGraph';
import type { TerrainWorld } from './world';

/** Spacing of the points along a drawn curve, in metres (the road mesh draws at the same spacing). */
export const ARM_STEP = 3;

export interface JunctionArm {
  edge: RoadEdge;
  halfWidth: number;
  /** Unit direction the arm leaves the junction on. */
  dirX: number;
  dirZ: number;
  normalX: number;
  normalZ: number;
  /** The half-cell side shift a two-cell road is drawn with. */
  shiftX: number;
  shiftZ: number;
  length: number;
  path: Pt[];
  /** Distance from the junction point to the crosswalk's near and far edge; null when it does not fit. */
  band: { start: number; end: number } | null;
}

const cache = new WeakMap<TerrainWorld, { version: number; nodes: Map<string, JunctionArm[]> }>();

function distanceToPath(x: number, z: number, path: Pt[]): number {
  let best = Infinity;
  for (let i = 1; i < path.length; i += 1) {
    const a = path[i - 1];
    const dx = path[i].x - a.x;
    const dz = path[i].z - a.z;
    const lengthSq = dx * dx + dz * dz;
    const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lengthSq));
    best = Math.min(best, Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t)));
  }
  return best;
}

/** Every arm of a junction with three or more roads; empty for anything smaller. */
export function junctionArms(world: TerrainWorld, nodeId: string): JunctionArm[] {
  let entry = cache.get(world);
  if (!entry || entry.version !== world.roads.version) {
    entry = { version: world.roads.version, nodes: new Map() };
    cache.set(world, entry);
  }
  const known = entry.nodes.get(nodeId);
  if (known) return known;
  const arms = build(world, nodeId);
  entry.nodes.set(nodeId, arms);
  return arms;
}

function build(world: TerrainWorld, nodeId: string): JunctionArm[] {
  const node = world.roads.nodes.get(nodeId);
  const edges = world.roads.edgesAtNode(nodeId);
  if (!node || edges.length < 3) return [];
  const m = world.cellMeters;
  const record = world.roads.junctions.get(nodeId);
  const ringRadius = record ? (junctionsData.roundabouts.find((size) => size.id === record.size)?.radiusMeters ?? 0) : 0;
  const arms: JunctionArm[] = [];
  // Every arm as it is DRAWN: the tangent it leaves the node on (a curved arm must not be read as
  // a chord), its band's half width, and the half-cell side shift edgePath gives a two-cell road.
  for (const edge of edges) {
    const from = world.roads.nodes.get(edge.from);
    const to = world.roads.nodes.get(edge.to);
    const type = roadType(edge.typeId);
    if (!from || !to || !type) continue;
    const other = edge.from === nodeId ? to : from;
    const mid = edge.curve ? { x: edge.curve.cx, z: edge.curve.cz } : null;
    const dir = endDirection(from, to, mid, edge.from === nodeId);
    const normalX = -dir.z;
    const normalZ = dir.x;
    // Same order and same normal as edgePath: a two-cell band sits half a cell to the LEFT of the
    // path's low → high direction.
    const lowIsNode = !(other.x < node.x || (other.x === node.x && other.z < node.z));
    const shift = (((type.widthCells - 1) * m) / 2) * (lowIsNode ? 1 : -1);
    const path = edgePath(from, to, mid, type.widthCells, ARM_STEP);
    arms.push({
      edge,
      halfWidth: (type.widthCells * m) / 2,
      dirX: dir.x,
      dirZ: dir.z,
      normalX,
      normalZ,
      shiftX: normalX * shift,
      shiftZ: normalZ * shift,
      length: pathLength(path),
      path,
      band: null,
    });
  }
  for (const arm of arms) arm.band = crosswalkBand(node, arm, arms, ringRadius);
  return arms;
}

/**
 * A zebra is one straight band across the arm, so every bar shares its start. The start is the
 * nearest place where the WHOLE band is off the asphalt of every other arm. "Half the widest
 * road" is not that place: a two-cell road is drawn half a cell to one side of the node line,
 * so on a wide crossing its asphalt reaches further on one side than the other (owner report
 * 2026-11-16: stripes laid inside the junction where two wide roads crossed).
 */
function crosswalkBand(node: Pt, arm: JunctionArm, arms: JunctionArm[], ringRadius: number): JunctionArm['band'] {
  const paint = junctionsData.crosswalk;
  const others = arms.filter((item) => item.edge.id !== arm.edge.id);
  const samples: number[] = [];
  const acrossCount = Math.max(2, Math.ceil((arm.halfWidth * 2) / 2));
  for (let i = 0; i <= acrossCount; i += 1) samples.push(-arm.halfWidth + (arm.halfWidth * 2 * i) / acrossCount);
  const bandClearAt = (start: number) => {
    for (const depth of [start, start + paint.depthMeters]) {
      for (const offset of samples) {
        const x = node.x + arm.shiftX + arm.dirX * depth + arm.normalX * offset;
        const z = node.z + arm.shiftZ + arm.dirZ * depth + arm.normalZ * offset;
        if (ringRadius > 0 && Math.hypot(x - node.x, z - node.z) <= ringRadius + 0.5) return false;
        if (others.some((other) => distanceToPath(x, z, other.path) <= other.halfWidth + 0.05)) return false;
      }
    }
    return true;
  };
  const reach = Math.min(arm.length, 60);
  for (let clear = 0; clear <= reach; clear += 0.1) {
    if (!bandClearAt(clear)) continue;
    const start = clear + paint.startMeters;
    const end = start + paint.depthMeters;
    return end > arm.length - 0.5 ? null : { start, end };
  }
  return null;
}
