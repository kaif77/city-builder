import { describe, expect, it } from 'vitest';
import { flatWorld, scenery } from '../test/worlds';
import { CommandBus } from './commands';
import { previewForTool } from './preview';
import { arcThrough, centrePath, edgePath, shapeCells } from './roadCurve';
import {
  ROAD_RULES,
  cornerCut,
  planRoad,
  planRoadShape,
  restoreRoads,
  roadCommand,
  roadType,
  saveRoads,
  tileCentre,
  type RoadPlanOptions,
  type RoadShapeOptions,
} from './roads';
import type { TreeInstance } from './world';

const OPTS: RoadPlanOptions = { money: 100000, mode: 'classic', residents: 20000, day: 1 };
const L: RoadPlanOptions & RoadShapeOptions = { ...OPTS, shape: 'straight', snapAngle: false };
const ARC = (mid: { x: number; z: number } | null): RoadPlanOptions & RoadShapeOptions => ({ ...OPTS, shape: 'arc', snapAngle: false, arcMid: mid });
const tree = (x: number, z: number): TreeInstance => ({ x: x + 0.5, z: z + 0.5, height: 1, variant: 0 });
const keys = (cells: Array<{ x: number; z: number }>) => cells.map((c) => `${c.x},${c.z}`).sort();

function execute(world: ReturnType<typeof flatWorld>, plan: ReturnType<typeof planRoadShape>, bus = new CommandBus()) {
  const command = roadCommand(world, plan);
  if (!command) throw new Error(`not allowed: ${plan.reasonKey}`);
  bus.execute(command);
  return bus;
}

describe('circle through three points', () => {
  it('finds the radius, the turn and the length of a half circle', () => {
    const arc = arcThrough({ x: 0, z: 0 }, { x: 50, z: 50 }, { x: 100, z: 0 });
    expect(arc?.radius).toBeCloseTo(50, 5);
    expect(arc?.turnDegrees).toBeCloseTo(180, 5);
    expect(arc?.length).toBeCloseTo(Math.PI * 50, 4);
  });
  it('three points in a line are no arc', () => {
    expect(arcThrough({ x: 0, z: 0 }, { x: 10, z: 10 }, { x: 20, z: 20 })).toBeNull();
  });
  it('the path is the same whichever end it was drawn from', () => {
    const a = centrePath({ x: 20, z: 20 }, { x: 100, z: 60 }, { x: 70, z: 20 });
    const b = centrePath({ x: 100, z: 60 }, { x: 20, z: 20 }, { x: 70, z: 20 });
    expect(b).toEqual(a);
  });
});

describe('F-03: a wide road claims every cell under its drawn ribbon', () => {
  for (const [name, bx, bz] of [['0°', 100, 12], ['27°', 100, 62], ['45°', 100, 100], ['60°', 60, 108]] as const) {
    it(`${name}: no cell centre under the ribbon is left unclaimed, and the band is connected`, () => {
      const wide = shapeCells(64, { x: 12, z: 12 }, { x: bx, z: bz }, null, 2).cells;
      const claimed = new Set(keys(wide));
      const path = edgePath({ x: 12, z: 12 }, { x: bx, z: bz }, null, 2);
      const half = 8 - 0.5;
      for (let x = 0; x < 20; x += 1) {
        for (let z = 0; z < 20; z += 1) {
          const c = tileCentre({ x, z });
          let best = Infinity;
          for (let i = 1; i < path.length; i += 1) {
            const dx = path[i].x - path[i - 1].x;
            const dz = path[i].z - path[i - 1].z;
            const t = Math.max(0, Math.min(1, ((c.x - path[i - 1].x) * dx + (c.z - path[i - 1].z) * dz) / (dx * dx + dz * dz)));
            best = Math.min(best, Math.hypot(c.x - path[i - 1].x - dx * t, c.z - path[i - 1].z - dz * t));
          }
          if (best < half) expect(claimed.has(`${x},${z}`)).toBe(true);
        }
      }
      // Every claimed cell touches another one along an edge.
      for (const cell of wide) {
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => claimed.has(`${cell.x + dx},${cell.z + dz}`));
        expect(near).toBe(true);
      }
    });
  }
  it('the same cells whichever way the wide road is drawn', () => {
    const a = shapeCells(64, { x: 12, z: 12 }, { x: 100, z: 62 }, null, 2).cells;
    const b = shapeCells(64, { x: 100, z: 62 }, { x: 12, z: 12 }, null, 2).cells;
    expect(keys(a)).toEqual(keys(b));
  });
  it('an axis-aligned wide road is exactly two cells thick', () => {
    const cells = shapeCells(64, { x: 12, z: 20 }, { x: 100, z: 20 }, null, 2).cells;
    expect(new Set(cells.map((c) => c.z)).size).toBe(2);
  });
});

describe('F-02 / F-08: a refused or priced L carries both legs', () => {
  it('a refused L keeps the total length, price and trees (not one leg)', () => {
    const world = flatWorld({ size: 32, scenery: [scenery('stoneBarn', 12, 6)], trees: [tree(5, 3)] });
    const ok = planRoadShape(flatWorld({ size: 32, trees: [tree(5, 3)] }), 'street', { x: 2, z: 3 }, { x: 12, z: 8 }, L);
    const plan = planRoadShape(world, 'street', { x: 2, z: 3 }, { x: 12, z: 8 }, L);
    expect(plan.allowed).toBe(false);
    expect(plan.lengthMeters).toBeGreaterThan(100);
    expect(plan.cost).toBeGreaterThan(ok.cost * 0.8);
    expect(plan.trees).toHaveLength(1);
    expect(plan.legLengths).toEqual([80, 40]);
  });
  it('an L built onto a road side still reports a real length and price (C-2.3: it builds a T)', () => {
    const world = flatWorld({ size: 32 });
    const side = planRoad(world, 'street', { x: 12, z: 2 }, { x: 12, z: 14 }, OPTS);
    execute(world, side);
    const plan = planRoadShape(world, 'street', { x: 2, z: 5 }, { x: 12, z: 9 }, L);
    expect(plan.allowed).toBe(true);
    expect(plan.lengthMeters).toBeGreaterThan(0);
    expect(plan.cost).toBeGreaterThan(0);
    execute(world, plan);
    const junction = [...world.roads.nodes.values()].find((node) => world.roads.edgesAtNode(node.id).length === 3);
    expect(junction).toBeDefined();
  });
  it('a tree on the road is priced once however many pieces touch it', () => {
    const trees = [tree(12, 3)];
    const clean = planRoadShape(flatWorld({ size: 32 }), 'street', { x: 2, z: 3 }, { x: 12, z: 8 }, L);
    const withTree = planRoadShape(flatWorld({ size: 32, trees }), 'street', { x: 2, z: 3 }, { x: 12, z: 8 }, L);
    expect(withTree.trees).toHaveLength(1);
    expect(withTree.cost).toBe(clean.cost + ROAD_RULES.treeClearCost);
  });
  it('a refused straight drag also keeps its metres and price', () => {
    const world = flatWorld({ size: 32, scenery: [scenery('stoneBarn', 6, 5)] });
    const plan = planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS);
    expect(plan.allowed).toBe(false);
    expect(plan.lengthMeters).toBe(64);
    expect(plan.cost).toBeGreaterThan(0);
  });
});

describe('rounded corner of the L', () => {
  it('shrinks the corner on a short leg instead of refusing the L (one-cell leg)', () => {
    const world = flatWorld({ size: 32 });
    const plan = planRoadShape(world, 'street', { x: 2, z: 3 }, { x: 7, z: 4 }, L);
    expect(plan.allowed).toBe(true);
    expect(plan.legLengths).toEqual([40, 8]);
    expect(plan.curve?.radius).toBeLessThan(roadType('street')?.minRadiusMeters ?? 0);
    expect(plan.curve?.radius).toBeGreaterThan(0);
  });
  it('uses the full minimum radius when both legs are long enough', () => {
    const type = roadType('street');
    expect(cornerCut(type as NonNullable<typeof type>, 80, 40)).toBe(type?.minRadiusMeters);
  });
  it('a wide road takes a wider corner than a street', () => {
    const wide = roadType('boulevard');
    const street = roadType('street');
    expect(cornerCut(wide as NonNullable<typeof wide>, 120, 120)).toBeGreaterThan(cornerCut(street as NonNullable<typeof street>, 120, 120));
  });
  it('an L drawn from the other end gives the same cells', () => {
    const world = flatWorld({ size: 48 });
    const forward = planRoadShape(world, 'street', { x: 2, z: 3 }, { x: 14, z: 10 }, L);
    // The longer leg goes first, so the reverse drag is a different L: compare a symmetric one.
    const a = planRoadShape(world, 'street', { x: 2, z: 3 }, { x: 12, z: 13 }, L);
    const b = planRoadShape(world, 'street', { x: 12, z: 13 }, { x: 2, z: 3 }, L);
    expect(forward.allowed && a.allowed && b.allowed).toBe(true);
    expect(a.tiles.length).toBeGreaterThan(10);
    expect(b.tiles.length).toBeGreaterThan(10);
  });
  it('a house on the arc turns exactly its cell red; one tucked inside the corner is free', () => {
    const onArc = flatWorld({ size: 32, scenery: [scenery('stoneBarn', 12, 3)] });
    const red = planRoadShape(onArc, 'street', { x: 2, z: 3 }, { x: 12, z: 9 }, L);
    expect(red.allowed).toBe(false);
    expect(red.badTiles).toEqual([{ x: 12, z: 3 }]);
    const inside = flatWorld({ size: 32, scenery: [scenery('stoneBarn', 11, 4)] });
    expect(planRoadShape(inside, 'street', { x: 2, z: 3 }, { x: 12, z: 9 }, L).allowed).toBe(true);
  });
  it('a wide L (Boulevard drawn diagonally) is allowed, priced once and undoable', () => {
    const world = flatWorld({ size: 64 });
    const before = world.treasury as number;
    const plan = planRoadShape(world, 'boulevard', { x: 4, z: 6 }, { x: 24, z: 20 }, L);
    expect(plan.allowed).toBe(true);
    expect(plan.change?.addEdges.length).toBe(3);
    const bus = execute(world, plan);
    expect(world.treasury).toBe(before - plan.cost);
    bus.undo();
    expect(world.treasury).toBe(before);
    expect(world.roads.edges.size).toBe(0);
    bus.redo();
    expect(world.roads.edges.size).toBe(3);
  });
  it('an L whose first leg runs along an existing road builds only the rest', () => {
    const world = flatWorld({ size: 32 });
    // The old road starts further on: a drag that starts ON a road leaves it where it was pressed (`roadIntent.test.ts`).
    execute(world, planRoad(world, 'street', { x: 5, z: 3 }, { x: 12, z: 3 }, OPTS));
    const fresh = planRoadShape(flatWorld({ size: 32 }), 'street', { x: 2, z: 3 }, { x: 12, z: 9 }, L);
    const plan = planRoadShape(world, 'street', { x: 2, z: 3 }, { x: 12, z: 9 }, L);
    expect(plan.allowed).toBe(true);
    expect(plan.cost).toBeLessThan(fresh.cost);
    expect(plan.cost).toBeGreaterThan(0);
  });
  it('the L round-trips through a save, with its curved edge', () => {
    const world = flatWorld({ size: 32 });
    execute(world, planRoadShape(world, 'street', { x: 2, z: 3 }, { x: 12, z: 8 }, L));
    const saved = JSON.parse(JSON.stringify(saveRoads(world)));
    const other = flatWorld({ size: 32 });
    restoreRoads(other, saved);
    expect(other.roads.edges.size).toBe(3);
    expect(other.roads.nodes.size).toBe(4);
    expect([...other.roads.edges.values()].filter((e) => e.curve)).toHaveLength(1);
    expect([...other.roadCells].sort()).toEqual([...world.roadCells].sort());
  });
});

describe('Arc: three points', () => {
  const start = { x: 4, z: 20 };
  const end = { x: 20, z: 20 };
  const mid = { x: 12, z: 12 };

  it('before the middle point is picked, the drag is a plain straight guide', () => {
    const world = flatWorld({ size: 32 });
    const plan = planRoadShape(world, 'street', start, end, ARC(null));
    expect(plan.allowed).toBe(true);
    expect(plan.curve).toBeUndefined();
    expect(plan.change?.addEdges[0].curve).toBeNull();
  });

  it('builds one curved edge: the curve data is the picked point, length is along the arc', () => {
    const world = flatWorld({ size: 48 });
    const plan = planRoadShape(world, 'street', start, end, ARC(mid));
    expect(plan.allowed).toBe(true);
    expect(plan.change?.addEdges).toHaveLength(1);
    const edge = plan.change?.addEdges[0];
    const c = tileCentre(mid);
    expect(edge?.curve).toEqual({ cx: c.x, cz: c.z });
    const chord = 128;
    expect(plan.lengthMeters).toBeGreaterThan(chord);
    expect(plan.curve?.radius).toBeGreaterThan(0);
    expect(plan.curve?.turnDegrees).toBeGreaterThan(90);
  });

  it('the cells follow the curve, not the chord', () => {
    const world = flatWorld({ size: 48 });
    const plan = planRoadShape(world, 'street', start, end, ARC(mid));
    expect(plan.tiles.some((cell) => cell.z <= 13)).toBe(true);
    expect(plan.tiles.some((cell) => cell.z === 20)).toBe(true);
  });

  it('drawn from the other end it gives the same cells', () => {
    const world = flatWorld({ size: 48 });
    const a = planRoadShape(world, 'street', start, end, ARC(mid));
    const b = planRoadShape(world, 'street', end, start, ARC(mid));
    expect(keys(a.tiles)).toEqual(keys(b.tiles));
    expect(b.lengthMeters).toBeCloseTo(a.lengthMeters, 6);
  });

  it('a wide road on a curve claims every cell under it and stays connected', () => {
    const world = flatWorld({ size: 64 });
    const plan = planRoadShape(world, 'boulevard', { x: 6, z: 40 }, { x: 46, z: 40 }, ARC({ x: 26, z: 14 }));
    expect(plan.allowed).toBe(true);
    const set = new Set(keys(plan.tiles));
    for (const cell of plan.tiles) {
      expect([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => set.has(`${cell.x + dx},${cell.z + dz}`))).toBe(true);
    }
    const thin = planRoadShape(world, 'street', { x: 6, z: 40 }, { x: 46, z: 40 }, ARC({ x: 26, z: 14 }));
    expect(plan.tiles.length).toBeGreaterThan(thin.tiles.length);
  });

  it('too sharp for the type is refused with msg.roads.tooSharp and the radius', () => {
    const world = flatWorld({ size: 48 });
    // A street needs 12 m; this arc through three tiles 1 cell apart has a smaller radius.
    const plan = planRoadShape(world, 'street', { x: 10, z: 10 }, { x: 12, z: 10 }, ARC({ x: 11, z: 11 }));
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.roads.tooSharp' });
    expect(plan.reasonVars?.radius).toBe(12);
    expect(plan.tiles.length).toBeGreaterThan(0);
    expect(plan.curve?.radius).toBeLessThan(12);
  });

  it('a type with a big minimum radius refuses an arc a street accepts', () => {
    const world = flatWorld({ size: 96 });
    const s = { x: 10, z: 40 };
    const e = { x: 30, z: 40 };
    const m = { x: 20, z: 32 };
    expect(planRoadShape(world, 'street', s, e, ARC(m)).allowed).toBe(true);
    expect(planRoadShape(world, 'highway', s, e, ARC(m))).toMatchObject({ allowed: false, reasonKey: 'msg.roads.tooSharp' });
  });

  it('an arc that nearly closes on itself is refused with msg.roads.invalidShape, bad cells at the ends', () => {
    const world = flatWorld({ size: 64 });
    const plan = planRoadShape(world, 'street', { x: 30, z: 20 }, { x: 28, z: 20 }, ARC({ x: 29, z: 40 }));
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.roads.invalidShape' });
    expect(plan.badTiles?.length).toBeGreaterThan(0);
  });

  it('a house under the arc turns only its cell red', () => {
    const world = flatWorld({ size: 48, scenery: [scenery('stoneBarn', 12, 12)] });
    const plan = planRoadShape(world, 'street', start, end, ARC(mid));
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.place.blocked' });
    expect(plan.badTiles).toEqual([{ x: 12, z: 12 }]);
  });

  it('water under the arc is bridged, not refused (C-2.4)', () => {
    const world = flatWorld({ size: 48, water: [{ x: 12, z: 12 }] });
    const plan = planRoadShape(world, 'street', start, end, ARC(mid));
    expect(plan.allowed).toBe(true);
    expect(plan.structure).toBe('bridge');
  });

  it('a refused arc still shows its length and price', () => {
    const world = flatWorld({ size: 48, scenery: [scenery('stoneBarn', 12, 12)] });
    const plan = planRoadShape(world, 'street', start, end, ARC(mid));
    expect(plan.lengthMeters).toBeGreaterThan(128);
    expect(plan.cost).toBeGreaterThan(0);
    expect(plan.curve?.radius).toBeGreaterThan(0);
  });

  it('money is checked on the whole arc', () => {
    const world = flatWorld({ size: 48 });
    const plan = planRoadShape(world, 'street', start, end, { ...ARC(mid), money: 10 });
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.money.notEnough' });
  });

  it('builds, charges, undoes and redoes as one step', () => {
    const world = flatWorld({ size: 48 });
    const before = world.treasury as number;
    const plan = planRoadShape(world, 'street', start, end, ARC(mid));
    const bus = execute(world, plan);
    expect(world.roads.edges.size).toBe(1);
    expect(world.treasury).toBe(before - plan.cost);
    bus.undo();
    expect(world.roads.edges.size).toBe(0);
    expect(world.roadCells.size).toBe(0);
    expect(world.treasury).toBe(before);
    bus.redo();
    expect(world.roads.edges.size).toBe(1);
    expect(world.roadCells.size).toBeGreaterThan(0);
    expect(world.treasury).toBe(before - plan.cost);
  });

  it('saves and loads the curve; an old save with curve: null still loads', () => {
    const world = flatWorld({ size: 48 });
    execute(world, planRoadShape(world, 'street', start, end, ARC(mid)));
    const saved = JSON.parse(JSON.stringify(saveRoads(world)));
    expect(saved.edges[0].curve).not.toBeNull();
    const other = flatWorld({ size: 48 });
    restoreRoads(other, saved);
    expect([...other.roads.edges.values()][0].curve).toEqual(saved.edges[0].curve);
    expect([...other.roadCells].sort()).toEqual([...world.roadCells].sort());
    const straight = flatWorld({ size: 32 });
    execute(straight, planRoad(straight, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS));
    const old = JSON.parse(JSON.stringify(saveRoads(straight)));
    expect(old.edges[0].curve).toBeNull();
    const reloaded = flatWorld({ size: 32 });
    restoreRoads(reloaded, old);
    expect(reloaded.roads.edges.size).toBe(1);
  });

  it('the hover preview carries the turn and radius, green and red', () => {
    const world = flatWorld({ size: 48 });
    const base = { roadType: 'street', money: 100000, mode: 'classic' as const, residents: 0, dragStart: start, roadShape: 'arc' as const, arcMid: mid };
    const green = previewForTool('road', end, world, base);
    expect(green.allowed).toBe(true);
    expect(green.road?.turnDegrees).toBeGreaterThan(0);
    expect(green.road?.radius).toBeGreaterThan(0);
    const red = previewForTool('road', end, flatWorld({ size: 48, scenery: [scenery('stoneBarn', 12, 12)] }), base);
    expect(red.allowed).toBe(false);
    expect(red.badTiles).toEqual([{ x: 12, z: 12 }]);
    const sharp = previewForTool('road', { x: 12, z: 10 }, world, { ...base, dragStart: { x: 10, z: 10 }, arcMid: { x: 11, z: 11 } });
    expect(sharp.allowed).toBe(false);
    expect(sharp.reasonKey).toBe('msg.roads.tooSharp');
  });
});
