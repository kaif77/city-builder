import lotsData from '../data/lots.json';
import type { Command } from './commands';
import type { TerrainWorld, TileCoord } from './world';
import { ZONE_RULES, zoneAtValue } from './zones';

/**
 * Lots (aspect 5 of `docs/specs/zoning.md`): painted zone cells group into rectangles of 1×1 to
 * 4×4 along the frontage, and each lot remembers the road cell it faces and whether it can still
 * reach a road.
 *
 * Lots are **worked out from the zone bytes**, never saved: the same zones and the same city seed
 * always give the same lots, so old saves need no migration and no new save field.
 */

export const LOT_RULES = {
  maxSizeCells: lotsData.maxSizeCells,
  /** A waiting lot with no growth for this many game days goes back to unzoned (zoning.md §8). */
  decayDays: lotsData.decayDays,
  seedSalt: lotsData.seedSalt,
} as const;

export type LotEdge = 'N' | 'S' | 'E' | 'W';
export type LotState = 'waiting' | 'noAccess';

export interface LotFrontage {
  /** The road cell the lot faces. */
  x: number;
  z: number;
  /** Which side of the lot that road is on (N is up-map, smaller z). */
  edge: LotEdge;
}

export interface ZoneLot {
  /** Stable while the same rectangle keeps the same zone: `x0,z0,x1,z1,value`. */
  id: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  cells: TileCoord[];
  value: number;
  typeId: string;
  densityId: string;
  /** Null when no road is in reach any more. */
  frontage: LotFrontage | null;
  state: LotState;
}

/** Idle days per lot id, kept in the UI so a re-grouped lot starts its count again. */
export type LotAges = Record<string, number>;

/** Deterministic from the city seed, the corner and the zone, so a city always groups the same way. */
function shapeHash(seed: number, x: number, z: number, value: number): number {
  let h = (seed ^ LOT_RULES.seedSalt) >>> 0;
  h = Math.imul(h ^ x, 0x85ebca6b);
  h = Math.imul(h ^ z, 0xc2b2ae35);
  h = Math.imul(h ^ value, 0x27d4aeff);
  h ^= h >>> 15;
  return h >>> 0;
}

/**
 * The road a plot faces: the nearest one straight across from a side of it. A road that only passes a corner
 * (the end of a side street, or the tile beside a plot on a north–south street) counts when nothing else is in
 * reach: it gives access, but no home should turn its door to it while its own street runs past.
 */
export function frontageOf(
  world: TerrainWorld,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
): LotFrontage | null {
  const isRoad = (x: number, z: number) => world.inBounds(x, z) && world.roadCells.has(world.cellIndex(x, z));
  const reach = ZONE_RULES.maxDepthCells;
  for (const corners of [false, true]) {
    for (let d = 1; d <= reach; d += 1) {
      const more = corners ? d : 0;
      for (let x = x0 - more; x <= x1 + more; x += 1) {
        if (isRoad(x, z0 - d)) return { x, z: z0 - d, edge: 'N' };
        if (isRoad(x, z1 + d)) return { x, z: z1 + d, edge: 'S' };
      }
      for (let z = z0 - more; z <= z1 + more; z += 1) {
        if (isRoad(x0 - d, z)) return { x: x0 - d, z, edge: 'W' };
        if (isRoad(x1 + d, z)) return { x: x1 + d, z, edge: 'E' };
      }
    }
  }
  return null;
}

function makeLot(
  world: TerrainWorld,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  value: number,
): ZoneLot {
  const picked = zoneAtValue(value);
  const cells: TileCoord[] = [];
  for (let z = z0; z <= z1; z += 1) {
    for (let x = x0; x <= x1; x += 1) cells.push({ x, z });
  }
  const frontage = frontageOf(world, x0, z0, x1, z1);
  return {
    id: `${x0},${z0},${x1},${z1},${value}`,
    x0,
    z0,
    x1,
    z1,
    cells,
    value,
    typeId: picked?.typeId ?? '',
    densityId: picked?.densityId ?? '',
    frontage,
    state: frontage ? 'waiting' : 'noAccess',
  };
}

/**
 * Group the painted cells into lots, scanning top-left to bottom-right. Each lot takes a rectangle
 * of the cells that share its zone type and density: the shape comes from the city seed, is cut
 * short where the zone changes, and never spans two zones, two densities or 4 cells a side.
 */
export function buildLots(world: TerrainWorld): ZoneLot[] {
  const size = world.size;
  const value0 = world.zones;
  const taken = new Uint8Array(value0.length);
  const lots: ZoneLot[] = [];
  const max = LOT_RULES.maxSizeCells;

  for (let z = 0; z < size; z += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = z * size + x;
      if (taken[index]) continue;
      const value = value0[index];
      if (value === 0) continue;

      // How far the same zone runs to the right without being claimed yet.
      let runWidth = 0;
      while (x + runWidth < size) {
        const i = z * size + x + runWidth;
        if (taken[i] || value0[i] !== value) break;
        runWidth += 1;
      }

      const h = shapeHash(world.meta.seed ?? 1, x, z, value);
      const wantedWidth = Math.min(max, 1 + (h % max));
      const width = Math.max(1, Math.min(runWidth, wantedWidth));

      // How many rows below keep this value across the chosen width.
      let maxHeight = 0;
      for (let dz = 0; dz < max && z + dz < size; dz += 1) {
        let rowOk = true;
        for (let dx = 0; dx < width && rowOk; dx += 1) {
          const i = (z + dz) * size + x + dx;
          if (taken[i] || value0[i] !== value) rowOk = false;
        }
        if (!rowOk) break;
        maxHeight += 1;
      }
      const wantedHeight = Math.min(max, 1 + ((h >>> 4) % max));
      const height = Math.max(1, Math.min(maxHeight, wantedHeight));

      for (let dz = 0; dz < height; dz += 1) {
        for (let dx = 0; dx < width; dx += 1) taken[(z + dz) * size + x + dx] = 1;
      }
      lots.push(makeLot(world, x, z, x + width - 1, z + height - 1, value));
    }
  }
  return lots;
}

/** The lots as they are now, worked out again only when something they read has changed. */
export function lotsOf(world: TerrainWorld): ZoneLot[] {
  if (!world.lotsDirty) return world.lots;
  const lots = buildLots(world);
  world.commitLots(lots);
  return lots;
}

export function lotsSummary(world: TerrainWorld): {
  total: number;
  waiting: number;
  noAccess: number;
  built: number;
} {
  const lots = lotsOf(world);
  let noAccess = 0;
  let built = 0;
  let total = 0;
  for (const lot of lots) {
    // A lot with a building on it is no longer waiting for anything (P-3.4).
    if (lotHasBuilding(world, lot)) {
      built += 1;
      continue;
    }
    total += 1;
    if (lot.state === 'noAccess') noAccess += 1;
  }
  return { total, waiting: total - noAccess, noAccess, built };
}

/** True when a grown building stands on this lot (its cells are occupied by one). */
export function lotHasBuilding(world: TerrainWorld, lot: ZoneLot): boolean {
  for (const cell of lot.cells) {
    if (world.occupantAt(cell.x, cell.z)?.kind === 'building') return true;
  }
  return false;
}

/**
 * Count idle days for the lots that are waiting for growth, and return the cells of every lot
 * that has now waited `decayDays` (aspect 8: idle lots go back to unzoned). Blocked lots keep
 * their zone and their warning: the player can still see what is wrong and fix the road.
 */
export function ageLots(world: TerrainWorld, ages: LotAges, days: number): TileCoord[] {
  if (!Number.isFinite(days) || days <= 0) return [];
  const lots = lotsOf(world);
  const live = new Set(lots.map((lot) => lot.id));
  for (const key of Object.keys(ages)) if (!live.has(key)) delete ages[key];

  const decayed: TileCoord[] = [];
  for (const lot of lots) {
    if (lot.state !== 'waiting') continue;
    // A lot with a building on it is not idle: it never decays (P-3.4).
    if (lotHasBuilding(world, lot)) continue;
    const next = (ages[lot.id] ?? 0) + days;
    if (next >= LOT_RULES.decayDays) {
      delete ages[lot.id];
      decayed.push(...lot.cells);
    } else {
      ages[lot.id] = next;
    }
  }
  return decayed;
}

/** One undo step for a decayed lot stroke: the cells go back to what they were. */
export function lotDecayCommand(world: TerrainWorld, cells: TileCoord[]): Command | null {
  if (cells.length === 0) return null;
  const before = cells.map((cell) => world.zoneValueAt(cell.x, cell.z));
  return {
    labelKey: 'cmd.zoneDecay',
    moneyDelta: 0,
    do: () => {
      for (const cell of cells) world.setZoneValue(cell.x, cell.z, 0);
      world.markCellsDirty(cells);
      world.touch();
    },
    undo: () => {
      cells.forEach((cell, index) => world.setZoneValue(cell.x, cell.z, before[index]));
      world.markCellsDirty(cells);
      world.touch();
    },
  };
}
