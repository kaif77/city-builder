import { BUILDERS, jobsOf, buildersOn, waitsForTeam } from '../engine/builders';
import { siteProgress } from '../engine/buildings';
import type { TerrainWorld } from '../engine/world';
import { drawnHeight } from './cityModels';
import type { SupplyPin } from './supplyPins';

/** Steps in the ring over a site, so few pictures are ever made. */
const RING_STEPS = 8;
const TOP_METERS = 12;

const ring = (done: number): `work-${number}` => `work-${Math.min(RING_STEPS - 1, Math.max(0, Math.floor(done * RING_STEPS)))}`;

/** A ring that fills while a team works, and an hourglass over what waits for one (builder-teams.md §6). */
export function sitePins(world: TerrainWorld, cell = 1): SupplyPin[] {
  const jobs = buildersOn(world) ? jobsOf(world) : [];
  const own = jobs.map((job): SupplyPin => ({
    kind: waitsForTeam(world, job.id) ? 'wait' : ring(job.done),
    x: job.x, z: job.z, top: world.cellHeight(Math.floor(job.x), Math.floor(job.z)) + TOP_METERS, count: 1, buildingId: '', siteId: job.id,
  }));
  return [...own, ...zonePins(world, cell)];
}

/**
 * The zone builders' sites and the homes that wait to be rebuilt (owner request 2026-12-29). From close by each has its own
 * small sign; from further away those of one block share a sign with their number, so they never hide the town.
 */
function zonePins(world: TerrainWorld, cell: number): SupplyPin[] {
  const groups = new Map<string, { waits: boolean; n: number; x: number; z: number; top: number; done: number; id: string }>();
  const inCity = { true: 0, false: 0 };
  for (const building of world.buildings) if (building.rebuild) inCity.true += 1; else if (building.state === 'constructing') inCity.false += 1;
  for (const building of world.buildings) {
    const waits = building.rebuild !== undefined;
    if (!waits && (building.state !== 'constructing' || building.placedBy === 'player')) continue;
    // A ruin put up again belongs to the player's teams and has its ring already.
    if (!waits && world.builders.urgent.includes(building.id)) continue;
    const x = (building.x0 + building.x1 + 1) / 2;
    const z = (building.z0 + building.z1 + 1) / 2;
    const block = cell <= 1 && inCity[`${waits}`] <= BUILDERS.zoneSigns.mostSingle ? 0 : Math.max(cell, waits ? BUILDERS.zoneSigns.waitingTiles : BUILDERS.zoneSigns.ringTiles);
    const key = block ? `${waits}:${Math.floor(x / block)}:${Math.floor(z / block)}` : building.id;
    const top = world.cellHeight(building.x0, building.z0) + (waits ? drawnHeight(building) + 3 : TOP_METERS);
    const group = groups.get(key);
    if (!group) {
      groups.set(key, { waits, n: 1, x, z, top, done: waits ? 0 : siteProgress(building), id: building.id });
      continue;
    }
    group.n += 1;
    group.x += x;
    group.z += z;
    group.top = Math.max(group.top, top);
    if (!waits) group.done += siteProgress(building);
  }
  return [...groups.values()].map(({ waits, n, x, z, top, done, id }) => ({
    kind: waits ? 'wait' : ring(done / n), x: x / n, z: z / n, top, count: n, buildingId: id, zone: true,
  }));
}

export const sitePinsKey = (pins: SupplyPin[]): string => pins.map((pin) => `${pin.siteId ?? pin.buildingId}:${pin.kind}:${pin.count}:${pin.x}:${pin.z}`).join();
