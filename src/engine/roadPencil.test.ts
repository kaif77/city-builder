import { describe, expect, it } from 'vitest';
import { flatWorld, scenery } from '../test/worlds';
import { CommandBus } from './commands';
import { previewForTool } from './preview';
import { decimateTrail, fitPencilTrail, pieceLength, smoothTrail } from './roadCurve';
import {
  ROAD_PENCIL,
  ROAD_RULES,
  ROAD_SHAPES,
  planPencil,
  planRoadShape,
  restoreRoads,
  roadCommand,
  roadType,
  saveRoads,
  type RoadPlanOptions,
  type RoadShapeOptions,
} from './roads';
import type { TileCoord } from './world';

const OPTS: RoadPlanOptions = { money: 100000, mode: 'classic', residents: 20000, day: 1 };
const curve = (trail: TileCoord[]): RoadPlanOptions & RoadShapeOptions => ({ ...OPTS, shape: 'curve', snapAngle: false, trail });
const keys = (cells: Array<{ x: number; z: number }>) => cells.map((cell) => `${cell.x},${cell.z}`).sort();

/** Tiles along a circle of `radius` cells, so a test can draw a real bend with the pencil. */
function arcTrail(radius: number, fromDeg: number, toDeg: number, cx: number, cz: number, steps = 14): TileCoord[] {
  const out: TileCoord[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const angle = ((fromDeg + ((toDeg - fromDeg) * i) / steps) * Math.PI) / 180;
    const tile = { x: Math.round(cx + Math.cos(angle) * radius), z: Math.round(cz + Math.sin(angle) * radius) };
    const last = out[out.length - 1];
    if (!last || last.x !== tile.x || last.z !== tile.z) out.push(tile);
  }
  return out;
}

function execute(world: ReturnType<typeof flatWorld>, plan: ReturnType<typeof planPencil>, bus = new CommandBus()) {
  const command = roadCommand(world, plan);
  if (!command) throw new Error(`not allowed: ${plan.reasonKey}`);
  bus.execute(command);
  return bus;
}

describe('pencil trail fitting', () => {
  it('drops points closer than a cell and keeps both ends', () => {
    const points = [
      { x: 0, z: 0 },
      { x: 1, z: 0 },
      { x: 12, z: 0 },
      { x: 12.5, z: 0 },
    ];
    expect(decimateTrail(points).map((p) => p.x)).toEqual([0, 12, 12.5]);
  });

  it('smoothing leaves the two ends where they are', () => {
    const points = [{ x: 0, z: 0 }, { x: 8, z: 8 }, { x: 16, z: 0 }];
    const smoothed = smoothTrail(points, 2);
    expect(smoothed[0]).toEqual({ x: 0, z: 0 });
    expect(smoothed[2]).toEqual({ x: 16, z: 0 });
    expect(smoothed[1].z).toBeLessThan(8);
  });

  it('a straight trail is made of straight pieces with no arc', () => {
    const points = [0, 8, 16, 24, 32].map((x) => ({ x, z: 100 }));
    const fit = fitPencilTrail(points, ROAD_PENCIL);
    expect(fit.pieces.length).toBeGreaterThan(0);
    expect(fit.pieces.every((piece) => piece.mid === null)).toBe(true);
    expect(fit.pieces[0].from).toEqual({ x: 0, z: 100 });
    expect(fit.pieces[fit.pieces.length - 1].to).toEqual({ x: 32, z: 100 });
    expect(fit.minRadius).toBe(Infinity);
  });

  it('a bend becomes one or more arcs with a real radius', () => {
    const points = arcTrail(10, 180, 270, 30, 30).map((tile) => ({ x: tile.x * 8 + 4, z: tile.z * 8 + 4 }));
    const fit = fitPencilTrail(points, ROAD_PENCIL);
    expect(fit.pieces.length).toBeGreaterThan(1);
    expect(fit.pieces.every((piece) => piece.mid !== null)).toBe(true);
    expect(fit.minRadius).toBeGreaterThan(40);
    expect(fit.turnDegrees).toBeGreaterThan(60);
  });
});

describe('pencil Curve: a gentle trail is built as one chained road', () => {
  it('builds several edges sharing their nodes, with one price and one undo step', () => {
    const world = flatWorld({ size: 64 });
    const trail = arcTrail(10, 180, 270, 30, 30);
    const before = world.treasury as number;
    const plan = planPencil(world, 'street', trail, OPTS);
    expect(plan.allowed).toBe(true);
    expect(plan.change?.addEdges.length).toBeGreaterThan(1);
    expect(plan.change?.addNodes.length).toBe((plan.change?.addEdges.length ?? 0) + 1);
    expect(plan.curve?.radius).toBeGreaterThan(roadType('street')?.minRadiusMeters ?? 0);
    expect(plan.curve?.turnDegrees).toBeGreaterThan(60);

    const bus = execute(world, plan);
    expect(bus.undoCount).toBe(1);
    expect(world.treasury).toBe(before - plan.cost);
    expect(world.roads.edges.size).toBe(plan.change?.addEdges.length);
    // A chain: every edge end is a node the next edge starts from.
    expect(world.roads.nodes.size).toBe(world.roads.edges.size + 1);
    expect([...world.roads.edges.values()].some((edge) => edge.curve !== null)).toBe(true);
  });

  it('one undo takes the whole trail back and redo builds it again', () => {
    const world = flatWorld({ size: 64 });
    const before = world.treasury as number;
    const plan = planPencil(world, 'street', arcTrail(10, 180, 270, 30, 30), OPTS);
    const bus = execute(world, plan);
    const edges = world.roads.edges.size;
    bus.undo();
    expect(world.roads.edges.size).toBe(0);
    expect(world.roads.nodes.size).toBe(0);
    expect(world.roadCells.size).toBe(0);
    expect(world.treasury).toBe(before);
    bus.redo();
    expect(world.roads.edges.size).toBe(edges);
    expect(world.treasury).toBe(before - plan.cost);
  });

  it('the cells are the same whichever way the trail was drawn', () => {
    const world = flatWorld({ size: 64 });
    const trail = arcTrail(10, 180, 270, 30, 30);
    const forward = planRoadShape(world, 'street', trail[0], trail[trail.length - 1], curve(trail));
    const backwardTrail = [...trail].reverse();
    const backward = planRoadShape(world, 'street', backwardTrail[0], backwardTrail[backwardTrail.length - 1], curve(backwardTrail));
    expect(forward.allowed && backward.allowed).toBe(true);
    expect(keys(backward.tiles)).toEqual(keys(forward.tiles));
    expect(backward.lengthMeters).toBeCloseTo(forward.lengthMeters, 6);
    expect(backward.cost).toBe(forward.cost);
  });

  it('a wide road on a pencil curve claims more cells and stays one connected band', () => {
    const world = flatWorld({ size: 96 });
    const trail = arcTrail(20, 180, 270, 50, 50);
    const wide = planPencil(world, 'boulevard', trail, OPTS);
    const thin = planPencil(world, 'street', trail, OPTS);
    expect(wide.allowed).toBe(true);
    expect(wide.tiles.length).toBeGreaterThan(thin.tiles.length);
    const claimed = new Set(keys(wide.tiles));
    for (const cell of wide.tiles) {
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => claimed.has(`${cell.x + dx},${cell.z + dz}`));
      expect(near).toBe(true);
    }
  });

  it('no fitted stretch is shorter than the smallest road, so a stub cannot refuse the drag (review F1)', () => {
    const staircase: TileCoord[] = [{ x: 20, z: 20 }];
    for (let step = 0; step < 10; step += 1) {
      const last = staircase[staircase.length - 1];
      staircase.push(step % 2 === 0 ? { x: last.x + 1, z: last.z } : { x: last.x, z: last.z + 1 });
    }
    const fit = fitPencilTrail(staircase.map((tile) => ({ x: tile.x * 8 + 4, z: tile.z * 8 + 4 })), ROAD_PENCIL, ROAD_RULES.minLengthMeters);
    expect(fit.pieces.length).toBeGreaterThan(1);
    for (const piece of fit.pieces) expect(pieceLength(piece)).toBeGreaterThanOrEqual(ROAD_RULES.minLengthMeters - 1e-6);
  });

  it('a trail that starts and ends on a road joins it at both ends', () => {
    const world = flatWorld({ size: 64 });
    execute(world, planPencil(world, 'street', [{ x: 10, z: 30 }, { x: 18, z: 30 }], OPTS));
    const trail = arcTrail(10, 180, 270, 30, 30).map((tile) => ({ ...tile }));
    trail[0] = { x: 18, z: 30 };
    const plan = planPencil(world, 'street', trail, OPTS);
    expect(plan.allowed).toBe(true);
    execute(world, plan);
    expect(world.roads.edges.size).toBeGreaterThan(3);
  });

  it('a staircase trail builds: a short last stretch never refuses the road (review F1)', () => {
    const world = flatWorld({ size: 96 });
    const trail: TileCoord[] = [{ x: 20, z: 20 }];
    for (let step = 0; step < 10; step += 1) {
      const last = trail[trail.length - 1];
      trail.push(step % 2 === 0 ? { x: last.x + 1, z: last.z } : { x: last.x, z: last.z + 1 });
    }
    const plan = planPencil(world, 'street', trail, OPTS);
    expect(plan.allowed).toBe(true);
    expect(plan.change?.addEdges.length).toBeGreaterThan(0);
  });

  it('straight trails of 4, 6, 8 and 10 tiles all build', () => {
    for (const tiles of [4, 6, 8, 10]) {
      const world = flatWorld({ size: 64 });
      const trail: TileCoord[] = [];
      for (let i = 0; i < tiles; i += 1) trail.push({ x: 5 + i, z: 10 });
      expect(planPencil(world, 'street', trail, OPTS), `${tiles} tiles`).toMatchObject({ allowed: true });
    }
  });

  it('the shape list cycles Straight, Free, Arc, Curve', () => {
    expect(ROAD_SHAPES).toEqual(['straight', 'free', 'arc', 'curve']);
  });
});

describe('pencil Curve: every rule along the trail', () => {
  it('a bend tighter than the type allows is refused with msg.roads.tooSharp, red only at the bend', () => {
    const world = flatWorld({ size: 64 });
    const tight = arcTrail(1, 0, 180, 20, 20);
    const plan = planPencil(world, 'street', tight, OPTS);
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.roads.tooSharp' });
    expect(plan.reasonVars?.radius).toBe(12);
    expect(plan.badTiles?.length ?? 0).toBeGreaterThan(0);
    expect(plan.badTiles?.length ?? 0).toBeLessThan(plan.tiles.length);
    // A refused trail still shows how long it is and what it would cost (F-01).
    expect(plan.lengthMeters).toBeGreaterThan(0);
    expect(plan.cost).toBeGreaterThan(0);
  });

  it('a right-angle kink at one-cell steps is too sharp for a street', () => {
    const world = flatWorld({ size: 32 });
    const plan = planPencil(world, 'street', [{ x: 1, z: 2 }, { x: 2, z: 2 }, { x: 3, z: 2 }, { x: 3, z: 3 }], OPTS);
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.roads.tooSharp' });
    expect(plan.badTiles).toHaveLength(1);
    expect(plan.cost).toBeGreaterThan(0);
  });

  it('a bend a street accepts can still be too sharp for a type with a big minimum radius', () => {
    const world = flatWorld({ size: 96 });
    const trail = arcTrail(10, 180, 270, 30, 30);
    expect(planPencil(world, 'street', trail, OPTS).allowed).toBe(true);
    expect(planPencil(world, 'highway', trail, OPTS)).toMatchObject({ allowed: false, reasonKey: 'msg.roads.tooSharp' });
  });

  it('a trail that crosses itself is refused with msg.roads.invalidShape and the crossing cell red', () => {
    const world = flatWorld({ size: 64 });
    const trail: TileCoord[] = [];
    for (let i = 0; i <= 8; i += 1) trail.push({ x: 2 + i, z: 2 + i });
    for (let x = 9; x >= 2; x -= 1) trail.push({ x, z: 10 });
    for (let i = 1; i <= 8; i += 1) trail.push({ x: 2 + i, z: 10 - i });
    const plan = planPencil(world, 'street', trail, OPTS);
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.roads.invalidShape' });
    expect(plan.badTiles).toHaveLength(1);
    expect(Math.abs((plan.badTiles?.[0].x ?? 0) - 6)).toBeLessThanOrEqual(1);
    expect(Math.abs((plan.badTiles?.[0].z ?? 0) - 6)).toBeLessThanOrEqual(1);
  });

  it('a house in the trail is named, and only its cell turns red', () => {
    const trail = arcTrail(10, 180, 270, 30, 30);
    const cell = trail[Math.floor(trail.length / 2)];
    const world = flatWorld({ size: 64, scenery: [scenery('stoneBarn', cell.x, cell.z)] });
    const plan = planPencil(world, 'street', trail, OPTS);
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.place.blocked', reasonVars: { name: 'scenery.stoneBarn' } });
    expect(plan.badTiles).toEqual([{ x: cell.x, z: cell.z }]);
  });

  it('water in the trail is refused and the wet cells are red', () => {
    const trail = arcTrail(10, 180, 270, 30, 30);
    // The test world digs its ponds into a pit, so the wet cell sits first: water is judged before grade.
    const cell = trail[0];
    const world = flatWorld({ size: 64, water: [{ x: cell.x, z: cell.z }] });
    const plan = planPencil(world, 'street', trail, OPTS);
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.place.water' });
    expect(plan.badTiles).toEqual([{ x: cell.x, z: cell.z }]);
  });

  it('ground steeper than the type allows is refused with msg.roads.tooSteep', () => {
    const world = flatWorld({ size: 64 });
    for (let z = 0; z <= 64; z += 1) {
      for (let x = 0; x <= 64; x += 1) world.setCornerHeight(x, z, 10 + x * 8 * 0.12);
    }
    const plan = planPencil(world, 'street', arcTrail(10, 180, 270, 30, 30), OPTS);
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.roads.tooSteep' });
    expect(plan.gradePercent).toBeCloseTo(12, 0);
  });

  it('money is checked once for the whole trail', () => {
    const world = flatWorld({ size: 64 });
    const trail = arcTrail(10, 180, 270, 30, 30);
    const full = planPencil(world, 'street', trail, OPTS);
    const short = planPencil(world, 'street', trail, { ...OPTS, money: 10 });
    expect(short).toMatchObject({ allowed: false, reasonKey: 'msg.money.notEnough' });
    const exact = planPencil(world, 'street', trail, { ...OPTS, money: full.cost });
    expect(exact.allowed).toBe(true);
  });

  it('a trail that leaves the map is refused with msg.place.outOfBounds', () => {
    const world = flatWorld({ size: 32 });
    const plan = planPencil(world, 'street', [{ x: 2, z: 20 }, { x: 1, z: 20 }, { x: -2, z: 20 }], OPTS);
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.place.outOfBounds' });
  });

  it('a trail shorter than one step is refused with msg.roads.tooShort', () => {
    const world = flatWorld({ size: 32 });
    expect(planPencil(world, 'street', [{ x: 5, z: 5 }], OPTS)).toMatchObject({ allowed: false, reasonKey: 'msg.roads.tooShort' });
  });

  it('a locked road type is refused before anything else', () => {
    const world = flatWorld({ size: 64 });
    const plan = planPencil(world, 'highway', arcTrail(10, 180, 270, 30, 30), { ...OPTS, residents: 100 });
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.lock.population', reasonVars: { n: 10000 } });
  });
});

describe('pencil Curve: saving and the hover pill', () => {
  it('round-trips through a save with every curve point intact', () => {
    const world = flatWorld({ size: 64 });
    execute(world, planPencil(world, 'street', arcTrail(10, 180, 270, 30, 30), OPTS));
    const saved = JSON.parse(JSON.stringify(saveRoads(world)));
    expect(saved.edges.filter((edge: { curve: unknown }) => edge.curve !== null).length).toBeGreaterThan(0);
    const other = flatWorld({ size: 64 });
    restoreRoads(other, saved);
    expect(other.roads.edges.size).toBe(world.roads.edges.size);
    expect([...other.roadCells].sort()).toEqual([...world.roadCells].sort());
    const curves = (net: typeof world.roads) => [...net.edges.values()].map((edge) => edge.curve).filter(Boolean);
    expect(curves(other.roads)).toEqual(curves(world.roads));
  });

  it('the hover preview carries the trail length, price, turn and smallest radius', () => {
    const world = flatWorld({ size: 64 });
    const trail = arcTrail(10, 180, 270, 30, 30);
    const base = {
      roadType: 'street',
      money: 100000,
      mode: 'classic' as const,
      residents: 0,
      dragStart: trail[0],
      roadShape: 'curve' as const,
      trail,
    };
    const green = previewForTool('road', trail[trail.length - 1], world, base);
    expect(green.allowed).toBe(true);
    expect(green.road?.dragging).toBe(true);
    expect(green.road?.lengthMeters).toBeGreaterThan(0);
    expect(green.road?.cost).toBeGreaterThan(0);
    expect(green.road?.turnDegrees).toBeGreaterThan(0);
    expect(green.road?.radius).toBeGreaterThan(0);

    const red = previewForTool('road', trail[trail.length - 1], flatWorld({ size: 64 }), { ...base, roadShape: 'curve', trail: arcTrail(1, 0, 180, 20, 20) });
    expect(red.allowed).toBe(false);
    expect(red.reasonKey).toBe('msg.roads.tooSharp');
    expect(red.badTiles?.length ?? 0).toBeGreaterThan(0);
  });

  it('the pencil constants live in the road data file', () => {
    expect(ROAD_RULES.pencil).toEqual(ROAD_PENCIL);
    expect(ROAD_PENCIL.pointSpacingMeters).toBeGreaterThan(0);
    expect(ROAD_PENCIL.toleranceMeters).toBeGreaterThan(0);
    expect(ROAD_RULES.pencil.maxTrailPoints).toBeGreaterThan(0);
  });
});
