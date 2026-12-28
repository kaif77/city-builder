import data from '../data/growingCare.json';
import type { BuildingRecord } from './buildings';
import type { Sentence } from './lotReason';
import type { TerrainWorld } from './world';

/**
 * Growing cities need more care (`docs/specs/growing-care.md`): higher buildings catch fire more easily and
 * make a little more rubbish. Nothing begins below 1,000 residents, every rule is announced days before it
 * is real, and they begin one after the other.
 */
export const CARE = data;

/** One more day as a city of this size. Days never run back, so a city that shrinks is not warned twice. */
export function advanceCare(world: TerrainWorld, days = 1): void {
  if (world.meta.mode === 'sandbox' || world.population < CARE.fromResidents || !(days > 0)) return;
  const before = world.careDays;
  world.careDays = Math.min(CARE.rubbish.startsOnDay, before + days);
  if (before < CARE.rubbish.startsOnDay && world.careDays >= CARE.rubbish.startsOnDay) world.touchUtilities();
}

const byLevel = (list: number[], building: BuildingRecord) => list[Math.min(list.length, Math.max(1, building.level ?? 1)) - 1];
const running = (world: TerrainWorld, startsOnDay: number) =>
  world.meta.mode !== 'sandbox' && world.population >= CARE.fromResidents && world.careDays >= startsOnDay;

export const fireCareRuns = (world: TerrainWorld) => running(world, CARE.fire.startsOnDay);
export const rubbishCareRuns = (world: TerrainWorld) => running(world, CARE.rubbish.startsOnDay);

/** How much more easily a building of this level catches fire. */
export const levelFireRisk = (world: TerrainWorld, building: BuildingRecord): number => (fireCareRuns(world) ? byLevel(CARE.fire.levelRisk, building) : 1);

/** How much more rubbish each person in a building of this level makes. */
export const levelRubbish = (world: TerrainWorld, building: BuildingRecord): number => (rubbishCareRuns(world) ? byLevel(CARE.rubbish.levelFactor, building) : 1);

/** What it will be once the rule is real: for the warning that comes before it. */
export const plannedRubbish = (building: BuildingRecord): number => byLevel(CARE.rubbish.levelFactor, building);

/** What a building's own card says about its fire risk; nothing while the rule does not count here. */
export function fireNotes(world: TerrainWorld, building: BuildingRecord, near: boolean): Sentence[] {
  if (building.state !== 'built' || !fireCareRuns(world)) return [];
  const more = Math.round((byLevel(CARE.fire.levelRisk, building) - 1) * 100);
  const notes: Sentence[] = more > 0 ? [{ key: 'care.fire.level', vars: { level: building.level ?? 1, percent: more } }] : [];
  return [...notes, { key: near ? 'care.fire.near' : 'care.fire.far', vars: { km: CARE.fire.nearMeters / 1000 } }];
}

/** `careDays` from a save; a save without it starts counting from today. */
export function applySavedCare(world: TerrainWorld, raw: unknown): void {
  const days = Number(raw);
  world.careDays = Number.isFinite(days) ? Math.min(CARE.rubbish.startsOnDay, Math.max(0, Math.floor(days))) : 0;
}
