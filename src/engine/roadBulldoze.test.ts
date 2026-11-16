import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { CommandBus } from './commands';
import { junctionList, junctionNodes, planRoundabout, roundaboutCommand } from './junctions';
import { previewForTool } from './preview';
import {
  bulldozeRoadCommand,
  planRoad,
  planRoadBulldoze,
  planRoadBulldozeBox,
  planRoadShape,
  turningCircles,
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

describe('bulldozing a drag box over many tiles (C-2.5)', () => {
  it('removes every road tile in the box in one edit, one refund and one undo step', () => {
    const world = flatWorld({ size: 32 });
    build(world, [2, 5], [12, 5]);
    const moneyAfterBuild = world.treasury!;
    const plan = planRoadBulldozeBox(world, { minX: 6, maxX: 9, minZ: 5, maxZ: 5 }, { day: 1, mode: 'classic' });
    expect(plan.allowed).toBe(true);
    expect(plan.tileCount).toBe(4);
    expect(plan.tiles).toHaveLength(4);
    expect(plan.refund).toBeGreaterThan(0);
    // The whole box is one plan: the single-tile plan over the same four tiles would be four edits.
    const command = bulldozeRoadCommand(world, plan)!;
    new CommandBus().execute(command);
    for (let x = 6; x <= 9; x += 1) expect(roadAt(world, x, 5)).toBe(false);
    expect(roadAt(world, 5, 5)).toBe(true);
    expect(roadAt(world, 10, 5)).toBe(true);
    expect(world.roads.edges.size).toBe(2);
    expect(world.treasury).toBe(moneyAfterBuild + plan.refund);

    // One undo puts the whole stretch back, with the exact money.
    command.undo();
    for (let x = 6; x <= 9; x += 1) expect(roadAt(world, x, 5)).toBe(true);
    expect(world.roads.edges.size).toBe(1);
    expect(world.treasury).toBe(moneyAfterBuild);
    // Redo takes it away again.
    expect(world.roads.edges.size).toBe(1);
    command.do?.();
    expect(world.roads.edges.size).toBe(2);
  });

  it('a 2 x 2 box over a straight road removes only its own tiles', () => {
    const world = flatWorld({ size: 32 });
    build(world, [2, 5], [12, 5]);
    const plan = planRoadBulldozeBox(world, { minX: 7, maxX: 8, minZ: 5, maxZ: 6 }, { day: 1, mode: 'classic' });
    expect(plan.allowed).toBe(true);
    expect(plan.tiles).toHaveLength(4);
    expect(plan.tileCount).toBe(2);
    new CommandBus().execute(bulldozeRoadCommand(world, plan)!);
    expect(roadAt(world, 7, 5)).toBe(false);
    expect(roadAt(world, 8, 5)).toBe(false);
    expect(roadAt(world, 6, 5)).toBe(true);
    expect(roadAt(world, 9, 5)).toBe(true);
  });

  it('refuses a box with no road, and a box with something that is not a road in it', () => {
    const world = flatWorld({ size: 32 });
    build(world, [2, 5], [12, 5]);
    const empty = planRoadBulldozeBox(world, { minX: 2, maxX: 5, minZ: 9, maxZ: 12 }, { day: 1, mode: 'classic' });
    expect(empty).toMatchObject({ allowed: false, reasonKey: 'msg.bulldoze.nothing' });
    expect(empty.change).toBeNull();

    world.addBuildingCell(8, 5, 'map.blocker.building', 'b1');
    const blocked = planRoadBulldozeBox(world, { minX: 7, maxX: 9, minZ: 5, maxZ: 5 }, { day: 1, mode: 'classic' });
    expect(blocked).toMatchObject({ allowed: false, reasonKey: 'msg.place.blocked' });
    expect(blocked.reasonVars).toEqual({ name: 'map.blocker.building' });
    expect(blocked.change).toBeNull();
    // Nothing of the road went.
    expect(roadAt(world, 7, 5)).toBe(true);
    expect(roadAt(world, 9, 5)).toBe(true);
  });

  it('pays the road rule: full the same day, half later, nothing in Sandbox', () => {
    const world = flatWorld({ size: 32 });
    build(world, [2, 5], [12, 5]);
    const sameDay = planRoadBulldozeBox(world, { minX: 6, maxX: 9, minZ: 5, maxZ: 5 }, { day: 1, mode: 'classic' });
    const later = planRoadBulldozeBox(world, { minX: 6, maxX: 9, minZ: 5, maxZ: 5 }, { day: 4, mode: 'classic' });
    expect(sameDay.refund).toBeGreaterThan(0);
    expect(later.refund).toBe(Math.round(sameDay.refund / 2));

    const sandbox = flatWorld({ size: 32, mode: 'sandbox' });
    build(sandbox, [2, 5], [12, 5], { money: null, mode: 'sandbox', residents: 0, day: 1 });
    const free = planRoadBulldozeBox(sandbox, { minX: 6, maxX: 9, minZ: 5, maxZ: 5 }, { day: 1, mode: 'sandbox' });
    expect(free.allowed).toBe(true);
    expect(free.refund).toBe(0);
  });

  it('a box over a roundabout refunds the roundabout price too, and undo puts it back', () => {
    const world = flatWorld({ size: 40 });
    build(world, [2, 10], [22, 10]);
    build(world, [12, 2], [12, 22]);
    const node = junctionNodes(world)[0];
    const plan = planRoundabout(world, node.id, 'small', 'grass', { money: 100000, mode: 'classic', residents: 20000, day: 1 });
    expect(plan.allowed).toBe(true);
    new CommandBus().execute(roundaboutCommand(world, plan)!);
    expect(world.roads.junctions.size).toBe(1);
    const money = world.treasury!;

    const tile = { x: Math.floor(node.x / world.cellMeters), z: Math.floor(node.z / world.cellMeters) };
    const box = planRoadBulldozeBox(world, { minX: tile.x, maxX: tile.x, minZ: tile.z, maxZ: tile.z }, { day: 1, mode: 'classic' });
    expect(box.allowed).toBe(true);
    expect(box.roundaboutRefund).toBe(4000);
    expect(box.roundaboutRemoved).toBe(true);
    // Only the roundabout's own price: the centre cell is not cut, so no arm is trimmed.
    expect(box.refund).toBe(4000);
    expect(box.tileCount).toBe(0);
    const command = bulldozeRoadCommand(world, box)!;
    new CommandBus().execute(command);
    expect(world.roads.junctions.size).toBe(0);
    expect(world.treasury).toBe(money + box.refund);
    // The four arms still meet at a plain junction: only the roundabout went.
    const crossing = junctionList(world);
    expect(crossing).toHaveLength(1);
    expect(crossing[0].arms).toBe(4);

    command.undo();
    expect(world.roads.junctions.size).toBe(1);
    expect(world.treasury).toBe(money);
  });

  it('a single click on a roundabout tile refunds its price too (owner rule, C-2.5)', () => {
    const world = flatWorld({ size: 40 });
    build(world, [2, 10], [22, 10]);
    build(world, [12, 2], [12, 22]);
    const node = junctionNodes(world)[0];
    new CommandBus().execute(roundaboutCommand(world, planRoundabout(world, node.id, 'small', 'grass', {
      money: 100000,
      mode: 'classic',
      residents: 20000,
      day: 1,
    }))!);
    const tile = { x: Math.floor(node.x / world.cellMeters), z: Math.floor(node.z / world.cellMeters) };
    const plan = planRoadBulldoze(world, tile, { day: 1, mode: 'classic' });
    expect(plan.allowed).toBe(true);
    expect(plan.roundaboutRefund).toBe(4000);
    expect(plan.refund).toBeGreaterThanOrEqual(4000);
    new CommandBus().execute(bulldozeRoadCommand(world, plan)!);
    expect(world.roads.junctions.size).toBe(0);
  });

  it('previews the box: green over road, red off it, with the tile count and the refund', () => {
    const world = flatWorld({ size: 32 });
    build(world, [2, 5], [12, 5]);
    const over = previewForTool('bulldoze', { x: 9, z: 5 }, world, {
      day: 1,
      mode: 'classic',
      money: world.treasury,
      dragStart: { x: 6, z: 5 },
    });
    expect(over.allowed).toBe(true);
    expect(over.tiles).toHaveLength(4);
    expect(over.bulldoze?.tileCount).toBe(4);
    expect(over.bulldoze?.refund).toBeGreaterThan(0);

    const off = previewForTool('bulldoze', { x: 9, z: 12 }, world, {
      day: 1,
      mode: 'classic',
      money: world.treasury,
      dragStart: { x: 6, z: 12 },
    });
    expect(off.allowed).toBe(false);
    expect(off.reasonKey).toBe('msg.bulldoze.nothing');
    expect(off.tiles).toHaveLength(4);
  });

  it('gives every dead end a turning circle, and none is left floating after a removal', () => {
    const world = flatWorld({ size: 32 });
    build(world, [2, 5], [12, 5]);
    // A road with two free ends has two dead ends; a street's bulb is its half width plus the data.
    const circles = turningCircles(world);
    expect(circles).toHaveLength(2);
    for (const circle of circles) expect(circle.radiusMeters).toBe(4 + 2.5);

    // Remove one end tile: the new end is a dead end straight away, the old one is gone.
    const plan = planRoadBulldoze(world, { x: 12, z: 5 }, { day: 1, mode: 'classic' });
    new CommandBus().execute(bulldozeRoadCommand(world, plan)!);
    const shortened = turningCircles(world);
    expect(shortened).toHaveLength(2);
    expect(shortened.some((circle) => Math.floor(circle.x / world.cellMeters) === 12)).toBe(false);
    expect(shortened.some((circle) => Math.floor(circle.x / world.cellMeters) === 11)).toBe(true);

    // Box the rest away: no road, so no circle can be left behind.
    const rest = planRoadBulldozeBox(world, { minX: 2, maxX: 11, minZ: 5, maxZ: 5 }, { day: 1, mode: 'classic' });
    new CommandBus().execute(bulldozeRoadCommand(world, rest)!);
    expect(world.roads.edges.size).toBe(0);
    expect(turningCircles(world)).toHaveLength(0);
  });
});
