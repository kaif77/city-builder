/**
 * Bridges, viaducts and tunnels (step C-2.4): the numbers from `structures.json` and the small
 * pieces of geometry the rules need — where a road is over water, how long that crossing is, where
 * the piers stand and how much ramp a height needs. Pure: it reads the world, never changes it.
 */
import structuresData from '../data/structures.json';
import { centrePath, type Pt } from './roadCurve';
import type { RoadStructure } from './roadGraph';
import { CELL_METERS, type TerrainWorld, type TileCoord } from './world';

export type StructureKind = RoadStructure;

export interface BridgeVariant {
  id: string;
  nameKey: string;
  maxSpanMeters: number;
  unlockResidents: number;
  costMult: number;
  upkeepMult: number;
}

export const STRUCTURE_RULES = structuresData;
export const BRIDGE_VARIANTS = structuresData.bridge.variants as BridgeVariant[];
export const VIADUCT_RULES = structuresData.viaduct;
export const TUNNEL_RULES = structuresData.tunnel;
export const STRUCTURE_ART = structuresData.art;
const BRIDGE_CLEARANCE_METERS = structuresData.bridge.clearanceMeters;

/** The deck height a set of water cells needs: the highest water level there plus the clearance. */
export function deckHeightFor(world: TerrainWorld, cells: TileCoord[]): number {
  let level = -Infinity;
  for (const cell of cells) {
    if (!world.isWater(cell.x, cell.z)) continue;
    level = Math.max(level, world.waterLevelAt(cell.x, cell.z));
  }
  return (Number.isFinite(level) ? level : world.cellHeight(cells[0]?.x ?? 0, cells[0]?.z ?? 0)) + BRIDGE_CLEARANCE_METERS;
}

/** Price multiplier for a structure (a bridge uses its span's own variant instead). */
export function structureCostMult(kind: StructureKind): number {
  if (kind === 'viaduct') return structuresData.viaduct.costMult;
  if (kind === 'tunnel') return structuresData.tunnel.costMult;
  return structuresData.bridge.costMult;
}

/** The bridge style a span gets: beam up to 64 m, arch up to 128 m, cable up to 256 m. */
export function bridgeStyleForSpan(spanMeters: number): BridgeVariant | null {
  for (const variant of BRIDGE_VARIANTS) if (spanMeters <= variant.maxSpanMeters) return variant;
  return null;
}

/**
 * The bridge a road of this type may build over `spanMeters` of water, or null when the span is
 * longer than the type's own maximum (`msg.roads.spanTooLong`).
 */
export function bridgeVariantFor(spanMeters: number, typeMaxSpanMeters: number): BridgeVariant | null {
  if (spanMeters > typeMaxSpanMeters) return null;
  return bridgeStyleForSpan(spanMeters);
}

/** Points along a road, resampled every `step` metres, in order from the lower end to the higher end. */
function resample(path: Pt[], step: number): Pt[] {
  if (path.length < 2) return path;
  const out: Pt[] = [path[0]];
  let carry = 0;
  for (let i = 1; i < path.length; i += 1) {
    const a = path[i - 1];
    const b = path[i];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    if (length === 0) continue;
    let travelled = step - carry;
    while (travelled <= length) {
      out.push({ x: a.x + ((b.x - a.x) * travelled) / length, z: a.z + ((b.z - a.z) * travelled) / length });
      travelled += step;
    }
    carry = length - (travelled - step);
  }
  const last = path[path.length - 1];
  const tail = out[out.length - 1];
  if (Math.hypot(tail.x - last.x, tail.z - last.z) > 0.01) out.push({ x: last.x, z: last.z });
  return out;
}

export interface WaterRun {
  /** Length of the longest stretch of water the road crosses, in metres. */
  meters: number;
  /** Deck height over the water: the highest water level there plus the clearance. */
  deckMeters: number;
  /** Every water cell the road crosses. */
  cells: TileCoord[];
}

/**
 * How much water a road crosses: the longest run of water along its line, the cells it covers and
 * the deck height that run needs (highest water level + clearance).
 */
export function waterRunAlong(world: TerrainWorld, a: Pt, b: Pt, mid: Pt | null): WaterRun | null {
  const path = resample(centrePath(a, b, mid, 2), 2);
  if (path.length < 2) return null;
  const cells: TileCoord[] = [];
  let level = -Infinity;
  let runStart: Pt | null = null;
  let longest = 0;
  let previous: Pt | null = null;
  const closeRun = (end: Pt | null) => {
    if (!runStart || !end) return;
    longest = Math.max(longest, Math.hypot(end.x - runStart.x, end.z - runStart.z));
    runStart = null;
  };
  for (const point of path) {
    const cell = { x: Math.floor(point.x / CELL_METERS), z: Math.floor(point.z / CELL_METERS) };
    const wet = world.inBounds(cell.x, cell.z) && world.isWater(cell.x, cell.z);
    if (wet) {
      if (!runStart) runStart = point;
      level = Math.max(level, world.waterLevelAt(cell.x, cell.z));
      if (!cells.some((other) => other.x === cell.x && other.z === cell.z)) cells.push(cell);
    } else {
      closeRun(previous);
    }
    previous = point;
  }
  closeRun(path[path.length - 1]);
  if (cells.length === 0 || !Number.isFinite(level)) return null;
  return {
    meters: Math.max(longest, cells.length * CELL_METERS * 0.5),
    deckMeters: level + structuresData.bridge.clearanceMeters,
    cells,
  };
}

/** Points along a road every `spacing` metres where a pier stands (empty near both ends). */
export function pierPoints(a: Pt, b: Pt, mid: Pt | null, spacing: number): Pt[] {
  const path = resample(centrePath(a, b, mid, 1), 1);
  const points: Pt[] = [];
  if (path.length < 2) return points;
  let total = 0;
  for (let i = 1; i < path.length; i += 1) total += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
  const count = Math.max(0, Math.ceil(total / spacing) - 1);
  for (let n = 1; n <= count; n += 1) {
    const wanted = n * spacing;
    let travelled = 0;
    for (let i = 1; i < path.length; i += 1) {
      const step = Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
      if (travelled + step >= wanted) {
        const t = step === 0 ? 0 : (wanted - travelled) / step;
        points.push({
          x: path[i - 1].x + (path[i].x - path[i - 1].x) * t,
          z: path[i - 1].z + (path[i].z - path[i - 1].z) * t,
        });
        break;
      }
      travelled += step;
    }
  }
  return points;
}

/** How much road a ramp up to (or down from) `heightMeters` needs at this type's steepest grade. */
export function rampMetersFor(heightMeters: number, maxGradePercent: number): number {
  if (heightMeters <= 0 || maxGradePercent <= 0) return 0;
  return (heightMeters * 100) / maxGradePercent;
}
