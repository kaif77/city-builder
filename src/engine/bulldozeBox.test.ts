import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { bulldozeBoxCommand, planBulldozeBox } from './bulldoze';
import { startBuilding } from './buildings';
import { CommandBus } from './commands';
import { lotsOf } from './lots';
import { previewForTool } from './preview';
import { zoneValue } from './zones';

const DAY = { day: 2, mode: 'classic' as const };

function town() {
  const world = flatWorld({ size: 32, mode: 'classic' });
  for (let x = 4; x <= 25; x += 1) world.addRoadCell(x, 10);
  for (let z = 11; z <= 14; z += 1) for (let x = 5; x <= 20; x += 1) world.setZoneValue(x, z, zoneValue('homes', 'low'));
  for (const lot of [...lotsOf(world)]) {
    const home = startBuilding(world, lot)!;
    home.state = 'built';
    home.residents = 5;
    world.population += 5;
  }
  return world;
}
const BOX = { minX: 5, maxX: 20, minZ: 10, maxZ: 14 };

describe('a bulldozer box over buildings (25, 102, 112)', () => {
  it('takes every building it touches in one undo step, and gives them back', () => {
    const world = town();
    const before = { homes: world.buildings.map((item) => item.id).sort(), people: world.population, roads: world.roadCells.size };
    const plan = planBulldozeBox(world, BOX, DAY);
    expect(plan.targets).toHaveLength(before.homes.length);
    expect(plan.people).toBe(before.people);
    const bus = new CommandBus();
    bus.execute(bulldozeBoxCommand(world, plan, { day: 2, withRoads: false })!);
    expect(world.buildings).toHaveLength(0);
    expect(world.population).toBe(0);
    // The street was in the box and stays.
    expect(world.roadCells.size).toBe(before.roads);
    bus.undo();
    expect(world.buildings.map((item) => item.id).sort()).toEqual(before.homes);
    expect(world.population).toBe(before.people);
    expect(bus.undoCount).toBe(0);
  });

  it('a building counts as a whole when the box touches one corner, and lights up to its last tile', () => {
    const world = town();
    const home = world.buildings.find((item) => item.cells.length > 1)!;
    const plan = planBulldozeBox(world, { minX: home.x0, maxX: home.x0, minZ: home.z0, maxZ: home.z0 }, DAY);
    expect(plan.targets.map((item) => item.id)).toEqual([home.id]);
    expect(plan.tiles).toHaveLength(home.cells.length);
  });

  it('protected buildings stay and are counted; a box of nothing else is refused with the reason', () => {
    const world = town();
    const home = world.buildings[0];
    world.occupantAt(home.x0, home.z0)!.protected = true;
    const plan = planBulldozeBox(world, BOX, DAY);
    expect(plan.kept).toBe(1);
    expect(plan.targets.some((item) => item.id === home.id)).toBe(false);
    const alone = planBulldozeBox(world, { minX: home.x0, maxX: home.x0, minZ: home.z0, maxZ: home.z0 }, DAY);
    expect(alone.allowed).toBe(false);
    expect(alone.reasonKey).toBe('msg.bulldoze.allKept');
  });

  it('the label before letting go says what goes, and an empty box says there is nothing', () => {
    const world = town();
    const hover = previewForTool('bulldoze', { x: 20, z: 14 }, world, { dragStart: { x: 5, z: 10 }, day: 2, mode: 'classic', money: 0 });
    expect(hover.allowed).toBe(true);
    expect(hover.bulldozeBox).toMatchObject({ items: world.buildings.length, people: world.population });
    const empty = previewForTool('bulldoze', { x: 28, z: 28 }, world, { dragStart: { x: 26, z: 26 }, day: 2, mode: 'classic', money: 0 });
    expect(empty.allowed).toBe(false);
    expect(empty.reasonKey).toBeTruthy();
  });

  it('a box over the whole small map is planned well within the time a drag allows', () => {
    const world = town();
    const start = performance.now();
    for (let i = 0; i < 10; i += 1) planBulldozeBox(world, { minX: 0, maxX: 31, minZ: 0, maxZ: 31 }, DAY);
    expect((performance.now() - start) / 10).toBeLessThan(100);
  });
});
