import { JUNCTION_RULES, roundaboutSize } from '../engine/junctions';
import { edgePath, endDirection, pathLength } from '../engine/roadCurve';
import { bridgeStyleForSpan, pierPoints, STRUCTURE_ART, STRUCTURE_RULES, waterRunAlong } from '../engine/structures';
import { roadType } from '../engine/roads';
import type { TerrainWorld } from '../engine/world';
import type { MeshData } from './terrainMesh';
import { glowBox, glowCone, glowHalo, glowPool, LAMP_GLOW, type GlowBuffers } from './nightLights';
import {
  hasBays,
  hexToLinear,
  lampSpotAllowed,
  lampSpots,
  markingLines,
  roadColor,
  ROAD_LOOK,
} from './roadLook';

/** How far the surface floats above the ground, so it never sinks into a hill. */
const LIFT = 0.12;
/** How finely a road's line is sampled. */
const STEP = 3;
/** The join patch sits a hair above the band so the two never flicker against each other. */
const CAP_LIFT = 0.01;
/**
 * A free road end is drawn half a cell past its last point, so the surface reaches the far edge of
 * its end tile instead of stopping in the middle of it (owner report 2026-11-15). A joined end is
 * not extended: the join patch there fills the corner.
 */
const END_EXTENSION = 0.5;
/** How many segments a roundabout ring and its island are drawn with. */
const RING_SEGMENTS = 40;
/** How far the crosswalk paint floats above the road, so the two never flicker. */
const PAINT_LIFT = 0.03;
/** Lane paint sits a hair under the crosswalk, so a crosswalk always wins where they overlap. */
const LANE_LIFT = PAINT_LIFT - 0.01;
/** Our own centre-island colours (grass, tree, fountain); the crown and rim are drawn above them. */
/** A colour written the way a paint chart writes it, converted for the renderer. */
const linearRgb = (hex: string): readonly [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return [toLinear(((n >> 16) & 255) / 255), toLinear(((n >> 8) & 255) / 255), toLinear((n & 255) / 255)];
};
const ISLAND_COLORS: Record<string, readonly [number, number, number]> = {
  grass: linearRgb('#8aa860'),
  tree: linearRgb('#6f8f52'),
  fountain: linearRgb('#c9c3b1'),
};
const WATER_COLOR: readonly [number, number, number] = linearRgb('#6fa6c4');
const STONE_COLOR: readonly [number, number, number] = linearRgb('#a9a396');
/** Structure art colours (C-2.4): our own concrete greys, no textures. */
const CONCRETE_COLOR: readonly [number, number, number] = linearRgb('#b6b1a4');
const PIER_COLOR: readonly [number, number, number] = linearRgb('#a49f92');
const PORTAL_COLOR: readonly [number, number, number] = linearRgb('#8f8a7e');
/** The dark inside of a tunnel mouth and the cables of a cable-stayed bridge. */
const MOUTH_COLOR: readonly [number, number, number] = linearRgb('#3b3833');
const CABLE_COLOR: readonly [number, number, number] = linearRgb('#5f5c56');
const TRUNK_COLOR: readonly [number, number, number] = linearRgb('#7a5a3e');
const CROWN_COLOR: readonly [number, number, number] = linearRgb('#86b268');
/** The island sits a hair above the junction patch, so the two never fight for the same pixel. */
const ISLAND_LIFT = 0.06;

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

// ---- The road's own furniture (F-2.5), all of it read from `roads.json` `look`. ----
const KERB_COLOR = hexToLinear(ROAD_LOOK.kerb.color);
const PAINT_COLOR = hexToLinear(ROAD_LOOK.markings.color);
const WALK_COLOR = hexToLinear(ROAD_LOOK.markings.walkColor);
/** The dark edge line that keeps a road network readable when the map is zoomed right out. */
const FAR_EDGE_COLOR = hexToLinear(ROAD_LOOK.farZoom.edgeLineColor);
const LAMP_COLOR = hexToLinear(ROAD_LOOK.lamp.color);
const LAMP_HEAD_COLOR = hexToLinear(ROAD_LOOK.lamp.headColor);

/** One road's drawn end at a point where roads meet: its two corners and the way the road leaves. */
interface RoadEnd {
  first: number;
  last: number;
  angle: number;
  kerbed: boolean;
}

/** How finely a kerb piece is cut where it may run into another road. */
const KERB_CUTS = 8;

/** Is a point on a road's flat band (square ends, no round cap)? */
export function insideBand(x: number, z: number, path: Array<{ x: number; z: number }>, halfWidth: number): boolean {
  for (let i = 1; i < path.length; i += 1) {
    const a = path[i - 1];
    const b = path[i];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    if (length === 0) continue;
    const along = ((x - a.x) * dx + (z - a.z) * dz) / length;
    // Inner joints of a curve overlap a little, so no sliver opens between two pieces.
    const before = i > 1 ? 0.5 : 0;
    const after = i < path.length - 1 ? 0.5 : 0;
    if (along < -before || along > length + after) continue;
    if (Math.abs((x - a.x) * dz - (z - a.z) * dx) / length < halfWidth) return true;
  }
  return false;
}

/** How much detail to draw: phones and software renderers get plain lamp posts and no bay ticks. */
export type RoadDetail = 'high' | 'low';

/**
 * The outline of a set of flat points, counter-clockwise and without the ones inside (Andrew's
 * monotone chain). Used to fill a join from the road ends' own corners.
 */
function convexHull<T extends { x: number; z: number }>(points: T[]): T[] {
  if (points.length < 3) return points;
  const sorted = [...points].sort((a, b) => (a.x === b.x ? a.z - b.z : a.x - b.x));
  const cross = (o: T, a: T, b: T) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);
  const lower: T[] = [];
  for (const point of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], point) <= 0) lower.pop();
    lower.push(point);
  }
  const upper: T[] = [];
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    const point = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], point) <= 0) upper.pop();
    upper.push(point);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

/**
 * A draped band for every road edge, following the ground.
 *
 * The band runs down the middle of the cells the road claims and is exactly as wide as them, so it
 * sits in with the tiles: a one-cell road covers the middle of the two cell rows either side of its
 * line, and the drawn edge is the tile edge (owner report 2026-11-15 — it used to be a little
 * narrower than the cells). Curves and diagonals therefore stay smooth rather than stepping from
 * tile to tile. Where two roads meet, the better road draws a round patch over the join cell so no
 * wedge of ground shows through (this replaces the old cap that showed as a black disc, RT-09).
 *
 * Kerbs, lane markings, street lamps and the turning-circle bulb come from `roadLook.ts` (F-2.5).
 */
export function buildRoadMesh(world: TerrainWorld, detail: RoadDetail = 'high', glow?: GlowBuffers): MeshData {
  const m = world.cellMeters;
  const half = world.areaMeters / 2;
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];

  const indices: number[] = [];
  const push = (x: number, y: number, z: number, nx: number, ny: number, nz: number, rgb: readonly [number, number, number]) => {
    positions.push(x - half, y, z - half);
    normals.push(nx, ny, nz);
    colors.push(rgb[0], rgb[1], rgb[2]);
    return positions.length / 3 - 1;
  };

  /** A vertex already pushed, in map metres instead of the mesh's centred space. */
  const vertexAt = (index: number) => ({
    x: positions[index * 3] + half,
    y: positions[index * 3 + 1],
    z: positions[index * 3 + 2] + half,
  });

  /**
   * Push a triangle wound so its face points along (nx, ny, nz), whatever way its points came in.
   * The road material draws both sides, and the shader turns a back-facing triangle's normal over,
   * so a strip built with one fixed winding is lit as if it faced DOWN from one side: that is why
   * the kerb was cream on one edge of a road and black on the other (owner report 2026-11-16).
   */
  const facingTriangle = (a: number, b: number, c: number, nx: number, ny: number, nz: number) => {
    const ax = positions[a * 3];
    const ay = positions[a * 3 + 1];
    const az = positions[a * 3 + 2];
    const ux = positions[b * 3] - ax;
    const uy = positions[b * 3 + 1] - ay;
    const uz = positions[b * 3 + 2] - az;
    const vx = positions[c * 3] - ax;
    const vy = positions[c * 3 + 1] - ay;
    const vz = positions[c * 3 + 2] - az;
    const dot = (uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz;
    // A triangle with no area has no face to turn either way (the rings of a pad meet at the back
    // of its flare, for instance), so it is simply not drawn.
    if (Math.abs(dot) < 1e-9) return;
    if (dot > 0) indices.push(a, b, c);
    else indices.push(a, c, b);
  };

  /** A low-poly column (a pier or a portal pillar): four side faces, no top or bottom. */
  const column = (
    x: number,
    z: number,
    angle: number,
    y0: number,
    y1: number,
    width: number,
    depth: number,
    rgb: readonly [number, number, number],
  ) => {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const corners: Array<[number, number]> = [
      [-width / 2, -depth / 2],
      [width / 2, -depth / 2],
      [width / 2, depth / 2],
      [-width / 2, depth / 2],
    ];
    const points = corners.map(([ox, oz]) => ({ x: x + ox * cos - oz * sin, z: z + ox * sin + oz * cos }));
    for (let i = 0; i < 4; i += 1) {
      const a = points[i];
      const b = points[(i + 1) % 4];
      const nx = b.z - a.z;
      const nz = -(b.x - a.x);
      const length = Math.hypot(nx, nz) || 1;
      const bottomA = push(a.x, y0, a.z, nx / length, 0, nz / length, rgb);
      const topA = push(a.x, y1, a.z, nx / length, 0, nz / length, rgb);
      const bottomB = push(b.x, y0, b.z, nx / length, 0, nz / length, rgb);
      const topB = push(b.x, y1, b.z, nx / length, 0, nz / length, rgb);
      indices.push(bottomA, topA, bottomB, bottomB, topA, topB);
    }
  };

  /**
   * A rectangular beam between two points in space (an arch rib, a cable, a wing wall): four sides
   * and two ends, so it reads on every side. The road material draws both faces, so the winding
   * only has to keep the normals sensible.
   */
  const beam = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    width: number,
    height: number,
    rgb: readonly [number, number, number],
  ) => {
    const dx = bx - ax;
    const dz = bz - az;
    const run = Math.hypot(dx, dz) || 1;
    const sx = (-dz / run) * (width / 2);
    const sz = (dx / run) * (width / 2);
    const hy = height / 2;
    const ring = (x: number, y: number, z: number): Array<[number, number, number]> => [
      [x - sx, y - hy, z - sz],
      [x + sx, y - hy, z + sz],
      [x + sx, y + hy, z + sz],
      [x - sx, y + hy, z - sz],
    ];
    const a = ring(ax, ay, az);
    const b = ring(bx, by, bz);
    const face = (p: [number, number, number], q: [number, number, number], r: [number, number, number], s: [number, number, number]) => {
      const ux = q[0] - p[0];
      const uy = q[1] - p[1];
      const uz = q[2] - p[2];
      const vx = r[0] - p[0];
      const vy = r[1] - p[1];
      const vz = r[2] - p[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const n = Math.hypot(nx, ny, nz) || 1;
      nx /= n;
      ny /= n;
      nz /= n;
      const i0 = push(p[0], p[1], p[2], nx, ny, nz, rgb);
      const i1 = push(q[0], q[1], q[2], nx, ny, nz, rgb);
      const i2 = push(r[0], r[1], r[2], nx, ny, nz, rgb);
      const i3 = push(s[0], s[1], s[2], nx, ny, nz, rgb);
      indices.push(i0, i1, i2, i0, i2, i3);
    };
    for (let i = 0; i < 4; i += 1) face(a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]);
    face(a[0], a[1], a[2], a[3]);
    face(b[0], b[1], b[2], b[3]);
  };

  /** How busy a point is: 0 = a free road end, otherwise how many roads meet there. */
  const meeting = (nodeId: string) => world.roads.edgesAtNode(nodeId).length;

  /** The best road at a point draws the join patch there, so two types never stack two greys. */
  /**
   * The two corners of each road's drawn end at a point where roads meet: the outline the join patch
   * is filled in from. A free end has no entry.
   */
  const nodeEnds = new Map<string, RoadEnd[]>();
  const addEnd = (nodeId: string, end: RoadEnd) => {
    const ends = nodeEnds.get(nodeId);
    if (ends) ends.push(end);
    else nodeEnds.set(nodeId, [end]);
  };

  /** How far from the point two roads can still overlap: a shallow fork stays together for longer. */
  const bandReach = (one: { id: string }, two: { id: string }, at: { x: number; z: number }, widths: number) => {
    const heading = (id: string) => {
      const edge = world.roads.edges.get(id)!;
      const a = world.roads.nodes.get(edge.from)!;
      const b = world.roads.nodes.get(edge.to)!;
      return endDirection(a, b, edge.curve ? { x: edge.curve.cx, z: edge.curve.cz } : null, a.x === at.x && a.z === at.z);
    };
    const p = heading(one.id);
    const q = heading(two.id);
    return p.x * q.x + p.z * q.z > 0.3 ? widths * 4 : widths * 1.5;
  };

  /** The other roads' bands near an edge's two ends: its kerb stops where it runs into one of them. */
  const bandsMeeting = (edge: { id: string; from: string; to: string }, halfWidth: number) => {
    const bands: Array<{ path: Array<{ x: number; z: number }>; halfWidth: number; at: { x: number; z: number }; reach: number }> = [];
    for (const nodeId of [edge.from, edge.to]) {
      const at = world.roads.nodes.get(nodeId);
      // A roundabout's ring already ends its arms.
      if (!at || world.roads.junctions.has(nodeId)) continue;
      for (const other of world.roads.edgesAtNode(nodeId)) {
        const a = world.roads.nodes.get(other.from);
        const b = world.roads.nodes.get(other.to);
        const otherType = roadType(other.typeId);
        if (other.id === edge.id || !a || !b || !otherType || other.structure === 'tunnel') continue;
        const otherHalf = (otherType.widthCells * m) / 2;
        const middle = other.curve ? { x: other.curve.cx, z: other.curve.cz } : null;
        bands.push({ path: edgePath(a, b, middle, otherType.widthCells, STEP), halfWidth: otherHalf, at, reach: bandReach(edge, other, at, halfWidth + otherHalf) });
      }
    }
    return bands;
  };

  const bestAt = (nodeId: string) => {
    let best: { id: string; rank: number } | null = null;
    for (const other of world.roads.edgesAtNode(nodeId)) {
      const rank = roadType(other.typeId)?.upgradeRank ?? 0;
      if (!best || rank > best.rank || (rank === best.rank && other.id < best.id)) best = { id: other.id, rank };
    }
    return best?.id;
  };

  for (const edge of world.roads.edges.values()) {
    const from = world.roads.nodes.get(edge.from);
    const to = world.roads.nodes.get(edge.to);
    const type = roadType(edge.typeId);
    if (!from || !to || !type) continue;
    if (Math.hypot(to.x - from.x, to.z - from.z) === 0) continue;
    // Exactly the cells it claims: a one-cell road draws 8 m wide, a two-cell road 16 m.
    const halfWidth = (type.widthCells * m) / 2;
    const mid = edge.curve ? { x: edge.curve.cx, z: edge.curve.cz } : null;
    const path = edgePath(from, to, mid, type.widthCells, STEP);
    // The road's own colour, pulled towards the chosen surface (a cosmetic choice, F-2.5).
    const rgb = roadColor(type.color, edge.surface);
    const [r, g, b] = rgb;
    // A road with a chosen height profile (C-2.2.4) runs at its design height instead of on the ground.
    const design: [number, number] | null =
      edge.profile !== 'follow' && edge.levels.length >= 2 ? [edge.levels[0], edge.levels[edge.levels.length - 1]] : null;
    // Heights are read from `stationHeight` below, once the stations are known: a bridge deck is
    // level over the water and ramps down to the ground at both banks (C-2.4).

    // Extend a free end by half a cell so the band reaches the edge of its end tile.
    const head = path[0];
    const second = path[1];
    const tail = path[path.length - 1];
    const beforeTail = path[path.length - 2];
    const startLength = Math.hypot(head.x - second.x, head.z - second.z) || 1;
    const endLength = Math.hypot(tail.x - beforeTail.x, tail.z - beforeTail.z) || 1;
    // `path` runs from the low end to the high end, which is not always `from` → `to`.
    const lowIsFrom = !(to.x < from.x || (to.x === from.x && to.z < from.z));
    const headNode = lowIsFrom ? edge.from : edge.to;
    const tailNode = lowIsFrom ? edge.to : edge.from;
    const startFree = meeting(headNode) < 2;
    const endFree = meeting(tailNode) < 2;
    const stations: Array<{ x: number; z: number }> = [];
    if (startFree) {
      stations.push({
        x: head.x + ((head.x - second.x) / startLength) * END_EXTENSION * m,
        z: head.z + ((head.z - second.z) / startLength) * END_EXTENSION * m,
      });
    }
    stations.push(...path);
    if (endFree) {
      stations.push({
        x: tail.x + ((tail.x - beforeTail.x) / endLength) * END_EXTENSION * m,
        z: tail.z + ((tail.z - beforeTail.z) / endLength) * END_EXTENSION * m,
      });
    }

    // A straight road arrives as just its two ends (edgePath only samples curves). Drawn as one
    // quad it stays flat while the ground rolls, so the ground cut it open and the road seemed to
    // vanish when zoomed in (owner report 2026-11-15). Break every long step into STEP-metre ones.
    const stations2: Array<{ x: number; z: number }> = [stations[0]];
    for (let i = 1; i < stations.length; i += 1) {
      const a = stations[i - 1];
      const b = stations[i];
      const distance = Math.hypot(b.x - a.x, b.z - a.z);
      const pieces = Math.max(1, Math.ceil(distance / STEP));
      for (let j = 1; j <= pieces; j += 1) {
        stations2.push({ x: a.x + ((b.x - a.x) * j) / pieces, z: a.z + ((b.z - a.z) * j) / pieces });
      }
    }
    stations.length = 0;
    stations.push(...stations2);

    // An arm reports at the circle, not at the point where its centre line crosses it: a two-cell
    // road's band is drawn half a cell to the side, so a straight cut left a step and a corner of
    // asphalt inside the ring (owner report 2026-11-15). Pull any corner still inside the circle
    // out onto the circle itself, so the asphalt edge and the ring edge are the same curve.
    const ringClamp = (x: number, z: number) => {
      let outX = x;
      let outZ = z;
      for (const nodeId of [headNode, tailNode]) {
        const record = world.roads.junctions.get(nodeId);
        const centre = world.roads.nodes.get(nodeId);
        const size = record ? roundaboutSize(record.size) : undefined;
        if (!record || !centre || !size) continue;
        const dx = outX - centre.x;
        const dz = outZ - centre.z;
        const distance = Math.hypot(dx, dz);
        if (distance >= size.radiusMeters || distance === 0) continue;
        outX = centre.x + (dx / distance) * size.radiusMeters;
        outZ = centre.z + (dz / distance) * size.radiusMeters;
      }
      return { x: outX, z: outZ };
    };

    // A bridge deck runs level over the water and ramps down to the ground at both banks.
    const bridge = edge.structure === 'bridge' && design !== null;
    let waterFrom = -1;
    let waterTo = -1;
    if (bridge) {
      // A two-cell road's band is drawn half a cell to the side of its line, so the line alone can
      // miss the water it spans: look across the whole width (F-2.4; this also keeps a boulevard's
      // deck level over the river, which the line-only test did not).
      for (let i = 0; i < stations.length; i += 1) {
        const before = stations[Math.max(0, i - 1)];
        const after = stations[Math.min(stations.length - 1, i + 1)];
        const length = Math.hypot(after.x - before.x, after.z - before.z) || 1;
        const nx = -(after.z - before.z) / length;
        const nz = (after.x - before.x) / length;
        const wet = [-halfWidth * 0.98, 0, halfWidth * 0.98].some((offset) =>
          world.isWater(Math.floor((stations[i].x + nx * offset) / m), Math.floor((stations[i].z + nz * offset) / m)),
        );
        if (wet) {
          if (waterFrom < 0) waterFrom = i;
          waterTo = i;
        }
      }
    }
    const rampStations = Math.max(1, Math.round(STRUCTURE_RULES.bridge.rampMeters / STEP));
    // A tunnel rises out of the ground at both mouths, so an entrance is visible instead of a
    // frame standing on the grass (review picture 2026-11-16).
    const tunnelRamp = Math.max(1, Math.round(STRUCTURE_RULES.tunnel.rampMeters / STEP));
    // Follow the ground as the terrain triangles have it (see `surfaceHeightAt`), not the bilinear
    // height, so a hill can never rise through the asphalt.
    const stationHeight = (i: number, x: number, z: number): number => {
      const ground = world.surfaceHeightAt(x / m, z / m) + LIFT;
      if (!design) return ground;
      const t = stations.length === 1 ? 0 : i / (stations.length - 1);
      const deck = design[0] + (design[1] - design[0]) * t + LIFT;
      if (edge.structure === 'tunnel') {
        const mouth = Math.min(i, stations.length - 1 - i);
        if (mouth >= tunnelRamp) return deck;
        const factor = mouth / tunnelRamp;
        return ground + (deck - ground) * factor;
      }
      if (!bridge || waterFrom < 0) return deck;
      if (i >= waterFrom && i <= waterTo) return deck;
      const distance = i < waterFrom ? waterFrom - i : i - waterTo;
      const factor = Math.max(0, 1 - distance / rampStations);
      return ground + (deck - ground) * factor;
    };

    // The band is a grid, not two rails: a 16 m boulevard drawn as one flat plane across its width
    // was cut open by the ground on a slope (owner report 2026-11-15: the road disappeared when
    // zoomed in). Each column follows the ground under itself.
    const columns = Math.max(2, Math.ceil((halfWidth * 2) / 4));
    const grid: number[][] = [];
    for (let i = 0; i < stations.length; i += 1) {
      const before = stations[Math.max(0, i - 1)];
      const after = stations[Math.min(stations.length - 1, i + 1)];
      const length = Math.hypot(after.x - before.x, after.z - before.z) || 1;
      // Unit normal across the road, so a column sits exactly at its offset from the centre line.
      const nx = -(after.z - before.z) / length;
      const nz = (after.x - before.x) / length;
      const row: number[] = [];
      for (let j = 0; j <= columns; j += 1) {
        const offset = -halfWidth + (halfWidth * 2 * j) / columns;
        const clamped = ringClamp(stations[i].x + nx * offset, stations[i].z + nz * offset);
        const px = clamped.x;
        const pz = clamped.z;
        row.push(push(px, stationHeight(i, px, pz), pz, 0, 1, 0, rgb));
      }
      grid.push(row);
    }
    for (let i = 0; i < grid.length - 1; i += 1) {
      for (let j = 0; j < columns; j += 1) {
        const a = grid[i][j];
        const b = grid[i][j + 1];
        const c = grid[i + 1][j];
        const d = grid[i + 1][j + 1];
        indices.push(a, b, c, b, d, c);
      }
    }
    // A joined end leaves its two drawn corners for the join patch below.
    const kerbed = edge.structure !== 'tunnel';
    const endAt = (row: number, inward: number): RoadEnd => {
      const dx = stations[inward].x - stations[row].x;
      const dz = stations[inward].z - stations[row].z;
      return { first: grid[row][0], last: grid[row][columns], angle: Math.atan2(dz, dx), kerbed };
    };
    if (!startFree) addEnd(headNode, endAt(0, 1));
    if (!endFree) addEnd(tailNode, endAt(grid.length - 1, grid.length - 2));

    // The two outer rails, for the banks of a raised road below.
    const left = grid.map((row) => row[0]);
    const right = grid.map((row) => row[columns]);

    // A raised road gets a plain bank down to the ground on each side, so it does not float.
    // Walls and proper banks arrive with the side treatment art in a later update. A structure
    // stands on piers instead, drawn below.
    if (design && !edge.structure) for (const side of [-1, 1]) {
      const rail = side === -1 ? left : right;
      for (let i = 0; i < rail.length - 1; i += 1) {
        const a = { x: positions[rail[i] * 3] + half, z: positions[rail[i] * 3 + 2] + half, y: positions[rail[i] * 3 + 1] };
        const c = { x: positions[rail[i + 1] * 3] + half, z: positions[rail[i + 1] * 3 + 2] + half, y: positions[rail[i + 1] * 3 + 1] };
        const groundA = world.surfaceHeightAt(a.x / m, a.z / m) + LIFT;
        const groundB = world.surfaceHeightAt(c.x / m, c.z / m) + LIFT;
        if (a.y - groundA < 0.05 && c.y - groundB < 0.05) continue;
        const nx = c.z - a.z;
        const nz = -(c.x - a.x);
        const length = Math.hypot(nx, nz) || 1;
        const top = push(a.x, a.y, a.z, nx / length, 0, nz / length, [r * 0.6, g * 0.6, b * 0.6]);
        const bottom = push(a.x, groundA, a.z, nx / length, 0, nz / length, [r * 0.6, g * 0.6, b * 0.6]);
        const topC = push(c.x, c.y, c.z, nx / length, 0, nz / length, [r * 0.6, g * 0.6, b * 0.6]);
        const bottomC = push(c.x, groundB, c.z, nx / length, 0, nz / length, [r * 0.6, g * 0.6, b * 0.6]);
        if (side === -1) indices.push(top, topC, bottom, bottom, topC, bottomC);
        else indices.push(top, bottom, topC, bottom, bottomC, topC);
      }
    }

    // ---- The road's own furniture (F-2.5): kerbs, lane paint, parking-bay ticks and street lamps.
    // Everything is added to this one merged mesh, so there is no per-frame work and no draw call
    // per lamp. A tunnel mouth is inside the ground, so paint and kerbs are left off there.
    const paintHeight = (i: number, across: number) => {
      const before = stations[Math.max(0, i - 1)];
      const after = stations[Math.min(stations.length - 1, i + 1)];
      const length = Math.hypot(after.x - before.x, after.z - before.z) || 1;
      const nx = -(after.z - before.z) / length;
      const nz = (after.x - before.x) / length;
      return stationHeight(i, stations[i].x + nx * across, stations[i].z + nz * across) + LANE_LIFT;
    };

    const meetingBands = bandsMeeting(edge, halfWidth);
    /** Is this point of the road's edge out on another road's asphalt? */
    const onOtherRoad = (x: number, z: number) =>
      meetingBands.some((band) => Math.hypot(x - band.at.x, z - band.at.z) < band.reach && insideBand(x, z, band.path, band.halfWidth - 0.05));

    // Kerbs: a low band along each drawn edge with a small wall facing the road.
    if (edge.structure !== 'tunnel') {
      const kerbWidth = Math.min(ROAD_LOOK.kerb.widthMeters, halfWidth * 0.4);
      const kerbRise = ROAD_LOOK.kerb.heightMeters;
      for (const side of [-1, 1]) {
        const rail = side === -1 ? left : right;
        const inwardAt = (i: number) => {
          const at = vertexAt(rail[i]);
          const dx = stations[i].x - at.x;
          const dz = stations[i].z - at.z;
          const length = Math.hypot(dx, dz) || 1;
          return { x: dx / length, z: dz / length, y: at.y, at };
        };
        type KerbPoint = ReturnType<typeof inwardAt>;
        const between = (p: KerbPoint, q: KerbPoint, t: number): KerbPoint => {
          const mix = (from: number, to: number) => from + (to - from) * t;
          const y = mix(p.y, q.y);
          return { x: mix(p.x, q.x), z: mix(p.z, q.z), y, at: { x: mix(p.at.x, q.at.x), y, z: mix(p.at.z, q.at.z) } };
        };
        const kerbRuns: Array<[KerbPoint, KerbPoint]> = [];
        for (let i = 0; i < rail.length - 1; i += 1) {
          const p = inwardAt(i);
          const q = inwardAt(i + 1);
          const nearBand = meetingBands.some((band) => Math.hypot(p.at.x - band.at.x, p.at.z - band.at.z) < band.reach + STEP);
          if (!nearBand) {
            kerbRuns.push([p, q]);
            continue;
          }
          // Cut the piece finely and keep the runs that are off the other roads.
          let open = -1;
          for (let cut = 0; cut <= KERB_CUTS; cut += 1) {
            const t = (cut + 0.5) / KERB_CUTS;
            const middle = between(p, q, t);
            const clear = cut < KERB_CUTS && !onOtherRoad(middle.at.x, middle.at.z);
            if (clear && open < 0) open = cut;
            if (!clear && open >= 0) {
              kerbRuns.push([between(p, q, open / KERB_CUTS), between(p, q, cut / KERB_CUTS)]);
              open = -1;
            }
          }
        }
        for (const [a, c] of kerbRuns) {
          const aInner = { x: a.at.x + a.x * kerbWidth, z: a.at.z + a.z * kerbWidth };
          const cInner = { x: c.at.x + c.x * kerbWidth, z: c.at.z + c.z * kerbWidth };
          // Sit on the higher of the drawn band and the ground under this corner, so a kerb never
          // sinks into a hill it is standing on (the same rule the band's own columns use).
          const kerbBase = (point: { x: number; z: number }, bandY: number) =>
            Math.max(bandY, world.surfaceHeightAt(point.x / m, point.z / m) + LIFT);
          const aBase = kerbBase(a.at, a.y);
          const cBase = kerbBase(c.at, c.y);
          const aInnerBase = kerbBase(aInner, a.y);
          const cInnerBase = kerbBase(cInner, c.y);
          const aTopY = aBase + kerbRise;
          const cTopY = cBase + kerbRise;
          const aInnerTopY = aInnerBase + kerbRise;
          const cInnerTopY = cInnerBase + kerbRise;
          const aOuterTop = push(a.at.x, aTopY, a.at.z, 0, 1, 0, KERB_COLOR);
          const cOuterTop = push(c.at.x, cTopY, c.at.z, 0, 1, 0, KERB_COLOR);
          const aInnerTop = push(aInner.x, aInnerTopY, aInner.z, 0, 1, 0, KERB_COLOR);
          const cInnerTop = push(cInner.x, cInnerTopY, cInner.z, 0, 1, 0, KERB_COLOR);
          // Both kerbs face UP whichever side of the road they stand on: one fixed winding left the
          // far-side kerb turned over, so the shader lit it as a downward face and it read as black
          // (owner report 2026-11-16: "one side is cream and other end is black").
          facingTriangle(aOuterTop, cOuterTop, aInnerTop, 0, 1, 0);
          facingTriangle(aInnerTop, cOuterTop, cInnerTop, 0, 1, 0);
          if (detail === 'high') {
            // The little wall the kerb shows to the road (Low skips it, as the spec asks).
            const aWallTop = push(aInner.x, aInnerTopY, aInner.z, -a.x, 0, -a.z, KERB_COLOR);
            const cWallTop = push(cInner.x, cInnerTopY, cInner.z, -c.x, 0, -c.z, KERB_COLOR);
            const aWallLow = push(aInner.x, aInnerBase, aInner.z, -a.x, 0, -a.z, KERB_COLOR);
            const cWallLow = push(cInner.x, cInnerBase, cInner.z, -c.x, 0, -c.z, KERB_COLOR);
            facingTriangle(aWallTop, cWallTop, aWallLow, -a.x, 0, -a.z);
            facingTriangle(aWallLow, cWallTop, cWallLow, -a.x, 0, -a.z);
          }
        }
      }
    }

    // A free end is closed with a kerb across the road, never wider than the road itself (owner
    // request 2026-11-16: the flared pad stuck out at the sides of an end and looked odd). The cap
    // is a kerb strip with a face down to the grass, so an end reads as a neat stop.
    if (edge.structure !== 'tunnel') {
      const capKerb = Math.min(ROAD_LOOK.kerb.widthMeters, halfWidth * 0.4);
      const capRise = ROAD_LOOK.kerb.heightMeters;
      const capFace = [r * 0.6, g * 0.6, b * 0.6] as readonly [number, number, number];
      for (const free of [startFree ? 0 : -1, endFree ? 1 : -1]) {
        if (free < 0) continue;
        const last = free === 0 ? 0 : grid.length - 1;
        const before = free === 0 ? Math.min(1, grid.length - 1) : Math.max(0, grid.length - 2);
        const across = grid[last].map((index, j) => {
          const at = vertexAt(index);
          const behind = vertexAt(grid[before][j]);
          const dx = at.x - behind.x;
          const dz = at.z - behind.z;
          const length = Math.hypot(dx, dz) || 1;
          // Out of the road, past its end (the rows run from the end inwards).
          const outX = dx / length;
          const outZ = dz / length;
          const inboard = (distance: number) => ({ x: at.x - outX * distance, z: at.z - outZ * distance });
          const groundAt = (point: { x: number; z: number }) => world.surfaceHeightAt(point.x / m, point.z / m) + LIFT;
          const inner = inboard(capKerb);
          return {
            at,
            outX,
            outZ,
            base: Math.max(at.y, groundAt(at)),
            // The face stops 2 cm above the GRASS, not above the lifted band.
            lowY: world.surfaceHeightAt(at.x / m, at.z / m) + 0.02,
            inner,
            innerBase: Math.max(at.y, groundAt(inner)),
          };
        });
        const tops: number[] = [];
        const inners: number[] = [];
        const lows: number[] = [];
        for (const point of across) {
          tops.push(push(point.at.x, point.base + capRise, point.at.z, 0, 1, 0, KERB_COLOR));
          inners.push(push(point.inner.x, point.innerBase + capRise, point.inner.z, 0, 1, 0, KERB_COLOR));
          lows.push(push(point.at.x, point.lowY, point.at.z, point.outX, 0, point.outZ, capFace));
        }
        for (let j = 0; j < across.length - 1; j += 1) {
          // The kerb's top faces up; its face looks out of the road, down to the grass.
          facingTriangle(tops[j], tops[j + 1], inners[j], 0, 1, 0);
          facingTriangle(inners[j], tops[j + 1], inners[j + 1], 0, 1, 0);
          facingTriangle(tops[j], lows[j], tops[j + 1], across[j].outX, 0, across[j].outZ);
          facingTriangle(tops[j + 1], lows[j], lows[j + 1], across[j].outX, 0, across[j].outZ);
        }
      }
    }

    // Lane paint: the edge line (dark, so the network reads at far zoom), one line per pair of
    // lanes and a footpath band where the type's own marks ask for one.
    if (edge.structure !== 'tunnel') {
      const dash = ROAD_LOOK.markings.dashMeters;
      const gap = ROAD_LOOK.markings.dashGapMeters;
      /** No paint stands in a junction box, so a lane line never runs through a crossing. */
      const paintInset = (nodeId: string) => {
        const arms = world.roads.edgesAtNode(nodeId);
        const junction = world.roads.junctions.has(nodeId) || arms.length >= 3;
        if (!junction) return 0;
        let widest = 0;
        for (const arm of arms) {
          const armType = roadType(arm.typeId);
          if (armType) widest = Math.max(widest, (armType.widthCells * m) / 2);
        }
        return widest + ROAD_LOOK.markings.junctionInsetMeters;
      };
      let roadLength = 0;
      for (let i = 1; i < stations.length; i += 1) roadLength += Math.hypot(stations[i].x - stations[i - 1].x, stations[i].z - stations[i - 1].z);
      const paintFrom = paintInset(headNode);
      const paintTo = roadLength - paintInset(tailNode);
      for (const line of markingLines(type, halfWidth)) {
        const colour = line.kind === 'walk' ? WALK_COLOR : line.kind === 'edge' ? FAR_EDGE_COLOR : PAINT_COLOR;
        let walked = 0;
        for (let i = 1; i < stations.length; i += 1) {
          const a = stations[i - 1];
          const c = stations[i];
          const step = Math.hypot(c.x - a.x, c.z - a.z);
          if (step === 0) continue;
          const nx = -(c.z - a.z) / step;
          const nz = (c.x - a.x) / step;
          const on = line.kind !== 'dash' || walked % (dash + gap) < dash;
          const start = walked;
          walked += step;
          if (!on) continue;
          if (start < paintFrom || walked > paintTo) continue;
          if (line.kind === 'edge') {
            const over = (p: { x: number; z: number }) => onOtherRoad(p.x + nx * line.offsetMeters, p.z + nz * line.offsetMeters);
            if (over(a) || over(c)) continue;
          }
          const low = line.offsetMeters - line.widthMeters / 2;
          const high = line.offsetMeters + line.widthMeters / 2;
          const aLow = push(a.x + nx * low, paintHeight(i - 1, low), a.z + nz * low, 0, 1, 0, colour);
          const aHigh = push(a.x + nx * high, paintHeight(i - 1, high), a.z + nz * high, 0, 1, 0, colour);
          const cLow = push(c.x + nx * low, paintHeight(i, low), c.z + nz * low, 0, 1, 0, colour);
          const cHigh = push(c.x + nx * high, paintHeight(i, high), c.z + nz * high, 0, 1, 0, colour);
          indices.push(aLow, aHigh, cLow, cLow, aHigh, cHigh);
        }
      }
    }

    // Parking bays: a short tick across the kerb band of each bay (high detail only).
    if (edge.structure !== 'tunnel' && detail === 'high' && hasBays(type)) {
      const spacing = ROAD_LOOK.markings.baySpacingMeters;
      const tick = ROAD_LOOK.markings.bayTickMeters;
      const outer = halfWidth - ROAD_LOOK.markings.edgeInsetMeters;
      let walked = 0;
      for (let i = 1; i < stations.length; i += 1) {
        const a = stations[i - 1];
        const c = stations[i];
        const step = Math.hypot(c.x - a.x, c.z - a.z);
        walked += step;
        if (walked < spacing) continue;
        walked = 0;
        const nx = -(c.z - a.z) / (step || 1);
        const nz = (c.x - a.x) / (step || 1);
        for (const side of [-1, 1]) {
          const from = outer * side;
          const to = Math.max(0, outer - tick) * side;
          const low = from < to ? from : to;
          const high = from < to ? to : from;
          const aLow = push(c.x + nx * low, paintHeight(i, low), c.z + nz * low, 0, 1, 0, PAINT_COLOR);
          const aHigh = push(c.x + nx * high, paintHeight(i, high), c.z + nz * high, 0, 1, 0, PAINT_COLOR);
          const forwardLow = push(
            c.x + nx * low + (c.x - a.x) * 0.02,
            paintHeight(i, low),
            c.z + nz * low + (c.z - a.z) * 0.02,
            0,
            1,
            0,
            PAINT_COLOR,
          );
          const forwardHigh = push(
            c.x + nx * high + (c.x - a.x) * 0.02,
            paintHeight(i, high),
            c.z + nz * high + (c.z - a.z) * 0.02,
            0,
            1,
            0,
            PAINT_COLOR,
          );
          indices.push(aLow, aHigh, forwardLow, forwardLow, aHigh, forwardHigh);
        }
      }
    }

    // Street lamps: every 24 m along the drawn band (not the graph line), on both sides, standing
    // on the kerb. Never in a junction, on a roundabout, over water or on a structure (a bridge and
    // a viaduct already carry their own railing, and the spec asks for lamps on roads, not decks).
    if (!edge.structure) {
      const lamp = ROAD_LOOK.lamp;
      const spots = lampSpots(stations, {
        spacingMeters: lamp.spacingMeters,
        offsetMeters: Math.max(0, halfWidth - lamp.offsetMeters),
        sides: lamp.sides as 'both' | 'left' | 'right',
        staggered: lamp.staggered === true,
      });
      /** The road's drawn height at the station nearest this point, so a lamp stands on its own deck. */
      const deckHeightNear = (x: number, z: number) => {
        let best = 0;
        let near = Infinity;
        for (let i = 0; i < stations.length; i += 1) {
          const distance = Math.hypot(stations[i].x - x, stations[i].z - z);
          if (distance < near) {
            near = distance;
            best = i;
          }
        }
        // The highest point of the band at that station, so a lamp on a cross-slope stands on the
        // drawn road instead of sinking into the high side of it.
        return Math.max(...grid[best].map((index) => vertexAt(index).y));
      };
      for (const spot of spots) {
        if (!lampSpotAllowed(world, spot.x, spot.z, lamp.junctionClearMeters)) continue;
        const baseY = deckHeightNear(spot.x, spot.z);
        const topY = baseY + lamp.heightMeters;
        const angle = Math.atan2(spot.dirZ, spot.dirX);
        column(spot.x, spot.z, angle, baseY, topY, lamp.postMeters, lamp.postMeters, LAMP_COLOR);
        if (detail === 'high') {
          // The arm reaches over the asphalt and a small head hangs under its end.
          const inwardX = -spot.dirZ * spot.side;
          const inwardZ = spot.dirX * spot.side;
          const headX = spot.x + inwardX * lamp.armMeters;
          const headZ = spot.z + inwardZ * lamp.armMeters;
          beam(spot.x, topY, spot.z, headX, topY, headZ, lamp.postMeters * 0.7, lamp.postMeters * 0.7, LAMP_COLOR);
          column(
            headX,
            headZ,
            angle,
            topY - lamp.headThicknessMeters,
            topY - 0.02,
            lamp.headMeters,
            lamp.headMeters * 0.55,
            LAMP_HEAD_COLOR,
          );
          // The head itself is in the sunlit buffer; the night light is a hair bigger, so its
          // panels stand just proud of the metal and switch on at dusk (day-night §2).
          if (glow) {
            glowBox(
              glow,
              headX - half,
              headZ - half,
              topY - lamp.headThicknessMeters - 0.04,
              topY + 0.02,
              lamp.headMeters + 0.06,
              lamp.headMeters * 0.55 + 0.06,
              LAMP_GLOW,
            );
          }
        }
        // The light the lamp throws on the road under its head.
        if (glow && detail === 'high') {
          const poolX = spot.x + spot.dirZ * spot.side * lamp.armMeters * 2.3;
          const poolZ = spot.z - spot.dirX * spot.side * lamp.armMeters * 2.3;
          glowPool(glow, poolX - half, baseY + 0.2, poolZ - half, 4, LAMP_GLOW);
          const headX = spot.x - spot.dirZ * spot.side * lamp.armMeters - half;
          const headZ = spot.z + spot.dirX * spot.side * lamp.armMeters - half;
          const headY = topY - lamp.headThicknessMeters;
          glowCone(glow, headX, headY - 0.05, headZ, baseY + 0.15, 3.4, LAMP_GLOW, 0, 0.14, poolX - half, poolZ - half);
          glowHalo(glow, headX, headY - 0.1, headZ, 1.5, LAMP_GLOW);
        }
      }
    }

    // ---- Structure art (C-2.4). Our own low-poly shapes: railings, piers and tunnel portals.
    if (edge.structure === 'bridge' || edge.structure === 'viaduct') {
      // A low railing wall on both sides of the deck, and a fascia beam under each edge so the deck
      // reads as a slab rather than a floating ribbon (F-2.4).
      const railHeight = STRUCTURE_ART.railingHeightMeters;
      const fascia = STRUCTURE_ART.deckFasciaMeters;
      for (const side of [-1, 1]) {
        const railIndex = side === -1 ? left : right;
        for (let i = 0; i < railIndex.length - 1; i += 1) {
          const a = vertexAt(railIndex[i]);
          const c = vertexAt(railIndex[i + 1]);
          const nx = c.z - a.z;
          const nz = -(c.x - a.x);
          const length = Math.hypot(nx, nz) || 1;
          const normal = [nx / length, 0, nz / length] as const;
          const baseA = push(a.x, a.y, a.z, normal[0], 0, normal[2], CONCRETE_COLOR);
          const topA = push(a.x, a.y + railHeight, a.z, normal[0], 0, normal[2], CONCRETE_COLOR);
          const baseC = push(c.x, c.y, c.z, normal[0], 0, normal[2], CONCRETE_COLOR);
          const topC = push(c.x, c.y + railHeight, c.z, normal[0], 0, normal[2], CONCRETE_COLOR);
          if (side === -1) indices.push(baseA, baseC, topA, baseA, topA, topC);
          else indices.push(baseA, topA, baseC, baseA, topC, topA);
        }
        for (let i = 0; i < railIndex.length - 1; i += 1) {
          const a = vertexAt(railIndex[i]);
          const c = vertexAt(railIndex[i + 1]);
          const nx = c.z - a.z;
          const nz = -(c.x - a.x);
          const length = Math.hypot(nx, nz) || 1;
          const normal = [nx / length, 0, nz / length] as const;
          const topA = push(a.x, a.y, a.z, normal[0], 0, normal[2], CONCRETE_COLOR);
          const lowA = push(a.x, a.y - fascia, a.z, normal[0], 0, normal[2], CONCRETE_COLOR);
          const topC = push(c.x, c.y, c.z, normal[0], 0, normal[2], CONCRETE_COLOR);
          const lowC = push(c.x, c.y - fascia, c.z, normal[0], 0, normal[2], CONCRETE_COLOR);
          if (side === -1) indices.push(topA, topC, lowA, topA, lowA, lowC);
          else indices.push(topA, lowA, topC, topA, lowC, topC);
        }
      }

      // The bridge's own shape follows the span the planner measured, so the art and the pill always
      // agree: beam under 64 m, arch under 128 m, cable-stayed above it (F-2.4).
      if (bridge && waterFrom >= 0 && waterTo > waterFrom) {
        const run = waterRunAlong(world, from, to, mid);
        const style = bridgeStyleForSpan(run?.meters ?? 0)?.id ?? 'beam';
        const span = waterTo - waterFrom;
        const deckAt = (i: number) => vertexAt(grid[i][0]).y;
        const across = (i: number, offset: number) => {
          const before = stations[Math.max(0, i - 1)];
          const after = stations[Math.min(stations.length - 1, i + 1)];
          const length = Math.hypot(after.x - before.x, after.z - before.z) || 1;
          const nx = -(after.z - before.z) / length;
          const nz = (after.x - before.x) / length;
          return { x: stations[i].x + nx * offset, z: stations[i].z + nz * offset };
        };
        const angleAt = (i: number) => {
          const before = stations[Math.max(0, i - 1)];
          const after = stations[Math.min(stations.length - 1, i + 1)];
          return Math.atan2(after.z - before.z, after.x - before.x);
        };
        if (style === 'arch') {
          // Two ribs spring from the water at the banks, rise to just under the deck at midspan and
          // carry the deck on posts (an arch under the deck, not a sag below it).
          const gap = halfWidth + STRUCTURE_ART.archRibMeters / 2;
          const crownBelow = STRUCTURE_ART.archCrownBelowDeckMeters;
          const springAbove = STRUCTURE_ART.archSpringAboveWaterMeters;
          const clearance = STRUCTURE_RULES.bridge.clearanceMeters;
          const every = Math.max(1, Math.round(STRUCTURE_ART.archSpandrelSpacingMeters / STEP));
          for (const offset of [-gap, gap]) {
            let previous: { x: number; y: number; z: number } | null = null;
            const ribY: number[] = [];
            for (let i = waterFrom; i <= waterTo; i += 1) {
              const t = (i - waterFrom) / span;
              const spring = deckAt(i) - clearance + springAbove;
              const crown = deckAt(i) - crownBelow;
              const y = spring + (crown - spring) * Math.sin(Math.PI * t);
              ribY[i] = y;
              const at = across(i, offset);
              if (previous) {
                beam(previous.x, previous.y, previous.z, at.x, y, at.z, STRUCTURE_ART.archRibMeters, STRUCTURE_ART.archRibMeters, CONCRETE_COLOR);
              }
              previous = { x: at.x, y, z: at.z };
            }
            for (let i = waterFrom; i <= waterTo; i += every) {
              const deck = deckAt(i);
              const y = ribY[i] ?? deck - crownBelow;
              if (deck - y < 0.6) continue;
              const at = across(i, offset);
              column(at.x, at.z, angleAt(i), y, deck, 0.5, 0.5, CONCRETE_COLOR);
            }
          }
        }
        if (style === 'cable') {
          // Two pylons on the deck with cables fanning to it on both sides.
          const tops: Array<{ i: number; x: number; y: number; z: number }> = [];
          for (const i of [waterFrom + Math.round(span / 3), waterTo - Math.round(span / 3)]) {
            const at = across(i, 0);
            const deck = deckAt(i);
            const top = deck + STRUCTURE_ART.pylonHeightMeters;
            column(at.x, at.z, angleAt(i), deck, top, STRUCTURE_ART.pylonWidthMeters, STRUCTURE_ART.pylonDepthMeters, PIER_COLOR);
            column(at.x, at.z, angleAt(i), top, top + 1.1, STRUCTURE_ART.pylonWidthMeters + 0.8, STRUCTURE_ART.pylonDepthMeters + 0.8, CONCRETE_COLOR);
            tops.push({ i, x: at.x, y: top + 0.4, z: at.z });
          }
          const step = Math.max(1, Math.round(STRUCTURE_ART.cableSpacingMeters / STEP));
          const reach = Math.max(1, Math.round(STRUCTURE_ART.cableReachMeters / STEP));
          for (const tower of tops) {
            for (const direction of [-1, 1]) {
              for (let n = step; n <= reach; n += step) {
                const i = tower.i + direction * n;
                if (i < waterFrom || i > waterTo) continue;
                const at = across(i, 0);
                beam(tower.x, tower.y - 0.5, tower.z, at.x, deckAt(i) + 0.2, at.z, STRUCTURE_ART.cableThicknessMeters, STRUCTURE_ART.cableThicknessMeters, CABLE_COLOR);
              }
            }
          }
        }
      }
      // Piers every `pierSpacingMeters`, from the ground up to the deck (derived, never saved).
      for (const point of pierPoints(from, to, mid, STRUCTURE_RULES.viaduct.pierSpacingMeters)) {
        let nearest = 0;
        let best = Infinity;
        for (let i = 0; i < stations.length; i += 1) {
          const distance = Math.hypot(stations[i].x - point.x, stations[i].z - point.z);
          if (distance < best) {
            best = distance;
            nearest = i;
          }
        }
        const deckY = vertexAt(grid[nearest][0]).y;
        const groundY = world.surfaceHeightAt(point.x / m, point.z / m);
        if (deckY - groundY < 0.4) continue;
        const before = stations[Math.max(0, nearest - 1)];
        const after = stations[Math.min(stations.length - 1, nearest + 1)];
        const angle = Math.atan2(after.z - before.z, after.x - before.x);
        // Shaft, a cap just under the deck and a footing at the ground, so a pillar reads as a pillar.
        column(point.x, point.z, angle, groundY - 0.4, deckY, STRUCTURE_ART.pierWidthMeters, STRUCTURE_ART.pierDepthMeters, PIER_COLOR);
        column(
          point.x,
          point.z,
          angle,
          deckY - STRUCTURE_ART.pierCapMeters,
          deckY - 0.05,
          STRUCTURE_ART.pierWidthMeters + 1.6,
          STRUCTURE_ART.pierDepthMeters + 1.2,
          CONCRETE_COLOR,
        );
        column(
          point.x,
          point.z,
          angle,
          groundY - 0.6,
          groundY - 0.6 + STRUCTURE_ART.pierFootingMeters,
          STRUCTURE_ART.pierWidthMeters + 2.2,
          STRUCTURE_ART.pierDepthMeters + 1.8,
          PIER_COLOR,
        );
      }
    }
    if (edge.structure === 'tunnel' && design) {
      // A portal at each end: two pillars either side of the opening and a lintel across it.
      const portalHalf = halfWidth + STRUCTURE_ART.portalWidthExtraMeters;
      const ends: Array<{ at: { x: number; z: number }; other: { x: number; z: number }; deckY: number }> = [
        { at: stations[0], other: stations[Math.min(1, stations.length - 1)], deckY: vertexAt(grid[0][0]).y },
        {
          at: stations[stations.length - 1],
          other: stations[Math.max(0, stations.length - 2)],
          deckY: vertexAt(grid[grid.length - 1][0]).y,
        },
      ];
      for (const end of ends) {
        const groundY = world.surfaceHeightAt(end.at.x / m, end.at.z / m);
        const topY = Math.max(groundY, end.deckY) + STRUCTURE_ART.portalHeightMeters;
        const angle = Math.atan2(end.at.z - end.other.z, end.at.x - end.other.x);
        for (const side of [-1, 1]) {
          const px = end.at.x + Math.cos(angle + Math.PI / 2) * side * portalHalf;
          const pz = end.at.z + Math.sin(angle + Math.PI / 2) * side * portalHalf;
          column(px, pz, angle, groundY - 0.6, topY, STRUCTURE_ART.portalDepthMeters, 0.9, PORTAL_COLOR);
        }
        column(end.at.x, end.at.z, angle, topY, topY + 1.1, STRUCTURE_ART.portalDepthMeters, portalHalf * 2, PORTAL_COLOR);
        // A dark mouth inside the frame and two wing walls, so the entrance reads as a way into the
        // ground instead of a free-standing gate on the grass (F-2.4).
        const sideAt = (offset: number) => ({
          x: end.at.x + Math.cos(angle + Math.PI / 2) * offset,
          z: end.at.z + Math.sin(angle + Math.PI / 2) * offset,
        });
        const mouthA = sideAt(portalHalf - 0.3);
        const mouthB = sideAt(-(portalHalf - 0.3));
        const normalX = Math.cos(angle);
        const normalZ = Math.sin(angle);
        const low = groundY + 0.05;
        const high = topY - 1.3;
        const mouth = [
          push(mouthA.x, low, mouthA.z, normalX, 0, normalZ, MOUTH_COLOR),
          push(mouthB.x, low, mouthB.z, normalX, 0, normalZ, MOUTH_COLOR),
          push(mouthB.x, high, mouthB.z, normalX, 0, normalZ, MOUTH_COLOR),
          push(mouthA.x, high, mouthA.z, normalX, 0, normalZ, MOUTH_COLOR),
        ];
        indices.push(mouth[0], mouth[1], mouth[2], mouth[0], mouth[2], mouth[3]);
        for (const side of [-1, 1]) {
          const fromPoint = sideAt(side * portalHalf);
          const outX = Math.cos(angle + Math.PI / 2) * side;
          const outZ = Math.sin(angle + Math.PI / 2) * side;
          beam(
            fromPoint.x + normalX * 0.4,
            groundY + STRUCTURE_ART.portalWingHeightMeters,
            fromPoint.z + normalZ * 0.4,
            fromPoint.x + outX * STRUCTURE_ART.portalWingMeters + normalX * 0.4,
            groundY + 0.05,
            fromPoint.z + outZ * STRUCTURE_ART.portalWingMeters + normalZ * 0.4,
            1,
            1.2,
            PORTAL_COLOR,
          );
        }
      }
    }
  }

  /** Paint a flat triangle that always faces up, whichever way its points were given. */
  const flatTriangle = (a: number, b: number, c: number) => {
    const ax = positions[a * 3];
    const az = positions[a * 3 + 2];
    const bx = positions[b * 3];
    const bz = positions[b * 3 + 2];
    const cx = positions[c * 3];
    const cz = positions[c * 3 + 2];
    const up = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    // A triangle with no area draws nothing (the rings of a pad share their points at the back of
    // its flare), so it is dropped rather than pushed with a meaningless winding.
    if (Math.abs(up) < 1e-9) return;
    if (up > 0) indices.push(a, b, c);
    else indices.push(a, c, b);
  };

  // The join patches: the wedge between the band ends where roads meet, filled by the best road
  // there. It used to be a disc of the road's half width, which stuck out past a bend and read as a
  // blob at the end of a road (owner report 2026-11-16: "why there is a circle at the end"). Filling
  // only the outline of the bands' own end corners keeps the patch inside the asphalt.
  for (const node of world.roads.nodes.values()) {
    const edges = world.roads.edgesAtNode(node.id);
    if (edges.length < 2) continue;
    // A roundabout draws its own ring and island, so the plain join patch is not needed there.
    if (world.roads.junctions.has(node.id)) continue;
    const ends = nodeEnds.get(node.id);
    if (!ends || ends.length < 2) continue;
    const winner = bestAt(node.id);
    if (!winner) continue;
    const edge = world.roads.edges.get(winner);
    const type = edge && roadType(edge.typeId);
    if (!edge || !type) continue;
    const rgb = roadColor(type.color, edge.surface);
    const outline = ends.flatMap((end) => [end.first, end.last]).map((index) => {
      const at = vertexAt(index);
      return { x: at.x, z: at.z, y: at.y + CAP_LIFT };
    });
    const hull = convexHull(outline);
    if (hull.length < 3) continue;
    const midX = hull.reduce((sum, p) => sum + p.x, 0) / hull.length;
    const midZ = hull.reduce((sum, p) => sum + p.z, 0) / hull.length;
    const midY = hull.reduce((sum, p) => sum + p.y, 0) / hull.length;
    const centre = push(midX, midY, midZ, 0, 1, 0, rgb);
    const ring = hull.map((p) => push(p.x, p.y, p.z, 0, 1, 0, rgb));
    for (let k = 0; k < ring.length; k += 1) flatTriangle(centre, ring[k], ring[(k + 1) % ring.length]);

    // The outside of a bend: where the roads leave more than half a turn open, round the corner from
    // one road's edge to the next and carry the kerb round it.
    const turn = Math.PI * 2;
    const sorted = [...ends].sort((p, q) => p.angle - q.angle);
    for (let k = 0; k < sorted.length; k += 1) {
      const from = sorted[k];
      const to = sorted[(k + 1) % sorted.length];
      const open = (((to.angle - from.angle) % turn) + turn) % turn;
      if (open < Math.PI + 0.03) continue;
      /** The corner of a road's end that looks into the opening: `sign` 1 is the side of growing angle. */
      const cornerOf = (end: RoadEnd, sign: number) => {
        const p = vertexAt(end.first);
        const q = vertexAt(end.last);
        const across = (at: { x: number; z: number }) => (Math.cos(end.angle) * (at.z - node.z) - Math.sin(end.angle) * (at.x - node.x)) * sign;
        return across(p) > across(q) ? p : q;
      };
      const start = cornerOf(from, 1);
      const stop = cornerOf(to, -1);
      const startAngle = Math.atan2(start.z - node.z, start.x - node.x);
      const sweep = (((Math.atan2(stop.z - node.z, stop.x - node.x) - startAngle) % turn) + turn) % turn;
      if (sweep > Math.PI) continue;
      const startRadius = Math.hypot(start.x - node.x, start.z - node.z);
      const stopRadius = Math.hypot(stop.x - node.x, stop.z - node.z);
      const pieces = Math.max(1, Math.ceil(sweep / 0.2));
      const kerbWidth = ROAD_LOOK.kerb.widthMeters;
      const kerbRise = ROAD_LOOK.kerb.heightMeters;
      const arc = Array.from({ length: pieces + 1 }, (_, n) => {
        const t = n / pieces;
        const angle = startAngle + sweep * t;
        const radius = startRadius + (stopRadius - startRadius) * t;
        const place = (r: number) => ({ x: node.x + Math.cos(angle) * r, z: node.z + Math.sin(angle) * r });
        const outer = place(radius);
        const inner = place(Math.max(0, radius - kerbWidth));
        const level = start.y + (stop.y - start.y) * t;
        const y = Math.max(level, world.surfaceHeightAt(outer.x / m, outer.z / m) + LIFT);
        return { outer, inner, y };
      });
      const fan = arc.map((p) => push(p.outer.x, p.y + CAP_LIFT, p.outer.z, 0, 1, 0, rgb));
      for (let n = 0; n < pieces; n += 1) flatTriangle(centre, fan[n], fan[n + 1]);
      if (!from.kerbed || !to.kerbed) continue;
      const outers = arc.map((p) => push(p.outer.x, p.y + kerbRise, p.outer.z, 0, 1, 0, KERB_COLOR));
      const inners = arc.map((p) => push(p.inner.x, p.y + kerbRise, p.inner.z, 0, 1, 0, KERB_COLOR));
      for (let n = 0; n < pieces; n += 1) {
        facingTriangle(outers[n], outers[n + 1], inners[n], 0, 1, 0);
        facingTriangle(inners[n], outers[n + 1], inners[n + 1], 0, 1, 0);
      }
    }
  }

  /** A flat disc at (x, z), y = height, in one colour. */
  const disc = (x: number, z: number, radius: number, y: number, rgb: readonly [number, number, number]) => {
    const centre = push(x, y, z, 0, 1, 0, rgb);
    const ring: number[] = [];
    for (let k = 0; k < RING_SEGMENTS; k += 1) {
      const angle = (k / RING_SEGMENTS) * Math.PI * 2;
      ring.push(push(x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius, 0, 1, 0, rgb));
    }
    for (let k = 0; k < RING_SEGMENTS; k += 1) flatTriangle(centre, ring[k], ring[(k + 1) % RING_SEGMENTS]);
  };

  /** A flat ring (an annulus) between two radii, in one colour. */
  const ringShape = (
    x: number,
    z: number,
    inner: number,
    outer: number,
    y: number,
    rgb: readonly [number, number, number],
  ) => {
    const innerRing: number[] = [];
    const outerRing: number[] = [];
    for (let k = 0; k < RING_SEGMENTS; k += 1) {
      const angle = (k / RING_SEGMENTS) * Math.PI * 2;
      innerRing.push(push(x + Math.cos(angle) * inner, y, z + Math.sin(angle) * inner, 0, 1, 0, rgb));
      outerRing.push(push(x + Math.cos(angle) * outer, y, z + Math.sin(angle) * outer, 0, 1, 0, rgb));
    }
    for (let k = 0; k < RING_SEGMENTS; k += 1) {
      const next = (k + 1) % RING_SEGMENTS;
      flatTriangle(innerRing[k], outerRing[k], outerRing[next]);
      flatTriangle(innerRing[k], outerRing[next], innerRing[next]);
    }
  };

  /** A low-poly cone (the tree island's crown) or a short cylinder (a fountain's rim). */
  const cone = (x: number, z: number, baseY: number, radius: number, height: number, rgb: readonly [number, number, number]) => {
    const base: number[] = [];
    for (let k = 0; k < 10; k += 1) {
      const angle = (k / 10) * Math.PI * 2;
      base.push(push(x + Math.cos(angle) * radius, baseY, z + Math.sin(angle) * radius, 0, 1, 0, rgb));
    }
    const tip = push(x, baseY + height, z, 0, 1, 0, rgb);
    for (let k = 0; k < 10; k += 1) {
      const next = (k + 1) % 10;
      // Wound so the skin faces out, otherwise a cone reads as a black blob.
      indices.push(base[k], tip, base[next]);
      flatTriangle(base[k], base[next], push(x, baseY, z, 0, 1, 0, rgb));
    }
  };

  // ---- Roundabouts: the carriageway ring and its centre island (F-2.3) ----
  for (const record of world.roads.junctions.values()) {
    if (record.kind !== 'roundabout') continue;
    const node = world.roads.nodes.get(record.nodeId);
    const size = roundaboutSize(record.size);
    if (!node || !size) continue;
    const winner = bestAt(node.id);
    const entry = winner ? world.roads.edges.get(winner) : undefined;
    const entryType = entry ? roadType(entry.typeId) : undefined;
    const rgb = entry && entryType ? roadColor(entryType.color, entry.surface) : ([0.4, 0.4, 0.4] as const);
    const deck = entry?.profile !== 'follow' && entry && entry.levels.length >= 2 ? entry.levels[0] : null;
    // A roundabout reads as one solid surface, so it sits at the HIGHEST ground under it: on rolling
    // ground a flat disc at the junction's own height let the ground poke through as wedges of grass
    // (owner report 2026-11-15). Roads around it drape as usual and tuck under this surface.
    let top = world.surfaceHeightAt(node.x / m, node.z / m);
    for (let k = 0; k < 24; k += 1) {
      const angle = (k / 24) * Math.PI * 2;
      for (const r of [size.radiusMeters * 0.5, size.radiusMeters]) {
        top = Math.max(top, world.surfaceHeightAt((node.x + Math.cos(angle) * r) / m, (node.z + Math.sin(angle) * r) / m));
      }
    }
    const y = (deck ?? top) + LIFT + CAP_LIFT;
    const islandY = y + ISLAND_LIFT;
    const outer = size.radiusMeters;
    const inner = Math.max(2, size.radiusMeters - size.ringMeters);
    // The carriageway is filled all the way to the circle, and the island sits on top of it: an arm
    // that arrives slightly off-centre (a two-cell road's band is half a cell to one side) then
    // cannot leave a wedge of grass or a spike of asphalt inside the ring (owner report 2026-11-15).
    // A little wider than the rule's radius: the arms are cut at exactly that radius, so their cut
    // edge tucks under the asphalt instead of showing as a notch on the circle.
    disc(node.x, node.z, outer + 0.4, y, rgb as readonly [number, number, number]);
    // The centre island: our own three designs, all drawn from flat shapes and one small mesh.
    const island = ISLAND_COLORS[record.island] ?? ISLAND_COLORS.grass;
    disc(node.x, node.z, inner, islandY, island);
    if (record.island === 'tree') {
      // Our own low-poly tree: a short trunk and a faceted crown, sized to the island.
      const trunkRadius = Math.max(0.4, inner * 0.09);
      const crownBase = islandY + Math.max(2.5, inner * 0.32);
      const crownTip = islandY + Math.max(7, inner * 0.95);
      const crownRadius = Math.max(2.6, inner * 0.62);
      cone(node.x, node.z, islandY, trunkRadius, crownBase - islandY, TRUNK_COLOR);
      const sides = 9;
      const lower: number[] = [];
      for (let k = 0; k < sides; k += 1) {
        const angle = (k / sides) * Math.PI * 2;
        lower.push(push(node.x + Math.cos(angle) * crownRadius, crownBase, node.z + Math.sin(angle) * crownRadius, 0, 1, 0, CROWN_COLOR));
      }
      const tip = push(node.x, crownTip, node.z, 0, 1, 0, CROWN_COLOR);
      const centre = push(node.x, crownBase, node.z, 0, 1, 0, CROWN_COLOR);
      for (let k = 0; k < sides; k += 1) {
        const next = (k + 1) % sides;
        indices.push(lower[k], tip, lower[next]);
        flatTriangle(lower[k], lower[next], centre);
      }
    } else if (record.island === 'fountain') {
      const basin = Math.max(1.5, inner - 1.4);
      ringShape(node.x, node.z, basin, inner, islandY + 0.02, STONE_COLOR);
      disc(node.x, node.z, basin, islandY + 0.04, WATER_COLOR);
      cone(node.x, node.z, islandY + 0.04, Math.max(0.6, basin * 0.22), 1.6, WATER_COLOR);
    }
  }

  // ---- Crosswalk paint on every arm of a plain junction except a highway arm (F-2.3) ----
  const paint = JUNCTION_RULES.crosswalk;
  const paintRgb = (() => {
    const n = parseInt(paint.color.slice(1), 16);
    return [toLinear(((n >> 16) & 255) / 255), toLinear(((n >> 8) & 255) / 255), toLinear((n & 255) / 255)] as const;
  })();
  /** Distance from a point to a road's drawn centre line, in map metres. */
  const distanceToRoad = (x: number, z: number, path: Array<{ x: number; z: number }>) => {
    let best = Infinity;
    for (let i = 1; i < path.length; i += 1) {
      const a = path[i - 1];
      const b = path[i];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const lengthSq = dx * dx + dz * dz;
      const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lengthSq));
      best = Math.min(best, Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t)));
    }
    return best;
  };

  for (const node of world.roads.nodes.values()) {
    const record = world.roads.junctions.get(node.id);
    // A roundabout keeps its arms' crosswalks (junctions.md: "every arm except highways"); the
    // plain crosswalk loop is skipped only for a junction record of another kind (none today).
    if (record && record.kind !== 'roundabout') continue;
    // A zebra never sits on a roundabout's ring: its band must start past the circle (C-2.6b).
    const ringRadius = record ? (roundaboutSize(record.size)?.radiusMeters ?? 0) : 0;
    const edges = world.roads.edgesAtNode(node.id);
    if (edges.length < 3) continue;
    // Every arm as it is DRAWN: the tangent it leaves the node on (a curved arm must not be read as
    // a chord), its band's half width, and the half-cell side shift edgePath gives a two-cell road.
    const arms = [];
    for (const edge of edges) {
      const from = world.roads.nodes.get(edge.from);
      const to = world.roads.nodes.get(edge.to);
      const type = roadType(edge.typeId);
      if (!from || !to || !type) continue;
      const other = edge.from === node.id ? to : from;
      const mid = edge.curve ? { x: edge.curve.cx, z: edge.curve.cz } : null;
      const dir = endDirection(from, to, mid, edge.from === node.id);
      const normalX = -dir.z;
      const normalZ = dir.x;
      // Same order and same normal as edgePath: a two-cell band sits half a cell to the LEFT of the
      // path's low → high direction.
      const lowIsNode = !(other.x < node.x || (other.x === node.x && other.z < node.z));
      const shift = (((type.widthCells - 1) * m) / 2) * (lowIsNode ? 1 : -1);
      const path = edgePath(from, to, mid, type.widthCells, STEP);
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
      });
    }

    for (const arm of arms) {
      const { edge } = arm;
      if (edge.typeId === 'highway') continue;
      const halfWidth = arm.halfWidth;
      const others = arms.filter((item) => item.edge.id !== edge.id);
      // A zebra is one straight band across the arm, so every bar shares its start. The start is the
      // nearest place where the WHOLE band is off the asphalt of every other arm. "Half the widest
      // road" is not that place: a two-cell road is drawn half a cell to one side of the node line,
      // so on a wide crossing its asphalt reaches further on one side than the other (owner report
      // 2026-11-16: stripes laid inside the junction where two wide roads crossed).
      const samples: number[] = [];
      const acrossCount = Math.max(2, Math.ceil((halfWidth * 2) / 2));
      for (let i = 0; i <= acrossCount; i += 1) samples.push(-halfWidth + (halfWidth * 2 * i) / acrossCount);
      const bandClearAt = (start: number) => {
        for (const depth of [start, start + paint.depthMeters]) {
          for (const offset of samples) {
            const x = node.x + arm.shiftX + arm.dirX * depth + arm.normalX * offset;
            const z = node.z + arm.shiftZ + arm.dirZ * depth + arm.normalZ * offset;
            if (ringRadius > 0 && Math.hypot(x - node.x, z - node.z) <= ringRadius + 0.5) return false;
            if (others.some((otherArm) => distanceToRoad(x, z, otherArm.path) <= otherArm.halfWidth + 0.05)) return false;
          }
        }
        return true;
      };
      let clear = -1;
      const reach = Math.min(arm.length, 60);
      for (let start = 0; start <= reach; start += 0.1) {
        if (bandClearAt(start)) {
          clear = start;
          break;
        }
      }
      if (clear < 0) continue;
      const bandStart = clear + paint.startMeters;
      const bandEnd = bandStart + paint.depthMeters;
      if (bandEnd > arm.length - 0.5) continue;
      const centreX = node.x + arm.shiftX;
      const centreZ = node.z + arm.shiftZ;
      const length = arm.length;
      const design =
        edge.profile !== 'follow' && edge.levels.length >= 2
          ? [edge.levels[0], edge.levels[edge.levels.length - 1]]
          : null;
      /** The height the paint sits on: the road's deck when it has one, else the ground. */
      const deckAt = (distance: number, x: number, z: number) => {
        if (!design) return world.surfaceHeightAt(x / m, z / m) + LIFT + PAINT_LIFT;
        const along = edge.from === node.id ? distance / length : 1 - distance / length;
        return design[0] + (design[1] - design[0]) * along + LIFT + PAINT_LIFT;
      };
      // Bars run WITH the traffic (along the arm) and are spread across the road, so every bar stays
      // inside the asphalt of its own arm.
      const step = paint.barMeters + paint.barGapMeters;
      const bars = Math.max(1, Math.floor((halfWidth * 2 - paint.barGapMeters) / step));
      const used = bars * paint.barMeters + (bars - 1) * paint.barGapMeters;
      const firstOffset = -used / 2 + paint.barMeters / 2;
      for (let bar = 0; bar < bars; bar += 1) {
        const offset = firstOffset + bar * step;
        const inner = offset - paint.barMeters / 2;
        const outer = offset + paint.barMeters / 2;
        const corners = [
          {
            x: centreX + arm.dirX * bandStart + arm.normalX * inner,
            z: centreZ + arm.dirZ * bandStart + arm.normalZ * inner,
          },
          {
            x: centreX + arm.dirX * bandStart + arm.normalX * outer,
            z: centreZ + arm.dirZ * bandStart + arm.normalZ * outer,
          },
          {
            x: centreX + arm.dirX * bandEnd + arm.normalX * outer,
            z: centreZ + arm.dirZ * bandEnd + arm.normalZ * outer,
          },
          {
            x: centreX + arm.dirX * bandEnd + arm.normalX * inner,
            z: centreZ + arm.dirZ * bandEnd + arm.normalZ * inner,
          },
        ];
        // On a curved arm the outer bar can land past the kerb: leave it out.
        if (corners.some((corner) => !insideBand(corner.x, corner.z, arm.path, halfWidth))) continue;
        const points = corners.map((corner, index) =>
          push(
            corner.x,
            deckAt(index < 2 ? bandStart : bandEnd, corner.x, corner.z),
            corner.z,
            0,
            1,
            0,
            paintRgb,
          ),
        );
        flatTriangle(points[0], points[1], points[2]);
        flatTriangle(points[0], points[2], points[3]);
      }
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    colors: new Float32Array(colors),
    indices: new Uint32Array(indices),
  };
}
