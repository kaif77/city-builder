/**
 * Buses (Phase 11, P-11.4 — `public-transport.md`, approved 2026-11-19; bus rows only, tram and metro
 * are Phase 11B).
 *
 * A bus line is an ordered list of stops on road cells, a number of vehicles and a fare. Everything the
 * line card shows is worked out from those three things and the city's people:
 *
 * - **Round trip** = the drive from stop to stop and back, plus a dwell at every stop.
 * - **Headway** = round trip ÷ vehicles, so six buses on a 70-minute loop are "every 12 min".
 * - **Riders** = the people who live within a walk of the line, capped by how many seats the buses
 *   actually offer in a day, and lowered as the fare rises (the approved elasticity).
 * - **Money** = riders × fare in, vehicles and stops out.
 *
 * Stops and lines are saved with the city (version 20). Nothing here writes to the render or the UI.
 */
import { decisionFactor, decisionKey } from './decisionEffects';
import { redoCheck } from './redoCheck';
import transitData from '../data/transit.json';
import type { Command } from './commands';
import { type TerrainWorld, type TileCoord } from './world';
import { cityPolicyPercent } from './policies';
import { populationReport } from './population';
import { carRoad, carTypeAt, cellMinutes, roadPath } from './roadWalk';

export const TRANSIT_RULES = transitData;
export const BUS_RULES = transitData.modes.bus;
export const TRANSIT_MODES = Object.keys(transitData.modes) as Array<'bus' | 'tram' | 'metro'>;

/** The tool that places a bus stop (P-11.4), and the one that claims stops for a new line. */
export const BUS_STOP_TOOL = 'busStop';
export const LINE_PICK_TOOL = 'busLine';

export interface BusStop {
  id: string;
  /** Cell centre in metres, for the render and the map. */
  x: number;
  z: number;
  /** The road cell it stands on. */
  cell: number;
  builtDay: number;
}

export interface BusLine {
  id: string;
  mode: 'bus';
  stops: string[];
  vehicles: number;
  color: string;
  fare: number;
  paused: boolean;
  builtDay: number;
}

export interface TransitState {
  stops: BusStop[];
  lines: BusLine[];
  nextStop: number;
  nextLine: number;
  version: number;
}

export function transitState(world: TerrainWorld): TransitState {
  if (!world.transit) {
    world.transit = { stops: [], lines: [], nextStop: 1, nextLine: 1, version: 1 };
  }
  return world.transit;
}

/** A copy deep enough to undo an edit exactly. */
export function snapshotTransit(world: TerrainWorld): TransitState {
  const state = transitState(world);
  return {
    stops: state.stops.map((stop) => ({ ...stop })),
    lines: state.lines.map((line) => ({ ...line, stops: [...line.stops] })),
    nextStop: state.nextStop,
    nextLine: state.nextLine,
    version: state.version,
  };
}

export function restoreTransit(world: TerrainWorld, snapshot: TransitState): void {
  world.transit = {
    stops: snapshot.stops.map((stop) => ({ ...stop })),
    lines: snapshot.lines.map((line) => ({ ...line, stops: [...line.stops] })),
    nextStop: snapshot.nextStop,
    nextLine: snapshot.nextLine,
    version: (snapshot.version ?? 1) + 1,
  };
}

function touched(world: TerrainWorld): void {
  const state = transitState(world);
  state.version += 1;
  world.transitVersion = (world.transitVersion ?? 0) + 1;
}

export function stopAtCell(world: TerrainWorld, cell: number): BusStop | undefined {
  return transitState(world).stops.find((stop) => stop.cell === cell);
}

export function stopById(world: TerrainWorld, id: string): BusStop | undefined {
  return transitState(world).stops.find((stop) => stop.id === id);
}

/** The tile in reach of the pointer that `fits`, nearest first; a click beside the road means the road (play-test 53). */
function nearestCell(world: TerrainWorld, tile: TileCoord, reach: number, fits: (cell: number) => boolean): TileCoord | null {
  let best: { tile: TileCoord; away: number } | null = null;
  for (let dz = -reach; dz <= reach; dz += 1) {
    for (let dx = -reach; dx <= reach; dx += 1) {
      const x = tile.x + dx;
      const z = tile.z + dz;
      const away = dx * dx + dz * dz;
      if (!world.inBounds(x, z) || (best && away >= best.away) || !fits(world.cellIndex(x, z))) continue;
      best = { tile: { x, z }, away };
    }
  }
  return best?.tile ?? null;
}

/** Where a stop will stand for a click here: on the road beside the pointer when the pointer just missed it. */
export function stopTile(world: TerrainWorld, tile: TileCoord): TileCoord {
  return nearestCell(world, tile, transitData.pick.stopSnapTiles, (cell) => carRoad(world, cell)) ?? tile;
}

/** The stop a click means while a line is being made. */
export function stopNear(world: TerrainWorld, tile: TileCoord): BusStop | undefined {
  const at = nearestCell(world, tile, transitData.pick.lineSnapTiles, (cell) => stopAtCell(world, cell) !== undefined);
  return at ? stopAtCell(world, world.cellIndex(at.x, at.z)) : undefined;
}

export interface StopPlan {
  allowed: boolean;
  reasonKey?: string;
  reasonVars?: Record<string, string | number>;
  cost: number;
  cell: number | null;
}

/**
 * May a bus stop stand on this tile? It needs a road, the stop price, and no other stop on the same
 * cell. Locked behind the bus unlock (1,000 residents) like every other card.
 */
export function planStop(
  world: TerrainWorld,
  tile: TileCoord | null,
  options: { money?: number | null; mode?: string; residents?: number } = {},
): StopPlan {
  const mode = options.mode ?? world.meta.mode;
  const cost = mode === 'sandbox' ? 0 : BUS_RULES.stopCost;
  if (!tile) return { allowed: false, reasonKey: 'msg.place.offMap', cost, cell: null };
  if (!world.inBounds(tile.x, tile.z)) return { allowed: false, reasonKey: 'msg.place.offMap', cost, cell: null };
  const cell = world.cellIndex(tile.x, tile.z);
  const residents = options.residents ?? world.population;
  if (mode !== 'sandbox' && residents < BUS_RULES.unlockResidents) {
    return { allowed: false, reasonKey: 'msg.lock.population', reasonVars: { n: BUS_RULES.unlockResidents }, cost, cell };
  }
  if (!carRoad(world, cell)) return { allowed: false, reasonKey: 'msg.transit.needsRoad', cost, cell };
  if (stopAtCell(world, cell)) return { allowed: false, reasonKey: 'msg.transit.stopHere', cost, cell };
  const money = options.money ?? world.treasury ?? 0;
  if (mode !== 'sandbox' && money < cost) return { allowed: false, reasonKey: 'msg.place.money', cost, cell };
  return { allowed: true, cost, cell };
}

export function addStop(world: TerrainWorld, tile: TileCoord, day = 1): BusStop | null {
  const plan = planStop(world, tile, { mode: 'sandbox' });
  if (!plan.allowed || plan.cell === null) return null;
  const state = transitState(world);
  const stop: BusStop = {
    id: `stop-${state.nextStop}`,
    x: tile.x * world.cellMeters + world.cellMeters / 2,
    z: tile.z * world.cellMeters + world.cellMeters / 2,
    cell: plan.cell,
    builtDay: day,
  };
  state.nextStop += 1;
  state.stops.push(stop);
  touched(world);
  return stop;
}

/** Take a stop off the map. Every line that used it loses it (and says so on its card). */
export function removeStop(world: TerrainWorld, stopId: string): BusStop | null {
  const state = transitState(world);
  const index = state.stops.findIndex((stop) => stop.id === stopId);
  if (index < 0) return null;
  const [stop] = state.stops.splice(index, 1);
  for (const line of state.lines) line.stops = line.stops.filter((id) => id !== stopId);
  touched(world);
  return stop;
}

/** A stop whose road has gone (bulldozed or wrecked). The line is suspended until it is fixed. */
export function stopIsGone(world: TerrainWorld, stop: BusStop): boolean {
  return !carRoad(world, stop.cell);
}

export function lineStops(world: TerrainWorld, line: BusLine): BusStop[] {
  return line.stops.map((id) => stopById(world, id)).filter((stop): stop is BusStop => !!stop);
}

/** The drive a bus makes, stop to stop and back, or null when a leg has no road. */
export function lineRoute(world: TerrainWorld, line: BusLine): { cells: number[]; legs: number } | null {
  const stops = lineStops(world, line);
  if (stops.length < TRANSIT_RULES.minStops) return null;
  const cells: number[] = [];
  let legs = 0;
  for (let index = 0; index < stops.length - 1; index += 1) {
    const leg = roadPath(world, stops[index].cell, stops[index + 1].cell, 1024);
    if (!leg) return null;
    legs += 1;
    for (const cell of leg) if (cells[cells.length - 1] !== cell) cells.push(cell);
  }
  return { cells, legs };
}

/** One full circle in minutes: out, dwell at every stop, and back. */
export function lineRoundTripMinutes(world: TerrainWorld, line: BusLine): number | null {
  const route = lineRoute(world, line);
  if (!route) return null;
  let minutes = 0;
  for (const cell of route.cells) {
    const typeId = carTypeAt(world, cell);
    if (typeId) minutes += cellMinutes(typeId);
  }
  const stops = lineStops(world, line).length;
  return Math.round((minutes * 2 + stops * BUS_RULES.dwellMinutes) * 10) / 10;
}

/** "Every N minutes": the round trip shared out between the buses on it. */
export function headwayMinutes(roundTrip: number | null, vehicles: number): number {
  if (!roundTrip || roundTrip <= 0) return 0;
  return Math.max(1, Math.round(roundTrip / Math.max(1, vehicles)));
}

export interface LinePlan {
  allowed: boolean;
  reasonKey?: string;
}

/** A line needs at least two stops, and the city may not hold more lines than the spec allows. */
export function planLine(world: TerrainWorld, stopIds: string[]): LinePlan {
  if (stopIds.length < TRANSIT_RULES.minStops) return { allowed: false, reasonKey: 'msg.transit.twoStops' };
  if (transitState(world).lines.length >= TRANSIT_RULES.maxLines) {
    return { allowed: false, reasonKey: 'msg.transit.tooManyLines' };
  }
  return { allowed: true };
}

export function createLine(world: TerrainWorld, stopIds: string[], day = 1): BusLine | null {
  const plan = planLine(world, stopIds);
  if (!plan.allowed) return null;
  const state = transitState(world);
  const line: BusLine = {
    id: `line-${state.nextLine}`,
    mode: 'bus',
    stops: [...stopIds],
    vehicles: 2,
    color: (TRANSIT_RULES.colors as string[])[(state.nextLine - 1) % TRANSIT_RULES.colors.length],
    fare: BUS_RULES.defaultFare,
    paused: false,
    builtDay: day,
  };
  state.nextLine += 1;
  state.lines.push(line);
  touched(world);
  return line;
}

export function setLineVehicles(world: TerrainWorld, lineId: string, vehicles: number): void {
  const line = transitState(world).lines.find((row) => row.id === lineId);
  if (!line) return;
  line.vehicles = Math.max(1, Math.min(TRANSIT_RULES.maxVehiclesPerLine, Math.round(vehicles)));
  touched(world);
}

export function setLineFare(world: TerrainWorld, lineId: string, fare: number): void {
  const line = transitState(world).lines.find((row) => row.id === lineId);
  if (!line) return;
  line.fare = Math.max(BUS_RULES.minFare, Math.min(BUS_RULES.maxFare, Math.round(fare)));
  touched(world);
}

export function setLinePaused(world: TerrainWorld, lineId: string, paused: boolean): void {
  const line = transitState(world).lines.find((row) => row.id === lineId);
  if (!line) return;
  line.paused = paused;
  touched(world);
}

export function deleteLine(world: TerrainWorld, lineId: string): BusLine | null {
  const state = transitState(world);
  const index = state.lines.findIndex((row) => row.id === lineId);
  if (index < 0) return null;
  const [line] = state.lines.splice(index, 1);
  touched(world);
  return line;
}

/**
 * One transit edit as one undo step (public-transport.md §11). The change has already been applied
 * when this is called; the command carries the snapshot on both sides and the money it moved.
 */
export function transitEditCommand(world: TerrainWorld, labelKey: string, run: () => void): Command {
  const before = snapshotTransit(world);
  const beforeMoney = world.treasury;
  const beforeVersion = world.transitVersion ?? 0;
  run();
  const after = snapshotTransit(world);
  // The command moves what the edit cost, never the whole balance: days may pass before an undo.
  const spent = (beforeMoney ?? 0) - (world.treasury ?? 0);
  const pay = (sign: 1 | -1) => {
    if (world.treasury === null || spent === 0) return;
    world.treasury = Math.round((world.treasury - sign * spent) * 100) / 100;
  };
  return {
    labelKey,
    moneyDelta: spent,
    canRedo: () => redoCheck(world, [], spent),
    do: () => {
      world.transit = {
        stops: after.stops.map((stop) => ({ ...stop })),
        lines: after.lines.map((line) => ({ ...line, stops: [...line.stops] })),
        nextStop: after.nextStop,
        nextLine: after.nextLine,
        version: after.version,
      };
      world.transitVersion = (world.transitVersion ?? 0) + 1;
      pay(1);
    },
    undo: () => {
      world.transit = {
        stops: before.stops.map((stop) => ({ ...stop })),
        lines: before.lines.map((line) => ({ ...line, stops: [...line.stops] })),
        nextStop: before.nextStop,
        nextLine: before.nextLine,
        version: beforeVersion,
      };
      world.transitVersion = (world.transitVersion ?? 0) + 1;
      pay(-1);
    },
  };
}

/** Why a line is not running (empty when it is fine). Keys, in the order the card lists them. */
export function lineWarnings(world: TerrainWorld, line: BusLine): string[] {
  const warnings: string[] = [];
  const stops = lineStops(world, line);
  if (line.stops.length < TRANSIT_RULES.minStops) warnings.push('msg.transit.twoStops');
  if (line.stops.some((id) => !stopById(world, id))) warnings.push('msg.transit.stopGone');
  if (stops.some((stop) => stopIsGone(world, stop))) warnings.push('msg.transit.stopGone');
  if (!lineRoute(world, line) && warnings.length === 0) warnings.push('msg.transit.noRoute');
  return warnings;
}

export type LineStatus = 'active' | 'suspended' | 'paused' | 'draft';

export interface LineReport {
  id: string;
  color: string;
  stopCount: number;
  vehicles: number;
  fare: number;
  status: LineStatus;
  headway: number;
  roundTrip: number;
  riders: number;
  capacity: number;
  load: number;
  fares: number;
  cost: number;
  waiting: number;
  warnings: string[];
}

export interface TransitReport {
  stops: number;
  lines: LineReport[];
  riders: number;
  /** Share of households that live within a walk of a stop (0..1). */
  coverage: number;
  /** Riders as a share of the city's commuters, capped at half so buses never empty the roads. */
  share: number;
  cost: number;
  fares: number;
}

const EMPTY: TransitReport = { stops: 0, lines: [], riders: 0, coverage: 0, share: 0, cost: 0, fares: 0 };

let cached: { world: TerrainWorld; key: string; report: TransitReport } | null = null;

export function resetTransitReport(): void {
  cached = null;
}

/** Residents within a walk of these stops, counted once per home. */
function catchmentOf(world: TerrainWorld, stops: BusStop[]): number {
  const radius = BUS_RULES.walkRadiusMeters;
  const metresPerCell = world.cellMeters;
  let sum = 0;
  for (const building of world.buildings) {
    if (building.typeId !== 'homes' || building.state !== 'built') continue;
    const cx = ((building.x0 + building.x1 + 1) / 2) * metresPerCell;
    const cz = ((building.z0 + building.z1 + 1) / 2) * metresPerCell;
    for (const stop of stops) {
      if (Math.hypot(stop.x - cx, stop.z - cz) <= radius) {
        sum += building.residents;
        break;
      }
    }
  }
  return sum;
}

/** Everything the line card shows, for one line (`public-transport.md` §2). */
export function lineReport(world: TerrainWorld, line: BusLine): LineReport {
  const warnings = lineWarnings(world, line);
  const roundTrip = lineRoundTripMinutes(world, line) ?? 0;
  const headway = headwayMinutes(roundTrip, line.vehicles);
  const status: LineStatus =
    line.stops.length < TRANSIT_RULES.minStops
      ? 'draft'
      : warnings.length > 0
        ? 'suspended'
        : line.paused
          ? 'paused'
          : 'active';

  const people = populationReport(world);
  const runs = headway > 0 ? Math.max(1, Math.round((60 * 24) / (headway * 2))) : 0;
  const capacity = line.vehicles * BUS_RULES.capacity * Math.min(runs, BUS_RULES.tripsPerVehiclePerDay) * decisionFactor(world, 'seats');
  const catchment = catchmentOf(world, lineStops(world, line));
  // A city with no jobs yet still fills a bus from its residents; once there are jobs the workers
  // are the market, so a bedroom suburb does not out-buy a city with work in it.
  const market = people.employed > 0 ? Math.min(catchment, people.employed) : catchment;
  const demand = market * TRANSIT_RULES.demandShare;
  const percentChange = ((line.fare - BUS_RULES.defaultFare) / BUS_RULES.defaultFare) * 100;
  const fareFactor = Math.max(
    0.2,
    1 + (percentChange / 10) * (TRANSIT_RULES.fareElasticity.perTenPercent / 100),
  );
  const running = status === 'active';
  // Free transit (policies.md §19): nobody pays, more people ride, and the fare slider waits meanwhile.
  const free = world.economy.policies.city.includes('freeTransit');
  const pull = decisionFactor(world, 'riders') * (free ? 1 + cityPolicyPercent(world, 'freeTransit', 'transitRidership') / 100 : fareFactor);
  const riders = running ? Math.round(Math.min(demand * pull, capacity)) : 0;
  const cost = line.vehicles * BUS_RULES.vehicleCostPerDay + line.stops.length * BUS_RULES.stopUpkeep;
  const fares = free ? 0 : riders * line.fare;

  return {
    id: line.id,
    color: line.color,
    stopCount: lineStops(world, line).length,
    vehicles: line.vehicles,
    fare: line.fare,
    status,
    headway,
    roundTrip,
    riders,
    capacity,
    load: capacity > 0 ? Math.round((riders / capacity) * 100) / 100 : 0,
    fares,
    cost,
    waiting: Math.round(riders / Math.max(1, runs / 8)),
    warnings,
  };
}

/**
 * The whole transit picture. Cached on the world so the seven panels that read it (approval, the layer,
 * the budget, the traffic model) pay for it once.
 */
export function transitReport(world: TerrainWorld): TransitReport {
  const state = world.transit;
  if (!state || state.lines.length === 0) return EMPTY;
  const key = `${world.transit?.version ?? 0}|${world.buildings.length}|${world.population}|${world.roads.version}|${world.economy.policies.city.includes('freeTransit')}|${decisionKey(world)}`;
  if (cached && cached.world === world && cached.key === key) return cached.report;

  const people = populationReport(world);
  const allStops = state.stops;
  const covered = state.lines.some((line) => !line.paused) ? catchmentOf(world, allStops) : 0;
  const residents = Math.max(1, people.residents);

  const lines: LineReport[] = [];
  let riders = 0;
  let cost = 0;
  let fares = 0;
  for (const line of state.lines) {
    const row = lineReport(world, line);
    riders += row.riders;
    cost += row.status === 'draft' ? 0 : row.cost;
    fares += row.fares;
    lines.push(row);
  }

  const report: TransitReport = {
    stops: allStops.length,
    lines,
    riders,
    coverage: Math.round((covered / residents) * 1000) / 1000,
    share: Math.min(0.5, riders / Math.max(1, people.employed)),
    cost,
    fares,
  };
  cached = { world, key, report };
  return report;
}

/** The line a colour belongs to, for the render (bus bodies wear their line's colour). */
export function lineColors(world: TerrainWorld): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of transitState(world).lines) map.set(line.id, line.color);
  return map;
}
