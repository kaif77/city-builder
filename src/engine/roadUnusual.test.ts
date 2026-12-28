import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { CommandBus } from './commands';
import { directionAlong, lineCuts, lineLength, nearestOnLine, pointAlong, stretchMid } from './roadCross';
import { planRoadBulldoze, planRoadShape, restoreRoads, roadCommand, saveRoads, tileCentre, type RoadPlan, type RoadPlanOptions, type RoadShape } from './roads';
import type { TerrainWorld, TileCoord } from './world';

// Unusual roads (owner request 2026-12-27): paths that cross curves, the same road twice, or themselves.
const OPTS: RoadPlanOptions = { money: 1_000_000, mode: 'classic', residents: 20000, day: 1 };
type P = [number, number];
const tile = ([x, z]: P): TileCoord => ({ x, z });

/** Every tile the pointer passes on its way through these corners. */
function trailOf(points: P[]): TileCoord[] {
  const out: TileCoord[] = [];
  for (let i = 1; i < points.length; i += 1) {
    const [ax, az] = points[i - 1];
    const [bx, bz] = points[i];
    const steps = Math.max(1, Math.abs(bx - ax), Math.abs(bz - az));
    for (let k = 0; k <= steps; k += 1) {
      const next = { x: Math.round(ax + ((bx - ax) * k) / steps), z: Math.round(az + ((bz - az) * k) / steps) };
      const last = out[out.length - 1];
      if (!last || last.x !== next.x || last.z !== next.z) out.push(next);
    }
  }
  return out;
}
const circle = (cx: number, cz: number, r: number, from: number, to: number): P[] =>
  Array.from({ length: 46 }, (_, i) => {
    const angle = ((from + ((to - from) * i) / 45) * Math.PI) / 180;
    return [Math.round(cx + r * Math.cos(angle)), Math.round(cz + r * Math.sin(angle))];
  });

const planOf = (world: TerrainWorld, shape: RoadShape, points: P[], typeId = 'street', options = OPTS): RoadPlan =>
  planRoadShape(world, typeId, tile(points[0]), tile(points[points.length - 1]), {
    ...options,
    shape,
    snapAngle: false,
    arcMid: shape === 'arc' ? tile(points[1]) : null,
    trail: shape === 'curve' ? trailOf(points) : undefined,
  });

const facts = (world: TerrainWorld) => JSON.stringify([[...world.roads.nodes.keys()].sort(), [...world.roads.edges.keys()].sort(), [...world.roadCells].sort((a, b) => a - b), world.treasury]);

function build(world: TerrainWorld, shape: RoadShape, points: P[], typeId = 'street', bus = new CommandBus()): RoadPlan {
  const plan = planOf(world, shape, points, typeId);
  const command = roadCommand(world, plan);
  if (!command) throw new Error(`refused: ${plan.reasonKey}`);
  bus.execute(command);
  return plan;
}

const armCounts = (world: TerrainWorld) => [...world.roads.nodes.keys()].map((id) => world.roads.edgesAtNode(id).length).filter((n) => n >= 3).sort();

/** The graph is sound: no loose nodes, no roads without ends, and every road reachable from every other. */
function expectSound(world: TerrainWorld, connected = true) {
  const claimed = new Set<number>();
  for (const edge of world.roads.edges.values()) {
    expect(world.roads.nodes.has(edge.from) && world.roads.nodes.has(edge.to)).toBe(true);
    expect(edge.from).not.toBe(edge.to);
    for (const cell of edge.cells) claimed.add(cell);
  }
  expect([...claimed].sort()).toEqual([...world.roadCells].sort());
  for (const id of world.roads.nodes.keys()) expect(world.roads.edgesAtNode(id).length).toBeGreaterThan(0);
  if (!connected) return;
  const seen = new Set<string>();
  const queue = [[...world.roads.nodes.keys()][0]];
  while (queue.length > 0) {
    const id = queue.pop() as string;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const edge of world.roads.edgesAtNode(id)) queue.push(edge.from, edge.to);
  }
  expect(seen.size).toBe(world.roads.nodes.size);
}

describe('where two road lines meet', () => {
  const across = { a: { x: 0, z: 0 }, b: { x: 100, z: 0 }, mid: null };
  const bow = { a: { x: 10, z: -10 }, mid: { x: 50, z: 30 }, b: { x: 90, z: -10 } };

  it('finds both points where an arc crosses a line, in order', () => {
    const cuts = lineCuts(across, bow);
    expect(cuts).toHaveLength(2);
    expect(cuts[0].t).toBeLessThan(cuts[1].t);
    for (const cut of cuts) {
      expect(cut.at.z).toBeCloseTo(0, 6);
      expect(nearestOnLine(bow, cut.at).distance).toBeLessThan(1e-6);
      expect(pointAlong(bow, cut.u).x).toBeCloseTo(cut.at.x, 6);
    }
  });

  it('two arcs cross, two far apart do not, and a shared end is not a crossing', () => {
    const other = { a: { x: 50, z: 60 }, mid: { x: 60, z: 30 }, b: { x: 50, z: 0 } };
    expect(lineCuts(bow, other).length).toBeGreaterThan(0);
    expect(lineCuts(bow, { a: { x: 500, z: 0 }, mid: { x: 510, z: 10 }, b: { x: 520, z: 0 } })).toEqual([]);
    expect(lineCuts(across, { a: { x: 100, z: 0 }, b: { x: 100, z: 50 }, mid: null })).toEqual([]);
  });

  it('a piece of an arc stays on the same circle', () => {
    const a = pointAlong(bow, 0.2);
    const b = pointAlong(bow, 0.7);
    const piece = { a, b, mid: stretchMid(bow, 0.2, 0.7) };
    expect(lineLength(piece)).toBeCloseTo(lineLength(bow) * 0.5, 6);
    for (const t of [0.1, 0.5, 0.9]) expect(nearestOnLine(bow, pointAlong(piece, t)).distance).toBeLessThan(1e-6);
    expect(directionAlong(bow, 0.5)).toMatchObject({ x: expect.closeTo(1, 6), z: expect.closeTo(0, 6) });
  });
});

describe('roads that meet a curved road', () => {
  const ARC: P[] = [[10, 20], [25, 12], [40, 20]];

  it.each([
    ['a straight road crosses an arc', 'straight', [[25, 5], [25, 30]], [4]],
    ['a straight road ends on the side of an arc', 'straight', [[25, 2], [25, 12]], [3]],
    ['a free road starts on the side of an arc', 'free', [[18, 14], [8, 4]], [3]],
    ['an arc crosses an arc', 'arc', [[20, 5], [28, 14], [20, 30]], [4]],
    ['an arc starts on the side of an arc', 'arc', [[25, 12], [30, 6], [36, 2]], [3]],
    ['a pencil road crosses an arc', 'curve', [[20, 4], [24, 12], [26, 20], [32, 28]], [4]],
  ] as Array<[string, RoadShape, P[], number[]]>)('%s', (_name, shape, points, arms) => {
    const world = flatWorld({ size: 64 });
    build(world, 'arc', ARC);
    build(world, shape, points);
    expect(armCounts(world)).toEqual(arms);
    expectSound(world);
  });

  it('cutting an arc leaves the old road exactly where it was', () => {
    const world = flatWorld({ size: 64 });
    build(world, 'arc', ARC);
    const cells = [...world.roadCells];
    const arc = { a: tileCentre(tile(ARC[0])), mid: tileCentre(tile(ARC[1])), b: tileCentre(tile(ARC[2])) };
    const plan = build(world, 'straight', [[25, 5], [25, 30]]);
    const pieces = (plan.change?.addEdges ?? []).filter((edge) => !plan.newEdgeIds?.includes(edge.id));
    expect(pieces).toHaveLength(2);
    for (const piece of pieces) {
      expect(nearestOnLine(arc, { x: piece.curve?.cx ?? 0, z: piece.curve?.cz ?? 0 }).distance).toBeLessThan(0.01);
    }
    for (const cell of cells) expect(world.roadCells.has(cell)).toBe(true);
  });

  it('an arc over several streets makes a junction at each', () => {
    const world = flatWorld({ size: 64 });
    for (const z of [10, 18, 26]) build(world, 'straight', [[5, z], [45, z]]);
    build(world, 'arc', [[10, 4], [24, 14], [30, 32]]);
    expect(armCounts(world)).toEqual([4, 4, 4]);
    expectSound(world);
  });

  it('a straight road between the two ends of a bend is a second road, not the bend again', () => {
    const world = flatWorld({ size: 64 });
    build(world, 'arc', ARC);
    const plan = build(world, 'free', [[10, 20], [40, 20]]);
    expect(plan.noop).toBeFalsy();
    expect(world.roads.edges.size).toBe(2);
    expect(world.roads.nodes.size).toBe(2);
  });

  it('a wide curved road is cut too', () => {
    const world = flatWorld({ size: 64 });
    build(world, 'arc', [[10, 30], [30, 12], [50, 30]], 'boulevard');
    build(world, 'straight', [[5, 22], [60, 22]]);
    expect(armCounts(world)).toEqual([4, 4]);
    expectSound(world);
  });
});

describe('one drag that crosses roads more than once', () => {
  it('a pencil line weaves over the same street and joins it every time', () => {
    const world = flatWorld({ size: 80 });
    build(world, 'straight', [[5, 20], [60, 20]]);
    build(world, 'curve', [[8, 14], [16, 26], [26, 14], [36, 26], [46, 14]]);
    expect(armCounts(world)).toEqual([4, 4, 4, 4]);
    expectSound(world);
  });

  it('an arc crosses the same street twice', () => {
    const world = flatWorld({ size: 64 });
    build(world, 'straight', [[10, 20], [40, 20]]);
    build(world, 'arc', [[15, 15], [25, 27], [35, 15]]);
    expect(armCounts(world)).toEqual([4, 4]);
    expectSound(world);
  });

  it('joins crossed streets in the order the drag meets them, not the order they were built', () => {
    const world = flatWorld({ size: 64 });
    for (const z of [26, 10, 18]) build(world, 'straight', [[5, z], [45, z]]);
    const plan = build(world, 'free', [[10, 4], [34, 32]]);
    const pieces = (plan.change?.addEdges ?? []).filter((edge) => plan.newEdgeIds?.includes(edge.id));
    const total = pieces.reduce((sum, edge) => {
      const from = world.roads.nodes.get(edge.from)!;
      const to = world.roads.nodes.get(edge.to)!;
      return sum + Math.hypot(to.x - from.x, to.z - from.z);
    }, 0);
    expect(total).toBeCloseTo(plan.lengthMeters, 3);
    expect(armCounts(world)).toEqual([4, 4, 4]);
  });

  it('a pencil street crosses a road two tiles wide without a gap', () => {
    const world = flatWorld({ size: 64 });
    build(world, 'straight', [[4, 20], [50, 20]], 'boulevard');
    build(world, 'curve', [[10, 8], [14, 14], [20, 22], [24, 30], [24, 40]]);
    expect(armCounts(world)).toEqual([4]);
    expectSound(world);
  });
});

describe('a pencil road that meets itself', () => {
  const LOOP: P[] = [[5, 30], [20, 30], [28, 28], [32, 22], [28, 16], [22, 16], [18, 22], [18, 34], [18, 40]];

  it('a loop makes one junction where it crosses itself', () => {
    const world = flatWorld({ size: 64 });
    build(world, 'curve', LOOP);
    expect(armCounts(world)).toEqual([4]);
    expectSound(world);
  });

  it('a figure 8 joins in the middle', () => {
    const world = flatWorld({ size: 64 });
    build(world, 'curve', [...circle(20, 14, 7, 90, -270), ...circle(20, 28, 7, -90, 270)]);
    // Two round trips: one road more than a tree needs, twice.
    expect(world.roads.edges.size - world.roads.nodes.size + 1).toBe(2);
    expect([...world.roads.nodes.keys()].every((id) => world.roads.edgesAtNode(id).length >= 2)).toBe(true);
    expectSound(world);
  });

  it('a ring closes: every point has exactly two arms', () => {
    const world = flatWorld({ size: 64 });
    build(world, 'curve', circle(25, 25, 9, 0, 360));
    for (const id of world.roads.nodes.keys()) expect(world.roads.edgesAtNode(id)).toHaveLength(2);
    expectSound(world);
  });

  it('a spiral and a sharp zigzag build as one connected road', () => {
    const world = flatWorld({ size: 80 });
    build(world, 'curve', Array.from({ length: 60 }, (_, i): P => {
      const angle = i * 0.21;
      const r = 3 + i * 0.25;
      return [Math.round(30 + r * Math.cos(angle)), Math.round(30 + r * Math.sin(angle))];
    }));
    expect(armCounts(world)).toEqual([]);
    expectSound(world);
    const other = flatWorld({ size: 64 });
    build(other, 'curve', [[5, 5], [25, 25], [25, 5], [5, 25]]);
    expect(armCounts(other)).toEqual([4]);
    expectSound(other);
  });

  it('one undo removes it all, redo puts it back, and it survives a save', () => {
    const world = flatWorld({ size: 64 });
    build(world, 'straight', [[5, 25], [45, 25]]);
    const before = facts(world);
    const bus = new CommandBus();
    const plan = build(world, 'curve', LOOP, 'street', bus);
    expect(plan.cost).toBeGreaterThan(0);
    const after = facts(world);
    bus.undo();
    expect(facts(world)).toBe(before);
    bus.redo();
    expect(facts(world)).toBe(after);
    const loaded = flatWorld({ size: 64 });
    restoreRoads(loaded, JSON.parse(JSON.stringify(saveRoads(world))));
    expect([...loaded.roadCells].sort()).toEqual([...world.roadCells].sort());
    expect(armCounts(loaded)).toEqual(armCounts(world));
  });

  it('planning never touches the map, and ids stay unique across plans', () => {
    const world = flatWorld({ size: 64 });
    build(world, 'straight', [[5, 25], [45, 25]]);
    const before = facts(world);
    const version = world.roads.version;
    const first = planOf(world, 'curve', LOOP);
    const second = planOf(world, 'curve', LOOP);
    expect(facts(world)).toBe(before);
    expect(world.roads.version).toBe(version);
    const ids = new Set((first.change?.addEdges ?? []).map((edge) => edge.id));
    expect((second.change?.addEdges ?? []).some((edge) => ids.has(edge.id))).toBe(false);
  });

  it('a loop can be bulldozed at its crossing', () => {
    const world = flatWorld({ size: 64 });
    build(world, 'curve', LOOP);
    const node = [...world.roads.nodes.values()].find((n) => world.roads.edgesAtNode(n.id).length === 4)!;
    const plan = planRoadBulldoze(world, { x: Math.floor(node.x / 8), z: Math.floor(node.z / 8) }, { mode: 'classic', day: 1 });
    expect(plan.allowed).toBe(true);
  });
});

describe('a curved viaduct over unusual roads', () => {
  const raised = (world: TerrainWorld, shape: RoadShape, points: P[], metres = 10.8) =>
    planRoadShape(world, 'street', tile(points[0]), tile(points[points.length - 1]), {
      ...OPTS,
      shape,
      snapAngle: false,
      profile: 'level',
      levelOffset: metres,
      arcMid: shape === 'arc' ? tile(points[1]) : null,
      trail: shape === 'curve' ? trailOf(points) : undefined,
    });

  it.each([
    ['pencil', 'curve', [[4, 14], [14, 12], [24, 16], [34, 24], [44, 26]]],
    ['arc', 'arc', [[6, 10], [24, 18], [32, 36]]],
    ['straight', 'straight', [[6, 15], [40, 15]]],
  ] as Array<[string, RoadShape, P[]]>)('a %s viaduct passes over a street and a bend without joining them', (_name, shape, points) => {
    const world = flatWorld({ size: 64 });
    build(world, 'straight', [[20, 4], [20, 40]]);
    build(world, 'arc', [[10, 30], [25, 20], [40, 30]]);
    const before = [...world.roads.edges.keys()].sort();
    const junctions = armCounts(world);
    const plan = raised(world, shape, points);
    expect(plan.reasonKey).toBeNull();
    expect(plan.structure).toBe('viaduct');
    const bus = new CommandBus();
    bus.execute(roadCommand(world, plan)!);
    for (const id of before) expect(world.roads.edges.has(id)).toBe(true);
    expect(armCounts(world)).toEqual(junctions);
    bus.undo();
    expect([...world.roads.edges.keys()].sort()).toEqual(before);
  });

  it('a curved viaduct too low over a road is refused with the clearance reason', () => {
    const world = flatWorld({ size: 64 });
    build(world, 'straight', [[20, 4], [20, 40]]);
    expect(raised(world, 'arc', [[6, 10], [20, 14], [36, 10]], 4.5)).toMatchObject({ allowed: false, reasonKey: 'msg.structures.clearance' });
  });

  it('a street can be drawn under a curved viaduct afterwards', () => {
    const world = flatWorld({ size: 64 });
    const plan = raised(world, 'curve', [[4, 14], [14, 12], [24, 16], [34, 24], [44, 26]]);
    expect(plan.reasonKey).toBeNull();
    new CommandBus().execute(roadCommand(world, plan)!);
    const before = world.roads.edges.size;
    build(world, 'curve', [[24, 4], [22, 14], [26, 24], [24, 36]]);
    expect(world.roads.edges.size).toBeGreaterThan(before);
    expect(armCounts(world)).toEqual([]);
  });
});

describe('the approved limits still hold on unusual roads', () => {
  it('a seventh arm is refused', () => {
    const world = flatWorld({ size: 64 });
    build(world, 'straight', [[10, 25], [40, 25]]);
    build(world, 'straight', [[25, 10], [25, 40]]);
    build(world, 'free', [[15, 15], [35, 35]]);
    expect(planOf(world, 'free', [[35, 15], [15, 35]])).toMatchObject({ allowed: false, reasonKey: 'msg.junctions.tooManyArms' });
  });

  it('money covers the whole loop or nothing is built', () => {
    const world = flatWorld({ size: 64 });
    const loop: P[] = [[5, 30], [20, 30], [28, 28], [32, 22], [28, 16], [22, 16], [18, 22], [18, 34], [18, 40]];
    const cost = planOf(world, 'curve', loop).cost;
    expect(planOf(world, 'curve', loop, 'street', { ...OPTS, money: cost - 1 })).toMatchObject({ allowed: false, reasonKey: 'msg.money.notEnough' });
    expect(planOf(world, 'curve', loop, 'street', { ...OPTS, money: cost }).allowed).toBe(true);
  });
});

describe('a street right beside another', () => {
  it('is its own street when both are equally long', () => {
    const world = flatWorld({ size: 64 });
    build(world, 'straight', [[10, 10], [10, 30]]);
    const plan = build(world, 'straight', [[11, 10], [11, 30]]);
    expect(plan.noop).toBeFalsy();
    expect(world.roads.edges.size).toBe(2);
    expect(armCounts(world)).toEqual([]);
  });

  it('still joins a road end it runs up to', () => {
    const world = flatWorld({ size: 64 });
    build(world, 'straight', [[10, 10], [10, 30]]);
    build(world, 'straight', [[11, 30], [20, 30]]);
    expect(world.roads.nodes.size).toBe(3);
  });
});

it('plans a long pencil road quickly on a big city', () => {
  const world = flatWorld({ size: 256 });
  for (let i = 4; i < 252; i += 6) {
    build(world, 'straight', [[2, i], [253, i]]);
  }
  for (let i = 4; i < 252; i += 6) build(world, 'straight', [[i, 2], [i, 253]]);
  expect(world.roads.edges.size).toBeGreaterThan(3000);
  const points: P[] = [[20, 21], [40, 40], [60, 30], [80, 50]];
  planOf(world, 'curve', points);
  const start = process.cpuUsage().user / 1000;
  for (let i = 0; i < 5; i += 1) planOf(world, 'curve', points);
  const each = (process.cpuUsage().user / 1000 - start) / 5;
  console.log(`pencil plan on ${world.roads.edges.size} roads: ${each.toFixed(1)} ms`);
  expect(each).toBeLessThan(250);
});
