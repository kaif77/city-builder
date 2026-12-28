import { beforeEach, describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { resetTrafficCache } from './traffic';
import { setTourismEnabled, tourismOf } from './tourism';
import { TOUR_BUS_RULES, tourRoute } from './tourBuses';
import { TOUR_LINE, createVehicleSim, stepVehicles, vehicleTotals, type Vehicle } from './vehicles';
import type { TerrainWorld } from './world';

/**
 * The decorative tour buses (`tourism.md` §6): a few buses on the vehicle stream that circle the
 * road cells beside the landmarks. They are pictures only — no visitor number and no save field
 * depends on them — but every rule the player can see is pinned here.
 */

function street(world: TerrainWorld, fromX: number, toX: number, z: number): void {
  for (let x = fromX; x <= toX; x += 1) world.addRoadCell(x, z);
}

/** A landmark record as the placement command writes one. */
function landmark(world: TerrainWorld, id: string, x: number, z: number, w = 1, d = 1): void {
  world.landmarks.push({ id, cardId: 'monument', x0: x, z0: z, x1: x + w - 1, z1: z + d - 1, builtDay: 1, paid: 0 });
  world.touchLandmarks();
}

/** A street with the city's homes and shops, and nothing else (the base for every case). */
function city(): TerrainWorld {
  const world = flatWorld({ size: 40 });
  street(world, 2, 34, 6);
  return world;
}

function tourBuses(sim: ReturnType<typeof createVehicleSim>): Vehicle[] {
  return sim.vehicles.filter((vehicle) => vehicle.lineId === TOUR_LINE);
}

/** Does the loop pass a road cell beside this landmark's footprint? */
function touches(path: number[], record: { x0: number; z0: number; x1: number; z1: number }, world: TerrainWorld): boolean {
  return path.some((cell) => {
    const at = world.cellFromIndex(cell);
    return at.x >= record.x0 - 1 && at.x <= record.x1 + 1 && at.z >= record.z0 - 1 && at.z <= record.z1 + 1;
  });
}

beforeEach(() => {
  resetTrafficCache();
});

describe('tour buses (tourism.md §6)', () => {
  it('a city with no landmark has no tour bus', () => {
    const world = city();
    expect(tourRoute(world)).toBeNull();
    const sim = createVehicleSim(2);
    stepVehicles(sim, world, 0.1, { cap: 12 });
    expect(tourBuses(sim)).toHaveLength(0);
  });

  it('one landmark beside a street gets one bus that circles through it', () => {
    const world = city();
    const record = { x0: 8, z0: 5, x1: 8, z1: 5 };
    landmark(world, 'l1', record.x0, record.z0);

    const route = tourRoute(world);
    expect(route).not.toBeNull();
    expect(route!.count).toBe(1);
    // A closed loop: a bus wraps from the last cell to the first without a jump.
    expect(route!.path[0]).toBe(route!.path[route!.path.length - 1]);
    expect(touches(route!.path, record, world)).toBe(true);

    const sim = createVehicleSim(3);
    stepVehicles(sim, world, 0.1, { cap: 12 });
    expect(tourBuses(sim)).toHaveLength(1);
    expect(vehicleTotals(sim).buses).toBe(1);
  });

  it('two landmarks get two buses on one loop that visits both', () => {
    const world = city();
    const first = { x0: 6, z0: 5, x1: 6, z1: 5 };
    const second = { x0: 22, z0: 5, x1: 22, z1: 5 };
    landmark(world, 'l1', first.x0, first.z0);
    landmark(world, 'l2', second.x0, second.z0);

    const route = tourRoute(world);
    expect(route!.count).toBe(2);
    expect(touches(route!.path, first, world)).toBe(true);
    expect(touches(route!.path, second, world)).toBe(true);

    const sim = createVehicleSim(4);
    stepVehicles(sim, world, 0.1, { cap: 12 });
    expect(tourBuses(sim)).toHaveLength(2);
    // They share the loop, spaced apart, so the two pictures are not on top of each other.
    const [a, b] = tourBuses(sim);
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(20);
  });

  it('never more than the data allows, however many landmarks the city has', () => {
    const world = city();
    for (let index = 0; index < 5; index += 1) landmark(world, `l${index}`, 5 + index * 5, 5);
    const route = tourRoute(world);
    expect(route!.count).toBe(TOUR_BUS_RULES.max);
    expect(route!.path.length).toBeLessThanOrEqual(TOUR_BUS_RULES.loopCells);
    const sim = createVehicleSim(5);
    stepVehicles(sim, world, 0.1, { cap: 12 });
    expect(tourBuses(sim)).toHaveLength(TOUR_BUS_RULES.max);
  });

  it('a landmark with no road beside it is not visited', () => {
    const world = city();
    const stranded = { x0: 6, z0: 20, x1: 6, z1: 20 };
    landmark(world, 'l1', stranded.x0, stranded.z0);
    // The only landmark has no road: there is nowhere to drive, so no bus at all.
    expect(tourRoute(world)).toBeNull();

    const beside = { x0: 22, z0: 5, x1: 22, z1: 5 };
    landmark(world, 'l2', beside.x0, beside.z0);
    const route = tourRoute(world);
    expect(route).not.toBeNull();
    expect(touches(route!.path, beside, world)).toBe(true);
    expect(touches(route!.path, stranded, world)).toBe(false);
  });

  it('the module switch takes the buses off the road and brings them back', () => {
    const world = city();
    landmark(world, 'l1', 8, 5);
    const sim = createVehicleSim(6);
    stepVehicles(sim, world, 0.1, { cap: 12 });
    expect(tourBuses(sim)).toHaveLength(1);

    setTourismEnabled(world, false);
    expect(tourismOf(world).enabled).toBe(false);
    expect(tourRoute(world)).toBeNull();
    stepVehicles(sim, world, 0.1, { cap: 12 });
    expect(tourBuses(sim)).toHaveLength(0);

    setTourismEnabled(world, true);
    stepVehicles(sim, world, 0.1, { cap: 12 });
    expect(tourBuses(sim)).toHaveLength(1);
  });

  it('the car cap never trims a tour bus', () => {
    const world = city();
    landmark(world, 'l1', 8, 5);
    const sim = createVehicleSim(7);
    // Cap 0 asks for no cars at all; the decorative buses still circle.
    for (let frame = 0; frame < 20; frame += 1) stepVehicles(sim, world, 0.25, { cap: 0 });
    expect(tourBuses(sim)).toHaveLength(1);
    expect(tourBuses(sim)[0].arrived).toBe(false);
  });

  it('a tour bus keeps circling for ever instead of parking', () => {
    const world = city();
    const record = { x0: 8, z0: 5, x1: 8, z1: 5 };
    landmark(world, 'l1', record.x0, record.z0);
    const sim = createVehicleSim(8);
    stepVehicles(sim, world, 0.1, { cap: 8 });
    const bus = tourBuses(sim)[0];
    const id = bus.id;
    const circle = bus.loop!.length;
    const startAt = bus.driven;
    for (let frame = 0; frame < 400; frame += 1) {
      stepVehicles(sim, world, 0.1, { cap: 8 });
      expect(bus.arrived).toBe(false);
      expect(bus.leaving).toBeNull();
    }
    const still = tourBuses(sim);
    expect(still).toHaveLength(1);
    expect(still[0].id).toBe(id);
    expect(still[0].loop).toHaveLength(circle);
    expect(still[0].driven).toBeGreaterThan(startAt + 100);
    expect(touches(still[0].loop!.flatMap((link) => link.cells), record, world)).toBe(true);
  });

  it('building a landmark brings a bus to a city that is already running', () => {
    const world = city();
    const sim = createVehicleSim(9);
    stepVehicles(sim, world, 0.1, { cap: 10 });
    expect(tourBuses(sim)).toHaveLength(0);
    landmark(world, 'l1', 8, 5);
    stepVehicles(sim, world, 0.1, { cap: 10 });
    expect(tourBuses(sim)).toHaveLength(1);
    // The car traffic the city already had is untouched.
    expect(sim.vehicles.some((vehicle) => vehicle.lineId === null)).toBe(true);
  });
});
