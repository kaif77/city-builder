import type { TerrainWorld } from './world';

/** Fires and disasters are no time for jokes. */
export const isCalm = (world: TerrainWorld): boolean => !world.fires.some((fire) => !fire.out) && (world.disasters?.active.length ?? 0) === 0;
