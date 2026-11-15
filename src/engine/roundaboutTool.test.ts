import { describe, expect, it } from 'vitest';
import { flatWorld, scenery } from '../test/worlds';
import { CommandBus } from './commands';
import {
  ROUNDABOUT_SIZES,
  junctionNodes,
  planRoundabout,
  roundaboutCommand,
  roundaboutFootprint,
  roundaboutHover,
} from './junctions';
import { planRoad, roadCommand, type RoadPlanOptions } from './roads';
import { CELL_METERS } from './world';

const OPTS: RoadPlanOptions = { money: 100000, mode: 'classic', residents: 20000, day: 1 };
const HOVER = { money: 100000, mode: 'classic' as const, residents: 20000, day: 1 };

type World = ReturnType<typeof flatWorld>;

function build(world: World, type: string, a: [number, number], b: [number, number], options = OPTS) {
  const plan = planRoad(world, type, { x: a[0], z: a[1] }, { x: b[0], z: b[1] }, options);
  const command = roadCommand(world, plan);
  if (!command) throw new Error(`not allowed: ${plan.reasonKey}`);
  new CommandBus().execute(command);
  return plan;
}

/** A four-arm crossing at cell (10, 10). */
function crossing(world: World) {
  build(world, 'street', [2, 10], [20, 10]);
  build(world, 'street', [10, 2], [10, 20]);
  const node = junctionNodes(world)[0];
  if (!node) throw new Error('no junction');
  return { node, cell: { x: Math.floor(node.x / CELL_METERS), z: Math.floor(node.z / CELL_METERS) } };
}

function convert(world: World, nodeId: string, sizeId: string, islandId: string, options = HOVER) {
  const plan = planRoundabout(world, nodeId, sizeId, islandId, options);
  const command = roundaboutCommand(world, plan);
  if (!command) throw new Error(`not allowed: ${plan.reasonKey}`);
  new CommandBus().execute(command);
  return plan;
}

describe("the roundabout tool's hover preview (F-2.3, owner PLACEMENT PREVIEW rule)", () => {
  it('shows a red single tile with a reason when the pointer is not over a junction', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'street', [2, 10], [6, 10]);
    const hover = roundaboutHover(world, { x: 12, z: 12 }, 'small', 'grass', HOVER);
    expect(hover.info).toBeNull();
    expect(hover.allowed).toBe(false);
    expect(hover.reasonKey).toBe('msg.junctions.noJunctionHere');
    expect(hover.tiles).toEqual([{ x: 12, z: 12 }]);
  });

  it('is green over a junction, covers the footprint the click would use, and names the price', () => {
    const world = flatWorld({ size: 32 });
    const { node, cell } = crossing(world);
    const hover = roundaboutHover(world, cell, 'small', 'grass', HOVER);
    expect(hover.allowed).toBe(true);
    expect(hover.reasonKey).toBeNull();
    expect(hover.info).toMatchObject({
      nodeId: node.id,
      sizeId: 'small',
      islandId: 'grass',
      arms: 4,
      allowed: true,
      removing: false,
      price: ROUNDABOUT_SIZES[0].cost,
      cost: ROUNDABOUT_SIZES[0].cost,
    });
    // The green cells are exactly the roundabout footprint the engine plans on.
    expect(hover.tiles).toEqual(roundaboutFootprint(world, node, ROUNDABOUT_SIZES[0].radiusMeters));
    expect(hover.tiles.length).toBeGreaterThan(10);
  });

  it('turns red with the blocking cells when something stands in the footprint', () => {
    const world = flatWorld({ size: 32, scenery: [] });
    const { node, cell } = crossing(world);
    const footprint = roundaboutFootprint(world, node, ROUNDABOUT_SIZES[0].radiusMeters);
    // A barn two cells off the junction, inside the small roundabout's circle.
    const spot = footprint.find((entry) => Math.abs(entry.x - cell.x) === 2 && Math.abs(entry.z - cell.z) === 0)!;
    world.restoreScenery(scenery('stoneBarn', spot.x, spot.z, 2, 2));
    const hover = roundaboutHover(world, cell, 'small', 'grass', HOVER);
    expect(hover.allowed).toBe(false);
    expect(hover.reasonKey).toBe('msg.junctions.roundaboutNoRoom');
    expect(hover.badTiles && hover.badTiles.length).toBeGreaterThan(0);
  });

  it('refuses a roundabout whose circle would swallow a different road (found by playing F-2.3)', () => {
    const world = flatWorld({ size: 32 });
    const { cell } = crossing(world);
    // A parallel road two cells below the crossing runs through the large roundabout's circle.
    build(world, 'street', [2, cell.z + 2], [20, cell.z + 2]);
    const large = roundaboutHover(world, cell, 'large', 'grass', HOVER);
    expect(large.allowed).toBe(false);
    expect(large.reasonKey).toBe('msg.junctions.roundaboutOverRoad');
    expect(large.badTiles && large.badTiles.length).toBeGreaterThan(0);
    // The small one stops short of that road, so it is still allowed here.
    const small = roundaboutHover(world, cell, 'small', 'grass', HOVER);
    expect(small.allowed).toBe(true);
  });

  it('shows a locked size as red with the residents it needs', () => {
    const world = flatWorld({ size: 32 });
    const { cell } = crossing(world);
    const hover = roundaboutHover(world, cell, 'small', 'grass', { ...HOVER, residents: 0 });
    expect(hover.allowed).toBe(false);
    expect(hover.reasonKey).toBe('msg.lock.population');
    expect(hover.reasonVars).toEqual({ n: ROUNDABOUT_SIZES[0].unlockResidents });
  });

  it('over an existing roundabout it offers the removal and the refund to come back', () => {
    const world = flatWorld({ size: 32 });
    const { node, cell } = crossing(world);
    convert(world, node.id, 'small', 'tree');
    const hover = roundaboutHover(world, cell, 'large', 'grass', HOVER);
    expect(hover.allowed).toBe(true);
    expect(hover.info?.removing).toBe(true);
    // The refund is the roundabout that is there, not the size the panel held.
    expect(hover.info?.cost).toBe(ROUNDABOUT_SIZES[0].cost);
    expect(hover.tiles).toEqual(roundaboutFootprint(world, node, ROUNDABOUT_SIZES[0].radiusMeters));
  });

  it('refuses a road that starts or ends inside a roundabout island (found by playing F-2.3)', () => {
    const world = flatWorld({ size: 32 });
    const { node, cell } = crossing(world);
    convert(world, node.id, 'small', 'grass');
    // From the island centre outwards: this used to build a stub straight across the island.
    const out = planRoad(world, 'street', cell, { x: cell.x, z: cell.z + 5 }, OPTS);
    expect(out).toMatchObject({ allowed: false, reasonKey: 'msg.junctions.insideRoundabout' });
    expect(out.badTiles).toEqual([cell]);
    // Ending in the island is refused too, whichever way the drag runs.
    const into = planRoad(world, 'street', { x: cell.x, z: cell.z + 5 }, cell, OPTS);
    expect(into).toMatchObject({ allowed: false, reasonKey: 'msg.junctions.insideRoundabout' });
    // From well outside the ring to a point outside the ring is still allowed.
    const beside = planRoad(world, 'street', { x: 2, z: 26 }, { x: 8, z: 26 }, OPTS);
    expect(beside.allowed).toBe(true);
  });

  it('a later day refunds half, the same as a bulldozed road', () => {
    const world = flatWorld({ size: 32 });
    const { node, cell } = crossing(world);
    convert(world, node.id, 'small', 'grass', { ...HOVER, day: 1 });
    const hover = roundaboutHover(world, cell, 'small', 'grass', { ...HOVER, day: 5 });
    expect(hover.allowed).toBe(true);
    expect(hover.info?.cost).toBe(Math.round(ROUNDABOUT_SIZES[0].cost / 2));
  });
});
