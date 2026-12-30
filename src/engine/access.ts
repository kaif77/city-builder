import type { TerrainWorld, TileCoord } from './world';
import { ZONE_RULES } from './zones';

/**
 * Which street a building uses: one answer for growth, power, water, garbage, services, jobs and traffic.
 *
 * Something the player places needs a street right beside it (8-neighbour). A building that grew on a
 * zone may stand in the second to fourth row behind the street, because that is how deep a street
 * serves its lots (`zoning.md` §2, `maxDepthCells`): it uses the nearest street within that depth.
 * Growth always worked that way, but everything else looked one tile out, so the back rows of every
 * block grew, never got power, and emptied after three weeks (play-test 2026-12-27).
 */
export function streetCellsOf(world: TerrainWorld, record: Footprint): TileCoord[] {
  // Asked for every building several times a day, so the answer is kept until a street tile changes.
  const known = kept.get(record);
  const at = `${record.x0},${record.z0},${record.x1},${record.z1}`;
  if (known && known.world === world && known.streets === world.roadCells.version && known.at === at) return known.cells;
  const cells = findStreetCells(world, record);
  kept.set(record, { world, streets: world.roadCells.version, at, cells });
  return cells;
}

interface Footprint {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  placedBy?: string;
}

const kept = new WeakMap<Footprint, { world: TerrainWorld; streets: number; at: string; cells: TileCoord[] }>();

function findStreetCells(world: TerrainWorld, record: Footprint): TileCoord[] {
  const reach = record.placedBy === 'growth' ? ZONE_RULES.maxDepthCells : 1;
  for (let d = 1; d <= reach; d += 1) {
    const cells: TileCoord[] = [];
    const take = (x: number, z: number) => {
      if (world.inBounds(x, z) && world.roadCells.has(world.cellIndex(x, z))) cells.push({ x, z });
    };
    for (let z = record.z0 - d; z <= record.z1 + d; z += 1) {
      const edge = z === record.z0 - d || z === record.z1 + d;
      for (let x = record.x0 - d; x <= record.x1 + d; x += edge ? 1 : record.x1 - record.x0 + d * 2) take(x, z);
    }
    if (cells.length > 0) return cells;
  }
  return [];
}
