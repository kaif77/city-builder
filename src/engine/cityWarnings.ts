import trafficData from '../data/traffic.json';
import balance from '../data/balance.json';
import type { Sentence } from './lotReason';
import { roadType } from './roads';
import { carTypeAt } from './roadWalk';
import { serviceCard } from './services';
import { trafficReport } from './traffic';
import { powerTomorrow, solveUtilities, type UtilityCategoryId } from './utilities';
import { weatherEffectsOf, weatherOf } from './weather';
import type { TerrainWorld, TileCoord } from './world';

export type WarningId = 'plantNoRoad' | 'coldTomorrow' | 'roadNearFull' | 'noCemetery';

/** Something that will go wrong soon, or stands still unseen: what, where, and what to do about it. */
export interface CityWarning extends Sentence {
  id: WarningId;
  /** `now` costs the player something already or tomorrow; `soon` can wait. */
  level: 'now' | 'soon';
  spot: TileCoord | null;
  /** The panel where it is fixed. */
  fix: { panel: 'utilities'; tab: UtilityCategoryId } | { panel: 'services'; tab: 'deathcare' } | { panel: 'roads' } | { panel: 'layers'; layer: 'traffic' } | null;
}

const ROAD = trafficData.warning;

/** Finished plants and dams that stand still because no road touches them (play-test 20k: 45, 49, 75). */
function plantWarning(world: TerrainWorld): CityWarning | null {
  const idle = world.utilities.filter((record) => record.state === 'waitingRoad');
  if (idle.length === 0) return null;
  const first = idle[0];
  return {
    id: 'plantNoRoad',
    level: 'now',
    key: idle.length === 1 ? 'warn.plantNoRoad.one' : 'warn.plantNoRoad.many',
    vars: { n: idle.length },
    names: { name: first.nameKey },
    spot: { x: Math.floor((first.x0 + first.x1) / 2), z: Math.floor((first.z0 + first.z1) / 2) },
    fix: { panel: 'roads' },
  };
}

/** Tomorrow's weather asks for more power than the plants make (play-test 20k: 120). */
function powerWarning(world: TerrainWorld, day: number): CityWarning | null {
  if (!world.utilities.some((record) => record.categoryId === 'power' && record.state === 'running')) return null;
  const next = powerTomorrow(world, day);
  const report = solveUtilities(world).power;
  if (next.need <= next.made + 1e-9 || report.demand > report.supply + 1e-9) return null;
  return {
    id: 'coldTomorrow',
    level: 'now',
    key: next.colder ? 'warn.powerTomorrow.cold' : 'warn.powerTomorrow.dark',
    vars: { need: Math.ceil(next.need), now: Math.ceil(next.needNow), made: Math.floor(next.made), add: Math.max(1, Math.ceil(next.need - next.made)) },
    names: { weather: `weather.state.${next.weather}` },
    spot: null,
    fix: { panel: 'utilities', tab: 'power' },
  };
}

export interface BusyRoad {
  cell: number;
  flow: number;
  capacity: number;
  percent: number;
  typeId: string;
}

/** The road that is closest to full, measured in clear weather so a shower never cries wolf. */
export function busiestRoad(world: TerrainWorld): BusyRoad | null {
  const { worst } = trafficReport(world);
  if (!worst || worst.capacity <= 0 || worst.flow < ROAD.minFlow) return null;
  const capacity = worst.capacity / weatherEffectsOf(weatherOf(world)).traffic;
  return { cell: worst.cell, flow: worst.flow, capacity, percent: (worst.flow / capacity) * 100, typeId: carTypeAt(world, worst.cell) ?? 'street' };
}

function roadWarning(world: TerrainWorld, shown: boolean): CityWarning | null {
  const road = busiestRoad(world);
  if (!road || road.percent < (shown ? ROAD.clearPercent : ROAD.nearFullPercent)) return null;
  return {
    id: 'roadNearFull',
    level: 'now',
    key: road.percent >= 100 ? 'warn.road.full' : 'warn.road.near',
    vars: { cars: Math.round(road.flow), room: Math.round(road.capacity), percent: Math.round(road.percent) },
    names: { road: roadType(road.typeId)?.nameKey ?? 'bar.roads' },
    spot: { x: road.cell % world.size, z: Math.floor(road.cell / world.size) },
    fix: { panel: 'layers', layer: 'traffic' },
  };
}

/** A grown city that never built a cemetery was never told it needs one (play-test 20k: 109). */
function cemeteryWarning(world: TerrainWorld): CityWarning | null {
  if (world.population < balance.deathcare.remindFromResidents) return null;
  if (world.services.some((record) => serviceCard(record.cardId)?.serviceId === 'deathcare')) return null;
  return { id: 'noCemetery', level: 'soon', key: 'warn.noCemetery', spot: null, fix: { panel: 'services', tab: 'deathcare' } };
}

/**
 * Everything the city should be told before it hurts, most urgent first. `shown` holds the warnings on
 * screen now: a road that hovers around the line does not blink in and out.
 */
export function cityWarnings(world: TerrainWorld, day: number, shown: ReadonlySet<WarningId> = new Set()): CityWarning[] {
  if (world.meta.mode === 'sandbox' && world.buildings.length === 0) return [];
  return [plantWarning(world), powerWarning(world, day), roadWarning(world, shown.has('roadNearFull')), cemeteryWarning(world)].filter((item): item is CityWarning => item !== null);
}
