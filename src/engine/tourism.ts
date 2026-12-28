import tourismData from '../data/tourism.json';
import { linkedEdgeIds } from './cityLink';
import { crimeReport } from './crime';
import { landmarkCard, standing } from './landmarks';
import { roadType } from './roads';
import { cityCoverage } from './services';
import { solveUtilities } from './utilities';
import { weatherEffectsOf, weatherOf } from './weather';
import { terrainTypeIndex, type TerrainWorld } from './world';

/**
 * Tourism (`docs/specs/tourism.md`, approved 2026-11-19; owner answers #28–#31 and the 2026-11-20
 * "all recommended" on the five numbers the spec leaves open).
 *
 * Attractions make a city worth visiting: landmarks, parks, heritage districts, beaches, the
 * weather, safety and cleanliness add up to one **attractiveness** score. Visitors a day are
 * attractiveness × **access**, and in v1 access is the road/highway link only (rail, harbour and
 * airport join when Phase 11B lands). Visitors sleep in **hotel beds** when there are any; the rest
 * are day-trippers who spend 40 %. The money is capped near 15 % of the city's own income, so
 * tourism stays a bonus and never the main income.
 *
 * Visitors are counts, never agents (the engine keeps counts): one number a day goes into the
 * history, and the panel draws it.
 *
 * Every number lives in `src/data/tourism.json`; the two hotels are ordinary placed cards whose
 * capacity is their bed count (see `TOURISM_HOTELS` and the tests in `tourism.test.ts`).
 */

export const TOURISM = tourismData;
export const TOURISM_HOTELS = tourismData.hotels as Array<{
  cardId: string;
  beds: number;
  cost: number;
  unlockResidents: number;
}>;

const HOTEL_IDS = new Set(TOURISM_HOTELS.map((hotel) => hotel.cardId));

export interface VisitorDay {
  day: number;
  visitors: number;
  /** The visitors who slept in a bed. */
  overnight: number;
  dayTrippers: number;
  /** What they spent, after the cap. */
  income: number;
}

export interface TourismState {
  /** The last computed score, kept so the save carries it (spec §10). */
  attractiveness: number;
  /** The last `historyDays` days, oldest first (spec §10). */
  visitorsHistory: VisitorDay[];
  /** The module toggle (spec §3): when off, nothing visits and nothing is earned. */
  enabled: boolean;
  /** The last day of a disaster's −50 % window; 0 when no window is open. */
  disasterUntilDay: number;
}

export function defaultTourism(): TourismState {
  return { attractiveness: 0, visitorsHistory: [], enabled: true, disasterUntilDay: 0 };
}

/** The tourism block of a world, made on first use so an older save needs no special case. */
export function tourismOf(world: TerrainWorld): TourismState {
  if (!world.tourism) world.tourism = defaultTourism();
  return world.tourism;
}

export function tourismEnabled(world: TerrainWorld): boolean {
  return tourismOf(world).enabled;
}

export function setTourismEnabled(world: TerrainWorld, on: boolean): TourismState {
  const state = tourismOf(world);
  state.enabled = on === true;
  return state;
}

/** One row of the attractiveness breakdown, as the panel prints it. */
export interface AttractionRow {
  /** The locale key of the row's name. */
  key: string;
  points: number;
}

export interface AttractionBreakdown {
  rows: AttractionRow[];
  /** The rows added up, before the weather. */
  subtotal: number;
  /** The weather multiplier (0.9 in fog), from `weather.json`. */
  weather: number;
  /** The score the visitors are worked out from: subtotal × weather, never below zero. */
  total: number;
}

/** Sand cells in the ground, the only "beach" the engine knows (mapGen lays sand at the shore). */
function sandCells(world: TerrainWorld): number {
  const sand = terrainTypeIndex('sand');
  let count = 0;
  for (let index = 0; index < world.types.length; index += 1) {
    if (world.types[index] === sand) count += 1;
  }
  return count;
}

/** The parks' share of the city, 0–1: how many people a park covers today. */
function parkShare(world: TerrainWorld): number {
  const summary = cityCoverage(world).byService.parks;
  if (!summary || summary.served <= 0) return 0;
  const people = Math.max(1, world.population);
  return Math.min(1, summary.served / people);
}

/** The share of the city's rubbish that is collected today, 0–1 ("cleanliness"). */
function cleanShare(world: TerrainWorld): number {
  const garbage = solveUtilities(world).garbage;
  if (garbage.produced <= 0) return 1;
  return Math.min(1, garbage.collected / garbage.produced);
}

/**
 * The attractiveness score and every row it is made of. Landmarks carry their own points in
 * `landmarks.json`; parks, heritage, beaches, safety and cleanliness come from tourism.json.
 */
export function attractionOf(world: TerrainWorld): AttractionBreakdown {
  const rules = TOURISM.attraction;
  const landmarks = standing(world).reduce((sum, record) => sum + (landmarkCard(record.cardId)?.attraction ?? 0), 0);
  const parks = Math.round(rules.parksPoints * parkShare(world));
  const heritage = world.districts.filter((district) => district.heritage).length * rules.heritagePointsPerDistrict;
  const beaches = Math.min(
    rules.beaches.maxPoints,
    Math.floor(sandCells(world) / Math.max(1, rules.beaches.sandCellsPerPoint)),
  );
  // Safety and cleanliness take points away: the crime average and the rubbish left uncollected.
  const safety = -Math.round((rules.safetyPoints * Math.max(0, Math.min(100, crimeReport(world).average))) / 100);
  // Softened (owner 2026-11-21): the penalty stops at half its weight, so a young city with
  // landmarks and no landfill yet still has visitors (landfills unlock at 0 residents).
  const cleanliness = -Math.min(
    rules.cleanlinessPenaltyMax,
    Math.round(rules.cleanlinessPoints * (1 - cleanShare(world))),
  );
  const rows: AttractionRow[] = [
    { key: 'tourism.row.landmarks', points: landmarks },
    { key: 'tourism.row.parks', points: parks },
    { key: 'tourism.row.heritage', points: heritage },
    { key: 'tourism.row.beaches', points: beaches },
    { key: 'tourism.row.safety', points: safety },
    { key: 'tourism.row.cleanliness', points: cleanliness },
  ];
  const subtotal = Math.max(0, landmarks + parks + heritage + beaches + safety + cleanliness);
  const weather = weatherEffectsOf(weatherOf(world)).tourism;
  return { rows, subtotal, weather, total: Math.max(0, Math.round(subtotal * weather)) };
}

export interface AccessBreakdown {
  /** The road link to the map edge is worth this much; 0 means nobody can arrive. */
  road: number;
  /** The highway bonus, when the city has one. */
  highway: number;
  /** road + highway, capped; what the visitors are multiplied by. */
  factor: number;
}

/** How visitors arrive. v1 is the road/highway link only (owner answer #28). */
export function accessOf(world: TerrainWorld): AccessBreakdown {
  const rules = TOURISM.access;
  if (linkedEdgeIds(world).size === 0) return { road: 0, highway: 0, factor: 0 };
  let highway = false;
  for (const edge of world.roads.edges.values()) {
    if (roadType(edge.typeId)?.tab === 'highway') {
      highway = true;
      break;
    }
  }
  const bonus = highway ? rules.highwayBonus : 0;
  return { road: rules.road, highway: bonus, factor: Math.min(rules.max, rules.road + bonus) };
}

/** Every bed the city's hotels hold. A hotel's placed capacity *is* its bed count. */
export function hotelBeds(world: TerrainWorld): number {
  let beds = 0;
  for (const building of world.buildings) {
    if (building.state !== 'built' || !building.cardId) continue;
    if (!HOTEL_IDS.has(building.cardId)) continue;
    beds += Math.max(0, building.capacity);
  }
  return beds;
}

export interface VisitorNumbers {
  /** The attractiveness the day was worked out from. */
  attractiveness: number;
  access: number;
  /** Visitors the score and the access ask for, before the ceiling. */
  requested: number;
  /** The daily ceiling, so a tiny city cannot drown in tourists. */
  ceiling: number;
  visitors: number;
  overnight: number;
  dayTrippers: number;
  beds: number;
  /** A disaster's window is open: −50 %. */
  disaster: boolean;
  /** The highest day in the saved history, used for the "boom" comparison. */
  bestBefore: number;
}

/** A day with the module off: the beds are still counted, nothing else is. */
function noVisitors(beds: number): VisitorNumbers {
  return {
    attractiveness: 0,
    access: 0,
    requested: 0,
    ceiling: 0,
    visitors: 0,
    overnight: 0,
    dayTrippers: 0,
    beds,
    disaster: false,
    bestBefore: 0,
  };
}

/** The day's numbers from a score and an access already worked out, so nobody solves twice. */
function visitorNumbers(
  world: TerrainWorld,
  day: number,
  attraction: AttractionBreakdown,
  access: AccessBreakdown,
  beds: number,
): VisitorNumbers {
  const state = tourismOf(world);
  const disaster = day <= state.disasterUntilDay;
  const share = disaster ? TOURISM.disaster.share : 1;
  const requested = Math.round(attraction.total * access.factor * share);
  const ceiling = Math.round(TOURISM.visitorCeiling.base + TOURISM.visitorCeiling.perResident * world.population);
  const visitors = Math.max(0, Math.min(requested, ceiling));
  const overnight = Math.min(visitors, beds);
  const bestBefore = state.visitorsHistory.reduce((best, entry) => Math.max(best, entry.visitors), 0);
  return {
    attractiveness: attraction.total,
    access: access.factor,
    requested,
    ceiling,
    visitors,
    overnight,
    dayTrippers: visitors - overnight,
    beds,
    disaster,
    bestBefore,
  };
}

/** The day's visitors, from the one set of rules (spec §2, §4). */
export function visitorsOf(world: TerrainWorld, day = 1): VisitorNumbers {
  const beds = hotelBeds(world);
  if (!tourismOf(world).enabled) return noVisitors(beds);
  return visitorNumbers(world, day, attractionOf(world), accessOf(world), beds);
}

/** What yesterday's visitors actually brought in, for a cheap forecast (the HUD's net reader). */
export function lastTourismIncome(world: TerrainWorld): number {
  const state = tourismOf(world);
  // Off means nobody visits and nothing is earned: the last recorded day must not keep paying.
  if (!state.enabled) return 0;
  const history = state.visitorsHistory;
  return history.length > 0 ? history[history.length - 1].income : 0;
}

/** The visitors' spend before the cap: a bed pays the full amount and a day-tripper 40 % (spec §2). */
function rawSpendOf(numbers: VisitorNumbers): number {
  const spend = TOURISM.spendPerVisitor;
  return numbers.overnight * spend + numbers.dayTrippers * spend * TOURISM.dayTripperShare;
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

/** The spend, held under `incomeCapShare` of the city's own income that day (spec §2). */
function cappedIncome(numbers: VisitorNumbers, cityIncome: number): number {
  if (numbers.visitors <= 0) return 0;
  const cap = Math.max(0, cityIncome) * TOURISM.incomeCapShare;
  return round2(Math.min(rawSpendOf(numbers), cap));
}

/**
 * One day's tourism income: beds are worth the full spend, day-trippers 40 % of it, and the total
 * never passes `incomeCapShare` of the city's own income that day (spec §2).
 */
export function tourismIncomeOf(world: TerrainWorld, cityIncome: number, day = 1): number {
  return cappedIncome(visitorsOf(world, day), cityIncome);
}

/** Open the −50 % window when a disaster lands (spec §4). */
export function noteTourismDisaster(world: TerrainWorld, day: number): void {
  const state = tourismOf(world);
  state.disasterUntilDay = Math.max(state.disasterUntilDay, day + TOURISM.disaster.days);
}

/**
 * Record one closed day: the visitors, the score in the save and what they spent. The midnight
 * close is its only caller, and it passes the day's own tax income, so the history row, the panel
 * and the books are worked out from one number.
 */
export function advanceTourismDays(world: TerrainWorld, day: number, cityIncome = 0): VisitorDay | null {
  const state = tourismOf(world);
  const numbers = visitorsOf(world, day);
  state.attractiveness = numbers.attractiveness;
  if (!state.enabled) return null;
  const entry: VisitorDay = {
    day,
    visitors: numbers.visitors,
    overnight: numbers.overnight,
    dayTrippers: numbers.dayTrippers,
    income: cappedIncome(numbers, cityIncome),
  };
  state.visitorsHistory.push(entry);
  const limit = TOURISM.historyDays;
  if (state.visitorsHistory.length > limit) {
    state.visitorsHistory.splice(0, state.visitorsHistory.length - limit);
  }
  return entry;
}

/** The chronicle line a day deserves, or null (spec §2: "Chronicle shows tourists"). */
export function tourismChronicleKey(numbers: VisitorNumbers): { key: string; vars: Record<string, number> } | null {
  if (numbers.visitors < TOURISM.chronicle.firstVisitors) return null;
  if (numbers.bestBefore === 0) {
    return { key: 'chronicle.tourismFirst', vars: { n: numbers.visitors } };
  }
  if (numbers.bestBefore > 0 && numbers.visitors >= numbers.bestBefore * (1 + TOURISM.chronicle.boomShare)) {
    return { key: 'chronicle.tourismBoom', vars: { n: numbers.visitors } };
  }
  return null;
}

export interface TourismReport {
  enabled: boolean;
  attraction: AttractionBreakdown;
  access: AccessBreakdown;
  numbers: VisitorNumbers;
  /** Today's income before and after the cap. */
  rawIncome: number;
  income: number;
  cap: number;
  /** The last `historyDays` days, oldest first. */
  history: VisitorDay[];
  /** Days left of a disaster's −50 % window; 0 when none is open. */
  disasterDaysLeft: number;
  /** A Sandbox city has no treasury, so no money is charged and none is earned. */
  sandbox: boolean;
}

/** Everything the Tourism tab draws, from the same functions the simulation uses. */
export function tourismReport(world: TerrainWorld, day = 1, cityIncome = 0): TourismReport {
  const state = tourismOf(world);
  // One pass each: the score, the access and the beds go into the visitor count, so opening the
  // tab does not work the city's parks, rubbish and crime out four times over.
  const attraction = attractionOf(world);
  const access = accessOf(world);
  const beds = hotelBeds(world);
  const numbers = state.enabled ? visitorNumbers(world, day, attraction, access, beds) : noVisitors(beds);
  const sandbox = world.treasury === null;
  return {
    enabled: state.enabled,
    attraction,
    access,
    numbers,
    rawIncome: round2(rawSpendOf(numbers)),
    // A Sandbox city has no treasury, so it earns nothing; the tab says so in words.
    income: sandbox ? 0 : cappedIncome(numbers, cityIncome),
    cap: round2(Math.max(0, cityIncome) * TOURISM.incomeCapShare),
    history: state.visitorsHistory.map((entry) => ({ ...entry })),
    disasterDaysLeft: Math.max(0, state.disasterUntilDay - day + 1),
    sandbox,
  };
}

// ---------------------------------------------------------------------------
// Saving (save version 27)
// ---------------------------------------------------------------------------

export function tourismToSave(world: TerrainWorld): TourismState {
  const state = tourismOf(world);
  return {
    attractiveness: state.attractiveness,
    visitorsHistory: state.visitorsHistory.map((entry) => ({ ...entry })),
    enabled: state.enabled,
    disasterUntilDay: state.disasterUntilDay,
  };
}

/** Junk is repaired, never thrown: unknown numbers are clamped and a bad history is dropped. */
export function applySavedTourism(world: TerrainWorld, raw: unknown): void {
  const state = defaultTourism();
  if (raw && typeof raw === 'object') {
    const item = raw as Record<string, unknown>;
    const score = Number(item.attractiveness);
    state.attractiveness = Number.isFinite(score) ? Math.max(0, Math.round(score)) : 0;
    state.enabled = item.enabled !== false;
    const until = Number(item.disasterUntilDay);
    state.disasterUntilDay = Number.isFinite(until) ? Math.max(0, Math.floor(until)) : 0;
    if (Array.isArray(item.visitorsHistory)) {
      for (const entry of item.visitorsHistory) {
        if (!entry || typeof entry !== 'object') continue;
        const day = Number((entry as Record<string, unknown>).day);
        const visitors = Number((entry as Record<string, unknown>).visitors);
        const overnight = Number((entry as Record<string, unknown>).overnight);
        const dayTrippers = Number((entry as Record<string, unknown>).dayTrippers);
        const income = Number((entry as Record<string, unknown>).income);
        if (!Number.isFinite(day) || !Number.isFinite(visitors)) continue;
        state.visitorsHistory.push({
          day: Math.max(0, Math.floor(day)),
          visitors: Math.max(0, Math.round(visitors)),
          overnight: Number.isFinite(overnight) ? Math.max(0, Math.round(overnight)) : 0,
          dayTrippers: Number.isFinite(dayTrippers) ? Math.max(0, Math.round(dayTrippers)) : 0,
          income: Number.isFinite(income) ? Math.max(0, Math.round(income * 100) / 100) : 0,
        });
      }
      if (state.visitorsHistory.length > TOURISM.historyDays) {
        state.visitorsHistory.splice(0, state.visitorsHistory.length - TOURISM.historyDays);
      }
    }
  }
  world.tourism = state;
}
