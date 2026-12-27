import { describe, expect, it } from 'vitest';
import en from '../i18n/locales/en.json';
import { flatWorld } from '../test/worlds';
import { CommandBus } from './commands';
import { placeCommand, planPlacement } from './placed';
import { placedCard } from './placedBuildings';
import { previewForTool } from './preview';
import { placeServiceCommand, planServicePlacement } from './services';
import { controlCommand, controlCost } from './trafficControl';
import { BUS_RULES, BUS_STOP_TOOL, addStop, planStop, transitEditCommand } from './transit';
import { placeUtilityCommand, planUtilityPlacement } from './utilities';
import type { TerrainWorld } from './world';

const RICH = { money: 1_000_000, mode: 'classic' as const, residents: 100_000, day: 1 };

function paidWorld(): TerrainWorld {
  const world = flatWorld({ size: 32 });
  world.treasury = 1_000_000;
  for (let x = 2; x < 28; x += 1) world.addRoadCell(x, 10);
  return world;
}

const PLACEMENTS: Array<[string, (world: TerrainWorld) => ReturnType<typeof placeCommand>, (world: TerrainWorld) => number]> = [
  [
    'a utility',
    (world) => placeUtilityCommand(world, planUtilityPlacement(world, 'coalPlant', { x: 6, z: 14 }, RICH)!, { day: 1 }),
    (world) => world.utilities.length,
  ],
  [
    'a service',
    (world) => placeServiceCommand(world, planServicePlacement(world, 'clinic', { x: 6, z: 14 }, RICH)!, { day: 1 }),
    (world) => world.services.length,
  ],
  [
    'a placed house',
    (world) =>
      placeCommand(world, planPlacement(world, placedCard('cottage')!, { x: 6, z: 11 }, { x: 7, z: 12 }, 1, RICH)!, { day: 1, mode: 'classic' }),
    (world) => world.buildings.length,
  ],
];

describe('redo asks the placement rules again (bulldoze-undo.md §11)', () => {
  for (const [name, make, count] of PLACEMENTS) {
    it(`${name}: refused on ground that was built on since, allowed when it is free`, () => {
      const world = paidWorld();
      const bus = new CommandBus();
      const command = make(world);
      expect(command).toBeTruthy();
      bus.execute(command!);
      const footprint = [...world.buildingCells.keys()];
      const paid = world.treasury!;
      expect(bus.undo().ok).toBe(true);
      expect(count(world)).toBe(0);

      const spot = world.cellFromIndex(footprint[0]);
      world.addBuildingCell(spot.x, spot.z, 'zone.type.homes', 'grown');
      expect(bus.redo()).toMatchObject({ ok: false, reasonKey: 'msg.undo.blockedByLater' });
      expect(count(world)).toBe(0);

      world.removeBuildingCell(spot.x, spot.z);
      expect(bus.redo().ok).toBe(true);
      expect(count(world)).toBe(1);
      expect(world.treasury).toBe(paid);
    });

    it(`${name}: refused with the price when the city cannot pay any more`, () => {
      const world = paidWorld();
      const bus = new CommandBus();
      const command = make(world)!;
      bus.execute(command);
      bus.undo();
      world.treasury = 1;
      expect(bus.redo()).toMatchObject({
        ok: false,
        reasonKey: 'msg.money.notEnough',
        reasonVars: { cost: -command.moneyDelta },
      });
      expect(world.treasury).toBe(1);
    });
  }
});

describe('undo gives back the price, not the old balance', () => {
  it('a bus stop: money earned in between stays', () => {
    const world = paidWorld();
    const bus = new CommandBus();
    bus.push(
      transitEditCommand(world, 'traffic.panel.placeStop', () => {
        addStop(world, { x: 6, z: 10 }, 1);
        world.treasury! -= BUS_RULES.stopCost;
      }),
    );
    world.treasury! += 5000;
    expect(bus.undo().ok).toBe(true);
    expect(world.treasury).toBe(1_005_000);
    expect(bus.redo().ok).toBe(true);
    expect(world.treasury).toBe(1_005_000 - BUS_RULES.stopCost);
  });

  it('a traffic control: money earned in between stays', () => {
    const world = paidWorld();
    const bus = new CommandBus();
    bus.execute(controlCommand(world, 'n1', 'e1', 'signal', { mode: 'classic' }));
    expect(world.treasury).toBe(1_000_000 - controlCost('signal'));
    world.treasury! += 5000;
    bus.undo();
    expect(world.treasury).toBe(1_005_000);
  });
});

describe('a locked bus stop says how many residents it needs', () => {
  it('fills the number in the click message and in the hover label', () => {
    const world = paidWorld();
    const options = { money: 1_000_000, mode: 'classic' as const, residents: 0 };
    expect(planStop(world, { x: 6, z: 10 }, options)).toMatchObject({
      reasonKey: 'msg.lock.population',
      reasonVars: { n: BUS_RULES.unlockResidents },
    });
    expect(previewForTool(BUS_STOP_TOOL, { x: 6, z: 10 }, world, options).reasonVars).toEqual({ n: BUS_RULES.unlockResidents });
    expect(en.msg.lock.population).toContain('{n}');
  });
});
