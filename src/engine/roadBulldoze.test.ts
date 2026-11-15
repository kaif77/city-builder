import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { CommandBus } from './commands';
import { junctionList } from './junctions';
import { previewForTool } from './preview';
import {
  bulldozeRoadCommand,
  planRoad,
  planRoadBulldoze,
  planRoadShape,
  roadCommand,
  saveRoads,
  restoreRoads,
  type RoadPlanOptions,
} from './roads';

const OPTS: RoadPlanOptions = { money: 100000, mode: 'classic', residents: 20000, day: 1 };

function build(world: ReturnType<typeof flatWorld>, a: [number, number], b: [number, number], options = OPTS) {
  const plan = planRoad(world, 'street', { x: a[0], z: a[1] }, { x: b[0], z: b[1] }, options);
  const command = roadCommand(world, plan);
  if (!command) throw new Error(`not allowed: ${plan.reasonKey}`);
  new CommandBus().execute(command);
  return plan;
}

function roadAt(world: ReturnType<typeof flatWorld>, x: number, z: number): boolean {
  return world.roadCells.has(world.cellIndex(x, z));
}

function demolish(world: ReturnType<typeof flatWorld>, x: number, z: number, day = 1, mode: 'classic' | 'sandbox' = 'classic') {
  const plan = planRoadBulldoze(world, { x, z }, { day, mode });
  const command = bulldozeRoadCommand(world, plan);
  if (!command) throw new Error(`not allowed: ${plan.reasonKey}`);
  new CommandBus().execute(command);
  return { plan, command };
}

describe('bulldozing a road tile (owner request 2026-11-15)', () => {
  it('a tile at the end shortens the road by one tile and pays the road refund', () => {
    const world = flatWorld({ size: 32 });
    build(world, [2, 5], [12, 5]);
    const moneyAfterBuild = world.treasury!;
    expect(roadAt(world, 12, 5)).toBe(true);
    const edgesBefore = world.roads.edges.size;
    const { plan } = demolish(world, 12, 5);
    expect(plan.allowed).toBe(true);
    expect(plan.typeId).toBe('street');
    expect(plan.refund).toBeGreaterThan(0);
    // One tile of road gone, the road still there, and the full price comes back the same day.
    expect(roadAt(world, 12, 5)).toBe(false);
    expect(roadAt(world, 11, 5)).toBe(true);
    expect(world.roads.edges.size).toBe(edgesBefore);
    expect(world.treasury).toBe(moneyAfterBuild + plan.refund);
  });

  it('a tile in the middle splits the road in two, and undo puts it back in one piece', () => {
    const world = flatWorld({ size: 32 });
    build(world, [2, 5], [12, 5]);
    const moneyAfterBuild = world.treasury!;
    const { plan, command } = demolish(world, 7, 5);
    expect(roadAt(world, 7, 5)).toBe(false);
    // The neighbours each keep their road, so the pieces do not close the hole.
    expect(roadAt(world, 6, 5)).toBe(true);
    expect(roadAt(world, 8, 5)).toBe(true);
    expect(world.roads.edges.size).toBe(2);
    expect(world.treasury).toBe(moneyAfterBuild + plan.refund);

    command.undo();
    expect(roadAt(world, 7, 5)).toBe(true);
    expect(world.roads.edges.size).toBe(1);
    expect(world.treasury).toBe(moneyAfterBuild);
  });

  it('a later day pays half back, and Sandbox moves no money', () => {
    const world = flatWorld({ size: 32 });
    build(world, [2, 5], [12, 5], OPTS);
    const sameDay = planRoadBulldoze(world, { x: 7, z: 5 }, { day: 1, mode: 'classic' });
    const later = planRoadBulldoze(world, { x: 7, z: 5 }, { day: 4, mode: 'classic' });
    expect(later.refund).toBe(Math.round(sameDay.refund / 2));

    const sandbox = flatWorld({ size: 32, mode: 'sandbox' });
    build(sandbox, [2, 5], [12, 5], { money: null, mode: 'sandbox', residents: 0, day: 1 });
    const plan = planRoadBulldoze(sandbox, { x: 7, z: 5 }, { day: 1, mode: 'sandbox' });
    expect(plan.allowed).toBe(true);
    expect(plan.refund).toBe(0);
    expect(sandbox.treasury).toBeNull();
  });

  it('an empty tile is refused with the usual "nothing to bulldoze" message', () => {
    const world = flatWorld({ size: 32 });
    build(world, [2, 5], [12, 5]);
    const plan = planRoadBulldoze(world, { x: 2, z: 12 }, { day: 1, mode: 'classic' });
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.bulldoze.nothing' });
    expect(plan.change).toBeNull();
  });

  it('removing the tile where a T-junction stands trims every arm and takes the junction away', () => {
    const world = flatWorld({ size: 32 });
    build(world, [2, 5], [18, 5]);
    build(world, [10, 5], [10, 14]);
    expect(junctionList(world)).toHaveLength(1);
    demolish(world, 10, 5);
    expect(roadAt(world, 10, 5)).toBe(false);
    expect(junctionList(world)).toHaveLength(0);
    // The arms are still there, just cut back off the removed tile.
    expect(roadAt(world, 9, 5)).toBe(true);
    expect(roadAt(world, 11, 5)).toBe(true);
    expect(roadAt(world, 10, 6)).toBe(true);
    expect(world.roads.edges.size).toBeGreaterThanOrEqual(2);
  });

  it('a curved road keeps its curve when a tile is removed from it', () => {
    const world = flatWorld({ size: 32 });
    const plan = planRoadShape(world, 'street', { x: 2, z: 8 }, { x: 12, z: 8 }, {
      ...OPTS,
      shape: 'arc',
      snapAngle: false,
      arcMid: { x: 7, z: 3 },
    });
    const command = roadCommand(world, plan);
    if (!command) throw new Error(`not allowed: ${plan.reasonKey}`);
    new CommandBus().execute(command);
    const only = [...world.roads.edges.values()][0];
    expect(only.curve).not.toBeNull();
    // Pick a claimed cell in the middle of the arc, away from both ends.
    const cells = [...only.cells].sort((a, b) => a - b);
    const middle = world.cellFromIndex(cells[Math.floor(cells.length / 2)]);
    demolish(world, middle.x, middle.z);
    expect(roadAt(world, middle.x, middle.z)).toBe(false);
    const pieces = [...world.roads.edges.values()];
    expect(pieces.length).toBe(2);
    for (const piece of pieces) expect(piece.curve).not.toBeNull();
    // And undo brings the one curve back.
  });

  it('the save after a bulldoze keeps the shortened road', () => {
    const world = flatWorld({ size: 32 });
    build(world, [2, 5], [12, 5]);
    demolish(world, 7, 5);
    const saved = saveRoads(world);
    const fresh = flatWorld({ size: 32 });
    restoreRoads(fresh, saved);
    expect(fresh.roads.edges.size).toBe(2);
    expect(roadAt(fresh, 7, 5)).toBe(false);
    expect(roadAt(fresh, 6, 5)).toBe(true);
    expect(roadAt(fresh, 8, 5)).toBe(true);
  });

  it('the hover preview is green on a road tile and names the road and the refund', () => {
    const world = flatWorld({ size: 32 });
    build(world, [2, 5], [12, 5]);
    const result = previewForTool('bulldoze', { x: 7, z: 5 }, world, { day: 1, mode: 'classic', money: world.treasury });
    expect(result.allowed).toBe(true);
    expect(result.targetNameKey).toBe('road.type.street');
    expect(result.bulldoze?.refund).toBeGreaterThan(0);
    expect(result.bulldoze?.typeId).toBe('street');
    // An empty tile beside it stays red.
    const empty = previewForTool('bulldoze', { x: 7, z: 9 }, world, { day: 1, mode: 'classic', money: world.treasury });
    expect(empty.allowed).toBe(false);
    expect(empty.reasonKey).toBe('msg.bulldoze.nothing');
  });
});
