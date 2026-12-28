import { buildingDef } from './buildings';
import { lotHasBuilding, lotsOf } from './lots';
import { solveUtilities, utilityNeed, type UtilityCategoryId } from './utilities';
import type { TerrainWorld } from './world';
import zoneData from '../data/zones.json';
import { zoneAtValue } from './zones';

export interface ZoneNeed {
  kind: UtilityCategoryId;
  /** What the empty zoned land will ask for once it is full. */
  need: number;
  /** What the running plants have left today. */
  spare: number;
  enough: boolean;
}

export const ZONE_NEED_KINDS = ['power', 'water', 'sewage'] as const satisfies readonly UtilityCategoryId[];

/**
 * What zoned land will want from the utilities (play-test 20k: 38): the plots still empty, plus the tiles
 * under the brush. A plot that is not cut yet counts as `zoneNeeds.tilesPerLot` tiles, so the brush's part
 * is an estimate; the empty plots are counted one by one.
 */
export function zoneNeeds(world: TerrainWorld, stroke: { value: number; cells: number } | null = null): ZoneNeed[] {
  const people = { homes: 0, jobs: 0 };
  const add = (value: number, lots: number) => {
    const zone = zoneAtValue(value);
    const def = zone ? buildingDef(zone.typeId, zone.densityId) : null;
    if (!def) return;
    people.homes += def.residents * lots;
    people.jobs += def.jobs * lots;
  };
  for (const lot of lotsOf(world)) if (lot.state === 'waiting' && !lotHasBuilding(world, lot)) add(lot.value, 1);
  if (stroke && stroke.cells > 0) add(stroke.value, Math.max(1, stroke.cells / zoneData.zoneNeeds.tilesPerLot));
  const report = solveUtilities(world);
  return ZONE_NEED_KINDS.map((kind) => {
    const need = utilityNeed(kind, 'homes', people.homes) + utilityNeed(kind, 'industry', people.jobs);
    const spare = Math.max(0, report[kind].supply - report[kind].demand);
    return { kind, need, spare, enough: need <= spare };
  });
}
