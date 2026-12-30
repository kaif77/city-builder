import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { bulldozeTarget, bulldozeTargetCommand } from './bulldoze';
import { CommandBus } from './commands';
import { landmarkCommand, planLandmark, LANDMARK_CARDS } from './landmarks';
import { placeCommand, planPlacement } from './placed';
import { placedCard } from './placedBuildings';
import { previewForTool } from './preview';
import { buildPowerLineCommand, placeUtilityCommand, planPowerLine, planUtilityPlacement } from './utilities';
import type { TerrainWorld } from './world';

const RICH = { money: 1_000_000, mode: 'classic' as const, residents: 100_000, day: 1 };

function paidWorld(): TerrainWorld {
  const world = flatWorld({ size: 32 });
  world.treasury = 1_000_000;
  return world;
}

function withPlant(world: TerrainWorld) {
  const plan = planUtilityPlacement(world, 'coalPlant', { x: 6, z: 6 }, RICH);
  new CommandBus().execute(placeUtilityCommand(world, plan!, { day: 1 })!);
  return world.utilities[0];
}

describe('what a bulldozer click removes (bulldoze-undo.md §2, §19)', () => {
  it('a power plant: named, whole footprint, asks first, full refund the same day', () => {
    const world = paidWorld();
    const plant = withPlant(world);
    const target = bulldozeTarget(world, { x: plant.x1, z: plant.z1 }, 1)!;
    expect(target).toMatchObject({ kind: 'utility', nameKey: plant.nameKey, refund: plant.paid, confirm: true });
    expect(target.tiles).toHaveLength(plant.cells.length);
    const hover = previewForTool('bulldoze', { x: plant.x0, z: plant.z0 }, world, { ...RICH });
    expect(hover.allowed).toBe(true);
    expect(hover.tiles).toHaveLength(plant.cells.length);
    expect(hover.removal?.nameKey).toBe(plant.nameKey);
  });

  it('gives half back on a later day, and one undo restores the plant and the money', () => {
    const world = paidWorld();
    const plant = withPlant(world);
    const before = world.treasury!;
    const target = bulldozeTarget(world, { x: plant.x0, z: plant.z0 }, 9)!;
    expect(target.refund).toBe(plant.paid / 2);
    const bus = new CommandBus();
    bus.execute(bulldozeTargetCommand(world, target, 9)!);
    expect(world.utilities).toHaveLength(0);
    expect(world.occupantAt(plant.x0, plant.z0)).toBeUndefined();
    expect(world.treasury).toBe(before + plant.paid / 2);
    bus.undo();
    expect(world.utilities).toHaveLength(1);
    expect(world.treasury).toBe(before);
  });

  it('undo is refused when something was built on the ground since', () => {
    const world = paidWorld();
    const plant = withPlant(world);
    const bus = new CommandBus();
    bus.execute(bulldozeTargetCommand(world, bulldozeTarget(world, { x: plant.x0, z: plant.z0 }, 1)!, 1)!);
    world.addBuildingCell(plant.x0, plant.z0, 'zone.type.homes', 'b99');
    expect(bus.undo()).toMatchObject({ ok: false, reasonKey: 'msg.undo.blockedByLater' });
    expect(world.utilities).toHaveLength(0);
  });

  it('a landmark asks first, pays half later, and can be built again', () => {
    const world = paidWorld();
    // Without builder teams a landmark stands at once; as a big project it is tested in buildersChoices.test.ts.
    world.builders.on = false;
    const card = LANDMARK_CARDS[0];
    const plan = planLandmark(world, card.id, { x: 12, z: 12 }, RICH);
    new CommandBus().execute(landmarkCommand(world, plan!, 1)!);
    const record = world.landmarks[0];
    const target = bulldozeTarget(world, { x: record.x0, z: record.z0 }, 5)!;
    expect(target).toMatchObject({ kind: 'landmark', confirm: true, refund: record.paid / 2 });
    const bus = new CommandBus();
    bus.execute(bulldozeTargetCommand(world, target, 5)!);
    expect(world.landmarks).toHaveLength(0);
    expect(planLandmark(world, card.id, { x: 12, z: 12 }, RICH)?.allowed).toBe(true);
    bus.undo();
    expect(world.landmarks).toHaveLength(1);
  });

  it('a power line goes whole, with no question', () => {
    const world = paidWorld();
    const plan = planPowerLine(world, { x: 2, z: 20 }, { x: 12, z: 20 }, RICH);
    new CommandBus().execute(buildPowerLineCommand(world, plan, { day: 1 })!);
    const target = bulldozeTarget(world, { x: 7, z: 20 }, 1)!;
    expect(target).toMatchObject({ kind: 'line', confirm: false, refund: plan.price });
    new CommandBus().execute(bulldozeTargetCommand(world, target, 1)!);
    expect(world.powerLines).toHaveLength(0);
  });

  it('a building the player paid for: 100 % the same day, 50 % later, without a question', () => {
    const world = paidWorld();
    const plan = planPlacement(world, placedCard('cottage')!, { x: 20, z: 20 }, { x: 21, z: 21 }, 2, RICH);
    new CommandBus().execute(placeCommand(world, plan, { day: 3, mode: 'classic' })!);
    const cell = world.buildings[0].cells[0];
    expect(world.buildings[0].paid).toBeGreaterThan(0);
    expect(bulldozeTarget(world, cell, 3)).toMatchObject({ kind: 'building', confirm: false, refund: world.buildings[0].paid });
    expect(bulldozeTarget(world, cell, 4)?.refund).toBe(Math.round(world.buildings[0].paid / 2));
  });

  it('pays nothing in Sandbox and finds nothing on empty ground', () => {
    const world = paidWorld();
    const plant = withPlant(world);
    world.treasury = null;
    expect(bulldozeTarget(world, { x: plant.x0, z: plant.z0 }, 1)?.refund).toBe(0);
    expect(bulldozeTarget(world, { x: 28, z: 28 }, 1)).toBeNull();
  });
});
