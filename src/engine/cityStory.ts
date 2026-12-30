import living from '../data/livingMap.json';
import { APPROVAL, APPROVAL_REASONS, type ApprovalReasonId, type ApprovalReport } from './approval';
import type { BudgetOverview, DayRecord } from './budget';
import type { UtilityMeter } from './supplyInfo';

/**
 * The words and shares behind the four rings and the story panel (hud-toolbar.md, Living Map). Nothing
 * here decides a rule: every number comes from the budget, the approval report, the meters and the saved
 * days, so a ring can never say something the full panels do not.
 */

export const STORY = living.story;
export type StoryTab = 'money' | 'mood' | 'supplies' | 'people';
export const STORY_TABS: readonly StoryTab[] = ['money', 'mood', 'supplies', 'people'];

const share = (value: number) => Math.min(100, Math.max(0, value));

export interface MoneyShare {
  moneyIn: number;
  moneyOut: number;
  /** Percent of the income that is spent; null when nothing comes in, because there is no share to give. */
  spent: number | null;
}

/** One day's money, with trade on the side it really falls on. */
export function moneyShare(budget: Pick<BudgetOverview, 'income' | 'tourism' | 'grant' | 'expenses' | 'trade'>): MoneyShare {
  const moneyIn = budget.income.total + budget.tourism + budget.grant + Math.max(0, budget.trade);
  const moneyOut = budget.expenses.total + Math.max(0, -budget.trade);
  return { moneyIn, moneyOut, spent: moneyIn > 0 ? Math.round((moneyOut / moneyIn) * 100) : null };
}

export interface MoneyState {
  /** Coins the city gains or loses a day, whole; loans and trade included. */
  net: number;
  debt: boolean;
  /** Days until the money is gone, said only when that is near enough to matter. */
  lasts: number | null;
  /** Something is wrong. A new city spends a little before anyone lives there, and that alone is not. */
  bad: boolean;
}

/** The one place that decides whether money is a worry, for the money button and its page. Null money is Sandbox. */
export function moneyState(treasury: number | null, population: number, budget: Pick<BudgetOverview, 'net' | 'daysLeft'>): MoneyState {
  const net = Math.round(budget.net);
  if (treasury === null) return { net, debt: false, lasts: null, bad: false };
  const debt = treasury < 0;
  const lasts = !debt && net < 0 && budget.daysLeft !== null && budget.daysLeft <= STORY.daysAheadMost ? budget.daysLeft : null;
  return { net, debt, lasts, bad: debt || lasts !== null || (net < 0 && population > 0) };
}

/** The biggest bill of the day, which is where a loss is looked at first. */
export function biggestBill(budget: Pick<BudgetOverview, 'expenses' | 'trade'>): { id: string; amount: number } | null {
  const bills = Object.entries({ ...budget.expenses, trade: Math.max(0, -budget.trade) })
    .filter(([id]) => id !== 'total')
    .map(([id, amount]) => ({ id, amount }));
  const top = bills.reduce((best, bill) => (bill.amount > best.amount ? bill : best));
  return top.amount > 0 ? top : null;
}

/** The meter the ring speaks for: one that is short before one that is nearly full, then the fullest. */
export function worstMeter(meters: readonly UtilityMeter[]): UtilityMeter | null {
  const rank = { short: 3, near: 2, ok: 1, idle: 0 };
  return meters.reduce<UtilityMeter | null>(
    (worst, meter) => (!worst || rank[meter.state] > rank[worst.state] || (meter.state === worst.state && meter.percent > worst.percent) ? meter : worst),
    null,
  );
}

export interface SupplyShare {
  fine: number;
  worst: UtilityMeter | null;
  bad: boolean;
  /** Nothing is built and nothing is asked for yet. */
  empty: boolean;
  percent: number;
}

export function supplyShare(meters: readonly UtilityMeter[]): SupplyShare {
  const worst = worstMeter(meters);
  const bad = meters.filter((meter) => meter.state === 'near' || meter.state === 'short').length;
  return { fine: meters.length - bad, worst, bad: bad > 0, empty: meters.every((meter) => meter.state === 'idle'), percent: share(worst?.percent ?? 0) };
}

/** People gained a day over the last days, or null when too few days are saved to say. */
export function growthPerDay(history: readonly DayRecord[], days = STORY.growthDays): number | null {
  const known = history.filter((record) => typeof record.population === 'number').slice(-days - 1);
  if (known.length < 3) return null;
  const first = known[0];
  const last = known[known.length - 1];
  return last.day > first.day ? ((last.population ?? 0) - (first.population ?? 0)) / (last.day - first.day) : null;
}

/**
 * Days until a supply is full if the city keeps growing as it did last week. An estimate and shown as one:
 * null when the city does not grow, the days are too few, or it is too far away to be worth saying.
 */
export function daysUntilFull(meter: UtilityMeter, population: number, history: readonly DayRecord[]): number | null {
  const growth = growthPerDay(history);
  if (growth === null || growth <= 0 || population <= 0 || meter.used <= 0 || meter.used >= meter.made) return null;
  const days = Math.ceil((meter.made - meter.used) / ((meter.used / population) * growth));
  return days <= STORY.daysAheadMost ? days : null;
}

export interface MoodBar {
  id: ApprovalReasonId | 'other';
  points: number;
}

/** What moves the mood, worst first and best last. Small ones that do not fit are added up in `other`. */
export function moodBars(report: ApprovalReport, most = STORY.reasonsShown): MoodBar[] {
  if (report.approval === null) return [];
  const all = APPROVAL_REASONS.map((id) => ({ id, points: Math.round(report.reasons[id] * 10) / 10 })).filter((bar) => bar.points !== 0);
  const kept = [...all].sort((a, b) => Math.abs(b.points) - Math.abs(a.points)).slice(0, most);
  const other = Math.round(report.approval - APPROVAL.base - kept.reduce((sum, bar) => sum + bar.points, 0));
  const bars: MoodBar[] = [...kept].sort((a, b) => a.points - b.points);
  return other === 0 ? bars : [...bars, { id: 'other', points: other }];
}

/** Where one value stands in a drawing `size` high that runs from `low` to `high`. */
export function chartY(value: number, low: number, high: number, size: number): number {
  return high <= low ? size : size - ((value - low) / (high - low)) * size;
}

export type MoodFace = 'mood' | 'moodUp' | 'moodDown';

/** The face on the mood ring. Nobody living here yet is a plain face, not a sad one. */
export function moodFace(mood: number | null): MoodFace {
  if (mood === null) return 'mood';
  if (mood < STORY.moodBadUnder) return 'moodDown';
  return mood < STORY.moodGoodFrom ? 'mood' : 'moodUp';
}
