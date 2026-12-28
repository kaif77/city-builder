import { beforeEach, describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import {
  BUS_RULES,
  addStop,
  createLine,
  deleteLine,
  headwayMinutes,
  lineReport,
  lineRoundTripMinutes,
  lineWarnings,
  planLine,
  planStop,
  removeStop,
  resetTransitReport,
  setLineFare,
  setLinePaused,
  setLineVehicles,
  transitReport,
  transitState,
} from './transit';
import type { TerrainWorld } from './world';

function street(world: TerrainWorld, fromX: number, toX: number, z: number): void {
  for (let x = fromX; x <= toX; x += 1) world.addRoadCell(x, z);
}

function home(world: TerrainWorld, id: string, x: number, z: number, residents: number): BuildingRecord {
  const record: BuildingRecord = {
    id,
    typeId: 'homes',
    densityId: 'low',
    nameKey: 'building.name.homes',
    form: 'house',
    zoneValue: 0,
    x0: x,
    z0: z,
    x1: x,
    z1: z,
    cells: [{ x, z }],
    floors: 1,
    level: 1,
    state: 'built',
    builtDay: 1,
    daysLeft: 0,
    moveInLeft: 0,
    capacity: residents,
    residents,
    jobs: 0,
    placedBy: 'growth',
    cardId: null,
    variant: 0,
    front: 'N',
    paid: 0,
    placedDay: 1,
    noSewageDays: 0,
  };
  world.buildings = [...world.buildings, record];
  world.population += residents;
  return record;
}

/** A world big enough for the bus unlock, with a street from x=2 to x=34 at z=6. */
function city(residents = 2000): TerrainWorld {
  const world = flatWorld({ size: 40 });
  street(world, 2, 34, 6);
  home(world, 'h1', 3, 5, residents);
  return world;
}

beforeEach(() => {
  resetTransitReport();
});

describe('placing a bus stop (public-transport.md §3, answer 10a)', () => {
  it('needs a road under it', () => {
    const world = city();
    expect(planStop(world, { x: 20, z: 20 }).reasonKey).toBe('msg.transit.needsRoad');
  });

  it('refuses a tile off the map and a second stop on the same cell', () => {
    const world = city();
    expect(planStop(world, null).reasonKey).toBe('msg.place.offMap');
    addStop(world, { x: 10, z: 6 });
    expect(planStop(world, { x: 10, z: 6 }).reasonKey).toBe('msg.transit.stopHere');
  });

  it('is locked until the bus unlock population', () => {
    const world = flatWorld({ size: 40 });
    street(world, 2, 10, 6);
    expect(planStop(world, { x: 5, z: 6 }, { residents: 900 }).reasonKey).toBe('msg.lock.population');
    expect(planStop(world, { x: 5, z: 6 }, { residents: 1000 }).allowed).toBe(true);
  });

  it('refuses when the city cannot pay, and is free in Sandbox', () => {
    const world = city();
    expect(planStop(world, { x: 5, z: 6 }, { money: 10 }).reasonKey).toBe('msg.place.money');
    expect(planStop(world, { x: 5, z: 6 }, { money: 10, mode: 'sandbox' }).allowed).toBe(true);
  });

  it('charges the approved price', () => {
    expect(planStop(city(), { x: 5, z: 6 }).cost).toBe(350);
    expect(BUS_RULES.stopCost).toBe(350);
  });

  it('puts the stop on the cell centre and numbers it', () => {
    const world = city();
    const stop = addStop(world, { x: 10, z: 6 }, 4)!;
    expect(stop.id).toBe('stop-1');
    expect(stop.cell).toBe(world.cellIndex(10, 6));
    expect(stop.builtDay).toBe(4);
    expect(stop.x).toBe(10 * world.cellMeters + world.cellMeters / 2);
  });
});

describe('a line (public-transport.md §2, §20)', () => {
  it('needs at least two stops', () => {
    const world = city();
    addStop(world, { x: 4, z: 6 });
    expect(planLine(world, transitState(world).stops.map((stop) => stop.id)).reasonKey).toBe(
      'msg.transit.twoStops',
    );
    addStop(world, { x: 30, z: 6 });
    expect(planLine(world, transitState(world).stops.map((stop) => stop.id)).allowed).toBe(true);
  });

  it('starts with two buses, the default fare and a colour of its own', () => {
    const world = city();
    const a = addStop(world, { x: 4, z: 6 })!;
    const b = addStop(world, { x: 30, z: 6 })!;
    const one = createLine(world, [a.id, b.id])!;
    const c = addStop(world, { x: 12, z: 6 })!;
    const two = createLine(world, [a.id, c.id, b.id])!;
    expect(one.vehicles).toBe(2);
    expect(one.fare).toBe(BUS_RULES.defaultFare);
    expect(one.color).not.toBe(two.color);
  });

  it('measures the round trip and the headway from its buses', () => {
    const world = city();
    const a = addStop(world, { x: 4, z: 6 })!;
    const b = addStop(world, { x: 30, z: 6 })!;
    const line = createLine(world, [a.id, b.id])!;
    const roundTrip = lineRoundTripMinutes(world, line)!;
    // 27 street cells from x=4 to x=30 and back at a minute each, plus a dwell at both stops.
    expect(roundTrip).toBeCloseTo(55, 0);
    expect(headwayMinutes(roundTrip, 2)).toBe(Math.max(1, Math.round(roundTrip / 2)));
  });

  it('shows "every 12 min" for a 70-minute loop with six buses (§17)', () => {
    expect(headwayMinutes(70, 6)).toBe(12);
  });

  it('earns fares and pays for its buses and stops', () => {
    const world = city();
    const a = addStop(world, { x: 4, z: 6 })!;
    const b = addStop(world, { x: 30, z: 6 })!;
    const line = createLine(world, [a.id, b.id])!;
    resetTransitReport();
    const report = lineReport(world, line);
    expect(report.status).toBe('active');
    expect(report.riders).toBeGreaterThan(0);
    expect(report.fares).toBe(report.riders * line.fare);
    expect(report.cost).toBe(2 * BUS_RULES.vehicleCostPerDay + 2 * BUS_RULES.stopUpkeep);
  });

  it('carries 30 % more people for nothing once the city makes transit free (policies.md §19)', () => {
    const world = city();
    const a = addStop(world, { x: 4, z: 6 })!;
    const b = addStop(world, { x: 30, z: 6 })!;
    const line = createLine(world, [a.id, b.id])!;
    line.vehicles = 10;
    resetTransitReport();
    const paid = transitReport(world).riders;
    world.economy.policies.city = ['freeTransit'];
    const free = transitReport(world);
    expect(free.riders).toBe(Math.round(paid * 1.3));
    expect(free.fares).toBe(0);
  });

  it('loses riders when the fare goes up (§17)', () => {
    const world = city();
    const a = addStop(world, { x: 4, z: 6 })!;
    const b = addStop(world, { x: 30, z: 6 })!;
    const line = createLine(world, [a.id, b.id])!;
    resetTransitReport();
    const before = lineReport(world, line).riders;
    setLineFare(world, line.id, Math.round(line.fare * 1.5));
    resetTransitReport();
    const after = lineReport(world, line).riders;
    expect(after).toBeLessThan(before);
  });

  it('stops carrying anyone and losing money when paused (§17)', () => {
    const world = city();
    const a = addStop(world, { x: 4, z: 6 })!;
    const b = addStop(world, { x: 30, z: 6 })!;
    const line = createLine(world, [a.id, b.id])!;
    setLinePaused(world, line.id, true);
    resetTransitReport();
    const report = lineReport(world, line);
    expect(report.status).toBe('paused');
    expect(report.riders).toBe(0);
    expect(transitReport(world).riders).toBe(0);
  });

  it('counts more riders when buses are added (§17)', () => {
    const world = city();
    const a = addStop(world, { x: 4, z: 6 })!;
    const b = addStop(world, { x: 30, z: 6 })!;
    const line = createLine(world, [a.id, b.id])!;
    resetTransitReport();
    const before = lineReport(world, line);
    setLineVehicles(world, line.id, 12);
    resetTransitReport();
    const after = lineReport(world, line);
    expect(after.headway).toBeLessThan(before.headway);
    expect(after.capacity).toBeGreaterThan(before.capacity);
  });

  it('warns "a stop is gone" and stops running when a stop is bulldozed (§17)', () => {
    const world = city();
    const a = addStop(world, { x: 4, z: 6 })!;
    const b = addStop(world, { x: 30, z: 6 })!;
    const line = createLine(world, [a.id, b.id])!;
    world.roadCells.delete(world.cellIndex(30, 6));
    resetTransitReport();
    expect(lineWarnings(world, line)).toContain('msg.transit.stopGone');
    expect(lineReport(world, line).status).toBe('suspended');
    removeStop(world, b.id);
    // With fewer than two stops the line is a draft, and nothing stays on the map by accident.
    expect(lineWarnings(world, line)).toContain('msg.transit.twoStops');
  });

  it('can be deleted', () => {
    const world = city();
    const a = addStop(world, { x: 4, z: 6 })!;
    const b = addStop(world, { x: 30, z: 6 })!;
    const line = createLine(world, [a.id, b.id])!;
    expect(deleteLine(world, line.id)?.id).toBe(line.id);
    expect(transitState(world).lines).toHaveLength(0);
  });

  it('needs a road for the buses to drive between its stops', () => {
    const world = city();
    const a = addStop(world, { x: 4, z: 6 })!;
    const b = addStop(world, { x: 30, z: 6 })!;
    world.addRoadCell(20, 20);
    const c = addStop(world, { x: 20, z: 20 })!;
    const line = createLine(world, [a.id, c.id])!;
    expect(lineWarnings(world, line)).toContain('msg.transit.noRoute');
    expect(b.id).toBe('stop-2');
  });
});

describe('the city-wide transit picture (public-transport.md §2)', () => {
  it('covers the homes near a stop and shares its riders with the traffic model', () => {
    const world = city();
    addStop(world, { x: 4, z: 6 });
    addStop(world, { x: 30, z: 6 });
    const line = createLine(world, transitState(world).stops.map((stop) => stop.id))!;
    resetTransitReport();
    const report = transitReport(world);
    expect(report.stops).toBe(2);
    expect(report.coverage).toBeGreaterThan(0);
    expect(report.riders).toBeGreaterThan(0);
    expect(report.share).toBeGreaterThan(0);
    expect(report.share).toBeLessThanOrEqual(0.5);
    expect(report.lines[0].id).toBe(line.id);
  });

  it('is empty when the city has no line', () => {
    const report = transitReport(city());
    expect(report.lines).toHaveLength(0);
    expect(report.riders).toBe(0);
  });
});
