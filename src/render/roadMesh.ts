import { edgePath } from '../engine/roadCurve';
import { ROAD_TYPES, roadType } from '../engine/roads';
import type { TerrainWorld } from '../engine/world';
import type { MeshData } from './terrainMesh';

/** How far the surface floats above the ground, so it never sinks into a hill. */
const LIFT = 0.12;
/** How finely a road's line is sampled. */
const STEP = 3;
/** The join patch sits a hair above the band so the two never flicker against each other. */
const CAP_LIFT = 0.01;
/** Sides of a join patch (a disc), so an angled join leaves no bare wedge (P2-B-14). */
const CAP_SIDES = 16;
/**
 * A free road end is drawn half a cell past its last point, so the surface reaches the far edge of
 * its end tile instead of stopping in the middle of it (owner report 2026-11-15). A joined end is
 * not extended: the join patch there fills the corner.
 */
const END_EXTENSION = 0.5;

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const COLORS = new Map(
  ROAD_TYPES.map((type) => {
    const n = parseInt(type.color.slice(1), 16);
    return [type.id, [toLinear(((n >> 16) & 255) / 255), toLinear(((n >> 8) & 255) / 255), toLinear((n & 255) / 255)] as const];
  }),
);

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
 * Lamps, kerbs and markings still come with step 2.5.
 */
export function buildRoadMesh(world: TerrainWorld): MeshData {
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

  /** How busy a point is: 0 = a free road end, otherwise how many roads meet there. */
  const meeting = (nodeId: string) => world.roads.edgesAtNode(nodeId).length;

  /** The best road at a point draws the join patch there, so two types never stack two greys. */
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
    const [r, g, b] = COLORS.get(edge.typeId) ?? [0.4, 0.4, 0.4];
    const rgb = [r, g, b] as const;
    // A road with a chosen height profile (C-2.2.4) runs at its design height instead of on the ground.
    const design: [number, number] | null =
      edge.profile !== 'follow' && edge.levels.length >= 2 ? [edge.levels[0], edge.levels[edge.levels.length - 1]] : null;
    const deckAt = (t: number) => (design ? design[0] + (design[1] - design[0]) * t : 0);
    const heightAt = (t: number, x: number, z: number) => (design ? deckAt(t) : world.heightAt(x / m, z / m)) + LIFT;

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

    // The two rails of the band.
    const left: number[] = [];
    const right: number[] = [];
    for (let i = 0; i < stations.length; i += 1) {
      const before = stations[Math.max(0, i - 1)];
      const after = stations[Math.min(stations.length - 1, i + 1)];
      const length = Math.hypot(after.x - before.x, after.z - before.z) || 1;
      const nx = (-(after.z - before.z) / length) * halfWidth;
      const nz = ((after.x - before.x) / length) * halfWidth;
      const t = stations.length === 1 ? 0 : i / (stations.length - 1);
      for (const side of [-1, 1]) {
        const px = stations[i].x + nx * side;
        const pz = stations[i].z + nz * side;
        const index = push(px, heightAt(t, px, pz), pz, 0, 1, 0, rgb);
        if (side === -1) left.push(index);
        else right.push(index);
      }
    }
    for (let i = 0; i < left.length - 1; i += 1) {
      indices.push(left[i], right[i], left[i + 1], right[i], right[i + 1], left[i + 1]);
    }

    // A raised road gets a plain bank down to the ground on each side, so it does not float.
    // Walls and proper banks arrive with the side treatment art in a later update.
    if (!design) continue;
    for (const side of [-1, 1]) {
      const rail = side === -1 ? left : right;
      for (let i = 0; i < rail.length - 1; i += 1) {
        const a = { x: positions[rail[i] * 3] + half, z: positions[rail[i] * 3 + 2] + half, y: positions[rail[i] * 3 + 1] };
        const c = { x: positions[rail[i + 1] * 3] + half, z: positions[rail[i + 1] * 3 + 2] + half, y: positions[rail[i + 1] * 3 + 1] };
        const groundA = world.heightAt(a.x / m, a.z / m) + LIFT;
        const groundB = world.heightAt(c.x / m, c.z / m) + LIFT;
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
  }

  // The join patches: a round patch at every point where roads meet, drawn by the best road there.
  for (const node of world.roads.nodes.values()) {
    const edges = world.roads.edgesAtNode(node.id);
    if (edges.length < 2) continue;
    const winner = bestAt(node.id);
    if (!winner) continue;
    const edge = world.roads.edges.get(winner);
    const type = edge && roadType(edge.typeId);
    if (!edge || !type) continue;
    const radius = (type.widthCells * m) / 2;
    const [r, g, b] = COLORS.get(edge.typeId) ?? [0.4, 0.4, 0.4];
    const rgb = [r, g, b] as const;
    const design: [number, number] | null =
      edge.profile !== 'follow' && edge.levels.length >= 2 ? [edge.levels[0], edge.levels[edge.levels.length - 1]] : null;
    // Which end of the winning edge this point is: that is where its height line is read.
    const atStart = edge.from === node.id;
    const deck = design ? (atStart ? design[0] : design[1]) + LIFT + CAP_LIFT : null;
    const centreY = (deck ?? world.heightAt(node.x / m, node.z / m) + LIFT) + CAP_LIFT;
    const centre = push(node.x, centreY, node.z, 0, 1, 0, rgb);
    const ring: number[] = [];
    for (let k = 0; k < CAP_SIDES; k += 1) {
      const angle = (k / CAP_SIDES) * Math.PI * 2;
      const px = node.x + Math.cos(angle) * radius;
      const pz = node.z + Math.sin(angle) * radius;
      ring.push(push(px, deck ?? world.heightAt(px / m, pz / m) + LIFT + CAP_LIFT, pz, 0, 1, 0, rgb));
    }
    // Wound to face up (the old winding faced down and showed as a black disc, F-04).
    for (let k = 0; k < CAP_SIDES; k += 1) {
      indices.push(centre, ring[(k + 1) % CAP_SIDES], ring[k]);
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    colors: new Float32Array(colors),
    indices: new Uint32Array(indices),
  };
}
