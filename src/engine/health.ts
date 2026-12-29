import { decisionFactor } from './decisionEffects';
import { findByBuilding } from './lookup';
import balance from '../data/balance.json';
import pollutionData from '../data/pollution.json';
import type { Sentence } from './lotReason';
import type { BuildingRecord } from './buildings';
import { cityCoverage } from './services';
import { pollutionForHud, solveUtilities, type PollutionState } from './utilities';
import type { TerrainWorld } from './world';

/**
 * Health and illness (P-6.6, `docs/specs/health.md`).
 *
 * Every building with people in it has a share of them ill, worked out from the smog it sits in,
 * the dirty water it draws, its age and the garbage nobody has collected. Sickness grows towards
 * that share over days rather than in one jump. A clinic, medical centre or hospital covering the
 * building halves the illness and its people get well twice as fast; without one, seven days with nobody covered and a tenth of the people
 * leave. Dirty water is an epidemic — it triples the sickness until the water is clean. Tough is
 * 30 % sicker, Sandbox never is.
 *
 * All the numbers live in `balance.json → health`; every rule is plain arithmetic so a test can
 * run a hundred days in a millisecond.
 */

const HEALTH = balance.health;
const CAUSES: readonly IllnessCause[] = ['dirtyWater', 'smoke', 'garbage', 'age', 'base'];

const round2 = (value: number): number => Math.round(value * 100) / 100;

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
  /** Ids of buildings a health building treats today. */
  covered: Set<string>;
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
  return { air, uncollected, covered: healthCovered(world), day };
}

/** What makes people ill, in the order the panel names them. */
export type IllnessCause = 'dirtyWater' | 'smoke' | 'garbage' | 'age' | 'base';

/** Each cause's own share of the people ill in a building, before treatment and the limit. */
export function illnessCauses(world: TerrainWorld, building: BuildingRecord, context: HealthContext): Record<IllnessCause, number> {
  const causes = { dirtyWater: 0, smoke: 0, garbage: 0, age: 0, base: 0 };
  if (world.meta.mode === 'sandbox' || building.state !== 'built' || building.residents + building.jobs <= 0) return causes;
  causes.base = HEALTH.baseShare;
  const x = (building.x0 + building.x1 + 1) / 2;
  const z = (building.z0 + building.z1 + 1) / 2;
  if (context.air) {
    const smog = sampleGrid(context.air, world, context.air.air, x, z) / pollutionData.air.smogThreshold;
    if (smog >= 1) causes.smoke = HEALTH.smogShare * Math.min(1.5, smog / 2);
    if (sampleGrid(context.air, world, context.air.water, x, z) > 0.5) causes.dirtyWater = HEALTH.dirtyWaterShare;
  }
  const ageYears = Math.max(0, (context.day - building.builtDay) / 365);
  causes.age = Math.min(HEALTH.ageShareCap, ageYears * HEALTH.ageSharePerYear);
  if (context.uncollected.has(building.id)) causes.garbage = HEALTH.garbageShare;
  // health.md §4: dirty water is an epidemic until it is cleaned, so all it adds on top is its own.
  if (causes.dirtyWater > 0) {
    const others = causes.smoke + causes.garbage + causes.age + causes.base;
    causes.dirtyWater = (others + causes.dirtyWater) * HEALTH.epidemic - others;
  }
  return causes;
}

/**
 * The share of a building's people that should be ill (0–`health.maxShare`): a small base, plus smog, dirty
 * water, the building's age and uncollected garbage. A covered building has half of it, before the limit
 * (owner, 2026-12-28). Sandbox has nobody ill.
 */
export function sickShareOf(world: TerrainWorld, building: BuildingRecord, context: HealthContext): number {
  const causes = illnessCauses(world, building, context);
  let share = causes.base + causes.smoke + causes.dirtyWater + causes.age + causes.garbage;
  if (world.meta.mode === 'tough') share *= HEALTH.modes.tough;
  if (context.covered.has(building.id)) share *= HEALTH.treatedShare;
  share *= decisionFactor(world, 'ill');
  return clamp(share, 0, HEALTH.maxShare);
}

/** How many people are ill in one building today (0 when it is unknown). */
export function sickInBuilding(world: TerrainWorld, buildingId: string): number {
  return findByBuilding(world.health, buildingId)?.sick ?? 0;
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
  const covered = context.covered;
  const before = new Map(world.health.map((record) => [record.buildingId, record]));
  const next: HealthRecord[] = [];

  for (const building of world.buildings) {
    if (building.state !== 'built') continue;
    // Residents only: a worker falls ill at home, not a second time at work (89).
    const people = building.residents;
    if (people <= 0) continue;
    const previous = before.get(building.id);
    // Kept as a part of a person, so half of a little still shows once a whole street is added up. Only
    // the totals are rounded.
    const target = people * sickShareOf(world, building, context);
    const step = people * HEALTH.moveSharePerDay * days;
    const current = previous?.sick ?? 0;
    const heal = covered.has(building.id) ? step * HEALTH.treatedRecovery : step;
    const sick = round2(target >= current ? Math.min(target, current + step) : Math.max(target, current - heal));

    let uncoveredDays = previous?.uncoveredDays ?? 0;
    // Somebody has to be ill, not a part of one: a healthy street without a clinic does not lose people.
    if (sick >= 0.5 && !covered.has(building.id)) uncoveredDays += days;
    else uncoveredDays = 0;

    if (uncoveredDays >= HEALTH.leaveAfterDays) {
      // health.md §20: untreated people leave — a tenth of them, at least one, and once.
      const leaving = Math.max(1, Math.round(building.residents * HEALTH.leaveShare));
      const gone = Math.min(building.residents, leaving);
      building.residents -= gone;
      world.population = Math.max(0, world.population - gone);
      uncoveredDays = 0;
      events.left.push(building);
      world.markCellsDirty(building.cells);
      world.touchBuildings();
    }

    // Re-read the people: someone may just have left.
    const stillSick = Math.min(sick, building.residents);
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
  /** People who live here. */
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
    const count = building.residents;
    people += count;
    if (count <= 0) continue;
    const ill = sickInBuilding(world, building.id);
    if (ill <= 0) continue;
    sick += ill;
    worst.push({ id: building.id, x: building.x0, z: building.z0, sick: ill });
  }
  worst.sort((a, b) => b.sick - a.sick);
  return { sick: Math.round(sick), people, share: people > 0 ? sick / people : 0, worst: worst.slice(0, 8) };
}

export interface HealthDetail {
  sick: number;
  /** The ill who live where a health building treats them. */
  treated: number;
  /** What makes most of them ill right now; null when nobody is ill. */
  cause: IllnessCause | null;
  /** The home where that cause does most, to show on the map. */
  at: { x: number; z: number } | null;
}

/** Who is treated and what makes people ill. It solves the cover again, so only an open panel asks for it. */
export function healthDetail(world: TerrainWorld, day: number): HealthDetail {
  const context = healthContext(world, day);
  const causes: Record<IllnessCause, number> = { dirtyWater: 0, smoke: 0, garbage: 0, age: 0, base: 0 };
  const worst = new Map<IllnessCause, { amount: number; x: number; z: number }>();
  let sick = 0;
  let treated = 0;
  for (const building of world.buildings) {
    if (building.residents <= 0) continue;
    const ill = sickInBuilding(world, building.id);
    sick += ill;
    if (context.covered.has(building.id)) treated += ill;
    const here = illnessCauses(world, building, context);
    for (const id of CAUSES) {
      const amount = here[id] * building.residents;
      causes[id] += amount;
      if (amount > (worst.get(id)?.amount ?? 0)) worst.set(id, { amount, x: building.x0, z: building.z0 });
    }
  }
  const total = Math.round(sick);
  const cause = total > 0 ? CAUSES.reduce((top, id) => (causes[id] > causes[top] ? id : top), CAUSES[0]) : null;
  const spot = cause ? worst.get(cause) : undefined;
  return { sick: total, treated: Math.round(treated), cause, at: spot ? { x: spot.x, z: spot.z } : null };
}

/** The approval charge for a city where `share` of the people are ill (approval.md §19). */
/** The illness in words, for the Services tab and the Health layer: how many, how many treated, and why. */
export function healthNotes(world: TerrainWorld, day: number): Sentence[] {
  // The screen asks four times a second while the tab is open, and the cover is not free to solve.
  const key = `${day}:${world.healthRevision}:${world.serviceRevision}:${world.population}`;
  if (notesKept?.world !== world || notesKept.key !== key) notesKept = { world, key, notes: notesOf(world, day) };
  return notesKept.notes;
}

let notesKept: { world: TerrainWorld; key: string; notes: Sentence[] } | null = null;

function notesOf(world: TerrainWorld, day: number): Sentence[] {
  const detail = healthDetail(world, day);
  if (!detail.cause) return [{ key: 'health.detail.none' }];
  return [{ key: 'health.detail.ill', vars: { n: detail.sick, treated: detail.treated } }, { key: `health.detail.cause.${detail.cause}` }];
}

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
      sick: Number.isFinite(sick) ? Math.max(0, round2(sick)) : 0,
      uncoveredDays: Number.isFinite(uncoveredDays) ? Math.max(0, Math.round(uncoveredDays)) : 0,
    });
  }
  world.health = records;
  world.touchHealth();
}
