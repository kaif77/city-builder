/**
 * Vehicles on the roads (Phase 11, P-11.2 — `traffic.md` §4, §10, §12, §16, §19, §20).
 *
 * The traffic model (`traffic.ts`) works in **counts** so it stays cheap: how many cars use each cell
 * in the peak hour. This file turns those counts into **pictures**: a few hundred small vehicles that
 * drive along the same road cells, so a busy street really looks busy.
 *
 * Plain words:
 *
 * - A vehicle is born on a road cell the traffic model says is used, drives along a short route of
 *   neighbouring road cells, and disappears when the route ends.
 * - Buses come from the bus lines: every vehicle a line owns is one bus going round its circle.
 * - Nothing here changes the simulation. It is a window on it, and it is rebuilt from the roads, the
 *   flows and the lines, never saved (traffic.md §10).
 * - A road removed under a moving vehicle makes its route invalid; the vehicle is simply despawned
 *   (traffic.md §4).
 * - How many are allowed depends on the zoom: a thousand up close, fewer when looking at the whole
 *   city (traffic.md §12).
 * - Nothing pops: a new car grows from nothing over half a second, a car at the end of its route
 *   slows, parks and shrinks away, and cars are born and removed out of the camera's sight when the
 *   view already shows enough traffic. Spawning and trimming are rate-limited so a zoom change
 *   never swaps hundreds of cars in one frame.
 */
import trafficData from '../data/traffic.json';
import { roadLinePoint } from './roadLine';
import { CELL_METERS, TERRAIN, type TerrainWorld } from './world';
import { trafficReport, type TrafficReport } from './traffic';
import { carTypeAt, neighboursOf, speedKph } from './roadWalk';
import { TOUR_BUS_RULES, tourRoute } from './tourBuses';
import { lineRoute, type BusLine } from './transit';

export const VEHICLE_RULES = trafficData.vehicles;
export const VEHICLE_SPEEDS = trafficData.speeds;

/** The id a decorative tour bus drives under (`tourism.md` §6). It is not a transit line. */
export const TOUR_LINE = 'tour';

export type VehicleKind = string;

/** One moving vehicle. Positions are cells; `leg` indexes `path`. */
export interface Vehicle {
  id: number;
  kind: VehicleKind;
  /** The bus line this bus belongs to, `TOUR_LINE` for a decorative tour bus, or null for a car. */
  lineId: string | null;
  /** Body colour as a packed 0xRRGGBB number (a bus takes its line's colour). */
  color: number;
  length: number;
  width: number;
  height: number;
  /** The road cells it drives through, in order. */
  path: number[];
  /** Index of the cell it is driving away from. */
  leg: number;
  /** 0..1 between `path[leg]` and `path[leg + 1]`. */
  progress: number;
  /** Cells per second at free flow. */
  speed: number;
  /** It reached the end of its path (cars park and fade away, buses start their circle again). */
  arrived: boolean;
  /** The cell before `path[0]`, when the route was extended on the move: the corner between them is still drawn round. */
  came?: number;
  /** Seconds since it appeared; drives the grow-in. */
  age: number;
  /** Seconds it has been parked at the end of its route. */
  hold: number;
  /** Seconds into the shrink-away, or null while it is a normal vehicle. */
  leaving: number | null;
}

export interface VehicleSim {
  vehicles: Vehicle[];
  nextId: number;
  /** Up to this many cars at the current zoom, before the traffic model's own limit. */
  cap: number;
  /** The key the routes were built from; a change rebuilds the buses. */
  key: string;
  /** Spawn weights per road cell, by the flows of the last rebuild. */
  weights: Array<{ cell: number; weight: number }>;
  totalWeight: number;
  /** Bus routes built for the current key. */
  busRoutes: Map<string, { cells: number[]; color: number }>;
  /** The deterministic generator the cars are spawned with. */
  random: () => number;
  /** Cars the rate limit still allows to appear (fills with time). */
  spawnBudget: number;
  /** Cars the rate limit still allows to be sent away while the camera can see them. */
  trimBudget: number;
  /** How many vehicles the camera saw on the last frame. */
  seenCars: number;
}

/** 0 → 1 with soft ends, so a car does not start or stop growing abruptly. */
export function smooth(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

/** How big a vehicle is drawn, 0 (not there) to 1 (full size): grows in when new, shrinks out when leaving. */
export function vehicleGrow(vehicle: Pick<Vehicle, 'age' | 'leaving'>): number {
  const grow = smooth(vehicle.age / Math.max(0.01, VEHICLE_RULES.fadeInSeconds));
  const shrink = vehicle.leaving === null ? 1 : 1 - smooth(vehicle.leaving / Math.max(0.01, VEHICLE_RULES.fadeOutSeconds));
  return grow * shrink;
}

/** Is there a building of this service in the city? */
function serviceExists(world: TerrainWorld, serviceId: string): boolean {
  return world.services.some((record) => record.serviceId === serviceId);
}

export interface KindDef {
  id: string;
  labelKey: string;
  weight: number;
  length: number;
  width: number;
  height: number;
  roof: number;
  color: number;
}

export const VEHICLE_KINDS = VEHICLE_RULES.kinds as KindDef[];
export const BUS_BODY = VEHICLE_RULES.bus as Omit<KindDef, 'id' | 'labelKey' | 'weight'>;

const KIND_BY_ID = new Map(VEHICLE_KINDS.map((kind) => [kind.id, kind]));

export function vehicleKind(id: string): KindDef | undefined {
  return KIND_BY_ID.get(id);
}

/** A small deterministic generator, so a test can ask for the same traffic twice. */
export function makeRandom(seed = 1): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

/** How many vehicles may be drawn at a camera zoom (traffic.md §12). */
export function vehicleCapForZoom(zoom: number): number {
  if (zoom >= VEHICLE_RULES.nearZoom) return VEHICLE_RULES.nearCap;
  if (zoom >= VEHICLE_RULES.midZoom) return VEHICLE_RULES.midCap;
  return VEHICLE_RULES.farCap;
}

/** Does this city own the service a kind needs? A city with no fire station has no fire engines. */
export function kindAllowed(world: TerrainWorld, kind: KindDef): boolean {
  switch (kind.id) {
    case 'police':
      return serviceExists(world, 'police');
    case 'fire':
      return serviceExists(world, 'fire');
    case 'ambulance':
      return serviceExists(world, 'health');
    case 'hearse':
      return serviceExists(world, 'deathcare');
    case 'garbage':
      return world.utilities.some((record) => record.categoryId === 'garbage');
    case 'truck':
    case 'van':
      // Deliveries need somewhere to deliver to. A village of homes has only cars.
      return world.buildings.some(
        (building) => building.state === 'built' && (building.typeId === 'industry' || building.typeId === 'shops'),
      );
    default:
      return true;
  }
}

/** Pick one kind by its approved weight, skipping the ones this city cannot own. */
export function pickKind(world: TerrainWorld, random: () => number): KindDef {
  const allowed = VEHICLE_KINDS.filter((kind) => kindAllowed(world, kind));
  const total = allowed.reduce((sum, kind) => sum + kind.weight, 0);
  if (total <= 0) return KIND_BY_ID.get('sedan') as KindDef;
  let roll = random() * total;
  for (const kind of allowed) {
    roll -= kind.weight;
    if (roll <= 0) return kind;
  }
  return allowed[allowed.length - 1];
}

/** Cells to draw from, weighted by the traffic model's flows. Cells with no flow still get a path. */
export function spawnWeights(world: TerrainWorld, report: TrafficReport): VehicleSim['weights'] {
  const rows: Array<{ cell: number; weight: number }> = [];
  const cells: number[] = [];
  for (const index of world.roadCells) {
    if (!carTypeAt(world, index)) continue;
    cells.push(index);
    const flow = report.flows.get(index) ?? 0;
    rows.push({ cell: index, weight: flow > 0 ? flow : 0.08 });
  }
  if (rows.length === 0) return [];
  return rows;
}

/** A short route out of `start`, preferring to keep going the same way (so it looks like driving). */
export function randomRoute(
  world: TerrainWorld,
  start: number,
  random: () => number,
  maxCells = VEHICLE_RULES.pathCells,
  avoid: number | null = null,
): number[] {
  const path: number[] = [start];
  const blocked = new Set<number>(avoid !== null ? [avoid] : []);
  let cell = start;
  let direction: number | null = avoid !== null ? start - avoid : null;
  while (path.length < maxCells) {
    const options = neighboursOf(world, cell).filter((next) => !path.includes(next) && !blocked.has(next));
    if (options.length === 0) break;
    const next: number =
      direction !== null && options.includes(cell + direction) && random() < 0.7
        ? cell + direction
        : options[Math.floor(random() * options.length)];
    path.push(next);
    // The step just taken, so "the same way" is one more of it.
    direction = next - cell;
    cell = next;
  }
  return path;
}

export function createVehicleSim(seed = 7): VehicleSim {
  const random = makeRandom(seed);
  return {
    vehicles: [],
    nextId: 1,
    cap: VEHICLE_RULES.midCap,
    key: '',
    weights: [],
    totalWeight: 0,
    busRoutes: new Map(),
    random,
    spawnBudget: 0,
    trimBudget: 0,
    seenCars: 0,
  };
}

/** The key the visible traffic is rebuilt from. */
export function vehicleKey(world: TerrainWorld): string {
  return [
    world.roads.version,
    world.buildings.length,
    world.trafficControlVersion ?? 0,
    world.transit?.version ?? 0,
    world.wreckedCells.size,
    world.landmarkRevision,
    world.landmarks.length,
    // The module switch removes the tour buses at once (tourism.md §6).
    world.tourism?.enabled === false ? 0 : 1,
  ].join('|');
}

/** A bus's whole circle: every stop in order and back again. */
export function busLoop(world: TerrainWorld, line: BusLine): number[] | null {
  const route = lineRoute(world, line);
  if (!route || route.cells.length < 2) return null;
  return [...route.cells, ...[...route.cells].reverse().slice(1)];
}

/**
 * Rebuild the bus routes and the spawn weights when the city changes shape. The buses are re-spawned
 * so a new or deleted line is on screen at once; the cars keep driving and are topped up. The
 * decorative tour buses are rebuilt here too (they follow the landmarks, `tourism.md` §6).
 */
function rebuild(sim: VehicleSim, world: TerrainWorld, report: TrafficReport): void {
  sim.key = vehicleKey(world);
  sim.weights = spawnWeights(world, report);
  sim.totalWeight = sim.weights.reduce((sum, row) => sum + row.weight, 0);
  sim.busRoutes.clear();
  // Buses are kept when their line and route are unchanged, so building a house does not make every
  // bus blink out and grow back in.
  const oldBuses = sim.vehicles.filter((vehicle) => vehicle.lineId !== null);
  sim.vehicles = sim.vehicles.filter((vehicle) => vehicle.lineId === null);
  if (world.transit) {
    const stops = new Map(world.transit.stops.map((stop) => [stop.id, stop]));
    for (const line of world.transit.lines) {
      const loop = busLoop(world, line);
      const validStops = line.stops.filter((id) => stops.has(id));
      if (!loop || line.paused || validStops.length < 2) continue;
      const color = parseInt(line.color.replace('#', ''), 16);
      sim.busRoutes.set(line.id, { cells: loop, color });
      for (let index = 0; index < line.vehicles; index += 1) {
        const startStep = Math.floor((loop.length * index) / Math.max(1, line.vehicles));
        const path = [...loop.slice(startStep), ...loop.slice(0, startStep + 1)];
        const keptAt = oldBuses.findIndex((old) => old.lineId === line.id && samePath(old.path, path));
        if (keptAt >= 0) {
          sim.vehicles.push(oldBuses[keptAt]);
          oldBuses.splice(keptAt, 1);
          continue;
        }
        sim.vehicles.push({
          id: sim.nextId++,
          kind: 'bus',
          lineId: line.id,
          color,
          length: BUS_BODY.length,
          width: BUS_BODY.width,
          height: BUS_BODY.height,
          path,
          leg: 0,
          progress: 0,
          speed: speedKph('street') / 3.6 / CELL_METERS,
          arrived: false,
          age: 0,
          hold: 0,
          leaving: null,
        });
      }
    }
  }
  addTourBuses(sim, world, oldBuses);
}

/**
 * The decorative tour buses (`tourism.md` §6): a few buses circling the road cells beside the
 * landmarks, spaced round the one loop. They ride the vehicle stream as line buses do — never
 * counted against the car cap, never parking, always circling — under `TOUR_LINE`. A city with no
 * landmark, no road beside one, or the module switched off gets none.
 */
function addTourBuses(sim: VehicleSim, world: TerrainWorld, oldBuses: Vehicle[]): void {
  const route = tourRoute(world);
  if (!route) return;
  const colors = TOUR_BUS_RULES.colors;
  for (let index = 0; index < route.count; index += 1) {
    const startStep = Math.floor((route.path.length * index) / Math.max(1, route.count));
    const path = [...route.path.slice(startStep), ...route.path.slice(0, startStep + 1)];
    const keptAt = oldBuses.findIndex((old) => old.lineId === TOUR_LINE && samePath(old.path, path));
    if (keptAt >= 0) {
      sim.vehicles.push(oldBuses[keptAt]);
      oldBuses.splice(keptAt, 1);
      continue;
    }
    sim.vehicles.push({
      id: sim.nextId++,
      kind: 'tourBus',
      lineId: TOUR_LINE,
      color: colors[index % colors.length],
      length: TOUR_BUS_RULES.length,
      width: TOUR_BUS_RULES.width,
      height: TOUR_BUS_RULES.height,
      path,
      leg: 0,
      progress: 0,
      speed: speedKph('street') / 3.6 / CELL_METERS,
      arrived: false,
      age: 0,
      hold: 0,
      leaving: null,
    });
  }
}

function samePath(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  for (let index = 0; index < a.length; index += 1) if (a[index] !== b[index]) return false;
  return true;
}

/** Cars on the road, and the ones among them that are still driving normally (not parked or leaving). */
function carCounts(sim: VehicleSim): { listed: number; active: number } {
  let listed = 0;
  let active = 0;
  for (const vehicle of sim.vehicles) {
    if (vehicle.lineId !== null) continue;
    listed += 1;
    if (!vehicle.arrived && vehicle.leaving === null) active += 1;
  }
  return { listed, active };
}

function pickSpawnCell(sim: VehicleSim, random: () => number): number | null {
  if (sim.weights.length === 0 || sim.totalWeight <= 0) return null;
  let roll = random() * sim.totalWeight;
  for (const row of sim.weights) {
    roll -= row.weight;
    if (roll <= 0) return row.cell;
  }
  return sim.weights[sim.weights.length - 1].cell;
}

/** How many cars the flows ask for: one per few peak-hour trips, and never more than the cap. */
export function desiredCars(report: TrafficReport, cap: number): number {
  if (report.roadCells === 0) return 0;
  const asked = Math.round(report.trips / 6);
  const floor = Math.min(6, report.roadCells);
  return Math.max(0, Math.min(cap, Math.max(floor, asked)));
}

function spawnCar(
  sim: VehicleSim,
  world: TerrainWorld,
  random: () => number,
  kind?: KindDef,
  hidden?: (cell: number) => boolean,
): Vehicle | null {
  let start = pickSpawnCell(sim, random);
  if (start === null) return null;
  if (hidden) {
    // Prefer a cell the camera cannot see; after a few tries take whatever came (it grows in).
    for (let tries = 1; tries < VEHICLE_RULES.spawnTries && !hidden(start); tries += 1) {
      start = pickSpawnCell(sim, random) ?? start;
    }
  }
  const picked = kind ?? pickKind(world, random);
  const path = randomRoute(world, start, random);
  if (path.length < 2) {
    // A one-cell dead end still deserves a car parked on it; let it live one cell long.
    path.push(start);
  }
  return {
    id: sim.nextId++,
    kind: picked.id,
    lineId: null,
    color: picked.color,
    length: picked.length,
    width: picked.width,
    height: picked.height,
    path,
    leg: 0,
    progress: 0,
    speed: speedKph(carTypeAt(world, start) ?? 'street') / 3.6 / CELL_METERS,
    arrived: false,
    age: 0,
    hold: 0,
    leaving: null,
  };
}

/** Put one vehicle of each kind on the map, so a test (or a debug view) can see them all. */
export function spawnEachKind(sim: VehicleSim, world: TerrainWorld): Vehicle[] {
  const out: Vehicle[] = [];
  if (sim.weights.length === 0) rebuild(sim, world, trafficReport(world));
  for (const kind of VEHICLE_KINDS) {
    if (!kindAllowed(world, kind)) continue;
    const vehicle = spawnCar(sim, world, sim.random, kind);
    if (vehicle) {
      sim.vehicles.push(vehicle);
      out.push(vehicle);
    }
  }
  return out;
}

export interface StepOptions {
  /** Camera zoom, for the vehicle cap. */
  zoom?: number;
  /** Extra cap, on top of the zoom cap (a test can force a number). */
  cap?: number;
  /**
   * Can the camera see this point (cell units, fractions allowed)? Cars are born and removed out of
   * sight when they can. Left out, everything counts as seen (tests, headless runs).
   */
  visible?: (cellX: number, cellZ: number) => boolean;
  /**
   * Drive mode (drive-mode.md §7): should the traffic car at this point (cell units) give way to the
   * player's car? Such a car nearly stops for the frame. It only changes how far the car moves; no
   * count, flow or rule reads it.
   */
  giveWay?: (cellX: number, cellZ: number) => boolean;
}

/**
 * One frame of visible traffic.
 *
 * `dtSeconds` is real seconds; the game clock's speed is not used: a jam should look jammed whether
 * the player runs the game at 1× or 4×, and the traffic *rules* already read the clock.
 */
export function stepVehicles(sim: VehicleSim, world: TerrainWorld, dtSeconds: number, options: StepOptions = {}): void {
  const report = trafficReport(world);
  if (sim.key !== vehicleKey(world)) rebuild(sim, world, report);

  const dt = Math.max(0, Math.min(0.5, dtSeconds));
  const cap = Math.max(0, Math.min(options.cap ?? Number.POSITIVE_INFINITY, options.zoom !== undefined ? vehicleCapForZoom(options.zoom) : sim.cap));
  sim.cap = options.zoom !== undefined ? vehicleCapForZoom(options.zoom) : sim.cap;

  const seenAt = (vehicle: Vehicle): boolean => {
    if (!options.visible) return true;
    const from = vehicle.path[vehicle.leg];
    if (from === undefined) return false;
    const to = vehicle.path[vehicle.leg + 1] ?? from;
    const a = world.cellFromIndex(from);
    const b = world.cellFromIndex(to);
    const t = Math.max(0, Math.min(1, vehicle.progress));
    return options.visible(a.x + 0.5 + (b.x - a.x) * t, a.z + 0.5 + (b.z - a.z) * t);
  };
  const cellHidden = (cell: number): boolean => {
    if (!options.visible) return false;
    const at = world.cellFromIndex(cell);
    return !options.visible(at.x + 0.5, at.z + 0.5);
  };

  // Cars appear and disappear to match the flows at this zoom, a few per frame so a zoom change never
  // swaps hundreds at once. A new car grows in; one the camera cannot see just goes.
  const wanted = desiredCars(report, cap);
  const counts = carCounts(sim);
  let active = counts.active;
  let listed = counts.listed;
  // Unused allowance does not pile up while nothing needs doing, or a zoom change would spend it all in one frame.
  sim.spawnBudget = active < wanted ? Math.min(24, sim.spawnBudget + VEHICLE_RULES.spawnPerSecond * dt) : 0;
  sim.trimBudget = active > wanted ? Math.min(40, sim.trimBudget + VEHICLE_RULES.trimPerSecond * dt) : 0;
  // While the view shows almost no traffic, cars may be born in sight (they grow in) so it never looks empty.
  const viewIsBusy = !options.visible || sim.seenCars >= Math.min(VEHICLE_RULES.emptyViewCars, wanted);
  while (sim.spawnBudget >= 1 && active < wanted && listed < cap) {
    const car = spawnCar(sim, world, sim.random, undefined, viewIsBusy && options.visible ? cellHidden : undefined);
    if (!car) break;
    sim.vehicles.push(car);
    sim.spawnBudget -= 1;
    active += 1;
    listed += 1;
  }
  if (active > wanted) {
    // The newest cars go first, so the rest keep their routes. Unseen ones vanish at once; seen ones
    // shrink away, a few per second.
    const seenCandidates: Vehicle[] = [];
    for (let index = sim.vehicles.length - 1; index >= 0 && active > wanted; index -= 1) {
      const car = sim.vehicles[index];
      if (car.lineId !== null || car.arrived || car.leaving !== null) continue;
      if (!seenAt(car)) {
        sim.vehicles.splice(index, 1);
        active -= 1;
      } else {
        seenCandidates.push(car);
      }
    }
    for (const car of seenCandidates) {
      if (active <= wanted || sim.trimBudget < 1) break;
      car.leaving = 0;
      sim.trimBudget -= 1;
      active -= 1;
    }
  }

  // A cell may only hold a few vehicles at once: the rest slow down. This is the queue the player sees.
  const occupancy = new Map<number, number>();
  for (const vehicle of sim.vehicles) {
    const cell = vehicle.path[vehicle.leg];
    if (cell === undefined) continue;
    occupancy.set(cell, (occupancy.get(cell) ?? 0) + 1);
  }

  const survivors: Vehicle[] = [];
  let seenCars = 0;
  for (const vehicle of sim.vehicles) {
    vehicle.age += dt;
    const seen = seenAt(vehicle);
    if (vehicle.lineId === null && vehicle.leaving !== null) {
      vehicle.leaving += dt;
      if (vehicle.leaving >= VEHICLE_RULES.fadeOutSeconds || !seen) continue;
    }
    if (vehicle.arrived) {
      // Parked at the end of its route: out of sight it just goes, in sight it waits, then shrinks away.
      if (!seen) continue;
      vehicle.hold += dt;
      if (vehicle.hold >= VEHICLE_RULES.parkSeconds && vehicle.leaving === null) vehicle.leaving = 0;
      seenCars += 1;
      survivors.push(vehicle);
      continue;
    }
    const from = vehicle.path[vehicle.leg];
    const to = vehicle.path[vehicle.leg + 1];
    if (from === undefined || to === undefined || !carTypeAt(world, to) && !carTypeAt(world, from)) {
      // A road removed under the vehicle (traffic.md §4): a bus waits for its road to come back, a
      // car stops where it is and shrinks away (or goes at once if nobody can see it).
      if (vehicle.lineId !== null) {
        vehicle.leg = 0;
        vehicle.progress = 0;
        survivors.push(vehicle);
      } else if (seen) {
        if (vehicle.leaving === null) vehicle.leaving = 0;
        seenCars += 1;
        survivors.push(vehicle);
      }
      continue;
    }
    const typeId = (carTypeAt(world, to) ?? carTypeAt(world, from)) as string;
    const factor = report.factors.get(to) ?? 1;
    const queue = Math.max(1, occupancy.get(to) ?? 1);
    // A jam shows down: twice the congestion factor is a little slower than the model says, which
    // reads on screen without changing the numbers the sim uses.
    const slow = (1 / Math.sqrt(factor)) * (queue > 3 ? 0.45 : queue > 1 ? 0.75 : 1);
    // The last leg of a car's route eases off, so it rolls to a stop rather than halting from speed.
    // A car the camera can see never parks mid-road: it carries on (see below), so it does not brake.
    const braking = !(options.visible && seen) && vehicle.lineId === null && vehicle.leg === vehicle.path.length - 2 ? 1 - 0.7 * vehicle.progress : 1;
    let yielding = 1;
    if (options.giveWay && seen) {
      const a = world.cellFromIndex(from);
      const b = world.cellFromIndex(to);
      const t = Math.max(0, Math.min(1, vehicle.progress));
      if (options.giveWay(a.x + 0.5 + (b.x - a.x) * t, a.z + 0.5 + (b.z - a.z) * t)) yielding = 0.05;
    }
    const cellsPerSecond = (speedKph(typeId) / 3.6 / CELL_METERS) * Math.max(0.15, slow) * braking * yielding;
    // Speed changes ease in, so a queue forming or clearing does not switch cars between two speeds.
    const response = yielding < 1 ? VEHICLE_RULES.brakeResponse : VEHICLE_RULES.speedResponse;
    vehicle.speed += (cellsPerSecond - vehicle.speed) * (1 - Math.exp(-dt * response));
    // Tiles under a curve lie closer together along the drawn road, so a leg is measured, not counted as one tile.
    const legFrom = roadLinePoint(world, from);
    const legTo = roadLinePoint(world, to);
    vehicle.progress += (vehicle.speed * dt) / Math.max(0.3, Math.hypot(legTo.x - legFrom.x, legTo.z - legFrom.z));
    // In sight, the next stretch is chosen before the last corner, so the car already knows which way to bend.
    if (options.visible && seen && vehicle.lineId === null && vehicle.leaving === null && vehicle.leg === vehicle.path.length - 2 && vehicle.progress < 0.5) {
      extendRoute(world, vehicle, sim.random);
    }
    while (vehicle.progress >= 1) {
      vehicle.progress -= 1;
      vehicle.leg += 1;
      if (vehicle.leg >= vehicle.path.length - 1) {
        if (vehicle.lineId !== null) {
          vehicle.leg = 0;
        } else if (options.visible && seen && vehicle.leaving === null && carryOn(world, vehicle, sim.random)) {
          // Still in sight: keep driving on a fresh stretch instead of stopping in the middle of the road.
          continue;
        } else {
          vehicle.arrived = true;
          vehicle.progress = 0;
          break;
        }
      }
    }
    if (seen) seenCars += 1;
    survivors.push(vehicle);
  }
  sim.vehicles = survivors;
  sim.seenCars = seenCars;

  // A car that arrived has parked somewhere: count it against the kerb it stopped at. The number is
  // what `world.parkedCars` keeps, and it fades slowly so a parked car does not last forever.
  for (const key of Object.keys(world.parkedCars)) {
    const next = world.parkedCars[key] - dt * 0.12;
    if (next <= 0) delete world.parkedCars[key];
    else world.parkedCars[key] = Math.round(next * 100) / 100;
  }
}

/**
 * A car that reaches the end of its route in the camera's view drives on: its path is replaced by a
 * new one that starts at the cell it is on, so it never parks (and shrinks away) in the middle of a
 * road. A dead end turns it round. Returns false when there is nowhere to go.
 */
function carryOn(world: TerrainWorld, vehicle: Vehicle, random: () => number): boolean {
  const last = vehicle.path[vehicle.path.length - 1];
  const before = vehicle.path.length > 1 ? vehicle.path[vehicle.path.length - 2] : null;
  let next = randomRoute(world, last, random, VEHICLE_RULES.pathCells, before);
  if (next.length < 2 && before !== null) next = [last, before];
  if (next.length < 2) return false;
  vehicle.came = before ?? undefined;
  vehicle.path = next;
  vehicle.leg = 0;
  return true;
}

/** Add a fresh stretch behind the leg a car is on now. */
function extendRoute(world: TerrainWorld, vehicle: Vehicle, random: () => number): void {
  const [from, to] = vehicle.path.slice(-2);
  let next = randomRoute(world, to, random, VEHICLE_RULES.pathCells, from);
  if (next.length < 2) next = [to, from];
  if (vehicle.leg > 0) vehicle.came = vehicle.path[vehicle.leg - 1];
  vehicle.path = [from, ...next];
  vehicle.leg = 0;
}

/** The cells either side of the leg a vehicle is on: a bus goes round its loop, a car has a start and an end. */
function legNeighbours(vehicle: Vehicle): { before?: number; after?: number } {
  const { path, leg } = vehicle;
  const loops = vehicle.lineId !== null && path.length > 2 && path[0] === path[path.length - 1];
  return {
    before: leg > 0 ? path[leg - 1] : loops ? path[path.length - 2] : vehicle.came,
    after: leg + 2 < path.length ? path[leg + 2] : loops ? path[1] : undefined,
  };
}

/** Where one vehicle is drawn: metres in scene space, its facing and its body size. */
export interface VehiclePose {
  id: number;
  kind: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  length: number;
  width: number;
  height: number;
  color: number;
  /** 0..1 draw size: grows in when new, shrinks out when leaving. */
  grow: number;
}

/**
 * The pose of every vehicle on screen. `worldToScene` converts a cell centre to scene metres; the
 * caller keeps the scene's own offset, so this file never depends on the render.
 */
export function vehiclePoses(
  world: TerrainWorld,
  sim: VehicleSim,
  toScene: (x: number, z: number) => { x: number; z: number },
  groundAt: (x: number, z: number) => number,
): VehiclePose[] {
  const poses: VehiclePose[] = [];
  const m = world.cellMeters;
  for (const vehicle of sim.vehicles) {
    const from = vehicle.path[vehicle.leg];
    const to = vehicle.path[vehicle.leg + 1];
    if (from === undefined) continue;
    const a = roadLinePoint(world, from);
    const b = to !== undefined ? roadLinePoint(world, to) : a;
    const t = Math.max(0, Math.min(1, vehicle.progress));
    // A parked car (no next cell) keeps facing the way it arrived.
    const parkedFrom = to === undefined && vehicle.leg > 0 ? roadLinePoint(world, vehicle.path[vehicle.leg - 1]) : null;
    const dx = parkedFrom ? a.x - parkedFrom.x : b.x - a.x;
    const dz = parkedFrom ? a.z - parkedFrom.z : b.z - a.z;
    // A lane to the right of the direction of travel, so two-way streets do not overlap.
    const lane = Math.min(2.4, m * 0.16) / m;
    const side = (sx: number, sz: number) => {
      const length = Math.hypot(sx, sz) || 1;
      return { x: (-sz / length) * lane, z: (sx / length) * lane };
    };
    const here = side(dx, dz);
    let cx = a.x + (b.x - a.x) * t + here.x;
    let cz = a.z + (b.z - a.z) * t + here.z;
    let yaw = Math.atan2(dx, dz);
    // Round a corner on a curve, from the middle of one leg to the middle of the next. Switching lanes
    // at the corner itself made every turning car jump sideways.
    const near = to === undefined ? {} : legNeighbours(vehicle);
    const other = t < 0.5 ? near.before : near.after;
    if (to !== undefined && other !== undefined) {
      const o = roadLinePoint(world, other);
      const corner = t < 0.5 ? a : b;
      const inX = t < 0.5 ? a.x - o.x : dx;
      const inZ = t < 0.5 ? a.z - o.z : dz;
      const outX = t < 0.5 ? dx : o.x - b.x;
      const outZ = t < 0.5 ? dz : o.z - b.z;
      if (inX !== outX || inZ !== outZ) {
        const u = t < 0.5 ? t + 0.5 : t - 0.5;
        const laneIn = side(inX, inZ);
        const laneOut = side(outX, outZ);
        const p0 = { x: laneIn.x - inX / 2, z: laneIn.z - inZ / 2 };
        // The point where the two lanes would cross: further out on a sharp turn, the lane itself on a slight one.
        const bend = Math.max(0.5, 1 + (laneIn.x * laneOut.x + laneIn.z * laneOut.z) / (lane * lane));
        const p1 = { x: (laneIn.x + laneOut.x) / bend, z: (laneIn.z + laneOut.z) / bend };
        const p2 = { x: laneOut.x + outX / 2, z: laneOut.z + outZ / 2 };
        const v = 1 - u;
        cx = corner.x + v * v * p0.x + 2 * v * u * p1.x + u * u * p2.x;
        cz = corner.z + v * v * p0.z + 2 * v * u * p1.z + u * u * p2.z;
        yaw = Math.atan2(v * (p1.x - p0.x) + u * (p2.x - p1.x), v * (p1.z - p0.z) + u * (p2.z - p1.z));
      }
    }
    const point = toScene(cx * m, cz * m);
    poses.push({
      id: vehicle.id,
      kind: vehicle.kind,
      x: point.x,
      y: groundAt(cx * m, cz * m) + 0.15,
      z: point.z,
      yaw,
      length: vehicle.length,
      width: vehicle.width,
      height: vehicle.height,
      color: vehicle.color,
      grow: vehicleGrow(vehicle),
    });
  }
  return poses;
}

/** The loco count, for the developer panel and the tests. */
export function vehicleTotals(sim: VehicleSim): { cars: number; buses: number } {
  let buses = 0;
  for (const vehicle of sim.vehicles) if (vehicle.lineId !== null) buses += 1;
  return { cars: sim.vehicles.length - buses, buses };
}

/** The default road width in metres, exported so a test can sanity-check the lane offset. */
export const LANE_METERS = TERRAIN.cellMeters * 0.16;
