import districtData from '../data/districts.json';
import type { TerrainWorld } from './world';

/**
 * The heritage rule, on its own (Phase 13, `docs/specs/districts.md` §2, §4, §7).
 *
 * A heritage district protects every building inside it from being bulldozed and is worth +5 % land
 * value. Both answers are needed by engines that must not import `districts.ts` (which imports
 * `policies.ts`): the land-value grid, the bulldozer and the districts engine itself all read this
 * one file, so the numbers cannot drift apart.
 */

export const HERITAGE_RULES = districtData.heritage;

/** The district number covering a cell (0 = the City's own land). */
function districtIdAt(world: TerrainWorld, x: number, z: number): number {
  if (!world.inBounds(x, z)) return 0;
  return world.districtCells[world.cellIndex(x, z)] ?? 0;
}

/** True when the cell belongs to a district that has been declared historic. */
export function heritageAt(world: TerrainWorld, x: number, z: number): boolean {
  const id = districtIdAt(world, x, z);
  if (!id) return false;
  return world.districts.some((district) => district.id === id && district.heritage);
}

/** True when the player paused growth in the district covering a cell (play-test 20k: 92). */
export function growthPausedAt(world: TerrainWorld, x: number, z: number): boolean {
  const id = districtIdAt(world, x, z);
  return id > 0 && world.districts.some((district) => district.id === id && district.pauseGrowth === true);
}

/** The land-value multiplier a cell's heritage status gives (1.05 inside, 1 outside). */
export function heritageFactorAt(world: TerrainWorld, x: number, z: number): number {
  return heritageAt(world, x, z) ? 1 + HERITAGE_RULES.landValuePercent / 100 : 1;
}

/**
 * True when the district covering a cell has one of its own policies switched on (Phase 13B).
 * Read straight off the saved policy state, so a district rule can be asked from an engine that
 * must not import `policies.ts` (which reads `districts.ts`).
 */
export function districtPolicyOn(world: TerrainWorld, x: number, z: number, policyId: string): boolean {
  const id = districtIdAt(world, x, z);
  if (!id) return false;
  return (world.economy.policies.districts[String(id)] ?? []).includes(policyId);
}

/** The district number of a building, read at its centre cell. */
export function districtIdOfRect(
  world: TerrainWorld,
  rect: { x0: number; z0: number; x1: number; z1: number },
): number {
  const x = Math.floor((rect.x0 + rect.x1) / 2);
  const z = Math.floor((rect.z0 + rect.z1) / 2);
  return districtIdAt(world, x, z);
}
