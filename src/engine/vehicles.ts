/**
 * Vehicles on the roads (Phase 11, P-11.2 — `traffic.md` §4, §10, §12, §16, §19, §20).
 *
 * The traffic model (`traffic.ts`) works in **counts** so it stays cheap: how many cars use each cell
 * in the peak hour. This file turns those counts into **pictures**: a few hundred small vehicles that
 * drive along the same road cells, so a busy street really looks busy.
 *
 * Plain words:
 *
 * - A vehicle is born on a road cell the traffic model says is used, drives in a real lane
 *   (`laneNet.ts`) for a while, and disappears when its drive ends.
 * - It keeps a gap to the car ahead, stops at the line for a red light, a stop sign or a road that
 *   ranks higher, waits when the way across is taken or full, and gives way on a roundabout.
 * - Buses come from the bus lines: every vehicle a line owns is one bus going round its circle.
 * - Nothing here changes the simulation. It is a window on it, and it is rebuilt from the roads, the
 *   flows and the lines, never saved (traffic.md §10).
 * - When roads change, a vehicle moves over to the new road under it; with none there it stops and
 *   shrinks away (traffic.md §4).
 * - How many are allowed depends on the zoom: a thousand up close, fewer when looking at the whole
 *   city (traffic.md §12).
 * - Nothing pops: a new car grows from nothing over half a second, a car at the end of its route
 *   slows, parks and shrinks away, and cars are born and removed out of the camera's sight when the
 *   view already shows enough traffic. Spawning and trimming are rate-limited so a zoom change
 *   never swaps hundreds of cars in one frame.
 */
import trafficData from '../data/traffic.json';
import {
  conflictUntil,
  connector,
  connectorPoint,
  exitsOf,
  laneNet,
  lightFor,
  linkPoint,
  loopThroughCells,
  nearestOnLink,
  turnBetween,
  type Connector,
  type LaneNet,
  type Link,
  type NetNode,
} from './laneNet';
import type { TerrainWorld } from './world';
import { trafficReport, type TrafficReport } from './traffic';
import { carTypeAt } from './roadWalk';
import { TOUR_BUS_RULES, tourRoute } from './tourBuses';
import { lineRoute, type BusLine } from './transit';

export const VEHICLE_RULES = trafficData.vehicles;
export const VEHICLE_SPEEDS = trafficData.speeds;
const DRIVE = VEHICLE_RULES.driving;

/** The id a decorative tour bus drives under (`tourism.md` §6). It is not a transit line. */
export const TOUR_LINE = 'tour';

export type VehicleKind = string;

/** One moving vehicle. Positions and speeds are metres and metres a second. */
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
  /** The road it is on, in its direction of travel, and its lane there (0 = beside the kerb). */
  link: Link;
  lane: number;
  /** Its middle, along the link, or along `crossing` while it is on one. */
  at: number;
  /** The path across the junction it is on now. */
  crossing: Connector | null;
  /** The crossing it just left, while its tail is still in the junction. */
  behind: Connector | null;
  /** The way it means to take at the junction ahead, and whether it may go. */
  ahead: Connector | null;
  next: Link | null;
  cleared: boolean;
  /** Seconds it has stood first in line, and whether it has come to a stop there. */
  waited: number;
  stopped: number;
  /** Metres a second. */
  speed: number;
  braking: boolean;
  /** Metres it has driven, and how many are left before a car out of sight parks. */
  driven: number;
  left: number;
  /** The circle a bus drives. */
  loop: Link[] | null;
  loopAt: number;
  /** Where it is on the map, in metres, and the way it faces. */
  x: number;
  z: number;
  dx: number;
  dz: number;
  /** It reached the end of its drive (cars park and fade away). */
  arrived: boolean;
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
  /** The lanes the vehicles are on. */
  net: LaneNet | null;
  /** Seconds this traffic has run: the clock of the traffic lights. */
  time: number;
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

/** The next road for a car: mostly straight on, else any way that is open from its lane. Null at a dead stop. */
export function pickNext(link: Link, lane: number, random: () => number): Link | null {
  const limit = (DRIVE.straightDegrees * Math.PI) / 180;
  const open = exitsOf(link);
  // On a wide road only the kerb lane turns right and only the middle lane turns left.
  const mine = open.filter((exit) => {
    const turn = turnBetween(link, exit);
    return !(turn > limit && lane > 0) && !(turn < -limit && lane < link.lanes.length - 1);
  });
  const exits = mine.length > 0 ? mine : open;
  if (exits.length <= 1) return exits[0] ?? null;
  let straight: Link | null = null;
  for (const exit of exits) {
    const turn = Math.abs(turnBetween(link, exit));
    if (turn < limit && (!straight || turn < Math.abs(turnBetween(link, straight)))) straight = exit;
  }
  if (straight && random() < DRIVE.straightShare) return straight;
  return exits[Math.floor(random() * exits.length)];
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
    net: null,
    time: 0,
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
 * Rebuild the bus routes and the spawn weights when the city changes shape. Vehicles move over to the
 * new roads; the buses are re-spawned only when their line or its circle changed, so a new or deleted
 * line is on screen at once. The decorative tour buses are rebuilt here too (`tourism.md` §6).
 */
function rebuild(sim: VehicleSim, world: TerrainWorld, report: TrafficReport): void {
  sim.key = vehicleKey(world);
  sim.weights = spawnWeights(world, report);
  sim.totalWeight = sim.weights.reduce((sum, row) => sum + row.weight, 0);
  const net = laneNet(world);
  if (sim.net !== net) {
    if (sim.net) for (const vehicle of sim.vehicles) moveOver(world, net, vehicle);
    sim.net = net;
  }
  const oldBuses = sim.vehicles.filter((vehicle) => vehicle.lineId !== null);
  sim.vehicles = sim.vehicles.filter((vehicle) => vehicle.lineId === null);
  if (world.transit) {
    const stops = new Set(world.transit.stops.map((stop) => stop.id));
    for (const line of world.transit.lines) {
      const cells = line.paused || line.stops.filter((id) => stops.has(id)).length < 2 ? null : busLoop(world, line);
      const loop = cells && loopThroughCells(world, net, cells);
      if (!loop) continue;
      const color = parseInt(line.color.replace('#', ''), 16);
      addBuses(sim, oldBuses, loop, line.vehicles, line.id, () => ({ ...BUS_BODY, id: 'bus', color }));
    }
  }
  // The tour buses circle the road cells beside the landmarks, never counted against the car cap.
  const route = tourRoute(world);
  const loop = route && loopThroughCells(world, net, route.path);
  if (route && loop) {
    addBuses(sim, oldBuses, loop, route.count, TOUR_LINE, (index) => ({
      ...TOUR_BUS_RULES,
      id: 'tourBus',
      color: TOUR_BUS_RULES.colors[index % TOUR_BUS_RULES.colors.length],
    }));
  }
}

/** Buses spaced evenly round one circle. One already on the same circle stays where it is. */
function addBuses(sim: VehicleSim, oldBuses: Vehicle[], loop: Link[], count: number, lineId: string, body: (index: number) => Body): void {
  const total = loop.reduce((sum, link) => sum + link.length, 0);
  for (let index = 0; index < count; index += 1) {
    const kept = oldBuses.findIndex((old) => old.lineId === lineId && old.leaving === null && sameLoop(old, loop));
    if (kept >= 0) {
      const [bus] = oldBuses.splice(kept, 1);
      bus.loop = loop;
      sim.vehicles.push(bus);
      continue;
    }
    let at = (total * index) / Math.max(1, count);
    let step = 0;
    while (step < loop.length - 1 && at > loop[step].length) {
      at -= loop[step].length;
      step += 1;
    }
    const link = loop[step];
    const bus = makeVehicle(sim, body(index), link, 0, Math.max(link.start, Math.min(link.end - 1, at)), lineId);
    bus.loop = loop;
    bus.loopAt = step;
    bus.next = loop[(step + 1) % loop.length];
    sim.vehicles.push(bus);
  }
}

function sameLoop(bus: Vehicle, loop: Link[]): boolean {
  return bus.loop !== null && bus.loop.length === loop.length && bus.loop.every((link, i) => link.id === loop[i].id) && loop[bus.loopAt].id === bus.link.id;
}

type Body = Pick<KindDef, 'id' | 'color' | 'length' | 'width' | 'height'>;

function makeVehicle(sim: VehicleSim, body: Body, link: Link, lane: number, at: number, lineId: string | null): Vehicle {
  const vehicle: Vehicle = {
    id: sim.nextId++,
    kind: body.id,
    lineId,
    color: body.color,
    length: body.length,
    width: body.width,
    height: body.height,
    link,
    lane,
    at,
    crossing: null,
    behind: null,
    ahead: null,
    next: null,
    cleared: false,
    waited: 0,
    stopped: 0,
    speed: link.speed * 0.6,
    braking: false,
    driven: 0,
    left: VEHICLE_RULES.pathCells * VEHICLE_RULES.metersPerPathCell,
    loop: null,
    loopAt: 0,
    x: 0,
    z: 0,
    dx: 0,
    dz: 1,
    arrived: false,
    age: 0,
    hold: 0,
    leaving: null,
  };
  place(vehicle);
  return vehicle;
}

/** Work out where on the map a vehicle is. */
function place(vehicle: Vehicle): void {
  const point = vehicle.crossing
    ? connectorPoint(vehicle.crossing, vehicle.at)
    : linkPoint(vehicle.link, vehicle.at, vehicle.link.lanes[vehicle.lane] ?? 0);
  vehicle.x = point.x;
  vehicle.z = point.z;
  vehicle.dx = point.dx;
  vehicle.dz = point.dz;
}

/** The roads changed: put a vehicle on the new road under it, or let it go when there is none. */
function moveOver(world: TerrainWorld, net: LaneNet, vehicle: Vehicle): void {
  if (vehicle.leaving !== null) return;
  const same = net.links.get(vehicle.link.id);
  const unchanged = same && !same.closed && Math.abs(same.length - vehicle.link.length) < 0.01 && same.lanes.length === vehicle.link.lanes.length;
  const next = vehicle.next && net.links.get(vehicle.next.id);
  vehicle.behind = null;
  vehicle.ahead = null;
  vehicle.cleared = false;
  if (unchanged) {
    const old = vehicle.crossing;
    vehicle.link = same;
    vehicle.next = next ?? null;
    if (!old) return;
    const to = net.links.get(old.to.id);
    if (to && !to.closed && to.from.id === same.to.id && old.toLane < to.lanes.length) {
      const again = connector(net, same, old.fromLane, to, old.toLane);
      if (Math.abs(again.length - old.length) < 0.5) {
        vehicle.crossing = again;
        return;
      }
    }
  }
  const cell = world.cellIndex(Math.floor(vehicle.x / world.cellMeters), Math.floor(vehicle.z / world.cellMeters));
  let best: { link: Link; lane: number; at: number; off: number } | null = null;
  for (const link of net.byCell.get(cell) ?? []) {
    if (link.closed || (link.wrongWay && vehicle.lineId === null)) continue;
    const near = nearestOnLink(link, vehicle.x, vehicle.z);
    link.lanes.forEach((offset, lane) => {
      const point = linkPoint(link, near.at, offset);
      if (point.dx * vehicle.dx + point.dz * vehicle.dz < 0.5) return;
      const off = Math.abs(near.offset - offset);
      if (off < 3 && (!best || off < best.off)) best = { link, lane, at: near.at, off };
    });
  }
  const found = best as { link: Link; lane: number; at: number } | null;
  vehicle.crossing = null;
  if (!found) {
    // Nothing to drive on: it stays where it was drawn and shrinks away.
    vehicle.leaving = 0;
    vehicle.speed = 0;
    return;
  }
  vehicle.link = found.link;
  vehicle.lane = found.lane;
  // Even inside a junction that was not there before: it just drives on from where it is.
  vehicle.at = found.at;
  vehicle.next = null;
  place(vehicle);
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
  const net = sim.net;
  if (!net) return null;
  const picked = kind ?? pickKind(world, random);
  // Prefer a cell the camera cannot see; after a few tries take whatever came (it grows in).
  for (let tries = 1; tries <= VEHICLE_RULES.spawnTries * 2; tries += 1) {
    // The busy streets first; when those are full, any street will do.
    const cell = tries <= VEHICLE_RULES.spawnTries ? pickSpawnCell(sim, random) : (sim.weights[Math.floor(random() * sim.weights.length)]?.cell ?? null);
    if (cell === null) return null;
    if (hidden && tries < VEHICLE_RULES.spawnTries && !hidden(cell)) continue;
    const links = (net.byCell.get(cell) ?? []).filter((link) => !link.closed && !link.wrongWay);
    if (links.length === 0) continue;
    const link = links[Math.floor(random() * links.length)];
    const centre = world.cellFromIndex(cell);
    const near = nearestOnLink(link, (centre.x + 0.5) * world.cellMeters, (centre.z + 0.5) * world.cellMeters).at;
    const room = picked.length / 2;
    const at = Math.max(link.start + room, Math.min(link.end - room, near));
    if (at > link.end || at < link.start) continue;
    const lane = Math.floor(random() * link.lanes.length);
    const point = linkPoint(link, at, link.lanes[lane]);
    // Never on top of another vehicle, nor right in front of one.
    const clear = sim.vehicles.every((other) => {
      const beside = other.crossing === null && (other.link !== link || other.lane !== lane);
      return beside || Math.hypot(other.x - point.x, other.z - point.z) > (other.length + picked.length) / 2 + DRIVE.spawnGapMeters;
    });
    if (!clear) continue;
    return makeVehicle(sim, picked, link, lane, at, null);
  }
  return null;
}

/** Put one vehicle of each kind on the map, so a test (or a debug view) can see them all. */
export function spawnEachKind(sim: VehicleSim, world: TerrainWorld): Vehicle[] {
  const out: Vehicle[] = [];
  if (!sim.net) rebuild(sim, world, trafficReport(world));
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

  const m = world.cellMeters;
  const seenAt = (vehicle: Vehicle): boolean => !options.visible || options.visible(vehicle.x / m, vehicle.z / m);
  const cellHidden = (cell: number): boolean => {
    if (!options.visible) return false;
    const at = world.cellFromIndex(cell);
    return !options.visible(at.x + 0.5, at.z + 0.5);
  };

  // Cars appear and disappear to match the flows at this zoom, a few per frame so a zoom change never
  // swaps hundreds at once. A new car grows in; one the camera cannot see just goes.
  // Never more cars than the lanes have room for: a street packed solid could not move.
  const wanted = Math.min(desiredCars(report, cap), Math.floor((sim.net?.laneMeters ?? 0) / DRIVE.roomPerCarMeters));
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

  const net = sim.net as LaneNet;
  // Long frames are driven in short steps, so nobody jumps past a stop line or into the car ahead.
  const steps = Math.max(1, Math.ceil(dt / 0.1));
  for (let step = 0; step < steps; step += 1) drive(sim, world, net, report, dt / steps, options);

  const survivors: Vehicle[] = [];
  let seenCars = 0;
  for (const vehicle of sim.vehicles) {
    vehicle.age += dt;
    const seen = seenAt(vehicle);
    if (vehicle.leaving !== null) {
      vehicle.leaving += dt;
      if (vehicle.leaving >= VEHICLE_RULES.fadeOutSeconds || !seen) continue;
    }
    if (vehicle.arrived) {
      // Parked at the end of its route: out of sight it just goes, in sight it waits, then shrinks away.
      if (!seen) continue;
      vehicle.hold += dt;
      if (vehicle.hold >= VEHICLE_RULES.parkSeconds && vehicle.leaving === null) vehicle.leaving = 0;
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

// ---- Driving ------------------------------------------------------------------------------------

/** Who is where, front car first, for one step. */
interface Road {
  sim: VehicleSim;
  net: LaneNet;
  /** The cars in each lane of a link, the one nearest the stop line first. */
  lanes: Map<Link, Vehicle[][]>;
  /** The cars on a junction, let onto it, or with their tail still in it. */
  boxes: Map<NetNode, Vehicle[]>;
  /** The car that has waited too long at a junction: the others let it out. */
  turns: Map<NetNode, Vehicle>;
}

function readRoad(sim: VehicleSim, net: LaneNet): Road {
  const road: Road = { sim, net, lanes: new Map(), boxes: new Map(), turns: new Map() };
  const box = (node: NetNode, vehicle: Vehicle) => {
    const list = road.boxes.get(node);
    if (list) list.push(vehicle);
    else road.boxes.set(node, [vehicle]);
  };
  for (const vehicle of sim.vehicles) {
    if (vehicle.crossing) {
      box(vehicle.crossing.node, vehicle);
      continue;
    }
    let lanes = road.lanes.get(vehicle.link);
    if (!lanes) {
      lanes = vehicle.link.lanes.map(() => []);
      road.lanes.set(vehicle.link, lanes);
    }
    lanes[vehicle.lane]?.push(vehicle);
    if (vehicle.behind && vehicle.at - vehicle.link.start > vehicle.length / 2 + 0.5) vehicle.behind = null;
    if (vehicle.behind) box(vehicle.behind.node, vehicle);
    if (vehicle.cleared && vehicle.ahead) box(vehicle.ahead.node, vehicle);
    if (vehicle.waited > DRIVE.patienceSeconds) {
      const first = road.turns.get(vehicle.link.to);
      if (!first || vehicle.waited > first.waited) road.turns.set(vehicle.link.to, vehicle);
    }
  }
  for (const lanes of road.lanes.values()) for (const lane of lanes) lane.sort((a, b) => b.at - a.at);
  return road;
}

/** The crossing a car has at this node and how far along it is; before the stop line that is below zero. */
function progressAt(vehicle: Vehicle, node: NetNode): { path: Connector; at: number } | null {
  if (vehicle.crossing) return vehicle.crossing.node === node ? { path: vehicle.crossing, at: vehicle.at } : null;
  if (vehicle.ahead && vehicle.cleared && vehicle.ahead.node === node) return { path: vehicle.ahead, at: vehicle.at - vehicle.link.end };
  if (vehicle.behind && vehicle.behind.node === node) return { path: vehicle.behind, at: vehicle.behind.length + vehicle.at - vehicle.link.start };
  return null;
}

/** How far round the ring a car is from the point another way in joins it, going against the traffic. */
function ringBefore(path: Connector, at: number, join: number): number | null {
  const ring = path.ring;
  const drive = path.node.ring?.drive;
  if (!ring || !drive || at > ring.leaveAt) return null;
  const share = Math.max(0, Math.min(1, (at - ring.joinAt) / Math.max(0.01, ring.leaveAt - ring.joinAt)));
  const angle = ring.join - ring.sweep * share;
  const full = Math.PI * 2;
  const back = (((angle - join) % full) + full) % full;
  // It leaves before it gets there.
  if (back > ring.sweep * (1 - share) + 0.05 && back < full - 0.7) return null;
  return back * drive + Math.max(0, ring.joinAt - at);
}

/** May this car go onto the junction now? */
function mayGo(road: Road, vehicle: Vehicle, path: Connector): boolean {
  const { net, sim } = road;
  const node = path.node;
  const link = vehicle.link;
  const toLine = link.end - vehicle.at - vehicle.length / 2;
  const atLine = toLine < 2;
  const light = lightFor(link, sim.time);
  if (light === 'red') return false;
  // On amber only a car too close to stop goes, or one that has waited for its left turn.
  if (light === 'amber' && !(vehicle.waited > 0 && atLine) && toLine > (vehicle.speed * vehicle.speed) / (2 * DRIVE.brake)) return false;
  if (link.control === 'stop' && vehicle.stopped < DRIVE.stopSeconds) return false;

  // A ring packed full could not turn, so only so many are on it at once.
  const box = road.boxes.get(node) ?? [];
  if (node.ring && box.filter((other) => other.crossing || other.cleared).length >= Math.max(2, Math.floor((Math.PI * 2 * node.ring.drive) / DRIVE.ringRoomMeters))) return false;

  for (const other of box) {
    if (other === vehicle) continue;
    const spot = progressAt(other, node);
    if (!spot) continue;
    if (spot.path.from === link && spot.path.fromLane === vehicle.lane) continue;
    // Coming the other way round the same bend: each keeps to its own side.
    if (path.to !== link.twin && spot.path.from === path.to.twin && spot.path.to === link.twin) continue;
    if (path.ring && spot.path.ring) {
      const back = ringBefore(spot.path, spot.at, path.ring.join);
      const circle = Math.PI * 2 * (node.ring?.drive ?? 0);
      if (back !== null && (back < DRIVE.ringGapMeters + other.length / 2 || back > circle - vehicle.length - other.length / 2)) return false;
      if (spot.path.from === link && spot.at < spot.path.ring!.joinAt + other.length / 2 + DRIVE.gapMeters) return false;
      continue;
    }
    // Two lanes of one road turning the same way run side by side, but a long vehicle swings wide.
    const long = Math.max(vehicle.length, other.length) > DRIVE.longVehicleMeters && Math.abs(path.turn) > 1;
    if (long && spot.path.from === link && spot.path.to === path.to) return false;
    if (spot.path.from === link && spot.path.to === path.to && Math.sign(spot.path.fromLane - vehicle.lane) === Math.sign(spot.path.toLane - path.toLane)) continue;
    const until = conflictUntil(net, path, spot.path);
    if (until >= 0 && spot.at - other.length / 2 < until) return false;
  }

  const first = road.turns.get(node);
  if (first && first !== vehicle && first.ahead && !(first.link === link && first.lane === vehicle.lane) && lightFor(first.link, sim.time) !== 'red') {
    const canStop = toLine > (vehicle.speed * vehicle.speed) / (2 * DRIVE.brakeHard);
    if (canStop && crosses(net, path, first.ahead)) return false;
  }
  // Give way to a higher road, and turning left to whoever comes straight on, unless it takes for ever.
  if (first !== vehicle && !path.ring) {
    const mine = claim(vehicle, path);
    for (const from of node.inward) {
      if (from === link) continue;
      for (const lane of road.lanes.get(from) ?? []) {
        const other = lane[0];
        if (!other || !other.ahead || other.speed < 1 || other.leaving !== null || lightFor(from, sim.time) === 'red') continue;
        if ((from.end - other.at) / other.speed > DRIVE.yieldSeconds) continue;
        if (claim(other, other.ahead) > mine && crosses(net, path, other.ahead)) return false;
      }
    }
  }
  // Do not stop on the junction: there must be room behind the last car on the other side.
  if (node.arms > 2) {
    const tail = road.lanes.get(path.to)?.[path.toLane]?.at(-1);
    const room = tail ? tail.at - tail.length / 2 - path.to.start : Infinity;
    let coming = 0;
    for (const other of box) {
      const spot = progressAt(other, node);
      if (other !== vehicle && spot && spot.path !== other.behind && spot.path.to === path.to && spot.path.toLane === path.toLane) coming += other.length + DRIVE.gapMeters;
    }
    if (room - coming < vehicle.length + DRIVE.gapMeters && (tail || coming > 0) && (tail || coming > path.to.end - path.to.start)) return false;
  }
  return true;
}

function crosses(net: LaneNet, a: Connector, b: Connector): boolean {
  return a.to === b.to && a.toLane === b.toLane ? true : conflictUntil(net, a, b) >= 0;
}

/** Whose turn it is: a higher road first, then straight on or right before left. */
function claim(vehicle: Vehicle, path: Connector): number {
  return (vehicle.link.minor ? 0 : 2) + (path.turn < -0.5 ? 0 : 1);
}

/** The lane to come out in: the kerb lane before a right turn, the middle lane before a left, else the emptier one. */
function laneAfter(road: Road, vehicle: Vehicle, to: Link, then: Link | null): number {
  const last = to.lanes.length - 1;
  if (last === 0) return 0;
  // Turning round, each lane keeps its own circle, one inside the other.
  if (to === vehicle.link.twin) return Math.min(vehicle.lane, last);
  // Nobody changes lanes in the middle of a junction when the road simply carries on.
  if (to.lanes.length === vehicle.link.lanes.length && Math.abs(turnBetween(vehicle.link, to)) < 0.5) return vehicle.lane;
  const turn = then ? turnBetween(to, then) : 0;
  if (turn > 0.5) return 0;
  if (turn < -0.5) return last;
  const counts = to.lanes.map((_, lane) => road.lanes.get(to)?.[lane]?.length ?? 0);
  let best = Math.min(vehicle.lane, last);
  counts.forEach((count, lane) => { if (count < counts[best]) best = lane; });
  return best;
}

/** The nearest vehicle in front: metres of clear road to its back, and how fast it goes. */
function carAhead(road: Road, vehicle: Vehicle, rank: number): { gap: number; speed: number } | null {
  const half = vehicle.length / 2;
  const to = (other: Vehicle, distance: number) => ({ gap: distance - half - other.length / 2, speed: other.speed });
  const path = vehicle.crossing ?? vehicle.ahead;
  if (!vehicle.crossing) {
    const lane = road.lanes.get(vehicle.link)?.[vehicle.lane];
    if (lane && rank > 0) return to(lane[rank - 1], lane[rank - 1].at - vehicle.at);
  }
  if (!path) return null;
  const mine = vehicle.crossing ? vehicle.at : vehicle.at - vehicle.link.end;
  let best: { gap: number; speed: number } | null = null;
  const take = (found: { gap: number; speed: number }) => { if (!best || found.gap < best.gap) best = found; };
  for (const other of road.boxes.get(path.node) ?? []) {
    if (other === vehicle) continue;
    const spot = progressAt(other, path.node);
    if (!spot) continue;
    const samePath = spot.path === path;
    // Out of the same lane but another way: only until its tail has turned off.
    const sameStart = spot.path.from === path.from && spot.path.fromLane === path.fromLane && other.crossing !== null && spot.at < other.length / 2 + 3;
    if ((samePath || sameStart) && (spot.at > mine || (spot.at === mine && other.id < vehicle.id))) take(to(other, spot.at - mine));
    if (!samePath && vehicle.crossing && other.crossing && spot.path.to === path.to && spot.path.toLane === path.toLane) {
      // Both coming out into the same lane: the one with less way left is in front.
      const ahead = path.length - mine - (spot.path.length - spot.at);
      if (ahead > 0 && (!path.ring || mine > path.ring.joinAt)) take(to(other, ahead));
    }
    if (path.ring && spot.path.ring && vehicle.crossing && mine > path.ring.leaveAt - 6 && other.crossing && !samePath) {
      // Leaving the ring: do not clip a car that is only just past the way out.
      const forward = (other.x - vehicle.x) * vehicle.dx + (other.z - vehicle.z) * vehicle.dz;
      const sideways = Math.abs((other.x - vehicle.x) * -vehicle.dz + (other.z - vehicle.z) * vehicle.dx);
      if (forward > 0 && sideways < DRIVE.clearanceMeters && spot.at > spot.path.ring.joinAt) take(to(other, forward));
    }
    if (samePath || sameStart) continue;
    if (path.ring && spot.path.ring && vehicle.crossing && (other.crossing || other.behind === spot.path)) {
      // Round the ring: whoever is on it ahead, is joining it ahead, or still has a tail in it.
      const ring = path.ring;
      const theirs = spot.path.ring;
      if (mine > ring.leaveAt || spot.at > theirs.leaveAt + other.length / 2 + 0.5) continue;
      const joining = spot.at < theirs.joinAt;
      if (joining && mine < ring.joinAt) continue;
      const share = (item: NonNullable<Connector['ring']>, at: number) =>
        Math.max(0, Math.min(1, (at - item.joinAt) / Math.max(0.01, item.leaveAt - item.joinAt)));
      const left = ring.sweep * (1 - share(ring, mine));
      const full = Math.PI * 2;
      const from = ring.join - ring.sweep * share(ring, mine);
      const front = (((from - (theirs.join - theirs.sweep * share(theirs, spot.at))) % full) + full) % full;
      const drive = path.node.ring?.drive ?? 1;
      const toJoin = Math.max(0, ring.joinAt - mine);
      // Side by side at the way in: whoever is nearer the point where the two ways meet goes first.
      const back = (full - front) * drive;
      if (toJoin > 0 && back < toJoin && back <= theirs.sweep * (1 - share(theirs, spot.at)) * drive) {
        take(to(other, toJoin - back));
        continue;
      }
      // One that has just passed my way out is still in front of my nose.
      if (front > left + (other.length / 2 + 2) / drive) continue;
      const distance = front * drive + toJoin + Math.max(0, spot.at - theirs.leaveAt) - Math.max(0, theirs.joinAt - spot.at);
      if (distance > 0) take(to(other, distance));
    }
  }
  const tail = road.lanes.get(path.to)?.[path.toLane]?.at(-1);
  if (tail && tail !== vehicle) take(to(tail, path.length - mine + tail.at - path.to.start));
  return best;
}

/** One short step of everybody's driving. */
function drive(sim: VehicleSim, world: TerrainWorld, net: LaneNet, report: TrafficReport, dt: number, options: StepOptions): void {
  sim.time += dt;
  const m = world.cellMeters;
  const road = readRoad(sim, net);
  const ranks = new Map<Vehicle, number>();
  for (const lanes of road.lanes.values()) for (const lane of lanes) lane.forEach((vehicle, i) => ranks.set(vehicle, i));

  for (const vehicle of sim.vehicles) {
    if (vehicle.arrived || vehicle.leaving !== null) {
      vehicle.speed = 0;
      vehicle.braking = false;
      continue;
    }
    const seen = !options.visible || options.visible(vehicle.x / m, vehicle.z / m);
    const link = vehicle.link;
    const rank = ranks.get(vehicle) ?? 0;
    const half = vehicle.length / 2;
    const cell = world.cellIndex(Math.floor(vehicle.x / m), Math.floor(vehicle.z / m));
    // A jam shows: the busier the model says this road is, the slower the cars on it.
    const slow = Math.max(DRIVE.jamSpeedShare, 1 / Math.sqrt(report.factors.get(cell) ?? 1));
    let target = (vehicle.crossing ? vehicle.crossing.speed : link.speed) * slow;
    const stopWithin = (distance: number, end = 0) => { target = Math.min(target, Math.sqrt(end * end + 2 * DRIVE.brake * Math.max(0, distance))); };
    let limit = Infinity;

    if (!vehicle.crossing) {
      if (!vehicle.next) vehicle.next = vehicle.loop ? vehicle.loop[(vehicle.loopAt + 1) % vehicle.loop.length] : pickNext(link, vehicle.lane, sim.random);
      const toLine = link.end - vehicle.at - half;
      const brakeWay = (vehicle.speed * vehicle.speed) / (2 * DRIVE.brake);
      if (rank === 0 && vehicle.next && toLine < brakeWay + 12) {
        if (!vehicle.cleared) {
          const then = vehicle.loop ? vehicle.loop[(vehicle.loopAt + 2) % vehicle.loop.length] : null;
          vehicle.ahead ??= connector(net, link, vehicle.lane, vehicle.next, laneAfter(road, vehicle, vehicle.next, then));
          if (mayGo(road, vehicle, vehicle.ahead)) {
            vehicle.cleared = true;
            const box = road.boxes.get(link.to);
            if (box) box.push(vehicle);
            else road.boxes.set(link.to, [vehicle]);
          }
        } else if (toLine > brakeWay && lightFor(link, sim.time) !== 'green' && link.control === 'signal') {
          // The light changed while there is still room to stop.
          vehicle.cleared = false;
        }
        if (vehicle.ahead) stopWithin(toLine, vehicle.ahead.speed);
      }
      if (!vehicle.cleared) {
        limit = Math.max(0, toLine);
        stopWithin(toLine - 0.3);
        if (rank === 0 && toLine < 2 && vehicle.speed < 0.3) {
          vehicle.stopped += dt;
          if (lightFor(link, sim.time) !== 'red') vehicle.waited += dt;
          if (vehicle.lineId === null && vehicle.waited > DRIVE.giveUpSeconds) vehicle.leaving = 0;
          else if (vehicle.waited > DRIVE.rerouteSeconds && vehicle.lineId === null && sim.random() < dt) {
            // The way it wants stays full: try another.
            vehicle.next = pickNext(link, vehicle.lane, sim.random);
            vehicle.ahead = null;
          }
        }
      }
    } else {
      stopWithin(vehicle.crossing.length - vehicle.at + 4, vehicle.crossing.to.speed);
    }

    const front = carAhead(road, vehicle, rank);
    if (front) {
      stopWithin(front.gap - DRIVE.gapMeters, front.speed);
      limit = Math.min(limit, Math.max(0, front.gap - 0.4));
    }
    // A car out of sight rolls to a stop at the end of its drive; one the camera sees drives on.
    const parks = vehicle.lineId === null && !(options.visible && seen) && !vehicle.crossing;
    if (parks) target = Math.min(target, Math.max(1.5, Math.sqrt(2 * DRIVE.brake * Math.max(0, vehicle.left))));
    if (options.giveWay && seen && options.giveWay(vehicle.x / m, vehicle.z / m)) target = 0;

    // Off gently, on the brakes harder the later it is, and never through the car ahead.
    const before = vehicle.speed;
    if (target > before) vehicle.speed = Math.min(target, before + DRIVE.accelerate * dt);
    else vehicle.speed = Math.max(target, before - DRIVE.brakeHard * dt);
    const move = Math.min(vehicle.speed * dt, limit);
    if (move < vehicle.speed * dt) vehicle.speed = Math.max(0, Math.min(vehicle.speed, move / Math.max(dt, 1e-6)));
    vehicle.braking = vehicle.speed < before - DRIVE.accelerate * 0.3 * dt || vehicle.speed < 0.2;
    vehicle.at += move;
    vehicle.driven += move;
    vehicle.left -= move;

    if (parks && vehicle.left <= 0 && vehicle.at < link.end - half) vehicle.arrived = true;
    // Nowhere to go from the end of this road: it parks there.
    if (!vehicle.crossing && !vehicle.next && link.end - vehicle.at - half < 1 && vehicle.speed < 0.5) vehicle.arrived = true;
    cross(vehicle);
    place(vehicle);
  }
}

/** Onto the junction when it passes its line, and off it on the other side. */
function cross(vehicle: Vehicle): void {
  if (!vehicle.crossing && vehicle.cleared && vehicle.ahead && vehicle.at >= vehicle.link.end) {
    vehicle.at -= vehicle.link.end;
    vehicle.crossing = vehicle.ahead;
    vehicle.ahead = null;
    vehicle.behind = null;
    vehicle.cleared = false;
    vehicle.waited = 0;
    vehicle.stopped = 0;
  }
  const path = vehicle.crossing;
  if (path && vehicle.at >= path.length) {
    vehicle.at = path.to.start + vehicle.at - path.length;
    vehicle.link = path.to;
    vehicle.lane = path.toLane;
    vehicle.crossing = null;
    vehicle.behind = path;
    vehicle.next = null;
    if (vehicle.loop) vehicle.loopAt = (vehicle.loopAt + 1) % vehicle.loop.length;
  }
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
  /** Its brake lights are on. */
  braking: boolean;
}

/**
 * The pose of every vehicle on screen. `worldToScene` converts a cell centre to scene metres; the
 * caller keeps the scene's own offset, so this file never depends on the render.
 */
export function vehiclePoses(
  _world: TerrainWorld,
  sim: VehicleSim,
  toScene: (x: number, z: number) => { x: number; z: number },
  groundAt: (x: number, z: number) => number,
): VehiclePose[] {
  return sim.vehicles.map((vehicle) => {
    const point = toScene(vehicle.x, vehicle.z);
    return {
      id: vehicle.id,
      kind: vehicle.kind,
      x: point.x,
      y: groundAt(vehicle.x, vehicle.z) + 0.15,
      z: point.z,
      yaw: Math.atan2(vehicle.dx, vehicle.dz),
      length: vehicle.length,
      width: vehicle.width,
      height: vehicle.height,
      color: vehicle.color,
      grow: vehicleGrow(vehicle),
      braking: vehicle.braking,
    };
  });
}

/** The loco count, for the developer panel and the tests. */
export function vehicleTotals(sim: VehicleSim): { cars: number; buses: number; waiting: number } {
  let buses = 0;
  let waiting = 0;
  for (const vehicle of sim.vehicles) {
    if (vehicle.lineId !== null) buses += 1;
    if (vehicle.speed < 0.3 && !vehicle.arrived && vehicle.leaving === null) waiting += 1;
  }
  return { cars: sim.vehicles.length - buses, buses, waiting };
}
