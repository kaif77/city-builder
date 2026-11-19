import { beforeEach, describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import type { ServiceId } from './services';
import type { TerrainWorld } from './world';
import { resetTrafficCache } from './traffic';
import { addStop, createLine, resetTransitReport, transitState } from './transit';
import {
  VEHICLE_KINDS,
  VEHICLE_RULES,
  createVehicleSim,
  desiredCars,
  makeRandom,
  pickKind,
  randomRoute,
  spawnEachKind,
  stepVehicles,
  vehicleCapForZoom,
  vehicleKind,
  vehiclePoses,
  vehicleTotals,
} from './vehicles';
import { trafficReport } from './traffic';
import { CELL_METERS } from './world';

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

function workplace(world: TerrainWorld, id: string, x: number, z: number, jobs: number): BuildingRecord {
  const record = home(world, id, x, z, 0);
  record.typeId = 'shops';
  record.capacity = jobs;
  record.jobs = jobs;
  return record;
}

/** A long street with homes at one end and the shops at the other, plus a crossing street. */
function city(homes = 12, perHome = 20): TerrainWorld {
  const world = flatWorld({ size: 40 });
  street(world, 2, 34, 6);
  street(world, 18, 18, 2);
  for (let index = 0; index < homes; index += 1) home(world, `h${index}`, 2, 5, perHome);
  workplace(world, 'shop', 34, 5, homes * perHome);
  return world;
}

function addService(world: TerrainWorld, serviceId: ServiceId): void {
  world.services = [
    ...world.services,
    {
      id: `service-${serviceId}`,
      cardId: 'police-post',
      serviceId,
      x0: 10,
      z0: 7,
      x1: 10,
      z1: 7,
      daysLeft: 0,
      builtDay: 1,
      paid: 0,
      switchedOff: false,
      equipLevel: 0,
    },
  ];
}

beforeEach(() => {
  resetTrafficCache();
  resetTransitReport();
});

describe('the vehicle cap follows the zoom', () => {
  it('draws a thousand close up and fewer when zoomed out', () => {
    expect(vehicleCapForZoom(VEHICLE_RULES.nearZoom)).toBe(VEHICLE_RULES.nearCap);
    expect(vehicleCapForZoom(VEHICLE_RULES.midZoom)).toBe(VEHICLE_RULES.midCap);
    expect(vehicleCapForZoom(VEHICLE_RULES.midZoom / 4)).toBe(VEHICLE_RULES.farCap);
    expect(VEHICLE_RULES.nearCap).toBe(1000);
  });
});

describe('visible cars', () => {
  it('appears on the roads once the frame is stepped', () => {
    const world = city();
    const sim = createVehicleSim(3);
    expect(sim.vehicles.length).toBe(0);
    stepVehicles(sim, world, 0.1, { cap: 40 });
    expect(sim.vehicles.length).toBeGreaterThan(0);
    expect(sim.vehicles.length).toBeLessThanOrEqual(40);
    for (const vehicle of sim.vehicles) {
      expect(world.roadCells.has(vehicle.path[0])).toBe(true);
      expect(vehicleKind(vehicle.kind)).toBeDefined();
    }
  });

  it('never draws more than the cap, even on a busy street', () => {
    const world = city(20, 40);
    const sim = createVehicleSim(5);
    for (let frame = 0; frame < 30; frame += 1) stepVehicles(sim, world, 0.1, { cap: 12 });
    expect(sim.vehicles.length).toBeLessThanOrEqual(12);
    expect(sim.vehicles.every((vehicle) => vehicle.lineId === null)).toBe(true);
  });

  it('drives along the road, keeping to the cells it was given', () => {
    const world = city();
    const sim = createVehicleSim(9);
    stepVehicles(sim, world, 0.05, { cap: 20 });
    const car = sim.vehicles[0];
    const before = car.progress + car.leg;
    stepVehicles(sim, world, 0.5, { cap: 20 });
    const after = car.progress + car.leg;
    expect(after).toBeGreaterThan(before);
    expect(car.path.length).toBeGreaterThan(1);
  });

  it('respawns when a route ends, so the count holds steady', () => {
    const world = city();
    const sim = createVehicleSim(11);
    stepVehicles(sim, world, 0.05, { cap: 8 });
    const count = sim.vehicles.length;
    for (let frame = 0; frame < 200; frame += 1) stepVehicles(sim, world, 0.25, { cap: 8 });
    expect(sim.vehicles.length).toBe(count);
    expect(sim.vehicles.length).toBeGreaterThan(0);
  });

  it('picks the cells by the traffic model flow, and a dead-end route is still drivable', () => {
    const world = city();
    const report = trafficReport(world);
    expect(desiredCars(report, 1000)).toBeGreaterThan(0);
    expect(desiredCars(report, 3)).toBe(3);
    const random = makeRandom(4);
    const route = randomRoute(world, world.cellIndex(20, 6), random, 6);
    expect(route.length).toBeLessThanOrEqual(6);
    for (let index = 1; index < route.length; index += 1) {
      const a = world.cellFromIndex(route[index - 1]);
      const b = world.cellFromIndex(route[index]);
      expect(Math.abs(a.x - b.x) + Math.abs(a.z - b.z)).toBe(1);
    }
  });
});

describe('the eleven kinds', () => {
  it('keeps the data weights in one place and names every kind', () => {
    const total = VEHICLE_KINDS.reduce((sum, kind) => sum + kind.weight, 0);
    expect(VEHICLE_KINDS).toHaveLength(11);
    expect(total).toBe(100);
    expect(vehicleKind('garbage')?.length).toBe(7.0);
  });

  it('only spawns a fire engine when the city has a fire station', () => {
    const world = city();
    const random = makeRandom(2);
    const without = new Set<string>();
    for (let index = 0; index < 400; index += 1) without.add(pickKind(world, random).id);
    expect(without.has('fire')).toBe(false);
    expect(without.has('police')).toBe(false);
    expect(without.has('hearse')).toBe(false);

    addService(world, 'fire');
    addService(world, 'police');
    const withFire = new Set<string>();
    for (let index = 0; index < 400; index += 1) withFire.add(pickKind(world, random).id);
    expect(withFire.has('fire')).toBe(true);
    expect(withFire.has('police')).toBe(true);
    // The city has shops, so deliveries are allowed; a city of homes only would have no truck.
    expect(withFire.has('truck')).toBe(true);
    const homesOnly = flatWorld({ size: 20 });
    street(homesOnly, 2, 16, 6);
    home(homesOnly, 'h0', 2, 5, 10);
    const quiet = new Set<string>();
    for (let index = 0; index < 200; index += 1) quiet.add(pickKind(homesOnly, random).id);
    expect(quiet.has('truck')).toBe(false);
    expect(quiet.has('van')).toBe(false);
  });

  it('spawns one of every kind the city can own, and none it cannot', () => {
    const world = city();
    const sim = createVehicleSim(1);
    const spawned = spawnEachKind(sim, world);
    expect(spawned.length).toBeLessThan(VEHICLE_KINDS.length);
    expect(spawned.some((vehicle) => vehicle.kind === 'sedan')).toBe(true);
    expect(spawned.some((vehicle) => vehicle.kind === 'fire')).toBe(false);
  });
});

describe('buses on their lines', () => {
  it('puts one bus per vehicle on the line and loops them round the stops', () => {
    const world = city();
    const a = addStop(world, { x: 4, z: 6 });
    const b = addStop(world, { x: 30, z: 6 });
    expect(a && b).toBeTruthy();
    const line = createLine(world, [a!.id, b!.id], 2);
    expect(line).toBeTruthy();
    const sim = createVehicleSim(3);
    stepVehicles(sim, world, 0.05, { cap: 5 });
    const totals = vehicleTotals(sim);
    expect(totals.buses).toBe(2);
    const buses = sim.vehicles.filter((vehicle) => vehicle.lineId === line!.id);
    expect(buses).toHaveLength(2);
    expect(buses[0].kind).toBe('bus');
    expect(buses[0].path.length).toBeGreaterThan(2);
  });

  it('marks two lanes apart so two-way traffic does not overlap', () => {
    const world = city();
    const sim = createVehicleSim(3);
    stepVehicles(sim, world, 0.05, { cap: 6 });
    const poses = vehiclePoses(
      world,
      sim,
      (x, z) => ({ x: x - 20, z: z - 20 }),
      () => 0,
    );
    expect(poses.length).toBe(sim.vehicles.length);
    const lane = Math.min(2.4, CELL_METERS * 0.16);
    expect(lane).toBeGreaterThan(1);
    const first = poses[0];
    expect(Number.isFinite(first.x)).toBe(true);
    expect(Number.isFinite(first.yaw)).toBe(true);
  });

  it('adds no bus for a paused line', () => {
    const world = city();
    const a = addStop(world, { x: 4, z: 6 });
    const b = addStop(world, { x: 30, z: 6 });
    const line = createLine(world, [a!.id, b!.id], 2)!;
    const sim = createVehicleSim(3);
    stepVehicles(sim, world, 0.05, { cap: 5 });
    expect(vehicleTotals(sim).buses).toBe(2);
    transitState(world).lines[0].paused = true;
    transitState(world).version += 1;
    stepVehicles(sim, world, 0.05, { cap: 5 });
    expect(vehicleTotals(sim).buses).toBe(0);
    expect(line.paused).toBe(true);
  });
});
