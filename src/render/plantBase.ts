import type { TerrainWorld } from '../engine/world';

/** How far the paint of a dam's own water sits above its base, so it meets the river's surface. */
const DAM_WATERLINE = 0.25;
/** A dam in the river may sit this far into a steep bank before the whole dam rises. */
const DAM_BANK_SINK = 1;

/**
 * The height a plant stands on, and the lowest ground under it. It stands on its highest ground, so a slope
 * never swallows it (play-test 20k: 76, 121). A dam in the river stands at the water, not on the river bed.
 */
export function plantBase(world: TerrainWorld, record: { x0: number; z0: number; x1: number; z1: number }): { base: number; low: number } {
  let high = -Infinity;
  let low = Infinity;
  let water = -Infinity;
  for (let z = record.z0; z <= record.z1; z += 1) {
    for (let x = record.x0; x <= record.x1; x += 1) {
      const height = world.cellHeight(x, z);
      low = Math.min(low, height);
      if (world.isWater(x, z)) water = Math.max(water, world.waterLevelAt(x, z));
      else high = Math.max(high, height);
    }
  }
  if (water === -Infinity) return { base: high, low };
  return { base: Math.max(water - DAM_WATERLINE, high - DAM_BANK_SINK), low };
}
