/**
 * The congestion picture, published for the other grids (Phase 11, P-11.5).
 *
 * `traffic.ts` solves the flows; `utilities.ts` builds the smog and noise grids. If the pollution
 * grid imported the traffic model there would be a circle (traffic → population → pollution →
 * traffic). So the traffic solve leaves its answer here, keyed by world, and the pollution pass reads
 * it without importing anything back. A world that has never been solved simply reads free flow (1).
 */
import type { TerrainWorld } from './world';

interface Published {
  version: string;
  factors: Map<number, number>;
}

const PUBLISHED = new WeakMap<TerrainWorld, Published>();

/** Called by the traffic solve after it works out every cell's factor. */
export function publishCongestion(world: TerrainWorld, factors: Map<number, number>, version: string): void {
  PUBLISHED.set(world, { version, factors: new Map(factors) });
}

/** The BPR factor on one road cell, or 1 when the traffic has not been solved yet. */
export function publishedCongestion(world: TerrainWorld, index: number): number {
  return PUBLISHED.get(world)?.factors.get(index) ?? 1;
}

/** A stamp the pollution cache can key on, so a busier city rebuilds its noise grid. */
export function congestionVersion(world: TerrainWorld): string {
  return PUBLISHED.get(world)?.version ?? '';
}
