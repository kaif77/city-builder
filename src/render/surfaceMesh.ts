import { SURFACE_COLOURS_PER_MATERIAL, surfaceMaterialByNumber } from '../engine/surfaces';
import { CELL_METERS, type TerrainWorld } from '../engine/world';
import type { MeshData } from './terrainMesh';
import { emptyBuffers, pushQuad, rgbOf, toMesh, type Buffers } from './utilityMesh';

/**
 * Phase 13B art: painted ground. One flat, vertex-coloured square per painted cell, a few
 * centimetres over the terrain, merged into one buffer and drawn as one call. The colour is the
 * material's own palette (`surfaces.json`), so a new material needs no new code.
 *
 * A surface is cosmetic (owner answer 15a): this mesh never touches value, taxes or growth.
 */

const LIFT = 0.035;

export function buildSurfaceMesh(world: TerrainWorld): MeshData {
  const buffers: Buffers = emptyBuffers();
  const grid = world.surfaces;
  if (!grid) return toMesh(buffers);
  const half = (world.size * CELL_METERS) / 2;
  const size = world.size;
  for (let index = 0; index < grid.length; index += 1) {
    const value = grid[index];
    if (value === 0) continue;
    const found = surfaceMaterialByNumber(value);
    if (!found) continue;
    const hex = found.material.colors[found.colourIndex] ?? found.material.colors[0];
    const rgb = rgbOf(hex);
    const x = index % size;
    const z = Math.floor(index / size);
    const y = world.surfaceHeightAt(x + 0.5, z + 0.5) + LIFT;
    const ax = x * CELL_METERS - half;
    const az = z * CELL_METERS - half;
    const bx = (x + 1) * CELL_METERS - half;
    const bz = (z + 1) * CELL_METERS - half;
    // Corners wound so the square faces up: the camera is always above the ground.
    pushQuad(buffers, [ax, y, az], [ax, y, bz], [bx, y, bz], [bx, y, az], rgb);
  }
  void SURFACE_COLOURS_PER_MATERIAL;
  return toMesh(buffers);
}

/** True when no cell is painted, so the scene can skip an empty rebuild. */
export function surfaceMeshEmpty(world: TerrainWorld): boolean {
  if (!world.surfaces) return true;
  for (let index = 0; index < world.surfaces.length; index += 1) {
    if (world.surfaces[index] !== 0) return false;
  }
  return true;
}
