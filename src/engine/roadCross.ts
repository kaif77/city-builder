/**
 * Where two road lines meet. A road line is a straight stretch or a circle arc (`roadCurve.ts`), so
 * every meeting point can be worked out exactly. Pure geometry: it knows nothing about money, terrain
 * or the graph. `t` is always the share of the line's own length, 0 at `a` and 1 at `b`.
 */
import { arcThrough, type ArcInfo, type Pt } from './roadCurve';

export interface RoadLine {
  a: Pt;
  b: Pt;
  /** A point ON the arc, or null for a straight stretch. */
  mid: Pt | null;
}

export interface LineCut {
  at: Pt;
  /** Share along the first line. */
  t: number;
  /** Share along the second line. */
  u: number;
}

const TAU = Math.PI * 2;
/** A meeting this close to a line's end (metres) is that end, not a crossing. */
const END_METERS = 0.05;

const arcOf = (line: RoadLine): ArcInfo | null => (line.mid ? arcThrough(line.a, line.mid, line.b) : null);

export function lineLength(line: RoadLine): number {
  return arcOf(line)?.length ?? Math.hypot(line.b.x - line.a.x, line.b.z - line.a.z);
}

function pointOn(line: RoadLine, arc: ArcInfo | null, t: number): Pt {
  if (t <= 0) return { x: line.a.x, z: line.a.z };
  if (t >= 1) return { x: line.b.x, z: line.b.z };
  if (!arc) return { x: line.a.x + (line.b.x - line.a.x) * t, z: line.a.z + (line.b.z - line.a.z) * t };
  const angle = arc.startAngle + arc.sweep * t;
  return { x: arc.cx + Math.cos(angle) * arc.radius, z: arc.cz + Math.sin(angle) * arc.radius };
}

/** The point a share `t` of the way along the line. */
export function pointAlong(line: RoadLine, t: number): Pt {
  return pointOn(line, arcOf(line), t);
}

/** Share of the arc's sweep at which `angle` sits; outside 0..1 when the arc does not reach it. */
function arcShare(arc: ArcInfo, angle: number): number {
  const turn = (((angle - arc.startAngle) * Math.sign(arc.sweep)) % TAU + TAU) % TAU;
  return turn / Math.abs(arc.sweep);
}

/** The nearest point of the line to `point`. */
export function nearestOnLine(line: RoadLine, point: Pt): { t: number; x: number; z: number; distance: number } {
  const arc = arcOf(line);
  let t: number;
  if (arc) {
    t = arcShare(arc, Math.atan2(point.z - arc.cz, point.x - arc.cx));
    if (t > 1) {
      const toA = Math.hypot(point.x - line.a.x, point.z - line.a.z);
      const toB = Math.hypot(point.x - line.b.x, point.z - line.b.z);
      t = toA <= toB ? 0 : 1;
    }
  } else {
    const dx = line.b.x - line.a.x;
    const dz = line.b.z - line.a.z;
    const lengthSq = dx * dx + dz * dz;
    t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((point.x - line.a.x) * dx + (point.z - line.a.z) * dz) / lengthSq));
  }
  const at = pointOn(line, arc, t);
  return { t, x: at.x, z: at.z, distance: Math.hypot(point.x - at.x, point.z - at.z) };
}

/** Unit direction of travel (from `a` towards `b`) a share `t` of the way along. */
export function directionAlong(line: RoadLine, t: number): Pt {
  const arc = arcOf(line);
  if (!arc) {
    const length = Math.hypot(line.b.x - line.a.x, line.b.z - line.a.z) || 1;
    return { x: (line.b.x - line.a.x) / length, z: (line.b.z - line.a.z) / length };
  }
  const angle = arc.startAngle + arc.sweep * Math.max(0, Math.min(1, t));
  const sign = Math.sign(arc.sweep);
  return { x: -Math.sin(angle) * sign, z: Math.cos(angle) * sign };
}

/** The middle point of the stretch between two shares, or null when the line is straight. */
export function stretchMid(line: RoadLine, from: number, to: number): Pt | null {
  const arc = arcOf(line);
  return arc ? pointOn(line, arc, (from + to) / 2) : null;
}

/** Where an endless straight line through `a` and `b` meets a circle. */
function lineCircle(a: Pt, b: Pt, circle: ArcInfo): Pt[] {
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  if (length < 1e-9) return [];
  const ux = (b.x - a.x) / length;
  const uz = (b.z - a.z) / length;
  const along = (circle.cx - a.x) * ux + (circle.cz - a.z) * uz;
  const foot = { x: a.x + ux * along, z: a.z + uz * along };
  const half = circle.radius * circle.radius - (foot.x - circle.cx) ** 2 - (foot.z - circle.cz) ** 2;
  if (half <= 0) return [];
  const reach = Math.sqrt(half);
  return [-reach, reach].map((d) => ({ x: foot.x + ux * d, z: foot.z + uz * d }));
}

function circleCircle(p: ArcInfo, q: ArcInfo): Pt[] {
  const dx = q.cx - p.cx;
  const dz = q.cz - p.cz;
  const gap = Math.hypot(dx, dz);
  if (gap < 1e-6) return [];
  const along = (gap * gap + p.radius * p.radius - q.radius * q.radius) / (2 * gap);
  const half = p.radius * p.radius - along * along;
  if (half <= 0) return [];
  const reach = Math.sqrt(half);
  const foot = { x: p.cx + (dx / gap) * along, z: p.cz + (dz / gap) * along };
  return [-reach, reach].map((d) => ({ x: foot.x - (dz / gap) * d, z: foot.z + (dx / gap) * d }));
}

/** Every place two lines cross, inside both of them, in order along the first. A shared end is not a crossing. */
export function lineCuts(first: RoadLine, second: RoadLine): LineCut[] {
  const p = arcOf(first);
  const q = arcOf(second);
  let points: Pt[];
  if (p && q) points = circleCircle(p, q);
  else if (p) points = lineCircle(second.a, second.b, p);
  else if (q) points = lineCircle(first.a, first.b, q);
  else {
    const rx = first.b.x - first.a.x;
    const rz = first.b.z - first.a.z;
    const sx = second.b.x - second.a.x;
    const sz = second.b.z - second.a.z;
    const denom = rx * sz - rz * sx;
    if (Math.abs(denom) < 1e-9) return [];
    const t = ((second.a.x - first.a.x) * sz - (second.a.z - first.a.z) * sx) / denom;
    points = [{ x: first.a.x + rx * t, z: first.a.z + rz * t }];
  }
  const cuts: LineCut[] = [];
  for (const at of points) {
    const onFirst = nearestOnLine(first, at);
    const onSecond = nearestOnLine(second, at);
    if (onFirst.distance > 1e-3 || onSecond.distance > 1e-3) continue;
    const atEnd = [first.a, first.b, second.a, second.b].some((end) => Math.hypot(end.x - at.x, end.z - at.z) < END_METERS);
    if (!atEnd) cuts.push({ at, t: onFirst.t, u: onSecond.t });
  }
  return cuts.sort((a, b) => a.t - b.t);
}
