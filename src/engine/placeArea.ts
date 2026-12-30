import type { PreviewResult } from './preview';
import { placedCard } from './placedBuildings';
import { riverSpots } from './placeSnap';
import { reachCells, serviceCard, type ServiceRecord } from './services';
import { homeTiles, placingReasons, serviceReach, type ServiceReason } from './whoServed';
import { smokePreview, smokeStrength } from './smoke';
import { reachCellsOf, utilityCard, type UtilityRecord } from './utilities';
import type { TerrainWorld, TileCoord } from './world';
import { zoneAtValue } from './zones';

/**
 * What a building would reach before it is placed (play-test 20k: 9, 18, 99): the circle or the streets it
 * serves, and the smoke it would send over the homes downwind. The hover preview draws it, so the player
 * never has to guess from "Reach 8 tiles".
 */
export interface PreviewArea {
  /** `gain`: homes that would get a place; `had`: homes that have one already. */
  kind: 'reach' | 'smoke' | 'spots' | 'gain' | 'had';
  tiles: TileCoord[];
}

export interface PlaceArea {
  areas: PreviewArea[];
  /** Homes the smoke would reach, and how many would sit in heavy smoke. Null when it makes none. */
  smoke: { homes: number; heavy: number } | null;
  /** Who a service building would cover here, or why nobody. */
  served?: ServiceReason[];
}

let last: { world: TerrainWorld; key: string; area: PlaceArea } | null = null;

export function placeArea(world: TerrainWorld, result: PreviewResult): PlaceArea | null {
  const utility = result.utility ? utilityCard(result.utility.cardId) : undefined;
  const service = result.service ? serviceCard(result.service.cardId) : undefined;
  const placed = result.place ? placedCard(result.place.cardId) : undefined;
  const zoned = result.zone && !result.zone.deleting ? zoneAtValue(result.zone.value) : undefined;
  const industry = placed?.typeId === 'industry' || zoned?.typeId === 'industry';
  if ((!utility && !service && !industry) || result.tiles.length === 0) return null;
  const first = result.tiles[0];
  const end = result.tiles[result.tiles.length - 1];
  const key = [utility?.id, service?.id, industry, first.x, first.z, end.x, end.z, world.buildingRevision, world.utilityRevision, world.serviceRevision, world.educationRevision, world.population, world.roads.version].join(':');
  if (last && last.world === world && last.key === key) return last.area;

  const spot = { x0: first.x, z0: first.z, x1: end.x, z1: end.z };
  const areas: PreviewArea[] = [];
  if (utility && utility.radiusTiles > 0) areas.push({ kind: 'reach', tiles: reachCellsOf(world, spot as UtilityRecord, utility.radiusTiles) });
  if (service) areas.push({ kind: 'reach', tiles: reachCells(world, { ...spot, cardId: service.id, equipLevel: 0 } as ServiceRecord) });
  if (utility?.needs === 'water') areas.push({ kind: 'spots', tiles: riverSpots(world, utility.id, first) });
  const smoke = smokePreview(world, result.tiles, smokeStrength({ utilityCardId: utility?.id, industry }));
  if (smoke) areas.push({ kind: 'smoke', tiles: smoke.tiles });
  const area: PlaceArea = { areas, smoke: smoke ? { homes: smoke.homes, heavy: smoke.heavy } : null };
  if (service) {
    const who = serviceReach(world, service, spot);
    areas.push({ kind: 'had', tiles: homeTiles(who.hadHomes) }, { kind: 'gain', tiles: homeTiles(who.newHomes) });
    area.served = placingReasons(world, service, spot, who);
  }
  last = { world, key, area };
  return area;
}
