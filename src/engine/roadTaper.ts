/**
 * Where a two-tile road runs straight on into a one-tile road it narrows to that road's width before the join
 * (owner, 2026-12-30). The road mesh draws this and the cars merge along it, so the two can never disagree.
 */
import roadsData from '../data/roads.json';
import { endDirection } from './roadCurve';
import type { RoadEdge } from './roadGraph';
import { roadType } from './roads';
import { CELL_METERS, type TerrainWorld } from './world';

/** Metres before this end over which the road narrows; 0 when it does not. */
export function taperMeters(world: TerrainWorld, edge: RoadEdge, nodeId: string): number {
  const { roads } = world;
  const arms = roads.edgesAtNode(nodeId);
  const next = arms.find((arm) => arm.id !== edge.id);
  if (!next || arms.length !== 2 || edge.structure || roads.junctions.has(nodeId)) return 0;
  const type = roadType(next.typeId);
  if (!type?.lanes || type.widthCells > 1 || (roadType(edge.typeId)?.widthCells ?? 1) < 2) return 0;
  const [one, two] = [edge, next].map((arm) => {
    const a = roads.nodes.get(arm.from)!;
    const b = roads.nodes.get(arm.to)!;
    return { ...endDirection(a, b, arm.curve ? { x: arm.curve.cx, z: arm.curve.cz } : null, arm.from === nodeId), run: Math.hypot(b.x - a.x, b.z - a.z) };
  });
  const { meters, straight, share } = roadsData.taper;
  return one.x * two.x + one.z * two.z > -straight ? 0 : Math.min(meters, one.run * share);
}

/** How much of the width is gone, 0 to 1, at `left` metres before the narrow end: the same gentle S a car drives. */
export function taperShare(meters: number, left: number): number {
  const t = meters > 0 ? Math.max(0, 1 - left / meters) : 0;
  return Math.min(1, t * t * (3 - 2 * t));
}

/** What a two-tile road loses on each side, and how far its middle moves over: half a tile. */
export const TAPER_SHIFT = CELL_METERS / 2;
