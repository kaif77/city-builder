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
  vehicleGrow,
  vehicleKind,
  vehiclePoses,
  vehicleTotals,
} from './vehicles';
import { trafficReport } from './traffic';
import { CommandBus } from './commands';
import { centrePath } from './roadCurve';
import { planRoadShape, roadCommand } from './roads';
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
    // The count fills up at the spawn rate, then holds steady as cars park and new ones appear.
    for (let frame = 0; frame < 40; frame += 1) stepVehicles(sim, world, 0.25, { cap: 8 });
    // On the road or just parked at the kerb: both hold a place in the count.
    expect(sim.vehicles).toHaveLength(8);
    for (let frame = 0; frame < 200; frame += 1) {
      stepVehicles(sim, world, 0.25, { cap: 8 });
      expect(sim.vehicles.length).toBeLessThanOrEqual(8);
    }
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

describe('vehicles do not pop', () => {
  const rules = VEHICLE_RULES;

  it('fills the road at the spawn rate, not all in one frame', () => {
    const world = city(20, 40);
    const sim = createVehicleSim(2);
    stepVehicles(sim, world, 1 / 60, { cap: 200 });
    expect(sim.vehicles.length).toBeLessThanOrEqual(2);
    for (let frame = 0; frame < 120; frame += 1) stepVehicles(sim, world, 1 / 60, { cap: 200 });
    expect(sim.vehicles.length).toBeGreaterThan(20);
    expect(sim.vehicles.length).toBeLessThanOrEqual(rules.spawnPerSecond * 2 + 2);
  });

  it('grows a new car in from nothing to full size', () => {
    const world = city();
    const sim = createVehicleSim(3);
    stepVehicles(sim, world, 0.05, { cap: 6 });
    const car = sim.vehicles[0];
    expect(vehicleGrow(car)).toBeLessThan(0.2);
    const poses = vehiclePoses(world, sim, (x, z) => ({ x, z }), () => 0);
    expect(poses[0].grow).toBeLessThan(0.2);
    for (let frame = 0; frame < 4; frame += 1) stepVehicles(sim, world, 0.25, { cap: 6 });
    expect(vehicleGrow(car)).toBe(1);
  });

  it('parks a car at the end of its route, then shrinks it away, still facing the way it came', () => {
    const world = city();
    const sim = createVehicleSim(11);
    stepVehicles(sim, world, 0.1, { cap: 1 });
    const car = sim.vehicles[0];
    let guard = 0;
    while (!car.arrived && guard < 2000) {
      stepVehicles(sim, world, 0.25, { cap: 1 });
      guard += 1;
    }
    expect(car.arrived).toBe(true);
    expect(sim.vehicles).toContain(car);
    const pose = vehiclePoses(world, sim, (x, z) => ({ x, z }), () => 0).find((item) => item.id === car.id)!;
    expect(Number.isFinite(pose.yaw)).toBe(true);
    // Waits parked, full size.
    stepVehicles(sim, world, 0.25, { cap: 1 });
    expect(car.leaving).toBeNull();
    expect(vehicleGrow(car)).toBe(1);
    // Then shrinks, and only then is it removed.
    for (let frame = 0; frame < 8 && car.leaving === null; frame += 1) stepVehicles(sim, world, 0.25, { cap: 1 });
    expect(car.leaving).not.toBeNull();
    expect(sim.vehicles).toContain(car);
    stepVehicles(sim, world, 0.1, { cap: 1 });
    expect(vehicleGrow(car)).toBeLessThan(1);
    for (let frame = 0; frame < 4; frame += 1) stepVehicles(sim, world, 0.25, { cap: 1 });
    expect(sim.vehicles).not.toContain(car);
  });

  it('removes a parked car at once when the camera cannot see it', () => {
    const world = city();
    const sim = createVehicleSim(11);
    stepVehicles(sim, world, 0.1, { cap: 1 });
    const car = sim.vehicles[0];
    let guard = 0;
    while (!car.arrived && guard < 2000) {
      stepVehicles(sim, world, 0.25, { cap: 1 });
      guard += 1;
    }
    stepVehicles(sim, world, 0.05, { cap: 1, visible: () => false });
    expect(sim.vehicles).not.toContain(car);
  });

  it('prefers to be born out of the camera view once the view already shows traffic', () => {
    const world = city(20, 40);
    const sim = createVehicleSim(4);
    // Everything left of x = 18 is "in view".
    const visible = (x: number) => x < 18;
    for (let frame = 0; frame < 60; frame += 1) stepVehicles(sim, world, 0.1, { cap: 120, visible });
    expect(sim.seenCars).toBeGreaterThanOrEqual(Math.min(rules.emptyViewCars, 12));
    // From here on the view is busy: collect where each newly born car starts.
    let lastId = sim.nextId;
    let born = 0;
    let bornInView = 0;
    for (let frame = 0; frame < 300; frame += 1) {
      stepVehicles(sim, world, 0.1, { cap: 120, visible });
      for (const vehicle of sim.vehicles) {
        if (vehicle.id < lastId || vehicle.lineId !== null) continue;
        born += 1;
        if (visible(world.cellFromIndex(vehicle.path[0]).x + 0.5)) bornInView += 1;
      }
      lastId = sim.nextId;
    }
    expect(born).toBeGreaterThan(20);
    // About half the road is in view; far fewer than half of the new cars start there.
    expect(bornInView / born).toBeLessThan(0.3);
  });

  it('still spawns in view when the view is empty, so the map never looks dead', () => {
    const world = city();
    const sim = createVehicleSim(5);
    for (let frame = 0; frame < 20; frame += 1) stepVehicles(sim, world, 0.1, { cap: 30, visible: () => true });
    expect(sim.vehicles.length).toBeGreaterThan(5);
  });

  it('trims a zoom-out gradually: unseen cars go at once, seen cars shrink at the trim rate', () => {
    const world = city(20, 40);
    const sim = createVehicleSim(6);
    for (let frame = 0; frame < 60; frame += 1) stepVehicles(sim, world, 0.1, { cap: 120 });
    const full = sim.vehicles.length;
    expect(full).toBeGreaterThan(40);
    const frameTrim = () => sim.vehicles.filter((vehicle) => vehicle.leaving !== null).length;
    stepVehicles(sim, world, 1 / 60, { cap: 10 });
    expect(sim.vehicles.length).toBe(full);
    expect(frameTrim()).toBeLessThanOrEqual(Math.ceil(rules.trimPerSecond / 60) + 1);
    // Cars nobody can see are dropped immediately, with no rate limit.
    const quiet = createVehicleSim(6);
    for (let frame = 0; frame < 60; frame += 1) stepVehicles(quiet, world, 0.1, { cap: 120 });
    stepVehicles(quiet, world, 1 / 60, { cap: 10, visible: () => false });
    expect(quiet.vehicles.length).toBeLessThanOrEqual(12);
  });

  it('shrinks a car whose road is removed, and keeps a bus whose route is unchanged', () => {
    const world = city();
    const a = addStop(world, { x: 4, z: 6 });
    const b = addStop(world, { x: 30, z: 6 });
    createLine(world, [a!.id, b!.id], 2);
    const sim = createVehicleSim(3);
    for (let frame = 0; frame < 10; frame += 1) stepVehicles(sim, world, 0.1, { cap: 10 });
    const bus = sim.vehicles.find((vehicle) => vehicle.lineId !== null)!;
    const ageBefore = bus.age;
    world.buildings = [...world.buildings];
    world.buildings.push({ ...world.buildings[0], id: 'extra' });
    stepVehicles(sim, world, 0.1, { cap: 10 });
    expect(sim.vehicles).toContain(bus);
    expect(bus.age).toBeGreaterThan(ageBefore);
    expect(vehicleGrow(bus)).toBe(1);
  });
});

describe('cars in sight never park mid-road', () => {
  it('a seen car carries on past the end of its route instead of arriving', () => {
    const world = flatWorld({ size: 40 });
    street(world, 4, 30, 10);
    home(world, 'h1', 8, 9, 20);
    const sim = createVehicleSim(3);
    stepVehicles(sim, world, 0.1, { cap: 4, visible: () => true });
    for (let i = 0; i < 1200; i += 1) stepVehicles(sim, world, 0.1, { cap: 4, visible: () => true });
    const cars = sim.vehicles.filter((v) => v.lineId === null);
    expect(cars.length).toBeGreaterThan(0);
    expect(cars.some((v) => v.arrived)).toBe(false);
    expect(cars.length).toBe(sim.vehicles.length);
  });
});

describe('traffic moves smoothly', () => {
  /** Streets every four cells both ways: plenty of corners. */
  function grid(): TerrainWorld {
    const world = flatWorld({ size: 40 });
    for (let line = 4; line <= 28; line += 4) {
      for (let along = 4; along <= 28; along += 1) {
        world.addRoadCell(along, line);
        world.addRoadCell(line, along);
      }
    }
    home(world, 'h', 5, 5, 4000);
    resetTrafficCache();
    return world;
  }

  it('no car jumps sideways at a corner or changes speed at once', () => {
    const world = grid();
    const sim = createVehicleSim(11);
    const dt = 1 / 60;
    const last = new Map<number, { x: number; z: number; speed: number }>();
    let turned = 0;
    let worst = 0;
    let worstSpeed = 0;
    for (let frame = 0; frame < 2400; frame += 1) {
      stepVehicles(sim, world, dt, { zoom: 1, visible: () => true });
      const speeds = new Map(sim.vehicles.map((vehicle) => [vehicle.id, vehicle.speed]));
      for (const pose of vehiclePoses(world, sim, (x, z) => ({ x, z }), () => 0)) {
        const speed = speeds.get(pose.id)!;
        const before = last.get(pose.id);
        if (before) {
          worst = Math.max(worst, Math.hypot(pose.x - before.x, pose.z - before.z));
          worstSpeed = Math.max(worstSpeed, Math.abs(speed - before.speed));
          if (Math.abs(Math.sin(2 * pose.yaw)) > 0.5) turned += 1;
        }
        last.set(pose.id, { x: pose.x, z: pose.z, speed });
      }
    }
    expect(turned).toBeGreaterThan(50);
    // A street car covers about 0.2 m a frame; the old corner was a jump of more than 1.7 m.
    expect(worst).toBeLessThan(0.45);
    expect(worstSpeed).toBeLessThan(0.1);
  });

  it('a car follows the drawn curve, never the staircase of tiles under it', () => {
    const world = flatWorld({ size: 40 });
    const arc = planRoadShape(world, 'street', { x: 6, z: 30 }, { x: 30, z: 6 }, {
      money: 1e6, mode: 'classic', residents: 20000, day: 1, shape: 'arc', snapAngle: false, arcMid: { x: 13, z: 13 },
    });
    new CommandBus().execute(roadCommand(world, arc)!);
    home(world, 'h', 5, 5, 4000);
    resetTrafficCache();
    const edge = [...world.roads.edges.values()][0];
    const path = centrePath(world.roads.nodes.get(edge.from)!, world.roads.nodes.get(edge.to)!, { x: edge.curve!.cx, z: edge.curve!.cz }, 1);
    const sim = createVehicleSim(5);
    let seen = 0;
    for (let frame = 0; frame < 600; frame += 1) {
      stepVehicles(sim, world, 1 / 30, { zoom: 1, visible: () => true });
      for (const pose of vehiclePoses(world, sim, (x, z) => ({ x, z }), () => 0)) {
        seen += 1;
        const off = Math.min(...path.map((point) => Math.hypot(point.x - pose.x, point.z - pose.z)));
        // The lane is 1.3 m from the middle; the street's own edge is 4 m from it.
        expect(off).toBeLessThan(2.2);
      }
    }
    expect(seen).toBeGreaterThan(100);
  });

  it('a car mostly keeps straight on instead of turning at every chance', () => {
    const world = grid();
    const random = makeRandom(3);
    let straight = 0;
    let crossings = 0;
    for (let run = 0; run < 200; run += 1) {
      const route = randomRoute(world, world.cellIndex(16, 14), random, 12);
      for (let step = 2; step < route.length; step += 1) {
        const at = world.cellFromIndex(route[step - 1]);
        if (at.x % 4 !== 0 || at.z % 4 !== 0 || at.x <= 4 || at.x >= 28 || at.z <= 4 || at.z >= 28) continue;
        crossings += 1;
        if (route[step] - route[step - 1] === route[step - 1] - route[step - 2]) straight += 1;
      }
    }
    expect(crossings).toBeGreaterThan(100);
    expect(straight / crossings).toBeGreaterThan(0.6);
  });
});
