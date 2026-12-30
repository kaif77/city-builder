import balance from '../data/balance.json';
import { budgetForecast } from './budget';
import { crimeReport } from './crime';
import { healthReport } from './health';
import { populationReport } from './population';
import { cityCommuteMinutes } from './traffic';
import { solveUtilities } from './utilities';
import type { Verbosity } from './feed';
import type { TerrainWorld } from './world';

/**
 * The five advisors (`city-info-feed.md` §2 and §19) — Phase 8.
 *
 * Each advisor owns one domain, reads the engine's own number for it, and says one sentence in a
 * mood. Nothing here is stored and nothing here affects the simulation: the advisors only explain
 * what the city already knows.
 *
 * The five are the owner's 2026-11-18 choice: **money, safety, health & schools, transport,
 * utilities** — five, not four.
 *
 * A mood is calm below the first line and angry above the second; the lines are data in
 * `balance.json → advisors`, so they can be tuned after playing.
 */

export const ADVISORS = balance.advisors;

export type AdvisorId = 'money' | 'safety' | 'health' | 'transport' | 'utilities';
export const ADVISOR_IDS: readonly AdvisorId[] = ['money', 'safety', 'health', 'transport', 'utilities'];

/** The persona who speaks for each domain (`personas.json`). */
export const ADVISOR_PERSONAS: Record<AdvisorId, string> = {
  money: 'advisor_money',
  safety: 'advisor_safety',
  health: 'advisor_health',
  transport: 'advisor_transport',
  utilities: 'advisor_utilities',
};

export type AdvisorMood = 'calm' | 'worried' | 'angry';
export const ADVISOR_MOODS: readonly AdvisorMood[] = ['calm', 'worried', 'angry'];

export interface AdvisorReport {
  id: AdvisorId;
  personaId: string;
  mood: AdvisorMood;
  /** The locale key of the one-line comment: `advisor.<id>.<mood>`. */
  lineKey: string;
  /** The numbers the line needs; they are live engine numbers, never invented. */
  vars: Record<string, string | number>;
  /** The number the mood was read from, for the panel's own row. */
  value: number;
  unit: 'money' | 'points' | 'percent' | 'minutes' | 'places';
}

/** Calm below `worriedAbove`, angry above `angryAbove`, worried in between. */
export function advisorMood(value: number, worriedAbove: number, angryAbove: number): AdvisorMood {
  if (value > angryAbove) return 'angry';
  if (value > worriedAbove) return 'worried';
  return 'calm';
}

function report(id: AdvisorId, mood: AdvisorMood, vars: Record<string, string | number>, value: number, unit: AdvisorReport['unit']): AdvisorReport {
  return { id, personaId: ADVISOR_PERSONAS[id], mood, lineKey: `advisor.${id}.${mood}`, vars, value, unit };
}

/** All five advisors, in the spec's order. Reads each domain's own engine once. */
export function advisorReports(world: TerrainWorld): AdvisorReport[] {
  const reports: AdvisorReport[] = [];

  // Money: the day's own forecast, and where the treasury stands.
  const forecast = budgetForecast(world);
  const treasury = world.treasury;
  let moneyMood: AdvisorMood = 'calm';
  if (treasury !== null && treasury < ADVISORS.money.angryTreasuryBelow) moneyMood = 'angry';
  else if (forecast.net < ADVISORS.money.worriedBelow) moneyMood = 'worried';
  const money = report('money', moneyMood, { amount: forecast.net }, forecast.net, 'money');
  // Before the first resident there is nothing to tax, so a loss is no news and no slider helps (play-test 2).
  if (world.population === 0 && moneyMood === 'worried') {
    money.mood = 'calm';
    money.lineKey = 'advisor.money.starting';
  }
  reports.push(money);

  // Safety: the people-weighted crime average, read from the same grid approval charges for.
  const crime = crimeReport(world);
  reports.push(
    report(
      'safety',
      advisorMood(crime.average, ADVISORS.safety.worriedAbove, ADVISORS.safety.angryAbove),
      { n: Math.round(crime.average) },
      Math.round(crime.average),
      'points',
    ),
  );

  // Health & schools: the sick share the illness model already keeps.
  const health = healthReport(world);
  const sickPercent = Math.round(health.share * 1000) / 10;
  reports.push(
    report(
      'health',
      advisorMood(health.share, ADVISORS.health.worriedAbove, ADVISORS.health.angryAbove),
      { percent: sickPercent },
      sickPercent,
      'percent',
    ),
  );

  // Transport: the average drive to work, in minutes of street.
  const people = populationReport(world);
  const minutes = people.employed > 0 ? cityCommuteMinutes(world) : 0;
  reports.push(
    report(
      'transport',
      advisorMood(minutes, ADVISORS.transport.worriedAbove, ADVISORS.transport.angryAbove),
      { minutes },
      minutes,
      'minutes',
    ),
  );

  // Utilities: how many places are missing power, water or sewage right now.
  const utilities = solveUtilities(world);
  const missing = utilities.missing.total;
  reports.push(
    report(
      'utilities',
      advisorMood(missing, ADVISORS.utilities.worriedAbove, ADVISORS.utilities.angryAbove),
      { n: missing },
      missing,
      'places',
    ),
  );

  return reports;
}

/** The advisors whose mood is worse than calm — the number the left rail's badge shows. */
export function worriedAdvisors(world: TerrainWorld): number {
  return advisorReports(world).filter((entry) => entry.mood !== 'calm').length;
}

/**
 * What the panel shows at a verbosity. Quiet keeps only the advisors with something wrong to say
 * (an angry one), To the point and Chatty show all five.
 */
export function visibleAdvisors(world: TerrainWorld, verbosity: Verbosity): AdvisorReport[] {
  const reports = advisorReports(world);
  if (verbosity === 'quiet') return reports.filter((entry) => entry.mood === 'angry');
  return reports;
}
