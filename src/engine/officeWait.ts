import balance from '../data/balance.json';
import { EDUCATION_LEVELS, educationCoverage, schoolsOfLevel, termDaysOf } from './education';
import { populationReport } from './population';
import { cityCoverage, serviceCard } from './services';
import type { TerrainWorld } from './world';

/** The high school's place in the ladder of school levels. */
const HIGH = EDUCATION_LEVELS.findIndex((level) => level.id === 'high');

/**
 * What the big office demand is still waiting for (play-test findings 51, 82 and 123). "Offices wait for a
 * high school" was no help to a player who had one: pupils climb kindergarten, primary, high school, and
 * each step takes a term, so the honest answer is either the school that is missing or the days left.
 */
export type OfficeWait =
  | { kind: 'ready' }
  /** No finished school of this level. */
  | { kind: 'needSchool'; schoolKey: string }
  /** There is one, but no pupil who needs it can reach a place: it is closed, full or too far. */
  | { kind: 'outOfReach'; schoolKey: string }
  | { kind: 'days'; days: number }
  /** Nobody lives here yet. */
  | { kind: 'noPupils' };

export function officeWait(world: TerrainWorld): OfficeWait {
  if (populationReport(world).highSchoolCovered) return { kind: 'ready' };
  const nameOf = (level: number): string => serviceCard(EDUCATION_LEVELS[level].cardId)!.nameKey;
  for (let level = 0; level <= HIGH; level += 1) {
    if (!schoolsOfLevel(world, level).some((record) => record.daysLeft <= 0)) {
      return { kind: 'needSchool', schoolKey: nameOf(level) };
    }
  }
  const coverage = educationCoverage(world);
  const working = cityCoverage(world).byBuilding;
  const open = (level: number) => schoolsOfLevel(world, level).some((record) => working[record.id]?.state === 'operating');
  let best = Infinity;
  /** The highest level where pupils stand still: the one to fix for the first pupils to move again. */
  let stuck = -1;
  for (const record of world.education) {
    const speed = coverage.library.has(record.buildingId) ? balance.education.library.speed : 1;
    for (let level = 0; level <= HIGH; level += 1) {
      if ((record.at[level] ?? 0) <= 0) continue;
      if (level === HIGH || !coverage.served[level].has(record.buildingId)) {
        stuck = Math.max(stuck, level);
        continue;
      }
      let days = Math.max(0, termDaysOf(level, world.meta.mode) - record.progress[level]) / speed;
      for (let next = level + 1; next < HIGH; next += 1) days += termDaysOf(next, world.meta.mode) / speed;
      const closed = [...Array(HIGH - level).keys()].map((step) => level + 1 + step).find((next) => !open(next));
      if (closed !== undefined) stuck = Math.max(stuck, closed);
      else best = Math.min(best, days);
    }
  }
  if (best < Infinity) return { kind: 'days', days: Math.max(1, Math.ceil(best)) };
  return stuck >= 0 ? { kind: 'outOfReach', schoolKey: nameOf(stuck) } : { kind: 'noPupils' };
}
