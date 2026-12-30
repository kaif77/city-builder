import ideas from '../data/buildingIdeas.json';
import servicesData from '../data/services.json';
import balance from '../data/balance.json';
import { fundingShare, type FundingLevels } from './funding';
import { streetCellsOf } from './access';
import { savedBuiltWith, type BuiltWith } from './buildersState';
import { buildRefusal } from './ladder';
import { advanceWork, buildersOn, BUILDERS, jobDone, lineNote, lineRefusal, notBegun, savedWork, syncBuilders, waitsForTeam, workRate, yardRefusal, type Work } from './builders';
import { cityPolicyPercent } from './policies';
import type { Command } from './commands';
import { ROAD_NONE, solveUtilities, utilityCard } from './utilities';
import type { BuildingRecord } from './buildings';
import { CELL_METERS, type ModeId, type TerrainWorld, type TileCoord } from './world';
import { redoCheck } from './redoCheck';
import { frontageOf, placesReached, streetsKey, streetWalk, type Frontage, type StreetWalk } from './streetWalk';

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

export type ServiceId = 'education' | 'health' | 'police' | 'fire' | 'deathcare' | 'parks' | 'builders';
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
  capacityUnit: 'people' | 'pupils' | 'perDay' | 'plots' | 'teams';
  /**
   * How many residents it serves, when that is not its `capacity`: a cemetery's plots and a crematorium's
   * cremations a day are not people covered.
   */
  covers?: number;
  reachMeters: number;
  reachMode: ReachMode;
  /** A small park or square that people walk into from the streets around it, so it needs no road beside it. */
  walkIn?: boolean;
  unlockResidents: number;
  staff: number;
  engines?: number;
  landValue?: number;
  maxSlopePercent?: number;
  /** The refusal word for a slope over the limit (a cemetery has its own, `deathcare.md` §3). */
  slopeMessageKey?: string;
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
export interface ServiceRecord extends BuiltWith {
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
  /** Plots a cemetery has used (P-6.8). Saved with the building; absent on every other card. */
  plotsUsed?: number;
  /** A cemetery the player turned into a memorial park: it stops collecting (`deathcare.md` §4). */
  closedAsPark?: boolean;
  /** Spaces a cemetery has, days since it gained the last one, and how often it was extended (deathcare.ts). */
  spaces?: number;
  spaceDays?: number;
  extended?: number;
  /** A school with bigger classes: more places, longer terms (buildingIdeas.ts). */
  bigClasses?: boolean;
  /** An extension the builders are working on (builders.ts). */
  work?: Work;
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

/**
 * The parking a building offers and needs (`services.md` §2): staff and visitors park on its own
 * plot, so a station with more than `spacesPerTile` workers to the tile is short of spaces, and a
 * shortage costs a share of its reach. Both numbers are data (`services.json → rules.parking`).
 */
export interface ParkingInfo {
  /** Spaces on the building's own plot. */
  spaces: number;
  /** Spaces its staff needs (one each; visitor cars arrive with Phase 11's traffic). */
  needed: number;
  /** `needed − spaces` when the plot is too small, otherwise 0. */
  short: number;
}

export function parkingOf(card: ServiceCard): ParkingInfo {
  const spaces = Math.max(0, Math.round(card.w * card.d * SERVICE_RULES.parking.spacesPerTile));
  const needed = Math.max(0, Math.round(card.staff));
  return { spaces, needed, short: Math.max(0, needed - spaces) };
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
  const raw = (card.covers ?? card.capacity) * (1 + step.capacityPercent / 100) * funding * staffing;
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
  /** The people who need a place: those who live there, or the pupils a school solve passes in. */
  people: number;
  x: number;
  z: number;
  /** The street cells it uses; left out, the cells round (x, z) are searched. */
  street?: TileCoord[];
}

/** One service building's coverage after reach, capacity and the farthest-first rule. */
export interface BuildingCoverage {
  id: string;
  cardId: string;
  serviceId: ServiceId;
  state: ServiceState;
  /** When it covers nobody, the one reason the player must fix. */
  blocked: ServiceBlockReason;
  /** Reach before the parking cut, so the inspector can say what the shortage took. */
  baseReachMeters: number;
  reachMeters: number;
  /** The spaces on its plot against the spaces its staff needs. */
  parking: ParkingInfo;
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
  /** Power and water: `ok`, or the reason the building is closed. Default: `ok`. */
  supply?: (record: ServiceRecord) => 'ok' | 'noPower' | 'noWater';
  /** True when a road cell touches the building. Default: one is looked for in `world`. */
  hasRoad?: (record: ServiceRecord) => boolean;
  funding?: FundingLevels;
  /**
   * What the service covers, when it counts something other than people: education weights a home
   * by the pupils sitting at one level (P-6.7). Default: every home and workplace with somebody in it.
   */
  places?: CoveredPlace[];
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
  record: { x0: number; z0: number; x1: number; z1: number; placedBy?: string },
): TileCoord[] {
  return streetCellsOf(world, record);
}

/** Is there a road cell beside (8-neighbour) this rectangle? */
export function roadBeside(world: TerrainWorld, record: { x0: number; z0: number; x1: number; z1: number }): boolean {
  return roadBesideCells(world, record).length > 0;
}

/**
 * Where a service building meets the streets, with the metres already walked there. That is the road beside it;
 * a park inside a block has none, so people walk to it from the streets around (play-test 20k: 72).
 */
export function entrancesOf(world: TerrainWorld, record: Pick<ServiceRecord, 'cardId' | 'x0' | 'z0' | 'x1' | 'z1'>): RoadStart[] {
  const beside = roadBesideCells(world, record);
  if (beside.length > 0 || !serviceCard(record.cardId)?.walkIn) return beside;
  const span = SERVICE_RULES.walkInTiles;
  const found: RoadStart[] = [];
  for (let z = record.z0 - span; z <= record.z1 + span; z += 1) {
    for (let x = record.x0 - span; x <= record.x1 + span; x += 1) {
      if (!world.inBounds(x, z) || !world.roadCells.has(world.cellIndex(x, z))) continue;
      const from = { x: Math.min(record.x1, Math.max(record.x0, x)), z: Math.min(record.z1, Math.max(record.z0, z)) };
      const tiles = Math.hypot(x - from.x, z - from.z);
      if (tiles <= span && dryWalk(world, from, { x, z })) found.push({ x, z, d: Math.ceil(tiles - 1e-9) * CELL_METERS });
    }
  }
  return found;
}

/** True when a straight walk between two tiles crosses no water. */
function dryWalk(world: TerrainWorld, from: TileCoord, to: TileCoord): boolean {
  const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.z - from.z));
  for (let step = 1; step < steps; step += 1) {
    if (world.isWater(Math.round(from.x + ((to.x - from.x) * step) / steps), Math.round(from.z + ((to.z - from.z) * step) / steps))) return false;
  }
  return true;
}

/** A road cell to start from, and the whole tiles of walking (in metres) it took to get there. */
export type RoadStart = TileCoord & { d?: number };

/**
 * Distance in metres from a service building to every road cell it can reach, walking or driving
 * along the network. One cell of road is `CELL_METERS`; the search stops at `limitMeters`, so a
 * small reach never walks the whole map. `null` when the building has no road to start from.
 */
export function roadDistances(world: TerrainWorld, start: RoadStart[], limitMeters: number): Map<number, number> | null {
  const { cells, metres } = streetWalk(world, start, limitMeters);
  if (cells.length === 0) return null;
  const distances = new Map<number, number>();
  for (let i = 0; i < cells.length; i += 1) distances.set(cells[i], metres[i]);
  return distances;
}

/** Every cell a service building reaches, with its distance: the streets for a drive or a walk, the ground for a park. */
export function reachCells(world: TerrainWorld, record: ServiceRecord): Array<{ x: number; z: number; meters: number }> {
  const card = serviceCard(record.cardId);
  if (!card) return [];
  const reach = reachOf(card, record.equipLevel);
  if (card.reachMode !== 'radius') {
    const map = roadDistances(world, entrancesOf(world, record), reach);
    return [...(map ?? [])].map(([index, meters]) => ({ ...world.cellFromIndex(index), meters }));
  }
  const from = centreOf(record);
  const span = Math.ceil(reach / CELL_METERS);
  const cells: Array<{ x: number; z: number; meters: number }> = [];
  for (let z = Math.floor(from.z) - span; z <= from.z + span; z += 1) {
    for (let x = Math.floor(from.x) - span; x <= from.x + span; x += 1) {
      const meters = Math.hypot(x + 0.5 - from.x, z + 0.5 - from.z) * CELL_METERS;
      if (meters <= reach && world.inBounds(x, z)) cells.push({ x, z, meters });
    }
  }
  return cells;
}

/** Who a building reaches, nearest first (equal distances in the order of the list of places). */
interface Reach {
  places: Int32Array;
  metres: Float64Array;
}

/**
 * The places a service building reaches and how far each one is, in the mode its card uses. A place no
 * street joins to it is left out. Where everybody lives changes less often than how many they are, so the
 * answer is kept for as long as the streets and the list of places stay the same.
 */
function reachedPlaces(
  world: TerrainWorld,
  card: ServiceCard,
  record: ServiceRecord,
  places: CoveredPlace[],
  frontage: () => Frontage,
  reach: number,
): Reach {
  const found: Array<{ place: number; metres: number; distance: number }> = [];
  if (card.reachMode === 'radius') {
    const from = centreOf(record);
    places.forEach((place, index) => {
      const metres = Math.hypot(place.x - from.x, place.z - from.z) * CELL_METERS;
      if (metres <= reach + 1e-9) found.push({ place: index, metres, distance: metres });
    });
    return packReach(found);
  }
  // Vehicles (and walkers) start from the road cells beside the building, never its own plot. The last
  // step is the walk from the road cell to the door.
  const walk = streetWalk(world, entrancesOf(world, record), reach);
  const front = frontage();
  const known = reachKept.get(walk);
  if (known && known.front === front) return known.reach;
  for (const { place, metres } of placesReached(walk, front, CELL_METERS, reach)) found.push({ place, metres, distance: metres });
  const packed = packReach(found);
  reachKept.set(walk, { front, reach: packed });
  return packed;
}

/** The places a building would reach, nearest first, as numbers in the list `servicePlaces` gives. */
export function placesInReach(world: TerrainWorld, card: ServiceCard, record: ServiceRecord, places: CoveredPlace[]): Int32Array {
  const reach = reachAfterParking(reachOf(card, record.equipLevel), parkingOf(card).short > 0);
  return reachedPlaces(world, card, record, places, () => cityFrontage(world, places), reach).places;
}

/** Everybody the services look after, and how many places each home needs in one group of buildings. */
export function servicePlaces(world: TerrainWorld): { places: CoveredPlace[]; needOf: (group: string, place: CoveredPlace) => number } {
  const places: CoveredPlace[] = [];
  for (const building of world.buildings) {
    const place = placesOf(building, world);
    if (place) places.push(place);
  }
  const pupils = new Map(world.education.map((record) => [record.buildingId, record.at]));
  return {
    places,
    needOf: (group, place) => {
      const level = SCHOOL_LEVEL.get(group);
      return level === undefined ? place.people : (pupils.get(place.id)?.[level] ?? 0);
    },
  };
}

const reachKept = new WeakMap<StreetWalk, { front: Frontage; reach: Reach }>();

function packReach(found: Array<{ place: number; metres: number; distance: number }>): Reach {
  const sorted = nearestFirst(found);
  return { places: Int32Array.from(sorted, (item) => item.place), metres: Float64Array.from(sorted, (item) => item.metres) };
}

const frontKept = new WeakMap<TerrainWorld, { streets: string; streetsOf: readonly unknown[]; front: Frontage }>();

/** The city's own places turned round by street, kept while the same buildings stand at the same streets. */
function cityFrontage(world: TerrainWorld, places: CoveredPlace[]): Frontage {
  const streets = streetsKey(world);
  const known = frontKept.get(world);
  // `streetCellsOf` gives the same list again for the same building, so comparing the lists is enough.
  if (known && known.streets === streets && known.streetsOf.length === places.length && places.every((place, i) => place.street === known.streetsOf[i])) {
    return known.front;
  }
  const front = frontageOf(world, places.map((place) => streetOf(world, place)));
  frontKept.set(world, { streets, streetsOf: places.map((place) => place.street), front });
  return front;
}

/** The street cells a place uses. The street comes from the building's own footprint, never its centre point. */
function streetOf(world: TerrainWorld, place: CoveredPlace): number[] {
  const at = { x: Math.floor(place.x), z: Math.floor(place.z) };
  const street = place.street ?? streetCellsOf(world, { x0: at.x, z0: at.z, x1: at.x, z1: at.z });
  return street.map((cell) => world.cellIndex(cell.x, cell.z));
}

/**
 * The places a service has to look after: homes and workplaces with somebody in them.
 *
 * `people` is the residents only. A worker is somebody's resident already, so counting the workplace too
 * made one person two (play-test findings 37, 89, 91, 110, 118). A workplace in reach is still covered —
 * police, fire and land value need that — but it uses no places.
 */
export function placesOf(record: BuildingRecord, world?: TerrainWorld): CoveredPlace | null {
  if (record.residents + record.jobs <= 0 || record.state !== 'built') return null;
  const centre = centreOf(record);
  const place: CoveredPlace = { id: record.id, people: record.residents, x: centre.x - 0.5, z: centre.z - 0.5 };
  if (world) place.street = streetCellsOf(world, record);
  return place;
}

/** The school level each card teaches (`balance.json` → education.levels). */
const SCHOOL_LEVEL = new Map(balance.education.levels.map((level, index) => [level.cardId, index]));

/**
 * Who shares places with whom. Every service is one group, but each kind of school teaches its own
 * level, and a library is no school at all: one library must never look like cover for every pupil (51).
 */
export function serviceGroupOf(card: ServiceCard): string {
  return card.serviceId === 'education' ? card.id : card.serviceId;
}

/**
 * Work out who every service building covers today.
 *
 * Each home takes **one** place per service, in the nearest building that has room, so the buildings'
 * numbers add up to the people covered and a second clinic next to a full one really helps. When there
 * is no room left the farthest homes lose out (`services.md` §2). `coveredBy` also names the other
 * buildings that reach a covered home and would have had room for it: land value reads that.
 */
export function serviceCoverage(
  world: TerrainWorld,
  records: ServiceRecord[],
  options: CoverageOptions = {},
): ServicesReport {
  const city = options.places ? null : servicePlaces(world);
  const places: CoveredPlace[] = city?.places ?? options.places!.slice();
  const people = places.reduce((sum, place) => sum + place.people, 0);
  /** How many places this home needs in one group: its residents, or its pupils at that school's level. */
  const needOf = city?.needOf ?? ((_group: string, place: CoveredPlace) => place.people);

  const byService: Record<string, ServiceSummary> = {};
  for (const def of SERVICES) {
    byService[def.id] = { serviceId: def.id, buildings: 0, operating: 0, capacity: 0, served: 0, uncovered: 0 };
  }
  const byBuilding: Record<string, BuildingCoverage> = {};
  const coveredBy: Record<string, string[]> = {};
  const uncoveredPeople: Record<string, number> = {};
  interface Reached {
    coverage: BuildingCoverage;
    place: CoveredPlace;
    need: number;
    distance: number;
    /** Counted alone, this building would have had room for the place. */
    couldFit: boolean;
  }
  const reachedBy = new Map<string, Reached[]>();
  let front: Frontage | null = null;
  const frontage = () =>
    (front ??= options.places ? frontageOf(world, places.map((place) => streetOf(world, place))) : cityFrontage(world, places));
  const parkPolicy = cityPolicyPercent(world, 'petFriendlyParks', 'parkCapacity');

  records.forEach((record) => {
    const card = serviceCard(record.cardId);
    const def = serviceDef(record.serviceId);
    if (!card || !def) return;
    const summary = byService[record.serviceId];
    summary.buildings += 1;

    const blocked = blockReason(world, record, options);
    const funding = fundingFor(options.funding, card);
    const parking = parkingOf(card);
    const baseReach = reachOf(card, record.equipLevel);
    const reach = reachAfterParking(baseReach, parking.short > 0);
    const full = blocked === 'ok' ? capacityOf(card, { equipLevel: record.equipLevel, funding }) : 0;
    // Pet-friendly parks fit more people (policies.md §19).
    const capacity = record.serviceId === 'parks' ? Math.round(full * (1 + parkPolicy / 100)) : record.bigClasses ? Math.round(full * (1 + ideas.biggerClasses.places)) : full;
    const coverage: BuildingCoverage = {
      id: record.id,
      cardId: card.id,
      serviceId: record.serviceId,
      state: blocked === 'ok' ? 'operating' : blocked === 'constructing' ? 'constructing' : blocked === 'off' ? 'off' : 'closed',
      blocked,
      baseReachMeters: baseReach,
      reachMeters: reach,
      parking,
      capacity,
      served: 0,
      load: 0,
      covered: [],
    };
    byBuilding[record.id] = coverage;
    if (blocked !== 'ok' || capacity <= 0) return;

    summary.operating += 1;
    // A library lends books to everybody: its places are not school places.
    if (record.serviceId !== 'education' || SCHOOL_LEVEL.has(card.id)) summary.capacity += capacity;
    // A memorial park is a cemetery card that serves as a park, so its own service decides then.
    const group = card.serviceId === record.serviceId ? serviceGroupOf(card) : record.serviceId;
    const reached = reachedPlaces(world, card, record, places, frontage, reach);
    let list = reachedBy.get(group);
    if (!list) reachedBy.set(group, (list = []));
    let room = capacity;
    for (let i = 0; i < reached.places.length; i += 1) {
      const place = places[reached.places[i]];
      const need = needOf(group, place);
      const couldFit = room >= need;
      if (couldFit) room -= need;
      list.push({ coverage, place, need, distance: reached.metres[i], couldFit });
    }
  });

  // The nearest pair of home and building goes first, so the people at the edge of the reach are the
  // ones who lose their place when everything is full. A home that does not fit is skipped rather than
  // ending the round, exactly as the utility solver treats a shortfall.
  const servedIn = new Map<string, Set<string>>();
  for (const [group, reached] of reachedBy) {
    // Buildings joined the list in their own order, so equal distances keep it.
    const list = nearestFirst(reached);
    const served = new Map<string, BuildingCoverage>();
    for (const { coverage, place, need } of list) {
      if (served.has(place.id) || coverage.capacity - coverage.served < need) continue;
      served.set(place.id, coverage);
      coverage.served += need;
    }
    for (const entry of list) {
      const by = served.get(entry.place.id);
      if (!by || (by !== entry.coverage && !entry.couldFit)) continue;
      entry.coverage.covered.push(entry.place.id);
      (coveredBy[entry.place.id] ??= []).push(entry.coverage.id);
    }
    servedIn.set(group, new Set(served.keys()));
  }

  for (const coverage of Object.values(byBuilding)) {
    coverage.load = coverage.capacity === 0 ? 0 : Math.round((coverage.served / coverage.capacity) * 1000) / 1000;
  }
  for (const def of SERVICES) {
    // The builders serve nobody in particular, so nobody is without them.
    if (def.id === 'builders') continue;
    const summary = byService[def.id];
    const groups = def.id === 'education' ? [...SCHOOL_LEVEL.keys()] : [def.id];
    // A caller that brings its own places (one school level) means those places, whatever the card.
    const own = options.places && def.id === 'education';
    let served = 0;
    let unserved = 0;
    if (own) {
      const all = new Set([...servedIn.values()].flatMap((set) => [...set]));
      for (const place of places) {
        if (all.has(place.id)) served += place.people;
        else unserved += place.people;
      }
    } else {
      for (const group of groups) {
        const set = servedIn.get(group);
        for (const place of places) {
          const need = needOf(group, place);
          if (set?.has(place.id)) served += need;
          else unserved += need;
        }
      }
    }
    summary.served = served;
    summary.uncovered = unserved;
    uncoveredPeople[def.id] = unserved;
  }

  return { byService, byBuilding, coveredBy, uncoveredPeople, people };
}

/** The same list, nearest first, equal distances in the order they came. Streets give few different distances. */
function nearestFirst<T extends { distance: number }>(list: T[]): T[] {
  const byDistance = new Map<number, T[]>();
  for (const entry of list) {
    const same = byDistance.get(entry.distance);
    if (same) same.push(entry);
    else byDistance.set(entry.distance, [entry]);
  }
  const out: T[] = [];
  for (const distance of [...byDistance.keys()].sort((a, b) => a - b)) {
    for (const entry of byDistance.get(distance)!) out.push(entry);
  }
  return out;
}

/** One kind of school, or the library, for the Education tab (play-test finding 51). */
export interface SchoolLine {
  cardId: string;
  nameKey: string;
  built: number;
  /** Pupils at this level; for the library, the people who live in the city. */
  need: number;
  served: number;
  library: boolean;
}

/** Every kind of school counted on its own, in the order a child climbs them, then the library. */
export function schoolLines(world: TerrainWorld, report: ServicesReport): SchoolLine[] {
  const line = (cardId: string, need: number, library: boolean): SchoolLine => {
    const own = Object.values(report.byBuilding).filter((item) => item.cardId === cardId);
    return {
      cardId,
      nameKey: serviceCard(cardId)!.nameKey,
      built: own.length,
      need,
      served: own.reduce((sum, item) => sum + item.served, 0),
      library,
    };
  };
  const levels = balance.education.levels.map((level, index) =>
    line(level.cardId, world.education.reduce((sum, record) => sum + (record.at[index] ?? 0), 0), false),
  );
  return [...levels, line(balance.education.library.cardId, report.people, true)];
}

/** Why this building covers nobody right now, in the one order the player fixes them. */
function blockReason(world: TerrainWorld, record: ServiceRecord, options: CoverageOptions): ServiceBlockReason {
  if (record.daysLeft > 0) return 'constructing';
  if (record.switchedOff) return 'off';
  const hasRoad = options.hasRoad ? options.hasRoad(record) : entrancesOf(world, record).length > 0;
  if (!hasRoad) return 'noRoad';
  if (options.supply) {
    const supply = options.supply(record);
    if (supply !== 'ok') return supply;
  }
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

/**
 * The upkeep a service building costs a day at its funding level (P-6.2 charges it), raised by
 * every extension it has bought (P-6.3; `services.md` §2 gives equip an upkeep cost).
 */
export function serviceUpkeep(record: ServiceRecord, funding: FundingLevels | undefined): number {
  if (record.switchedOff || record.daysLeft > 0) return 0;
  const card = serviceCard(record.cardId);
  if (!card) return 0;
  const upgrade = 1 + equipUpkeepPercent(record.equipLevel) / 100;
  return Math.round(card.upkeep * fundingFor(funding, card) * upgrade * 100) / 100;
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

// ---------------------------------------------------------------------------
// Equip extensions and the inspector (Phase 6, piece P-6.3)
// ---------------------------------------------------------------------------

/** What buying one extension costs, in the data file: a share of the price, and extra upkeep. */
export interface EquipCost {
  /** Share of the card's own price, charged once when the extension is bought. */
  costPercent: number;
  /** Points added to the building's daily upkeep for every extension it has. */
  upkeepPercent: number;
}

/** The extension bought when a building goes from `level − 1` to `level`. */
export function equipCostStep(level: number): EquipCost {
  const steps = SERVICE_RULES.equip.steps as Array<EquipStep & Partial<EquipCost>>;
  const index = Math.min(steps.length, Math.max(0, Math.floor(level))) - 1;
  if (index < 0) return { costPercent: 0, upkeepPercent: 0 };
  return { costPercent: steps[index].costPercent ?? 0, upkeepPercent: steps[index].upkeepPercent ?? 0 };
}

/** The extra upkeep a building pays after `equipLevel` extensions, as a percentage of its own. */
export function equipUpkeepPercent(equipLevel: number): number {
  let total = 0;
  const max = Math.min(equipLevel, SERVICE_RULES.equip.maxSteps);
  for (let level = 1; level <= max; level += 1) total += equipCostStep(level).upkeepPercent;
  return total;
}

/** The price of the next extension of a building; 0 once it is fully equipped. */
export function equipPrice(card: ServiceCard, equipLevel: number): number {
  const next = Math.floor(equipLevel) + 1;
  if (next > SERVICE_RULES.equip.maxSteps) return 0;
  return Math.round(card.cost * (equipCostStep(next).costPercent / 100) * 100) / 100;
}

/** What one extension purchase would do, and why not when it cannot (`services.md` §3). */
export interface ServiceEquipPlan {
  record: ServiceRecord;
  card: ServiceCard;
  /** The level the building would have afterwards. */
  level: number;
  price: number;
  allowed: boolean;
  reasonKey?: string;
  reasonVars?: Record<string, string | number>;
}

/**
 * Plan an extension. A switched-off or unfinished building can still be extended (the spec puts
 * the third-extension refusal in front of nothing else), Sandbox extends free, and the price goes
 * through the same refusal the build tools use (`msg.money.notEnough`, or the red-treasury rule).
 */
export function planServiceEquip(
  world: TerrainWorld,
  recordId: string,
  options: { mode: ModeId; money: number | null },
): ServiceEquipPlan | null {
  const record = world.services.find((item) => item.id === recordId);
  if (!record) return null;
  const card = serviceCard(record.cardId);
  if (!card) return null;
  const free = options.mode === 'sandbox' || options.money === null;
  const price = free ? 0 : equipPrice(card, record.equipLevel);
  const plan: ServiceEquipPlan = { record, card, level: record.equipLevel + 1, price, allowed: false };
  if (record.equipLevel >= SERVICE_RULES.equip.maxSteps) {
    return { ...plan, reasonKey: 'msg.services.maxEquip' };
  }
  if (record.work) return { ...plan, reasonKey: 'msg.builders.extending' };
  const refusal = free ? null : buildRefusal(world, options.money, price);
  if (refusal) return { ...plan, reasonKey: refusal, reasonVars: { cost: price } };
  const line = lineRefusal(world, null);
  if (line) return { ...plan, reasonKey: line.key, reasonVars: line.vars };
  return { ...plan, allowed: true };
}

/** Buy one extension: the level and the money move together, and one undo step takes both back. */
export function equipServiceCommand(world: TerrainWorld, plan: ServiceEquipPlan): Command | null {
  if (!plan.allowed) return null;
  const id = plan.record.id;
  const pay = (sign: 1 | -1) => {
    if (world.treasury === null || plan.price === 0) return;
    world.treasury = Math.round((world.treasury - sign * plan.price) * 100) / 100;
  };
  const shift = (delta: number) => {
    const record = world.services.find((item) => item.id === id);
    if (!record) return;
    record.equipLevel = Math.max(0, Math.min(SERVICE_RULES.equip.maxSteps, record.equipLevel + delta));
    world.touchServices();
  };
  return {
    labelKey: 'cmd.serviceEquip',
    moneyDelta: -plan.price,
    canUndo: () => ({ ok: true }),
    canRedo: () => redoCheck(world, [], plan.price),
    do: () => {
      const record = world.services.find((item) => item.id === id);
      // With builder teams on, a team does the work; the building goes on as it was until then.
      if (record && buildersOn(world)) record.work = { kind: 'upgrade', left: BUILDERS.upgradeDays, total: BUILDERS.upgradeDays, paid: plan.price };
      else shift(1);
      pay(1);
    },
    undo: () => {
      const record = world.services.find((item) => item.id === id);
      if (record?.work) delete record.work;
      else shift(-1);
      pay(-1);
    },
  };
}

/**
 * Everything the inspector shows about one building (`services.md` §5: jobs, serves, reach,
 * parking, cost, upkeep, the switch and its badges). Every number is read from the same functions
 * the coverage solve uses, so the panel cannot promise something the game does not do.
 */
export interface ServiceInspection {
  id: string;
  cardId: string;
  serviceId: ServiceId;
  nameKey: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  state: ServiceState;
  blocked: ServiceBlockReason;
  /** Jobs the building wants (its staff). */
  jobs: number;
  capacityUnit: ServiceCard['capacityUnit'];
  served: number;
  capacity: number;
  /** Served ÷ capacity, 0–1. */
  load: number;
  /** Reach with the extensions, before the parking cut. */
  baseReachMeters: number;
  /** The reach the game really uses today. */
  reachMeters: number;
  parking: ParkingInfo;
  parkingReachPercent: number;
  /** The card's price. */
  cost: number;
  /** What this building was actually charged when it was placed. */
  paid: number;
  /** Its upkeep a day at today's funding and its extensions. */
  upkeep: number;
  fundingPercent: number;
  equipLevel: number;
  maxEquip: number;
  nextEquipPrice: number;
  canEquip: boolean;
  /** The builders are working on an extension now. */
  extending?: boolean;
  engines: number | null;
  landValue: number | null;
  switchedOff: boolean;
  daysLeft: number;
  /** A cemetery's plots; null for every other building (P-6.8). */
  plots: { used: number; capacity: number } | null;
  /** True when a cemetery was closed into a memorial park. */
  closedPark: boolean;
}

/** Read one building's numbers. `report` is passed in when the screen already solved the city. */
export function inspectService(
  world: TerrainWorld,
  recordId: string | null | undefined,
  report?: ServicesReport,
): ServiceInspection | null {
  if (!recordId) return null;
  const record = world.services.find((item) => item.id === recordId);
  const card = record ? serviceCard(record.cardId) : undefined;
  if (!record || !card) return null;
  const coverage = (report ?? cityCoverage(world)).byBuilding[record.id];
  const parking = parkingOf(card);
  const funding = fundingFor(world.economy.funding, card);
  const baseReach = reachOf(card, record.equipLevel);
  return {
    id: record.id,
    cardId: card.id,
    serviceId: card.serviceId,
    nameKey: card.nameKey,
    x0: record.x0,
    z0: record.z0,
    x1: record.x1,
    z1: record.z1,
    state: coverage?.state ?? 'constructing',
    blocked: coverage?.blocked ?? 'constructing',
    jobs: card.staff,
    capacityUnit: card.capacityUnit,
    served: coverage?.served ?? 0,
    capacity: coverage?.capacity ?? 0,
    load: coverage?.load ?? 0,
    baseReachMeters: coverage?.baseReachMeters ?? baseReach,
    reachMeters: coverage?.reachMeters ?? reachAfterParking(baseReach, parking.short > 0),
    parking,
    parkingReachPercent: SERVICE_RULES.parking.spacesShortReachPercent,
    cost: card.cost,
    paid: record.paid,
    upkeep: serviceUpkeep(record, world.economy.funding),
    fundingPercent: Math.round(funding * 100),
    equipLevel: record.equipLevel,
    maxEquip: SERVICE_RULES.equip.maxSteps,
    nextEquipPrice: equipPrice(card, record.equipLevel),
    canEquip: !record.work && card.capacityUnit !== 'teams' && record.equipLevel < SERVICE_RULES.equip.maxSteps,
    extending: record.work !== undefined,
    engines: card.engines ?? null,
    landValue: card.landValue ?? null,
    switchedOff: record.switchedOff,
    daysLeft: record.daysLeft,
    plots:
      card.id === 'cemetery'
        ? { used: Math.max(0, Math.round(record.plotsUsed ?? 0)), capacity: record.spaces ?? card.capacity }
        : null,
    closedPark: record.closedAsPark === true,
  };
}

/** The service building standing on a cell, for the inspect tool. */
export function serviceAtCell(world: TerrainWorld, tile: TileCoord): ServiceRecord | undefined {
  if (!world.inBounds(tile.x, tile.z)) return undefined;
  const occupant = world.occupantAt(tile.x, tile.z);
  if (!occupant) return undefined;
  return world.services.find((record) => record.id === occupant.id);
}

// ---------------------------------------------------------------------------
// Placing, charging, the day and the save (Phase 6, piece P-6.2)
// ---------------------------------------------------------------------------

/** The tool the Services panel arms; the preview and the click both answer to it. */
export const SERVICE_PLACE_TOOL = 'service';

/** The inspect tool (P-6.3): one click on a service building opens its inspector. */
export const SERVICE_INSPECT_TOOL = 'service-inspect';

export interface ServicePlaceOptions {
  mode: ModeId;
  money: number | null;
  residents: number;
  day: number;
}

/** What one click would put down, and why not when it cannot (`services.md` §3). */
export interface ServicePlan {
  card: ServiceCard;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  tiles: TileCoord[];
  price: number;
  allowed: boolean;
  reasonKey: string | null;
  reasonVars?: Record<string, string | number>;
  /** Allowed, but worth saying: it covers nobody until a street reaches it. */
  warningKey?: string;
}

/**
 * A service building is placed like any other building: inside the map, on dry ground, not too
 * steep, on free cells, unlocked by population and paid for. It never refuses because the city has
 * no power or water — a station with no supply still stands, it just covers nobody (§2), which is
 * the same promise utilities make.
 */
export function planServicePlacement(
  world: TerrainWorld,
  cardId: string | null | undefined,
  tile: TileCoord,
  options: ServicePlaceOptions,
): ServicePlan | null {
  const card = serviceCard(cardId);
  if (!card) return null;
  const x0 = tile.x;
  const z0 = tile.z;
  const x1 = tile.x + card.w - 1;
  const z1 = tile.z + card.d - 1;
  const tiles = world.inBounds(x0, z0) && world.inBounds(x1, z1) ? cellsOfRect(x0, z0, x1, z1) : [];
  const free = options.mode === 'sandbox' || options.money === null;
  const price = free ? 0 : Math.round(card.cost * 100) / 100;
  const plan: ServicePlan = { card, x0, z0, x1, z1, tiles, price, allowed: false, reasonKey: null };

  if (tiles.length === 0) return { ...plan, reasonKey: 'msg.place.outside' };
  const wet = tiles.find((cell) => world.isWater(cell.x, cell.z));
  if (wet) return { ...plan, reasonKey: 'msg.place.water' };
  const maxSlope = card.maxSlopePercent ?? SERVICE_RULES.maxSlopePercent;
  const steep = tiles.find((cell) => world.slopePercent(cell.x, cell.z) > maxSlope);
  if (steep) return { ...plan, reasonKey: card.slopeMessageKey ?? 'msg.place.tooSteep' };
  const blocked = tiles.filter(
    (cell) => world.occupantAt(cell.x, cell.z) || world.roadCells.has(world.cellIndex(cell.x, cell.z)),
  );
  if (blocked.length > 0) {
    const occupant = world.occupantAt(blocked[0].x, blocked[0].z);
    const name = occupant?.nameKey ?? 'map.blocker.road';
    const more = blocked.length - 1;
    return {
      ...plan,
      reasonKey: more > 0 ? 'msg.place.blockedMore' : 'msg.place.blocked',
      reasonVars: more > 0 ? { name, n: more } : { name },
    };
  }
  if (options.mode !== 'sandbox' && options.residents < card.unlockResidents) {
    return { ...plan, reasonKey: 'msg.lock.population', reasonVars: { n: card.unlockResidents } };
  }
  const refusal = free ? null : buildRefusal(world, options.money, price);
  if (refusal) return { ...plan, reasonKey: refusal, reasonVars: { cost: price } };
  const yard = yardRefusal(world, card.id);
  if (yard) return { ...plan, reasonKey: yard, reasonVars: { n: BUILDERS.yard.most } };
  const line = lineRefusal(world, card.id);
  if (line) return { ...plan, reasonKey: line.key, reasonVars: line.vars };
  // The street note of §3: allowed, but the building will cover nobody until a road comes.
  return { ...plan, allowed: true, warningKey: entrancesOf(world, { ...plan, cardId: card.id }).length > 0 ? lineNote(world, card.id) : 'msg.place.noAccess' };
}

/** The service building on a cell, if any (the bulldoze and the inspector read this). */
export function serviceById(world: TerrainWorld, id: string): ServiceRecord | undefined {
  return world.services.find((record) => record.id === id);
}

/** Place a service building: its record, its cells, the charge and one undo step. */
export function placeServiceCommand(
  world: TerrainWorld,
  plan: ServicePlan,
  options: { day: number },
): Command | null {
  if (!plan.allowed || plan.tiles.length === 0) return null;
  const id = `s${world.nextServiceId}`;
  world.nextServiceId += 1;
  const cells = plan.tiles.map((cell) => ({ ...cell }));
  const record: ServiceRecord = {
    id,
    cardId: plan.card.id,
    serviceId: plan.card.serviceId,
    x0: plan.x0,
    z0: plan.z0,
    x1: plan.x1,
    z1: plan.z1,
    daysLeft: SERVICE_RULES.constructionDays,
    builtDay: options.day,
    paid: plan.price,
    switchedOff: false,
    equipLevel: 0,
  };
  const pay = (sign: 1 | -1) => {
    if (world.treasury === null || plan.price === 0) return;
    world.treasury = Math.round((world.treasury - sign * plan.price) * 100) / 100;
  };
  return {
    labelKey: 'cmd.service',
    moneyDelta: -plan.price,
    canUndo: () => ({ ok: true }),
    canRedo: () => redoCheck(world, cells, plan.price),
    do: () => {
      world.services = [...world.services, record];
      for (const cell of cells) world.addBuildingCell(cell.x, cell.z, plan.card.nameKey, id);
      world.markCellsDirty(cells);
      world.touchServices();
      pay(1);
    },
    undo: () => {
      world.services = world.services.filter((item) => item.id !== id);
      for (const cell of cells) world.removeBuildingCell(cell.x, cell.z);
      world.markCellsDirty(cells);
      world.touchServices();
      pay(-1);
    },
  };
}

/** Bulldoze a service building: same-day refund, one undo step (bulldoze-undo rules). */
export function bulldozeServiceCommand(
  world: TerrainWorld,
  record: ServiceRecord,
  options: { day: number },
): Command {
  const cells = cellsOfRect(record.x0, record.z0, record.x1, record.z1);
  const sameDay = options.day === record.builtDay || notBegun(world, record.id);
  const refund = world.treasury === null ? 0 : Math.round(record.paid * (sameDay ? 1 : 0.5) * 100) / 100;
  const nameKey = serviceCard(record.cardId)?.nameKey ?? 'map.blocker.building';
  return {
    labelKey: 'cmd.bulldoze',
    moneyDelta: refund,
    canUndo: () => ({ ok: true }),
    do: () => {
      world.services = world.services.filter((item) => item.id !== record.id);
      for (const cell of cells) world.removeBuildingCell(cell.x, cell.z);
      world.markCellsDirty(cells);
      world.touchServices();
      if (world.treasury !== null) world.treasury = Math.round((world.treasury + refund) * 100) / 100;
    },
    undo: () => {
      world.services = [...world.services, record];
      for (const cell of cells) world.addBuildingCell(cell.x, cell.z, nameKey, record.id);
      world.markCellsDirty(cells);
      world.touchServices();
      if (world.treasury !== null) world.treasury = Math.round((world.treasury - refund) * 100) / 100;
    },
  };
}

/**
 * One stretch of game time for service buildings: construction counts down, and a finished site
 * simply stands. Coverage is worked out on demand, so nothing else has to happen here.
 */
export function advanceServiceDays(world: TerrainWorld, days: number): ServiceRecord[] {
  if (!Number.isFinite(days) || days <= 0) return [];
  const finished: ServiceRecord[] = [];
  syncBuilders(world);
  for (const record of world.services) {
    if (record.daysLeft <= 0 || waitsForTeam(world, record.id)) continue;
    record.daysLeft = Math.max(0, record.daysLeft - days * workRate(world, record));
    if (record.daysLeft === 0) {
      jobDone(world, record.id, record);
      finished.push(record);
    }
    world.touchServices();
  }
  advanceWork(world, world.services, days, (record) => {
    record.equipLevel = Math.min(SERVICE_RULES.equip.maxSteps, record.equipLevel + 1);
    world.touchServices();
  });
  return finished;
}

/** Switch a building off or on, and let the scene and the panel see it. */
export function switchService(world: TerrainWorld, record: ServiceRecord, off: boolean): ServiceRecord {
  record.switchedOff = off;
  world.touchServices();
  return record;
}

/**
 * Whether a service building has power and water.
 *
 * Streets carry both, exactly as they do for homes (power.md and water.md §2): a building beside a
 * street that a running plant feeds is connected. So is one inside a plant's own circle, and, for
 * power, one beside a pylon line. (P-6.2 shipped with the circle only, so a clinic nine tiles from the
 * plant stayed shut on a street where every home had light: play-test 2026-12-27.)
 *
 * Services ask for no megawatts of their own, so a street whose plant is short still counts as fed:
 * a brown-out dims the farthest homes first and leaves the hospital its light.
 */
export function serviceSupply(world: TerrainWorld, record: ServiceRecord): { power: boolean; water: boolean } {
  const centre = centreOf(record);
  const report = solveUtilities(world);
  const powered =
    plantCovers(world, 'power', centre) || lineBeside(world, record) || streetFeeds(world, record, report.power.roads);
  const watered = plantCovers(world, 'water', centre) || streetFeeds(world, record, report.water.roads);
  return { power: powered, water: watered };
}

/** A street that a running plant feeds runs beside the building, or round the block a walk-in park stands in. */
function streetFeeds(
  world: TerrainWorld,
  record: ServiceRecord,
  roads: ReadonlyMap<number, number> | undefined,
): boolean {
  if (serviceCard(record.cardId)?.walkIn) {
    return entrancesOf(world, record).some((cell) => (roads?.get(world.cellIndex(cell.x, cell.z)) ?? ROAD_NONE) !== ROAD_NONE);
  }
  for (let z = record.z0 - 1; z <= record.z1 + 1; z += 1) {
    for (let x = record.x0 - 1; x <= record.x1 + 1; x += 1) {
      if (!world.inBounds(x, z)) continue;
      const index = world.cellIndex(x, z);
      const state = roads?.get(index);
      if (state !== undefined && state !== ROAD_NONE && world.roadCells.has(index)) return true;
    }
  }
  return false;
}

function plantCovers(
  world: TerrainWorld,
  categoryId: 'power' | 'water',
  centre: { x: number; z: number },
): boolean {
  for (const plant of world.utilities) {
    if (plant.categoryId !== categoryId || plant.state !== 'running') continue;
    const card = utilityCard(plant.cardId);
    if (!card || card.radiusTiles <= 0) continue;
    const dx = (plant.x0 + plant.x1 + 1) / 2 - centre.x;
    const dz = (plant.z0 + plant.z1 + 1) / 2 - centre.z;
    if (Math.hypot(dx, dz) <= card.radiusTiles) return true;
  }
  return false;
}

function lineBeside(world: TerrainWorld, record: { x0: number; z0: number; x1: number; z1: number }): boolean {
  for (const line of world.powerLines) {
    for (const cell of line.cells) {
      if (
        cell.x >= record.x0 - 1 &&
        cell.x <= record.x1 + 1 &&
        cell.z >= record.z0 - 1 &&
        cell.z <= record.z1 + 1
      ) {
        return true;
      }
    }
  }
  return false;
}

/** The `supply` callback `serviceCoverage` takes, bound to one world. */
export function serviceSupplyCheck(
  world: TerrainWorld,
): (record: ServiceRecord) => 'ok' | 'noPower' | 'noWater' {
  return (record) => {
    const supply = serviceSupply(world, record);
    // Power is checked first: it is the one the player connects first, and the one that stops more.
    if (!supply.power) return 'noPower';
    if (!supply.water) return 'noWater';
    return 'ok';
  };
}

/** Everything the city's coverage is worked out from. Two equal looks give the same answer. */
interface CoverageLook {
  streets: string;
  rest: string;
  records: readonly object[];
  numbers: Float64Array;
}

const coverageKept = new WeakMap<TerrainWorld, { look: CoverageLook; report: ServicesReport }>();

function coverageLook(world: TerrainWorld): CoverageLook {
  const { buildings, education, services } = world;
  const records: object[] = [...buildings, ...education, ...services];
  const numbers = new Float64Array(buildings.length * 2 + education.length * 4 + services.length * 5);
  // Only whether each service has power and water counts: a plant's load changes all the time.
  const supply = serviceSupplyCheck(world);
  let at = 0;
  for (const building of buildings) {
    // Below zero: not standing, or nobody in it, so no service has to look after it.
    const counts = building.state === 'built' && building.residents + building.jobs > 0;
    numbers[at] = counts ? building.residents : -1;
    numbers[at + 1] = building.x0 * 4096 + building.z0;
    at += 2;
  }
  for (const record of education) {
    for (let level = 0; level < 4; level += 1) numbers[at + level] = record.at[level] ?? 0;
    at += 4;
  }
  for (const record of services) {
    numbers[at] = record.daysLeft > 0 ? 1 : 0;
    numbers[at + 1] = record.switchedOff ? 1 : 0;
    numbers[at + 2] = record.equipLevel + (record.bigClasses ? 100 : 0);
    numbers[at + 3] = SERVICES.findIndex((def) => def.id === record.serviceId);
    numbers[at + 4] = ['ok', 'noPower', 'noWater'].indexOf(supply(record));
    at += 5;
  }
  return {
    streets: streetsKey(world),
    rest: `${JSON.stringify(world.economy.funding)}|${cityPolicyPercent(world, 'petFriendlyParks', 'parkCapacity')}`,
    records,
    numbers,
  };
}

function sameLook(a: CoverageLook, b: CoverageLook): boolean {
  if (a.streets !== b.streets || a.rest !== b.rest) return false;
  if (a.records.length !== b.records.length || a.numbers.length !== b.numbers.length) return false;
  for (let i = 0; i < a.records.length; i += 1) if (a.records[i] !== b.records[i]) return false;
  for (let i = 0; i < a.numbers.length; i += 1) if (a.numbers[i] !== b.numbers[i]) return false;
  return true;
}

/**
 * The whole city's coverage, with the funding, the streets and the plant supply filled in. Worked out once
 * and shared until something it reads has changed. Do not change what it returns.
 */
export function cityCoverage(world: TerrainWorld): ServicesReport {
  const look = coverageLook(world);
  const known = coverageKept.get(world);
  if (known && sameLook(known.look, look)) return known.report;
  const report = serviceCoverage(world, world.services, {
    funding: world.economy.funding,
    supply: serviceSupplyCheck(world),
  });
  coverageKept.set(world, { look, report });
  return report;
}

/** Save the service buildings as plain records (the rect is enough: cells come back on load). */
export function servicesToSave(world: TerrainWorld): ServiceRecord[] {
  return world.services.map((record) => ({ ...record }));
}

/** Load service buildings from a save. Junk records are skipped, never thrown. */
export function applySavedServices(world: TerrainWorld, saved: unknown): void {
  for (const old of world.services) {
    for (const cell of cellsOfRect(old.x0, old.z0, old.x1, old.z1)) world.removeBuildingCell(cell.x, cell.z);
  }
  world.services = [];
  world.nextServiceId = 1;
  const list = Array.isArray(saved) ? saved : [];
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Partial<ServiceRecord>;
    const card = typeof item.cardId === 'string' ? serviceCard(item.cardId) : undefined;
    if (!card) continue;
    const x0 = Math.floor(Number(item.x0));
    const z0 = Math.floor(Number(item.z0));
    const x1 = x0 + card.w - 1;
    const z1 = z0 + card.d - 1;
    if (!world.inBounds(x0, z0) || !world.inBounds(x1, z1)) continue;
    const cells = cellsOfRect(x0, z0, x1, z1);
    const record: ServiceRecord = {
      id: typeof item.id === 'string' && item.id ? item.id : `s${world.nextServiceId}`,
      cardId: card.id,
      serviceId: card.serviceId,
      x0,
      z0,
      x1,
      z1,
      daysLeft: Math.max(0, Number(item.daysLeft) || 0),
      builtDay: Number.isFinite(Number(item.builtDay)) ? Number(item.builtDay) : 0,
      paid: Number.isFinite(Number(item.paid)) ? Number(item.paid) : 0,
      switchedOff: item.switchedOff === true,
      equipLevel: Math.min(
        SERVICE_RULES.equip.maxSteps,
        Math.max(0, Math.floor(Number(item.equipLevel) || 0)),
      ),
    };
    world.services.push(record);
    for (const cell of cells) world.addBuildingCell(cell.x, cell.z, card.nameKey, record.id);
    const plots = Number(item.plotsUsed);
    if (Number.isFinite(plots) && plots > 0) record.plotsUsed = Math.round(plots);
    if (item.closedAsPark === true) record.closedAsPark = true;
    if (item.bigClasses === true) record.bigClasses = true;
    if (card.id === 'cemetery') {
      const known = Number(item.spaces);
      // A cemetery from before the spaces were limited must not be full the moment the city loads.
      record.spaces = known > 0 ? Math.round(known) : record.plotsUsed ? record.plotsUsed + balance.deathcare.oldSaveSpare : card.capacity;
      record.spaceDays = Math.max(0, Number(item.spaceDays) || 0);
      record.extended = Math.max(0, Math.round(Number(item.extended) || 0));
    }
    Object.assign(record, savedBuiltWith(item));
    const work = savedWork(item.work);
    if (work && record.daysLeft === 0) record.work = work;
    const number = Number(String(record.id).replace(/^s/, ''));
    if (Number.isFinite(number)) world.nextServiceId = Math.max(world.nextServiceId, number + 1);
  }
  world.touchServices();
}

