import { describe, expect, it } from 'vitest';
import { flatWorld, scenery } from '../test/worlds';
import { CommandBus } from './commands';
import { previewForTool } from './preview';
import { ROAD_RULES, planRoad, planRoadStart, restoreRoads, roadCommand, roadType, saveRoads, type RoadPlanOptions } from './roads';
import { TerrainEditor } from './terrainEditor';
import type { TreeInstance } from './world';

const OPTS: RoadPlanOptions = { money: 100000, mode: 'classic', residents: 20000, day: 1 };
const tree = (x: number, z: number): TreeInstance => ({ x: x + 0.5, z: z + 0.5, height: 1, variant: 0 });

function draw(world: ReturnType<typeof flatWorld>, type: string, a: [number, number], b: [number, number], bus = new CommandBus()) {
  const plan = planRoad(world, type, { x: a[0], z: a[1] }, { x: b[0], z: b[1] }, OPTS);
  const command = roadCommand(world, plan);
  if (command) bus.execute(command);
  return { plan, bus, command };
}

describe('P2-B-03 trees on the route', () => {
  const trees = () => [tree(4, 5), tree(5, 5), tree(6, 5), tree(6, 20)];

  it('a road through trees is allowed, clears them, and charges for each', () => {
    const world = flatWorld({ size: 32, trees: trees() });
    const clean = planRoad(flatWorld({ size: 32 }), 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS);
    const plan = planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS);
    expect(plan.allowed).toBe(true);
    expect(plan.trees).toHaveLength(3);
    expect(plan.cost).toBe(clean.cost + 3 * ROAD_RULES.treeClearCost);
    const preview = previewForTool('road', { x: 10, z: 5 }, world, { ...OPTS, dragStart: { x: 2, z: 5 } });
    expect(preview).toMatchObject({ allowed: true, road: { treesCleared: 3 } });
  });

  it('after building no tree stands on a road cell; undo brings the same trees and the money back; redo cuts again', () => {
    const world = flatWorld({ size: 32, trees: trees() });
    const before = world.treasury as number;
    const original = [...world.trees];
    const { plan, bus } = draw(world, 'street', [2, 5], [10, 5]);
    expect(world.trees).toHaveLength(1);
    expect(world.trees[0]).toBe(original[3]);
    expect(world.treasury).toBe(before - plan.cost);
    expect(bus.undo().ok).toBe(true);
    expect(new Set(world.trees)).toEqual(new Set(original));
    expect(world.treasury).toBe(before);
    expect(bus.redo().ok).toBe(true);
    expect(world.trees).toHaveLength(1);
    expect(world.treasury).toBe(before - plan.cost);
  });

  it('scenery is still a hard block', () => {
    const world = flatWorld({ size: 32, trees: trees(), scenery: [scenery('stoneBarn', 6, 5)] });
    const plan = planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS);
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.place.blocked' });
  });

  it('a restored save drops the trees that grew back under a road', () => {
    const world = flatWorld({ size: 32 });
    draw(world, 'street', [2, 5], [10, 5]);
    const other = flatWorld({ size: 32, trees: trees() });
    restoreRoads(other, saveRoads(world));
    expect(other.trees.map((t) => `${Math.floor(t.x)},${Math.floor(t.z)}`)).toEqual(['6,20']);
  });
});

describe('P2-B-04 drawing over a road', () => {
  it('the same road again builds nothing, costs nothing and is a neutral "already" state', () => {
    const world = flatWorld({ size: 32 });
    const { bus } = draw(world, 'street', [2, 5], [10, 5]);
    const money = world.treasury;
    const again = draw(world, 'street', [2, 5], [10, 5], bus);
    expect(again.plan).toMatchObject({ allowed: true, noop: true, cost: 0, existingTypeId: 'street' });
    expect(again.command).toBeNull();
    expect(world.roads.edges.size).toBe(1);
    expect(world.treasury).toBe(money);
    const preview = previewForTool('road', { x: 10, z: 5 }, world, { ...OPTS, dragStart: { x: 2, z: 5 } });
    expect(preview.road).toMatchObject({ noop: true, existingTypeId: 'street' });
  });

  it('a cheaper type over a better road keeps the better road and names it', () => {
    const world = flatWorld({ size: 32 });
    draw(world, 'boulevard', [2, 5], [10, 5]);
    const plan = planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS);
    expect(plan).toMatchObject({ allowed: true, noop: true, cost: 0, existingTypeId: 'boulevard' });
  });

  it('half over a road builds only the new half and leaves the old road alone', () => {
    const world = flatWorld({ size: 32 });
    const { bus } = draw(world, 'street', [2, 5], [10, 5]);
    const old = [...world.roads.edges.keys()];
    const fresh = planRoad(flatWorld({ size: 32 }), 'street', { x: 10, z: 5 }, { x: 20, z: 5 }, OPTS);
    const { plan } = draw(world, 'street', [2, 5], [20, 5], bus);
    expect(plan.allowed).toBe(true);
    expect(plan.cost).toBe(fresh.cost);
    expect(world.roads.edges.size).toBe(2);
    for (const id of old) expect(world.roads.edges.has(id)).toBe(true);
    expect(bus.undo().ok).toBe(true);
    expect(world.roads.edges.size).toBe(1);
  });

  it('a better type over a cheaper one is an upgrade that pays only the difference, in one undo step', () => {
    const world = flatWorld({ size: 32 });
    const { bus, plan: first } = draw(world, 'street', [2, 5], [10, 5]);
    const money = world.treasury as number;
    const length = first.lengthMeters;
    const { plan } = draw(world, 'boulevard', [2, 5], [10, 5], bus);
    const street = roadType('street')!;
    const boulevard = roadType('boulevard')!;
    expect(plan.allowed).toBe(true);
    expect(plan.cost).toBe(Math.round((boulevard.costPerTile - street.costPerTile) * (length / 8)));
    expect([...world.roads.edges.values()].map((e) => e.typeId)).toEqual(['boulevard']);
    expect(world.treasury).toBe(money - plan.cost);
    expect(bus.undo().ok).toBe(true);
    expect([...world.roads.edges.values()].map((e) => e.typeId)).toEqual(['street']);
    expect(world.treasury).toBe(money);
  });

  it('an upgrade plus new road: the old part at the difference, the new part at full price', () => {
    const world = flatWorld({ size: 32 });
    const { bus } = draw(world, 'street', [2, 5], [10, 5]);
    const street = roadType('street')!;
    const boulevard = roadType('boulevard')!;
    const { plan } = draw(world, 'boulevard', [2, 5], [20, 5], bus);
    const oldPart = (boulevard.costPerTile - street.costPerTile) * 8;
    const newPart = planRoad(flatWorld({ size: 32 }), 'boulevard', { x: 10, z: 5 }, { x: 20, z: 5 }, OPTS).cost;
    expect(plan.cost).toBe(Math.round(oldPart) + newPart);
    expect([...world.roads.edges.values()].map((e) => e.typeId)).toEqual(['boulevard', 'boulevard']);
    expect(bus.undo().ok).toBe(true);
    expect([...world.roads.edges.values()].map((e) => e.typeId)).toEqual(['street']);
  });

  it('every road type has a rank, and the rank follows the right-of-way order', () => {
    const rank = (id: string) => roadType(id)!.upgradeRank;
    expect(rank('highway')).toBeGreaterThan(rank('avenue'));
    expect(rank('avenue')).toBeGreaterThan(rank('fourLane'));
    expect(rank('fourLane')).toBeGreaterThan(rank('boulevard'));
    expect(rank('boulevard')).toBeGreaterThan(rank('street'));
    expect(rank('street')).toBeGreaterThan(rank('oneWay1'));
    expect(rank('oneWay1')).toBeGreaterThan(rank('pedestrian'));
  });
});

describe('other road bugs', () => {
  it('P2-B-02: the hover square of a wide road is 2 x 2 cells, a narrow road 1', () => {
    const world = flatWorld({ size: 32 });
    for (const id of ['boulevard', 'fourLane', 'avenue', 'highway']) {
      expect(planRoadStart(world, id, { x: 5, z: 5 }, OPTS).tiles, id).toHaveLength(4);
    }
    expect(planRoadStart(world, 'street', { x: 5, z: 5 }, OPTS).tiles).toHaveLength(1);
    // A wide road snaps to its 2-tile block (owner decision 2026-11-15), so even at the last cell the
    // block is the whole, in-bounds 2 x 2 square it will build on.
    expect(planRoadStart(world, 'boulevard', { x: 31, z: 31 }, OPTS).tiles).toHaveLength(4);
  });

  it('P2-B-02: a wide road is red when the extra cells it needs are blocked', () => {
    // (5, 5) snaps to the 4..5 x 4..5 block, so the blocked extra cell is (4, 4).
    const world = flatWorld({ size: 32, scenery: [scenery('stoneBarn', 4, 4)] });
    expect(planRoadStart(world, 'boulevard', { x: 5, z: 5 }, OPTS)).toMatchObject({ allowed: false, reasonKey: 'msg.place.blocked' });
  });

  it('P2-B-07: the red money message quotes the same number for every tile', () => {
    const world = flatWorld({ size: 32 });
    const a = planRoadStart(world, 'street', { x: 2, z: 2 }, { ...OPTS, money: 10 });
    const b = planRoadStart(world, 'street', { x: 20, z: 9 }, { ...OPTS, money: 10 });
    expect(a.reasonVars).toEqual(b.reasonVars);
  });

  it('P2-B-08: the cost is whole coins and is exactly what is charged', () => {
    const world = flatWorld({ size: 32 });
    const before = world.treasury as number;
    const { plan } = draw(world, 'street', [2, 5], [11, 6]);
    expect(Number.isInteger(plan.cost)).toBe(true);
    expect(world.treasury).toBe(before - plan.cost);
    // The label's number buys the road: exactly that much money is enough.
    const poor = flatWorld({ size: 32 });
    const exact = planRoad(poor, 'street', { x: 2, z: 5 }, { x: 11, z: 6 }, { ...OPTS, money: plan.cost });
    expect(exact.allowed).toBe(true);
  });

  it('P2-B-06: a raise brush next to a road still works (green), on the road it is red', () => {
    const world = flatWorld({ size: 32 });
    draw(world, 'street', [2, 5], [10, 5]);
    const editor = new TerrainEditor(world, new CommandBus());
    const options = { brushKey: 'S', strength: 50, soft: false };
    expect(editor.preview({ x: 5, z: 5 }, 'raise', options)).toMatchObject({ allowed: false, reasonKey: 'msg.terrain.heldBy' });
    expect(editor.preview({ x: 5, z: 9 }, 'raise', options).allowed).toBe(true);
  });

  it('P2-B-05: no tile (off the map) is red with the out-of-bounds reason', () => {
    const world = flatWorld({ size: 32 });
    expect(previewForTool('road', null, world, OPTS)).toMatchObject({ allowed: false, reasonKey: 'msg.place.outOfBounds' });
  });
});
