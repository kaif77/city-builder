import { findById } from './lookup';
import balance from '../data/balance.json';
import budgetConfig from '../data/budget.json';
import { cityPollutionShare } from './approval';
import type { BuildingRecord, Demand, DemandTypeId } from './buildings';
import { EDUCATION_LEVELS, officeDemandBoost } from './education';
import { landValueOf } from './landValue';
import { roadBesideCells, serviceCoverage, serviceSupplyCheck, type CoveredPlace } from './services';
import { jointCommutePercent, jointGrowthPercent, townDemandPercent } from './region';
import { CELL_METERS, type ModeId, type TerrainWorld, type TileCoord } from './world';

/**
 * People, jobs and the four demand bars — Phase 7, piece P-7.1 (`docs/specs/population-demand.md`
 * §2, §3, §4, §9, §17, §19 and §20).
 *
 * The city keeps **counts, not citizens**: every home says how many of its people are children,
 * adults and seniors, and what schooling its adults have; every workplace says how many jobs it
 * offers and what schooling those jobs ask for. A worker is employed when a job of their tier is
 * within the approved **60-minute commute** down the streets, and unemployed when it is not — the
 * reason is carried with the person so the panel can say which one it was.
 *
 * Commute: `roadDistances` in `services.ts` measures a distance, not who owns the nearest job, so
 * the model walks the same road network itself (`commuteField`), one pass per education tier, and
 * keeps the nearest workplace for every road cell. One road cell is one minute
 * (`balance.json → demand.metersPerMinute`), so 60 minutes is 60 cells of street.
 *
 * Everything here is **derived**: no counter is stored, so P-7.1 needs no save version. The home's
 * people come from `building.residents` (filled during move-in, P-3.4) and from its pupils and
 * graduates (`world.education`, P-6.7); nothing is written back to the world.
 *
 * Simplifications, all deliberate and listed in the P-7.1 review note:
 *
 * - ages are aggregated (`population.seniorShare`) until the yearly ageing pass lands; a pupil who
 *   has started high school counts as old enough to work, because the education model keeps school
 *   levels, not ages;
 * - a home's workers go to the nearest workplace that wants their tier; if that one is full the
 *   surplus waits for the next day rather than hunting the whole city for a second-best job;
 * - wealth bands read land value, which arrives with the grid in P-7.2, so every home is modest.
 */

export const DEMAND_RULES = balance.demand;
export const POPULATION_RULES = balance.population;

export type EducationTier = 'none' | 'primary' | 'high' | 'university';
export const EDUCATION_TIERS: readonly EducationTier[] = ['none', 'primary', 'high', 'university'];

export type WealthBand = 'modest' | 'middle' | 'wellOff';
export const WEALTH_BANDS: readonly WealthBand[] = ['modest', 'middle', 'wellOff'];

export type UnemploymentReason = 'none' | 'noJob' | 'commute';

interface JobTierRow {
  typeId: string;
  maxLevel: number;
  education: EducationTier;
}

const JOB_TIERS = POPULATION_RULES.jobs.tiers as JobTierRow[];

/** The schooling a job of this type and level asks for (`population-demand.md` §19). */
export function requiredEducation(typeId: string, level = 1): EducationTier {
  for (const row of JOB_TIERS) {
    if (row.typeId !== typeId) continue;
    if (level <= row.maxLevel) return row.education;
  }
  return 'university';
}

/** The approved commute, in metres of street (60 minutes × one cell a minute). */
export function commuteLimitMeters(): number {
  return DEMAND_RULES.commuteMinutes * DEMAND_RULES.metersPerMinute;
}

/** The band a home's cell falls in (§19). Land value is 0 until P-7.2 builds the grid. */
export function wealthBandOf(landValue: number): WealthBand {
  if (landValue >= POPULATION_RULES.wealth.wellOff) return 'wellOff';
  if (landValue >= POPULATION_RULES.wealth.middle) return 'middle';
  return 'modest';
}

/** One home's people. Derived every time; never saved. */
export interface HomePeople {
  buildingId: string;
  residents: number;
  children: number;
  adults: number;
  seniors: number;
  /** Adults by the highest level they finished (the tiers of §19). */
  education: Record<EducationTier, number>;
  wealth: WealthBand;
  /** Adults who found a job within the commute today. */
  employed: number;
  /** Why the rest are not working; `none` when everybody has a job. */
  unemploymentReason: UnemploymentReason;
}

/** One workplace: the jobs it offers and the ones somebody actually fills. */
export interface WorkplacePeople {
  buildingId: string;
  typeId: DemandTypeId;
  level: number;
  slots: number;
  filled: number;
  education: EducationTier;
}

export interface JobsSummary {
  /** Every job the built workplaces offer. */
  total: number;
  filled: number;
  open: number;
}

export interface PopulationReport {
  homes: number;
  residents: number;
  children: number;
  adults: number;
  seniors: number;
  /** People able to work (adults), employed and not. */
  workers: number;
  employed: number;
  unemployed: number;
  /** Minutes of road travel, averaged over the people with a job; 0 when nobody works. */
  commuteMinutes: number;
  jobs: JobsSummary;
  /** The commute limit the report was worked out with, in minutes (the panel says it). */
  commuteLimitMinutes: number;
  wealth: Record<WealthBand, number>;
  /** Adults by the highest level they finished. */
  schooling: Record<EducationTier, number>;
  unemployedByTier: Record<EducationTier, number>;
  /** Jobs offered and filled, per zone type. */
  slotsByType: Record<DemandTypeId, number>;
  filledByType: Record<DemandTypeId, number>;
  byHome: Record<string, HomePeople>;
  byWorkplace: Record<string, WorkplacePeople>;
  /** Whether a finished high school covers at least one home with pupils at that level (§4). */
  highSchoolCovered: boolean;
  /** Newcomers who arrived with a high-school diploma and have no office job yet. */
  schooledNewcomersFree: number;
}

function emptyTiers(): Record<EducationTier, number> {
  return { none: 0, primary: 0, high: 0, university: 0 };
}

function emptyTypes(): Record<DemandTypeId, number> {
  return { homes: 0, shops: 0, offices: 0, industry: 0 };
}

function emptyWealth(): Record<WealthBand, number> {
  return { modest: 0, middle: 0, wellOff: 0 };
}

const centre = (building: BuildingRecord): { x: number; z: number } => ({
  x: (building.x0 + building.x1 + 1) / 2 - 0.5,
  z: (building.z0 + building.z1 + 1) / 2 - 0.5,
});

interface WorkplaceSource {
  building: BuildingRecord;
  slots: number;
  education: EducationTier;
  frontage: TileCoord[];
  /** Jobs somebody took while the homes were matched, filled in as the city is walked. */
  filled: number;
}

function workplacesOf(world: TerrainWorld): WorkplaceSource[] {
  const list: WorkplaceSource[] = [];
  for (const building of world.buildings) {
    if (building.state !== 'built' || building.typeId === 'homes') continue;
    const slots = Math.max(0, Math.round(building.capacity));
    if (slots <= 0) continue;
    list.push({
      building,
      slots,
      education: requiredEducation(building.typeId, building.level),
      frontage: roadBesideCells(world, building),
      filled: 0,
    });
  }
  return list;
}

interface JobReach {
  distance: number;
  /** Every workplace standing on that road cell: neighbours on a street share their frontage. */
  owners: number[];
}

/** The streets as a list: each tile's (up to four) neighbours, so a search never looks a tile up twice. */
interface StreetList {
  version: number;
  /** Cell index to its place in the list, −1 when it is no street. */
  slot: Int32Array;
  cells: Int32Array;
  /** Four places in the list for each tile, −1 where there is no street: east, west, south, north. */
  next: Int32Array;
}

const streetLists = new WeakMap<TerrainWorld, StreetList>();

function streetList(world: TerrainWorld): StreetList {
  const known = streetLists.get(world);
  if (known && known.version === world.roadCells.version) return known;
  const size = world.size;
  const cells = Int32Array.from(world.roadCells);
  const slot = new Int32Array(size * size).fill(-1);
  cells.forEach((cell, index) => {
    slot[cell] = index;
  });
  const next = new Int32Array(cells.length * 4).fill(-1);
  cells.forEach((cell, index) => {
    const x = cell % size;
    const z = Math.floor(cell / size);
    if (x + 1 < size) next[index * 4] = slot[cell + 1];
    if (x > 0) next[index * 4 + 1] = slot[cell - 1];
    if (z + 1 < size) next[index * 4 + 2] = slot[cell + size];
    if (z > 0) next[index * 4 + 3] = slot[cell - size];
  });
  const list = { version: world.roadCells.version, slot, cells, next };
  streetLists.set(world, list);
  return list;
}

/** What one search found: for every street tile, the metres to the nearest job (−1: none) and whose it is. */
interface JobField {
  size: number;
  metres: Float64Array;
  owners: Array<number[] | undefined>;
}

/**
 * One pass over the road network from every workplace that wants this tier, keeping for each road
 * cell the nearest such workplace. The services' walk stops at the distance only; the
 * job model also needs to know **whose** job is nearest, which is what this adds.
 */
function commuteField(
  world: TerrainWorld,
  workplaces: WorkplaceSource[],
  tier: EducationTier,
  limit: number,
): JobField {
  const { slot, next, cells } = streetList(world);
  const metres = new Float64Array(cells.length).fill(-1);
  const owners = new Array<number[] | undefined>(cells.length);
  const queue = new Int32Array(cells.length);
  let size = 0;
  workplaces.forEach((workplace, owner) => {
    if (workplace.education !== tier) return;
    for (const cell of workplace.frontage) {
      if (!world.inBounds(cell.x, cell.z)) continue;
      const at = slot[world.cellIndex(cell.x, cell.z)];
      if (at < 0) continue;
      const seated = owners[at];
      // A street cell can be the frontage of several buildings (shops side by side). Every one of
      // them is a source, or the ones the first hid could never take a single worker.
      if (seated) {
        if (!seated.includes(owner)) seated.push(owner);
        continue;
      }
      owners[at] = [owner];
      metres[at] = 0;
      queue[size] = at;
      size += 1;
    }
  });
  for (let head = 0; head < size; head += 1) {
    const at = queue[head];
    const d = metres[at] + CELL_METERS;
    // The queue is nearest first, so nothing after this one is nearer.
    if (d > limit + 1e-9) break;
    for (let side = 0; side < 4; side += 1) {
      const to = next[at * 4 + side];
      if (to < 0 || metres[to] >= 0) continue;
      metres[to] = d;
      owners[to] = owners[at];
      queue[size] = to;
      size += 1;
    }
  }
  return { size, metres, owners };
}

/** The nearest job a building can walk or drive to, in metres; null when no street reaches one. */
function nearestJob(
  world: TerrainWorld,
  field: JobField,
  frontage: TileCoord[],
): JobReach | null {
  const { slot } = streetList(world);
  let best = -1;
  let distance = Infinity;
  for (const cell of frontage) {
    if (!world.inBounds(cell.x, cell.z)) continue;
    const at = slot[world.cellIndex(cell.x, cell.z)];
    if (at < 0 || field.metres[at] < 0 || field.metres[at] >= distance) continue;
    best = at;
    distance = field.metres[at];
  }
  return best < 0 ? null : { distance, owners: field.owners[best]! };
}

interface HomeBase {
  residents: number;
  children: number;
  adults: number;
  seniors: number;
  education: Record<EducationTier, number>;
  wealth: WealthBand;
}

/**
 * A home's people from the two things the game already knows: its residents and its pupils.
 * Children are the pupils still at kindergarten or primary school; the higher levels are old
 * enough to work and count as adults, so the three age groups and the four tiers always add up to
 * the home's people.
 */
function homeBase(
  building: BuildingRecord,
  pupilsOf: Map<string, { at: number[]; graduated: number }>,
  /** The home's own cell on the land-value grid (P-7.2); every home was modest before it. */
  landValue: number,
): HomeBase {
  const residents = Math.max(0, Math.round(building.residents));
  const record = pupilsOf.get(building.id);
  const at = [0, 1, 2, 3].map((level) => Math.max(0, Math.round(record?.at[level] ?? 0)));
  const graduates = Math.max(0, Math.round(record?.graduated ?? 0));
  const children = Math.min(residents, at[0] + at[1]);
  const seniors = Math.min(residents - children, Math.round(residents * POPULATION_RULES.seniorShare));
  const adults = Math.max(0, residents - children - seniors);
  let rest = adults;
  const university = Math.min(rest, graduates);
  rest -= university;
  const high = Math.min(rest, at[3]);
  rest -= high;
  const primary = Math.min(rest, at[2]);
  rest -= primary;
  return {
    residents,
    children,
    adults,
    seniors,
    education: { none: rest, primary, high, university },
    // Wealth follows the home's own cell on the land-value grid (`land-value.md` §19).
    wealth: wealthBandOf(landValue),
  };
}

function isHighSchool(cardId: string): boolean {
  return EDUCATION_LEVELS[2]?.cardId === cardId;
}

/** A finished high school covering one home with pupils at that level (`population-demand.md` §4). */
function highSchoolCovers(world: TerrainWorld): boolean {
  const places: CoveredPlace[] = [];
  for (const record of world.education) {
    const count = record.at[2] ?? 0;
    if (count <= 0) continue;
    const building = findById(world.buildings, record.buildingId);
    if (!building) continue;
    const point = centre(building);
    places.push({ id: record.buildingId, people: count, x: point.x, z: point.z });
  }
  if (places.length === 0) return false;
  const schools = world.services.filter((record) => isHighSchool(record.cardId) && record.daysLeft <= 0);
  if (schools.length === 0) return false;
  const report = serviceCoverage(world, schools, {
    funding: world.economy.funding,
    supply: serviceSupplyCheck(world),
    places,
  });
  return Object.keys(report.coveredBy).length > 0;
}

let cache: { world: TerrainWorld; key: string; report: PopulationReport } | null = null;

/** Anything that can move the people: the buildings, the streets, the schools, the mode. */
function cacheKey(world: TerrainWorld): string {
  return [
    world.buildingRevision,
    world.population,
    world.roadCells.size,
    world.educationRevision,
    world.serviceRevision,
    world.meta.mode,
  ].join(':');
}

/** A home on its way through the matching, with the workers it still has to place. */
interface HomeState {
  people: HomePeople;
  frontage: TileCoord[];
  /** Adults of each tier still looking for a job. */
  looking: Record<EducationTier, number>;
  /** Whether any job of that tier is inside the commute, room or not (it decides the reason). */
  reachable: Record<EducationTier, boolean>;
}

/** The model itself. Every number is read from the buildings and the schools, never stored. */
function solve(world: TerrainWorld): PopulationReport {
  const workplaces = workplacesOf(world);
  const limit = commuteLimitMeters();

  // Whether the city offers a job of a tier at all: it decides between "no job" and "too far".
  const hasTier: Record<EducationTier, boolean> = {
    none: false,
    primary: false,
    high: false,
    university: false,
  };
  for (const workplace of workplaces) hasTier[workplace.education] = true;

  const pupilsOf = new Map(
    world.education.map((record) => [
      record.buildingId,
      { at: record.at ?? [], graduated: record.graduated ?? 0 },
    ]),
  );

  const byHome: Record<string, HomePeople> = {};
  const schooling = emptyTiers();
  const unemployedByTier = emptyTiers();
  const wealth = emptyWealth();
  let residents = 0;
  let children = 0;
  let adults = 0;
  let seniors = 0;
  let employed = 0;
  let commuteSum = 0;
  let commuteMinutesWeight = 0;

  const homes = world.buildings
    .filter((building) => building.typeId === 'homes' && building.state === 'built')
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  // Some newcomers arrive with a diploma. Only as many as there are office jobs left over are counted
  // as schooled workers; the rest work anywhere, so an office-free town has no extra unemployment.
  const bases = homes.map((building) => homeBase(building, pupilsOf, landValueOf(world, building)));
  const schooled = bases.reduce((sum, base) => sum + base.education.high, 0);
  const officeSlots = workplaces.reduce((sum, workplace) => sum + (workplace.education === 'high' ? workplace.slots : 0), 0);
  const newcomers = Math.floor(
    bases.reduce((sum, base) => sum + base.adults, 0) * POPULATION_RULES.schooledNewcomerShare + 1e-9,
  );
  const promoted = Math.min(newcomers, Math.max(0, officeSlots - schooled));
  let toPromote = promoted;
  let carry = 0;
  for (const base of bases) {
    if (toPromote <= 0) break;
    // The fraction is carried from home to home: a house of two adults still sends its share.
    carry += base.adults * POPULATION_RULES.schooledNewcomerShare;
    const here = Math.min(Math.floor(carry + 1e-9), base.education.none, toPromote);
    if (here <= 0) continue;
    base.education.none -= here;
    base.education.high += here;
    carry -= here;
    toPromote -= here;
  }

  const states: HomeState[] = [];
  homes.forEach((building, index) => {
    const base = bases[index];
    const people: HomePeople = {
      buildingId: building.id,
      residents: base.residents,
      children: base.children,
      adults: base.adults,
      seniors: base.seniors,
      education: { ...base.education },
      wealth: base.wealth,
      employed: 0,
      unemploymentReason: 'none',
    };
    residents += base.residents;
    children += base.children;
    adults += base.adults;
    seniors += base.seniors;
    wealth[base.wealth] += base.residents;
    for (const tier of EDUCATION_TIERS) schooling[tier] += base.education[tier];
    states.push({
      people,
      frontage: roadBesideCells(world, building),
      looking: { ...base.education },
      reachable: { none: false, primary: false, high: false, university: false },
    });
  });

  // Is a job of each tier inside this home's commute at all? It is the only thing that separates
  // "the city has no such job" from "the commute is too long" (§17).
  for (const tier of EDUCATION_TIERS) {
    if (!hasTier[tier]) continue;
    const field = commuteField(world, workplaces, tier, limit);
    for (const state of states) state.reachable[tier] = nearestJob(world, field, state.frontage) !== null;
  }

  // Match in passes: every pass sends each home's remaining workers to its nearest workplace that
  // still has room. One pass alone strands a whole street behind the first building that filled up,
  // while thousands of jobs stand open elsewhere (found while measuring P-7.1). The best-schooled
  // people look for work first (§19), so an office fills before a factory.
  const passes = Math.max(1, Math.round(DEMAND_RULES.matchPasses));
  for (let pass = 0; pass < passes; pass += 1) {
    let progress = false;
    for (let index = EDUCATION_TIERS.length - 1; index >= 0; index -= 1) {
      const tier = EDUCATION_TIERS[index];
      const withRoom = workplaces.filter(
        (workplace) => workplace.education === tier && workplace.filled < workplace.slots,
      );
      if (withRoom.length === 0) continue;
      const field = commuteField(world, withRoom, tier, limit);
      if (field.size === 0) continue;
      for (const state of states) {
        const count = state.looking[tier];
        if (count <= 0) continue;
        const near = nearestJob(world, field, state.frontage);
        if (!near) continue;
        // The nearest road cell may front several workplaces: the first one with room takes them.
        const workplace = near.owners
          .map((owner) => withRoom[owner])
          .find((candidate) => candidate.filled < candidate.slots);
        if (!workplace) continue;
        const room = workplace.slots - workplace.filled;
        const taken = Math.min(count, room);
        workplace.filled += taken;
        state.looking[tier] -= taken;
        state.people.employed += taken;
        employed += taken;
        commuteSum += (near.distance / DEMAND_RULES.metersPerMinute) * taken;
        commuteMinutesWeight += taken;
        progress = true;
      }
    }
    if (!progress) break;
  }

  for (const state of states) {
    let missing = 0;
    let tooFar = false;
    for (const tier of EDUCATION_TIERS) {
      const left = state.looking[tier];
      if (left <= 0) continue;
      missing += left;
      unemployedByTier[tier] += left;
      // A job of that tier exists somewhere but no street reaches it inside the commute.
      if (!state.reachable[tier] && hasTier[tier]) tooFar = true;
    }
    if (missing > 0) state.people.unemploymentReason = tooFar ? 'commute' : 'noJob';
    byHome[state.people.buildingId] = state.people;
  }

  const byWorkplace: Record<string, WorkplacePeople> = {};
  const slotsByType = emptyTypes();
  const filledByType = emptyTypes();
  for (const workplace of workplaces) {
    const filled = Math.min(workplace.slots, workplace.filled);
    byWorkplace[workplace.building.id] = {
      buildingId: workplace.building.id,
      typeId: workplace.building.typeId as DemandTypeId,
      level: workplace.building.level,
      slots: workplace.slots,
      filled,
      education: workplace.education,
    };
    slotsByType[workplace.building.typeId as DemandTypeId] += workplace.slots;
    filledByType[workplace.building.typeId as DemandTypeId] += filled;
  }

  const total = workplaces.reduce((sum, workplace) => sum + workplace.slots, 0);
  const filled = workplaces.reduce((sum, workplace) => sum + Math.min(workplace.slots, workplace.filled), 0);

  return {
    homes: homes.length,
    residents,
    children,
    adults,
    seniors,
    workers: adults,
    employed,
    unemployed: Math.max(0, adults - employed),
    commuteMinutes:
      commuteMinutesWeight > 0
        ? Math.round((commuteSum / commuteMinutesWeight) * (1 + jointCommutePercent(world) / 100) * 10) / 10
        : 0,
    jobs: { total, filled, open: Math.max(0, total - filled) },
    commuteLimitMinutes: DEMAND_RULES.commuteMinutes,
    wealth,
    schooling,
    unemployedByTier,
    slotsByType,
    filledByType,
    byHome,
    byWorkplace,
    highSchoolCovered: highSchoolCovers(world),
    schooledNewcomersFree: newcomers - (promoted - toPromote),
  };
}

/** The city's people and jobs today, cached per change so the HUD can ask four times a second. */
export function populationReport(world: TerrainWorld): PopulationReport {
  const key = cacheKey(world);
  if (cache && cache.world === world && cache.key === key) return cache.report;
  const report = solve(world);
  cache = { world, key, report };
  return report;
}

/** Test hook: drop the memo so a probe starts from the city as it stands. */
export function resetPopulationCache(): void {
  cache = null;
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

/**
 * The four demand bars (`population-demand.md` §2, §4 and §9), replacing the Phase 3 stand-in in
 * the same place (`buildings.ts → demandFor`). Sandbox wants everything; Tough reads every bar 10
 * points lower; the approved 10 % floor on homes always survives, so a city can always grow.
 */
export function demandFrom(world: TerrainWorld, mode: ModeId): Demand {
  const max = DEMAND_RULES.max;
  if (mode === 'sandbox') return { homes: max, shops: max, offices: max, industry: max };

  const report = populationReport(world);
  const unemployment = report.workers > 0 ? report.unemployed / report.workers : 0;
  // Newcomers come for jobs the city cannot fill itself. Counting every open job kept homes demand at
  // 100 % with 2,697 people out of work (improvement plan C7).
  const newJobs = Math.max(0, report.jobs.open - report.unemployed);
  const pollution = cityPollutionShare(world);
  const shopSlots = report.slotsByType.shops;
  const residentsPerShopJob = shopSlots > 0 ? report.residents / shopSlots : report.residents;
  const oversupply = residentsPerShopJob < 1 ? 1 - residentsPerShopJob : 0;
  const unemployedLow = report.unemployedByTier.none + report.unemployedByTier.primary;
  const educatedUnemployed = report.unemployedByTier.high + report.unemployedByTier.university;

  // A friendly neighbour makes the city a little more attractive; a nicer town can lure people
  // away (industry-trade.md §2). No towns yet means 100 %, so an older city is unchanged. A joint
  // project raises our own growth target too, the same approved share the town's target got.
  const neighbourPercent = (townDemandPercent(world) / 100) * (1 + jointGrowthPercent(world) / 100);
  const raw: Demand = {
    homes:
      (DEMAND_RULES.homes.min +
      DEMAND_RULES.homes.base +
      newJobs * DEMAND_RULES.homes.openJobWeight -
      unemployment * DEMAND_RULES.homes.unemploymentWeight -
      taxDemandCost('homes', world.economy.taxRates.homes) -
      pollution * DEMAND_RULES.homes.pollutionWeight) *
      neighbourPercent,
    shops:
      DEMAND_RULES.shops.base +
      Math.min(residentsPerShopJob, DEMAND_RULES.shops.perShopJobCap) *
        DEMAND_RULES.shops.perShopJobWeight -
      oversupply * DEMAND_RULES.shops.oversupplyWeight -
      taxDemandCost('shops', world.economy.taxRates.shops),
    industry:
      DEMAND_RULES.industry.base +
      DEMAND_RULES.industry.tradeBase +
      Math.min(unemployedLow, DEMAND_RULES.industry.unemployedLowCap) *
        DEMAND_RULES.industry.unemployedLowWeight -
      taxDemandCost('industry', world.economy.taxRates.industry),
    // A few newcomers already finished high school, so offices are wanted a little from the start; the
    // rest of the demand waits for the city's own high-school pupils (§4, play-test 20k question 5).
    offices:
      Math.min(DEMAND_RULES.offices.newcomerMax, report.schooledNewcomersFree * DEMAND_RULES.offices.newcomerWeight) +
      (report.highSchoolCovered
      ? (DEMAND_RULES.offices.base +
          Math.min(educatedUnemployed, DEMAND_RULES.offices.educatedUnemployedCap) *
            DEMAND_RULES.offices.educatedUnemployedWeight) *
        (1 + officeDemandBoost(world))
      : 0) -
      taxDemandCost('offices', world.economy.taxRates.offices),
  };

  const shift = mode === 'tough' ? DEMAND_RULES.modes.tough : 0;
  const bar = (value: number) => Math.round(clamp(value + shift, 0, max) * 10) / 10;
  return {
    homes: Math.max(DEMAND_RULES.homes.min, bar(raw.homes)),
    shops: bar(raw.shops),
    industry: bar(raw.industry),
    offices: bar(raw.offices),
  };
}

/** Demand points a tax rate takes off its own bar: nothing up to the default rate, then so many a point. */
export function taxDemandCost(type: DemandTypeId, rate: number): number {
  return Math.max(0, rate - budgetConfig.taxes.defaultRate) * DEMAND_RULES[type].taxWeight;
}

const DEMAND_ORDER: readonly DemandTypeId[] = ['homes', 'shops', 'industry', 'offices'];

/** The bar the city wants most, for the Townsfolk panel's "what to build" line. */
export function demandHint(demand: Demand): DemandTypeId | null {
  let best: DemandTypeId | null = null;
  for (const type of DEMAND_ORDER) {
    if ((demand[type] ?? 0) <= 0) continue;
    if (!best || demand[type] > demand[best]) best = type;
  }
  return best;
}
