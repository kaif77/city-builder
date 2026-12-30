import ideas from '../data/buildingIdeas.json';
import { findByBuilding, findById } from './lookup';
import balance from '../data/balance.json';
import type { BuildingRecord } from './buildings';
import {
  SERVICE_CARDS,
  cityCoverage,
  placesOf,
  serviceCard,
  serviceCoverage,
  serviceSupplyCheck,
  type CoveredPlace,
  type ServiceCard,
  type ServiceRecord,
  type ServicesReport,
} from './services';
import type { TerrainWorld } from './world';

/**
 * Education (Phase 6, piece P-6.7): `docs/specs/education.md` §2, §4, §9, §10, §17 and §19-§21.
 *
 * Every home's people include pupils, and each pupil is at one of four levels: kindergarten,
 * primary, high school or university. A pupil is only at a level because the level before it was
 * finished, so a city with a high school but no primary school has nobody in high school — children
 * wait, they never skip (§4). A school covers the homes its level can walk to; the library and the
 * university use road reach. The coverage itself is the Phase 6 shared solve (`services.ts`), with
 * the pupils at a level standing in for the people it counts, so the farthest-first rule, funding
 * and supply all behave exactly as they do for every other service.
 *
 * A covered pupil finishes a term (a school year, two for university) and moves up one level; a
 * library covering the home makes every term 10 % faster, and Tough makes them 1.5× longer.
 *
 * All numbers live in `balance.json → education`; every rule is plain arithmetic so a test can run
 * fifty school years in a millisecond.
 */

export const EDUCATION = balance.education;

export type EducationLevelId = 'preschool' | 'primary' | 'high' | 'university';

export interface EducationLevelDef {
  id: EducationLevelId;
  cardId: string;
  termDays: number;
}

export const EDUCATION_LEVELS = EDUCATION.levels as EducationLevelDef[];

/** One home's pupils: how many sit at each level, and how much of the term each level has done. */
export interface EducationRecord {
  buildingId: string;
  /** Pupils at each level, index 0 (kindergarten) to 3 (university). */
  at: number[];
  /** Days of the current term each level has finished. */
  progress: number[];
  /** Pupils who finished university — the city's educated adults. */
  graduated: number;
}

export interface EducationEvents {
  /** Whole cohorts that moved up a level this step. */
  graduated: Array<{ buildingId: string; level: number; count: number }>;
  /** Cohorts that finished university. */
  finished: Array<{ buildingId: string; count: number }>;
  /** Pupils who joined a home this step (new residents). */
  enrolled: number;
}

const LEVEL_COUNT = EDUCATION_LEVELS.length;

function emptyLevels(): number[] {
  return EDUCATION_LEVELS.map(() => 0);
}

/** The level a card teaches, or -1 when it is not a school (the library covers every level). */
export function levelOfCard(cardId: string | null | undefined): number {
  if (!cardId) return -1;
  return EDUCATION_LEVELS.findIndex((level) => level.cardId === cardId);
}

/** A term in days at one level, longer in Tough (`education.md` §9). */
export function termDaysOf(level: number, mode: string): number {
  const def = EDUCATION_LEVELS[level];
  if (!def) return 0;
  const factor = mode === 'tough' ? EDUCATION.modes.toughTermMultiplier : 1;
  return Math.round(def.termDays * factor);
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

/** How many pupils a home should have: its share of the people who live there. */
export function pupilsInHome(_world: TerrainWorld, building: BuildingRecord): number {
  if (building.typeId !== 'homes' || building.state !== 'built') return 0;
  return Math.max(0, Math.round(building.residents * EDUCATION.pupilShare));
}

/**
 * Bring `world.education` in line with the homes that exist: a new home adds its pupils, a home
 * that loses people loses pupils (the highest level first), and a home that is gone is dropped.
 * The state carried from the last call is kept, so a school year survives a save and a reload.
 */
export function syncEducation(world: TerrainWorld, events?: EducationEvents): EducationRecord[] {
  const before = new Map(world.education.map((record) => [record.buildingId, record]));
  const next: EducationRecord[] = [];
  let enrolled = 0;
  for (const building of world.buildings) {
    const target = pupilsInHome(world, building);
    if (target <= 0) continue;
    const previous = before.get(building.id);
    const at = previous ? previous.at.map((value) => Math.max(0, Math.round(value))) : emptyLevels();
    const progress = previous ? previous.progress.map((value) => Math.max(0, Number(value) || 0)) : emptyLevels();
    let current = at.reduce((sum, value) => sum + value, 0);
    if (current < target) {
      at[0] += target - current;
      enrolled += target - current;
      current = target;
    }
    // People leaving take the oldest pupils with them: the top level empties first.
    let over = current - target;
    for (let level = LEVEL_COUNT - 1; level >= 0 && over > 0; level -= 1) {
      const taken = Math.min(at[level], over);
      at[level] -= taken;
      over -= taken;
      if (at[level] === 0) progress[level] = 0;
    }
    next.push({ buildingId: building.id, at, progress, graduated: previous?.graduated ?? 0 });
  }
  if (events) events.enrolled = enrolled;
  world.education = next;
  world.touchEducation();
  return next;
}

/** A home record, made on demand for a test or a hook. */
function recordOf(world: TerrainWorld, buildingId: string): EducationRecord | undefined {
  return findByBuilding(world.education, buildingId);
}

/**
 * Put a home's pupils at one level (test hook and the browser case): the rest wait at
 * kindergarten, so the total still matches the home's people and the next day keeps it.
 */
export function enrolPupils(
  world: TerrainWorld,
  buildingId: string,
  level: number,
  count: number,
): EducationRecord | null {
  const building = world.buildings.find((item) => item.id === buildingId);
  if (!building) return null;
  const index = clamp(Math.floor(level), 0, LEVEL_COUNT - 1);
  const record = recordOf(world, buildingId) ?? {
    buildingId,
    at: emptyLevels(),
    progress: emptyLevels(),
    graduated: 0,
  };
  const total = Math.max(pupilsInHome(world, building), Math.max(0, Math.round(count)));
  for (let i = 0; i < LEVEL_COUNT; i += 1) record.at[i] = 0;
  record.at[index] = Math.min(total, Math.max(0, Math.round(count)));
  record.at[0] += total - record.at.reduce((sum, value) => sum + value, 0);
  record.progress = emptyLevels();
  if (!recordOf(world, buildingId)) world.education = [...world.education, record];
  world.touchEducation();
  return record;
}

/** The school buildings of one level, in the world. */
export function schoolsOfLevel(world: TerrainWorld, level: number): ServiceRecord[] {
  const def = EDUCATION_LEVELS[level];
  if (!def) return [];
  return world.services.filter((record) => record.cardId === def.cardId);
}

/** The libraries in the world (they cover every level and make its terms faster). */
export function libraries(world: TerrainWorld): ServiceRecord[] {
  return world.services.filter((record) => record.cardId === EDUCATION.library.cardId);
}

/** A coverage solve with the pupils of one level standing in for the people it counts. */
function solveFor(world: TerrainWorld, records: ServiceRecord[], places: CoveredPlace[]): ServicesReport {
  return serviceCoverage(world, records, {
    funding: world.economy.funding,
    supply: serviceSupplyCheck(world),
    places,
  });
}

/** The homes a level has to cover, weighted by the pupils that sit at it. */
function placesAt(world: TerrainWorld, level: number): CoveredPlace[] {
  const places: CoveredPlace[] = [];
  for (const record of world.education) {
    const count = record.at[level] ?? 0;
    if (count <= 0) continue;
    const building = findById(world.buildings, record.buildingId);
    if (!building) continue;
    // The same place every other service uses, so its street is found from the whole footprint and the
    // schools, the Education tab and the headline count the same pupils.
    const place = placesOf(building, world);
    if (place) places.push({ ...place, people: count });
  }
  return places;
}

export interface EducationCoverage {
  /** Per level: the ids of the homes whose pupils have a place today. */
  served: Set<string>[];
  /** Per level: the whole solve, for the layer and the panel. */
  reports: Array<ServicesReport | null>;
  /** Homes a library covers: every term there is 10 % faster. */
  library: Set<string>;
}

/** Work out every level's coverage once (four shared solves plus the library's). */
export function educationCoverage(world: TerrainWorld): EducationCoverage {
  syncEducation(world);
  const served: Set<string>[] = [];
  const reports: Array<ServicesReport | null> = [];
  for (let level = 0; level < LEVEL_COUNT; level += 1) {
    const places = placesAt(world, level);
    const records = schoolsOfLevel(world, level);
    if (places.length === 0 || records.length === 0) {
      served.push(new Set());
      reports.push(null);
      continue;
    }
    const report = solveFor(world, records, places);
    served.push(new Set(Object.keys(report.coveredBy)));
    reports.push(report);
  }
  const libraryPlaces: CoveredPlace[] = [];
  for (const building of world.buildings) {
    const place = placesOf(building, world);
    if (place) libraryPlaces.push(place);
  }
  const libraryRecords = libraries(world);
  const library =
    libraryPlaces.length === 0 || libraryRecords.length === 0
      ? new Set<string>()
      : new Set(Object.keys(solveFor(world, libraryRecords, libraryPlaces).coveredBy));
  return { served, reports, library };
}

/**
 * Run `days` of school. A pupil only moves up when the level they are at now has covered them for
 * a whole term, so no level can be skipped, and a level with no school simply waits. The whole
 * cohort at a level moves together — the model keeps counts, not children (`education.md` §2).
 */
export function advanceEducationDays(
  world: TerrainWorld,
  days: number,
  _options: { day: number },
): EducationEvents {
  const events: EducationEvents = { graduated: [], finished: [], enrolled: 0 };
  if (!Number.isFinite(days) || days <= 0) return events;
  syncEducation(world, events);
  if (world.education.length === 0) return events;

  const coverage = educationCoverage(world);
  const speed = EDUCATION.library.speed;
  const crowded = new Set(world.services.filter((item) => item.bigClasses).map((item) => item.id));
  /** Bigger classes learn more slowly, unless a school with small ones has a place too. */
  const pace = (level: number, home: string) => (crowded.size > 0 && (coverage.reports[level]?.coveredBy[home] ?? []).every((id) => crowded.has(id)) ? ideas.biggerClasses.speed : 1);

  for (const record of world.education) {
    const building = findById(world.buildings, record.buildingId);
    if (!building) continue;
    const fast = coverage.library.has(record.buildingId) ? speed : 1;
    for (let level = 0; level < LEVEL_COUNT; level += 1) {
      if ((record.at[level] ?? 0) <= 0) {
        record.progress[level] = 0;
        continue;
      }
      // A pupil with no place at its own level does not move: it waits for a school (§4).
      if (coverage.served[level].has(record.buildingId)) record.progress[level] += days * fast * pace(level, record.buildingId);
      const term = termDaysOf(level, world.meta.mode);
      if (record.progress[level] + 1e-9 < term) continue;
      const count = record.at[level];
      record.at[level] = 0;
      record.progress[level] = 0;
      if (level + 1 < LEVEL_COUNT) {
        record.at[level + 1] += count;
        // The new cohort starts its own term from zero, even if older pupils are mid-term there.
        if (record.at[level + 1] === count) record.progress[level + 1] = 0;
        events.graduated.push({ buildingId: record.buildingId, level, count });
      } else {
        record.graduated += count;
        events.finished.push({ buildingId: record.buildingId, count });
      }
    }
  }
  world.touchEducation();
  return events;
}

export interface EducationLevelReport {
  id: EducationLevelId;
  cardId: string;
  /** Pupils at this level in the whole city. */
  pupils: number;
  /** Pupils at this level with a school place today. */
  enrolled: number;
  /** Places the level's schools can hold today. */
  capacity: number;
  /** Pupils the schools actually cover today. */
  served: number;
}

export interface EducationReport {
  /** Pupils of every level. */
  pupils: number;
  /** Pupils with a place at their own level today. */
  enrolled: number;
  /** People who live in the city (the base the educated share is read against). */
  residents: number;
  /** Pupils who finished university, all-time. */
  graduates: number;
  /** Graduates ÷ residents, 0–1. */
  educatedShare: number;
  /** The approval lift an educated city earns, 0 to `education.approval.atFull`. */
  approvalBonus: number;
  /** The share added to office demand, 0 to `education.demand.officeBoostAtFull`. */
  officeBoost: number;
  byLevel: EducationLevelReport[];
  /** The homes with the most pupils left without a place, for the layer's pins. */
  worst: Array<{ id: string; x: number; z: number; uncovered: number }>;
}

/** The educated share of the city: graduates against the people who live here. */
export function educatedShare(world: TerrainWorld): number {
  let graduates = 0;
  for (const record of world.education) graduates += record.graduated;
  if (world.population <= 0) return 0;
  return clamp(graduates / (world.population * EDUCATION.approval.educatedFull), 0, 1);
}

/** The city's educated adults — what Phase 7's job matching will read. */
export function educatedAdults(world: TerrainWorld): number {
  let graduates = 0;
  for (const record of world.education) graduates += record.graduated;
  return graduates;
}

/** A city with educated people approves of you a little more (`education.md` §7). */
export function educationApprovalBonus(world: TerrainWorld): number {
  const points = EDUCATION.approval.atFull * educatedShare(world);
  return points === 0 ? 0 : Math.round(points * 10) / 10;
}

/** A city with educated people wants more offices (`education.md` §2 and §7). */
export function officeDemandBoost(world: TerrainWorld): number {
  const graduates = educatedAdults(world);
  if (graduates <= 0 || world.population <= 0) return 0;
  const share = clamp(graduates / (world.population * EDUCATION.demand.educatedFull), 0, 1);
  return share * EDUCATION.demand.officeBoostAtFull;
}

/** Everything the Education layer, the panel and the tests read: one look at the city. */
export function educationReport(world: TerrainWorld): EducationReport {
  syncEducation(world);
  const coverage = educationCoverage(world);
  const byLevel: EducationLevelReport[] = EDUCATION_LEVELS.map((def, level) => {
    let pupils = 0;
    let enrolled = 0;
    for (const record of world.education) {
      pupils += record.at[level] ?? 0;
      if (coverage.served[level].has(record.buildingId)) enrolled += record.at[level] ?? 0;
    }
    const report = coverage.reports[level];
    let capacity = 0;
    let served = 0;
    if (report) {
      for (const summary of Object.values(report.byBuilding)) {
        if (summary.serviceId !== 'education') continue;
        capacity += summary.capacity;
        served += summary.served;
      }
    }
    return { id: def.id, cardId: def.cardId, pupils, enrolled, capacity, served };
  });

  let pupils = 0;
  let enrolled = 0;
  const worst: EducationReport['worst'] = [];
  for (const record of world.education) {
    const building = findById(world.buildings, record.buildingId);
    if (!building) continue;
    let missing = 0;
    for (let level = 0; level < LEVEL_COUNT; level += 1) {
      const count = record.at[level] ?? 0;
      pupils += count;
      if (coverage.served[level].has(record.buildingId)) enrolled += count;
      else missing += count;
    }
    if (missing > 0) worst.push({ id: record.buildingId, x: building.x0, z: building.z0, uncovered: missing });
  }
  worst.sort((a, b) => b.uncovered - a.uncovered);

  const graduates = educatedAdults(world);
  return {
    pupils,
    enrolled,
    residents: world.population,
    graduates,
    educatedShare: Math.round(educatedShare(world) * 100) / 100,
    approvalBonus: educationApprovalBonus(world),
    officeBoost: Math.round(officeDemandBoost(world) * 100) / 100,
    byLevel,
    worst: worst.slice(0, 8),
  };
}

/** The school level a card teaches, as the panel's label needs it. */
export function educationCard(cardId: string | null | undefined): ServiceCard | undefined {
  const card = serviceCard(cardId);
  return card?.serviceId === 'education' ? card : undefined;
}

/** Every education card, in the data file's order (the Services panel's education tab). */
export function educationCards(): ServiceCard[] {
  return SERVICE_CARDS.filter((card) => card.serviceId === 'education');
}

/** The whole city's coverage, for a caller that already holds a report (unused today). */
export function cityEducationReport(world: TerrainWorld): ServicesReport {
  return cityCoverage(world);
}

/** The pupils as they go into a save file (version 13). */
export interface SavedEducation {
  buildings: EducationRecord[];
}

export function educationToSave(world: TerrainWorld): SavedEducation {
  return {
    buildings: world.education.map((record) => ({
      buildingId: record.buildingId,
      at: [...record.at],
      progress: [...record.progress],
      graduated: record.graduated,
    })),
  };
}

/** Load the pupils from a save. Junk records are skipped, never thrown (`education.md` §15). */
export function applySavedEducation(world: TerrainWorld, raw: unknown): void {
  const box = (raw && typeof raw === 'object' ? (raw as Partial<SavedEducation>) : {}) as Partial<SavedEducation>;
  const records: EducationRecord[] = [];
  for (const item of Array.isArray(box.buildings) ? box.buildings : []) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Partial<EducationRecord>;
    if (typeof record.buildingId !== 'string') continue;
    const at = emptyLevels();
    const progress = emptyLevels();
    for (let level = 0; level < LEVEL_COUNT; level += 1) {
      const count = Number(Array.isArray(record.at) ? record.at[level] : 0);
      const done = Number(Array.isArray(record.progress) ? record.progress[level] : 0);
      at[level] = Number.isFinite(count) ? Math.max(0, Math.round(count)) : 0;
      progress[level] = Number.isFinite(done) ? Math.max(0, done) : 0;
    }
    const graduated = Number(record.graduated);
    records.push({
      buildingId: record.buildingId,
      at,
      progress,
      graduated: Number.isFinite(graduated) ? Math.max(0, Math.round(graduated)) : 0,
    });
  }
  world.education = records;
  world.touchEducation();
}
