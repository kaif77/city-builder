import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { supplyPins } from '../render/supplyPins';
import type { BuildingRecord } from './buildings';
import { CommandBus } from './commands';
import { gapKey, supplyGaps, worstGap } from './roadGaps';
import { bulldozeRoadCommand, planRoad, planRoadBulldoze, roadCommand } from './roads';
import { buildingSupplyInfo, utilityChecklist } from './supplyInfo';
import { advanceUtilities, placeUtilityCommand, planUtilityPlacement, solveUtilities } from './utilities';
import type { TerrainWorld, TileCoord } from './world';

/** A road with a hole in it: the building card and the checklist must name it (owner play-test 2026-12-28). */

const run = (command: Parameters<CommandBus['execute']>[0] | null) => {
  if (!command) throw new Error('no command');
  new CommandBus().execute(command);
};

function road(world: TerrainWorld, from: TileCoord, to: TileCoord) {
  const plan = planRoad(world, 'street', from, to, { money: null, mode: 'sandbox', residents: 99999, day: 1 }, null, {});
  expect(plan.allowed).toBe(true);
  run(roadCommand(world, plan));
}

const cut = (world: TerrainWorld, x: number, z: number) =>
  run(bulldozeRoadCommand(world, planRoadBulldoze(world, { x, z }, { day: 1, mode: 'sandbox' })));

function plant(world: TerrainWorld, cardId: string, x: number, z: number) {
  const plan = planUtilityPlacement(world, cardId, { x, z }, { mode: 'sandbox', money: null, residents: 99999, day: 1 });
  if (!plan?.allowed) throw new Error(`cannot place ${cardId}`);
  run(placeUtilityCommand(world, plan, { day: 1 }));
  advanceUtilities(world, 5);
}

function home(world: TerrainWorld, id: string, x: number, z: number): BuildingRecord {
  const record: BuildingRecord = {
    id, typeId: 'homes', densityId: 'low', nameKey: 'building.name.homes', form: 'house', zoneValue: 0,
    x0: x, z0: z, x1: x, z1: z, cells: [{ x, z }], floors: 1, level: 1, state: 'built', builtDay: 1, daysLeft: 0,
    moveInLeft: 0, capacity: 5, residents: 5, jobs: 0, placedBy: 'player', cardId: null, variant: 0, front: 'S',
    paid: 0, placedDay: 0, noSewageDays: 0,
  };
  world.buildings.push(record);
  world.addBuildingCell(x, z, record.nameKey, id);
  world.touchBuildings();
  return record;
}

/** One street from a coal plant in the west to two houses in the east. */
function town(holes: number[] = []) {
  const world = flatWorld({ size: 64, mode: 'sandbox' });
  road(world, { x: 2, z: 20 }, { x: 50, z: 20 });
  plant(world, 'coalPlant', 4, 17);
  const houses = [home(world, 'near', 40, 21), home(world, 'far', 46, 21)];
  for (const x of holes) cut(world, x, 20);
  return { world, houses };
}
const power = (world: TerrainWorld, house: BuildingRecord) => buildingSupplyInfo(world, house).rows[0];

describe('the break in the road', () => {
  it('is named with its place and size, and is gone once the road is joined', () => {
    const { world, houses } = town([30]);
    expect(power(world, houses[0])).toMatchObject({ ok: false, reason: 'gap', gap: { tiles: [{ x: 30, z: 20 }] }, gapTiles: 10 });
    expect(utilityChecklist(world).rows[0]).toMatchObject({ missing: 2, short: 0, broken: { buildings: 2 } });
    expect(supplyPins(world, solveUtilities(world), 1).filter((pin) => pin.kind === 'break')).toMatchObject([{ x: 30.5, z: 20.5, count: 1 }]);
    road(world, { x: 29, z: 20 }, { x: 31, z: 20 });
    expect(power(world, houses[0])).toMatchObject({ ok: true, reason: 'ok', gap: null });
    expect(utilityChecklist(world).rows[0].broken).toBeNull();
    expect(supplyPins(world, solveUtilities(world), 1).some((pin) => pin.kind === 'break')).toBe(false);
  });

  it('counts up to three missing tiles, and four are simply no road', () => {
    const three = town([30, 31, 32]);
    expect(power(three.world, three.houses[0]).gap?.tiles).toHaveLength(3);
    const four = town([30, 31, 32, 33]);
    expect(power(four.world, four.houses[0])).toMatchObject({ reason: 'reach', gap: null });
  });

  it('names the break next to the building first when there are two', () => {
    const { world, houses } = town([25, 35]);
    expect(power(world, houses[0]).gap?.tiles).toEqual([{ x: 35, z: 20 }]);
    road(world, { x: 34, z: 20 }, { x: 36, z: 20 });
    expect(power(world, houses[0]).gap?.tiles).toEqual([{ x: 25, z: 20 }]);
  });

  it('finds a lost corner', () => {
    const world = flatWorld({ size: 64, mode: 'sandbox' });
    road(world, { x: 2, z: 20 }, { x: 30, z: 20 });
    road(world, { x: 30, z: 20 }, { x: 30, z: 45 });
    plant(world, 'coalPlant', 4, 17);
    const house = home(world, 'h', 31, 40);
    expect(power(world, house).ok).toBe(true);
    cut(world, 30, 20);
    expect(power(world, house).gap?.tiles).toEqual([{ x: 30, z: 20 }]);
  });

  it('is not a break when two streets only run side by side, when it is built over, or with no plant', () => {
    const side = town();
    road(side.world, { x: 22, z: 23 }, { x: 40, z: 23 });
    expect(power(side.world, home(side.world, 'side', 38, 24))).toMatchObject({ reason: 'reach', gap: null });
    const over = town([30]);
    home(over.world, 'on it', 30, 20);
    expect(power(over.world, over.houses[0]).reason).toBe('reach');
    const none = town([30]);
    none.world.utilities.length = 0;
    none.world.touchUtilities();
    expect(power(none.world, none.houses[0])).toMatchObject({ reason: 'none', gap: null });
  });

  it('explains missing rubbish trucks too, but only inside the site’s circle', () => {
    const { world, houses } = town([30]);
    plant(world, 'landfill', 8, 21);
    const garbage = () => buildingSupplyInfo(world, houses[0]).rows[3];
    expect(garbage()).toMatchObject({ kind: 'garbage', reason: 'gap', gap: { tiles: [{ x: 30, z: 20 }] } });
    expect(worstGap(world, 'garbage')?.buildings).toBe(2);
    expect(worstGap(world, 'sewage')).toBeNull();
    expect(gapKey({ tiles: [{ x: 2, z: 1 }, { x: 1, z: 1 }] })).toBe(gapKey({ tiles: [{ x: 1, z: 1 }, { x: 2, z: 1 }] }));
    expect(supplyGaps(world)).toBe(supplyGaps(world));
  });
});
