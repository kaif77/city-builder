/**
 * The lanes the visible cars drive in, built from the road graph (owner request 2026-12-28).
 *
 * Plain words:
 * - A **link** is one direction of one road between two junctions, with its lanes and where cars stop.
 * - A **connector** is the path across a junction from one lane to another: a gentle curve, or a way
 *   round the ring at a roundabout.
 * - Right-hand traffic: lane 0 is the one nearest the kerb.
 *
 * This is a picture of the traffic. The rules (commute, money, noise) stay in `traffic.ts`, tile by tile.
 */
import junctionsData from '../data/junctions.json';
import { junctionArms } from './junctionArms';
import { ROAD_LANE_LOOK } from './laneLook';
import { edgePath, type Pt } from './roadCurve';
import { taperMeters } from './roadTaper';
import { roadType } from './roads';
import { NEIGHBOURS, NO_CARS, TRAFFIC_RULES, speedKph } from './roadWalk';
import { controlsOf, type ControlType } from './trafficControl';
import type { TerrainWorld } from './world';

const DRIVE = TRAFFIC_RULES.vehicles.driving;
const RANK = junctionsData.rank as string[];

export interface NetNode {
  id: string;
  x: number;
  z: number;
  /** Links that end here, and links that start here. */
  inward: Link[];
  outward: Link[];
  arms: number;
  /** Outer radius and driving radius of a roundabout, or null. */
  ring: { radius: number; drive: number } | null;
}

export interface Link {
  id: string;
  edgeId: string;
  from: NetNode;
  to: NetNode;
  typeId: string;
  /** Against a one-way road: only a bus with no other way uses it. */
  wrongWay: boolean;
  /** Wrecked by a disaster: nobody drives in. */
  closed: boolean;
  cells: number[];
  /** The middle of the drawn road, in the direction of travel (metres). */
  points: Pt[];
  along: number[];
  /** Right-hand unit normal at each point. */
  right: Pt[];
  length: number;
  /** Where cars come out of the junction behind, and where they stop for the one ahead. */
  start: number;
  end: number;
  /** Metres to the right of the middle, kerb lane first. */
  lanes: number[];
  /** Metres a second at free flow. */
  speed: number;
  twin: Link | null;
  /** The control standing on this arm at the junction ahead. */
  control: ControlType | null;
  /** Which half of the cycle a signalled arm is green in. */
  phase: 0 | 1;
  /** This road ranks below another road at the junction ahead, so it gives way. */
  minor: boolean;
}

export interface Connector {
  key: string;
  node: NetNode;
  from: Link;
  fromLane: number;
  to: Link;
  toLane: number;
  points: Pt[];
  along: number[];
  length: number;
  /** Turn in radians: right is positive. */
  turn: number;
  speed: number;
  /** On a roundabout: the angles it joins and leaves the ring at, and where on the path that is. */
  ring: { join: number; sweep: number; joinAt: number; leaveAt: number } | null;
}

export interface LaneNet {
  key: string;
  nodes: Map<string, NetNode>;
  links: Map<string, Link>;
  byCell: Map<number, Link[]>;
  /** All the lanes together, in metres: how much room there is for cars. */
  laneMeters: number;
  connectors: Map<string, Connector>;
  conflicts: Map<string, number>;
}

const cache = new WeakMap<TerrainWorld, LaneNet>();

export function laneNetKey(world: TerrainWorld): string {
  return [world.roads.version, world.roadCells.size, world.wreckedCells.size, world.trafficControlVersion ?? 0].join('|');
}

/** Each lane's distance to the right of the road's middle, kerb lane first, between the painted lines. */
export function laneOffsets(typeId: string): number[] {
  const type = roadType(typeId);
  if (!type || type.lanes <= 0) return [];
  const look = ROAD_LANE_LOOK;
  const half = (type.widthCells * look.cell) / 2;
  const marks = type.icon.marks;
  const kerbSide = half - look.edgeInset - (marks.includes('sidewalk') ? look.walk : 0) - (marks.includes('bays') ? look.bay : 0);
  const inner = marks.includes('median') ? look.median / 2 : 0;
  const width = (half * 2) / type.lanes;
  if (type.oneWay) {
    return Array.from({ length: type.lanes }, (_, i) => half - width * (i + 0.5));
  }
  const each = Math.max(1, type.lanes / 2);
  return Array.from({ length: each }, (_, i) => {
    const outer = Math.min(kerbSide, half - width * i);
    const near = Math.max(inner, half - width * (i + 1));
    return Math.max(DRIVE.minLaneOffsetMeters, (outer + near) / 2);
  });
}

interface RawRoad {
  id: string;
  from: string;
  to: string;
  typeId: string;
  cells: number[];
  points: Pt[];
}

/** The network for the city as it is now. Rebuilt only when a road, a wreck or a control changes. */
export function laneNet(world: TerrainWorld): LaneNet {
  const key = laneNetKey(world);
  const known = cache.get(world);
  if (known && known.key === key) return known;
  const net = build(world, key);
  cache.set(world, net);
  return net;
}

function build(world: TerrainWorld, key: string): LaneNet {
  const net: LaneNet = { key, nodes: new Map(), links: new Map(), byCell: new Map(), laneMeters: 0, connectors: new Map(), conflicts: new Map() };
  const node = (id: string, x: number, z: number): NetNode => {
    let found = net.nodes.get(id);
    if (!found) {
      const record = world.roads.junctions.get(id);
      const size = record && junctionsData.roundabouts.find((row) => row.id === record.size);
      found = { id, x, z, inward: [], outward: [], arms: 0, ring: size ? { radius: size.radiusMeters, drive: size.radiusMeters - size.ringMeters / 2 } : null };
      net.nodes.set(id, found);
    }
    return found;
  };
  const controls = new Map(controlsOf(world).map((row) => [`${row.nodeId}|${row.edgeId}`, row.control]));

  for (const road of [...graphRoads(world), ...bareRoads(world)]) {
    const type = roadType(road.typeId);
    if (!type || NO_CARS.has(road.typeId) || type.lanes <= 0 || road.points.length < 2) continue;
    const a = world.roads.nodes.get(road.from) ?? bareNode(world, road.from);
    const b = world.roads.nodes.get(road.to) ?? bareNode(world, road.to);
    const from = node(road.from, a.x, a.z);
    const to = node(road.to, b.x, b.z);
    from.arms += 1;
    to.arms += 1;
    const closed = road.cells.some((cell) => world.wreckedCells.has(cell));
    const offsets = laneOffsets(road.typeId);
    const make = (back: boolean): Link => {
      const points = back ? [...road.points].reverse() : road.points;
      const along = distances(points);
      const length = along[along.length - 1];
      const start = back ? to : from;
      const end = back ? from : to;
      return {
        id: `${road.id}${back ? '<' : '>'}`,
        edgeId: road.id,
        from: start,
        to: end,
        typeId: road.typeId,
        wrongWay: back && type.oneWay,
        closed,
        cells: road.cells,
        points,
        along,
        right: rightNormals(points),
        length,
        start: 0,
        end: length,
        lanes: offsets,
        speed: Math.min(speedKph(road.typeId) / 3.6, bendSpeed(points)),
        twin: null,
        control: controls.get(`${end.id}|${road.id}`) ?? null,
        phase: 0,
        minor: false,
      };
    };
    const there = make(false);
    const back = make(true);
    there.twin = back;
    back.twin = there;
    for (const link of [there, back]) {
      net.links.set(link.id, link);
      link.from.outward.push(link);
      link.to.inward.push(link);
      if (!link.closed && !link.wrongWay) net.laneMeters += link.length * link.lanes.length;
      for (const cell of link.cells) {
        const list = net.byCell.get(cell);
        if (list) list.push(link);
        else net.byCell.set(cell, [link]);
      }
    }
  }
  for (const item of net.nodes.values()) finishNode(world, item);
  // A short road between two junctions still keeps a stretch of its own.
  for (const link of net.links.values()) {
    const most = link.length * 0.42;
    link.start = Math.min(link.start, most);
    link.end = Math.max(link.end, link.length - most);
  }
  return net;
}

/** Stop lines, right of way and light phases at one node. */
function finishNode(world: TerrainWorld, node: NetNode): void {
  const arms = junctionArms(world, node.id);
  // A junction that lost its other arms is a plain road again: its lights are gone (junctions.md, edge cases).
  if (node.arms < TRAFFIC_RULES.controls.signalMinArms) {
    for (const link of node.inward) if (link.control === 'signal') link.control = null;
  }
  const best = Math.min(...node.inward.map((link) => rankOf(link.typeId)));
  const lit = node.inward.find((link) => link.control === 'signal');
  const axis = lit ? headingAt(lit, true) : null;
  for (const link of node.inward) {
    // Where a wide road narrows into a small one, its lanes merge over the whole of the narrowing.
    const tapers = [link, ...node.inward].map((item) => {
      const edge = world.roads.edges.get(item.edgeId);
      return edge ? taperMeters(world, edge, node.id) : 0;
    });
    const inset = tapers.some(Boolean) ? tapers[0] + 1 : insetOf(node, link, arms.find((arm) => arm.edge.id === link.edgeId)?.band?.end ?? null);
    link.end = link.length - inset;
    if (link.twin) link.twin.start = inset;
    link.minor = link.control === 'stop' || link.control === 'giveWay' || (node.arms > 2 && !lit && rankOf(link.typeId) > best);
    if (axis) {
      const heading = headingAt(link, true);
      link.phase = Math.abs(heading.x * axis.x + heading.z * axis.z) >= Math.SQRT1_2 ? 0 : 1;
    }
  }
}

/** How far before the node cars stop (and after it they are back in lane). */
function insetOf(node: NetNode, link: Link, bandEnd: number | null): number {
  const half = halfWidthOf(link.typeId);
  if (node.ring) return bandEnd !== null ? bandEnd + 0.5 : node.ring.radius + 2;
  if (node.arms >= 3) {
    const widest = Math.max(...node.inward.map((other) => (other === link ? 0 : halfWidthOf(other.typeId))));
    const paint = junctionsData.crosswalk;
    return bandEnd !== null ? bandEnd + 0.5 : widest + paint.startMeters + paint.depthMeters + 0.5;
  }
  if (node.arms < 2) return Math.min(half, 6);
  const other = node.inward.find((item) => item !== link);
  if (!other) return half;
  const a = headingAt(link, true);
  const b = headingAt(other, true);
  const turn = Math.PI - Math.acos(clamp(a.x * b.x + a.z * b.z, -1, 1));
  const end = link.points[link.points.length - 1];
  const next = other.points[other.points.length - 1];
  const step = Math.hypot(end.x - next.x, end.z - next.z);
  if (turn < 0.15 && step < 0.5 && link.typeId === other.typeId) return 0.2;
  return Math.min(12, Math.max(half, halfWidthOf(other.typeId)) * Math.tan(Math.min(turn, 2.2) / 2) + 2 + step);
}

function rankOf(typeId: string): number {
  const rank = RANK.indexOf(typeId);
  return rank < 0 ? RANK.length : rank;
}

function halfWidthOf(typeId: string): number {
  return ((roadType(typeId)?.widthCells ?? 1) * ROAD_LANE_LOOK.cell) / 2;
}

function* graphRoads(world: TerrainWorld): Generator<RawRoad> {
  for (const edge of world.roads.edges.values()) {
    const from = world.roads.nodes.get(edge.from);
    const to = world.roads.nodes.get(edge.to);
    const type = roadType(edge.typeId);
    if (!from || !to || !type || edge.from === edge.to) continue;
    const middle = edge.curve ? { x: edge.curve.cx, z: edge.curve.cz } : null;
    let points = edgePath(from, to, middle, type.widthCells);
    // The path always runs from the lower end; put it the way the road was drawn.
    if (to.x < from.x || (to.x === from.x && to.z < from.z)) points = [...points].reverse();
    yield { id: edge.id, from: edge.from, to: edge.to, typeId: edge.typeId, cells: edge.cells, points };
  }
}

/**
 * Road tiles with no road in the graph (an old save, or a test) are plain streets: straight runs between the
 * tiles where the way bends, forks or ends.
 */
function* bareRoads(world: TerrainWorld): Generator<RawRoad> {
  if (world.roads.edges.size > 0) {
    let bare = false;
    for (const cell of world.roadCells) if (world.roads.edgesAtCell(cell).length === 0) { bare = true; break; }
    if (!bare) return;
  }
  const isBare = (x: number, z: number) =>
    world.inBounds(x, z) && world.roadCells.has(world.cellIndex(x, z)) && world.roads.edgesAtCell(world.cellIndex(x, z)).length === 0;
  const isNode = (x: number, z: number) => {
    const near = NEIGHBOURS.filter(([dx, dz]) => isBare(x + dx, z + dz));
    return near.length !== 2 || near[0][0] + near[1][0] !== 0 || near[0][1] + near[1][1] !== 0;
  };
  const m = world.cellMeters;
  for (const index of world.roadCells) {
    const { x, z } = world.cellFromIndex(index);
    if (!isBare(x, z) || !isNode(x, z)) continue;
    for (const [dx, dz] of [[1, 0], [0, 1]]) {
      if (!isBare(x + dx, z + dz)) continue;
      const cells = [index];
      let cx = x + dx;
      let cz = z + dz;
      while (!isNode(cx, cz)) {
        cells.push(world.cellIndex(cx, cz));
        cx += dx;
        cz += dz;
      }
      const last = world.cellIndex(cx, cz);
      cells.push(last);
      yield {
        id: `cell${index}-${last}`,
        from: `cell${index}`,
        to: `cell${last}`,
        typeId: 'street',
        cells,
        points: [{ x: (x + 0.5) * m, z: (z + 0.5) * m }, { x: (cx + 0.5) * m, z: (cz + 0.5) * m }],
      };
    }
  }
}

function bareNode(world: TerrainWorld, id: string): Pt {
  const at = world.cellFromIndex(Number(id.replace('cell', '')));
  return { x: (at.x + 0.5) * world.cellMeters, z: (at.z + 0.5) * world.cellMeters };
}

function distances(points: Pt[]): number[] {
  const out = [0];
  for (let i = 1; i < points.length; i += 1) out.push(out[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z));
  return out;
}

function rightNormals(points: Pt[]): Pt[] {
  return points.map((_, i) => {
    const before = points[Math.max(0, i - 1)];
    const after = points[Math.min(points.length - 1, i + 1)];
    const length = Math.hypot(after.x - before.x, after.z - before.z) || 1;
    return { x: -(after.z - before.z) / length, z: (after.x - before.x) / length };
  });
}

/** The speed the tightest bend of a road allows. */
function bendSpeed(points: Pt[]): number {
  let radius = Infinity;
  for (let i = 1; i < points.length - 1; i += 1) {
    const ax = points[i].x - points[i - 1].x;
    const az = points[i].z - points[i - 1].z;
    const bx = points[i + 1].x - points[i].x;
    const bz = points[i + 1].z - points[i].z;
    const turn = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz));
    if (turn > 1e-4) radius = Math.min(radius, (Math.hypot(ax, az) + Math.hypot(bx, bz)) / 2 / turn);
  }
  return Math.sqrt(DRIVE.turnGrip * radius);
}

export interface LanePoint {
  x: number;
  z: number;
  /** Direction of travel. */
  dx: number;
  dz: number;
}

/** A point on a polyline: which piece, and how far into it. */
function locate(along: number[], at: number): { i: number; t: number } {
  let low = 1;
  let high = along.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (along[middle] < at) low = middle + 1;
    else high = middle;
  }
  const span = along[low] - along[low - 1] || 1;
  return { i: low, t: clamp((at - along[low - 1]) / span, 0, 1) };
}

/** Where a car is on a link, `offset` metres right of the road's middle. */
export function linkPoint(link: Link, at: number, offset: number): LanePoint {
  const { i, t } = locate(link.along, at);
  const a = link.points[i - 1];
  const b = link.points[i];
  const rx = link.right[i - 1].x + (link.right[i].x - link.right[i - 1].x) * t;
  const rz = link.right[i - 1].z + (link.right[i].z - link.right[i - 1].z) * t;
  const size = Math.hypot(rx, rz) || 1;
  return {
    x: a.x + (b.x - a.x) * t + (rx / size) * offset,
    z: a.z + (b.z - a.z) * t + (rz / size) * offset,
    dx: rz / size,
    dz: -rx / size,
  };
}

/** The distance along a link nearest to a point, and how far off the road's middle the point is (right is positive). */
export function nearestOnLink(link: Link, x: number, z: number): { at: number; offset: number } {
  let best = { at: 0, offset: Infinity };
  for (let i = 1; i < link.points.length; i += 1) {
    const a = link.points[i - 1];
    const dx = link.points[i].x - a.x;
    const dz = link.points[i].z - a.z;
    const size = Math.hypot(dx, dz) || 1;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (size * size), 0, 1);
    const ox = x - (a.x + dx * t);
    const oz = z - (a.z + dz * t);
    const side = (-dz * ox + dx * oz) / size;
    const off = Math.hypot(ox, oz) * (side < 0 ? -1 : 1);
    if (Math.abs(off) < Math.abs(best.offset)) best = { at: link.along[i - 1] + size * t, offset: off };
  }
  return best;
}

/** Unit direction of travel at the start or the end of a link. */
export function headingAt(link: Link, atEnd: boolean): Pt {
  const right = link.right[atEnd ? link.right.length - 1 : 0];
  return { x: right.z, z: -right.x };
}

/** How far a car turns going from one link into the next, in radians: right is positive. */
export function turnBetween(from: Link, to: Link): number {
  if (to === from.twin) return -Math.PI;
  const a = headingAt(from, true);
  const b = headingAt(to, false);
  return Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z);
}

/** The path across a junction from one lane to another. */
export function connector(net: LaneNet, from: Link, fromLane: number, to: Link, toLane: number): Connector {
  const key = `${from.id}${fromLane}/${to.id}${toLane}`;
  const known = net.connectors.get(key);
  if (known) return known;
  const node = from.to;
  const a = linkPoint(from, from.end, from.lanes[fromLane]);
  const b = linkPoint(to, to.start, to.lanes[toLane]);
  const turn = turnBetween(from, to);
  let points: Pt[];
  let ring: Connector['ring'] = null;
  if (node.ring) {
    const r = node.ring.drive;
    const into = Math.atan2(a.z - node.z, a.x - node.x);
    const out = Math.atan2(b.z - node.z, b.x - node.x);
    // Right-hand traffic goes round with the angle falling (z points down the map).
    const whole = wrap(into - out);
    const ease = Math.min(0.5, whole / 3);
    const join = into - ease;
    const sweep = whole - 2 * ease;
    const on = (angle: number): LanePoint => ({
      x: node.x + Math.cos(angle) * r,
      z: node.z + Math.sin(angle) * r,
      dx: Math.sin(angle),
      dz: -Math.cos(angle),
    });
    const entry = bezier(a, on(join), 8);
    const steps = Math.max(1, Math.ceil(sweep / 0.15));
    const round = Array.from({ length: steps }, (_, i) => on(join - (sweep * (i + 1)) / steps));
    points = [...entry, ...round, ...bezier(on(join - sweep), b, 8).slice(1)];
    const along = distances(points);
    ring = { join, sweep, joinAt: along[entry.length - 1], leaveAt: along[entry.length - 1 + steps] };
  } else {
    points = bezier(a, b, 12);
  }
  const along = distances(points);
  const made: Connector = {
    key, node, from, fromLane, to, toLane, points, along,
    length: Math.max(0.01, along[along.length - 1]),
    turn,
    speed: Math.max(2.5, Math.min(from.speed, to.speed, ring ? Math.sqrt(DRIVE.turnGrip * (node.ring?.drive ?? 1)) : pathSpeed(points, turn))),
    ring,
  };
  net.connectors.set(key, made);
  return made;
}

/** A turn is as fast as its tightest part allows; the points are close, so take the average bend over the path. */
function pathSpeed(points: Pt[], turn: number): number {
  const bend = Math.abs(turn);
  if (bend < 0.1) return Infinity;
  const length = distances(points)[points.length - 1];
  return Math.sqrt((DRIVE.turnGrip * length) / bend);
}

/** A smooth curve between two headings; the handles are the ones that make a true arc of an even turn. */
function bezier(a: LanePoint, b: LanePoint, count: number): Pt[] {
  const chord = Math.hypot(b.x - a.x, b.z - a.z);
  const turn = Math.acos(clamp(a.dx * b.dx + a.dz * b.dz, -1, 1));
  const handle = chord * (turn < 0.01 ? 1 / 3 : ((2 / 3) * Math.tan(turn / 4)) / Math.sin(turn / 2));
  const p1 = { x: a.x + a.dx * handle, z: a.z + a.dz * handle };
  const p2 = { x: b.x - b.dx * handle, z: b.z - b.dz * handle };
  return Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count;
    const u = 1 - t;
    return {
      x: u * u * u * a.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * b.x,
      z: u * u * u * a.z + 3 * u * u * t * p1.z + 3 * u * t * t * p2.z + t * t * t * b.z,
    };
  });
}

export function connectorPoint(path: Connector, at: number): LanePoint {
  const { i, t } = locate(path.along, at);
  const a = path.points[i - 1];
  const b = path.points[i];
  const before = path.points[Math.max(0, i - 2)];
  const after = path.points[Math.min(path.points.length - 1, i + 1)];
  // Ease the direction between the corners of the polyline.
  const dx = (b.x - before.x) * (1 - t) + (after.x - a.x) * t;
  const dz = (b.z - before.z) * (1 - t) + (after.z - a.z) * t;
  const size = Math.hypot(dx, dz);
  if (size < 1e-6) return linkPoint(path.to, path.to.start, path.to.lanes[path.toLane]);
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: dx / size, dz: dz / size };
}

/**
 * How far along `other` a car must have got before it is out of the way of `mine`; -1 when the two paths never
 * come close.
 */
export function conflictUntil(net: LaneNet, mine: Connector, other: Connector): number {
  const key = `${mine.key}#${other.key}`;
  const known = net.conflicts.get(key);
  if (known !== undefined) return known;
  let last = -1;
  other.points.forEach((point, i) => {
    for (let k = 0; k < mine.points.length; k += 1) {
      if (Math.hypot(point.x - mine.points[k].x, point.z - mine.points[k].z) < DRIVE.clearanceMeters) {
        last = other.along[i];
        break;
      }
    }
  });
  net.conflicts.set(key, last);
  return last;
}

// ---- Traffic lights ---------------------------------------------------------------------------

export type LightState = 'green' | 'amber' | 'red';

/** The light an arm sees now, or null when it has none. Crossing arms are never green or amber together. */
export function lightFor(link: Link, seconds: number): LightState | null {
  if (link.control !== 'signal') return null;
  const rules = TRAFFIC_RULES.controls;
  const cycle = rules.signalCycleSeconds;
  const first = cycle * rules.signalGreenShare;
  // Each junction starts its cycle at its own moment, so a street does not blink as one.
  let hash = 0;
  for (const letter of link.to.id) hash = (hash * 31 + letter.charCodeAt(0)) % 997;
  const at = (seconds + hash) % cycle;
  const mine = link.phase === 0 ? at : at - first;
  const span = link.phase === 0 ? first : cycle - first;
  if (mine < 0 || mine >= span - rules.signalAllRedSeconds) return 'red';
  return mine < span - rules.signalAllRedSeconds - rules.signalAmberSeconds ? 'green' : 'amber';
}

// ---- Routes along the lanes -------------------------------------------------------------------

/** The links a vehicle may take from the end of this one. A turn round is the last resort. */
export function exitsOf(link: Link): Link[] {
  const straight = (DRIVE.straightDegrees * Math.PI) / 180;
  const open = link.to.outward.filter(
    (next) => next !== link.twin && !next.closed && !next.wrongWay && !(link.control === 'noLeftTurn' && turnBetween(link, next) < -straight),
  );
  if (open.length > 0) return open;
  return link.twin && !link.twin.closed && !link.twin.wrongWay ? [link.twin] : [];
}

/** A closed circle of links that follows a list of road tiles (a bus line, a tour), or null. */
export function loopThroughCells(world: TerrainWorld, net: LaneNet, cells: number[]): Link[] | null {
  if (cells.length < 2) return null;
  const wanted = new Set(cells);
  const cost = (from: Link, to: Link) =>
    to.length * (to.wrongWay ? 8 : 1) * (to.cells.some((cell) => wanted.has(cell)) ? 1 : 3) +
    (to === from.twin && from.to.arms > 1 ? DRIVE.uTurnCostMeters : 0);
  const search = (from: Link, done: (link: Link) => boolean): Link[] | null => {
    const best = new Map<Link, { cost: number; prev: Link | null }>();
    const open = new Map<Link, number>();
    const reach = (link: Link, prev: Link | null, total: number) => {
      const seen = best.get(link);
      if (seen && seen.cost <= total) return;
      best.set(link, { cost: total, prev });
      open.set(link, total);
    };
    const leave = (link: Link, total: number, prev: Link | null) => {
      for (const next of link.to.outward) if (!next.closed) reach(next, prev, total + cost(link, next));
    };
    leave(from, 0, null);
    while (open.size > 0 && best.size < 4000) {
      let at: Link | null = null;
      let low = Infinity;
      for (const [link, total] of open) if (total < low) { low = total; at = link; }
      if (!at) return null;
      open.delete(at);
      if (done(at)) {
        const path: Link[] = [];
        for (let step: Link | null = at; step; step = best.get(step)?.prev ?? null) path.unshift(step);
        return path;
      }
      leave(at, low, at);
    }
    return null;
  };

  const second = cells[1];
  const starts = (net.byCell.get(cells[0]) ?? []).filter((link) => !link.closed);
  // Set off towards the second tile when a link leads there.
  const along = (link: Link, cell: number) => {
    const at = world.cellFromIndex(cell);
    return nearestOnLink(link, (at.x + 0.5) * world.cellMeters, (at.z + 0.5) * world.cellMeters).at;
  };
  const leads = starts.filter((link) => link.cells.includes(second) && along(link, second) > along(link, cells[0]));
  const first = leads.find((link) => !link.wrongWay) ?? leads[0] ?? starts.find((link) => !link.wrongWay) ?? starts[0];
  if (!first) return null;
  const loop = [first];
  for (const cell of cells) {
    const now = loop[loop.length - 1];
    if (now.cells.includes(cell)) continue;
    if (!net.byCell.has(cell)) continue;
    const leg = search(now, (link) => link.cells.includes(cell));
    if (!leg) return null;
    loop.push(...leg);
  }
  const home = search(loop[loop.length - 1], (link) => link === first);
  if (!home) return loop.length > 1 && loop[loop.length - 1] === first ? loop.slice(0, -1) : null;
  if (loop.length > 1 && loop[loop.length - 1] === first) return loop.slice(0, -1);
  loop.push(...home.slice(0, -1));
  return loop;
}

function wrap(angle: number): number {
  const full = Math.PI * 2;
  return ((angle % full) + full) % full;
}

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value));
}

