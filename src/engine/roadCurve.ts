/**
 * Road shapes as lines on the map (metres): straight lines and circle arcs, the cells they
 * claim, and their length. Pure geometry; it knows nothing about money or terrain.
 *
 * An arc is stored as three points: the edge's two nodes and one point ON the arc
 * (`RoadEdge.curve`, the "control point"). The circle through the three points is the road.
 */
import { CELL_METERS, type TileCoord } from './world';

export interface Pt {
  x: number;
  z: number;
}

export interface ArcInfo {
  cx: number;
  cz: number;
  radius: number;
  /** Angle of the first point seen from the centre (radians). */
  startAngle: number;
  /** Signed angle swept from the first to the last point, passing the middle point. */
  sweep: number;
  /** Length of the arc in metres. */
  length: number;
  /** Turn in degrees (0 to 360), the absolute sweep. */
  turnDegrees: number;
}

/** Arcs flatter than this radius are treated as straight (the three points are in a line). */
const STRAIGHT_RADIUS = 4000;
const TAU = Math.PI * 2;
const wrap = (angle: number) => ((angle % TAU) + TAU) % TAU;

/** The circle through three points, as the arc that starts at `a`, passes `m` and ends at `b`. null when they are in a line. */
export function arcThrough(a: Pt, m: Pt, b: Pt): ArcInfo | null {
  const d = 2 * (a.x * (m.z - b.z) + m.x * (b.z - a.z) + b.x * (a.z - m.z));
  if (Math.abs(d) < 1e-9) return null;
  const a2 = a.x * a.x + a.z * a.z;
  const m2 = m.x * m.x + m.z * m.z;
  const b2 = b.x * b.x + b.z * b.z;
  const cx = (a2 * (m.z - b.z) + m2 * (b.z - a.z) + b2 * (a.z - m.z)) / d;
  const cz = (a2 * (b.x - m.x) + m2 * (a.x - b.x) + b2 * (m.x - a.x)) / d;
  const radius = Math.hypot(a.x - cx, a.z - cz);
  if (!Number.isFinite(radius) || radius > STRAIGHT_RADIUS) return null;
  const startAngle = Math.atan2(a.z - cz, a.x - cx);
  const toMid = wrap(Math.atan2(m.z - cz, m.x - cx) - startAngle);
  const toEnd = wrap(Math.atan2(b.z - cz, b.x - cx) - startAngle);
  // Counter-clockwise when the middle point is reached before the end point.
  const sweep = toMid < toEnd ? toEnd : toEnd - TAU;
  return { cx, cz, radius, startAngle, sweep, length: Math.abs(sweep) * radius, turnDegrees: (Math.abs(sweep) * 180) / Math.PI };
}

/** Put the lower end first, so a road drawn in either direction gives exactly the same points. */
function canonical(a: Pt, b: Pt): [Pt, Pt, boolean] {
  return b.x < a.x || (b.x === a.x && b.z < a.z) ? [b, a, true] : [a, b, false];
}

/** Points along the centre line, from the lower end to the higher end. `step` is the spacing for arcs. */
export function centrePath(a: Pt, b: Pt, mid: Pt | null, step = 3): Pt[] {
  const [p, q] = canonical(a, b);
  const arc = mid ? arcThrough(p, mid, q) : null;
  if (!arc) return [p, q];
  const count = Math.max(2, Math.ceil(arc.length / step));
  const points: Pt[] = [p];
  for (let i = 1; i < count; i += 1) {
    const angle = arc.startAngle + (arc.sweep * i) / count;
    points.push({ x: arc.cx + Math.cos(angle) * arc.radius, z: arc.cz + Math.sin(angle) * arc.radius });
  }
  points.push(q);
  return points;
}

export function pathLength(points: Pt[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) total += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
  return total;
}

/** Left-hand unit normal of the path at each point (left of the direction low end to high end). */
function leftNormals(points: Pt[]): Pt[] {
  return points.map((_, i) => {
    const before = points[Math.max(0, i - 1)];
    const after = points[Math.min(points.length - 1, i + 1)];
    const dx = after.x - before.x;
    const dz = after.z - before.z;
    const length = Math.hypot(dx, dz) || 1;
    return { x: -dz / length, z: dx / length };
  });
}

/**
 * The line a road is drawn along and claims cells around. A narrow road follows its centre
 * line; a wide road sits half a cell to the left of it (looking from the lower end), so
 * two cells fit exactly. Same points whichever way the road was drawn.
 */
export function edgePath(a: Pt, b: Pt, mid: Pt | null, widthCells: number, step = 3): Pt[] {
  const centre = centrePath(a, b, mid, step);
  if (widthCells < 2) return centre;
  const offset = ((widthCells - 1) * CELL_METERS) / 2;
  const normals = leftNormals(centre);
  return centre.map((point, i) => ({ x: point.x + normals[i].x * offset, z: point.z + normals[i].z * offset }));
}

function distanceToSegment(px: number, pz: number, a: Pt, b: Pt): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / lengthSq));
  return Math.hypot(px - (a.x + dx * t), pz - (a.z + dz * t));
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
  let maxX = dx === 0 ? Infinity : (stepX > 0 ? (cx + 1) * CELL_METERS - ax : ax - cx * CELL_METERS) / Math.abs(dx);
  let maxZ = dz === 0 ? Infinity : (stepZ > 0 ? (cz + 1) * CELL_METERS - az : az - cz * CELL_METERS) / Math.abs(dz);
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
 * Every cell a road claims. The thin walk along its line always counts (so the road is one
 * connected band); a wide road also claims every cell whose centre lies under its drawn
 * ribbon (within half its width of the line), so nothing can stand under the visible road.
 */
export function shapeCells(size: number, a: Pt, b: Pt, mid: Pt | null, widthCells: number): { cells: TileCoord[]; outside: boolean } {
  const path = edgePath(a, b, mid, widthCells);
  const all = new Map<string, TileCoord>();
  for (let i = 1; i < path.length; i += 1) {
    for (const cell of lineCells(path[i - 1].x, path[i - 1].z, path[i].x, path[i].z)) all.set(`${cell.x},${cell.z}`, cell);
  }
  if (widthCells >= 2) {
    const half = (widthCells * CELL_METERS) / 2 - 0.01;
    // Cut long straight stretches into short ones so each only looks at the few cells near it.
    const pieces: Pt[] = [path[0]];
    for (let i = 1; i < path.length; i += 1) {
      const from = path[i - 1];
      const to = path[i];
      const parts = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / CELL_METERS));
      for (let k = 1; k <= parts; k += 1) pieces.push({ x: from.x + ((to.x - from.x) * k) / parts, z: from.z + ((to.z - from.z) * k) / parts });
    }
    for (let i = 1; i < pieces.length; i += 1) {
      const from = pieces[i - 1];
      const to = pieces[i];
      const x0 = Math.floor((Math.min(from.x, to.x) - half) / CELL_METERS);
      const x1 = Math.floor((Math.max(from.x, to.x) + half) / CELL_METERS);
      const z0 = Math.floor((Math.min(from.z, to.z) - half) / CELL_METERS);
      const z1 = Math.floor((Math.max(from.z, to.z) + half) / CELL_METERS);
      for (let cz = z0; cz <= z1; cz += 1) {
        for (let cx = x0; cx <= x1; cx += 1) {
          if (distanceToSegment(cx * CELL_METERS + CELL_METERS / 2, cz * CELL_METERS + CELL_METERS / 2, from, to) < half) {
            all.set(`${cx},${cz}`, { x: cx, z: cz });
          }
        }
      }
    }
  }
  let outside = false;
  const cells: TileCoord[] = [];
  for (const cell of all.values()) {
    if (cell.x < 0 || cell.z < 0 || cell.x >= size || cell.z >= size) outside = true;
    else cells.push(cell);
  }
  cells.sort((p, q) => p.z - q.z || p.x - q.x);
  return { cells, outside };
}

/** Unit direction of an edge at its first or last end, pointing away from the edge (for joins). */
export function endDirection(a: Pt, b: Pt, mid: Pt | null, atFrom: boolean): Pt {
  const path = centrePath(a, b, mid);
  // The path runs low end to high end; find which of its ends is `a` (the edge's from node).
  const lowIsFrom = !(b.x < a.x || (b.x === a.x && b.z < a.z));
  const useStart = atFrom === lowIsFrom;
  const p = useStart ? path[0] : path[path.length - 1];
  const q = useStart ? path[1] : path[path.length - 2];
  const length = Math.hypot(q.x - p.x, q.z - p.z) || 1;
  return { x: (q.x - p.x) / length, z: (q.z - p.z) / length };
}
