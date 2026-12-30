import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { CommandBus } from './commands';
import { junctionNodes } from './junctions';
import { planRoadShape, roadCommand, type RoadPlanOptions } from './roads';

const OPTS: RoadPlanOptions = { money: 1_000_000, mode: 'classic', residents: 20000, day: 1 };
type Row = [number, number, number, number];
type World = ReturnType<typeof flatWorld>;

const plan = (world: World, [ax, az, bx, bz]: Row, type = 'street') =>
  planRoadShape(world, type, { x: ax, z: az }, { x: bx, z: bz }, { ...OPTS, shape: 'straight', snapAngle: false });
function build(world: World, row: Row, type = 'street') {
  const made = plan(world, row, type);
  const command = roadCommand(world, made);
  if (!command) throw new Error(`refused: ${made.reasonKey}`);
  const bus = new CommandBus();
  bus.execute(command);
  return bus;
}
const armsAt = (world: World, x: number, z: number) => {
  const node = [...world.roads.nodes.values()].find((n) => Math.floor(n.x / 8) === x && Math.floor(n.z / 8) === z);
  return node ? world.roads.edgesAtNode(node.id).length : 0;
};
const grid = (...rows: Row[]) => {
  const world = flatWorld({ size: 64 });
  rows.forEach((row) => build(world, row));
  return world;
};

describe('a street through a point where roads already meet', () => {
  it('crosses two pieces laid end to end', () => {
    const world = grid([2, 5, 40, 5], [8, 16, 20, 16], [20, 16, 32, 16]);
    build(world, [20, 5, 20, 27]);
    expect(armsAt(world, 20, 16)).toBe(4);
    expect(armsAt(world, 20, 5)).toBe(3);
  });

  it('fills the middle of a block grid, and undo takes it all back', () => {
    const world = grid([2, 5, 40, 5], [8, 16, 20, 16], [20, 16, 32, 16], [8, 27, 20, 27], [20, 27, 32, 27]);
    const before = world.roads.edges.size;
    const bus = build(world, [20, 5, 20, 27]);
    expect(armsAt(world, 20, 16)).toBe(4);
    expect(armsAt(world, 20, 27)).toBe(3);
    bus.undo();
    expect(world.roads.edges.size).toBe(before);
  });
});

describe('extending a street from inside it', () => {
  it('starts at the old end and charges only the new part', () => {
    const world = grid([20, 5, 20, 16]);
    const made = plan(world, [20, 7, 20, 27]);
    expect(made.allowed).toBe(true);
    expect(made.lengthMeters).toBe(88);
    build(world, [20, 7, 20, 27]);
    expect(armsAt(world, 20, 16)).toBe(2);
  });

  it('works when the drag ends inside the old street', () => {
    const world = grid([20, 5, 20, 16]);
    expect(plan(world, [20, 27, 20, 10])).toMatchObject({ allowed: true, lengthMeters: 88 });
  });
});

describe('a street that touches a road side joins it', () => {
  it('starting on the tile beside the road', () => {
    const world = grid([2, 5, 40, 5]);
    build(world, [20, 6, 20, 16]);
    expect(armsAt(world, 20, 5)).toBe(3);
    expect(junctionNodes(world)).toHaveLength(1);
  });

  it('ending on the tile beside the road, and at both ends at once', () => {
    const world = grid([2, 5, 40, 5], [2, 20, 40, 20]);
    build(world, [10, 16, 10, 6]);
    build(world, [30, 6, 30, 19]);
    expect(armsAt(world, 10, 5)).toBe(3);
    expect(armsAt(world, 30, 5)).toBe(3);
    expect(armsAt(world, 30, 20)).toBe(3);
  });

  it('leaves a parallel street next door alone', () => {
    const world = grid([2, 5, 40, 5]);
    build(world, [10, 6, 20, 6]);
    expect(junctionNodes(world)).toHaveLength(0);
  });

  it('is refused when the junction would be too close to another (owner, 2026-12-30: it used to be built, touching and not joined)', () => {
    const world = grid([2, 5, 40, 5], [20, 5, 20, 16]);
    expect(plan(world, [21, 6, 21, 12])).toMatchObject({ allowed: false, reasonKey: 'msg.roads.junctionTooClose', reasonVars: { n: 16 }, change: null });
  });

  it('a pencil road starting beside a road joins it (owner picture 2026-12-27)', () => {
    const world = grid([2, 5, 40, 5], [29, 5, 29, 24]);
    const trail = [30, 31, 32, 33, 34].map((x) => ({ x, z: 15 })).concat([{ x: 35, z: 16 }, { x: 36, z: 17 }, { x: 37, z: 18 }]);
    const made = planRoadShape(world, 'street', trail[0], trail[7], { ...OPTS, shape: 'curve', snapAngle: false, trail });
    expect(made.allowed).toBe(true);
    const bus = new CommandBus();
    bus.execute(roadCommand(world, made)!);
    expect(armsAt(world, 29, 15)).toBe(3);
    bus.undo();
    expect(junctionNodes(world)).toHaveLength(1);
  });

  it('an arc ending beside a road joins it', () => {
    const world = grid([2, 5, 40, 5]);
    const made = planRoadShape(world, 'street', { x: 10, z: 16 }, { x: 20, z: 6 }, { ...OPTS, shape: 'arc', snapAngle: false, arcMid: { x: 17, z: 13 } });
    expect(made.allowed).toBe(true);
    new CommandBus().execute(roadCommand(world, made)!);
    expect(armsAt(world, 20, 5)).toBe(3);
  });
});
