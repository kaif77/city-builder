import { projectLines } from './builders';
import { decorCard, isGift } from './decor';
import { STATUE, STATUE_LINE, statueMood } from './surprises';
import { landmarkCard } from './landmarks';
import { stopAtCell } from './transit';
import { supplyTargetAt } from './supplyInfo';
import { emptyLotAt, lotReason, type Sentence } from './lotReason';
import type { TerrainWorld, TileCoord } from './world';

/** The things that have no numbers of their own, so their card only says what they are and do. */
export type InfoKind = 'landmark' | 'decor' | 'busStop' | 'powerLine' | 'ruin' | 'scenery' | 'lot' | 'statue' | 'duck';

export interface InfoTarget {
  type: 'info';
  kind: InfoKind;
  /** Which one: a record id, or the tile for the ones that have none. */
  id: string;
  nameKey: string;
  textKey: string;
  textVars: Record<string, string | number>;
  /** Said instead of `textKey` when the card has more than one thing to say. */
  lines?: Sentence[];
}

export type MapTarget = { type: 'building' | 'plant' | 'service'; id: string } | InfoTarget;

const inside = (tile: TileCoord, rect: { x0: number; z0: number; x1: number; z1: number }): boolean =>
  tile.x >= rect.x0 && tile.x <= rect.x1 && tile.z >= rect.z0 && tile.z <= rect.z1;

/**
 * What a plain click on this tile means, for everything a player can see standing there. A click used to
 * know only homes, workplaces and utilities, so a school or a clinic looked broken (play-test finding 132).
 */
export function mapTargetAt(world: TerrainWorld, tile: TileCoord): MapTarget | null {
  const supply = supplyTargetAt(world, tile);
  if (supply) return supply;
  const service = world.services.find((record) => inside(tile, record));
  if (service) return { type: 'service', id: service.id };
  const landmark = world.landmarks.find((record) => inside(tile, record));
  if (landmark) {
    const card = landmarkCard(landmark.cardId);
    if (card) return { type: 'info', kind: 'landmark', id: landmark.id, nameKey: card.nameKey, textKey: card.descriptionKey, textVars: {}, lines: [{ key: card.descriptionKey }, ...projectLines(world, landmark)] };
  }
  if (!world.inBounds(tile.x, tile.z)) return null;
  const at = `${tile.x},${tile.z}`;
  const stop = stopAtCell(world, world.cellIndex(tile.x, tile.z));
  if (stop) {
    const lines = (world.transit?.lines ?? []).filter((line) => line.stops.includes(stop.id)).length;
    return { type: 'info', kind: 'busStop', id: stop.id, nameKey: 'info.busStop.name', textKey: lines > 0 ? 'info.busStop.served' : 'info.busStop.unused', textVars: { n: lines } };
  }
  const decor = world.decor.find((item) => item.x === tile.x && item.z === tile.z);
  const decoration = decorCard(decor?.cardId);
  if (decor && decoration && isGift(decor.cardId)) {
    const textKey = decor.cardId === STATUE ? `surprises.statue.${statueMood(world)}Text` : 'surprises.duckText';
    return { type: 'info', kind: decor.cardId === STATUE ? 'statue' : 'duck', id: decor.id, nameKey: decoration.nameKey, textKey, textVars: { line: STATUE_LINE }, lines: [{ key: textKey, vars: { line: STATUE_LINE } }, ...(decor.cardId === STATUE ? [{ key: 'surprises.statue.away' }] : [])] };
  }
  if (decor && decoration) {
    return { type: 'info', kind: 'decor', id: decor.id, nameKey: decoration.nameKey, textKey: 'info.decor.text', textVars: {} };
  }
  const ruin = world.ruins.find((record) => inside(tile, record));
  if (ruin) return { type: 'info', kind: 'ruin', id: at, nameKey: ruin.nameKey ?? 'info.ruin.name', textKey: 'info.ruin.text', textVars: {} };
  if (world.powerLines.some((line) => line.cells.some((cell) => cell.x === tile.x && cell.z === tile.z))) {
    return { type: 'info', kind: 'powerLine', id: at, nameKey: 'info.powerLine.name', textKey: 'info.powerLine.text', textVars: {} };
  }
  const occupant = world.occupantAt(tile.x, tile.z);
  if (occupant?.kind === 'scenery') {
    return { type: 'info', kind: 'scenery', id: occupant.id, nameKey: occupant.nameKey, textKey: 'info.scenery.text', textVars: {} };
  }
  // Zoned ground with nothing on it: the card says what it is waiting for (play-test 82, 123).
  const lot = emptyLotAt(world, tile);
  if (lot) {
    return {
      type: 'info', kind: 'lot', id: lot.id, nameKey: `info.lot.name.${lot.typeId}`, textKey: 'info.lot.waiting', textVars: {},
      lines: lotReason(world, lot),
    };
  }
  return null;
}
