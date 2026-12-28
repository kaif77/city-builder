import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { CommandBus } from './commands';
import { JUNCTION_RULES, angleBetween, armDirection, junctionNodes } from './junctions';
import { arcThrough } from './roadCurve';
import { planRoad, planRoadShape, restoreRoads, roadCommand, roadType, saveRoads, type RoadPlan, type RoadPlanOptions, type RoadShape } from './roads';
import type { TerrainWorld, TileCoord } from './world';

// Owner decision 2026-12-27: a crossing too close to a junction, or too flat, bends into one junction.
const OPTS: RoadPlanOptions = { money: 1_000_000, mode: 'classic', residents: 20000, day: 1 };
type P = [number, number];
type Drag = [RoadShape, P[], string?];
const tile = ([x, z]: P): TileCoord => ({ x, z });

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

const planOf = (world: TerrainWorld, [shape, points, typeId = 'street']: Drag, extra: Partial<Parameters<typeof planRoadShape>[4]> = {}): RoadPlan =>
  planRoadShape(world, typeId, tile(points[0]), tile(points[points.length - 1]), {
    ...OPTS,
    shape,
    snapAngle: false,
    arcMid: shape === 'arc' ? tile(points[1]) : null,
    trail: shape === 'curve' ? trailOf(points) : undefined,
    ...extra,
  });

function build(world: TerrainWorld, drag: Drag, bus = new CommandBus()): RoadPlan {
  const plan = planOf(world, drag);
  const command = roadCommand(world, plan);
  if (!command) throw new Error(`refused: ${plan.reasonKey}`);
  bus.execute(command);
  return plan;
}

function cityOf(...drags: Drag[]): TerrainWorld {
  const world = flatWorld({ size: 80 });
  for (const drag of drags) build(world, drag);
  return world;
}

const ACROSS: Drag = ['straight', [[5, 20], [60, 20]]];
const DOWN: Drag = ['straight', [[30, 5], [30, 45]]];
const GRID: Drag[] = [10, 18, 26, 34, 42].flatMap((k): Drag[] => [['straight', [[6, k], [46, k]]], ['straight', [[k, 6], [k, 46]]]]);

/** Every junction as [cell x, cell z, arms]. */
const junctionsOf = (world: TerrainWorld) =>
  junctionNodes(world).map((node) => [Math.round((node.x / 8 - 0.5) * 10) / 10, Math.round((node.z / 8 - 0.5) * 10) / 10, world.roads.edgesAtNode(node.id).length]);

const facts = (world: TerrainWorld) =>
  JSON.stringify([[...world.roads.nodes.keys()].sort(), [...world.roads.edges.keys()].sort(), [...world.roadCells].sort((a, b) => a - b), world.treasury]);

/** The approved limits, measured on the finished map rather than asked of the planner. */
function limitsBroken(world: TerrainWorld): string[] {
  const out: string[] = [];
  const junctions = junctionNodes(world);
  junctions.forEach((a, i) => {
    for (const b of junctions.slice(i + 1)) {
      if (Math.hypot(a.x - b.x, a.z - b.z) < JUNCTION_RULES.minSpacingMeters - 0.01) out.push(`close ${a.id} ${b.id}`);
    }
    const arms = world.roads.edgesAtNode(a.id).map((edge) => armDirection(world, a, edge, true)!);
    if (arms.length > JUNCTION_RULES.maxArms) out.push(`arms ${a.id}`);
    arms.forEach((one, k) => {
      for (const two of arms.slice(k + 1)) if (angleBetween(one, two) < JUNCTION_RULES.minArmAngleDeg - 0.1) out.push(`angle ${a.id} ${angleBetween(one, two).toFixed(1)}`);
    });
  });
  for (const edge of world.roads.edges.values()) {
    const a = world.roads.nodes.get(edge.from)!;
    const b = world.roads.nodes.get(edge.to)!;
    const arc = edge.curve && arcThrough(a, { x: edge.curve.cx, z: edge.curve.cz }, b);
    if (arc && arc.radius < roadType(edge.typeId)!.minRadiusMeters - 0.5) out.push(`radius ${edge.id} ${arc.radius.toFixed(1)}`);
  }
  return out;
}

describe('a crossing too close to a junction goes through that junction', () => {
  it.each<[string, Drag]>([
    ['a straight street one tile beside', ['straight', [[31, 8], [31, 40]]]],
    ['a diagonal one tile off', ['free', [[15, 6], [45, 36]]]],
    ['a diagonal one tile off, on the other side', ['free', [[15, 4], [45, 34]]]],
    ['a pencil line', ['curve', [[15, 6], [45, 36]]]],
    ['an arc', ['arc', [[15, 8], [30, 19], [45, 38]]]],
    ['an avenue', ['free', [[10, 2], [50, 40]], 'avenue']],
  ])('%s', (_, drag) => {
    const world = cityOf(ACROSS, DOWN);
    build(world, drag);
    expect(junctionsOf(world)).toEqual([[30, 20, 6]]);
    expect(limitsBroken(world)).toEqual([]);
  });

  it('a road that starts or ends beside a junction joins the junction', () => {
    for (const drag of [['free', [[31, 20], [45, 40]]], ['free', [[45, 40], [31, 20]]]] as Drag[]) {
      const world = cityOf(ACROSS, DOWN);
      build(world, drag);
      expect(junctionsOf(world)).toEqual([[30, 20, 5]]);
    }
  });

  it('a diagonal that starts or ends on a loose street end beside a junction follows the street to it', () => {
    const small: Drag[] = [4, 11, 18].flatMap((k): Drag[] => [['straight', [[2, k + 6], [20, k + 6]]], ['straight', [[k, 8], [k, 26]]]]);
    for (const points of [[[2, 9], [20, 27]], [[20, 27], [2, 9]]] as P[][]) {
      const world = cityOf(...small);
      expect(junctionsOf(world)).toHaveLength(9);
      build(world, ['free', points]);
      expect(junctionsOf(world)).toHaveLength(9);
      expect(limitsBroken(world)).toEqual([]);
    }
  });

  it('an L whose leg runs beside a junction', () => {
    const world = cityOf(ACROSS, DOWN);
    build(world, ['straight', [[15, 10], [31, 40]]]);
    expect(junctionsOf(world)).toContainEqual([30, 20, 4]);
    expect(limitsBroken(world)).toEqual([]);
  });

  it('two crossings either side of a bare corner make the corner the junction', () => {
    const world = cityOf(['straight', [[5, 20], [30, 20]]], ['straight', [[30, 20], [30, 45]]]);
    build(world, ['free', [[20, 10], [45, 35]]]);
    expect(junctionsOf(world)).toEqual([[30, 20, 4]]);
  });

  it.each<[P, P]>([[[6, 8], [46, 44]], [[8, 6], [44, 46]], [[12, 8], [40, 44]], [[6, 14], [46, 38]], [[6, 20], [46, 34]], [[8, 40], [44, 12]], [[6, 6], [46, 30]]])(
    'a line through a whole street grid, %j to %j, straight and by pencil',
    (from, to) => {
      for (const shape of ['free', 'curve'] as RoadShape[]) {
        const world = cityOf(...GRID);
        build(world, [shape, [from, to]]);
        expect(limitsBroken(world)).toEqual([]);
      }
    },
  );
});

describe('a crossing flatter than 20 degrees turns in and crosses at one junction', () => {
  it.each<[string, Drag, Drag]>([
    ['a line at 11 degrees', ACROSS, ['free', [[5, 16], [45, 24]]]],
    ['a line at 6 degrees', ACROSS, ['free', [[5, 18], [45, 22]]]],
    ['across a bend', ['arc', [[5, 20], [28, 17], [50, 20]]], ['free', [[10, 15], [48, 23]]]],
    ['an avenue over a street', ACROSS, ['free', [[5, 14], [55, 26]], 'avenue']],
    ['a street over an avenue', ['straight', [[5, 20], [60, 20]], 'avenue'], ['free', [[5, 14], [55, 26]]]],
  ])('%s', (_, old, drag) => {
    const world = cityOf(old);
    build(world, drag);
    expect(junctionsOf(world)).toHaveLength(1);
    expect(junctionsOf(world)[0][2]).toBe(4);
    expect(limitsBroken(world)).toEqual([]);
  });

  it('a road that ends or starts on another at a flat angle turns in to a T', () => {
    for (const drag of [['free', [[5, 14], [35, 20]]], ['free', [[10, 20], [45, 27]]]] as Drag[]) {
      const world = cityOf(ACROSS);
      build(world, drag);
      expect(junctionsOf(world).map((j) => j[2])).toEqual([3]);
      expect(limitsBroken(world)).toEqual([]);
    }
  });

  it('a flat line through a junction that is already there', () => {
    const world = cityOf(ACROSS, DOWN);
    build(world, ['free', [[10, 16], [50, 24]]]);
    expect(junctionsOf(world)).toEqual([[30, 20, 6]]);
    expect(limitsBroken(world)).toEqual([]);
  });

  it('a line locked to an angle step merges too', () => {
    const world = cityOf(ACROSS);
    expect(planOf(world, ['free', [[5, 16], [45, 24]]], { snapAngle: true }).allowed).toBe(true);
  });
});

describe('what merging must leave alone', () => {
  it('a crossing the rules already allow is not bent', () => {
    const world = cityOf(ACROSS, DOWN);
    const plan = planOf(world, ['free', [[36, 10], [46, 30]]]);
    const straight = planRoad(world, 'street', { x: 36, z: 10 }, { x: 46, z: 30 }, OPTS);
    expect(plan.tiles).toEqual(straight.tiles);
    expect(plan.lengthMeters).toBeCloseTo(straight.lengthMeters);
  });

  it('a seventh arm is still refused, with its own reason or the first one', () => {
    const world = cityOf(ACROSS, DOWN, ['free', [[20, 10], [40, 30]]]);
    expect(planOf(world, ['free', [[41, 10], [21, 30]]]).allowed).toBe(false);
  });

  it('two streets side by side with no junction to share are still refused', () => {
    const world = cityOf(ACROSS, ['straight', [[5, 21], [60, 21]]]);
    expect(planOf(world, ['free', [[30, 8], [30, 34]]])).toMatchObject({ allowed: false, reasonKey: 'msg.roads.junctionTooClose' });
  });

  it('a building in the way of the bent road refuses it', () => {
    const world = cityOf(ACROSS);
    const bent = planOf(world, ['free', [[5, 16], [45, 24]]]);
    for (const cell of bent.tiles) {
      if (cell.z !== 20) (world as unknown as { occupancy: Map<number, unknown> }).occupancy.set(world.cellIndex(cell.x, cell.z), { kind: 'scenery', id: 'rock', nameKey: 'scenery.rock' });
    }
    expect(planOf(world, ['free', [[5, 16], [45, 24]]]).allowed).toBe(false);
  });

  it('is one price and one undo, and needs the money for all of it', () => {
    const world = cityOf(ACROSS, DOWN);
    const before = facts(world);
    const drag: Drag = ['free', [[15, 6], [45, 36]]];
    const { cost } = planOf(world, drag);
    expect(cost).toBeGreaterThan(0);
    expect(planOf(world, drag, { money: cost - 1 })).toMatchObject({ allowed: false, reasonKey: 'msg.money.notEnough' });
    expect(facts(world)).toBe(before);
    const bus = new CommandBus();
    build(world, drag, bus);
    const after = facts(world);
    bus.undo();
    expect(facts(world)).toBe(before);
    bus.redo();
    expect(facts(world)).toBe(after);
  });

  it('comes back the same from a save', () => {
    const world = cityOf(ACROSS, DOWN, ['free', [[15, 6], [45, 36]]]);
    const loaded = flatWorld({ size: 80 });
    restoreRoads(loaded, JSON.parse(JSON.stringify(saveRoads(world))));
    expect(junctionsOf(loaded)).toEqual(junctionsOf(world));
    expect([...loaded.roadCells].sort()).toEqual([...world.roadCells].sort());
  });
});

it('no merged road, drawn at random over a busy map, breaks an approved limit', () => {
  let seed = 7;
  const random = (n: number) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return Math.floor((seed / 2147483648) * n);
  };
  let merged = 0;
  const broken: string[] = [];
  for (let map = 0; map < 120; map += 1) {
    const world = cityOf(ACROSS, DOWN);
    for (let i = 0; i < 10; i += 1) {
      const points: P[] = [[4 + random(70), 4 + random(70)], [4 + random(70), 4 + random(70)], [4 + random(70), 4 + random(70)]];
      const shape = (['free', 'curve', 'arc', 'straight'] as RoadShape[])[random(4)];
      const drag: Drag = [shape, shape === 'free' || shape === 'straight' ? [points[0], points[2]] : points];
      const old = new Set(world.roads.edges.keys());
      const was = limitsBroken(world).filter((text) => !text.startsWith('radius')).length;
      const day = map * 10 + i + 2;
      const plan = planOf(world, drag, { day });
      const command = roadCommand(world, plan);
      if (!command) continue;
      new CommandBus().execute(command);
      if (!plan.merged) continue;
      merged += 1;
      const now = limitsBroken(world);
      // A road that was already there keeps its own bend when it is cut, so only the new road's bends count.
      const bends = now.filter((text) => text.startsWith('radius') && !old.has(text.split(' ')[1]) && world.roads.edges.get(text.split(' ')[1])!.builtDay === day);
      const rest = now.filter((text) => !text.startsWith('radius'));
      if (rest.length > was || bends.length > 0) broken.push(`${map} ${JSON.stringify(drag)} ${[...rest, ...bends].join('; ')}`);
    }
  }
  expect(merged).toBeGreaterThan(100);
  expect(broken).toEqual([]);
}, 30_000);

it('a drag past two loose road ends side by side does not go back and forth between them', () => {
  const world = cityOf(['straight', [[20, 10], [20, 19]]], ['straight', [[21, 30], [21, 20]]]);
  const started = performance.now();
  for (const shape of ['curve', 'arc'] as RoadShape[]) planOf(world, [shape, [[5, 18], [20, 20], [40, 22]]]);
  expect(performance.now() - started).toBeLessThan(500);
});
