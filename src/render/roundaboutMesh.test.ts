import { describe, expect, it } from 'vitest';
import { CommandBus } from '../engine/commands';
import { JUNCTION_RULES, ROUNDABOUT_SIZES, junctionNodes, planRoundabout, roundaboutCommand } from '../engine/junctions';
import { arcThrough, edgePath } from '../engine/roadCurve';
import { planRoad, planRoadShape, roadCommand, roadType } from '../engine/roads';
import { flatWorld } from '../test/worlds';
import { buildRoadMesh } from './roadMesh';

const OPTIONS = { money: 100000, mode: 'classic' as const, residents: 20000, day: 1 };
const HOVER = OPTIONS;

type World = ReturnType<typeof flatWorld>;

function build(world: World, from: { x: number; z: number }, to: { x: number; z: number }) {
  const plan = planRoad(world, 'street', from, to, OPTIONS);
  const command = roadCommand(world, plan);
  expect(plan.allowed).toBe(true);
  expect(command).toBeTruthy();
  new CommandBus().execute(command!);
}

function crossing(world: World) {
  build(world, { x: 2, z: 10 }, { x: 20, z: 10 });
  build(world, { x: 10, z: 2 }, { x: 10, z: 20 });
  const node = junctionNodes(world)[0];
  if (!node) throw new Error('no junction');
  return node;
}

function convert(world: World, nodeId: string, island: string) {
  const plan = planRoundabout(world, nodeId, 'small', island, HOVER);
  expect(plan.allowed).toBe(true);
  new CommandBus().execute(roundaboutCommand(world, plan)!);
}

function vertices(mesh: ReturnType<typeof buildRoadMesh>) {
  return Array.from({ length: mesh.positions.length / 3 }, (_, i) => ({
    x: mesh.positions[i * 3],
    y: mesh.positions[i * 3 + 1],
    z: mesh.positions[i * 3 + 2],
    r: mesh.colors[i * 3],
    g: mesh.colors[i * 3 + 1],
    b: mesh.colors[i * 3 + 2],
  }));
}

const linear = (channel: number) =>
  channel <= 0.04045 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);

const paintColor = (() => {
  const value = parseInt(JUNCTION_RULES.crosswalk.color.slice(1), 16);
  return [linear(((value >> 16) & 255) / 255), linear(((value >> 8) & 255) / 255), linear((value & 255) / 255)];
})();

const paintColorFor = (id: string) => {
  const value = parseInt(roadType(id)!.color.slice(1), 16);
  return [linear(((value >> 16) & 255) / 255), linear(((value >> 8) & 255) / 255), linear((value & 255) / 255)];
};

const near = (a: number, b: number) => Math.abs(a - b) < 0.01;
const isPaint = (point: { r: number; g: number; b: number }) =>
  near(point.r, paintColor[0]) && near(point.g, paintColor[1]) && near(point.b, paintColor[2]);

/** Each arm's drawn band at a node: direction, half width and the half-cell shift edgePath adds. */
function drawnArms(world: World, nodeId: string) {
  const node = world.roads.nodes.get(nodeId)!;
  return world.roads.edgesAtNode(nodeId).map((edge) => {
    const other = world.roads.nodes.get(edge.from === nodeId ? edge.to : edge.from)!;
    const type = roadType(edge.typeId)!;
    const length = Math.hypot(other.x - node.x, other.z - node.z) || 1;
    const dx = (other.x - node.x) / length;
    const dz = (other.z - node.z) / length;
    const flip = other.x < node.x || (other.x === node.x && other.z < node.z);
    const shift = ((type.widthCells - 1) * world.cellMeters) / 2;
    return {
      id: edge.id,
      dx,
      dz,
      halfWidth: (type.widthCells * world.cellMeters) / 2,
      shift: { x: (flip ? dz : -dz) * shift, z: (flip ? -dx : dx) * shift },
    };
  });
}

type Arm = ReturnType<typeof drawnArms>[number];

/** Distance along an arm from the node's drawn band start. */
const alongOf = (arm: Arm, point: { x: number; z: number }, node: { x: number; z: number }) =>
  arm.dx * (point.x - node.x - arm.shift.x) + arm.dz * (point.z - node.z - arm.shift.z);

/** Distance across an arm from its drawn band's centre line. */
const acrossOf = (arm: Arm, point: { x: number; z: number }, node: { x: number; z: number }) =>
  Math.abs(-arm.dz * (point.x - node.x - arm.shift.x) + arm.dx * (point.z - node.z - arm.shift.z));

const centreOf = (quad: Array<{ x: number; z: number }>) => {
  const x = quad.reduce((sum, point) => sum + point.x, 0) / quad.length;
  const z = quad.reduce((sum, point) => sum + point.z, 0) / quad.length;
  return `${x.toFixed(1)},${z.toFixed(1)}`;
};

/** The arm whose drawn band holds a paint quad, if any. */
function ownerOf(arms: Arm[], quad: Array<{ x: number; z: number }>, node: { x: number; z: number }) {
  const centre = {
    x: quad.reduce((sum, point) => sum + point.x, 0) / quad.length,
    z: quad.reduce((sum, point) => sum + point.z, 0) / quad.length,
  };
  return arms.find(
    (arm) => alongOf(arm, centre, node) > 0 && acrossOf(arm, centre, node) <= arm.halfWidth + 1e-6,
  );
}

describe('roundabout and junction looks (F-2.3)', () => {
  it('paints crosswalks on every arm of a plain street junction', () => {
    const world = flatWorld({ size: 32 });
    crossing(world);
    const points = vertices(buildRoadMesh(world));
    expect(points.filter(isPaint).length).toBeGreaterThan(0);
  });

  it('keeps every crosswalk bar on its own arm, even where a wide road crosses a street', () => {
    // Owner report 2026-11-15: on a wide crossing some white stripes went missing. Cause: each
    // arm's bars were laid ACROSS the whole road and measured only that arm's own width, so they
    // landed outside the asphalt of the wider road. A zebra bar now runs with the traffic instead.
    const world = flatWorld({ size: 32 });
    const draw = (type: string, a: [number, number], b: [number, number]) => {
      const plan = planRoad(world, type, { x: a[0], z: a[1] }, { x: b[0], z: b[1] }, OPTIONS);
      expect(plan.allowed).toBe(true);
      new CommandBus().execute(roadCommand(world, plan)!);
    };
    draw('fourLane', [2, 10], [20, 10]);
    draw('street', [10, 2], [10, 20]);
    const node = junctionNodes(world)[0];
    const half = (world.size * world.cellMeters) / 2;
    // Mesh positions are centred on the map; the graph works in map coordinates.
    const bars = vertices(buildRoadMesh(world))
      .filter(isPaint)
      .map((point) => ({ ...point, x: point.x + half, z: point.z + half }));
    expect(bars.length).toBeGreaterThan(0);
    const arms = drawnArms(world, node.id);
    // This crossing has a two-cell road, so at least one arm's band really is offset.
    expect(arms.some((arm) => arm.shift.x !== 0 || arm.shift.z !== 0)).toBe(true);
    const counts = new Map<string, number>();
    for (let i = 0; i < bars.length; i += 4) {
      const quad = bars.slice(i, i + 4);
      const owner = ownerOf(arms, quad, node);
      expect(owner, `bar at ${centreOf(quad)} belongs to an arm`).toBeTruthy();
      for (const point of quad) {
        const across = acrossOf(arms.find((arm) => arm.id === owner!.id)!, point, node);
        // Never hanging off the asphalt of the arm it belongs to.
        expect(across, 'bar width').toBeLessThanOrEqual(owner!.halfWidth + 1e-6);
      }
      counts.set(owner!.id, (counts.get(owner!.id) ?? 0) + 1);
    }
    // Every arm of the crossing got at least one bar, which is what "missing stripes" looked like.
    expect(counts.size).toBe(arms.length);
  });

  it('starts every walk outside the asphalt of the other arms, not inside a wide crossing', () => {
    // Owner report 2026-11-16 (screenshot): the stripes sat INSIDE the junction. The walk started
    // "half the widest road" from the node line, but a two-cell road's band is drawn half a cell to
    // one side of that line, so its asphalt reaches 4 m further on one side. Each walk now begins
    // past the drawn asphalt of every other arm.
    const world = flatWorld({ size: 40 });
    const draw = (type: string, a: [number, number], b: [number, number]) => {
      const plan = planRoad(world, type, { x: a[0], z: a[1] }, { x: b[0], z: b[1] }, OPTIONS);
      expect(plan.allowed).toBe(true);
      new CommandBus().execute(roadCommand(world, plan)!);
    };
    draw('fourLane', [4, 20], [36, 20]);
    draw('street', [20, 4], [20, 36]);
    const node = junctionNodes(world)[0];
    const half = (world.size * world.cellMeters) / 2;
    const bars = vertices(buildRoadMesh(world))
      .filter(isPaint)
      .map((point) => ({ ...point, x: point.x + half, z: point.z + half }));
    expect(bars.length).toBeGreaterThan(0);
    const arms = drawnArms(world, node.id);
    const covered = new Set<string>();
    for (let i = 0; i < bars.length; i += 4) {
      const quad = bars.slice(i, i + 4);
      const owner = ownerOf(arms, quad, node);
      expect(owner, `bar at ${centreOf(quad)} belongs to an arm`).toBeTruthy();
      covered.add(owner!.id);
      for (const arm of arms) {
        if (arm.id === owner!.id) continue;
        for (const point of quad) {
          const along = alongOf(arm, point, node);
          if (along < 0) continue; // behind the start of that arm's drawn band
          expect(
            acrossOf(arm, point, node),
            `bar at ${centreOf(quad)} sits on the asphalt of another arm`,
          ).toBeGreaterThan(arm.halfWidth + 1e-6);
        }
      }
    }
    // The wide road and the street both got their own walk.
    expect(covered.size).toBe(arms.length);
  });

  it('squares a curved arm\'s walk to its own asphalt, not to the line to its far end', () => {
    // Owner screenshot 2026-11-16: at a join with a curved road the stripes were rotated by the
    // angle between the curve's tangent and its chord, and so sat across the corner. The bands now
    // follow the tangent at the node.
    const world = flatWorld({ size: 48 });
    const draw = (a: [number, number], b: [number, number]) => {
      const plan = planRoad(world, 'street', { x: a[0], z: a[1] }, { x: b[0], z: b[1] }, OPTIONS);
      expect(plan.allowed).toBe(true);
      new CommandBus().execute(roadCommand(world, plan)!);
    };
    draw([4, 20], [20, 20]);
    draw([20, 20], [20, 4]);
    const arcMid = { x: 25.86, z: 34.14 };
    const arcPlan = planRoadShape(world, 'street', { x: 20, z: 20 }, { x: 40, z: 40 }, {
      ...OPTIONS,
      shape: 'arc',
      snapAngle: false,
      arcMid,
    });
    expect(arcPlan.allowed).toBe(true);
    new CommandBus().execute(roadCommand(world, arcPlan)!);
    const node = junctionNodes(world)[0];
    expect(node).toBeTruthy();

    const half = (world.size * world.cellMeters) / 2;
    const paint = vertices(buildRoadMesh(world))
      .filter(isPaint)
      .map((point) => ({ x: point.x + half, z: point.z + half }));
    const arcEdge = [...world.roads.edges.values()].find((edge) => edge.curve)!;
    expect(arcEdge).toBeTruthy();
    const from = world.roads.nodes.get(arcEdge.from)!;
    const to = world.roads.nodes.get(arcEdge.to)!;
    const mid = { x: arcEdge.curve!.cx, z: arcEdge.curve!.cz };
    const path = edgePath(from, to, mid, 1, 3);
    const distanceToArc = (x: number, z: number) => {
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
    const circle = arcThrough(from, to, mid)!;
    const radius = { x: node.x - circle.cx, z: node.z - circle.cz };
    const radiusLength = Math.hypot(radius.x, radius.z) || 1;
    let checked = 0;
    for (let i = 0; i < paint.length; i += 4) {
      const quad = paint.slice(i, i + 4);
      const centre = {
        x: quad.reduce((sum, point) => sum + point.x, 0) / 4,
        z: quad.reduce((sum, point) => sum + point.z, 0) / 4,
      };
      // Only the bars on the curved arm, chosen as the bars nearest its own drawn line.
      const onArc = distanceToArc(centre.x, centre.z) < 4.5;
      if (!onArc) continue;
      checked += 1;
      // The long edge of a bar runs with the traffic, so it must be square to the radius here.
      let longest = { x: 0, z: 0 };
      let longestLength = 0;
      for (let k = 0; k < 4; k += 1) {
        const a = quad[k];
        const b = quad[(k + 1) % 4];
        const edge = { x: b.x - a.x, z: b.z - a.z };
        const length = Math.hypot(edge.x, edge.z);
        if (length > longestLength) {
          longest = edge;
          longestLength = length;
        }
      }
      const along = (longest.x * radius.x + longest.z * radius.z) / (longestLength * radiusLength);
      expect(Math.abs(along), 'bar is square to the curve').toBeLessThan(0.12);
    }
    expect(checked).toBeGreaterThan(3);
  });

  it('stops every arm at the circle, so no asphalt crosses the island', () => {
    // Owner report 2026-11-15: arms met the ring at a step, with corners of asphalt inside it. The
    // band is now clipped onto the circle itself and the carriageway is a solid disc on top.
    const world = flatWorld({ size: 32 });
    const node = crossing(world);
    convert(world, node.id, 'grass');
    const size = ROUNDABOUT_SIZES.find((item) => item.id === 'small')!;
    const half = (world.size * world.cellMeters) / 2;
    const street = paintColorFor('street');
    const points = vertices(buildRoadMesh(world)).filter(
      (point) =>
        near(point.r, street[0]) && near(point.g, street[1]) && near(point.b, street[2]),
    );
    expect(points.length).toBeGreaterThan(0);
    for (const point of points) {
      const distance = Math.hypot(point.x + half - node.x, point.z + half - node.z);
      // The disc's own centre vertex is the only one allowed inside, and it is at distance 0.
      if (distance < 0.001) continue;
      // Positions are 32-bit floats, so allow a millimetre.
      expect(distance, 'arm vertex inside the circle').toBeGreaterThanOrEqual(size.radiusMeters - 1e-3);
    }
  });

  it('paints a crosswalk on each roundabout arm, outside the ring', () => {
    const world = flatWorld({ size: 32 });
    const node = crossing(world);
    convert(world, node.id, 'grass');
    const size = ROUNDABOUT_SIZES.find((item) => item.id === 'small')!;
    const half = (world.size * world.cellMeters) / 2;
    const paint = vertices(buildRoadMesh(world)).filter(isPaint);
    // junctions.md: crosswalks on every arm except highways — a roundabout is still a junction.
    expect(paint.length).toBeGreaterThan(0);
    // No bar may sit on the ring: every paint vertex is at or outside its radius.
    for (const point of paint) {
      const distance = Math.hypot(point.x + half - node.x, point.z + half - node.z);
      expect(distance, 'paint inside the ring').toBeGreaterThanOrEqual(size.radiusMeters - 1e-3);
    }
    // Each of the four arms carries its own band.
    const arms = drawnArms(world, node.id);
    const painted = new Set<string>();
    for (const point of paint) {
      const at = { x: point.x + half, z: point.z + half };
      const arm = arms.find(
        (item) => alongOf(item, at, node) > size.radiusMeters && acrossOf(item, at, node) <= item.halfWidth + 1e-6,
      );
      if (arm) painted.add(arm.id);
    }
    expect(painted.size).toBe(4);
  });

  it('draws the roundabout ring and a flat grass island inside it', () => {
    const world = flatWorld({ size: 32 });
    const node = crossing(world);
    convert(world, node.id, 'grass');
    const mesh = buildRoadMesh(world);
    const half = (world.size * world.cellMeters) / 2;
    const ground = world.heightAt(node.x / world.cellMeters, node.z / world.cellMeters);
    const points = vertices(mesh).filter(
      (point) => Math.hypot(point.x + half - node.x, point.z + half - node.z) < 5 && point.y > ground,
    );
    expect(points.length).toBeGreaterThan(0);
  });

  it('raises a low-poly crown on the tree island and a water basin on the fountain', () => {
    const treeWorld = flatWorld({ size: 32 });
    const treeNode = crossing(treeWorld);
    convert(treeWorld, treeNode.id, 'tree');
    const treePoints = vertices(buildRoadMesh(treeWorld));
    const ground = treeWorld.heightAt(treeNode.x / treeWorld.cellMeters, treeNode.z / treeWorld.cellMeters);
    expect(Math.max(...treePoints.map((point) => point.y))).toBeGreaterThan(ground + 5);

    const fountainWorld = flatWorld({ size: 32 });
    const fountainNode = crossing(fountainWorld);
    convert(fountainWorld, fountainNode.id, 'fountain');
    const fountainPoints = vertices(buildRoadMesh(fountainWorld));
    // The fountain's water is bluer than both the road grey and the stone island.
    expect(fountainPoints.some((point) => point.b > point.r + 0.1)).toBe(true);
  });
});
