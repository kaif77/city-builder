import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { CommandBus } from './commands';
import { edgePath, pathLength, type Pt } from './roadCurve';
import { bulldozeRoadCommand, planRoadBulldoze, planRoadShape, restoreRoads, roadCommand } from './roads';
import type { TerrainWorld } from './world';

/** The bulldozer on curves, and what it leaves inside another road (the owner's city, 2026-12-30). */
type P = [number, number];
const mid = ([x, z]: P): Pt => ({ x: (x + 0.5) * 8, z: (z + 0.5) * 8 });

function curve(from: P, to: P, middle: P, typeId = 'street'): TerrainWorld {
  const world = flatWorld({ size: 64 });
  const m = mid(middle);
  restoreRoads(world, {
    nodes: [{ id: 'a', y: 0, ...mid(from) }, { id: 'b', y: 0, ...mid(to) }],
    edges: [{ id: 'e', from: 'a', to: 'b', typeId, curve: { cx: m.x, cz: m.z }, profile: 'follow', levels: [], structure: null, surface: 'asphalt', sideL: 'auto', sideR: 'auto', builtDay: 1 }],
    junctions: [], nextNode: 9, nextEdge: 9,
  } as unknown as Parameters<typeof restoreRoads>[1]);
  return world;
}
function lines(world: TerrainWorld): Pt[][] {
  return [...world.roads.edges.values()].map((edge) => edgePath(world.roads.nodes.get(edge.from)!, world.roads.nodes.get(edge.to)!, edge.curve ? { x: edge.curve.cx, z: edge.curve.cz } : null, 1, 0.5));
}
function doze(world: TerrainWorld, x: number, z: number, mode: 'sandbox' | 'classic' = 'sandbox') {
  const bus = new CommandBus();
  const plan = planRoadBulldoze(world, { x, z }, { mode, day: 1 });
  expect(plan.allowed).toBe(true);
  bus.execute(bulldozeRoadCommand(world, plan)!);
  return { bus, plan };
}
function draw(world: TerrainWorld, typeId: string, from: P, to: P, shape: 'straight' | 'free' = 'straight'): void {
  const plan = planRoadShape(world, typeId, { x: from[0], z: from[1] }, { x: to[0], z: to[1] }, { money: 1e7, mode: 'classic', residents: 50000, day: 1, shape, snapAngle: false });
  expect(plan.allowed, plan.reasonKey ?? '').toBe(true);
  new CommandBus().execute(roadCommand(world, plan)!);
}
const near = (p: Pt, line: Pt[]) => Math.min(...line.map((q) => Math.hypot(p.x - q.x, p.z - q.z)));
const ends = (world: TerrainWorld) =>
  [...world.roads.edges.values()].map((edge) => [edge.from, edge.to].map((id) => world.roads.nodes.get(id)!).map((n) => `${n.x.toFixed(1)},${n.z.toFixed(1)}`).sort().join('>')).sort();

const SHAPES: Array<[string, P, P, P]> = [
  ['a gentle bend', [20, 30], [32, 30], [26, 33]], ['a half circle', [20, 30], [32, 30], [26, 36]], ['a bend down the map', [20, 20], [20, 30], [23, 25]],
  ['a slanted bend', [20, 20], [30, 28], [27, 22]], ['almost a ring', [25, 30], [27, 30], [26, 40]],
];

describe('bulldozing one tile of a curved road', () => {
  for (const [name, from, to, middle] of SHAPES) {
    it(`${name}: what is left lies on the old road, and the way it was drawn makes no difference`, () => {
      const cells = [...curve(from, to, middle).roadCells];
      const whole = lines(curve(from, to, middle))[0];
      for (const cell of cells) {
        const results = [[from, to], [to, from]].map(([a, b]) => {
          const world = curve(a as P, b as P, middle);
          const tile = world.cellFromIndex(cell);
          doze(world, tile.x, tile.z);
          const left = lines(world);
          for (const line of left) for (const point of line) expect(near(point, whole), `${tile.x},${tile.z}`).toBeLessThan(0.6);
          const meters = left.reduce((sum, line) => sum + pathLength(line), 0);
          expect(pathLength(whole) - meters).toBeLessThan(13);
          expect(pathLength(whole) - meters).toBeGreaterThan(0);
          expect(world.roadCells.has(cell)).toBe(false);
          return { pieces: left.length, meters };
        });
        expect(results[1].pieces).toBe(results[0].pieces);
        expect(Math.abs(results[1].meters - results[0].meters)).toBeLessThan(0.5);
      }
    });
  }

  it('undo brings the whole curve back, and the refund is for the piece that went', () => {
    const world = curve([32, 30], [20, 30], [26, 36]);
    world.treasury = 1000;
    const before = ends(world);
    const { bus, plan } = doze(world, 26, 36, 'classic');
    expect(plan.refund).toBeGreaterThan(40);
    expect(plan.refund).toBeLessThan(110);
    bus.undo();
    expect(ends(world)).toEqual(before);
    expect(world.treasury).toBe(1000);
  });
});

describe('nothing stays hidden inside another road', () => {
  const armsAt = (world: TerrainWorld, x: number, z: number) => {
    const at = mid([x, z]);
    const node = [...world.roads.nodes.values()].find((n) => Math.hypot(n.x - at.x, n.z - at.z) < 0.1);
    return node ? world.roads.edgesAtNode(node.id).length : 0;
  };
  for (const wide of ['street', 'fourLane', 'avenue']) {
    it(`a slanted street off a ${wide} goes with its last tile outside it`, () => {
      const world = flatWorld({ size: 64 });
      draw(world, wide, [10, 30], [40, 30]);
      draw(world, 'street', [25, 30], [30, 40], 'free');
      expect(armsAt(world, 25, 30)).toBe(3);
      const wideCells = new Set([...world.roads.edges.values()].filter((e) => [e.from, e.to].every((id) => Math.abs(world.roads.nodes.get(id)!.z - 244) < 1)).flatMap((e) => e.cells));
      const slant = [...world.roads.edges.values()].find((e) => e.cells.some((c) => Math.floor(c / 64) > 36))!;
      for (const cell of slant.cells.filter((c) => !wideCells.has(c))) {
        const tile = world.cellFromIndex(cell);
        const plan = planRoadBulldoze(world, tile, { mode: 'sandbox', day: 1 });
        if (plan.allowed) new CommandBus().execute(bulldozeRoadCommand(world, plan)!);
      }
      expect(armsAt(world, 25, 30)).toBe(2);
      for (const cell of wideCells) expect(world.roadCells.has(cell)).toBe(true);
      expect([...world.roadCells].every((cell) => wideCells.has(cell))).toBe(true);
    });
  }

  it('a tile a wide road only reaches past its end goes when it is clicked', () => {
    const world = flatWorld({ size: 64 });
    draw(world, 'fourLane', [20, 30], [30, 38], 'free');
    for (const cell of [...world.roadCells]) {
      if (!world.roadCells.has(cell)) continue;
      const before = new Set(world.roadCells);
      const { x, z } = world.cellFromIndex(cell);
      doze(world, x, z);
      expect(world.roadCells.has(cell), `${x},${z}`).toBe(false);
      for (const left of world.roadCells) expect(before.has(left)).toBe(true);
    }
    expect(world.roads.edges.size).toBe(0);
  });

  it('undo puts a street back with its hidden end', () => {
    const world = flatWorld({ size: 64 });
    draw(world, 'fourLane', [10, 30], [40, 30]);
    draw(world, 'street', [25, 30], [25, 40]);
    const before = ends(world);
    const { bus } = doze(world, 25, 32);
    expect(armsAt(world, 25, 30)).toBe(2);
    bus.undo();
    expect(ends(world)).toEqual(before);
    bus.redo();
    expect(armsAt(world, 25, 30)).toBe(2);
  });

  it('a tile of a street further out leaves the rest of the street joined', () => {
    const world = flatWorld({ size: 64 });
    draw(world, 'fourLane', [10, 30], [40, 30]);
    draw(world, 'street', [25, 30], [25, 40]);
    doze(world, 25, 36);
    expect(armsAt(world, 25, 30)).toBe(3);
  });
});
