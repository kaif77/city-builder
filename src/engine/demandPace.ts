import balance from '../data/balance.json';
import budgetConfig from '../data/budget.json';
import type { Demand, DemandTypeId } from './buildings';
import { cityPollutionShare } from './approval';
import { demandFrom, populationReport } from './population';
import type { Sentence } from './lotReason';
import type { ModeId, TerrainWorld } from './world';

const TYPES: readonly DemandTypeId[] = ['homes', 'shops', 'industry', 'offices'];

/**
 * The bars walk to their new place instead of jumping (play-test 20k: 35, 65, 111). One open job used to
 * move Homes by 6 points, so a block filling up threw the bar from 100 to 21 within hours. The formula is
 * unchanged; the city only acts on it at `demand.pacePerHour` points a game hour, and never while paused.
 */
export function advanceDemand(world: TerrainWorld, mode: ModeId, hours: number): void {
  const goal = demandFrom(world, mode);
  const now = world.demandNow;
  if (!now || mode === 'sandbox') {
    world.demandNow = goal;
    return;
  }
  if (!(hours > 0)) return;
  const step = balance.demand.pacePerHour * hours;
  const walk = (type: DemandTypeId) => Math.round((now[type] + Math.max(-step, Math.min(step, goal[type] - now[type]))) * 10) / 10;
  world.demandNow = { homes: walk('homes'), shops: walk('shops'), industry: walk('industry'), offices: walk('offices') };
}

/** A saved set of bars, or null when it is missing or broken: the city then starts from the formula. */
export function demandFromSave(raw: unknown): Demand | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Partial<Demand>;
  if (TYPES.some((type) => !Number.isFinite(item[type]))) return null;
  const fit = (value = 0) => Math.min(balance.demand.max, Math.max(0, value));
  return { homes: fit(item.homes), shops: fit(item.shops), industry: fit(item.industry), offices: fit(item.offices) };
}

export interface DemandReason extends Sentence {
  up: boolean;
}

/** What pushes one bar up and what holds it down, from the same report the formula reads. */
export function demandReasons(world: TerrainWorld, type: DemandTypeId): DemandReason[] {
  const people = populationReport(world);
  const lines: DemandReason[] = [];
  const say = (up: boolean, id: string, vars?: Record<string, string | number>) => lines.push({ up, key: `demand.why.${type}.${id}`, vars });
  if (type === 'homes') {
    const newJobs = Math.max(0, people.jobs.open - people.unemployed);
    if (newJobs > 0) say(true, 'jobs', { n: newJobs });
    if (people.unemployed > 0) say(false, 'unemployed', { n: people.unemployed });
    const above = world.economy.taxRates.homes - budgetConfig.taxes.defaultRate;
    if (above > 0) say(false, 'tax', { rate: world.economy.taxRates.homes });
    if (cityPollutionShare(world) >= 0.05) say(false, 'smoke', { n: Math.round(cityPollutionShare(world) * 100) });
    if (newJobs === 0) say(false, 'noJobs');
  } else if (type === 'shops') {
    const jobs = people.slotsByType.shops;
    const each = jobs > 0 ? people.residents / jobs : 0;
    if (people.residents === 0) say(false, 'nobody');
    else if (jobs === 0) say(true, 'none');
    else say(each >= balance.demand.shops.fairPerJob, each >= balance.demand.shops.fairPerJob ? 'busy' : 'many', { n: Math.round(each * 10) / 10 });
  } else if (type === 'industry') {
    const low = people.unemployedByTier.none + people.unemployedByTier.primary;
    say(true, 'trade');
    if (low > 0) say(true, 'workers', { n: low });
    else say(false, 'noWorkers');
  } else {
    const high = people.unemployedByTier.high + people.unemployedByTier.university;
    if (!people.highSchoolCovered) say(false, 'noSchool');
    if (high > 0) say(true, 'graduates', { n: high });
    else say(false, 'noGraduates');
  }
  return lines;
}
