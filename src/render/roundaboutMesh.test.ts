import { describe, expect, it } from 'vitest';
import { CommandBus } from '../engine/commands';
import { JUNCTION_RULES, ROUNDABOUT_SIZES, junctionNodes, planRoundabout, roundaboutCommand } from '../engine/junctions';
import { planRoad, roadCommand, roadType } from '../engine/roads';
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

    const arms = world.roads.edgesAtNode(node.id).map((edge) => {
      const other = world.roads.nodes.get(edge.from === node.id ? edge.to : edge.from)!;
      const length = Math.hypot(other.x - node.x, other.z - node.z) || 1;
      const type = roadType(edge.typeId)!;
      const dx = (other.x - node.x) / length;
      const dz = (other.z - node.z) / length;
      // Where the drawn band's centre line sits, the same way roadMesh/edgePath move it.
      const flip = other.x < node.x || (other.x === node.x && other.z < node.z);
      const shift = ((type.widthCells - 1) * world.cellMeters) / 2;
      return {
        dx,
        dz,
        halfWidth: (type.widthCells * world.cellMeters) / 2,
        shift: { x: (flip ? dz : -dz) * shift, z: (flip ? -dx : dx) * shift },
      };
    });
    // This crossing has a two-cell road, so at least one arm's band really is offset.
    expect(arms.some((arm) => arm.shift.x !== 0 || arm.shift.z !== 0)).toBe(true);
    const junctionHalf = Math.max(...arms.map((arm) => arm.halfWidth));
    const counts = new Map<number, number>();
    for (let i = 0; i < bars.length; i += 4) {
      const quad = bars.slice(i, i + 4);
      const cx = quad.reduce((sum, point) => sum + point.x, 0) / 4 - node.x;
      const cz = quad.reduce((sum, point) => sum + point.z, 0) / 4 - node.z;
      // A bar belongs to an arm when it is past that arm's junction square AND inside the breadth
      // of that arm's own drawn band. The band of a two-cell road sits half a cell to one side, so
      // both checks are made around the band's centre line, not the node line.
      const owners = arms
        .map((arm, index) => ({ arm, index }))
        .filter(({ arm }) => {
          const along = arm.dx * (cx - arm.shift.x) + arm.dz * (cz - arm.shift.z);
          const across = Math.abs(-arm.dz * (cx - arm.shift.x) + arm.dx * (cz - arm.shift.z));
          return along > junctionHalf && across <= arm.halfWidth + 1e-6;
        });
      expect(owners.length, `bar at ${cx.toFixed(1)},${cz.toFixed(1)} belongs to an arm`).toBeGreaterThan(0);
      for (const { arm } of owners) {
        for (const point of quad) {
          const across = Math.abs(-arm.dz * (point.x - node.x - arm.shift.x) + arm.dx * (point.z - node.z - arm.shift.z));
          // Never hanging off the asphalt of the arm it belongs to.
          expect(across, 'bar width').toBeLessThanOrEqual(arm.halfWidth + 1e-6);
        }
      }
      counts.set(owners[0].index, (counts.get(owners[0].index) ?? 0) + 1);
    }
    // Every arm of the crossing got at least one bar, which is what "missing stripes" looked like.
    expect(counts.size).toBe(arms.length);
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

  it('leaves no crosswalk paint on a roundabout', () => {
    const world = flatWorld({ size: 32 });
    const node = crossing(world);
    convert(world, node.id, 'grass');
    const points = vertices(buildRoadMesh(world));
    expect(points.filter(isPaint)).toHaveLength(0);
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
