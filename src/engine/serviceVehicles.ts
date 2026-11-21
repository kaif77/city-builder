/**
 * How long the city's service vehicles take to reach a building (Phase 11, P-11.5).
 *
 * The fire engine, the police car, the ambulance and the garbage truck all drive the same streets the
 * commuters use, so their **response** is the congested drive time (`travelMinutes`), not a straight
 * line. The engine's own rules (spread, dousing, crime, sickness, collection) are unchanged; this file
 * gives the player the number the spec asks for, and the feed reads it.
 *
 * It samples at most `SAMPLE` buildings so the answer is cheap, and caches on the traffic, road and
 * service versions.
 */
import { type TerrainWorld } from './world';
import { roadBesideCells } from './services';
import { travelMinutes } from './traffic';

export type ServiceVehicleId = 'fire' | 'police' | 'health' | 'garbage';

export interface ResponseRow {
  service: ServiceVehicleId;
  /** How many buildings of that service the city has. */
  stations: number;
  /** Average congested drive to a building, in minutes; null when nothing is reachable. */
  minutes: number | null;
  /** The slowest of the sampled buildings. */
  worst: number | null;
  /** Buildings the sampling looked at. */
  sampled: number;
}

export interface ServiceVehicleReport {
  rows: ResponseRow[];
  /** Minutes for the garbage truck to reach a building, from the same sample. */
  pickupMinutes: number | null;
}

const SAMPLE = 16;

let cached: { world: TerrainWorld; key: string; report: ServiceVehicleReport } | null = null;

export function resetServiceVehicleCache(): void {
  cached = null;
}

function key(world: TerrainWorld): string {
  return [
    world.roads.version,
    world.trafficControlVersion ?? 0,
    world.serviceRevision,
    world.utilityRevision,
    world.buildings.length,
    world.wreckedCells.size,
  ].join('|');
}

function stationsOf(world: TerrainWorld, service: ServiceVehicleId): number[] {
  const cells: number[] = [];
  const add = (record: { x0: number; z0: number; x1: number; z1: number }) => {
    for (const tile of roadBesideCells(world, record)) cells.push(world.cellIndex(tile.x, tile.z));
  };
  if (service === 'garbage') {
    for (const record of world.utilities) {
      if (record.categoryId === 'garbage' && record.state === 'running') add(record);
    }
  } else {
    for (const record of world.services) {
      if (record.serviceId === service && record.daysLeft <= 0 && !record.switchedOff) add(record);
    }
  }
  return cells;
}

/** Built buildings to sample, spread across the city so one corner does not speak for all of it. */
function sampleBuildings(world: TerrainWorld) {
  const built = world.buildings.filter((building) => building.state === 'built');
  if (built.length <= SAMPLE) return built;
  const step = built.length / SAMPLE;
  const out = [];
  for (let index = 0; index < SAMPLE; index += 1) out.push(built[Math.floor(index * step)]);
  return out;
}

/** The response times the Transport panel's Controls tab and the feed show. */
export function serviceVehicleReport(world: TerrainWorld): ServiceVehicleReport {
  const stamp = key(world);
  if (cached && cached.world === world && cached.key === stamp) return cached.report;

  const sample = sampleBuildings(world);
  const rows: ResponseRow[] = [];
  let pickupMinutes: number | null = null;

  for (const service of ['fire', 'police', 'health', 'garbage'] as ServiceVehicleId[]) {
    const stations = stationsOf(world, service);
    if (stations.length === 0) {
      rows.push({ service, stations: 0, minutes: null, worst: null, sampled: 0 });
      continue;
    }
    let sum = 0;
    let count = 0;
    let worst: number | null = null;
    for (const building of sample) {
      const fronts = roadBesideCells(world, building);
      let best: number | null = null;
      for (const tile of fronts) {
        const goal = world.cellIndex(tile.x, tile.z);
        for (const station of stations) {
          const minutes = travelMinutes(world, station, goal);
          if (minutes === null) continue;
          if (best === null || minutes < best) best = minutes;
        }
      }
      if (best === null) continue;
      sum += best;
      count += 1;
      if (worst === null || best > worst) worst = best;
    }
    const row: ResponseRow = {
      service,
      stations: service === 'garbage' ? world.utilities.filter((record) => record.categoryId === 'garbage').length : world.services.filter((record) => record.serviceId === service).length,
      minutes: count > 0 ? Math.round((sum / count) * 10) / 10 : null,
      worst,
      sampled: count,
    };
    if (service === 'garbage') pickupMinutes = row.minutes;
    rows.push(row);
  }

  const report: ServiceVehicleReport = { rows, pickupMinutes };
  cached = { world, key: stamp, report };
  return report;
}
