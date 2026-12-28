/**
 * Merging crossings (owner decision 2026-12-27). A drag that would cross a road too close to a junction,
 * or at too flat an angle, is bent so that it goes through ONE junction the rules allow. This module only
 * works out the bent route. It never decides whether the road may be built: `roads.ts` plans the route
 * with the normal rules (arm angle, spacing, arm count, minimum radius, blockers), which stay as approved.
 */
import roadsData from '../data/roads.json';
import { JUNCTION_RULES, angleBetween, armDirection, isJunctionNode } from './junctions';
import type { Pt } from './roadCurve';
import { directionAlong, lineCuts, lineLength, nearestOnLine, pointAlong, stretchMid, type RoadLine } from './roadCross';
import type { RoadEdge, RoadNode } from './roadGraph';
import { CELL_METERS, type TerrainWorld } from './world';

const MERGE_RULES = roadsData.merge;
/** Two meeting points this close (metres) are one. */
const SAME_POINT_METERS = 2;
/** A stretch shorter than this (metres) is not worth building on its own. */
const SCRAP_METERS = 3;
/** A drawn curve is cut into straights about this long (metres) when its own arcs leave no room to bend. */
const CHORD_METERS = 16;
/** Turns smaller than this need no bend; one bigger than the second number may not touch an arc unrounded. */
const STRAIGHT_DEG = 2;
const ARC_KINK_DEG = 35;

/** Where the bent route has to go through: a road point that is there already, or a new cut in a road. */
export interface MergeTarget {
  at: Pt;
  nodeId: string | null;
}

export interface MergePiece {
  line: RoadLine;
  /** The junction this piece ends on, or null for a plain joint. */
  target: MergeTarget | null;
}

export interface MergeRoute {
  /** Set when the drag's own first point moved onto a junction, or joins a road there. */
  start: MergeTarget | null;
  pieces: MergePiece[];
}

export interface MergeInput {
  /** The drag as drawn, stretch after stretch. */
  lines: RoadLine[];
  /** Roads near the drag. */
  edges: RoadEdge[];
  /** What the drag's two ends snapped to (null = open ground). */
  start: MergeTarget | null;
  end: MergeTarget | null;
  widthMeters: number;
  widthOf: (edge: RoadEdge) => number;
  minRadiusMeters: number;
}

interface Road {
  edge: RoadEdge;
  line: RoadLine;
}

/** One place the drag meets a road; `from`..`to` is the part of the drag it stands for (metres along it). */
interface Stop extends MergeTarget {
  from: number;
  to: number;
  road: Road | null;
  bend: boolean;
}

const gap = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.z - b.z);
const unit = (from: Pt, to: Pt): Pt => {
  const length = gap(from, to) || 1;
  return { x: (to.x - from.x) / length, z: (to.z - from.z) / length };
};
const turned = (v: Pt, degrees: number): Pt => {
  const angle = (degrees * Math.PI) / 180;
  return { x: v.x * Math.cos(angle) - v.z * Math.sin(angle), z: v.x * Math.sin(angle) + v.z * Math.cos(angle) };
};

/** The whole drag as one track, addressed by metres from its start. */
class Track {
  readonly length: number;
  private readonly parts: Array<{ line: RoadLine; from: number; length: number }> = [];

  constructor(lines: RoadLine[]) {
    let from = 0;
    for (const line of lines) {
      const length = lineLength(line);
      if (length <= 0) continue;
      this.parts.push({ line, from, length });
      from += length;
    }
    this.length = from;
  }

  private partAt(s: number) {
    return this.parts.find((part) => s <= part.from + part.length) ?? this.parts[this.parts.length - 1];
  }

  at(s: number): Pt {
    const part = this.partAt(s);
    return pointAlong(part.line, (s - part.from) / part.length);
  }

  heading(s: number): Pt {
    const part = this.partAt(s);
    return directionAlong(part.line, (s - part.from) / part.length);
  }

  cuts(other: RoadLine): Array<{ s: number; at: Pt }> {
    const inside = this.parts.flatMap(({ line, from, length }) => lineCuts(line, other).map((cut) => ({ s: from + cut.t * length, at: cut.at })));
    // A joint of the drag that lies on the road is a crossing too, though it is inside neither stretch.
    const joints = this.parts.slice(1).filter(({ line }) => nearestOnLine(other, line.a).distance < 0.1).map(({ line, from }) => ({ s: from, at: line.a }));
    return [...inside, ...joints];
  }

  nearest(point: Pt): { s: number; distance: number } {
    let best = { s: 0, distance: Infinity };
    for (const { line, from, length } of this.parts) {
      const hit = nearestOnLine(line, point);
      if (hit.distance < best.distance) best = { s: from + hit.t * length, distance: hit.distance };
    }
    return best;
  }

  /** The drag between two of its points, as lines. */
  between(from: number, to: number): RoadLine[] {
    const out: RoadLine[] = [];
    for (const part of this.parts) {
      const a = Math.max(0, (from - part.from) / part.length);
      const b = Math.min(1, (to - part.from) / part.length);
      if ((b - a) * part.length < 0.5) continue;
      out.push({ a: pointAlong(part.line, a), b: pointAlong(part.line, b), mid: stretchMid(part.line, a, b) });
    }
    return out;
  }
}

/** The directions roads leave a stop in. */
function armsAt(world: TerrainWorld, stop: Stop): Pt[] {
  const node = stop.nodeId ? world.roads.nodes.get(stop.nodeId) : undefined;
  if (node) {
    return world.roads.edgesAtNode(node.id).map((edge) => armDirection(world, node, edge, true)).filter((dir): dir is Pt => dir !== null);
  }
  if (!stop.road) return [];
  const along = directionAlong(stop.road.line, nearestOnLine(stop.road.line, stop.at).t);
  return [along, { x: -along.x, z: -along.z }];
}

const tooFlat = (direction: Pt, arms: Pt[]): boolean => arms.some((arm) => angleBetween(direction, arm) < JUNCTION_RULES.minArmAngleDeg);

/** Every place the drag meets a road, in the order it meets them. */
function meetings(world: TerrainWorld, track: Track, roads: Road[], input: MergeInput): Stop[] {
  const stops: Stop[] = [];
  const nodes = new Map<string, RoadNode>();
  for (const { edge } of roads) for (const id of [edge.from, edge.to]) nodes.set(id, world.roads.nodes.get(id) as RoadNode);
  const roadAt = (at: Pt): Road | null => roads.find((road) => nearestOnLine(road.line, at).distance < 0.5) ?? null;
  const stopAt = (target: MergeTarget, s: number): Stop => ({ ...target, from: s, to: s, road: roadAt(target.at), bend: false });

  if (input.start) stops.push(stopAt(input.start, 0));
  if (input.end) stops.push(stopAt(input.end, track.length));
  const fresh = (at: Pt, s: number) => !stops.some((stop) => gap(stop.at, at) < SAME_POINT_METERS && Math.abs(stop.from - s) < CELL_METERS * 2);
  for (const node of nodes.values()) {
    const hit = track.nearest(node);
    if (hit.distance <= SAME_POINT_METERS && hit.s > 0 && hit.s < track.length && fresh(node, hit.s)) stops.push(stopAt({ at: { x: node.x, z: node.z }, nodeId: node.id }, hit.s));
  }
  for (const road of roads) {
    for (const cut of track.cuts(road.line)) {
      const end = [road.edge.from, road.edge.to].map((id) => nodes.get(id) as RoadNode).find((node) => gap(node, cut.at) <= SAME_POINT_METERS);
      const at = end ? { x: end.x, z: end.z } : cut.at;
      if (fresh(at, cut.s)) stops.push({ at, nodeId: end?.id ?? null, from: cut.s, to: cut.s, road, bend: false });
    }
  }
  return stops.sort((a, b) => a.from - b.from);
}

/** The road point two roads share, when it is close enough to both meeting points to stand for them. */
function sharedNode(world: TerrainWorld, a: Stop, b: Stop): RoadNode | null {
  if (!a.road || !b.road) return null;
  for (const id of [a.road.edge.from, a.road.edge.to]) {
    const node = world.roads.nodes.get(id);
    if (node && (id === b.road.edge.from || id === b.road.edge.to) && gap(node, a.at) < JUNCTION_RULES.minSpacingMeters && gap(node, b.at) < JUNCTION_RULES.minSpacingMeters) return node;
  }
  return null;
}

/** Move the meetings that sit too close to a junction onto it, and join the ones that end up in one place. */
function gather(world: TerrainWorld, found: Stop[], roads: Road[], absorb: boolean): Stop[] {
  const junctions = new Map<string, RoadNode>();
  for (const { edge } of roads) {
    for (const id of [edge.from, edge.to]) if (isJunctionNode(world, id)) junctions.set(id, world.roads.nodes.get(id) as RoadNode);
  }
  const moved = found.map((stop): Stop => {
    if (stop.nodeId && isJunctionNode(world, stop.nodeId)) return stop;
    const near = [...junctions.values()]
      .filter((node) => gap(node, stop.at) < JUNCTION_RULES.minSpacingMeters)
      .sort((a, b) => gap(a, stop.at) - gap(b, stop.at))[0];
    return near ? { ...stop, at: { x: near.x, z: near.z }, nodeId: near.id, bend: true } : stop;
  });
  const out: Stop[] = [];
  for (const stop of moved) {
    const last = out[out.length - 1];
    if (!last) {
      out.push(stop);
      continue;
    }
    const same = last.nodeId !== null && last.nodeId === stop.nodeId;
    // A second crossing a little further on, of a road that runs into the junction the drag now goes
    // through, would cut a sliver of land off between them: the junction stands for that one too.
    const onArm = (one: Stop, other: Stop) =>
      absorb && one.bend && one.nodeId !== null && !other.nodeId && other.road !== null &&
      (other.road.edge.from === one.nodeId || other.road.edge.to === one.nodeId) && gap(one.at, other.at) <= MERGE_RULES.absorbMeters;
    if (same || onArm(last, stop)) {
      out[out.length - 1] = { ...last, to: stop.to, bend: last.bend || stop.bend };
    } else if (onArm(stop, last)) {
      out[out.length - 1] = { ...stop, from: last.from };
    } else {
      const shared = gap(last.at, stop.at) < JUNCTION_RULES.minSpacingMeters ? sharedNode(world, last, stop) : null;
      if (shared) out[out.length - 1] = { ...last, at: { x: shared.x, z: shared.z }, nodeId: shared.id, to: stop.to, bend: true };
      else out.push(stop);
    }
  }
  return out;
}

interface Approach {
  /** Where the route leaves the drag as drawn (metres along it). */
  s: number;
  /** The corner that makes the last stretch steep enough, when it needs one. */
  corner: Pt | null;
  /** The way the road leaves the junction. */
  direction: Pt;
}

/** How the route runs between the drag and one side of a stop, or null when there is no room. */
function approach(track: Track, stop: Stop, arms: Pt[], near: Road[], limit: number, back: boolean, clear: number, angle: number): Approach | null {
  const step = back ? -2 : 2;
  const roadGap = (point: Pt) => Math.min(Infinity, ...near.map((road) => nearestOnLine(road.line, point).distance));
  let s = back ? stop.from : stop.to;
  while ((back ? s > limit : s < limit) && (roadGap(track.at(s)) < clear || gap(track.at(s), stop.at) < clear)) s = back ? Math.max(limit, s + step) : Math.min(limit, s + step);
  const point = track.at(s);
  const straight = unit(stop.at, point);
  if (gap(point, stop.at) < roadsData.minLengthMeters) return null;
  if (!tooFlat(straight, arms)) return { s, corner: null, direction: straight };
  const arm = [...arms].sort((a, b) => angleBetween(a, straight) - angleBetween(b, straight))[0];
  const side = Math.sign(arm.x * straight.z - arm.z * straight.x);
  const offset = Math.min(clear, roadGap(point));
  // Closer than this the drag lies on the road itself: there is no side to turn off to.
  if (side === 0 || offset < CELL_METERS / 2) return null;
  const direction = turned(arm, side * angle);
  if (tooFlat(direction, arms)) return null;
  const reach = offset / Math.sin((angle * Math.PI) / 180);
  return { s, corner: { x: stop.at.x + direction.x * reach, z: stop.at.z + direction.z * reach }, direction };
}

/** Round the corners the bent route has between straight stretches; null when one is too tight for this road. */
function rounded(pieces: MergePiece[], minRadius: number): MergePiece[] | null {
  const out: MergePiece[] = [];
  let current = pieces[0];
  for (let i = 1; i < pieces.length; i += 1) {
    const next = pieces[i];
    const before = directionAlong(current.line, 1);
    const after = directionAlong(next.line, 0);
    const turn = angleBetween(before, after);
    if (current.target || turn < STRAIGHT_DEG) {
      out.push(current);
      current = next;
      continue;
    }
    if (current.line.mid || next.line.mid) {
      if (turn > ARC_KINK_DEG) return null;
      out.push(current);
      current = next;
      continue;
    }
    const half = Math.tan((turn * Math.PI) / 360);
    const room = Math.min(gap(current.line.a, current.line.b) - 2, (gap(next.line.a, next.line.b) - 2) / (next.target ? 1 : 2));
    const radius = Math.min(Math.max(minRadius, MERGE_RULES.roundMeters), room / half);
    if (radius < minRadius) return null;
    const cut = radius * half;
    const corner = current.line.b;
    const from = { x: corner.x - before.x * cut, z: corner.z - before.z * cut };
    const to = { x: corner.x + after.x * cut, z: corner.z + after.z * cut };
    // The middle of the bend lies on the line from the corner to the circle's centre.
    const inward = unit(corner, { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 });
    const depth = Math.hypot(radius, cut) - radius;
    const mid = { x: corner.x + inward.x * depth, z: corner.z + inward.z * depth };
    out.push({ line: { ...current.line, b: from }, target: null }, { line: { a: from, b: to, mid }, target: null });
    current = { ...next, line: { ...next.line, a: to } };
  }
  out.push(current);
  return out;
}

/** The road from one junction to the next, when the drag keeps beside it all the way: the route then runs along it. */
function roadAlong(track: Track, stop: Stop, next: Stop, roads: Road[]): RoadLine | null {
  if (!stop.nodeId || !next.nodeId) return null;
  const road = roads.find(({ edge }) => (edge.from === stop.nodeId && edge.to === next.nodeId) || (edge.to === stop.nodeId && edge.from === next.nodeId));
  if (!road) return null;
  for (let s = stop.from; s <= next.to; s += CELL_METERS) {
    if (nearestOnLine(road.line, track.at(s)).distance >= JUNCTION_RULES.minSpacingMeters) return null;
  }
  return { a: stop.at, b: next.at, mid: road.line.mid };
}

/** Joints of the drag that lie on a road it crosses join that road, and scraps too short to build are taken up. */
function tidy(pieces: MergePiece[], stops: Stop[]): MergePiece[] {
  const plain = stops.filter((stop) => !stop.bend);
  const out: MergePiece[] = [];
  let from: Pt | null = null;
  pieces.forEach((piece, index) => {
    const { a, b, mid } = piece.line;
    const line = from ? { a: from, b, mid: mid && { x: mid.x + (from.x - a.x) / 2, z: mid.z + (from.z - a.z) / 2 } } : piece.line;
    from = null;
    const stop = piece.target || index === pieces.length - 1 ? undefined : plain.find((one) => gap(one.at, line.b) <= CELL_METERS / 2);
    const target = piece.target ?? (stop ? { at: stop.at, nodeId: stop.nodeId } : null);
    const last = out[out.length - 1];
    if (lineLength(line) >= SCRAP_METERS) out.push({ line, target });
    else if (last && !last.target) {
      const end = last.line.mid;
      out[out.length - 1] = { line: { ...last.line, b: line.b, mid: end && { x: end.x + (line.b.x - last.line.b.x) / 2, z: end.z + (line.b.z - last.line.b.z) / 2 } }, target };
    }
    else from = line.a;
  });
  return out;
}

function routeFor(world: TerrainWorld, track: Track, roads: Road[], stops: Stop[], input: MergeInput, clearCells: number, angle: number): MergeRoute | null {
  const pieces: MergePiece[] = [];
  const add = (lines: RoadLine[]) => lines.forEach((line) => pieces.push({ line, target: null }));
  const straight = (a: Pt, b: Pt, target: MergeTarget | null = null, mid: Pt | null = null) => pieces.push({ line: { a, b, mid }, target });
  let cursor = 0;
  let start: MergeTarget | null = input.start;
  let along: RoadLine | null = null;
  for (let i = 0; i < stops.length; i += 1) {
    const stop = stops[i];
    if (!stop.bend) continue;
    const target: MergeTarget = { at: stop.at, nodeId: stop.nodeId };
    const arms = armsAt(world, stop);
    const near = stop.nodeId ? roads.filter(({ edge }) => edge.from === stop.nodeId || edge.to === stop.nodeId) : roads.filter((road) => road === stop.road);
    const clear = Math.max(...near.map(({ edge }) => (input.widthMeters + input.widthOf(edge)) / 2)) * clearCells;
    const before = i > 0 ? (stops[i - 1].to + stop.from) / 2 : 0;
    const after = i < stops.length - 1 ? (stop.to + stops[i + 1].from) / 2 : track.length;
    let arriving: Pt | null = null;
    if (along) straight(along.a, along.b, target, along.mid);
    else if (stop.from > 0) {
      const way = approach(track, stop, arms, near, before, true, clear, angle);
      if (!way) return null;
      arriving = way.direction;
      add(track.between(cursor, way.s));
      if (way.corner) straight(track.at(way.s), way.corner);
      straight(way.corner ?? track.at(way.s), stop.at, target);
    } else start = target;
    cursor = track.length;
    along = stops[i + 1]?.bend ? roadAlong(track, stop, stops[i + 1], roads) : null;
    if (along) continue;
    if (stop.to < track.length) {
      const way = approach(track, stop, arms, near, after, false, clear, angle);
      if (!way || (arriving && tooFlat(way.direction, [arriving]))) return null;
      straight(stop.at, way.corner ?? track.at(way.s));
      if (way.corner) straight(way.corner, track.at(way.s));
      cursor = way.s;
    }
  }
  add(track.between(cursor, track.length));
  const kept = tidy(pieces, stops);
  if (kept.length === 0) return null;
  const smooth = rounded(kept, input.minRadiusMeters * 1.02);
  return smooth && { start, pieces: smooth };
}

/** The same drag drawn with short straights instead of arcs, so that every corner of it can be rounded anew. */
const inChords = (lines: RoadLine[]): RoadLine[] =>
  lines.flatMap((line) => {
    if (!line.mid) return [line];
    const count = Math.max(1, Math.round(lineLength(line) / CHORD_METERS));
    return Array.from({ length: count }, (_, i) => ({ a: pointAlong(line, i / count), b: pointAlong(line, (i + 1) / count), mid: null }));
  });

/**
 * The routes worth trying for this drag, best first; none when no crossing of it is too close or too flat.
 * Each one bends the drag as little as its numbers allow, so the first that passes the rules is the one
 * built. They are worked out one at a time: most drags are done with the first.
 */
export function* mergeRoutes(world: TerrainWorld, input: MergeInput): Generator<MergeRoute> {
  const roads: Road[] = [];
  for (const edge of input.edges) {
    const a = world.roads.nodes.get(edge.from);
    const b = world.roads.nodes.get(edge.to);
    if (a && b && !edge.structure) roads.push({ edge, line: { a, b, mid: edge.curve ? { x: edge.curve.cx, z: edge.curve.cz } : null } });
  }
  const shapes = input.lines.some((line) => line.mid) ? [input.lines, inChords(input.lines)] : [input.lines];
  for (const lines of shapes) {
    const track = new Track(lines);
    if (track.length < roadsData.minLengthMeters) return;
    const found = meetings(world, track, roads, input);
    for (const absorb of [true, false]) {
      const stops = gather(world, found, roads, absorb).map((stop) => {
        const arms = armsAt(world, stop);
        const heading = track.heading(stop.from);
        const flat = (stop.from > 0 && tooFlat({ x: -heading.x, z: -heading.z }, arms)) || (stop.to < track.length && tooFlat(track.heading(stop.to), arms));
        return flat ? { ...stop, bend: true } : stop;
      });
      // A drag that starts or ends on a road's end right beside a shared junction follows that road to it.
      const last = stops.length - 1;
      for (const [end, next] of [[0, 1], [last, last - 1]]) {
        if (!stops[next]?.bend || stops[end].bend) continue;
        const [first, second] = end < next ? [stops[end], stops[next]] : [stops[next], stops[end]];
        if (gap(first.at, second.at) <= MERGE_RULES.absorbMeters && roadAlong(track, first, second, roads)) stops[end].bend = true;
      }
      // Nothing to bend: a drawn curve still gains from having its joints put right on the crossings.
      if (!stops.some((stop) => stop.bend)) {
        const route = lines.length > 1 ? routeFor(world, track, roads, stops, input, 1, MERGE_RULES.anglesDeg[0]) : null;
        if (route) yield route;
        return;
      }
      for (const angle of MERGE_RULES.anglesDeg) {
        for (const clearCells of MERGE_RULES.clearWidths) {
          const route = routeFor(world, track, roads, stops, input, clearCells, angle);
          if (route) yield route;
        }
      }
    }
  }
}
