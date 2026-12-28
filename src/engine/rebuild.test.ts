import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { CommandBus } from './commands';
import { applySavedBuildings, buildingsToSave, startBuilding, buildingWrongZone, type BuildingRecord } from './buildings';
import { advanceBuildingLevels } from './levels';
import { lotsOf } from './lots';
import { advanceRebuilding, planZoneBrush, rebuildHold, rebuildNote, zoneBrushCommand, REBUILD_RULES } from './rebuild';
import { zoneValue } from './zones';
import { advanceUtilities, placeUtilityCommand, planUtilityPlacement, solveUtilities } from './utilities';
import type { TerrainWorld } from './world';

const LOW = zoneValue('homes', 'low');
const MEDIUM = zoneValue('homes', 'medium');
const HIGH = zoneValue('homes', 'high');
const SHOPS = zoneValue('shops', 'low');
const RULES = { mode: 'classic' as const, residents: 20_000 };
const AREA = { start: { x: 4, z: 11 }, end: { x: 27, z: 14 } };

/** A street with a built strip of homes of one density beside it, everyone moved in. */
function street(value = LOW, level = 1): TerrainWorld {
  const world = flatWorld({ size: 40, mode: 'classic', water: Array.from({ length: 40 }, (_, x) => ({ x, z: 5 })) });
  for (let x = 2; x <= 37; x += 1) world.addRoadCell(x, 10);
  // Plenty of power, water and treatment, so only the tests about them ever wait for them.
  for (const [cardId, x] of [['coalPlant', 3], ['waterworks', 12], ['sewagePlant', 20], ['sewagePlant', 26]] as const) {
    const plan = planUtilityPlacement(world, cardId, { x, z: 6 }, { mode: 'sandbox', money: null, residents: 100_000, day: 1 });
    const record = plan?.allowed ? placeUtilityCommand(world, plan, { day: 1 }) : null;
    if (!record) throw new Error(`${cardId}: ${plan?.reasonKey}`);
    record.do();
    const plant = world.utilities[world.utilities.length - 1];
    for (let z = plant.z1 + 1; z < 10; z += 1) world.addRoadCell(plant.x0, z);
  }
  advanceUtilities(world, 30);
  for (let z = AREA.start.z; z <= AREA.end.z; z += 1) for (let x = AREA.start.x; x <= AREA.end.x; x += 1) world.setZoneValue(x, z, value);
  for (const lot of [...lotsOf(world)]) {
    const home = startBuilding(world, lot)!;
    home.state = 'built';
    home.level = level;
    home.capacity = Math.round(home.capacity * (1 + 0.5 * (level - 1)));
    home.residents = home.capacity;
    world.population += home.residents;
  }
  world.demandNow = { homes: 100, shops: 50, offices: 50, industry: 50 };
  return world;
}

const paint = (world: TerrainWorld, value: number, start = AREA.start, end = AREA.end) =>
  planZoneBrush(world, value === 0 ? 'dezone' : 'zone', { brush: 'rect', start, end }, value, RULES);
const homesOf = (world: TerrainWorld) => world.buildings.filter((item) => item.typeId === 'homes');
const marked = (world: TerrainWorld) => world.buildings.filter((item) => item.rebuild);
const finish = (list: BuildingRecord[]) => {
  for (const item of list) {
    item.state = 'built';
    item.daysLeft = 0;
  }
};

describe('rezoning lived-in homes rebuilds them in place (125)', () => {
  it.each([
    ['low to medium', LOW, MEDIUM],
    ['low to high', LOW, HIGH],
    ['medium to high', MEDIUM, HIGH],
    ['medium to low', MEDIUM, LOW],
    ['high to medium', HIGH, MEDIUM],
    ['high to low', HIGH, LOW],
  ])('%s: marks every home, says the numbers, and finishes the whole patch', (_name, from, to) => {
    const world = street(from);
    const homes = homesOf(world).length;
    const people = world.population;
    const plan = paint(world, to);
    expect(plan.homes.mark).toHaveLength(homes);
    expect(plan.homes.people).toBe(people);
    expect(plan.homes.roomBefore).toBe(people);
    expect(plan.homes.roomAfter > plan.homes.roomBefore).toBe(to > from);
    expect(plan.standing).toBe(0);
    zoneBrushCommand(world, plan)!.do();
    expect(marked(world)).toHaveLength(homes);
    // Nobody has left yet, and no one is on the wrong zone.
    expect(world.population).toBe(people);
    expect(world.buildings.some((item) => buildingWrongZone(world, item))).toBe(false);
    const share = Math.ceil((homes * REBUILD_RULES.sharePerDayPercent) / 100);
    const first = advanceRebuilding(world);
    expect(first.gone.length).toBeGreaterThan(0);
    expect(world.population).toBe(people - first.gone.reduce((sum, item) => sum + item.residents, 0));
    // A plot of the new zone may span more homes than one night's share; only the night's first may do that.
    if (first.started.length > 1) expect(first.gone.length).toBeLessThanOrEqual(share);
    finish(world.buildings);
    for (let day = 0; day < 60 && marked(world).length > 0; day += 1) {
      advanceRebuilding(world);
      finish(world.buildings);
    }
    expect(marked(world)).toHaveLength(0);
    expect(world.buildings.every((item) => item.zoneValue === to)).toBe(true);
    // No two buildings ever share a tile.
    const cells = world.buildings.flatMap((item) => item.cells.map((cell) => `${cell.x},${cell.z}`));
    expect(new Set(cells).size).toBe(cells.length);
  });

  it('a marked home does not decline, climb or get abandoned however long it waits', () => {
    const world = street();
    zoneBrushCommand(world, paint(world, MEDIUM))!.do();
    advanceBuildingLevels(world, 60, { day: 60, active: () => false });
    expect(world.buildings.every((item) => item.state === 'built' && !item.declining && item.level === 1)).toBe(true);
  });

  it('waits while homes demand is low, and says so on the card', () => {
    const world = street();
    zoneBrushCommand(world, paint(world, MEDIUM))!.do();
    world.demandNow!.homes = REBUILD_RULES.minHomesDemand - 1;
    expect(advanceRebuilding(world).gone).toHaveLength(0);
    expect(rebuildNote(world, marked(world)[0]).map((line) => line.key)).toEqual(['rebuild.note', 'rebuild.wait.demand']);
    world.demandNow!.homes = REBUILD_RULES.minHomesDemand;
    expect(advanceRebuilding(world).gone.length).toBeGreaterThan(0);
  });

  it('a home that already holds as many people stays, on the new zone, and is not marked again', () => {
    const world = street(LOW, 5);
    const plan = paint(world, MEDIUM);
    expect(plan.homes.mark).toHaveLength(0);
    expect(plan.homes.keep.length).toBe(homesOf(world).length);
    const command = zoneBrushCommand(world, plan)!;
    command.do();
    expect(world.buildings.some((item) => buildingWrongZone(world, item))).toBe(false);
    expect(paint(world, MEDIUM).homes.keep).toHaveLength(0);
    // It is still a small house: high-rise replaces it.
    expect(paint(world, HIGH).homes.mark.length).toBe(homesOf(world).length);
    command.undo();
    expect(world.buildings.every((item) => item.zoneValue === LOW)).toBe(true);
  });

  it('builds on its own ground when a home that stays is in the way of the bigger plot', () => {
    const world = street();
    const stays = homesOf(world).filter((_, index) => index % 2 === 0);
    for (const home of stays) home.capacity = 15;
    zoneBrushCommand(world, paint(world, MEDIUM))!.do();
    for (let day = 0; day < 60; day += 1) advanceRebuilding(world);
    expect(marked(world)).toHaveLength(0);
    for (const home of stays) expect(world.buildingById(home.id)).toBeTruthy();
  });

  it('painting the old density back frees the homes that have not started', () => {
    const world = street();
    zoneBrushCommand(world, paint(world, MEDIUM))!.do();
    const plan = paint(world, LOW);
    expect(plan.homes.free.length).toBe(homesOf(world).length);
    expect(plan.homes.mark).toHaveLength(0);
    zoneBrushCommand(world, plan)!.do();
    expect(marked(world)).toHaveLength(0);
  });

  it('undo halfway frees the rest and leaves what has started on its new zone; redo marks again', () => {
    const world = street();
    const bus = new CommandBus();
    bus.execute(zoneBrushCommand(world, paint(world, MEDIUM))!);
    const { started } = advanceRebuilding(world);
    bus.undo();
    expect(marked(world)).toHaveLength(0);
    expect(started.length).toBeGreaterThan(0);
    expect(world.buildings.some((item) => buildingWrongZone(world, item))).toBe(false);
    for (const cell of started[0].cells) expect(world.zoneValueAt(cell.x, cell.z)).toBe(MEDIUM);
    bus.redo();
    expect(marked(world).length).toBe(homesOf(world).length - started.length);
  });

  it('a brush over one corner takes the whole home', () => {
    const world = street();
    const home = homesOf(world).find((item) => item.cells.length > 1)!;
    const plan = paint(world, MEDIUM, { x: home.x0, z: home.z0 }, { x: home.x0, z: home.z0 });
    expect(plan.homes.mark.map((item) => item.id)).toEqual([home.id]);
    expect(plan.cells).toHaveLength(home.cells.length);
  });

  it('survives a save halfway: orders, pace and the zone of a home that stays', () => {
    const world = street();
    homesOf(world)[0].capacity = 15;
    zoneBrushCommand(world, paint(world, MEDIUM))!.do();
    advanceRebuilding(world);
    const saved = JSON.parse(JSON.stringify(buildingsToSave(world)));
    const again = flatWorld({ size: 40, mode: 'classic' });
    again.zones.set(world.zones);
    applySavedBuildings(again, saved);
    const orders = (from: TerrainWorld) => from.buildings.map((item) => [item.id, item.zoneValue, item.rebuild ?? null]);
    expect(orders(again)).toEqual(orders(world));
  });

  it('shops over homes, and no zone at all, keep the 7-day rule and cancel the order', () => {
    for (const value of [SHOPS, 0]) {
      const world = street();
      zoneBrushCommand(world, paint(world, MEDIUM))!.do();
      const plan = paint(world, value);
      expect(plan.standing).toBe(homesOf(world).length);
      expect(plan.homes.free.length).toBe(homesOf(world).length);
      zoneBrushCommand(world, plan)!.do();
      expect(marked(world)).toHaveLength(0);
      expect(world.buildings.every((item) => buildingWrongZone(world, item))).toBe(true);
    }
  });

  it('only a denser home waits for power, water and sewage', () => {
    const world = street();
    expect(rebuildHold(world, true)).toBeNull();
    zoneBrushCommand(world, paint(world, MEDIUM))!.do();
    for (const kind of ['power', 'water', 'sewage'] as const) {
      const plants = world.utilities.filter((item) => item.categoryId === kind);
      for (const plant of plants) plant.state = 'waitingRoad';
      world.touchUtilities();
      expect(solveUtilities(world)[kind].supply).toBe(0);
      expect(rebuildHold(world, true)).toMatchObject({ key: 'rebuild.wait.supply', names: { kind: `supply.kind.${kind}` } });
      expect(rebuildHold(world, false)).toBeNull();
      expect(advanceRebuilding(world).gone).toHaveLength(0);
      for (const plant of plants) plant.state = 'running';
      world.touchUtilities();
    }
    expect(advanceRebuilding(world).gone.length).toBeGreaterThan(0);
  });
});
