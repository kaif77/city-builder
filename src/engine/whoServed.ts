import balance from '../data/balance.json';
import type { BuildingRecord } from './buildings';
import { siteNote } from './builders';
import type { Sentence } from './lotReason';
import {
  capacityOf,
  cityCoverage,
  entrancesOf,
  fundingFor,
  placesInReach,
  serviceCard,
  serviceGroupOf,
  servicePlaces,
  serviceSupply,
  type BuildingCoverage,
  type ServiceCard,
  type ServiceRecord,
  type ServicesReport,
} from './services';
import { streetWalk } from './streetWalk';
import { CELL_METERS, type TerrainWorld, type TileCoord } from './world';

/**
 * Who a service building covers, and why when it is nobody (owner request, 2026-12-29).
 *
 * The same sums answer before the click ("Would cover 210 pupils") and afterwards in the list and on the card. A
 * reason is only given when the game knows it: the main one first, and one more at most.
 */

/** What the player can do about a reason, as a button. */
export type ServiceFix = 'road' | 'power' | 'water' | 'funding';

export interface ServiceReason extends Sentence {
  fix?: ServiceFix;
}

export interface ServiceReach {
  /** Schools count the pupils of their own level, everything else the people who live there. */
  unit: 'pupils' | 'people';
  /** Everybody in reach along the streets who needs this kind of service. */
  inReach: number;
  /** Those of them who have no place today. */
  without: number;
  /** How many of those would find room here. */
  gain: number;
  /** Their homes, and the homes in reach that have a place already. */
  newHomes: BuildingRecord[];
  hadHomes: BuildingRecord[];
}

type Spot = Pick<ServiceRecord, 'x0' | 'z0' | 'x1' | 'z1'>;

export function serviceUnit(card: ServiceCard): 'pupils' | 'people' {
  return balance.education.levels.some((level) => level.cardId === card.id) ? 'pupils' : 'people';
}

/** Who a service building on this spot would reach. The city is taken as it is; nothing is changed. */
export function serviceReach(world: TerrainWorld, card: ServiceCard, spot: Spot, report: ServicesReport = cityCoverage(world)): ServiceReach {
  const record = { ...spot, id: '', cardId: card.id, serviceId: card.serviceId, equipLevel: 0 } as ServiceRecord;
  const group = serviceGroupOf(card);
  const { places, needOf } = servicePlaces(world);
  const out: ServiceReach = { unit: serviceUnit(card), inReach: 0, without: 0, gain: 0, newHomes: [], hadHomes: [] };
  let room = capacityOf(card, { funding: fundingFor(world.economy.funding, card) });
  const homes = new Map(world.buildings.map((building) => [building.id, building]));
  for (const index of placesInReach(world, card, record, places)) {
    const place = places[index];
    const need = needOf(group, place);
    const home = homes.get(place.id);
    if (need <= 0 || !home) continue;
    out.inReach += need;
    if (hasPlace(report, group, place.id)) {
      out.hadHomes.push(home);
      continue;
    }
    out.without += need;
    if (room < need) continue;
    room -= need;
    out.gain += need;
    out.newHomes.push(home);
  }
  return out;
}

function hasPlace(report: ServicesReport, group: string, placeId: string): boolean {
  return (report.coveredBy[placeId] ?? []).some((id) => {
    const card = serviceCard(report.byBuilding[id]?.cardId);
    return card !== undefined && serviceGroupOf(card) === group;
  });
}

/** What the label says beside the building in hand: how many it would help, or why it helps nobody. */
export function placingReasons(world: TerrainWorld, card: ServiceCard, spot: Spot, reach: ServiceReach): ServiceReason[] {
  const record = { ...spot, cardId: card.id } as ServiceRecord;
  if (card.capacityUnit === 'teams') return [{ key: 'service.why.teams', vars: { n: card.capacity } }];
  // Without a street the label says so already, and nothing else is true until there is one.
  if (entrancesOf(world, record).length === 0) return [];
  const lines: ServiceReason[] = [];
  const { unit, gain, without } = reach;
  if (gain > 0 && gain < without) lines.push({ key: `service.why.room.${unit}`, vars: { gain, without } });
  else if (gain > 0) lines.push({ key: `service.why.gain.${unit}`, vars: { gain } });
  else lines.push(whyNobody(world, card, spot, reach));
  const supply = serviceSupply(world, record);
  if (!supply.power) lines.push({ key: 'service.why.waitsPower', fix: 'power' });
  else if (!supply.water) lines.push({ key: 'service.why.waitsWater', fix: 'water' });
  return lines.slice(0, 2);
}

/** Why a working building on this spot covers nobody. */
function whyNobody(world: TerrainWorld, card: ServiceCard, spot: Spot, reach: ServiceReach): ServiceReason {
  const { unit } = reach;
  const group = serviceGroupOf(card);
  const { places, needOf } = servicePlaces(world);
  if (!places.some((place) => needOf(group, place) > 0)) return { key: `service.why.none.${unit}` };
  if (capacityOf(card, { funding: fundingFor(world.economy.funding, card) }) <= 0) return { key: 'service.why.noFunding', fix: 'funding' };
  if (reach.inReach > 0) return reach.without > 0 ? { key: `service.why.noRoom.${unit}`, vars: { without: reach.without } } : { key: `service.why.already.${unit}` };
  if (card.reachMode === 'radius') return { key: `service.why.nobodyNear.${unit}` };

  // Nobody along the streets. Homes close by in a straight line mean the way is missing or too long.
  const x = (spot.x0 + spot.x1) / 2;
  const z = (spot.z0 + spot.z1) / 2;
  const near = places.filter(
    (place) => needOf(group, place) > 0 && Math.hypot(place.x - x, place.z - z) * CELL_METERS <= card.reachMeters,
  );
  if (near.length === 0) return { key: `service.why.nobodyNear.${unit}` };
  const joined = new Set(streetWalk(world, entrancesOf(world, { ...spot, cardId: card.id }), Infinity).cells);
  const linked = near.some((place) => (place.street ?? []).some((cell) => joined.has(world.cellIndex(cell.x, cell.z))));
  return linked ? { key: 'service.why.tooFar' } : { key: 'service.why.notJoined', fix: 'road' };
}

/** Why a building that stands covers fewer than it could, or nobody. Empty when there is nothing to say. */
export function serviceReasons(world: TerrainWorld, record: ServiceRecord, coverage: BuildingCoverage | undefined): ServiceReason[] {
  const card = serviceCard(record.cardId);
  if (!card || !coverage) return [];
  if (record.closedAsPark) return [];
  switch (coverage.blocked) {
    case 'constructing': {
      const site = siteNote(world, record.id);
      if (site && site.key !== 'builders.note.plain') return [site];
      const days = Math.ceil(record.daysLeft);
      return [{ key: days > 1 ? 'service.why.building' : 'service.why.buildingSoon', vars: { days } }];
    }
    case 'off':
      return [{ key: 'service.why.off' }];
    case 'noRoad':
      return [{ key: 'service.why.noRoad', fix: 'road' }];
    case 'noPower':
      return [{ key: 'service.why.noPower', fix: 'power' }];
    case 'noWater':
      return [{ key: 'service.why.noWater', fix: 'water' }];
    default:
  }
  const extending = record.work ? siteNote(world, record.id) : null;
  if (card.capacityUnit === 'teams') return extending ? [extending] : [{ key: 'service.why.teams', vars: { n: card.capacity } }];
  const report = cityCoverage(world);
  const reach = serviceReach(world, card, record, report);
  const funding = Math.round(fundingFor(world.economy.funding, card) * 100);
  const lines: ServiceReason[] = extending ? [extending] : [];
  if (coverage.served === 0) lines.push(whyNobody(world, card, record, reach));
  else if (reach.without > 0) lines.push({ key: `service.why.full.${reach.unit}`, vars: { without: reach.without } });
  if (funding < 100 && !lines.some((line) => line.fix === 'funding')) lines.push({ key: 'service.why.lowFunding', vars: { percent: funding }, fix: 'funding' });
  else if (coverage.parking.short > 0 && coverage.served === 0) lines.push({ key: 'service.why.parking' });
  return lines.slice(0, 2);
}

/** The ground under these homes, to light them up on the map. */
export function homeTiles(homes: BuildingRecord[]): TileCoord[] {
  return homes.flatMap((home) => home.cells);
}
