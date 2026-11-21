import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { CommandBus } from './commands';
import {
  JUNCTION_RULES,
  ROUNDABOUT_SIZES,
  isJunctionNode,
  junctionNodes,
  planRoundabout,
  roundaboutAt,
  roundaboutCommand,
  roundaboutSize,
} from './junctions';
import { planRoad, roadCommand, roadType, restoreRoads, saveRoads, type RoadPlanOptions } from './roads';

const OPTS: RoadPlanOptions = { money: 100000, mode: 'classic', residents: 20000, day: 1 };
const JUNCTION_OPTS = { money: 100000, mode: 'classic' as const, residents: 20000, day: 1 };

function build(world: ReturnType<typeof flatWorld>, type: string, a: [number, number], b: [number, number], options = OPTS) {
  const plan = planRoad(world, type, { x: a[0], z: a[1] }, { x: b[0], z: b[1] }, options);
  const command = roadCommand(world, plan);
  if (!command) throw new Error(`not allowed: ${plan.reasonKey}`);
  new CommandBus().execute(command);
  return plan;
}

function nodeWithArms(world: ReturnType<typeof flatWorld>, arms: number) {
  return [...world.roads.nodes.values()].find((node) => world.roads.edgesAtNode(node.id).length === arms);
}

const SIZE = roundaboutSize('small')!;

describe('crossings become junctions (J-01, J-02)', () => {
  it('a straight crossing builds a four-arm junction and splits the crossed road', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'street', [2, 5], [20, 5]);
    build(world, 'street', [10, 2], [10, 12]);
    expect(nodeWithArms(world, 4)).toBeDefined();
    expect(junctionNodes(world)).toHaveLength(1);
    expect(isJunctionNode(world, nodeWithArms(world, 4)!.id)).toBe(true);
  });

  it('a crossing at less than 20° to the road is refused (J-V01 angle rule)', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'street', [2, 5], [20, 5]);
    // This drag meets the road row at about 14°, crossing it at cell (16,5).
    const plan = planRoad(world, 'street', { x: 4, z: 2 }, { x: 24, z: 7 }, OPTS);
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.roads.angleTooTight' });
    expect(plan.badTiles).toEqual([{ x: 16, z: 5 }]);
  });

  it('a new junction within 16 m of an existing one is refused (J-V02 spacing rule)', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'street', [2, 5], [20, 5]);
    build(world, 'street', [10, 5], [10, 12]); // a T junction at cell (10,5)
    // A second stub whose side snap sits 8 m from the T.
    const plan = planRoad(world, 'street', { x: 11, z: 5 }, { x: 11, z: 12 }, OPTS);
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.roads.junctionTooClose' });
    expect(plan.badTiles).toEqual([{ x: 11, z: 5 }]);
  });

  it('a road that would end at a junction along one of its arms is refused', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'street', [2, 5], [20, 5]);
    build(world, 'street', [10, 5], [10, 12]); // T junction: arms east, west, south
    // This arm would leave the junction north, right on top of nothing — but ending at the
    // junction from the north along the column line of the southern arm is a straight
    // continuation, which is allowed. A shallow NEW angle is what the rule refuses.
    const ok = planRoad(world, 'street', { x: 10, z: 2 }, { x: 10, z: 5 }, OPTS);
    expect(ok.allowed).toBe(true);
    // 18° off an existing arm is refused.
    const world2 = flatWorld({ size: 32 });
    build(world2, 'street', [2, 5], [20, 5]);
    build(world2, 'street', [10, 5], [10, 12]);
    const plan = planRoad(world2, 'street', { x: 4, z: 3 }, { x: 10, z: 5 }, OPTS);
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.roads.angleTooTight' });
  });

  it('more than six arms at one junction is refused (J-V03 arm cap)', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'street', [2, 5], [20, 5]);
    build(world, 'street', [10, 2], [10, 12]); // four arms: N, S, E, W
    build(world, 'street', [11, 4], [10, 5]); // north-east arm: five
    build(world, 'street', [9, 4], [10, 5]); // north-west arm: six
    expect(nodeWithArms(world, 6)).toBeDefined();
    const plan = planRoad(world, 'street', { x: 9, z: 6 }, { x: 10, z: 5 }, OPTS);
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.junctions.tooManyArms' });
    expect(JUNCTION_RULES.maxArms).toBe(6);
  });

  it('undo of a crossing puts the crossed road back in one piece', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'street', [2, 5], [20, 5]);
    build(world, 'street', [10, 2], [10, 12]);
    expect(world.roads.edges.size).toBe(4);
    const bus = new CommandBus();
    const plan = planRoad(world, 'street', { x: 14, z: 2 }, { x: 14, z: 12 }, OPTS);
    bus.execute(roadCommand(world, plan) as NonNullable<ReturnType<typeof roadCommand>>);
    expect(world.roads.edges.size).toBe(7);
    bus.undo();
    expect(world.roads.edges.size).toBe(4);
    expect(nodeWithArms(world, 4)).toBeDefined();
  });

  it('cut pieces of a level road keep its height line', () => {
    // 2.5 m up: a level road with a fill, below the 4 m viaduct threshold, so a crossing still cuts it.
    const world = flatWorld({ size: 32, height: 10 });
    const row = planRoad(world, 'street', { x: 2, z: 5 }, { x: 20, z: 5 }, OPTS, null, {
      heights: { from: 12.5, to: 12.5 },
      profile: 'level',
    });
    new CommandBus().execute(roadCommand(world, row) as NonNullable<ReturnType<typeof roadCommand>>);
    const cut = planRoad(world, 'street', { x: 10, z: 2 }, { x: 10, z: 12 }, OPTS);
    new CommandBus().execute(roadCommand(world, cut) as NonNullable<ReturnType<typeof roadCommand>>);
    // Both pieces of the road row keep level 12.5 at their cut ends.
    const pieces = [...world.roads.edges.values()].filter((edge) => edge.profile === 'level');
    expect(pieces.length).toBeGreaterThanOrEqual(2);
    for (const piece of pieces) {
      expect(piece.levels.every((level) => Math.abs(level - 12.5) < 0.01)).toBe(true);
    }
  });
});

describe('roundabouts (J-04..J-09)', () => {
  it('converting a crossing builds a roundabout record and charges its price', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'street', [2, 5], [20, 5]);
    build(world, 'street', [10, 2], [10, 12]);
    const crossing = nodeWithArms(world, 4)!;
    const before = world.treasury as number;
    const plan = planRoundabout(world, crossing.id, 'small', 'grass', JUNCTION_OPTS);
    expect(plan.allowed).toBe(true);
    expect(plan.cost).toBe(SIZE.cost);
    expect(plan.record).toMatchObject({ kind: 'roundabout', size: 'small', island: 'grass' });
    const command = roundaboutCommand(world, plan);
    expect(command).not.toBeNull();
    new CommandBus().execute(command as NonNullable<ReturnType<typeof roundaboutCommand>>);
    expect(world.treasury).toBe(before - SIZE.cost);
    expect(roundaboutAt(world, crossing.id)).toBeDefined();
  });

  it('the roundabout is undone and redone, and removed again for a refund', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'street', [2, 5], [20, 5]);
    build(world, 'street', [10, 2], [10, 12]);
    const crossing = nodeWithArms(world, 4)!;
    const bus = new CommandBus();
    const plan = planRoundabout(world, crossing.id, 'small', 'grass', JUNCTION_OPTS);
    bus.execute(roundaboutCommand(world, plan) as NonNullable<ReturnType<typeof roundaboutCommand>>);
    const after = world.treasury as number;
    bus.undo();
    expect(roundaboutAt(world, crossing.id)).toBeUndefined();
    expect(world.treasury).toBe(after + SIZE.cost);
    bus.redo();
    expect(roundaboutAt(world, crossing.id)).toBeDefined();
    expect(world.treasury).toBe(after);
    // Removing it again (same day) refunds the whole price.
    const removal = planRoundabout(world, crossing.id, 'small', 'grass', JUNCTION_OPTS);
    expect(removal).toMatchObject({ allowed: true, removing: true });
    expect(removal.cost).toBe(SIZE.cost);
    bus.execute(roundaboutCommand(world, removal) as NonNullable<ReturnType<typeof roundaboutCommand>>);
    expect(roundaboutAt(world, crossing.id)).toBeUndefined();
    expect(world.treasury).toBe(after + SIZE.cost);
  });

  it('a roundabout removed on a later day refunds half', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'street', [2, 5], [20, 5]);
    build(world, 'street', [10, 2], [10, 12]);
    const crossing = nodeWithArms(world, 4)!;
    new CommandBus().execute(
      roundaboutCommand(world, planRoundabout(world, crossing.id, 'small', 'grass', JUNCTION_OPTS)) as NonNullable<ReturnType<typeof roundaboutCommand>>,
    );
    const removal = planRoundabout(world, crossing.id, 'small', 'grass', { ...JUNCTION_OPTS, day: 9 });
    expect(removal.cost).toBe(Math.round((SIZE.cost * 50) / 100));
  });

  it('refuses a node with fewer than three arms', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'street', [2, 5], [10, 5]);
    const end = [...world.roads.nodes.values()].find((node) => world.roads.edgesAtNode(node.id).length === 1)!;
    expect(planRoundabout(world, end.id, 'small', 'grass', JUNCTION_OPTS)).toMatchObject({
      allowed: false, reasonKey: 'msg.junctions.needJunction',
    });
  });

  it('refuses a junction with a highway arm, and a ramp on the small size', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'highway', [2, 5], [20, 5]);
    build(world, 'street', [10, 2], [10, 12]);
    const crossing = nodeWithArms(world, 4)!;
    expect(planRoundabout(world, crossing.id, 'small', 'grass', JUNCTION_OPTS)).toMatchObject({
      allowed: false, reasonKey: 'msg.junctions.roundaboutHighway',
    });

    const world2 = flatWorld({ size: 32 });
    build(world2, 'street', [2, 5], [20, 5]);
    build(world2, 'street', [10, 2], [10, 12]);
    const crossing2 = nodeWithArms(world2, 4)!;
    build(world2, 'ramp', [12, 3], [10, 5]); // a ramp arm into the crossing itself
    expect(planRoundabout(world2, crossing2.id, 'small', 'grass', JUNCTION_OPTS)).toMatchObject({
      allowed: false, reasonKey: 'msg.junctions.rampNeedsLarge',
    });
    expect(planRoundabout(world2, crossing2.id, 'large', 'grass', JUNCTION_OPTS).allowed).toBe(true);
  });

  it('refuses when there is no room, when it is locked, or when money is short', () => {
    // Water inside the roundabout circle (but off the roads) leaves no room.
    const world = flatWorld({ size: 32, water: [{ x: 9, z: 4 }] });
    build(world, 'street', [2, 5], [20, 5]);
    build(world, 'street', [10, 2], [10, 12]);
    const crossing = nodeWithArms(world, 4)!;
    const refused = planRoundabout(world, crossing.id, 'small', 'grass', JUNCTION_OPTS);
    expect(refused).toMatchObject({ allowed: false, reasonKey: 'msg.junctions.roundaboutNoRoom' });
    expect(Array.isArray(refused.badTiles)).toBe(true);
    expect(refused.badTiles?.length).toBeGreaterThan(0);

    const poor: typeof JUNCTION_OPTS = { ...JUNCTION_OPTS, money: 10 };
    const world2 = flatWorld({ size: 32 });
    build(world2, 'street', [2, 5], [20, 5]);
    build(world2, 'street', [10, 2], [10, 12]);
    const crossing2 = nodeWithArms(world2, 4)!;
    expect(planRoundabout(world2, crossing2.id, 'small', 'grass', poor)).toMatchObject({
      allowed: false, reasonKey: 'msg.money.notEnough',
    });
    expect(planRoundabout(world2, crossing2.id, 'small', 'grass', { ...JUNCTION_OPTS, residents: 100 })).toMatchObject({
      allowed: false, reasonKey: 'msg.lock.population',
    });
  });

  it('the large size costs more and unlocks later, and its numbers live in the data file', () => {
    const large = roundaboutSize('large')!;
    expect(large.cost).toBeGreaterThan(SIZE.cost);
    expect(large.unlockResidents).toBeGreaterThanOrEqual(SIZE.unlockResidents);
    expect(large.radiusMeters).toBeGreaterThan(SIZE.radiusMeters);
    expect(ROUNDABOUT_SIZES.map((size) => size.id)).toEqual(['small', 'large']);
    expect(roadType('street')).toBeDefined();
  });

  it('a roundabout record survives save and restore', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'street', [2, 5], [20, 5]);
    build(world, 'street', [10, 2], [10, 12]);
    const crossing = nodeWithArms(world, 4)!;
    new CommandBus().execute(
      roundaboutCommand(world, planRoundabout(world, crossing.id, 'small', 'tree', JUNCTION_OPTS)) as NonNullable<ReturnType<typeof roundaboutCommand>>,
    );
    const saved = saveRoads(world);
    expect(saved.junctions).toEqual([
      expect.objectContaining({ nodeId: crossing.id, kind: 'roundabout', size: 'small', island: 'tree' }),
    ]);
    const fresh = flatWorld({ size: 32 });
    build(fresh, 'street', [2, 5], [20, 5]);
    build(fresh, 'street', [10, 2], [10, 12]);
    restoreRoads(fresh, saved);
    expect(roundaboutAt(fresh, crossing.id)).toMatchObject({ size: 'small', island: 'tree' });
    // The records of nodes that no longer exist are dropped on restore.
    const pruned = { ...saved, junctions: [...(saved.junctions ?? []), { ...saved.junctions![0], nodeId: 'gone' }] };
    const other = flatWorld({ size: 32 });
    restoreRoads(other, pruned);
    expect(other.roads.junctions.size).toBe(1);
  });
});
