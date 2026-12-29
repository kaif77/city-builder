/**
 * Traffic (Phase 11, P-11.1/P-11.2 — `traffic.md`, approved 2026-11-19).
 *
 * What the model does, in plain words:
 *
 * 1. Every employed person living in the city drives to the nearest workplace that has room, down the
 *    streets. A trip shorter than `trips.walkMaxCells` is walked instead, so a small city is not a car
 *    park; a share of the rest rides the bus once a line serves them (`transit.ts`).
 * 2. Every road cell counts how many cars use it in the peak hour. That count is compared with the road
 *    type's approved capacity through the BPR curve: `factor = 1 + 0.15 × (flow / capacity)⁴`.
 * 3. A person's commute is the free-flow minutes of their route times the congestion factor of each
 *    cell they pass. That is the number approval, the advisor, the Townsfolk panel and the feed read.
 *
 * The **jobs** decision (owner answer 4a, 2026-11-19) stays on the free-flow model in `population.ts`:
 * a jam never takes someone's job away. Only the reported commute changes.
 *
 * Flows are never saved: the report is rebuilt from the roads, the buildings and the bus lines, at most
 * once an hour (or whenever the city changes shape).
 */
import { decisionFactor, decisionKey } from './decisionEffects';
import { CELL_METERS, type TerrainWorld } from './world';
import balance from '../data/balance.json';
import trafficConfig from '../data/traffic.json';
import { cityPolicyPercent } from './policies';
import { populationReport } from './population';

/** The approved demand numbers, read straight from the data so this module never depends on load order. */
const DEMAND_RULES = balance.demand;
import { roadBesideCells } from './services';
import { transitReport } from './transit';
import {
  TRAFFIC_RULES,
  carCapacity,
  carRoad,
  carTypeAt,
  cellMinutes,
  curbSpaces,
  neighboursOf,
  pathMinutes,
  roadPath,
} from './roadWalk';
import { controlCapacityFactor } from './trafficControl';
import { weatherEffectsOf, weatherOf } from './weather';
import { publishCongestion } from './congestionState';

export type JamLevel = 'clear' | 'busy' | 'slow' | 'jammed';

export const CONGESTION_RULES = TRAFFIC_RULES;

/** How far a person will drive to work, in cells: the approved 60-minute commute at a minute a cell. */
export const COMMUTE_LIMIT_CELLS = Math.round(
  (DEMAND_RULES.commuteMinutes * DEMAND_RULES.metersPerMinute) / CELL_METERS,
);

/** The BPR curve: an empty road is 1, a full one `1 + alpha`, and a jammed one explodes. */
export function bprFactor(flow: number, capacity: number): number {
  if (flow <= 0) return 1;
  if (capacity <= 0) return TRAFFIC_RULES.levels.jammed * 2;
  const { alpha, exponent } = TRAFFIC_RULES.bpr;
  return 1 + alpha * Math.pow(flow / capacity, exponent);
}

export function jamLevel(factor: number): JamLevel {
  const levels = TRAFFIC_RULES.levels;
  if (factor >= levels.jammed) return 'jammed';
  if (factor >= levels.slow) return 'slow';
  if (factor >= levels.busy) return 'busy';
  return 'clear';
}

export interface HomeCommute {
  /** Congested minutes of the trip, or 0 when the person found no road at all. */
  minutes: number;
  /** No street joins this home to any workplace. */
  failed: boolean;
  /** Too short to bother driving. */
  walk: boolean;
}

export interface TrafficReport {
  /** Car trips in the peak hour. */
  trips: number;
  walkTrips: number;
  failedTrips: number;
  /** Vehicles an hour on each drivable cell. */
  flows: Map<number, number>;
  /** The BPR multiplier on each drivable cell. */
  factors: Map<number, number>;
  /** The congested commute, averaged over everyone who works, in minutes. */
  commuteMinutes: number;
  byHome: Record<string, HomeCommute>;
  /** Share of drivable cells that are busier than clear. */
  busyShare: number;
  /** How many drivable cells are busier than clear (the layer's headline). */
  busyCells: number;
  jammedCells: number;
  roadCells: number;
  worst: { cell: number; flow: number; capacity: number; factor: number } | null;
  parking: { needed: number; spaces: number; short: number; walkMinutes: number; approval: number };
  /** Riders a day the buses carry (from `transit.ts`), and their share of the commuters. */
  bus: { riders: number; share: number };
}

const cache = new WeakMap<TerrainWorld, { key: string; report: TrafficReport }>();

/**
 * The city's average drive to work, jams included: the one number approval, the Traffic layer, Townsfolk, the
 * advisors and the headlines all show (play-test 42: a headline said 45 minutes and the layer 26.8).
 */
export function cityCommuteMinutes(world: TerrainWorld): number {
  const crowd = populationReport(world);
  if (crowd.employed <= 0) return 0;
  const report = trafficReport(world);
  return report.roadCells > 0 ? report.commuteMinutes : crowd.commuteMinutes;
}

export function resetTrafficCache(): void {
  // A WeakMap cannot be cleared, so tests ask for a fresh solve by changing the world's key instead;
  // this exists so a caller can force the next read to rebuild (the world object stays the same).
  forced = 0;
}

let forced = 0;

function cacheKey(world: TerrainWorld): string {
  const sky = weatherOf(world);
  return [
    forced,
    world.roads.version,
    world.buildings.length,
    world.population,
    world.transit?.version ?? 0,
    world.trafficControlVersion ?? 0,
    world.wreckedCells.size,
    // The sky is part of the solve: rain, snow, fog and storms take road capacity away (§19), and
    // nothing else in this key moves when the weather does.
    sky.state,
    decisionKey(world),
    sky.cosmetic ? 'look' : 'effect',
    world.economy.policies.city.includes('freeTransit'),
  ].join('|');
}

/** Solve the traffic for this city (cached until the roads, buildings, buses or controls change). */
export function trafficReport(world: TerrainWorld): TrafficReport {
  const key = cacheKey(world);
  const hit = cache.get(world);
  if (hit && hit.key === key) return hit.report;
  const report = solve(world);
  cache.set(world, { key, report });
  return report;
}

function solve(world: TerrainWorld): TrafficReport {
  const people = populationReport(world);
  const bus = transitReport(world);
  // The cap is data (`traffic.json → shareCap`), because the Car-free badge's target must stay
  // inside it (achievements.md §19).
  const busShare = Math.min(trafficConfig.shareCap, bus.share);
  // A concert in the park brings cars that day.
  const tough = (world.meta.mode === 'tough' ? TRAFFIC_RULES.trips.toughTripFactor : 1) * decisionFactor(world, 'traffic');
  // Free transit takes some cars off the streets on top of the people it puts on the bus (policies.md §19).
  const freeTransit = 1 + cityPolicyPercent(world, 'freeTransit', 'traffic') / 100;

  // Every drivable cell, with its capacity after the junction controls.
  const cells: number[] = [];
  const capacity = new Map<number, number>();
  for (const index of world.roadCells) {
    if (!carRoad(world, index)) continue;
    const typeId = carTypeAt(world, index);
    if (!typeId) continue;
    cells.push(index);
    capacity.set(index, carCapacity(typeId) * controlCapacityFactor(world, index));
  }

  const buildings = world.buildings;
  const byId = new Map(buildings.map((building) => [building.id, building]));

  // Destinations: every workplace with a filled job.
  const destinations = new Set<number>();
  for (const row of Object.values(people.byWorkplace)) {
    if (!row || row.filled <= 0) continue;
    const building = byId.get(row.buildingId);
    if (!building) continue;
    for (const tile of roadBesideCells(world, building)) {
      const index = world.cellIndex(tile.x, tile.z);
      if (carRoad(world, index)) destinations.add(index);
    }
  }

  // One walk out from every workplace, so each home can find its nearest job road and the way back.
  const dist = new Map<number, number>();
  const prev = new Map<number, number>();
  const queue: number[] = [];
  for (const cell of destinations) {
    dist.set(cell, 0);
    prev.set(cell, -1);
    queue.push(cell);
  }
  let head = 0;
  while (head < queue.length) {
    const current = queue[head];
    head += 1;
    const here = dist.get(current) ?? 0;
    if (here >= COMMUTE_LIMIT_CELLS) continue;
    for (const next of neighboursOf(world, current)) {
      if (dist.has(next)) continue;
      dist.set(next, here + 1);
      prev.set(next, current);
      queue.push(next);
    }
  }

  let spaces = 0;
  for (const cell of destinations) {
    const typeId = carTypeAt(world, cell);
    if (typeId) spaces += curbSpaces(typeId);
  }

  const flows = new Map<number, number>();
  const byHome: Record<string, HomeCommute> = {};
  const paths = new Map<string, number[]>();
  let trips = 0;
  let walkTrips = 0;
  let failedTrips = 0;
  let carCommuters = 0;
  let walkMinutes = 0;
  let walkWeight = 0;

  for (const building of buildings) {
    if (building.typeId !== 'homes' || building.state !== 'built') continue;
    const frontage = roadBesideCells(world, building)
      .map((tile) => world.cellIndex(tile.x, tile.z))
      .filter((index) => carRoad(world, index));
    // A home with no drivable street at its door is the disconnected neighbourhood of §4. Its people
    // cannot get anywhere, whether or not the city has jobs at all.
    if (frontage.length === 0) {
      byHome[building.id] = { minutes: 0, failed: true, walk: false };
      failedTrips += building.residents;
      continue;
    }
    const employed = people.byHome[building.id]?.employed ?? 0;
    if (employed <= 0) continue;

    let best: number | null = null;
    let bestDist = Infinity;
    for (const index of frontage) {
      const d = dist.get(index);
      if (d !== undefined && d < bestDist) {
        bestDist = d;
        best = index;
      }
    }
    if (best === null) continue;

    const path: number[] = [];
    for (let cell = best; cell !== -1; cell = prev.get(cell) ?? -1) path.push(cell);
    if (path.length <= TRAFFIC_RULES.trips.walkMaxCells) {
      walkTrips += employed;
      const minutes = pathMinutes(world, path);
      walkMinutes += minutes * employed;
      walkWeight += employed;
      byHome[building.id] = { minutes: Math.round(minutes * 10) / 10, failed: false, walk: true };
      continue;
    }

    const drivers = employed * (1 - busShare) * tough * freeTransit;
    trips += drivers;
    carCommuters += employed;
    for (const cell of path) flows.set(cell, (flows.get(cell) ?? 0) + drivers);
    paths.set(building.id, path);
  }

  const factors = new Map<number, number>();
  let busy = 0;
  let jammedCells = 0;
  let worst: TrafficReport['worst'] = null;
  // Seasons & weather (§2): rain, snow, fog and storms take road capacity away, which is how the
  // approved "−5 % speed" rows read on a BPR curve. A clear day is × 1.
  const weatherCapacity = weatherEffectsOf(weatherOf(world)).traffic;
  for (const cell of cells) {
    const flow = flows.get(cell) ?? 0;
    const cap = (capacity.get(cell) ?? 0) * weatherCapacity;
    const factor = bprFactor(flow, cap);
    factors.set(cell, factor);
    if (jamLevel(factor) !== 'clear') busy += 1;
    if (jamLevel(factor) === 'jammed') jammedCells += 1;
    if (flow > 0 && (!worst || factor > worst.factor)) worst = { cell, flow, capacity: cap, factor };
  }

  let commuteSum = walkMinutes;
  let commuteWeight = walkWeight;
  for (const [buildingId, path] of paths) {
    let minutes = 0;
    for (const cell of path) {
      const typeId = carTypeAt(world, cell);
      if (!typeId) continue;
      minutes += cellMinutes(typeId) * (factors.get(cell) ?? 1);
    }
    const employed = people.byHome[buildingId]?.employed ?? 0;
    commuteSum += minutes * employed;
    commuteWeight += employed;
    byHome[buildingId] = { minutes: Math.round(minutes * 10) / 10, failed: false, walk: false };
  }

  const needed = carCommuters;
  const short = Math.max(0, needed - spaces);
  const parking = {
    needed,
    spaces,
    short,
    walkMinutes:
      short > 0 && needed > 0
        ? Math.round(
            Math.min(TRAFFIC_RULES.parking.maxShortageWalkMinutes, (short / needed) * TRAFFIC_RULES.parking.maxShortageWalkMinutes) * 10,
          ) / 10
        : 0,
    approval: short > 0 ? TRAFFIC_RULES.parking.shortageApproval : 0,
  };

  // Leave the answer where the pollution pass can read it without importing this file (P-11.5).
  publishCongestion(
    world,
    factors,
    [world.roads.version, world.trafficControlVersion ?? 0, world.buildings.length, world.population].join('|'),
  );

  return {
    trips: Math.round(trips),
    walkTrips,
    failedTrips,
    flows,
    factors,
    commuteMinutes: commuteWeight > 0 ? Math.round((commuteSum / commuteWeight) * 10) / 10 : 0,
    byHome,
    busyShare: cells.length > 0 ? Math.round((busy / cells.length) * 1000) / 1000 : 0,
    busyCells: busy,
    jammedCells,
    roadCells: cells.length,
    worst,
    parking,
    bus: { riders: bus.riders, share: busShare },
  };
}

/** The congestion multiplier on one road cell (1 = free flow). */
export function congestionFactorAt(world: TerrainWorld, index: number): number {
  return trafficReport(world).factors.get(index) ?? 1;
}

/** Minutes to drive from one road cell to another with today's traffic, or null when no road joins them. */
export function travelMinutes(world: TerrainWorld, from: number, to: number): number | null {
  const path = roadPath(world, from, to, COMMUTE_LIMIT_CELLS * 4);
  if (!path) return null;
  const report = trafficReport(world);
  let minutes = 0;
  for (const cell of path) {
    const typeId = carTypeAt(world, cell);
    if (!typeId) continue;
    minutes += cellMinutes(typeId) * (report.factors.get(cell) ?? 1);
  }
  return Math.round(minutes * 10) / 10;
}

/**
 * The advice line under the traffic layer: what the player should look at right now.
 * The key is an i18n key; the panel adds the numbers.
 */
export function trafficAdviceKey(report: TrafficReport): string {
  if (report.failedTrips > 0) return 'traffic.advice.disconnected';
  if (report.jammedCells > 0) return 'traffic.advice.jammed';
  if (report.busyShare >= 0.25) return 'traffic.advice.busy';
  // A village of one street is not a parking crisis: only a real crowd of parked cars earns the line.
  if (report.parking.short >= 25) return 'traffic.advice.parking';
  return 'traffic.advice.clear';
}

/** The layer's value per road cell: 0 is free flow, 1 is jammed, -1 is not a road. */
export function trafficLayerValue(world: TerrainWorld, index: number): number {
  if (!world.roadCells.has(index)) return -1;
  const factor = congestionFactorAt(world, index);
  const levels = TRAFFIC_RULES.levels;
  const t = (factor - 1) / (levels.jammed - 1);
  return Math.max(0, Math.min(1, t));
}
