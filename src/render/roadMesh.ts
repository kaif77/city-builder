import { edgePath, endDirection } from '../engine/roadCurve';
import { ROAD_TYPES, roadType } from '../engine/roads';
import type { TerrainWorld } from '../engine/world';
import type { MeshData } from './terrainMesh';

const LIFT = 0.12;
const STEP = 3;
const CAP_LIFT = 0.01;
const CAP_SIDES = 14;

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const COLORS = new Map(
  ROAD_TYPES.map((type) => {
    const n = parseInt(type.color.slice(1), 16);
    return [type.id, [toLinear(((n >> 16) & 255) / 255), toLinear(((n >> 8) & 255) / 255), toLinear((n & 255) / 255)] as const];
  }),
);

/**
 * A draped ribbon for every road edge, following the ground. Plain colour per
 * road type for now; lamps, kerbs and markings come with step 2.5.
 */
export function buildRoadMesh(world: TerrainWorld): MeshData {
  const m = world.cellMeters;
  const half = world.areaMeters / 2;
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  // The best road at a node draws the cap there, so two different types do not stack two greys (RT-09).
  const bestAt = (nodeId: string) => {
    let best: { id: string; rank: number } | null = null;
    for (const other of world.roads.edgesAtNode(nodeId)) {
      const rank = roadType(other.typeId)?.upgradeRank ?? 0;
      if (!best || rank > best.rank || (rank === best.rank && other.id < best.id)) best = { id: other.id, rank };
    }
    return best?.id;
  };
  const direction = (edgeId: string, nodeId: string): { x: number; z: number } | null => {
    const other = world.roads.edges.get(edgeId);
    const a = other && world.roads.nodes.get(other.from);
    const b = other && world.roads.nodes.get(other.to);
    if (!other || !a || !b) return null;
    return endDirection(a, b, other.curve ? { x: other.curve.cx, z: other.curve.cz } : null, other.from === nodeId);
  };
  /** Two roads that meet in a straight line (a rounded corner, a long road cut in two) need no cap. */
  const smoothJoin = (nodeId: string): boolean => {
    const here = world.roads.edgesAtNode(nodeId);
    if (here.length !== 2 || here[0].typeId !== here[1].typeId) return false;
    const d0 = direction(here[0].id, nodeId);
    const d1 = direction(here[1].id, nodeId);
    return Boolean(d0 && d1 && d0.x * d1.x + d0.z * d1.z < -0.985);
  };

  for (const edge of world.roads.edges.values()) {
    const from = world.roads.nodes.get(edge.from);
    const to = world.roads.nodes.get(edge.to);
    const type = roadType(edge.typeId);
    if (!from || !to || !type) continue;
    if (Math.hypot(to.x - from.x, to.z - from.z) === 0) continue;
    // Ribbon a little narrower than the cells it claims, so a lane edge stays visible.
    const halfWidth = (type.widthCells * m) / 2 - 0.6;
    const mid = edge.curve ? { x: edge.curve.cx, z: edge.curve.cz } : null;
    // The same line the road claims its cells along (wide roads sit half a cell to one side).
    const path = edgePath(from, to, mid, type.widthCells, STEP);
    const [r, g, b] = COLORS.get(edge.typeId) ?? [0.4, 0.4, 0.4];
    // A road with a chosen height profile (C-2.2.4) runs at its design height instead of on the ground.
    const design: [number, number] | null =
      edge.profile !== 'follow' && edge.levels.length >= 2 ? [edge.levels[0], edge.levels[edge.levels.length - 1]] : null;
    const deckAt = (t: number) => (design ? design[0] + (design[1] - design[0]) * t : 0);
    const base = positions.length / 3;
    const rim: Array<{ x: number; z: number; y: number; ground: number }>[] = [[], []];
    for (let i = 0; i < path.length; i += 1) {
      const before = path[Math.max(0, i - 1)];
      const after = path[Math.min(path.length - 1, i + 1)];
      const length = Math.hypot(after.x - before.x, after.z - before.z) || 1;
      const nx = (-(after.z - before.z) / length) * halfWidth;
      const nz = ((after.x - before.x) / length) * halfWidth;
      const t = path.length === 1 ? 0 : i / (path.length - 1);
      const deck = deckAt(t);
      for (const side of [-1, 1]) {
        const px = path[i].x + nx * side;
        const pz = path[i].z + nz * side;
        const ground = world.heightAt(px / m, pz / m);
        const y = (design ? deck : ground) + LIFT;
        positions.push(px - half, y, pz - half);
        normals.push(0, 1, 0);
        colors.push(r, g, b);
        rim[side === -1 ? 0 : 1].push({ x: px, z: pz, y, ground });
      }
    }
    for (let i = 0; i < path.length - 1; i += 1) {
      const a = base + i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    // A raised road gets a plain bank down to the ground on each side, so it does not float.
    // Walls and proper banks are drawn with the side treatment art in a later update.
    if (design) {
      rim.forEach((side, index) => {
        const flip = index === 0;
        for (let i = 0; i < side.length - 1; i += 1) {
          const a = side[i];
          const c = side[i + 1];
          if (a.y - a.ground < 0.05 && c.y - c.ground < 0.05) continue;
          const start = positions.length / 3;
          positions.push(
            a.x - half, a.y, a.z - half,
            a.x - half, a.ground, a.z - half,
            c.x - half, c.y, c.z - half,
            c.x - half, c.ground, c.z - half,
          );
          const nx = c.z - a.z;
          const nz = -(c.x - a.x);
          const len = Math.hypot(nx, nz) || 1;
          for (let k = 0; k < 4; k += 1) {
            normals.push(nx / len, 0, nz / len);
            colors.push(r * 0.6, g * 0.6, b * 0.6);
          }
          if (flip) indices.push(start, start + 2, start + 1, start + 1, start + 2, start + 3);
          else indices.push(start, start + 1, start + 2, start + 1, start + 3, start + 2);
        }
      });
    }
    // A round cap where this edge meets another road, so angled joins leave no bare wedge (P2-B-14).
    const ends: Array<[string, { x: number; z: number }]> = [];
    // `path` runs low end to high end: say which node each end belongs to.
    const lowIsFrom = !(to.x < from.x || (to.x === from.x && to.z < from.z));
    ends.push([lowIsFrom ? from.id : to.id, path[0]], [lowIsFrom ? to.id : from.id, path[path.length - 1]]);
    for (const [nodeId, at] of ends) {
      if (world.roads.edgesAtNode(nodeId).length < 2) continue;
      if (bestAt(nodeId) !== edge.id || smoothJoin(nodeId)) continue;
      const centre = positions.length / 3;
      const cy = (design ? deckAt(at === path[0] ? 0 : 1) : world.heightAt(at.x / m, at.z / m)) + LIFT + CAP_LIFT;
      positions.push(at.x - half, cy, at.z - half);
      normals.push(0, 1, 0);
      colors.push(r, g, b);
      for (let k = 0; k < CAP_SIDES; k += 1) {
        const angle = (k / CAP_SIDES) * Math.PI * 2;
        const px = at.x + Math.cos(angle) * halfWidth;
        const pz = at.z + Math.sin(angle) * halfWidth;
        positions.push(px - half, world.heightAt(px / m, pz / m) + LIFT + CAP_LIFT, pz - half);
        normals.push(0, 1, 0);
        colors.push(r, g, b);
      }
      // Wound to face up, like the ribbon (the old winding faced down and showed as a black disc, F-04).
      for (let k = 0; k < CAP_SIDES; k += 1) {
        indices.push(centre, centre + 1 + ((k + 1) % CAP_SIDES), centre + 1 + k);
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
