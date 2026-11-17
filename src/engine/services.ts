import servicesData from '../data/services.json';
import { fundingShare, type FundingLevels } from './funding';
import type { BuildingRecord } from './buildings';
import { CELL_METERS, type TerrainWorld, type TileCoord } from './world';

/**
 * Public services (Phase 6, piece P-6.1): the shared rules every service building follows.
 *
 * The rules are `docs/specs/services.md` §2, plus each service's own §19 table for its numbers. The
 * shape follows the utility solver of Phase 4, so the player learns one model for both ("the edge
 * of the circle loses first"):
 *
 * - a building covers people within its **reach**, measured one of three ways: along the road
 *   network (`road` and `foot`) or in a straight line (`radius`);
 * - when a building's capacity runs out, the **farthest people lose coverage first**;
 * - **funding** (0–100 %) scales the capacity and the upkeep; **equip** extends reach and capacity
 *   in one or two steps; **switching off** removes coverage and the upkeep;
 * - a building needs a road beside it, power and water to operate at all (never to be built).
 *
 * Nothing here charges money or places anything: `world.treasury` is untouched, the panel and the
 * placement arrive in P-6.2. The service buildings themselves are passed in as records, because
 * the world does not carry them yet (P-6.2 adds them with save version 9).
 */

export type ServiceId = 'education' | 'health' | 'police' | 'fire' | 'deathcare' | 'parks';
export type ReachMode = 'road' | 'foot' | 'radius';

export interface ServiceDef {
  id: ServiceId;
  nameKey: string;
  /** The Phase 5 funding row this service's money comes from, or null when it has none yet. */
  fundingId: string | null;
  /** The default reach mode for its buildings (`services.md` §19). */
  reachMode: ReachMode;
  colour: string;
}

/** One row of a spec's §19 table: a school, a clinic, a station, a park. */
export interface ServiceCard {
  id: string;
  serviceId: ServiceId;
  nameKey: string;
  w: number;
  d: number;
  cost: number;
  upkeep: number;
  /** People, pupils, patients a day, or burial plots — see `capacityUnit`. */
  capacity: number;
  capacityUnit: 'people' | 'pupils' | 'perDay' | 'plots';
  reachMeters: number;
  reachMode: ReachMode;
  unlockResidents: number;
  staff: number;
  engines?: number;
  landValue?: number;
  maxSlopePercent?: number;
}

export const SERVICES: ServiceDef[] = servicesData.services as ServiceDef[];
export const SERVICE_CARDS: ServiceCard[] = servicesData.cards as ServiceCard[];
export const SERVICE_RULES = servicesData.rules;

const DEF_BY_ID = new Map(SERVICES.map((def) => [def.id, def]));
const CARD_BY_ID = new Map(SERVICE_CARDS.map((card) => [card.id, card]));

export function serviceDef(id: string | null | undefined): ServiceDef | undefined {
  return id ? DEF_BY_ID.get(id as ServiceId) : undefined;
}

export function serviceCard(id: string | null | undefined): ServiceCard | undefined {
  return id ? CARD_BY_ID.get(id) : undefined;
}

/** Every card of one service, in the data file's order (the panel's tab order). */
export function serviceCards(serviceId: string | null | undefined): ServiceCard[] {
  if (!serviceId) return [];
  return SERVICE_CARDS.filter((card) => card.serviceId === serviceId);
}

/** A placed service building. P-6.2 keeps these in the world and the save; today they are passed in. */
export interface ServiceRecord {
  id: string;
  cardId: string;
  serviceId: ServiceId;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** Days of construction left; 0 means it stands. */
  daysLeft: number;
  builtDay: number;
  paid: number;
  switchedOff: boolean;
  /** How many equip extensions it has (0 to `SERVICE_RULES.equip.maxSteps`). */
  equipLevel: number;
}

export type ServiceState = 'operating' | 'off' | 'constructing' | 'closed';

/** Why a building covers nobody: it is unfinished, off, or missing its road, power or water. */
export type ServiceBlockReason = 'ok' | 'constructing' | 'off' | 'noRoad' | 'noPower' | 'noWater';

/** One applied equip step: +reach and +capacity, both a percentage. */
export interface EquipStep {
  reachPercent: number;
  capacityPercent: number;
}

export function equipStep(level: number): EquipStep {
  const steps = SERVICE_RULES.equip.steps as EquipStep[];
  const index = Math.min(steps.length, Math.max(0, Math.floor(level))) - 1;
  return index < 0 ? { reachPercent: 0, capacityPercent: 0 } : steps[index];
}

/** Reach in metres after `equipLevel` extensions (`services.md` §17: level 1 is +9 %). */
export function reachOf(card: ServiceCard, equipLevel = 0): number {
  const step = equipStep(equipLevel);
  return Math.round(card.reachMeters * (1 + step.reachPercent / 100));
}

/** A parking shortage costs 10 % of the reach (PROPOSED, `services.md` §2 and its open question). */
export function reachAfterParking(reachMeters: number, short: boolean): number {
  if (!short) return reachMeters;
  return Math.round(reachMeters * (1 - SERVICE_RULES.parking.spacesShortReachPercent / 100));
}

export interface CapacityInput {
  equipLevel?: number;
  /** The service's funding share, 0–1. Defaults to 1 (fully funded). */
  funding?: number;
  /** How many of the jobs the building wants are unfilled, 0–1 (the labour market is Phase 7). */
  staffShortage?: number;
}

/**
 * How many people a building can cover: its table capacity, extended by equip, scaled by funding
 * and by how staffed it is (`services.md` §2: "staff shortage reduces capacity proportionally").
 */
export function capacityOf(card: ServiceCard, input: CapacityInput = {}): number {
  const step = equipStep(input.equipLevel ?? 0);
  const funding = clamp(input.funding ?? 1, 0, 1);
  const staffing = clamp(1 - (input.staffShortage ?? 0), 0, 1);
  const raw = card.capacity * (1 + step.capacityPercent / 100) * funding * staffing;
  return Math.max(0, Math.round(raw));
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

/** The funding share of one card, from the budget block (a service with no row is fully funded). */
export function fundingFor(funding: FundingLevels | undefined, card: ServiceCard): number {
  const id = serviceDef(card.serviceId)?.fundingId;
  if (!levelsHave(funding, id)) return 1;
  return fundingShare(funding!, id!);
}

function levelsHave(funding: FundingLevels | undefined, id: string | null | undefined): boolean {
  return Boolean(funding && id && typeof funding[id] === 'number');
}

/** A building or park that asks to be covered, in cells. */
export interface CoveredPlace {
  id: string;
  /** People who live or work there (residents plus jobs). */
  people: number;
  x: number;
  z: number;
}

/** One service building's coverage after reach, capacity and the farthest-first rule. */
export interface BuildingCoverage {
  id: string;
  cardId: string;
  serviceId: ServiceId;
  state: ServiceState;
  /** When it covers nobody, the one reason the player must fix. */
  blocked: ServiceBlockReason;
  reachMeters: number;
  capacity: number;
  /** People this building covers today. */
  served: number;
  /** Served ÷ capacity, 0–1 (above 1 is impossible: the extra people are uncovered). */
  load: number;
  /** Ids of the covered places, nearest first. */
  covered: string[];
}

export interface ServiceSummary {
  serviceId: ServiceId;
  buildings: number;
  operating: number;
  capacity: number;
  served: number;
  /** Places in reach of the service that found no room today. */
  uncovered: number;
}

export interface ServicesReport {
  byService: Record<string, ServiceSummary>;
  byBuilding: Record<string, BuildingCoverage>;
  /** For every covered place, the service buildings that cover it. */
  coveredBy: Record<string, string[]>;
  /** People nobody covers, per service. */
  uncoveredPeople: Record<string, number>;
  people: number;
}

/** Options a caller can pass; P-6.2 fills `supplied` from the utility solver. */
export interface CoverageOptions {
  /** True when the building has power and water. Default: true (nothing to check yet). */
  supplied?: (record: ServiceRecord) => boolean;
  /** True when a road cell touches the building. Default: one is looked for in `world`. */
  hasRoad?: (record: ServiceRecord) => boolean;
  funding?: FundingLevels;
}

/** The centre of a rectangle of cells, in cells (a half cell in from the edges). */
function centreOf(record: { x0: number; z0: number; x1: number; z1: number }): { x: number; z: number } {
  return { x: (record.x0 + record.x1 + 1) / 2, z: (record.z0 + record.z1 + 1) / 2 };
}

/** Every cell of a rectangle. */
export function cellsOfRect(x0: number, z0: number, x1: number, z1: number): TileCoord[] {
  const cells: TileCoord[] = [];
  for (let z = z0; z <= z1; z += 1) {
    for (let x = x0; x <= x1; x += 1) cells.push({ x, z });
  }
  return cells;
}

/** Every road cell beside (8-neighbour) this rectangle: where its vehicles start from. */
export function roadBesideCells(
  world: TerrainWorld,
  record: { x0: number; z0: number; x1: number; z1: number },
): TileCoord[] {
  const cells: TileCoord[] = [];
  for (let z = record.z0 - 1; z <= record.z1 + 1; z += 1) {
    for (let x = record.x0 - 1; x <= record.x1 + 1; x += 1) {
      if (!world.inBounds(x, z)) continue;
      if (world.roadCells.has(world.cellIndex(x, z))) cells.push({ x, z });
    }
  }
  return cells;
}

/** Is there a road cell beside (8-neighbour) this rectangle? */
export function roadBeside(world: TerrainWorld, record: { x0: number; z0: number; x1: number; z1: number }): boolean {
  return roadBesideCells(world, record).length > 0;
}

/**
 * Distance in metres from a service building to every road cell it can reach, walking or driving
 * along the network. One cell of road is `CELL_METERS`; the search stops at `limitMeters`, so a
 * small reach never walks the whole map. `null` when the building has no road to start from.
 */
export function roadDistances(world: TerrainWorld, start: TileCoord[], limitMeters: number): Map<number, number> | null {
  const limit = Math.max(0, limitMeters);
  const distances = new Map<number, number>();
  const queue: Array<{ x: number; z: number; d: number }> = [];
  for (const cell of start) {
    if (!world.inBounds(cell.x, cell.z)) continue;
    const index = world.cellIndex(cell.x, cell.z);
    if (!world.roadCells.has(index) || distances.has(index)) continue;
    distances.set(index, 0);
    queue.push({ x: cell.x, z: cell.z, d: 0 });
  }
  if (queue.length === 0) return null;
  let head = 0;
  while (head < queue.length) {
    const current = queue[head];
    head += 1;
    for (const [dx, dz] of NEIGHBOURS) {
      const x = current.x + dx;
      const z = current.z + dz;
      if (!world.inBounds(x, z)) continue;
      const index = world.cellIndex(x, z);
      if (!world.roadCells.has(index) || distances.has(index)) continue;
      const d = current.d + CELL_METERS;
      if (d > limit + 1e-9) continue;
      distances.set(index, d);
      queue.push({ x, z, d });
    }
  }
  return distances;
}

const NEIGHBOURS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/**
 * How far a place is from a service building, in metres, in the mode the card uses. `Infinity`
 * means "out of reach" (no road joins them, or the straight line is longer than the reach).
 */
function distanceTo(
  world: TerrainWorld,
  card: ServiceCard,
  record: ServiceRecord,
  place: CoveredPlace,
  map: Map<number, number> | null,
): number {
  if (card.reachMode === 'radius') {
    const from = centreOf(record);
    return Math.hypot(place.x - from.x, place.z - from.z) * CELL_METERS;
  }
  if (!map) return Infinity;
  let best = Infinity;
  for (let z = place.z - 1; z <= place.z + 1; z += 1) {
    for (let x = place.x - 1; x <= place.x + 1; x += 1) {
      if (!world.inBounds(x, z)) continue;
      const d = map.get(world.cellIndex(x, z));
      // The last step is the walk from the road cell to the door.
      if (d !== undefined && d + CELL_METERS < best) best = d + CELL_METERS;
    }
  }
  return best;
}

/** The places a service has to look after: homes and workplaces with somebody in them. */
export function placesOf(record: BuildingRecord): CoveredPlace | null {
  const people = record.residents + record.jobs;
  if (people <= 0 || record.state !== 'built') return null;
  const centre = centreOf(record);
  return { id: record.id, people, x: centre.x - 0.5, z: centre.z - 0.5 };
}

/**
 * Work out who every service building covers today. Farthest-first inside each building, and a
 * place may be covered by more than one building (the nearest wins for the "coveredBy" list but
 * every building that has room counts it as served).
 */
export function serviceCoverage(
  world: TerrainWorld,
  records: ServiceRecord[],
  options: CoverageOptions = {},
): ServicesReport {
  const places: CoveredPlace[] = [];
  for (const building of world.buildings) {
    const place = placesOf(building);
    if (place) places.push(place);
  }
  const people = places.reduce((sum, place) => sum + place.people, 0);

  const byService: Record<string, ServiceSummary> = {};
  for (const def of SERVICES) {
    byService[def.id] = { serviceId: def.id, buildings: 0, operating: 0, capacity: 0, served: 0, uncovered: 0 };
  }
  const byBuilding: Record<string, BuildingCoverage> = {};
  const coveredBy: Record<string, string[]> = {};
  const uncoveredPeople: Record<string, number> = {};

  for (const record of records) {
    const card = serviceCard(record.cardId);
    const def = serviceDef(record.serviceId);
    if (!card || !def) continue;
    const summary = byService[record.serviceId];
    summary.buildings += 1;

    const blocked = blockReason(world, record, options);
    const funding = fundingFor(options.funding, card);
    const reach = reachOf(card, record.equipLevel);
    const capacity = blocked === 'ok' ? capacityOf(card, { equipLevel: record.equipLevel, funding }) : 0;
    const coverage: BuildingCoverage = {
      id: record.id,
      cardId: card.id,
      serviceId: record.serviceId,
      state: blocked === 'ok' ? 'operating' : blocked === 'constructing' ? 'constructing' : blocked === 'off' ? 'off' : 'closed',
      blocked,
      reachMeters: reach,
      capacity,
      served: 0,
      load: 0,
      covered: [],
    };

    if (blocked === 'ok' && capacity > 0) {
      summary.operating += 1;
      summary.capacity += capacity;
      // Vehicles (and walkers) start from the road cells beside the building, never its own plot.
      const map = card.reachMode === 'radius' ? null : roadDistances(world, roadBesideCells(world, record), reach);
      const inReach: Array<{ place: CoveredPlace; distance: number }> = [];
      for (const place of places) {
        const distance = distanceTo(world, card, record, place, map);
        if (distance <= reach + 1e-9) inReach.push({ place, distance });
      }
      // Serve the nearest first, so the people at the edge of the reach are the ones who lose
      // their place when the building is full (services.md §2). A place that does not fit is
      // skipped rather than ending the round, exactly as the utility solver treats a shortfall.
      inReach.sort((a, b) => a.distance - b.distance);
      let room = capacity;
      const taken: Array<{ place: CoveredPlace; distance: number }> = [];
      for (const entry of inReach) {
        if (room < entry.place.people) continue;
        room -= entry.place.people;
        taken.push(entry);
      }
      for (const entry of taken) {
        coverage.covered.push(entry.place.id);
        coverage.served += entry.place.people;
        (coveredBy[entry.place.id] ??= []).push(record.id);
      }
      summary.served += coverage.served;
      coverage.load = capacity === 0 ? 0 : Math.round((coverage.served / capacity) * 1000) / 1000;
    }
    byBuilding[record.id] = coverage;
  }

  for (const def of SERVICES) {
    const summary = byService[def.id];
    let unserved = 0;
    for (const place of places) {
      if (!(coveredBy[place.id] ?? []).some((id) => byBuilding[id]?.serviceId === def.id)) unserved += place.people;
    }
    summary.uncovered = unserved;
    summary.served = Math.min(summary.served, people);
    uncoveredPeople[def.id] = unserved;
  }

  return { byService, byBuilding, coveredBy, uncoveredPeople, people };
}

/** Why this building covers nobody right now, in the one order the player fixes them. */
function blockReason(world: TerrainWorld, record: ServiceRecord, options: CoverageOptions): ServiceBlockReason {
  if (record.daysLeft > 0) return 'constructing';
  if (record.switchedOff) return 'off';
  const hasRoad = options.hasRoad ? options.hasRoad(record) : roadBeside(world, record);
  if (!hasRoad) return 'noRoad';
  if (options.supplied && !options.supplied(record)) return 'noPower';
  return 'ok';
}

/**
 * The numbers the services hand to the rest of the game (Phase 6, pieces P-6.4, P-6.6 and P-6.9):
 * crime, sickness and land value as approval components. They are 0 today because the crime grid,
 * the sickness model and the land-value grid arrive with those pieces — the shape and its tests
 * exist so nothing has to be re-plumbed when they do.
 */
export interface ServiceEffects {
  crime: number;
  sickness: number;
  landValue: number;
}

export function serviceEffects(): ServiceEffects {
  return { crime: 0, sickness: 0, landValue: 0 };
}

/** The upkeep a service building costs a day at its funding level (P-6.2 charges it). */
export function serviceUpkeep(record: ServiceRecord, funding: FundingLevels | undefined): number {
  if (record.switchedOff || record.daysLeft > 0) return 0;
  const card = serviceCard(record.cardId);
  if (!card) return 0;
  return Math.round(card.upkeep * fundingFor(funding, card) * 100) / 100;
}

/** Switch a service building off or on. A setting, like a tax rate: never an undo step. */
export function setServiceOff(record: ServiceRecord, off: boolean): ServiceRecord {
  record.switchedOff = off;
  return record;
}

export interface EquipResult {
  ok: boolean;
  reasonKey?: string;
  level: number;
}

/** Add one equip extension, unless the building already has every one it can take. */
export function equipService(record: ServiceRecord): EquipResult {
  const max = SERVICE_RULES.equip.maxSteps;
  if (record.equipLevel >= max) return { ok: false, reasonKey: 'msg.services.maxEquip', level: record.equipLevel };
  record.equipLevel += 1;
  return { ok: true, level: record.equipLevel };
}

/** True when this is the only building of its service — the switch-off warning (`msg.services.lastOne`). */
export function isLastOfService(records: ServiceRecord[], record: ServiceRecord): boolean {
  return records.filter((other) => other.serviceId === record.serviceId).length === 1;
}
