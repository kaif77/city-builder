import { describe, expect, it } from 'vitest';
import { flatWorld, scenery } from '../test/worlds';
import { CommandBus } from './commands';
import { looseRoadEnd, planRoadShape, roadCommand, type RoadPlanOptions, type RoadShape } from './roads';

// The road a player means, not the one the raw tiles spell (players' reports 2026-12-30): block closing,
// side streets, a hand that slips one tile, and a drag that starts right beside a road's end.
const OPTS: RoadPlanOptions = { money: 1_000_000, mode: 'classic', residents: 20000, day: 1 };
type Row = [number, number, number, number];
type World = ReturnType<typeof flatWorld>;

const plan = (world: World, [ax, az, bx, bz]: Row, type = 'street', shape: RoadShape = 'straight', extra: Partial<RoadPlanOptions> = {}) =>
  planRoadShape(world, type, { x: ax, z: az }, { x: bx, z: bz }, { ...OPTS, ...extra, shape, snapAngle: false });
function build(world: World, row: Row, type = 'street', shape: RoadShape = 'straight') {
  const made = plan(world, row, type, shape);
  const command = roadCommand(world, made);
  if (!command) throw new Error(`refused: ${made.reasonKey}`);
  const bus = new CommandBus();
  bus.execute(command);
  return bus;
}
const grid = (...rows: Row[]) => {
  const world = flatWorld({ size: 64 });
  rows.forEach((row) => build(world, row));
  return world;
};
const armsAt = (world: World, x: number, z: number) => {
  const node = [...world.roads.nodes.values()].find((n) => Math.floor(n.x / 8) === x && Math.floor(n.z / 8) === z);
  return node ? world.roads.edgesAtNode(node.id).length : 0;
};
const isRoad = (world: World, x: number, z: number) => world.roadCells.has(world.cellIndex(x, z));
/** How many separate road networks there are. */
function networks(world: World): number {
  const seen = new Set<string>();
  let count = 0;
  for (const first of world.roads.nodes.keys()) {
    if (seen.has(first)) continue;
    count += 1;
    const queue = [first];
    while (queue.length > 0) {
      const id = queue.pop() as string;
      if (seen.has(id)) continue;
      seen.add(id);
      for (const edge of world.roads.edgesAtNode(id)) queue.push(edge.from, edge.to);
    }
  }
  return count;
}
/** Every road runs along the grid, with no slant and no bend. */
const allSquare = (world: World) =>
  [...world.roads.edges.values()].every((edge) => {
    const a = world.roads.nodes.get(edge.from)!;
    const b = world.roads.nodes.get(edge.to)!;
    return !edge.curve && (Math.abs(a.x - b.x) < 0.01 || Math.abs(a.z - b.z) < 0.01);
  });

const TWO_ENDS: Row[] = [[2, 20, 40, 20], [8, 20, 8, 12], [20, 20, 20, 12]];

describe('1: a street that closes a block joins both street ends', () => {
  it.each<[string, Row]>([
    ['one tile past the ends', [8, 11, 20, 11]],
    ['the same, drawn backwards', [20, 11, 8, 11]],
    ['one tile past, starting a tile early', [7, 11, 20, 11]],
    ['one tile past, stopping a tile late', [8, 11, 21, 11]],
    ['one tile past, a tile over at both ends', [7, 11, 21, 11]],
    ['one tile past, a tile short at both ends', [9, 11, 19, 11]],
    ['exactly on the ends', [8, 12, 20, 12]],
  ])('%s', (_, row) => {
    const world = grid(...TWO_ENDS);
    const bus = build(world, row);
    expect(networks(world)).toBe(1);
    expect(armsAt(world, 8, 12)).toBeGreaterThanOrEqual(2);
    expect(armsAt(world, 20, 12)).toBeGreaterThanOrEqual(2);
    expect(allSquare(world)).toBe(true);
    bus.undo();
    expect(isRoad(world, 14, 12)).toBe(false);
  });

  it('works up and down the map too', () => {
    const world = grid([20, 2, 20, 40], [20, 8, 12, 8], [20, 20, 12, 20]);
    build(world, [11, 8, 11, 20]);
    expect(networks(world)).toBe(1);
    expect(allSquare(world)).toBe(true);
  });

  it('a second street right beside an equal one still stays its own street', () => {
    const world = grid([8, 12, 20, 12]);
    build(world, [8, 11, 20, 11]);
    expect(isRoad(world, 14, 11)).toBe(true);
    expect(networks(world)).toBe(2);
  });

  it('and so does a street outside a block that is already closed', () => {
    const world = grid(...TWO_ENDS, [8, 12, 20, 12]);
    build(world, [8, 11, 20, 11]);
    expect(isRoad(world, 14, 11)).toBe(true);
    expect(allSquare(world)).toBe(true);
  });
});

describe('2: a side street leaves the road where the player pressed', () => {
  it('when the drag goes further along the road than away from it', () => {
    const world = grid([2, 20, 40, 20]);
    build(world, [10, 20, 22, 26]);
    expect(armsAt(world, 10, 20)).toBe(3);
    expect(armsAt(world, 22, 20)).toBe(0);
    expect(isRoad(world, 22, 26)).toBe(true);
  });

  it('and one drawn towards a road arrives where the player let go', () => {
    const world = grid([2, 20, 40, 20]);
    build(world, [12, 32, 18, 20]);
    expect(armsAt(world, 18, 20)).toBe(3);
    expect(armsAt(world, 12, 20)).toBe(0);
  });

  it('between two roads the pressed end decides', () => {
    const world = grid([2, 20, 40, 20], [2, 30, 40, 30]);
    build(world, [10, 20, 24, 30]);
    expect(armsAt(world, 10, 20)).toBe(3);
    expect(networks(world)).toBe(1);
  });

  it('from the end of a road, or from empty ground, the longer leg still goes first', () => {
    const world = grid([2, 20, 12, 20]);
    build(world, [12, 20, 24, 26]);
    expect(isRoad(world, 20, 20)).toBe(true);
    build(world, [30, 40, 42, 46]);
    expect(isRoad(world, 38, 40)).toBe(true);
  });
});

describe('3: a hand that slips one tile still draws a straight street', () => {
  it.each<[string, Row, [number, number]]>([
    ['across', [10, 30, 24, 31], [24, 30]],
    ['across, the other way', [24, 30, 10, 29], [10, 30]],
    ['down', [10, 30, 11, 44], [10, 44]],
    ['up', [10, 44, 9, 30], [10, 30]],
    ['just long enough', [10, 30, 16, 31], [16, 30]],
  ])('%s', (_, row, end) => {
    const world = flatWorld({ size: 64 });
    build(world, row);
    expect(allSquare(world)).toBe(true);
    expect(world.roads.edges.size).toBe(1);
    expect(isRoad(world, ...end)).toBe(true);
    expect(isRoad(world, row[2], row[3])).toBe(false);
  });

  it('a wide road does the same', () => {
    const world = flatWorld({ size: 64 });
    build(world, [10, 30, 24, 31], 'avenue');
    expect(world.roads.edges.size).toBe(1);
    expect(allSquare(world)).toBe(true);
  });

  it('a slip of two tiles, or a short drag, is a corner the player wants', () => {
    for (const row of [[10, 30, 24, 32], [10, 30, 15, 31]] as Row[]) {
      const world = flatWorld({ size: 64 });
      build(world, row);
      expect(isRoad(world, row[2], row[3])).toBe(true);
      expect(allSquare(world)).toBe(false);
    }
  });

  it('never gives up a join: a corner that reaches a road end keeps it', () => {
    const world = grid([24, 31, 40, 31]);
    build(world, [10, 30, 24, 31]);
    expect(networks(world)).toBe(1);
  });

  it('keeps the slipped end when that is the one that joins', () => {
    const world = grid([24, 31, 40, 31]);
    build(world, [10, 30, 24, 31]);
    expect(isRoad(world, 10, 31)).toBe(true);
    expect(allSquare(world)).toBe(true);
  });

  it('a slip onto the road beside it stays on the road that was meant', () => {
    const world = grid([2, 20, 40, 20]);
    expect(plan(world, [10, 20, 24, 21])).toMatchObject({ allowed: true, noop: true });
  });

  it('takes the row of the other end when something stands in the first one', () => {
    const world = flatWorld({ size: 64, scenery: [scenery('stoneBarn', 18, 30)] });
    build(world, [10, 30, 23, 31]);
    expect(allSquare(world)).toBe(true);
    expect(isRoad(world, 18, 31)).toBe(true);
  });

  it('charges for the straight street that the preview shows', () => {
    const world = flatWorld({ size: 64 });
    expect(plan(world, [10, 30, 24, 31]).cost).toBe(plan(world, [10, 30, 24, 30]).cost);
    expect(plan(world, [10, 30, 24, 31], 'street', 'straight', { money: 5 })).toMatchObject({ allowed: false, reasonKey: 'msg.money.notEnough' });
  });

  it('a free line keeps its angle', () => {
    const world = flatWorld({ size: 64 });
    build(world, [10, 30, 24, 31], 'street', 'free');
    expect(allSquare(world)).toBe(false);
  });

  it('the "stops just short" note looks along the street that is built', () => {
    const world = grid([26, 20, 26, 40]);
    const row: Row = [10, 30, 24, 31];
    const made = plan(world, row);
    const loose = looseRoadEnd(world, made, { x: 10, z: 30 }, { x: 24, z: 31 }, { shape: 'straight', snapAngle: false });
    expect(loose).toEqual({ tile: { x: 24, z: 30 }, gap: 1 });
  });
});

describe('4: a street drawn beside a road end is straight', () => {
  it.each<[string, Row]>([
    ['starting beside the end', [8, 11, 24, 11]],
    ['ending beside the end', [24, 11, 8, 11]],
  ])('%s of a street that points at it: joined and square', (_, row) => {
    const world = grid([2, 20, 40, 20], [8, 20, 8, 12]);
    build(world, row);
    expect(networks(world)).toBe(1);
    expect(allSquare(world)).toBe(true);
    expect(armsAt(world, 8, 12)).toBe(2);
  });

  it('with the free shape too', () => {
    const world = grid([2, 20, 40, 20], [8, 20, 8, 12]);
    build(world, [8, 11, 24, 11], 'street', 'free');
    expect(allSquare(world)).toBe(true);
    expect(networks(world)).toBe(1);
  });

  it('on past the end of a street in the next row: carries that street on', () => {
    const world = grid([8, 12, 20, 12]);
    build(world, [20, 11, 32, 11]);
    expect(networks(world)).toBe(1);
    expect(allSquare(world)).toBe(true);
    expect(isRoad(world, 30, 12)).toBe(true);
  });

  it('back along a street in the next row: its own street, as drawn', () => {
    const world = grid([8, 12, 20, 12]);
    build(world, [20, 11, 10, 11]);
    expect(isRoad(world, 15, 11)).toBe(true);
    expect(allSquare(world)).toBe(true);
  });

  it('stays straight on its own tiles when there is no room on the joined line', () => {
    const world = flatWorld({ size: 64, scenery: [scenery('stoneBarn', 14, 12)] });
    build(world, [8, 20, 8, 12]);
    build(world, [8, 11, 24, 11]);
    expect(allSquare(world)).toBe(true);
    expect(isRoad(world, 14, 11)).toBe(true);
  });

  it('an L that ends beside a road end meets it squarely', () => {
    const world = grid([30, 40, 30, 32]);
    build(world, [10, 20, 29, 32]);
    expect(networks(world)).toBe(1);
    const slanted = [...world.roads.edges.values()].filter((edge) => {
      const a = world.roads.nodes.get(edge.from)!;
      const b = world.roads.nodes.get(edge.to)!;
      return !edge.curve && Math.abs(a.x - b.x) > 0.01 && Math.abs(a.z - b.z) > 0.01;
    });
    expect(slanted).toEqual([]);
  });
});

describe('5: a street never touches a road it does not join (owner, 2026-12-30)', () => {
  // The player's own spot: two side streets two tiles apart, and a third one squeezed in between.
  const SPOT: Row[] = [[2, 10, 40, 10], [20, 10, 20, 30], [20, 20, 22, 20], [20, 22, 22, 22]];
  it.each<[string, Row]>([
    ['starting beside the road', [21, 21, 26, 21]],
    ['ending beside it', [26, 21, 21, 21]],
    ['pressed on the road itself', [20, 21, 26, 21]],
  ])('%s: refused with the reason, nothing is built', (_, row) => {
    const world = grid(...SPOT);
    const made = plan(world, row);
    expect(made).toMatchObject({ allowed: false, reasonKey: 'msg.roads.junctionTooClose', change: null });
    expect(made.badTiles?.length).toBeGreaterThan(0);
    expect(roadCommand(world, made)).toBeNull();
  });

  it('one end joins and the other cannot: refused too', () => {
    const world = grid(...SPOT, [30, 12, 30, 30]);
    expect(plan(world, [29, 21, 21, 21])).toMatchObject({ allowed: false, reasonKey: 'msg.roads.junctionTooClose' });
  });

  it.each<RoadShape>(['free', 'curve'])('the same with the %s shape', (shape) => {
    const world = grid(...SPOT);
    const trail = [26, 25, 24, 23, 22, 21].map((x) => ({ x, z: 21 }));
    const made = planRoadShape(world, 'street', trail[0], trail[5], { ...OPTS, shape, snapAngle: false, trail });
    expect(made).toMatchObject({ allowed: false, reasonKey: 'msg.roads.junctionTooClose' });
  });

  it('a tile further away it is an ordinary loose street, and two tiles from the junctions it joins', () => {
    const world = grid(...SPOT);
    expect(plan(world, [23, 21, 28, 21]).allowed).toBe(true);
    build(world, [21, 24, 28, 24]);
    expect(networks(world)).toBe(1);
  });

  it('a street along a road is still its own street', () => {
    const world = grid([2, 10, 40, 10]);
    expect(plan(world, [10, 11, 20, 11]).allowed).toBe(true);
  });
});

describe('6: a road joins the end of a wide road from either half (owner, 2026-12-30)', () => {
  const WIDE = ['boulevard', 'fourLane', 'avenue'];
  // [the wide road, the two rows in front of its end, the way out]
  const ENDS: Array<[string, Row, 'x' | 'z', 1 | -1]> = [
    ['to the right', [10, 20, 20, 20], 'x', 1],
    ['to the left', [20, 20, 10, 20], 'x', -1],
    ['downwards', [20, 10, 20, 20], 'z', 1],
    ['upwards', [20, 20, 20, 10], 'z', -1],
  ];
  for (const wide of WIDE) {
    for (const [name, road, axis, way] of ENDS) {
      it(`${wide} ${name}: on its last tile or one past it, drawn away or towards`, () => {
        for (const type of ['street', 'oneWay1']) {
          for (const half of [0, 1]) {
            for (const past of [0, 1]) {
              for (const towards of [false, true]) {
                const world = flatWorld({ size: 64 });
                build(world, road, wide);
                const near = axis === 'x' ? [road[2] + way * past, 20 + half] : [20 - half, road[3] + way * past]; // the second row lies left of a road down the map
                const far = axis === 'x' ? [near[0] + way * 9, near[1]] : [near[0], near[1] + way * 9];
                const row = (towards ? [...far, ...near] : [...near, ...far]) as Row;
                build(world, row, type);
                const what = `${type} half ${half} past ${past} towards ${towards}`;
                expect(networks(world), what).toBe(1);
                expect(allSquare(world), what).toBe(true);
                expect(world.roads.edges.size, what).toBe(2);
              }
            }
          }
        }
      });
    }
  }

  it('a slip of one tile, on the way out', () => {
    for (const z of [20, 21]) {
      for (const slip of [-1, 1]) {
        const world = flatWorld({ size: 64 });
        build(world, [10, 20, 20, 20], 'fourLane');
        build(world, [21, z, 32, z + slip]);
        expect(networks(world)).toBe(1);
        expect(allSquare(world)).toBe(true);
      }
    }
  });

  it('between two wide roads in line', () => {
    for (const z of [20, 21]) {
      const world = flatWorld({ size: 64 });
      build(world, [4, 20, 14, 20], 'fourLane');
      build(world, [30, 20, 40, 20], 'fourLane');
      build(world, [15, z, 29, z]);
      expect(networks(world)).toBe(1);
      expect(allSquare(world)).toBe(true);
    }
  });

  it('an L leaves the end straight', () => {
    for (const x of [20, 21]) {
      const world = flatWorld({ size: 64 });
      build(world, [10, 20, 20, 20], 'fourLane');
      build(world, [x, 21, 34, 28]);
      expect(networks(world)).toBe(1);
      const slanted = [...world.roads.edges.values()].filter((edge) => {
        const a = world.roads.nodes.get(edge.from)!;
        const b = world.roads.nodes.get(edge.to)!;
        return !edge.curve && Math.abs(a.x - b.x) > 0.01 && Math.abs(a.z - b.z) > 0.01;
      });
      expect(slanted).toEqual([]);
    }
  });

  it('a wide road drawn up to the end of a street joins it, whichever half meets it', () => {
    for (const z of [20, 21]) {
      const world = flatWorld({ size: 64 });
      build(world, [30, z, 40, z]);
      build(world, [10, 20, 29, 20], 'fourLane');
      expect(networks(world)).toBe(1);
      expect(allSquare(world)).toBe(true);
    }
    for (const x of [20, 19]) {
      const world = flatWorld({ size: 64 });
      build(world, [x, 30, x, 40]);
      build(world, [20, 10, 20, 29], 'fourLane');
      expect(networks(world)).toBe(1);
      expect(allSquare(world)).toBe(true);
    }
  });

  it('a pencil road joins from the other half too', () => {
    const world = flatWorld({ size: 64 });
    build(world, [10, 20, 20, 20], 'fourLane');
    const trail = Array.from({ length: 10 }, (_, i) => ({ x: 21 + i, z: 21 }));
    const made = planRoadShape(world, 'street', trail[0], trail[9], { ...OPTS, shape: 'curve', snapAngle: false, trail });
    expect(made.allowed).toBe(true);
    new CommandBus().execute(roadCommand(world, made)!);
    expect(networks(world)).toBe(1);
  });

  it('a street that passes across the end, or runs beside the wide road, is not pulled along', () => {
    const world = flatWorld({ size: 64 });
    build(world, [10, 20, 20, 20], 'fourLane');
    build(world, [30, 20, 21, 30]);
    build(world, [11, 22, 19, 22]);
    expect(isRoad(world, 15, 22)).toBe(true);
    expect(isRoad(world, 21, 30)).toBe(true);
  });

  it('a street with something in the joining row still joins', () => {
    const world = flatWorld({ size: 64, scenery: [scenery('stoneBarn', 28, 20)] });
    build(world, [10, 20, 20, 20], 'fourLane');
    const made = plan(world, [21, 21, 32, 21]);
    if (made.allowed) new CommandBus().execute(roadCommand(world, made)!);
    expect(networks(world)).toBe(1);
  });
});
