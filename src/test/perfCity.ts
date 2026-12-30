import budgets from '../data/perf-budgets.json';
import { flatWorld } from './worlds';
import { CommandBus } from '../engine/commands';
import { planRoad, roadCommand } from '../engine/roads';
import { zoneValue } from '../engine/zones';
import { lotsOf } from '../engine/lots';
import { startBuilding, growCity } from '../engine/buildings';
import { closeDay } from '../engine/budget';
import { advanceBuildingLevels } from '../engine/levels';
import { solveUtilities } from '../engine/utilities';
import { advanceServiceDays } from '../engine/services';
import { advanceCrimeDays } from '../engine/crime';
import { stepFires } from '../engine/fire';
import { trafficReport, resetTrafficCache } from '../engine/traffic';
import { populationReport } from '../engine/population';
import { transitReport } from '../engine/transit';
import { tourismReport } from '../engine/tourism';
import { weatherOf } from '../engine/weather';
import { tourRoute } from '../engine/tourBuses';
import { buildWalkCollider, createWalker, stepWalker, emptyInput, walkSpot, type WalkerState } from '../engine/explore';
import { MINUTES_PER_DAY } from '../engine/clock';
import type { TerrainWorld } from '../engine/world';

/**
 * The performance pass's test city (performance.md §2/§17, Phase 16 P-16.1).
 *
 * It is a real city, not a stand-in: a street grid is laid with the game's own road planner, every
 * cell between the streets is zoned, and the game's own lot and building rules grow the buildings
 * until the city holds `buildings` of them. `runCityDay` is the same set of systems the app runs
 * once per game day, in the same order, with the UI left out.
 *
 * Everything is seeded from the map size and fixed cell hashes, so two runs measure the same city.
 */

export const CITY_BUDGETS = budgets.city;

export interface TestCity {
  world: TerrainWorld;
  size: number;
  buildings: number;
  people: number;
}

const ZONE_MIX: Array<{ typeId: string; densityId: string; share: number }> = [
  { typeId: 'homes', densityId: 'low', share: 0.5 },
  { typeId: 'homes', densityId: 'mid', share: 0.1 },
  { typeId: 'shops', densityId: 'low', share: 0.2 },
  { typeId: 'offices', densityId: 'mid', share: 0.12 },
  { typeId: 'industry', densityId: 'low', share: 0.08 },
];

/** Pick a zone for a cell from a cheap deterministic hash, so the mix is the same every run. */
function zoneForCell(x: number, z: number): number {
  const h = ((x * 73856093) ^ (z * 19349663) ^ 0x9e3779b9) >>> 0;
  const pick = (h % 1000) / 1000;
  let running = 0;
  for (const entry of ZONE_MIX) {
    running += entry.share;
    if (pick < running) return zoneValue(entry.typeId, entry.densityId);
  }
  return zoneValue('homes', 'low');
}

/** Lay a street grid with the real road planner, in short segments a player could draw. */
export function layStreets(world: TerrainWorld, spacing: number): void {
  const bus = new CommandBus();
  const options = { money: 100_000_000, mode: 'sandbox' as const, residents: 60_000, day: 1 };
  const last = world.size - 2;
  // One long road where the planner allows it (it is fast); short segments only if it refuses.
  const draw = (ax: number, az: number, bx: number, bz: number) => {
    for (const step of [last, 24]) {
      if (step === 24 && ax === bx && az === bz) return;
      let drew = false;
      if (step === last) {
        const plan = planRoad(world, 'street', { x: ax, z: az }, { x: bx, z: bz }, options);
        const command = roadCommand(world, plan);
        if (command) {
          bus.execute(command);
          drew = true;
        }
      } else {
        for (let x = ax; x <= bx; x += step) {
          const endX = Math.min(bx, x + step - 1);
          for (let z = az; z <= bz; z += step) {
            const endZ = Math.min(bz, z + step - 1);
            const plan = planRoad(world, 'street', { x, z }, { x: endX, z: endZ }, options);
            const command = roadCommand(world, plan);
            if (command) bus.execute(command);
          }
        }
        drew = true;
      }
      if (drew) return;
    }
  };
  for (let z = 2; z < last; z += spacing) draw(2, z, last, z);
  for (let x = 2; x < last; x += spacing) draw(x, 2, x, last);
}

/** Build the deterministic city: streets, zones, then real buildings until `target` is reached. */
export function buildTestCity(size: number, target = CITY_BUDGETS.buildings): TestCity {
  const world = flatWorld({ size, mode: 'sandbox' });
  layStreets(world, CITY_BUDGETS.roadSpacing);

  for (let z = 0; z < size; z += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = z * size + x;
      if (world.roadCells.has(index)) continue;
      world.zones[index] = zoneForCell(x, z);
    }
  }
  world.invalidateLots();

  let started = 0;
  for (const lot of lotsOf(world)) {
    if (started >= target) break;
    if (!lot.frontage) continue;
    if (startBuilding(world, lot)) started += 1;
  }

  // The city is set to its finished state: construction time and move-in are the growth tests' job,
  // and every measured day must be a day with the whole city standing.
  let people = 0;
  for (const building of world.buildings) {
    building.daysLeft = 0;
    building.moveInLeft = 0;
    building.state = 'built';
    if (building.typeId === 'homes') {
      building.residents = building.capacity;
      people += building.residents;
    } else {
      building.jobs = building.capacity;
    }
  }
  world.population = people;
  world.touchBuildings();

  return { world, size, buildings: world.buildings.length, people };
}

/**
 * One game day of engine work: the systems the app's day effect calls, in its order, without the UI.
 * `closeDay` is the economy's day; the approval passed is a settled city's mood.
 */
export function runCityDay(world: TerrainWorld, day: number): void {
  const supply = solveUtilities(world);
  const active = (building: { id: string }) => {
    const state = supply.byBuilding[building.id];
    return state ? state.power && state.water : true;
  };
  growCity(world, 1, { day, mode: world.meta.mode, isActive: active });
  advanceBuildingLevels(world, 1, { day, active });
  advanceServiceDays(world, 1);
  advanceCrimeDays(world, 1);
  const weather = weatherOf(world, day);
  stepFires(world, MINUTES_PER_DAY, { day, rain: weather.state === 'rain', weatherFire: 1 });
  closeDay(world, day, 70);
  resetTrafficCache();
  trafficReport(world);
  tourismReport(world);
}

/**
 * The same day, timed one system at a time. Used by the profiling test and by the report, so a
 * failure says which system got slower rather than only that the day did.
 */
export function profileCityDay(world: TerrainWorld, day = 1_000): Record<string, number> {
  const timings: Record<string, number> = {};
  const timeOne = (name: string, work: () => void) => {
    const start = performance.now();
    work();
    timings[name] = performance.now() - start;
  };
  let supply = { byBuilding: {} as Record<string, { power: boolean; water: boolean }> };
  timeOne('utilities', () => {
    supply = solveUtilities(world);
  });
  const active = (building: { id: string }) => {
    const state = supply.byBuilding[building.id];
    return state ? state.power && state.water : true;
  };
  timeOne('growth', () => growCity(world, 1, { day, mode: world.meta.mode, isActive: active }));
  timeOne('levels', () => advanceBuildingLevels(world, 1, { day, active }));
  timeOne('services', () => advanceServiceDays(world, 1));
  timeOne('crime', () => advanceCrimeDays(world, 1));
  timeOne('fires', () => {
    const weather = weatherOf(world, day);
    stepFires(world, MINUTES_PER_DAY, { day, rain: weather.state === 'rain', weatherFire: 1 });
  });
  timeOne('closeDay', () => closeDay(world, day, 70));
  timeOne('population', () => populationReport(world));
  timeOne('transit', () => transitReport(world));
  timeOne('traffic', () => {
    resetTrafficCache();
    trafficReport(world);
  });
  timeOne('tourism', () => tourismReport(world));
  timings.total = Object.entries(timings)
    .filter(([name]) => name !== 'total')
    .reduce((sum, [, value]) => sum + value, 0);
  return timings;
}

export interface CitySample {
  size: number;
  buildings: number;
  /** One engine day: the systems in `runCityDay`. */
  dayMs: number;
  /** The Tourism tab's solve (it runs once per day, and the panel reads it). */
  tourismTabMs: number;
  /** One 60 FPS frame of the walk mode's movement and collision step. */
  walkFrameMs: number;
  /** Rebuilding the tour-bus loop from the landmarks and the roads. */
  tourRouteMs: number;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

function time(runs: number, work: () => void): number {
  const samples: number[] = [];
  for (let i = 0; i < runs; i += 1) {
    const start = performance.now();
    work();
    samples.push(performance.now() - start);
  }
  return median(samples);
}

function walkerIn(world: TerrainWorld): WalkerState | null {
  const centre = { x: Math.floor(world.size / 2), z: Math.floor(world.size / 2) };
  const spot = walkSpot(world, centre);
  return spot.ok ? createWalker(world, spot) : null;
}

/**
 * Measure the city at one map size. Each figure is the median of `runs`, so one slow GC pause on a
 * shared CI machine cannot fail a budget on its own.
 */
export function measureCity(size: number, runs = CITY_BUDGETS.runs, target = CITY_BUDGETS.buildings): CitySample {
  const city = buildTestCity(size, target);
  const world = city.world;
  const collider = buildWalkCollider(world);
  const walker = walkerIn(world);
  const input = { ...emptyInput(), moveY: 1 };

  let day = 1_000;
  const dayMs = time(runs, () => {
    day += 1;
    resetTrafficCache();
    runCityDay(world, day);
  });
  const tourismTabMs = time(runs, () => {
    resetTrafficCache();
    tourismReport(world);
  });
  const walkFrameMs = time(runs, () => {
    if (walker) stepWalker(world, collider, walker, input, 1 / 60);
  });
  const tourRouteMs = time(runs, () => {
    tourRoute(world);
  });

  return { size, buildings: city.buildings, dayMs, tourismTabMs, walkFrameMs, tourRouteMs };
}
