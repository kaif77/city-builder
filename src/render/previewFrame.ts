import type { TileCoord } from '../engine/world';

/** A block of cells, in cell coordinates (the far edge is exclusive). */
export interface CellBounds {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

/**
 * The faint grid drawn around a road hover marker (owner report 2026-11-16: the green square for a
 * wide road looked off-centre). The frame is the footprint grown by one cell on every side, so the
 * footprint is always in the middle of it: one cell gives 3 x 3, a two-cell-wide road gives 4 x 4.
 * That is what makes the marker read as centred, without moving the cells the road claims.
 *
 * The frame is the same block, drawn on the same cells, so nothing about placement changes.
 */
export function previewFrame(tiles: TileCoord[], size: number, margin = 1): CellBounds | null {
  if (tiles.length === 0) return null;
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  for (const tile of tiles) {
    minX = Math.min(minX, tile.x);
    minZ = Math.min(minZ, tile.z);
    maxX = Math.max(maxX, tile.x);
    maxZ = Math.max(maxZ, tile.z);
  }
  const x0 = Math.max(0, minX - margin);
  const z0 = Math.max(0, minZ - margin);
  const x1 = Math.min(size, maxX + 1 + margin);
  const z1 = Math.min(size, maxZ + 1 + margin);
  if (x1 <= x0 || z1 <= z0) return null;
  return { x0, z0, x1, z1 };
}
