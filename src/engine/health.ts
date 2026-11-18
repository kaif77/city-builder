import balance from '../data/balance.json';
import pollutionData from '../data/pollution.json';
import type { BuildingRecord } from './buildings';
import { cityCoverage } from './services';
import { pollutionForHud, solveUtilities, type PollutionState } from './utilities';
import type { TerrainWorld } from './world';

/**
 * Health and illness (P-6.6, `docs/specs/health.md`).
 *
 * Every building with people in it has a share of them ill, worked out from the smog it sits in,
 * the dirty water it draws, its age and the garbage nobody has collected. Sickness grows towards
 * that share over days rather than in one jump, and only a clinic, medical centre or hospital
 * covering the building treats it: seven days with nobody covered and a tenth of the people
 * leave. Dirty water is an epidemic — it triples the sickness until the water is clean. Tough is
 * 30 % sicker, Sandbox never is.
 *
 * All the numbers live in `balance.json → health`; every rule is plain arithmetic so a test can
 * run a hundred days in a millisecond.
 */

const HEALTH = balance.health;

export interface HealthRecord {
  buildingId: string;
  /** People ill there today. */
  sick: number;
  /** Days in a row with sick people and no health building covering them. */
  uncoveredDays: number;
}

export interface HealthEvents {
  /** Buildings that lost a tenth of their people this step (7 uncovered days). */
  left: BuildingRecord[];
  /** Health buildings at their limit, for the "Long lines at the doctor's" line. */
  queued: string[];
}

export interface HealthContext {
  air: PollutionState | null;
  /** Ids of buildings whose garbage was not collected today. */
  uncollected: Set<string>;
  day: number;
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

/** One value out of a pollution grid at a cell (the grid is coarser than the map). */
function sampleGrid(state: PollutionState, world: TerrainWorld, grid: Float32Array, x: number, z: number): number {
  const res = state.res;
  const gx = Math.min(res - 1, Math.max(0, Math.floor((x * res) / world.size)));
  const gz = Math.min(res - 1, Math.max(0, Math.floor((z * res) / world.size)));
  return grid[gz * res + gx];
}

/** Everything a sickness calculation needs, worked out once for the whole city. */
export function healthContext(world: TerrainWorld, day: number): HealthContext {
  const air = world.buildings.length > 0 ? pollutionForHud(world) : null;
  const uncollected = new Set<string>(solveUtilities(world).garbage.unserved);
  return { air, uncollected, day };
}

/**
 * The share of a building's people that should be ill (0–`health.maxShare`): a small base, plus
 * smog, dirty water, the building's age and uncollected garbage. Sandbox has nobody ill.
 */
export function sickShareOf(
  world: TerrainWorld,
  building: BuildingRecord,
  context: HealthContext,
): number {
  if (world.meta.mode === 'sandbox') return 0;
  if (building.state !== 'built') return 0;
  const people = building.residents + building.jobs;
  if (people <= 0) return 0;

  let share = HEALTH.baseShare;
  const x = (building.x0 + building.x1 + 1) / 2;
  const z = (building.z0 + building.z1 + 1) / 2;
  let dirty = false;
  if (context.air) {
    const smog = sampleGrid(context.air, world, context.air.air, x, z) / pollutionData.air.smogThreshold;
    if (smog >= 1) share += HEALTH.smogShare * Math.min(1.5, smog / 2);
    dirty = sampleGrid(context.air, world, context.air.water, x, z) > 0.5;
  }
  if (dirty) share += HEALTH.dirtyWaterShare;
  const ageYears = Math.max(0, (context.day - building.builtDay) / 365);
  share += Math.min(HEALTH.ageShareCap, ageYears * HEALTH.ageSharePerYear);
  if (context.uncollected.has(building.id)) share += HEALTH.garbageShare;
  // health.md §4: dirty water is an epidemic until it is cleaned.
  if (dirty) share *= HEALTH.epidemic;
  if (world.meta.mode === 'tough') share *= HEALTH.modes.tough;
  return clamp(share, 0, HEALTH.maxShare);
}

/** How many people are ill in one building today (0 when it is unknown). */
export function sickInBuilding(world: TerrainWorld, buildingId: string): number {
  return world.health.find((record) => record.buildingId === buildingId)?.sick ?? 0;
}

/** Ids of the buildings a health building covers today (clinic, medical centre or hospital). */
function healthCovered(world: TerrainWorld): Set<string> {
  const coverage = cityCoverage(world);
  const covered = new Set<string>();
  for (const [placeId, serviceIds] of Object.entries(coverage.coveredBy)) {
    if (serviceIds.some((id) => coverage.byBuilding[id]?.serviceId === 'health')) covered.add(placeId);
  }
  return covered;
}

/**
 * Run `days` of illness. Sickness moves towards its target by at most `health.moveSharePerDay` of
 * the building's people a day, so a smoggy street fills a clinic slowly. Seven days with sick
 * people nobody covers costs a tenth of them (health.md §2 and §20).
 */
export function advanceHealthDays(
  world: TerrainWorld,
  days: number,
  options: { day: number },
): HealthEvents {
  const events: HealthEvents = { left: [], queued: [] };
  if (!Number.isFinite(days) || days <= 0) return events;
  if (world.meta.mode === 'sandbox') {
    if (world.health.length > 0) {
      world.health = [];
      world.touchHealth();
    }
    return events;
  }

  const context = healthContext(world, options.day);
  const covered = healthCovered(world);
  const before = new Map(world.health.map((record) => [record.buildingId, record]));
  const next: HealthRecord[] = [];

  for (const building of world.buildings) {
    if (building.state !== 'built') continue;
    const people = building.residents + building.jobs;
    if (people <= 0) continue;
    const previous = before.get(building.id);
    const target = Math.round(people * sickShareOf(world, building, context));
    const step = Math.max(1, Math.round(people * HEALTH.moveSharePerDay * days));
    const current = previous?.sick ?? 0;
    const sick = target >= current ? Math.min(target, current + step) : Math.max(target, current - step);

    let uncoveredDays = previous?.uncoveredDays ?? 0;
    if (sick > 0 && !covered.has(building.id)) uncoveredDays += days;
    else uncoveredDays = 0;

    if (uncoveredDays >= HEALTH.leaveAfterDays) {
      // health.md §20: untreated people leave — a tenth of them, at least one, and once.
      const leaving = Math.max(1, Math.round(building.residents * HEALTH.leaveShare));
      if (building.typeId === 'homes') {
        const gone = Math.min(building.residents, leaving);
        building.residents -= gone;
        world.population = Math.max(0, world.population - gone);
      } else {
        building.jobs = Math.max(0, building.jobs - leaving);
      }
      uncoveredDays = 0;
      events.left.push(building);
      world.markCellsDirty(building.cells);
      world.touchBuildings();
    }

    // Re-read the people: someone may just have left.
    const stillSick = Math.min(sick, building.residents + building.jobs);
    if (stillSick > 0 || uncoveredDays > 0) next.push({ buildingId: building.id, sick: stillSick, uncoveredDays });
  }

  world.health = next;
  world.touchHealth();

  // A health building at its limit is where the queue line comes from (health.md §6).
  const coverage = cityCoverage(world);
  for (const record of world.services) {
    const info = coverage.byBuilding[record.id];
    if (!info || info.serviceId !== 'health') continue;
    if (info.state !== 'operating') continue;
    if (info.capacity > 0 && info.served / info.capacity >= HEALTH.queue.load) events.queued.push(record.id);
  }
  return events;
}

export interface HealthReport {
  /** People ill in the whole city. */
  sick: number;
  /** People who live or work here. */
  people: number;
  /** Sick ÷ people, 0–1. */
  share: number;
  /** The worst-off buildings, for the layer's pins. */
  worst: Array<{ id: string; x: number; z: number; sick: number }>;
}

/** What the Health layer and the approval charge read: one look at `world.health`. */
export function healthReport(world: TerrainWorld): HealthReport {
  let sick = 0;
  let people = 0;
  const worst: Array<{ id: string; x: number; z: number; sick: number }> = [];
  for (const building of world.buildings) {
    const count = building.residents + building.jobs;
    people += count;
    if (count <= 0) continue;
    const ill = sickInBuilding(world, building.id);
    if (ill <= 0) continue;
    sick += ill;
    worst.push({ id: building.id, x: building.x0, z: building.z0, sick: ill });
  }
  worst.sort((a, b) => b.sick - a.sick);
  return { sick, people, share: people > 0 ? sick / people : 0, worst: worst.slice(0, 8) };
}

/** The approval charge for a city where `share` of the people are ill (approval.md §19). */
export function healthPenalty(share: number): number {
  if (!(share > 0)) return 0;
  const points = (HEALTH.approval.atFull * clamp(share / HEALTH.approval.sickFull, 0, 1));
  return Math.round(points * 10) / 10 === 0 ? 0 : Math.round(points * 10) / 10;
}

/** The illness as it goes into a save file (version 12). */
export interface SavedHealth {
  buildings: HealthRecord[];
}

export function healthToSave(world: TerrainWorld): SavedHealth {
  return { buildings: world.health.map((record) => ({ ...record })) };
}

/** Load the illness from a save. Junk records are skipped, never thrown (health.md §15). */
export function applySavedHealth(world: TerrainWorld, raw: unknown): void {
  const box = (raw && typeof raw === 'object' ? (raw as Partial<SavedHealth>) : {}) as Partial<SavedHealth>;
  const records: HealthRecord[] = [];
  for (const item of Array.isArray(box.buildings) ? box.buildings : []) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Partial<HealthRecord>;
    if (typeof record.buildingId !== 'string') continue;
    const sick = Number(record.sick);
    const uncoveredDays = Number(record.uncoveredDays);
    records.push({
      buildingId: record.buildingId,
      sick: Number.isFinite(sick) ? Math.max(0, Math.round(sick)) : 0,
      uncoveredDays: Number.isFinite(uncoveredDays) ? Math.max(0, Math.round(uncoveredDays)) : 0,
    });
  }
  world.health = records;
  world.touchHealth();
}
