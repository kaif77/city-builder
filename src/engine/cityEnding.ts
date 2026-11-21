import budgetConfig from '../data/budget.json';
import modesData from '../data/modes.json';
import { approvalOf } from './approval';
import type { ModeId, TerrainWorld, WorldEnding } from './world';

/**
 * The city's failure ladder's last step (game-modes.md §19, owner answer 16a): approval below the
 * mode's floor on the last day of a month, for twelve months in a row in Classic or six in Tough,
 * and the city is taken over. Sandbox never fails and a scenario has its own endings, so neither
 * mode can end this way.
 */

export interface ModeFailureRule {
  failureMonths: number | null;
  failureApproval?: number | null;
}

export function failureRule(mode: ModeId): ModeFailureRule {
  return (modesData as unknown as Record<string, ModeFailureRule>)[mode] ?? { failureMonths: null };
}

export function isMonthEnd(day: number, daysPerMonth = budgetConfig.history.daysPerMonth): boolean {
  if (!Number.isFinite(day) || day < 1) return false;
  return Math.floor(day) % daysPerMonth === 0;
}

/**
 * Run once when a day closes. Returns the ending when this day's reading takes the city, and
 * otherwise only keeps the counter, which lives on the world so a reload carries it.
 *
 * `approval` is the reading the close already worked out; a test passes one, the game lets the
 * city answer for itself.
 */
export function checkCityEnding(
  world: TerrainWorld,
  closedDay: number,
  approval: number | null = approvalOf(world),
): WorldEnding | null {
  if (world.ending) return world.ending;
  const rule = failureRule(world.meta.mode);
  const months = rule.failureMonths;
  if (!months || months <= 0) return null;
  const floor = rule.failureApproval ?? 35;

  // The reading is taken on the month's last day, never mid-month.
  if (!isMonthEnd(closedDay)) return null;
  if (approval === null) return null;
  world.lowApprovalMonths = approval < floor ? world.lowApprovalMonths + 1 : 0;
  if (world.lowApprovalMonths < months) return null;

  const ending: WorldEnding = { kind: 'takeover', day: closedDay, months: world.lowApprovalMonths };
  world.ending = ending;
  return ending;
}

/** The month the failing run started in, for the takeover screen's sentence. */
export function failedSinceDay(ending: WorldEnding, daysPerMonth = budgetConfig.history.daysPerMonth): number {
  return ending.day - (ending.months - 1) * daysPerMonth;
}

/** How many more low months a city may have before it is taken over, or null when it cannot fail. */
export function monthsLeft(world: TerrainWorld): number | null {
  if (world.ending) return 0;
  const months = failureRule(world.meta.mode).failureMonths;
  if (!months) return null;
  return Math.max(0, months - world.lowApprovalMonths);
}
