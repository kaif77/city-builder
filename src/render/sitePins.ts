import { jobsOf, buildersOn, waitsForTeam } from '../engine/builders';
import type { TerrainWorld } from '../engine/world';
import type { SupplyPin } from './supplyPins';

/** Steps in the ring over a site, so few pictures are ever made. */
const RING_STEPS = 8;
const TOP_METERS = 12;

/** A ring that fills while a team works, and an hourglass over what waits for one (builder-teams.md §6). */
export function sitePins(world: TerrainWorld): SupplyPin[] {
  if (!buildersOn(world)) return [];
  return jobsOf(world).map((job) => {
    const done = Math.min(RING_STEPS - 1, Math.max(0, Math.floor((1 - job.left / Math.max(0.01, job.total)) * RING_STEPS)));
    return {
      kind: waitsForTeam(world, job.id) ? 'wait' : (`work-${done}` as const),
      x: job.x, z: job.z, top: world.cellHeight(Math.floor(job.x), Math.floor(job.z)) + TOP_METERS, count: 1, buildingId: '', siteId: job.id,
    };
  });
}

export const sitePinsKey = (pins: SupplyPin[]): string => pins.map((pin) => `${pin.siteId}:${pin.kind}:${pin.x}:${pin.z}`).join();
