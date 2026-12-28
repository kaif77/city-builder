import { demandFor, lotHasBuilding, lotReadyToGrow, type DemandTypeId } from './buildings';
import { growthPausedAt } from './heritage';
import { lotsOf, type ZoneLot } from './lots';
import { officeWait } from './officeWait';
import { taxDemandCost } from './population';
import type { TerrainWorld, TileCoord } from './world';

/** A sentence for the screen: a text key, its numbers, and names that are text keys themselves. */
export interface Sentence {
  key: string;
  vars?: Record<string, string | number>;
  /** Values that have to be translated first, e.g. the name of a school. */
  names?: Record<string, string>;
}

/** What the offices wait for, in words. Null when nothing holds them back. `short` fits a button. */
export function officeWaitSentence(world: TerrainWorld, short = false): Sentence | null {
  const base = short ? 'zone.offices.short' : 'zone.offices';
  const wait = officeWait(world);
  if (wait.kind === 'ready') return null;
  if (wait.kind === 'days') return { key: `${base}.days`, vars: { n: wait.days } };
  if (wait.kind === 'noPupils') return { key: `${base}.noPupils` };
  return { key: `${base}.${wait.kind}`, names: { school: wait.schoolKey } };
}

/** The empty plot under a tile, if the ground is zoned. */
export function emptyLotAt(world: TerrainWorld, tile: TileCoord): ZoneLot | null {
  const lot = lotsOf(world).find((item) => tile.x >= item.x0 && tile.x <= item.x1 && tile.z >= item.z0 && tile.z <= item.z1);
  return lot && !lotHasBuilding(world, lot) ? lot : null;
}

/** Why nothing stands on an empty plot yet, first reason first. */
export function lotReason(world: TerrainWorld, lot: ZoneLot): Sentence[] {
  if (lot.state !== 'waiting' || !lot.frontage) return [{ key: 'info.lot.noRoad' }];
  const demand = demandFor(world, world.meta.mode);
  const percent = Math.round(demand[lot.typeId as DemandTypeId] ?? 0);
  if ((demand[lot.typeId as DemandTypeId] ?? 0) <= 0) {
    const wait = lot.typeId === 'offices' ? officeWaitSentence(world) : null;
    const rate = world.economy.taxRates[lot.typeId as DemandTypeId];
    const taxed = taxDemandCost(lot.typeId as DemandTypeId, rate) > 0;
    return [{ key: 'info.lot.noDemand', names: { type: `zone.type.${lot.typeId}` } }, ...(wait ? [wait] : []), ...(taxed ? [{ key: 'info.lot.taxed', vars: { rate } }] : [])];
  }
  // Demand is there and the plot still may not start: rubble, or the district's high-rise ban.
  if (!lotReadyToGrow(world, lot, demand)) {
    const ruin = world.ruins.some((item) => lot.cells.some((cell) => cell.x >= item.x0 && cell.x <= item.x1 && cell.z >= item.z0 && cell.z <= item.z1));
    const paused = growthPausedAt(world, Math.floor((lot.x0 + lot.x1) / 2), Math.floor((lot.z0 + lot.z1) / 2));
    return [{ key: ruin ? 'info.lot.ruin' : paused ? 'info.lot.paused' : 'info.lot.banned' }];
  }
  const lines: Sentence[] = [{ key: 'info.lot.waiting', vars: { percent }, names: { type: `zone.type.${lot.typeId}` } }];
  const wait = lot.typeId === 'offices' ? officeWaitSentence(world) : null;
  if (wait) lines.push(wait);
  return lines;
}
