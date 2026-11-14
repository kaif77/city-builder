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

  for (const edge of world.roads.edges.values()) {
    const from = world.roads.nodes.get(edge.from);
    const to = world.roads.nodes.get(edge.to);
    const type = roadType(edge.typeId);
    if (!from || !to || !type) continue;
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    if (length === 0) continue;
    const dx = (to.x - from.x) / length;
    const dz = (to.z - from.z) / length;
    // Ribbon a little narrower than the cells it claims, so a lane edge stays visible.
    const halfWidth = (type.widthCells * m) / 2 - 0.6;
    const nx = -dz * halfWidth;
    const nz = dx * halfWidth;
    // Wide roads sit one cell to one side of the centre line (see segmentCells), so shift the ribbon too.
    const odd = type.widthCells >= 2;
    let sx = 0;
    let sz = 0;
    if (odd) {
      let ox = dx;
      let oz = dz;
      if (ox < 0 || (ox === 0 && oz < 0)) {
        ox = -ox;
        oz = -oz;
      }
      const px = -oz;
      const pz = ox;
      sx = (Math.abs(px) > 0.38 ? Math.sign(px) : 0) * (m / 2) * (type.widthCells - 1);
      sz = (Math.abs(pz) > 0.38 ? Math.sign(pz) : 0) * (m / 2) * (type.widthCells - 1);
    }
    const [r, g, b] = COLORS.get(edge.typeId) ?? [0.4, 0.4, 0.4];
    const count = Math.max(1, Math.ceil(length / STEP));
    const base = positions.length / 3;
    for (let i = 0; i <= count; i += 1) {
      const t = i / count;
      const x = from.x + (to.x - from.x) * t + sx;
      const z = from.z + (to.z - from.z) * t + sz;
      for (const side of [-1, 1]) {
        const px = x + nx * side;
        const pz = z + nz * side;
        const y = world.heightAt(px / m, pz / m) + LIFT;
        positions.push(px - half, y, pz - half);
        normals.push(0, 1, 0);
        colors.push(r, g, b);
      }
    }
    for (let i = 0; i < count; i += 1) {
      const a = base + i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    // A round cap where this edge meets another road, so angled joins leave no bare wedge (P2-B-14).
    for (const [node, nodeEdges] of [[from, world.roads.edgesAtNode(from.id)], [to, world.roads.edgesAtNode(to.id)]] as const) {
      if (nodeEdges.length < 2) continue;
      const cx = node.x + sx;
      const cz = node.z + sz;
      const centre = positions.length / 3;
      const cy = world.heightAt(cx / m, cz / m) + LIFT + CAP_LIFT;
      positions.push(cx - half, cy, cz - half);
      normals.push(0, 1, 0);
      colors.push(r, g, b);
      for (let k = 0; k < CAP_SIDES; k += 1) {
        const angle = (k / CAP_SIDES) * Math.PI * 2;
        const px = cx + Math.cos(angle) * halfWidth;
        const pz = cz + Math.sin(angle) * halfWidth;
        positions.push(px - half, world.heightAt(px / m, pz / m) + LIFT + CAP_LIFT, pz - half);
        normals.push(0, 1, 0);
        colors.push(r, g, b);
      }
      for (let k = 0; k < CAP_SIDES; k += 1) {
        indices.push(centre, centre + 1 + k, centre + 1 + ((k + 1) % CAP_SIDES));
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
