import { fireFactor } from './decisionEffects';
import { CARE, levelFireRisk } from './growingCare';
import balance from '../data/balance.json';
import disasterData from '../data/disasters.json';
import type { BuildingRecord } from './buildings';
import { activePolicyIds, policyDef } from './policies';
import {
  cityCoverage,
  roadBesideCells,
  roadDistances,
  type RoadStart,
  type ServicesReport,
} from './services';
import { solveUtilities } from './utilities';
import { CELL_METERS, type TerrainWorld } from './world';

/**
 * Fire and firefighting (P-6.5, `docs/specs/fire.md`).
 *
 * A built building rolls its fire risk once a game day. When one catches, its people leave at
 * once, it stops working, and the fire burns in game minutes: neighbours within 8 m catch on
 * once an hour (less when the city has fire cover, half as often in a storm), the nearest fire
 * station's engines drive out along the roads it can reach, and the fire goes out 15 minutes
 * after the first one arrives — twice as long when there is no water in the network. Three
 * hours unextinguished and the building is a ruin.
 *
 * Everything here is plain numbers so a test can run a fire in an instant: `stepFires` takes
 * minutes, not frames. All the numbers live in `balance.json → fire`.
 */

const FIRE = balance.fire;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 1440;

export interface FireRecord {
  buildingId: string;
  /** The game day and minute-of-day it started, so a reload keeps the same fire. */
  day: number;
  minute: number;
  /** Minutes it has burned; once it is out, the minutes since it went out (the repairs). */
  burned: number;
  /** Minutes since the last hourly spread roll (0–59). */
  sinceRoll: number;
  /** Burned minutes when the first engine arrived; null while none has. */
  arrived: number | null;
  /** Out and waiting for its repair day to pass: the people come back when it does. */
  out: boolean;
  /** Residents and jobs that left when it caught, put back after the repairs. */
  residents: number;
  jobs: number;
}

/** A burnt footprint: the building is gone, its zone is kept so the lot can grow again. */
export interface RuinRecord {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  day: number;
  /** What burned down, so the alert can name it. */
  nameKey?: string;
  /** What rebuilding this one costs (Phase 10): half of what it cost, or the grown flat price. */
  rebuildCost?: number;
  /** The building itself, so Rebuild puts the same one back (utility-wear.md). Older ruins have none. */
  was?: RuinedBuilding;
}
export type RuinedBuilding = Omit<BuildingRecord, 'cells'>;

export function rememberBuilding({ cells: _cells, ...rest }: BuildingRecord): RuinedBuilding {
  return { ...rest };
}

export interface FireEvents {
  /** Buildings that caught this step. */
  started: FireRecord[];
  /** Buildings neighbours set alight this step (a subset of `started`, kept for the alert). */
  spread: FireRecord[];
  /** Fires the engines put out this step. */
  out: FireRecord[];
  /** Buildings that burned down this step. */
  ruined: RuinRecord[];
  /** Buildings whose repair day passed: their people are back. */
  repaired: BuildingRecord[];
}

function emptyEvents(): FireEvents {
  return { started: [], spread: [], out: [], ruined: [], repaired: [] };
}

/** True when the building is on fire right now (the disaster tool's guard). */
export function isBurning(world: TerrainWorld, buildingId: string): boolean {
  return world.fires.some((fire) => fire.buildingId === buildingId && !fire.out);
}

/** The one message the disaster Fire tool needs before it sets a building alight twice. */
export const ALREADY_BURNING_KEY = 'msg.fire.alreadyBurning';

/** The policy percentages that change fire risk (`policies.json → effects.fireRisk`). */
function policyFireRisk(world: TerrainWorld): number {
  let total = 0;
  for (const id of activePolicyIds(world)) {
    const effect = policyDef(id)?.effects as { fireRisk?: number } | undefined;
    total += effect?.fireRisk ?? 0;
  }
  return total;
}

/**
 * This building's chance of catching fire on one game day. Industry burns twice as easily
 * (`fire.industryRisk`), Tough multiplies the lot, and a city policy can cut it. Sandbox: none.
 *
 * A higher level burns more easily from 1,000 residents on, and a station near halves the risk (growing-care.md).
 *
 * `fire.abandonedRisk` is read for an abandoned building (P-7.3): an empty, boarded-up block burns
 * three times as easily as a lived-in one.
 */
export function fireRiskOf(world: TerrainWorld, building: BuildingRecord, near = besideStreets(world, nearFireStreets(world), building)): number {
  if (world.meta.mode === 'sandbox') return 0;
  // P-7.3 switches on the abandoned multiplier fire.md §2 and this file's data have been waiting
  // for: a boarded-up building is `abandonedRisk` times as likely to catch fire.
  if (building.state === 'abandoned') {
    let empty = FIRE.riskPerDay * FIRE.abandonedRisk;
    if (world.meta.mode === 'tough') empty *= FIRE.modes.tough;
    return Math.max(0, empty);
  }
  if (building.state !== 'built') return 0;
  let risk = FIRE.riskPerDay;
  if (building.typeId === 'industry') risk *= FIRE.industryRisk;
  risk *= levelFireRisk(world, building);
  if (near) risk *= CARE.fire.nearRisk;
  risk *= 1 + policyFireRisk(world) / 100;
  risk *= fireFactor(world, building);
  if (world.meta.mode === 'tough') risk *= FIRE.modes.tough;
  return Math.max(0, risk);
}

/** The streets close to a working fire station: a building on one of them burns half as easily. */
export function nearFireStreets(world: TerrainWorld): Set<number> {
  const coverage = cityCoverage(world);
  const byReach = new Map<number, RoadStart[]>();
  for (const station of world.services) {
    const info = coverage.byBuilding[station.id];
    if (info?.serviceId !== 'fire' || info.state !== 'operating' || info.reachMeters <= 0) continue;
    const reach = Math.min(CARE.fire.nearMeters, info.reachMeters);
    byReach.set(reach, [...(byReach.get(reach) ?? []), ...roadBesideCells(world, station)]);
  }
  const near = new Set<number>();
  for (const [reach, start] of byReach) for (const cell of roadDistances(world, start, reach)?.keys() ?? []) near.add(cell);
  return near;
}

export const besideStreets = (world: TerrainWorld, streets: Set<number>, building: BuildingRecord): boolean =>
  streets.size > 0 && roadBesideCells(world, building).some((cell) => streets.has(world.cellIndex(cell.x, cell.z)));

let tall: { key: string; world: TerrainWorld; far: BuildingRecord[] } | null = null;

/** Tall buildings with no fire station near. Kept while nothing it reads has changed. */
export function tallFarFromFire(world: TerrainWorld): BuildingRecord[] {
  const high = world.buildings.filter((item) => item.state === 'built' && (item.level ?? 1) >= CARE.fire.tallLevel);
  if (high.length === 0) return [];
  const key = [world.buildingRevision, world.roads.version, world.serviceRevision, world.utilityRevision, high.length].join(':');
  if (tall?.world !== world || tall.key !== key) {
    const streets = nearFireStreets(world);
    tall = { world, key, far: high.filter((item) => !besideStreets(world, streets, item)) };
  }
  return tall.far;
}

/** The centre of a rectangle of cells, in cells. */
function centreOf(record: { x0: number; z0: number; x1: number; z1: number }): { x: number; z: number } {
  return { x: (record.x0 + record.x1 + 1) / 2, z: (record.z0 + record.z1 + 1) / 2 };
}

/**
 * The roads each operating fire station can drive within its reach, worked out once per call.
 * A burning building has no people in it any more, so the coverage solve's `coveredBy` cannot be
 * asked about it — the station's own reach and road network are the honest source.
 */
function stationRoads(world: TerrainWorld, coverage: ServicesReport): Map<number, number>[] {
  const maps: Map<number, number>[] = [];
  for (const station of world.services) {
    const info = coverage.byBuilding[station.id];
    if (!info || info.serviceId !== 'fire') continue;
    if (info.state !== 'operating' || info.reachMeters <= 0) continue;
    const key = `${world.roads.version}|${world.trafficControlVersion ?? 0}|${station.x0},${station.z0},${station.x1},${station.z1}|${info.reachMeters}`;
    let map = roadsKept.get(station);
    if (map?.key !== key) {
      map = { key, roads: roadDistances(world, roadBesideCells(world, station), info.reachMeters + CELL_METERS * 2) };
      roadsKept.set(station, map);
    }
    if (map.roads) maps.push(map.roads);
  }
  return maps;
}

/** The drive from one station changes only with the streets, and a burning city asks every minute. */
const roadsKept = new WeakMap<object, { key: string; roads: Map<number, number> | null }>();

/** The shortest road distance to this building's door, in metres; null when no engine can get there. */
function roadMetresTo(
  world: TerrainWorld,
  maps: Map<number, number>[],
  building: { x0: number; z0: number; x1: number; z1: number; placedBy?: string },
): number | null {
  let best = Infinity;
  for (const map of maps) {
    for (const cell of roadBesideCells(world, building)) {
      const metres = map.get(world.cellIndex(cell.x, cell.z));
      if (metres !== undefined) best = Math.min(best, metres + CELL_METERS);
    }
  }
  return Number.isFinite(best) ? best : null;
}

/** Engines on a 40 km/h street: metres → minutes, never faster than the road allows. */
function travelMinutes(metres: number): number {
  return metres / ((FIRE.engineKmh * 1000) / 60);
}

/** Has this building got water for a hydrant? No water doubles the time a fire takes to die. */
export function hasWater(world: TerrainWorld, buildingId: string): boolean {
  const supply = solveUtilities(world).byBuilding[buildingId];
  return supply ? supply.water : true;
}

/** How long a fire takes to go out once the engines are there: 15 minutes, 30 with no water. */
export function douseMinutesFor(world: TerrainWorld, buildingId: string): number {
  return FIRE.douseMinutes * (hasWater(world, buildingId) ? 1 : FIRE.noWaterDouse);
}

/**
 * Set a building alight: its people leave at once, it stops working and the fire starts burning.
 * The buildings it is next to can catch on later, an hour at a time (`stepFires`). Returns null
 * when it is not a building that can burn (missing, still building, already on fire, or the
 * city is a Sandbox) — the caller shows `ALREADY_BURNING_KEY` when it is already burning.
 */
export function startFire(
  world: TerrainWorld,
  buildingId: string,
  options: { day: number; minute?: number; force?: boolean },
): FireRecord | null {
  const building = world.buildings.find((record) => record.id === buildingId);
  if (!building || building.state !== 'built') return null;
  if (isBurning(world, buildingId)) return null;
  // Phase 10: the disaster Fire tool works in every mode, Sandbox included (`force`), while the
  // daily risk roll still never catches in a Sandbox.
  if (world.meta.mode === 'sandbox' && !options.force) return null;
  if (world.fires.length >= FIRE.maxFires) return null;
  const fire: FireRecord = {
    buildingId,
    day: options.day,
    minute: options.minute ?? 0,
    burned: 0,
    sinceRoll: 0,
    arrived: null,
    out: false,
    residents: building.residents,
    jobs: building.jobs,
  };
  // Everyone leaves at once (fire.md §20): an empty building works for nobody, which is what
  // "stops working" means everywhere else — no coverage, no tax, no approval from the people.
  if (building.typeId === 'homes') {
    world.population = Math.max(0, world.population - building.residents);
  }
  building.residents = 0;
  building.jobs = 0;
  world.fires.push(fire);
  world.markCellsDirty(building.cells);
  world.touchBuildings();
  world.touchFires();
  return fire;
}

/**
 * One risk roll for every built building, for `days` game days (the clock calls this at midnight).
 * Returns the buildings that caught, so the city can say so. The roll is injected so a test can
 * run a thousand days without waiting.
 */
export function rollFires(
  world: TerrainWorld,
  days: number,
  options: { day: number; minute?: number; random?: () => number },
): FireRecord[] {
  if (world.meta.mode === 'sandbox') return [];
  if (!Number.isFinite(days) || days <= 0) return [];
  const random = options.random ?? Math.random;
  const started: FireRecord[] = [];
  const streets = nearFireStreets(world);
  for (const building of [...world.buildings]) {
    if (world.fires.length >= FIRE.maxFires) break;
    const risk = fireRiskOf(world, building, besideStreets(world, streets, building));
    if (risk <= 0) continue;
    // One roll over several days is the same chance as one roll a day, without the loop.
    const chance = 1 - Math.pow(1 - risk, days);
    if (random() >= chance) continue;
    const fire = startFire(world, building.id, { day: options.day, minute: options.minute ?? 0 });
    if (fire) started.push(fire);
  }
  return started;
}

/**
 * How much a burning building pushes the fire towards a neighbour (Phase 10, `disasters.json →
 * wind`). The city's wind blows east (`pollution.json`), so a neighbour to the east catches at the
 * approved rate, one to the north or south at `wind.side` of it and one to the west at `wind.west`.
 * The chance itself stays the approved `fire.spreadChancePerHour`.
 */
function windWeight(from: { x: number; z: number }, to: { x: number; z: number }): number {
  const dx = to.x - from.x;
  if (dx > 0.5) return disasterData.wind.east;
  if (dx < -0.5) return disasterData.wind.west;
  return disasterData.wind.side;
}

/** Neighbours within `fire.spreadMeters` of this building's centre, with the wind's weight. */
function neighboursOf(
  world: TerrainWorld,
  building: BuildingRecord,
): Array<{ building: BuildingRecord; weight: number }> {
  const from = centreOf(building);
  const reachCells = FIRE.spreadMeters / CELL_METERS;
  const found: Array<{ building: BuildingRecord; weight: number }> = [];
  for (const other of world.buildings) {
    if (other.id === building.id || other.state !== 'built') continue;
    const to = centreOf(other);
    if (Math.hypot(to.x - from.x, to.z - from.z) <= reachCells + 1e-9) {
      found.push({ building: other, weight: windWeight(from, to) });
    }
  }
  return found;
}

/**
 * Burn the fires for `minutes` of game time: spread rolls once an hour, engines arrive, fires go
 * out, ruins appear and repairs finish. The clock calls this with the minutes it just ran.
 */
export function stepFires(
  world: TerrainWorld,
  minutes: number,
  options: { day: number; rain?: boolean; random?: () => number; weatherFire?: number } = { day: 0 },
): FireEvents {
  const events = emptyEvents();
  if (world.fires.length === 0) return events;
  if (!Number.isFinite(minutes) || minutes <= 0) return events;
  const coverage = cityCoverage(world);
  const stations = stationRoads(world, coverage);
  // Burned in slices of at most a douse's length, so one long jump (a fast clock, a whole day in a
  // test) can never ruin a building the engines would have saved fifteen minutes after arriving.
  // The clock normally hands over a small fraction of a day; this only bites the gaps.
  let left = minutes;
  while (left > 0) {
    const slice = Math.min(left, FIRE.douseMinutes);
    stepSlice(world, slice, options, events, stations);
    left -= slice;
  }
  return events;
}

function stepSlice(
  world: TerrainWorld,
  minutes: number,
  options: { day: number; rain?: boolean; random?: () => number; weatherFire?: number },
  events: FireEvents,
  stations: Map<number, number>[],
): void {
  const random = options.random ?? Math.random;
  const repairMinutes = FIRE.repairDays * MINUTES_PER_DAY;

  for (const fire of [...world.fires]) {
    const building = world.buildings.find((record) => record.id === fire.buildingId);
    if (!building) {
      // fire.md §15: a fire whose building is gone is dropped, never thrown.
      world.fires = world.fires.filter((item) => item !== fire);
      world.touchFires();
      continue;
    }
    fire.burned += minutes;

    if (fire.out) {
      if (fire.burned >= repairMinutes) {
        if (building.typeId === 'homes') world.population += fire.residents;
        building.residents = fire.residents;
        building.jobs = fire.jobs;
        world.fires = world.fires.filter((item) => item !== fire);
        world.markCellsDirty(building.cells);
        world.touchBuildings();
        world.touchFires();
        events.repaired.push(building);
      }
      continue;
    }

    // The engines: the road time is when they get there, the douse starts from that moment.
    const metres = roadMetresTo(world, stations, building);
    if (fire.arrived === null) {
      const travel = metres === null ? null : travelMinutes(metres);
      if (travel !== null && fire.burned >= travel) fire.arrived = travel;
    }

    // Three hours and the building is a ruin (fire.md §20): the people are already gone.
    if (fire.burned >= FIRE.ruinMinutes) {
      const ruin: RuinRecord = {
        x0: building.x0,
        z0: building.z0,
        x1: building.x1,
        z1: building.z1,
        day: options.day,
        nameKey: building.nameKey,
        was: rememberBuilding(building),
        // Phase 10: what rebuilding it will cost (disasters.md §2, §21).
        rebuildCost:
          building.paid > 0
            ? Math.max(0, Math.round(building.paid * disasterData.prices.rebuildShare))
            : disasterData.prices.grownRebuild,
      };
      world.ruins.push(ruin);
      world.buildings = world.buildings.filter((record) => record.id !== building.id);
      for (const cell of building.cells) world.removeBuildingCell(cell.x, cell.z);
      world.fires = world.fires.filter((item) => item !== fire);
      world.markCellsDirty(building.cells);
      world.touchBuildings();
      world.touchFires();
      events.ruined.push(ruin);
      continue;
    }

    if (fire.arrived !== null) {
      const douse = douseMinutesFor(world, building.id);
      if (fire.burned - fire.arrived >= douse) {
        fire.out = true;
        fire.burned = 0;
        world.fires = [...world.fires];
        world.touchFires();
        events.out.push(fire);
        continue;
      }
    }

    // Spread, once an hour. Full fire cover makes its own neighbours safe (§17), a storm halves it.
    const covered = metres !== null;
    fire.sinceRoll += minutes;
    while (fire.sinceRoll >= MINUTES_PER_HOUR) {
      fire.sinceRoll -= MINUTES_PER_HOUR;
      if (covered) continue;
      // Seasons & weather (§7): a storm halves the spread, on top of the rain rule.
      const base = FIRE.spreadChancePerHour * (options.rain ? FIRE.stormSpread : 1) * (options.weatherFire ?? 1);
      // Phase 10: one burning building lights at most `limits.spreadPerHour` neighbours an hour, so
      // a single match cannot take a whole city in one night.
      let lit = 0;
      for (const neighbour of neighboursOf(world, building)) {
        if (lit >= disasterData.limits.spreadPerHour) break;
        if (isBurning(world, neighbour.building.id)) continue;
        if (random() >= Math.min(1, base * neighbour.weight)) continue;
        const caught = startFire(world, neighbour.building.id, { day: options.day, minute: 0 });
        if (caught) {
          lit += 1;
          events.started.push(caught);
          events.spread.push(caught);
        }
      }
    }
  }
}

/** Can an engine from a working fire station drive to this place at all? */
export function engineReaches(world: TerrainWorld, place: { x0: number; z0: number; x1: number; z1: number }): boolean {
  return roadMetresTo(world, stationRoads(world, cityCoverage(world)), place) !== null;
}

export interface FireReport {
  /** Buildings on fire right now. */
  burning: number;
  /** Built buildings that could burn. */
  buildings: number;
  /** Built buildings no fire station covers. */
  uncovered: number;
  /** The burning buildings' footprints, for the layer's pins. */
  pins: Array<{ x: number; z: number }>;
}

/** What the Firefighters layer and the alert say, worked out from the same three lists. */
export function fireReport(world: TerrainWorld): FireReport {
  const built = world.buildings.filter((building) => building.state === 'built');
  const coverage = cityCoverage(world);
  const stations = stationRoads(world, coverage);
  let uncovered = 0;
  for (const building of built) {
    if (stations.length === 0 || roadMetresTo(world, stations, building) === null) uncovered += 1;
  }
  const burning = world.fires.filter((fire) => !fire.out);
  const pins: Array<{ x: number; z: number }> = [];
  for (const fire of burning) {
    const building = world.buildings.find((record) => record.id === fire.buildingId);
    if (!building) continue;
    pins.push({ x: building.x0, z: building.z0 });
  }
  return { burning: burning.length, buildings: built.length, uncovered, pins };
}

/** The fires and the ruins as they go into a save file (version 11). */
export interface SavedFires {
  fires: FireRecord[];
  ruins: RuinRecord[];
}

export function firesToSave(world: TerrainWorld): SavedFires {
  return {
    fires: world.fires.map((fire) => ({ ...fire })),
    ruins: world.ruins.map((ruin) => ({ ...ruin })),
  };
}

/** Load the fires and ruins from a save. Junk records are skipped, never thrown (fire.md §15). */
export function applySavedFires(world: TerrainWorld, raw: unknown): void {
  const box = (raw && typeof raw === 'object' ? (raw as Partial<SavedFires>) : {}) as Partial<SavedFires>;
  const fires: FireRecord[] = [];
  for (const item of Array.isArray(box.fires) ? box.fires : []) {
    if (!item || typeof item !== 'object') continue;
    const raw2 = item as Partial<FireRecord>;
    if (typeof raw2.buildingId !== 'string') continue;
    const num = (value: unknown, fallback: number) =>
      Number.isFinite(Number(value)) ? Number(value) : fallback;
    fires.push({
      buildingId: raw2.buildingId,
      day: num(raw2.day, 1),
      minute: num(raw2.minute, 0),
      burned: Math.max(0, num(raw2.burned, 0)),
      sinceRoll: Math.max(0, Math.min(59, num(raw2.sinceRoll, 0))),
      arrived: raw2.arrived === null || raw2.arrived === undefined ? null : num(raw2.arrived, 0),
      out: raw2.out === true,
      residents: Math.max(0, num(raw2.residents, 0)),
      jobs: Math.max(0, num(raw2.jobs, 0)),
    });
  }
  const ruins: RuinRecord[] = [];
  for (const item of Array.isArray(box.ruins) ? box.ruins : []) {
    if (!item || typeof item !== 'object') continue;
    const ruin = item as Partial<RuinRecord>;
    if (![ruin.x0, ruin.z0, ruin.x1, ruin.z1].every((value) => Number.isFinite(Number(value)))) continue;
    ruins.push({
      x0: Number(ruin.x0),
      z0: Number(ruin.z0),
      x1: Number(ruin.x1),
      z1: Number(ruin.z1),
      day: Number.isFinite(Number(ruin.day)) ? Number(ruin.day) : 1,
      ...(typeof ruin.nameKey === 'string' ? { nameKey: ruin.nameKey } : {}),
      ...(Number.isFinite(Number(ruin.rebuildCost ?? NaN)) ? { rebuildCost: Number(ruin.rebuildCost) } : {}),
      ...(ruin.was && typeof ruin.was.typeId === 'string' && Number.isFinite(ruin.was.capacity) ? { was: { ...ruin.was } } : {}),
    });
  }
  world.fires = fires;
  world.ruins = ruins;
  world.touchFires();
}
