import budgetConfig from '../data/budget.json';
import { adjustCreditRating } from './loans';
import type { TerrainWorld } from './world';
import type { WarningStage } from './budget';

/**
 * The failure ladder (Phase 5, piece P-5.8): what happens when the treasury goes into the red.
 *
 * The owner's decision of 2026-11-17 (`docs/DECISIONS.md`) is two warnings and then the game's
 * existing ending, which comes from approval and belongs to the modes — never from money.
 *
 * - **Warning 1** the first close that ends below zero: one feed line, and no new build can start.
 * - **Warning 2** after `budget.json → failure.secondWarningDays` (10) red closes in a row: a
 *   sterner line, approval down `secondWarningApproval` (−3) and the credit rating down
 *   `secondWarningCredit` (−1), once.
 * - **Recovery** the first close back at 0 or above clears both and lets building start again.
 *
 * Every number is in the data file. Nothing here moves the treasury, and nothing here is an undo
 * step: the stage is a state on the budget, like a tax rate.
 */

export const FAILURE = budgetConfig.failure;

/** What a day did to the ladder: the stage it is at, and the step it moved to today (else null). */
export interface WarningDay {
  stage: WarningStage;
  moved: WarningStage | null;
}

/** The numbers the budget panel's banner reads. */
export interface FailureReport {
  stage: WarningStage;
  /** Red closes in a row so far, and how many there must be for the second warning. */
  days: number;
  needDays: number;
  /** The approval points the second warning takes (a negative number). */
  approval: number;
  /** The credit steps the second warning takes. */
  credit: number;
}

/** True while the city is in the red and its buildings are blocked (a Sandbox city never is). */
export function inTheRed(world: TerrainWorld): boolean {
  return world.treasury !== null && world.economy.warning !== 'none';
}

/**
 * Why a spend is refused, or null when it may go ahead. This is the one place the ladder speaks:
 * while the city is in the red a new build gets `msg.money.inTheRed` instead of the usual
 * "not enough money", and a free action (`cost <= 0`, e.g. dragging over a road that is already
 * there) is never refused, so bulldozing, undo and the panel keep working.
 */
export function buildRefusal(world: TerrainWorld, money: number | null, cost: number): string | null {
  if (money === null || cost <= 0) return null;
  if (world.economy.warning !== 'none') return 'msg.money.inTheRed';
  return cost > money ? 'msg.money.notEnough' : null;
}

/**
 * Move the ladder one close. Called by `closeDay` after the loan payments, because a payment that
 * pushes the treasury under zero is exactly the red the ladder describes.
 *
 * `creditMoved` says the bank already lowered the rating today (a missed payment): city hall then
 * leaves the ladder alone rather than charge a second step for the same day.
 */
export function advanceWarning(world: TerrainWorld, treasury: number, creditMoved: boolean): WarningDay {
  const economy = world.economy;
  if (treasury >= 0) {
    const moved = economy.warning === 'none' ? null : 'none';
    economy.warning = 'none';
    economy.warningDays = 0;
    return { stage: 'none', moved };
  }
  economy.warningDays += 1;
  if (economy.warning === 'none') {
    economy.warning = 'first';
    return { stage: 'first', moved: 'first' };
  }
  if (economy.warning === 'first' && economy.warningDays >= FAILURE.secondWarningDays) {
    economy.warning = 'second';
    if (!creditMoved) adjustCreditRating(world, FAILURE.secondWarningCredit);
    return { stage: 'second', moved: 'second' };
  }
  return { stage: economy.warning, moved: null };
}

/** The panel's banner (P-5.8), from the same state the build check reads. */
export function failureReport(world: TerrainWorld): FailureReport {
  return {
    stage: world.economy.warning,
    days: world.economy.warningDays,
    needDays: FAILURE.secondWarningDays,
    approval: FAILURE.secondWarningApproval,
    credit: FAILURE.secondWarningCredit,
  };
}
