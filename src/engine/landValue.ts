import { carefulField } from './builders';
import balance from '../data/balance.json';
import servicesData from '../data/services.json';
import type { BuildingRecord } from './buildings';
import { crimeRes, ensureCrimeGrid } from './crime';
import { parkLandValue } from './parks';
import { heritageFactorAt } from './heritage';
import { decorLandValueField } from './decor';
import { landmarkLandValueField } from './landmarks';
import { cityCoverage } from './services';
import { pollutionGrids, solveUtilities } from './utilities';
import { CELL_METERS, type TerrainWorld } from './world';

/**
 * Land value — Phase 7, piece P-7.2 (`docs/specs/land-value.md` §2, §4, §8, §10, §12, §17, §19).
 *
 * One 0–100 value per cell: how desirable that ground is. It is **derived**, never saved, and
 * worked out once a game day from engines that already exist — this file adds a grid and the
 * weights, not a second copy of any rule:
 *
 * - **Parks** land on the buildings they already cover, by their own card values and walking reach
 *   (`parks.ts → parkLandValue`, which caps park sources at `parks.landValueCap` = 12 per cell and
 *   gives a memorial park 2.5 once). Trees and fields keep their 32 m radius.
 * - **Water** gives a view bonus to cells within 64 m, never to the water itself.
 * - **Service coverage** — police, health and education — reads the shared solve.
 * - **Minuses** read the Phase 4 pollution grids, the P-6.4 crime grid, the utility solve's garbage
 *   shortfall, highways within 32 m and abandoned buildings. Nothing is recomputed here.
 *
 * Everything good together is capped at `landValue.stackCap` (+40, §4) so a cluster of parks cannot
 * run away; the band table is §19's (0–39 modest · 40–69 middle · 70–85 upscale · 86–100 elite).
 *
 * The grid is recomputed daily and the previous one is kept if the solve throws (§15).
 */

export const LAND_VALUE = balance.landValue;

export type LandBand = 'modest' | 'middle' | 'upscale' | 'elite';
export const LAND_BANDS: readonly LandBand[] = ['modest', 'middle', 'upscale', 'elite'];

/** The band a 0–100 value falls in (`land-value.md` §19). Boundaries belong to the higher band. */
export function bandOf(value: number): LandBand {
  const bands = LAND_VALUE.bands as Record<Exclude<LandBand, 'modest'>, number>;
  if (value >= bands.elite) return 'elite';
  if (value >= bands.upscale) return 'upscale';
  if (value >= bands.middle) return 'middle';
  return 'modest';
}

/** The most floors a home may reach in a band: 2 / 3 / 4 / 5 (§19, P-7.3 reads it). */
export function maxHomeLevelFor(band: LandBand): number {
  return (LAND_VALUE.maxHomeLevel as Record<LandBand, number>)[band] ?? 2;
}

/** The same ceiling read straight from a value. */
export function maxHomeLevelAt(value: number): number {
  return maxHomeLevelFor(bandOf(value));
}

/** §4: every good contribution together stops at +40. */
export function cappedBonus(total: number): number {
  return Math.max(0, Math.min(LAND_VALUE.stackCap, total));
}

export interface LandValueGrid {
  /** Grid cells across: one per map cell, so a value belongs to exactly one cell. */
  res: number;
  /** `res × res` values, 0–100, one decimal. */
  values: Float32Array;
  /** The city's mean value. */
  average: number;
  /** Built homes per band. */
  homesByBand: Record<LandBand, number>;
  homes: number;
  /** Each built building's own value, read at its centre cell. */
  byBuilding: Record<string, number>;
  /** The game day it was worked out on (0 before the first day runs). */
  day: number;
}

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
const round1 = (value: number): number => Math.round(value * 10) / 10;

/**
 * Cells within a radius of any source cell, as a 0/1 grid. One breadth-first walk from every source
 * at once, so a river costs the map a single pass instead of a scan per cell.
 */
function nearCells(world: TerrainWorld, sources: Uint8Array, radiusCells: number): Uint8Array {
  const size = world.size;
  const reach = new Uint8Array(size * size);
  if (radiusCells < 0) return reach;
  const distance = new Int16Array(size * size).fill(-1);
  const queue: number[] = [];
  for (let index = 0; index < sources.length; index += 1) {
    if (!sources[index]) continue;
    distance[index] = 0;
    queue.push(index);
  }
  let head = 0;
  while (head < queue.length) {
    const index = queue[head];
    head += 1;
    const d = distance[index];
    if (d <= radiusCells) reach[index] = 1;
    if (d >= radiusCells) continue;
    const x = index % size;
    const z = Math.floor(index / size);
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const nx = x + dx;
      const nz = z + dz;
      if (!world.inBounds(nx, nz)) continue;
      const next = nz * size + nx;
      if (distance[next] !== -1) continue;
      distance[next] = d + 1;
      queue.push(next);
    }
  }
  return reach;
}

/** A cell grid of the water the map already has. */
function waterCells(world: TerrainWorld): Uint8Array {
  const size = world.size;
  const water = new Uint8Array(size * size);
  for (let z = 0; z < size; z += 1) {
    for (let x = 0; x < size; x += 1) {
      if (world.isWater(x, z)) water[z * size + x] = 1;
    }
  }
  return water;
}

/** Every tile a highway runs over, for the rules that ask how far away the nearest one is. */
export function highwayTiles(world: TerrainWorld): Array<{ x: number; z: number }> {
  let any = false;
  for (const edge of world.roads.edges.values()) any ||= edge.typeId === 'highway';
  if (!any) return [];
  const tiles: Array<{ x: number; z: number }> = [];
  highwayCells(world).forEach((on, index) => {
    if (on) tiles.push({ x: index % world.size, z: Math.floor(index / world.size) });
  });
  return tiles;
}

/** A cell grid of the road cells that carry a highway (`land-value.md` §2 and §17). */
function highwayCells(world: TerrainWorld): Uint8Array {
  const size = world.size;
  const highway = new Uint8Array(size * size);
  for (let index = 0; index < highway.length; index += 1) {
    const edges = world.roads.edgesAtCell(index);
    if (edges.length === 0) continue;
    if (edges.some((id) => world.roads.edges.get(id)?.typeId === 'highway')) highway[index] = 1;
  }
  return highway;
}

/** The best decoration (trees and fields) value reaching each cell, within the 32 m radius. */
function decorField(world: TerrainWorld): Float32Array {
  const size = world.size;
  const field = new Float32Array(size * size);
  const radius = Math.max(0, Math.round(balance.parks.decorRadiusMeters / CELL_METERS));
  for (const record of world.services) {
    if (record.cardId !== 'tree' && record.cardId !== 'field') continue;
    if (record.daysLeft > 0) continue;
    const value = decorValueOf(record.cardId);
    if (value <= 0) continue;
    const cx = Math.round((record.x0 + record.x1) / 2);
    const cz = Math.round((record.z0 + record.z1) / 2);
    for (let dz = -radius; dz <= radius; dz += 1) {
      const z = cz + dz;
      if (z < 0 || z >= size) continue;
      for (let dx = -radius; dx <= radius; dx += 1) {
        const x = cx + dx;
        if (x < 0 || x >= size) continue;
        // A circle of `radius` cells, the same distance rule `parks.ts` uses for decorations.
        if (dx * dx + dz * dz > radius * radius) continue;
        const index = z * size + x;
        field[index] = Math.max(field[index], value);
      }
    }
  }
  return field;
}

/** A tree's or field's own land value, read from the one card list (never a second number). */
const SERVICES_CARDS = (servicesData.cards ?? []) as Array<{ id: string; landValue?: number; serviceId?: string }>;
const DECOR_VALUES = new Map<string, number>();
for (const card of SERVICES_CARDS) {
  if (typeof card.landValue === 'number') DECOR_VALUES.set(card.id, card.landValue);
}

function decorValueOf(cardId: string): number {
  return DECOR_VALUES.get(cardId) ?? 0;
}

/** The grid index of an arbitrary cell/point in a smaller grid (pollution, crime). */
function coarseIndex(res: number, size: number, x: number, z: number): number {
  const gx = clamp(Math.floor((x * res) / size), 0, res - 1);
  const gz = clamp(Math.floor((z * res) / size), 0, res - 1);
  return gz * res + gx;
}

/**
 * Work the grid out from scratch. Reads only engines that already exist, so a park, a police
 * station or a factory changes the value through its own rules and not through a copy of them.
 */
export function computeLandValue(world: TerrainWorld, day = 0): LandValueGrid {
  const size = world.size;
  const n = size * size;
  const rules = LAND_VALUE;
  const values = new Float32Array(n);
  values.fill(rules.base);

  const waterReach = Math.round(rules.water.radiusMeters / CELL_METERS);
  const highwayReach = Math.round(rules.highway.radiusMeters / CELL_METERS);
  const nearWater = nearCells(world, waterCells(world), waterReach);
  const nearHighway = nearCells(world, highwayCells(world), highwayReach);
  const decor = decorField(world);
  // Phase 13B: props and landmarks add their own field, and a district's high-rise ban is worth +5
  // to its ground (owner answer 17a). A night-shop district pays for its extra noise here.
  const planted = decorLandValueField(world);
  const landmarkField = landmarkLandValueField(world);
  const noiseWeight = rules.pollution.noiseWeight;
  const careful = carefulField(world);
  const districtBonus = (index: number): number => {
    const id = world.districtCells[index] ?? 0;
    if (!id) return 0;
    const policies = world.economy.policies.districts[String(id)] ?? [];
    let bonus = 0;
    if (policies.includes('highRiseBan')) bonus += 5;
    if (policies.includes('nightShopHours')) bonus += 10 * noiseWeight;
    return bonus;
  };
  // The cells a building stands on take their decorations through `parkLandValue` in the second
  // pass, so they are skipped in the first one and nothing is counted twice.
  const builtCells = new Set<number>();
  for (const building of world.buildings) {
    const state = building.state as string;
    if (state !== 'built' && state !== 'abandoned') continue;
    for (let z = building.z0; z <= building.z1; z += 1) {
      for (let x = building.x0; x <= building.x1; x += 1) {
        if (world.inBounds(x, z)) builtCells.add(z * size + x);
      }
    }
  }

  const pollution = pollutionGrids(world);
  const crimeGrid = ensureCrimeGrid(world);
  const crimeResCells = crimeRes(world);

  // The first pass: ground, amenity and nuisance that every cell feels.
  for (let z = 0; z < size; z += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = z * size + x;
      let value = rules.base;
      const isWater = world.isWater(x, z);
      if (!isWater && nearWater[index]) value += rules.water.value;
      if (!builtCells.has(index)) value += decor[index] + planted[index] + landmarkField[index];
      value += districtBonus(index) + (careful.get(index) ?? 0);
      const gi = coarseIndex(pollution.res, size, x, z);
      value += Math.max(0, pollution.air[gi] ?? 0) * rules.pollution.airWeight;
      value += Math.max(0, pollution.noise[gi] ?? 0) * rules.pollution.noiseWeight;
      if (nearHighway[index]) value += rules.highway.value;
      const crimeIndex = coarseIndex(crimeResCells, size, x, z);
      value += clamp(crimeGrid[crimeIndex] ?? 0, 0, 100) * rules.crime.weight;
      values[index] = value;
    }
  }

  // The second pass: what one building gives or costs its own ground.
  const coverage = cityCoverage(world);
  const parks = parkLandValue(world);
  const utility = solveUtilities(world);
  // Garbage only costs value when it is actually piling up: a young city with no trucks yet has
  // plenty of uncollected homes and no piles, and it must not start on a -6 map.
  const garbagePiling = utility.garbage.produced > utility.garbage.collected + 1e-9;
  const garbage = new Set(garbagePiling ? utility.garbage.unserved : []);
  const byBuilding: Record<string, number> = {};
  const homesByBand: Record<LandBand, number> = { modest: 0, middle: 0, upscale: 0, elite: 0 };
  let homes = 0;
  let total = 0;
  let counted = 0;
  for (const building of world.buildings) {
    const state = building.state as string;
    if (state !== 'built' && state !== 'abandoned') continue;
    const park = parks.byBuilding[building.id] ?? 0;
    let good = park;
    const reached = new Set<string>();
    for (const serviceId of coverage.coveredBy[building.id] ?? []) {
      const service = coverage.byBuilding[serviceId]?.serviceId;
      if (service === 'police') good += rules.service.police;
      else if (service === 'health') good += rules.service.health;
      else if (service === 'education') good += rules.service.education;
      if (service === 'police' || service === 'health' || service === 'education') reached.add(service);
    }
    let bad = 0;
    if (state === 'abandoned') bad += rules.abandoned.value;
    if (garbage.has(building.id)) bad += rules.garbage.value;
    const cell = cellOf(world, building);
    // Everything a home could ask for lifts it to level 4 without a river; the river has its own view (129).
    const wellServed = reached.size === 3 && park > 0 && !nearWater[cell] ? rules.wellServed : 0;
    const bonus = cappedBonus(good) + wellServed + bad;
    // A heritage district is worth +5 % to its buildings (Phase 13, `districts.md` §2).
    const heritage = heritageFactorAt(world, cell % size, Math.floor(cell / size));
    const buildingValue = clamp((values[cell] + bonus) * heritage, 0, rules.max);
    paintBuilding(world, values, building, buildingValue);
    byBuilding[building.id] = round1(buildingValue);
    if (building.typeId === 'homes') {
      homes += 1;
      const band = bandOf(buildingValue);
      homesByBand[band] += 1;
    }
    total += buildingValue;
    counted += 1;
  }

  for (let index = 0; index < values.length; index += 1) {
    values[index] = round1(clamp(values[index], 0, rules.max));
  }

  return {
    res: size,
    values,
    average: counted === 0 ? round1(rules.base) : round1(total / counted),
    homesByBand,
    homes,
    byBuilding,
    day,
  };
}

/** The cell of a building a value is read at: its centre. */
function cellOf(world: TerrainWorld, building: BuildingRecord): number {
  const x = clamp(Math.floor((building.x0 + building.x1) / 2), 0, world.size - 1);
  const z = clamp(Math.floor((building.z0 + building.z1) / 2), 0, world.size - 1);
  return z * world.size + x;
}

/** Every cell the building stands on takes its value (its footprint is its neighbourhood). */
function paintBuilding(world: TerrainWorld, values: Float32Array, building: BuildingRecord, value: number): void {
  for (let z = building.z0; z <= building.z1; z += 1) {
    if (z < 0 || z >= world.size) continue;
    for (let x = building.x0; x <= building.x1; x += 1) {
      if (x < 0 || x >= world.size) continue;
      values[z * world.size + x] = value;
    }
  }
}

// ---------------------------------------------------------------------------
// The grid the rest of the game reads
// ---------------------------------------------------------------------------

const cache = new WeakMap<TerrainWorld, LandValueGrid>();

/**
 * How many times any grid has been recomputed. The approval memo (P-7.5) reads land value, and a
 * daily refresh does not bump a world revision, so it needs its own counter to notice a new grid.
 */
let generationCounter = 0;

/** The current generation number, for anything that memoises a value read off the grid. */
export function landValueGeneration(): number {
  return generationCounter;
}

/** The current grid, worked out the first time something asks. */
export function ensureLandValue(world: TerrainWorld, day = 0): LandValueGrid {
  const cached = cache.get(world);
  if (cached) return cached;
  return refreshLandValue(world, day);
}

/**
 * The once-a-day recompute (§12). If the solve throws, yesterday's grid is kept (§15) — a bad day
 * must never erase the map the player is reading.
 */
export function refreshLandValue(world: TerrainWorld, day = 0): LandValueGrid {
  const previous = cache.get(world);
  try {
    const next = computeLandValue(world, day);
    cache.set(world, next);
    generationCounter += 1;
    return next;
  } catch {
    if (previous) return previous;
    const empty: LandValueGrid = {
      res: world.size,
      values: new Float32Array(world.size * world.size).fill(LAND_VALUE.base),
      average: LAND_VALUE.base,
      homesByBand: { modest: 0, middle: 0, upscale: 0, elite: 0 },
      homes: 0,
      byBuilding: {},
      day,
    };
    cache.set(world, empty);
    return empty;
  }
}

/** Forget a world's grid (a load or a new city), so the next ask builds it again. */
export function clearLandValue(world: TerrainWorld): void {
  cache.delete(world);
}

/** The value at a map cell, 0–100. */
export function landValueAt(world: TerrainWorld, x: number, z: number): number {
  const grid = ensureLandValue(world);
  if (!world.inBounds(x, z)) return grid.average;
  return grid.values[z * world.size + x] ?? grid.average;
}

/** The value of the ground under a rectangle, read at its centre cell. */
export function landValueAtRect(
  world: TerrainWorld,
  rect: { x0: number; z0: number; x1: number; z1: number },
): number {
  const grid = ensureLandValue(world);
  const x = clamp(Math.floor((rect.x0 + rect.x1) / 2), 0, world.size - 1);
  const z = clamp(Math.floor((rect.z0 + rect.z1) / 2), 0, world.size - 1);
  return grid.values[z * world.size + x] ?? grid.average;
}

/** A building's own value: its centre cell, or the grid's average when it has none. */
export function landValueOf(world: TerrainWorld, building: BuildingRecord): number {
  const grid = ensureLandValue(world);
  const recorded = grid.byBuilding[building.id];
  if (typeof recorded === 'number') return recorded;
  return landValueAtRect(world, building);
}

/** The city's land value as one line for the HUD and the layer. */
export function landValueReport(world: TerrainWorld): LandValueGrid {
  return ensureLandValue(world);
}

/** True when the value is at or above the §19 upscale band (70). */
export function isUpscale(value: number): boolean {
  return value >= LAND_VALUE.layer.upscaleAt;
}
