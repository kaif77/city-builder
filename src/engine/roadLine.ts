/**
 * Where a road's drawn line runs through each tile it claims. Traffic is planned tile by tile, but a
 * curved or slanted road is drawn as a smooth band over a staircase of tiles: a car that went from tile
 * centre to tile centre wobbled over the kerbs.
 */
import { centrePath, edgePath, type Pt } from './roadCurve';
import { roadType } from './roads';
import type { TerrainWorld } from './world';

const cache = new WeakMap<TerrainWorld, { version: number; points: Map<number, Pt> }>();

/** The point on the drawn road nearest this tile's centre, in tiles. */
export function roadLinePoint(world: TerrainWorld, cell: number): Pt {
  let entry = cache.get(world);
  if (!entry || entry.version !== world.roads.version) {
    entry = { version: world.roads.version, points: new Map() };
    cache.set(world, entry);
  }
  const known = entry.points.get(cell);
  if (known) return known;
  const at = world.cellFromIndex(cell);
  const point = nearest(world, cell, { x: at.x + 0.5, z: at.z + 0.5 });
  entry.points.set(cell, point);
  return point;
}

function nearest(world: TerrainWorld, cell: number, centre: Pt): Pt {
  const m = world.cellMeters;
  let best: { point: Pt; distance: number } | null = null;
  for (const id of world.roads.edgesAtCell(cell)) {
    const edge = world.roads.edges.get(id);
    const from = edge && world.roads.nodes.get(edge.from);
    const to = edge && world.roads.nodes.get(edge.to);
    if (!edge || !from || !to) continue;
    // Where roads meet, every route passes through the shared point.
    for (const node of [from, to]) {
      if (Math.floor(node.x / m) === Math.floor(centre.x) && Math.floor(node.z / m) === Math.floor(centre.z)) {
        return { x: node.x / m, z: node.z / m };
      }
    }
    // A straight road along the grid already runs through its tiles' centres (a wide one through both rows).
    if (!edge.curve && (from.x === to.x || from.z === to.z)) return centre;
    const middle = edge.curve ? { x: edge.curve.cx, z: edge.curve.cz } : null;
    const width = roadType(edge.typeId)?.widthCells ?? 1;
    const path = width > 1 ? edgePath(from, to, middle, width) : centrePath(from, to, middle);
    for (let i = 1; i < path.length; i += 1) {
      const a = path[i - 1];
      const dx = path[i].x - a.x;
      const dz = path[i].z - a.z;
      const lengthSq = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((centre.x * m - a.x) * dx + (centre.z * m - a.z) * dz) / lengthSq));
      const point = { x: (a.x + dx * t) / m, z: (a.z + dz * t) / m };
      const distance = Math.hypot(point.x - centre.x, point.z - centre.z);
      if (!best || distance < best.distance) best = { point, distance };
    }
  }
  return best?.point ?? centre;
}
