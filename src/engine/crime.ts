import { decisionFactor } from './decisionEffects';
import type { Sentence } from './lotReason';
import crimeData from '../data/crime.json';
import { cityCoverage } from './services';
import type { TerrainWorld } from './world';

/**
 * Crime and the police's effect on it (Phase 6, piece P-6.4).
 *
 * The rules are `docs/specs/police.md` §2, §4, §9 and §12, and `approval.md` §19:
 *
 * - a **coarse grid** (128 × 128 over the whole map, whatever its size) holds crime 0–100 per cell;
 * - crime **grows** from unemployment, population density and low land value (abandoned buildings
 *   join in Phase 7, which gives buildings that state), and every number is in `crime.json`;
 * - **police coverage** cuts a covered place's crime, using the shared service solve — its reach,
 *   its capacity and its farthest-first rule, never a second copy of them;
 * - crime **moves toward its target slowly**: at most `daily.risePerDay` a day, which is 100 ÷ 7,
 *   so switching the police off takes about a week to show (§4);
 * - **Tough** grows crime 30 % faster (§9); **Sandbox** has none at all.
 *
 * Coverage is worked out from the services the player has; a station that is switched off, has no
 * street, no power or no water covers nobody, so the crime it was holding back climbs again.
 *
 * This module never places anything and never charges: police buildings are P-6.2's.
 */

export const CRIME = crimeData;

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
const round1 = (value: number): number => Math.round(value * 10) / 10;

/** The grid's resolution over this map: the data file's size, never more cells than the map has. */
export function crimeRes(world: TerrainWorld): number {
  return Math.min(CRIME.gridRes, world.size);
}

/** The grid itself, made the first time something asks for it. */
export function ensureCrimeGrid(world: TerrainWorld): Float32Array {
  const res = crimeRes(world);
  // Making the empty grid is not a change: every cell is zero, so nothing has to redraw. Only a
  // day of simulation (or a load) bumps the revision.
  if (!world.crimeGrid || world.crimeGrid.length !== res * res) world.crimeGrid = new Float32Array(res * res);
  return world.crimeGrid;
}

/** The grid cell a map cell belongs to. */
function cellOf(world: TerrainWorld, x: number, z: number): number {
  const res = crimeRes(world);
  const gx = clamp(Math.floor((x * res) / world.size), 0, res - 1);
  const gz = clamp(Math.floor((z * res) / world.size), 0, res - 1);
  return gz * res + gx;
}

/** Crime at a map cell, 0–100. */
export function crimeAt(world: TerrainWorld, x: number, z: number): number {
  const grid = ensureCrimeGrid(world);
  return grid[cellOf(world, x, z)] ?? 0;
}

/** The city's own numbers the grid grows from. */
export interface CrimeSources {
  residents: number;
  jobs: number;
  /** Unemployed share of the workforce, 0–1 (no residents means no unemployment). */
  unemployment: number;
}

export function crimeSources(world: TerrainWorld): CrimeSources {
  let residents = 0;
  let jobs = 0;
  for (const building of world.buildings) {
    if (building.state !== 'built') continue;
    residents += building.residents;
    jobs += building.jobs;
  }
  const unemployment = residents > 0 ? clamp(1 - Math.min(1, jobs / residents), 0, 1) : 0;
  return { residents, jobs, unemployment };
}

/** What one place is worth to the grid: its police cover and whether a park lifts its land value. */
interface PlaceStanding {
  police: boolean;
  park: boolean;
}

function standings(world: TerrainWorld): Map<string, PlaceStanding> {
  const coverage = cityCoverage(world);
  const serviceOf = new Map(world.services.map((record) => [record.id, record.serviceId]));
  const byPlace = new Map<string, PlaceStanding>();
  for (const building of world.buildings) {
    const covering = coverage.coveredBy[building.id] ?? [];
    let police = false;
    let park = false;
    for (const id of covering) {
      const service = serviceOf.get(id);
      if (service === 'police') police = true;
      if (service === 'parks') park = true;
    }
    byPlace.set(building.id, { police, park });
  }
  return byPlace;
}

/**
 * Move the city's crime one day (or several) toward where its sources point. Returns true when the
 * grid changed, so the caller can redraw. Nothing happens in Sandbox (free and unpoliced).
 */
export function advanceCrimeDays(world: TerrainWorld, days = 1): boolean {
  if (world.meta.mode === 'sandbox') return false;
  if (!Number.isFinite(days) || days <= 0) return false;

  const grid = ensureCrimeGrid(world);
  const res = crimeRes(world);
  const { unemployment } = crimeSources(world);
  const weights = CRIME.weights;
  const standing = standings(world);
  const tough = world.meta.mode === 'tough' ? CRIME.modes.tough : 1;

  // Where each cell's crime wants to settle today. Only places with people push a cell up.
  const target = new Float32Array(res * res);
  // What the police watch these days (city-decisions.md).
  const focus: Record<string, number> = { homes: decisionFactor(world, 'crimeHomes'), shops: decisionFactor(world, 'crimeShops'), industry: decisionFactor(world, 'crimeIndustry') };
  for (const building of world.buildings) {
    if (building.state === 'abandoned') {
      // P-7.3: an abandoned building is its own source of crime (the weight has been waiting in
      // crime.json since P-6.4 for exactly this piece).
      const x = (building.x0 + building.x1 + 1) / 2;
      const z = (building.z0 + building.z1 + 1) / 2;
      const index = cellOf(world, x, z);
      const points = clamp(weights.abandoned * tough, 0, 100);
      if (points > target[index]) target[index] = points;
      continue;
    }
    if (building.state !== 'built') continue;
    const people = building.residents + building.jobs;
    if (people <= 0) continue;
    const position = standing.get(building.id);
    const density = clamp(people / weights.densityFull, 0, 1);
    const value = position?.park ? 1 : 0;
    let points =
      unemployment * weights.unemployment + density * weights.density + (1 - value) * weights.lowValue;
    if (position?.police) points *= 1 - CRIME.police.cut;
    // A neighbourhood watch cuts crime inside its own district (Phase 13B, owner answer 17a).
    const bx = Math.floor((building.x0 + building.x1) / 2);
    const bz = Math.floor((building.z0 + building.z1) / 2);
    const districtId = world.districtCells[world.cellIndex(bx, bz)] ?? 0;
    if (
      districtId > 0 &&
      (world.economy.policies.districts[String(districtId)] ?? []).includes('neighbourhoodWatch')
    ) {
      points *= 1 - CRIME.watch.cut / 100;
    }
    points = clamp(points * tough * (focus[building.typeId] ?? 1), 0, 100);
    const x = (building.x0 + building.x1 + 1) / 2;
    const z = (building.z0 + building.z1 + 1) / 2;
    const index = cellOf(world, x, z);
    // Two homes in one coarse cell are still one neighbourhood: the worse of them wins.
    if (points > target[index]) target[index] = points;
  }

  let moved = false;
  for (let day = 0; day < days; day += 1) {
    for (let index = 0; index < grid.length; index += 1) {
      const goal = target[index];
      const step = goal > grid[index] ? CRIME.daily.risePerDay : CRIME.daily.fallPerDay;
      const next = round1(grid[index] + clamp(goal - grid[index], -step, step));
      if (next !== grid[index]) {
        grid[index] = clamp(next, 0, 100);
        moved = true;
      }
    }
  }
  if (moved) world.touchCrime();
  return moved;
}

/** One building's crime, sampled at its centre. */
export function crimeOfBuilding(world: TerrainWorld, x0: number, x1: number, z0: number, z1: number): number {
  return crimeAt(world, (x0 + x1 + 1) / 2, (z0 + z1 + 1) / 2);
}

export interface CrimeReport {
  res: number;
  /** The worst cell, 0–100. */
  peak: number;
  /** The people-weighted average, which is what approval charges the city for. */
  average: number;
  /** Homes in a cell at or above the layer's high-crime line. */
  homesInHighCrime: number;
  homes: number;
  /** Share of the places with people that a police building covers today, 0–1. */
  covered: number;
  /** The worst cells, worst first, for the layer's pins. */
  worst: Array<{ x: number; z: number; value: number }>;
}

/** What the approval component and the crime layer read. */
export function crimeReport(world: TerrainWorld): CrimeReport {
  const grid = ensureCrimeGrid(world);
  const res = crimeRes(world);
  const high = CRIME.layer.highCrime;
  const places = world.buildings.filter((building) => building.state === 'built');
  let peak = 0;
  for (let index = 0; index < grid.length; index += 1) peak = Math.max(peak, grid[index]);

  let weight = 0;
  let total = 0;
  let homes = 0;
  let homesInHighCrime = 0;
  for (const building of places) {
    const people = building.residents;
    const crime = crimeOfBuilding(world, building.x0, building.x1, building.z0, building.z1);
    if (building.typeId === 'homes') {
      homes += 1;
      if (crime >= high) homesInHighCrime += 1;
    }
    if (people <= 0) continue;
    weight += people;
    total += crime * people;
  }

  const cells: Array<{ x: number; z: number; value: number }> = [];
  for (let index = 0; index < grid.length; index += 1) {
    if (grid[index] <= 0) continue;
    cells.push({ x: index % res, z: Math.floor(index / res), value: grid[index] });
  }
  cells.sort((a, b) => b.value - a.value);

  const standing = standings(world);
  let coveredPlaces = 0;
  let placesWithPeople = 0;
  for (const building of places) {
    if (building.residents + building.jobs <= 0) continue;
    placesWithPeople += 1;
    if (standing.get(building.id)?.police) coveredPlaces += 1;
  }

  return {
    res,
    peak: round1(peak),
    average: weight === 0 ? 0 : round1(total / weight),
    homesInHighCrime,
    homes,
    covered: placesWithPeople === 0 ? 0 : Math.round((coveredPlaces / placesWithPeople) * 100) / 100,
    worst: cells.slice(0, 8),
  };
}

/** What crime costs one building in approval points (`approval.md` §19: 0 … −10). */
export function crimePenalty(crime: number): number {
  const penalty = (clamp(crime, 0, 100) / 100) * CRIME.approval.atFull;
  return penalty === 0 ? 0 : round1(penalty);
}

// ---------------------------------------------------------------------------
// The save (Phase 6, P-6.4: save version 10)
// ---------------------------------------------------------------------------

/** The grid as the save holds it: its size and one whole number per cell. */
export interface SavedCrime {
  res: number;
  cells: number[];
}

export function crimeToSave(world: TerrainWorld): SavedCrime {
  const grid = ensureCrimeGrid(world);
  return { res: crimeRes(world), cells: Array.from(grid, (value) => Math.round(value)) };
}

/** Load the grid back. A save with no crime (or junk) starts the city at zero crime. */
export function applySavedCrime(world: TerrainWorld, saved: unknown): void {
  const res = crimeRes(world);
  world.crimeGrid = new Float32Array(res * res);
  if (!saved || typeof saved !== 'object') {
    world.touchCrime();
    return;
  }
  const data = saved as Partial<SavedCrime>;
  if (data.res !== res || !Array.isArray(data.cells) || data.cells.length !== res * res) {
    world.touchCrime();
    return;
  }
  for (let index = 0; index < world.crimeGrid.length; index += 1) {
    const value = Number(data.cells[index]);
    world.crimeGrid[index] = Number.isFinite(value) ? clamp(value, 0, 100) : 0;
  }
  world.touchCrime();
}

/** What the Police panel says about work: it is already one of the three causes, only nobody was told (growing-care.md). */
export function crimeNotes(world: TerrainWorld): Sentence[] {
  const { residents, unemployment } = crimeSources(world);
  const percent = Math.round(unemployment * 100);
  if (world.meta.mode === 'sandbox' || residents === 0 || percent < 5) return [];
  return [{ key: 'care.crime', vars: { percent, points: Math.round(unemployment * CRIME.weights.unemployment) } }];
}
