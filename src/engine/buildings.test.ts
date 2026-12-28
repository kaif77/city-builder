import { describe, expect, it } from 'vitest';
import { CURRENT_SAVE_VERSION } from '../save/schema';
import { CommandBus } from './commands';
import { flatWorld } from '../test/worlds';
import { LOT_RULES, ageLots, lotsOf } from './lots';
import { planZoneStroke, zoneCommand, zoneValue } from './zones';
import { parseSave, serializeSave } from '../save/save';
import { createSave } from '../save/schema';
import {
  BUILDING_RULES,
  applySavedBuildings,
  buildingById,
  buildingDef,
  buildingWrongZone,
  buildingsToSave,
  bulldozeBuildingCommand,
  constructionDaysFor,
  demandFor,
  growCity,
  lotReadyToGrow,
  startsPerDay,
} from './buildings';

const NO_DEMAND = { homes: 0, shops: 0, offices: 0, industry: 0 };
const ALL_DEMAND = { homes: 100, shops: 100, offices: 100, industry: 100 };
const OPTIONS = { mode: 'sandbox' as const, residents: 0 };

/** A flat 40×40 world with a street along row 9 from x = 8 to 20. */
function streetWorld(seed = 12345) {
  const world = flatWorld({ size: 40 });
  world.meta.seed = seed;
  for (let x = 8; x <= 20; x += 1) world.addRoadCell(x, 9);
  return world;
}

function paint(
  world: ReturnType<typeof streetWorld>,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  value: number,
) {
  const plan = planZoneStroke(world, 'zone', { x: x0, z: z0 }, { x: x1, z: z1 }, value, OPTIONS);
  const command = zoneCommand(world, plan);
  if (command) new CommandBus().execute(command);
  return plan;
}

/** Paint a block of homes and let every lot start building. */
function grownWorld(typeId = 'homes', seed = 12345) {
  const world = streetWorld(seed);
  paint(world, 10, 10, 16, 13, zoneValue(typeId, 'low'));
  growCity(world, 1, { day: 2, mode: 'sandbox', demand: { homes: 100, shops: 100, offices: 100, industry: 100 } });
  return world;
}

describe('grown buildings (P-3.4)', () => {
  it('starts construction only when the lot has road access and demand above zero', () => {
    const world = streetWorld();
    paint(world, 10, 10, 16, 13, zoneValue('homes', 'low'));

    expect(growCity(world, 1, { day: 2, mode: 'classic', demand: NO_DEMAND }).started).toHaveLength(0);
    expect(world.buildings).toHaveLength(0);

    const started = growCity(world, 1, { day: 2, mode: 'classic', demand: { ...NO_DEMAND, homes: 60 } });
    expect(started.started.length).toBeGreaterThan(0);
    expect(started.started.every((building) => building.typeId === 'homes')).toBe(true);
    // Sandbox demand is on for every type, so a shop block also grows there.
    expect(demandFor(world, 'sandbox')).toEqual({ homes: 100, shops: 100, offices: 100, industry: 100 });
  });

  it('starts nothing on uncleared rubble, and grows again once it is cleared', () => {
    const world = streetWorld();
    paint(world, 10, 10, 16, 13, zoneValue('homes', 'low'));
    world.ruins = [{ x0: 10, z0: 10, x1: 16, z1: 13, day: 1 }];
    expect(growCity(world, 1, { day: 2, mode: 'sandbox', demand: ALL_DEMAND }).started).toHaveLength(0);
    world.ruins = [];
    expect(growCity(world, 1, { day: 3, mode: 'sandbox', demand: ALL_DEMAND }).started.length).toBeGreaterThan(0);
  });

  it('starts nothing on a lot that lost its road', () => {
    const world = streetWorld();
    paint(world, 10, 10, 16, 13, zoneValue('homes', 'low'));
    for (let x = 8; x <= 20; x += 1) world.removeRoadCell(x, 9);
    expect(lotsOf(world).every((lot) => lot.state === 'noAccess')).toBe(true);
    expect(growCity(world, 1, { day: 2, mode: 'sandbox', demand: ALL_DEMAND }).started).toHaveLength(0);
  });

  it('takes the configured construction days, counting only the days the clock runs', () => {
    const world = grownWorld();
    const building = world.buildings[0];
    const def = buildingDef(building.typeId, building.densityId)!;
    const total = constructionDaysFor(def, building.cells.length);
    expect(total).toBeGreaterThanOrEqual(BUILDING_RULES.minDays);
    expect(total).toBeLessThanOrEqual(BUILDING_RULES.maxDays);
    expect(building.daysLeft).toBeCloseTo(total, 5);
    expect(building.state).toBe('constructing');

    // A paused clock passes 0 days: nothing moves.
    growCity(world, 0, { day: 2, mode: 'sandbox', demand: NO_DEMAND });
    expect(building.daysLeft).toBeCloseTo(total, 5);
    expect(building.state).toBe('constructing');

    growCity(world, total / 2, { day: 3, mode: 'sandbox', demand: NO_DEMAND });
    expect(building.state).toBe('constructing');
    expect(building.daysLeft).toBeCloseTo(total / 2, 5);

    const events = growCity(world, total, { day: 4, mode: 'sandbox', demand: NO_DEMAND });
    expect(events.completed).toContain(building);
    expect(building.state).toBe('built');
    expect(building.level).toBe(1);
    expect(building.daysLeft).toBe(0);
  });

  it('moves residents in over one day and only then counts them in the city', () => {
    const world = grownWorld();
    const building = world.buildings[0];
    const capacity = building.capacity;
    expect(capacity).toBeGreaterThan(0);

    growCity(world, 5, { day: 6, mode: 'sandbox', demand: NO_DEMAND });
    expect(building.state).toBe('built');
    expect(building.residents).toBe(0);
    expect(world.population).toBe(0);

    const residentsBefore = world.population;
    growCity(world, BUILDING_RULES.moveInDays, { day: 7, mode: 'sandbox', demand: NO_DEMAND });
    expect(building.residents).toBe(capacity);
    expect(building.jobs).toBe(0);
    // Every home on the block moves in together; this one is included in the city total.
    expect(world.population - residentsBefore).toBeGreaterThanOrEqual(capacity);
  });

  it('moves people in during the move-in day, not all at the end', () => {
    const world = grownWorld();
    const building = world.buildings[0];
    growCity(world, 5, { day: 6, mode: 'sandbox', demand: NO_DEMAND });
    expect(building.state).toBe('built');
    // Half of the move-in day: about half the people, counted in the city as they arrive.
    growCity(world, BUILDING_RULES.moveInDays / 2, { day: 7, mode: 'sandbox', demand: NO_DEMAND });
    expect(building.residents).toBeGreaterThan(0);
    expect(building.residents).toBeLessThan(building.capacity);
    expect(world.population).toBeGreaterThan(0);
    // The rest of the day: everyone is in.
    growCity(world, BUILDING_RULES.moveInDays, { day: 8, mode: 'sandbox', demand: NO_DEMAND });
    expect(building.residents).toBe(building.capacity);
  });

  it('occupies its cells so nothing else can be put there, and a built lot never decays', () => {
    const world = grownWorld();
    const building = world.buildings[0];
    for (const cell of building.cells) {
      expect(world.occupantAt(cell.x, cell.z)?.kind).toBe('building');
      expect(world.occupantAt(cell.x, cell.z)?.id).toBe(building.id);
    }
    const ages = {};
    expect(ageLots(world, ages, LOT_RULES.decayDays * 4)).toEqual([]);
  });

  it('marks a building wrong-zone when another type is painted over it, and clears it again', () => {
    const world = grownWorld();
    const building = world.buildings[0];
    expect(buildingWrongZone(world, building)).toBe(false);

    paint(world, building.x0, building.z0, building.x1, building.z1, zoneValue('shops', 'low'));
    expect(buildingWrongZone(world, building)).toBe(true);
    // It keeps running while it is marked: still there, still holding its people.
    expect(world.buildings).toContain(building);
    expect(building.capacity).toBeGreaterThan(0);

    paint(world, building.x0, building.z0, building.x1, building.z1, zoneValue('homes', 'low'));
    expect(buildingWrongZone(world, building)).toBe(false);
  });

  it('clears a grown building with a bulldoze that pays nothing back', () => {
    const world = grownWorld();
    growCity(world, 5, { day: 6, mode: 'sandbox', demand: NO_DEMAND });
    growCity(world, BUILDING_RULES.moveInDays, { day: 7, mode: 'sandbox', demand: NO_DEMAND });
    const building = world.buildings[0];
    const population = world.population;
    expect(population).toBeGreaterThan(0);

    const before = world.buildings.length;
    const command = bulldozeBuildingCommand(world, building);
    expect(command.moneyDelta).toBe(0);
    const bus = new CommandBus();
    bus.execute(command);
    expect(world.buildings).toHaveLength(before - 1);
    expect(world.population).toBe(population - building.capacity);
    for (const cell of building.cells) {
      expect(world.occupantAt(cell.x, cell.z)).toBeUndefined();
    }
    // The zone stays: the empty lot can grow again.
    expect(world.zoneValueAt(building.cells[0].x, building.cells[0].z)).toBe(zoneValue('homes', 'low'));

    bus.undo();
    expect(world.buildings).toHaveLength(before);
    expect(world.population).toBe(population);
    expect(world.occupantAt(building.cells[0].x, building.cells[0].z)?.id).toBe(building.id);
  });

  it('keeps a finished building and a half-built one through a save and reload', () => {
    const world = grownWorld();
    // Let the first one finish, leave the rest under construction.
    const finished = world.buildings[0];
    growCity(world, 5, { day: 6, mode: 'sandbox', demand: NO_DEMAND });
    growCity(world, BUILDING_RULES.moveInDays, { day: 7, mode: 'sandbox', demand: NO_DEMAND });
    expect(finished.state).toBe('built');
    // A second block starts the next day, so one building is still under construction.
    paint(world, 17, 10, 19, 12, zoneValue('shops', 'low'));
    growCity(world, 1, { day: 8, mode: 'sandbox', demand: ALL_DEMAND });
    const halfBuilt = world.buildings.find((building) => building.state === 'constructing')!;
    expect(halfBuilt).toBeDefined();

    const save = { ...createSave(), saveVersion: 4, buildings: buildingsToSave(world) };
    expect(buildingsToSave(world).some((item) => item.state === 'constructing')).toBe(true);
    const loaded = parseSave(serializeSave(save as never));
    expect(loaded.saveVersion).toBe(CURRENT_SAVE_VERSION);

    const fresh = streetWorld();
    applySavedBuildings(fresh, loaded.buildings as never);
    const reloaded = buildingById(fresh, finished.id)!;
    expect(reloaded.state).toBe('built');
    expect(reloaded.residents).toBe(finished.residents);
    expect(reloaded.level).toBe(finished.level);
    expect(reloaded.typeId).toBe(finished.typeId);
    // Version 6: a grown building says so, and a grown lot faces its road.
    expect(reloaded.placedBy).toBe('growth');
    expect(reloaded.cardId).toBeNull();
    expect(reloaded.front).toBe(finished.front);
    expect(reloaded.densityId).toBe(finished.densityId);
    expect(reloaded.x0).toBe(finished.x0);
    expect(fresh.occupantAt(reloaded.cells[0].x, reloaded.cells[0].z)?.id).toBe(reloaded.id);
    const reloadedHalf = buildingById(fresh, halfBuilt.id)!;
    expect(reloadedHalf.state).toBe('constructing');
    expect(reloadedHalf.daysLeft).toBeCloseTo(halfBuilt.daysLeft, 5);
    expect(fresh.population).toBe(world.population);
  });

  it('reads the numbers from the data file and keeps every demand in 0–100', () => {
    const world = grownWorld();
    const demand = demandFor(world, 'classic');
    for (const value of Object.values(demand)) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(100);
    }
    // Homes want people when there are more jobs than residents; a full city stops asking.
    expect(demand.homes).toBeGreaterThan(0);
    // Phase 4 turns the utilities on — but they block **use**, never building (owner 2026-11-17).
    expect(BUILDING_RULES.requiresUtilities).toBe(true);
    expect(BUILDING_RULES.maxDays).toBeGreaterThan(BUILDING_RULES.minDays);
  });
});

describe('homes appear a few at a time (owner request 2026-12-28)', () => {
  /** A long street with homes on both sides. */
  function longStreet() {
    const world = flatWorld({ size: 64 });
    world.meta.seed = 7;
    for (let x = 4; x <= 59; x += 1) world.addRoadCell(x, 20);
    paint(world, 4, 21, 59, 24, zoneValue('homes', 'low'));
    paint(world, 4, 16, 59, 19, zoneValue('homes', 'low'));
    return world;
  }
  const waiting = (world: ReturnType<typeof longStreet>) =>
    lotsOf(world).filter((lot) => lotReadyToGrow(world, lot, ALL_DEMAND)).length;
  const TICK = 1 / 144;

  it('starts one plot at once and the rest over the following days', () => {
    const world = longStreet();
    const total = waiting(world);
    expect(total).toBeGreaterThan(20);
    const step = (days: number, day = 2) => growCity(world, days, { day, mode: 'sandbox', demand: ALL_DEMAND }).started.length;
    expect(step(TICK)).toBe(1);
    // Not one tick starts a crowd, and part-starts carry over from tick to tick.
    let started = 1;
    let most = 0;
    for (let tick = 0; tick < 72; tick += 1) {
      const now = step(TICK);
      most = Math.max(most, now);
      started += now;
    }
    expect(most).toBe(1);
    expect(started).toBeGreaterThan(3);
    expect(started).toBeLessThan(total);
    for (let tick = 0; tick < 144 * 10; tick += 1) started += step(TICK, 3);
    expect(started).toBe(total);
    expect(waiting(world)).toBe(0);
  });

  it('goes faster with more demand and more waiting plots, and never stops while there is demand', () => {
    expect(startsPerDay(20, 100)).toBeGreaterThan(startsPerDay(20, 10));
    expect(startsPerDay(100, 50)).toBeGreaterThan(startsPerDay(10, 50));
    expect(startsPerDay(1, 1)).toBeGreaterThan(1);
  });

  it('starts nothing while paused or without demand, and does not save up starts', () => {
    const world = longStreet();
    expect(growCity(world, 0, { day: 2, mode: 'sandbox', demand: ALL_DEMAND }).started).toHaveLength(0);
    expect(growCity(world, 30, { day: 2, mode: 'classic', demand: NO_DEMAND }).started).toHaveLength(0);
    expect(growCity(world, TICK, { day: 3, mode: 'sandbox', demand: ALL_DEMAND }).started).toHaveLength(1);
  });

  it('builds beside the street before the row behind it', () => {
    const world = longStreet();
    const back = (z0: number, z1: number) => (z0 > 20 ? z0 - 21 : 19 - z1);
    const first = growCity(world, TICK * 40, { day: 2, mode: 'sandbox', demand: ALL_DEMAND }).started;
    expect(first.length).toBeGreaterThan(1);
    expect(first.every((building) => back(building.z0, building.z1) === 0)).toBe(true);
  });

  it('paces each zone type on its own', () => {
    const world = longStreet();
    paint(world, 40, 21, 59, 24, 0);
    paint(world, 40, 21, 59, 24, zoneValue('shops', 'low'));
    const started = growCity(world, TICK, { day: 2, mode: 'sandbox', demand: ALL_DEMAND }).started;
    expect(new Set(started.map((building) => building.typeId)).size).toBe(started.length);
    expect(started.length).toBe(new Set(lotsOf(world).map((lot) => lot.typeId)).size);
  });
});

describe('a home saved with its front to a corner (2026-12-28)', () => {
  it('turns to its own street when the city loads, and a placed one keeps its side', () => {
    const world = grownWorld();
    const saved = buildingsToSave(world).map((item, index) => ({ ...item, front: 'E' as const, placedBy: index === 0 ? ('player' as const) : item.placedBy }));
    applySavedBuildings(world, saved);
    expect(world.buildings.length).toBeGreaterThan(1);
    expect(world.buildings[0].front).toBe('E');
    expect(world.buildings.slice(1).every((building) => building.front === 'N')).toBe(true);
  });
});
