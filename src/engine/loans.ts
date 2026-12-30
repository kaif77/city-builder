import loansConfig from '../data/loans.json';
import type { Command } from './commands';
import type { ModeId, TerrainWorld } from './world';
import { loansBlocked } from './scenarioRules';

/**
 * Loans and the credit rating (Phase 5, piece P-5.5).
 *
 * The rules are `docs/specs/loans-credit.md`; every number is in `src/data/loans.json`. The shape of
 * a loan is the spec's own (§10): three sizes plus a city bond, up to three at once, a flat interest
 * rate on the whole amount, an automatic daily payment of what is left divided by the days left, and
 * an early payoff with a fee.
 *
 * How the money works out. Taking a loan puts the whole amount in the treasury at once and posts the
 * total owed — amount plus the flat interest — as `remaining`. Every daily close pays
 * `remaining / daysLeft`, so the last payment is exactly what is still owed and the loan clears
 * itself. Paying off early costs the principal still owed plus the 2 % fee, so the interest you have
 * not been charged yet is what you save.
 *
 * The rating is a friendlier, slower ladder than a real bank: thirty days of on-time payments raise
 * it one step, a day that ends in the red lowers it one step, and debt worth more than three years of
 * tax income lowers it one step. It never moves twice in one day (a missed payment and heavy debt at
 * once count once), so a bad week cannot empty the ladder in a single close.
 *
 * Money only ever moves through `world.treasury`, and a Sandbox city (`treasury === null`) has no
 * loans at all: the panel hides the tab and every rule here refuses.
 */

export const LOANS = loansConfig;

export type CreditRating = 'AAA' | 'AA' | 'A' | 'B' | 'C' | 'D';

/** The ladder, worst first, from the data file. */
export const RATING_STEPS: readonly CreditRating[] = loansConfig.rating.steps as CreditRating[];

export interface LoanSize {
  id: string;
  nameKey: string;
  amount: number;
  interestPct: number;
  termDays: number;
  /** Residents needed before the bank offers it (0 = from the start). */
  unlockResidents: number;
  /** True for the city bond, which the panel lists apart from the three loans. */
  bond: boolean;
}

export const LOAN_SIZES = loansConfig.sizes as LoanSize[];

/** One active loan, exactly as it is saved (loans-credit §10). */
export interface LoanRecord {
  id: string;
  sizeId: string;
  /** The amount the bank handed over. */
  principal: number;
  /** The rate actually charged: the size's rate moved by the rating at the time. */
  interestPct: number;
  termDays: number;
  /** Everything still owed — principal plus the interest not yet paid. */
  remaining: number;
  daysLeft: number;
  takenDay: number;
  /** Interest already paid, for the panel. */
  interestPaid: number;
}

export interface CreditState {
  rating: CreditRating;
  /** Days in a row with every payment made and the treasury out of the red. */
  onTimeDays: number;
  /** Missed payments in a row (loans-credit §2). */
  missed: number;
  /** Money the bank had to wait for; cleared on the first close that ends in the black. */
  arrears: number;
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

export function defaultCredit(): CreditState {
  return { rating: loansConfig.rating.start as CreditRating, onTimeDays: 0, missed: 0, arrears: 0 };
}

export function loanSize(id: string): LoanSize | undefined {
  return LOAN_SIZES.find((size) => size.id === id);
}

/** One step along the ladder; the ends hold. */
export function ratingStep(rating: CreditRating, direction: 1 | -1): CreditRating {
  const index = RATING_STEPS.indexOf(rating);
  if (index < 0) return loansConfig.rating.start as CreditRating;
  const next = Math.min(RATING_STEPS.length - 1, Math.max(0, index + direction));
  return RATING_STEPS[next];
}

/**
 * Move the credit rating by whole steps, clamped at both ends of the ladder. Used by the failure
 * ladder's second warning (P-5.8); the bank's own daily rule keeps its own counters.
 */
export function adjustCreditRating(world: TerrainWorld, steps: number): CreditRating {
  const credit = world.economy.credit;
  let rating = credit.rating;
  const direction: 1 | -1 = steps >= 0 ? 1 : -1;
  for (let step = 0; step < Math.abs(steps); step += 1) rating = ratingStep(rating, direction);
  credit.rating = rating;
  return credit.rating;
}

/** What the bank charges for one product at this rating in this mode (loans-credit §9 and §19). */
export function interestFor(size: LoanSize, rating: CreditRating, mode: ModeId): number {
  const adjust = loansConfig.rating.interestAdjust[rating] ?? 0;
  const tough = mode === 'tough' ? loansConfig.modes.toughInterestAdd : 0;
  return Math.max(0, size.interestPct + adjust + tough);
}

/** The whole amount owed over the term: the loan plus its flat interest. */
export function totalOf(amount: number, interestPct: number): number {
  return round2(amount * (1 + interestPct / 100));
}

/** Today's payment: what is left divided by the days left, so the last day clears the loan. */
export function paymentOf(loan: LoanRecord): number {
  if (loan.daysLeft <= 0 || loan.remaining <= 0) return 0;
  return round2(loan.remaining / loan.daysLeft);
}

/** Interest not charged yet, spread evenly over the term. */
export function interestLeftOf(loan: LoanRecord): number {
  if (loan.termDays <= 0) return 0;
  const interestTotal = round2(loan.principal * (loan.interestPct / 100));
  const share = loan.daysLeft / loan.termDays;
  return round2(interestTotal * Math.min(1, Math.max(0, share)));
}

/** The principal still owed: everything left, minus the interest the bank has not charged yet. */
export function principalLeftOf(loan: LoanRecord): number {
  return round2(Math.max(0, loan.remaining - interestLeftOf(loan)));
}

export interface PayoffQuote {
  /** What leaving today costs: the principal left plus the early-payoff fee. */
  amount: number;
  /** The interest the player does not pay by settling now. */
  saved: number;
}

export function payoffQuote(loan: LoanRecord): PayoffQuote {
  const principal = principalLeftOf(loan);
  const amount = round2(principal * (1 + loansConfig.earlyPayoffFeePct / 100));
  return { amount, saved: interestLeftOf(loan) };
}

export function loanCount(world: TerrainWorld): number {
  return world.economy.loans.length;
}

/** Everything owed today, interest included. */
export function totalDebt(world: TerrainWorld): number {
  let debt = 0;
  for (const loan of world.economy.loans) debt += loan.remaining;
  return round2(debt);
}

/** The city's income a day, averaged over the last closed days, so one lucky day buys no bigger bond. */
export function averageIncome(world: TerrainWorld): number {
  const days = world.economy.history.slice(-loansConfig.bondRules.averageDays);
  return days.length === 0 ? 0 : days.reduce((sum, day) => sum + Math.max(0, day.income), 0) / days.length;
}

/** What the bank lends for one product: a fixed sum, or for the City bond some days of the city's income. */
export function amountOf(world: TerrainWorld, size: LoanSize): number {
  if (!size.bond) return size.amount;
  const { incomeDays, roundTo } = loansConfig.bondRules;
  return Math.min(size.amount, Math.floor((averageIncome(world) * incomeDays) / roundTo) * roundTo);
}

export interface LoanPlan {
  allowed: boolean;
  reasonKey?: string;
  reasonVars?: Record<string, string | number>;
  sizeId: string;
  amount: number;
  interestPct: number;
  termDays: number;
  total: number;
  daily: number;
}

/**
 * Can the bank sell this product right now? The order of the refusals is the spec's §3 table: the
 * count of loans first, then the rating, then the population the product needs.
 */
export function planLoan(world: TerrainWorld, sizeId: string): LoanPlan {
  const size = loanSize(sizeId);
  const base: LoanPlan = {
    allowed: false,
    sizeId,
    amount: size ? amountOf(world, size) : 0,
    interestPct: size ? interestFor(size, world.economy.credit.rating, world.meta.mode) : 0,
    termDays: size?.termDays ?? 0,
    total: 0,
    daily: 0,
  };
  if (!size) return { ...base, reasonKey: 'msg.loans.unknown' };
  const total = totalOf(base.amount, base.interestPct);
  const plan: LoanPlan = { ...base, total, daily: round2(total / size.termDays) };
  // Sandbox never lends: its money is not a number (game-modes.md).
  if (world.treasury === null) return { ...plan, reasonKey: 'msg.loans.sandbox' };
  // A challenge may close the bank entirely (Phase 12, the `noLoans` rule).
  if (loansBlocked(world)) return { ...plan, reasonKey: 'msg.scenario.locked' };
  if (world.economy.loans.length >= loansConfig.maxActive) {
    return { ...plan, reasonKey: 'msg.loans.max', reasonVars: { n: loansConfig.maxActive } };
  }
  const allowed = (loansConfig.rating.allowed as Record<string, string[]>)[world.economy.credit.rating] ?? [];
  if (!allowed.includes(size.id)) return { ...plan, reasonKey: 'msg.loans.rating' };
  if (world.population < size.unlockResidents) {
    return { ...plan, reasonKey: 'msg.lock.population', reasonVars: { n: size.unlockResidents } };
  }
  if (size.bond) {
    const { maxOpen, incomeDays } = loansConfig.bondRules;
    if (world.economy.loans.filter((loan) => loan.sizeId === size.id).length >= maxOpen) {
      return { ...plan, reasonKey: 'msg.loans.oneBond' };
    }
    if (plan.amount <= 0) return { ...plan, reasonKey: 'msg.loans.noIncome', reasonVars: { days: incomeDays } };
  }
  return { ...plan, allowed: true };
}

let loanCounter = 0;

function nextLoanId(world: TerrainWorld): string {
  let id = `loan-${loanCounter + 1}`;
  loanCounter += 1;
  while (world.economy.loans.some((loan) => loan.id === id)) {
    loanCounter += 1;
    id = `loan-${loanCounter + 1}`;
  }
  return id;
}

/**
 * Taking a loan is one undo step (loans-credit §11). It can be taken back while the same hour is
 * undisturbed: once anything has been paid for since, the money is in the city and undo refuses with
 * `msg.undo.blockedByLater`.
 */
export function takeLoanCommand(world: TerrainWorld, plan: LoanPlan, day: number): Command {
  const loan: LoanRecord = {
    id: nextLoanId(world),
    sizeId: plan.sizeId,
    principal: plan.amount,
    interestPct: plan.interestPct,
    termDays: plan.termDays,
    remaining: plan.total,
    daysLeft: plan.termDays,
    takenDay: day,
    interestPaid: 0,
  };
  const treasuryAfter = round2((world.treasury ?? 0) + plan.amount);
  return {
    labelKey: 'cmd.loan',
    moneyDelta: plan.amount,
    do: () => {
      // Redo after an undo brings the same loan back, never a second one.
      if (!world.economy.loans.some((entry) => entry.id === loan.id)) world.economy.loans.push({ ...loan });
      if (world.treasury !== null) world.treasury = round2(world.treasury + plan.amount);
    },
    undo: () => {
      const index = world.economy.loans.findIndex((entry) => entry.id === loan.id);
      if (index >= 0) world.economy.loans.splice(index, 1);
      if (world.treasury !== null) world.treasury = round2(world.treasury - plan.amount);
    },
    canUndo: () =>
      world.economy.loans.some((entry) => entry.id === loan.id) &&
      world.treasury !== null &&
      world.treasury >= treasuryAfter
        ? { ok: true }
        : { ok: false, reasonKey: 'msg.undo.blockedByLater' },
  };
}

export interface PayoffResult {
  ok: boolean;
  reasonKey?: string;
  reasonVars?: Record<string, string | number>;
  amount?: number;
  saved?: number;
}

/** Pay a loan off today: the principal left plus the fee, and the interest left is what you save. */
export function payOffLoan(world: TerrainWorld, loanId: string): PayoffResult {
  if (world.treasury === null) return { ok: false, reasonKey: 'msg.loans.sandbox' };
  const loan = world.economy.loans.find((entry) => entry.id === loanId);
  if (!loan) return { ok: false, reasonKey: 'msg.loans.unknown' };
  const quote = payoffQuote(loan);
  if (world.treasury < quote.amount) {
    return { ok: false, reasonKey: 'msg.loans.short', reasonVars: { amount: round2(quote.amount - world.treasury) } };
  }
  world.treasury = round2(world.treasury - quote.amount);
  world.economy.loans = world.economy.loans.filter((entry) => entry.id !== loanId);
  return { ok: true, amount: quote.amount, saved: quote.saved };
}

export interface LoanDay {
  /** What the bank took at the close. */
  paid: number;
  /** 1 when the day ended in the red with a loan open, else 0 (loans-credit §4). */
  missed: number;
  /** Ids of the loans whose last payment landed today. */
  repaid: string[];
  ratingBefore: CreditRating;
  ratingAfter: CreditRating;
  arrears: number;
}

/**
 * The bank's part of the midnight close (loans-credit §2, §4 and §20): take every payment, clear the
 * loans that reach their last day, then move the rating. Returns null in Sandbox, and on a day with
 * no loans at all so a young city's close costs nothing.
 *
 * A missed payment is the whole loan payment that pushed the treasury below zero: the money is taken
 * anyway (that is the ladder's problem, not the bank's), the miss counter goes up and the rating down.
 */
export function closeLoans(world: TerrainWorld, dailyIncome: number): LoanDay | null {
  if (world.treasury === null) return null;
  const economy = world.economy;
  const credit = economy.credit;
  const ratingBefore = credit.rating;
  const hadLoans = economy.loans.length > 0;
  if (!hadLoans) return null;

  let treasury = world.treasury;
  let paid = 0;
  const repaid: string[] = [];

  for (const loan of economy.loans) {
    const payment = paymentOf(loan);
    if (payment <= 0) continue;
    treasury = round2(treasury - payment);
    paid = round2(paid + payment);
    // The interest part of a flat-rate loan is the same share of every payment.
    const interestShare = loan.interestPct / (100 + loan.interestPct);
    loan.interestPaid = round2(loan.interestPaid + payment * interestShare);
    loan.remaining = round2(Math.max(0, loan.remaining - payment));
    loan.daysLeft = Math.max(0, loan.daysLeft - 1);
    if (loan.daysLeft === 0 || loan.remaining <= 0) {
      loan.remaining = 0;
      loan.daysLeft = 0;
      repaid.push(loan.id);
    }
  }

  economy.loans = economy.loans.filter((loan) => loan.daysLeft > 0 && loan.remaining > 0);
  world.treasury = treasury;

  const inTheRed = treasury < 0;
  const missed = inTheRed ? 1 : 0;
  if (inTheRed) {
    credit.missed += 1;
    credit.onTimeDays = 0;
    credit.arrears = round2(credit.arrears + Math.abs(treasury));
    credit.rating = ratingStep(credit.rating, -1);
  } else {
    credit.missed = 0;
    credit.arrears = 0;
    credit.onTimeDays += 1;
    if (credit.onTimeDays >= loansConfig.rating.onTimeDaysToRise) {
      credit.rating = ratingStep(credit.rating, 1);
      credit.onTimeDays = 0;
    } else if (dailyIncome > 0) {
      // Debt worth more than three years of income makes the bank nervous (loans-credit §2).
      const limit = dailyIncome * 365 * loansConfig.rating.debtToIncomeYears;
      if (totalDebt(world) > limit) credit.rating = ratingStep(credit.rating, -1);
    }
  }

  return {
    paid,
    missed,
    repaid,
    ratingBefore,
    ratingAfter: credit.rating,
    arrears: credit.arrears,
  };
}

// ---------------------------------------------------------------------------
// What the panel shows
// ---------------------------------------------------------------------------

export interface LoanOfferView {
  id: string;
  nameKey: string;
  amount: number;
  interestPct: number;
  termDays: number;
  /** What a day of this loan costs from tomorrow on. */
  daily: number;
  unlockResidents: number;
  bond: boolean;
  /** The City bond only: the income it is worked out from, and the most it can ever be. */
  basis?: { days: number; income: number; most: number };
  allowed: boolean;
  reasonKey?: string;
  reasonVars?: Record<string, string | number>;
}

export interface LoanView {
  id: string;
  sizeId: string;
  nameKey: string;
  principal: number;
  remaining: number;
  daily: number;
  daysLeft: number;
  interestPaid: number;
  payoff: number;
  interestSaved: number;
}

export interface LoansReport {
  rating: CreditRating;
  labelKey: string;
  count: number;
  max: number;
  debt: number;
  loans: LoanView[];
  offers: LoanOfferView[];
  /** The rating the next payment would bring, for the panel's explanation line. */
  onTimeDays: number;
  onTimeNeeded: number;
}

export function loansReport(world: TerrainWorld): LoansReport {
  const credit = world.economy.credit;
  const offers: LoanOfferView[] = LOAN_SIZES.map((size) => {
    const plan = planLoan(world, size.id);
    return {
      id: size.id,
      nameKey: size.nameKey,
      amount: plan.amount,
      interestPct: plan.interestPct,
      termDays: plan.termDays,
      daily: plan.daily,
      unlockResidents: size.unlockResidents,
      bond: size.bond,
      ...(size.bond ? { basis: { days: loansConfig.bondRules.incomeDays, income: Math.round(averageIncome(world)), most: size.amount } } : {}),
      allowed: plan.allowed,
      reasonKey: plan.reasonKey,
      reasonVars: plan.reasonVars,
    };
  });
  const loans: LoanView[] = world.economy.loans.map((loan) => {
    const quote = payoffQuote(loan);
    return {
      id: loan.id,
      sizeId: loan.sizeId,
      nameKey: loanSize(loan.sizeId)?.nameKey ?? 'bank.loans.size.small',
      principal: loan.principal,
      remaining: loan.remaining,
      daily: paymentOf(loan),
      daysLeft: loan.daysLeft,
      interestPaid: loan.interestPaid,
      payoff: quote.amount,
      interestSaved: quote.saved,
    };
  });
  return {
    rating: credit.rating,
    labelKey: loansConfig.rating.labelKeys[credit.rating] ?? 'bank.rating.good',
    count: loans.length,
    max: loansConfig.maxActive,
    debt: totalDebt(world),
    loans,
    offers,
    onTimeDays: credit.onTimeDays,
    onTimeNeeded: loansConfig.rating.onTimeDaysToRise,
  };
}

// ---------------------------------------------------------------------------
// Saving
// ---------------------------------------------------------------------------

function num(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * One loan out of a save. A file from before this piece has no loans, and the spec's edge case (§4,
 * "old 1-loan data migrates as one active loan") also accepts a shorter record with `amount`/`days`.
 * Anything that cannot be read as a loan is dropped rather than thrown.
 */
function loadLoan(raw: unknown, index: number): LoanRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const sizeId = typeof item.sizeId === 'string' ? item.sizeId : 'small';
  const size = loanSize(sizeId);
  const principal = num(item.principal ?? item.amount);
  const termDays = Math.floor(num(item.termDays ?? item.days, size?.termDays ?? 0));
  if (!(principal > 0) || !(termDays > 0)) return null;
  const interestPct = Math.max(0, num(item.interestPct, size?.interestPct ?? 0));
  const total = totalOf(principal, interestPct);
  const remaining = Math.min(total, Math.max(0, num(item.remaining, total)));
  const daysLeft = Math.min(termDays, Math.max(0, Math.floor(num(item.daysLeft, termDays))));
  if (remaining <= 0 || daysLeft <= 0) return null;
  return {
    id: typeof item.id === 'string' && item.id ? item.id : `loan-${index + 1}`,
    sizeId,
    principal,
    interestPct,
    termDays,
    remaining,
    daysLeft,
    takenDay: Math.max(0, Math.floor(num(item.takenDay))),
    interestPaid: Math.max(0, num(item.interestPaid)),
  };
}

export function loadLoans(raw: unknown): LoanRecord[] {
  if (!Array.isArray(raw)) return [];
  const loans: LoanRecord[] = [];
  raw.forEach((entry, index) => {
    const loan = loadLoan(entry, index);
    if (loan) loans.push(loan);
  });
  return loans.slice(0, loansConfig.maxActive);
}

export function loadCredit(raw: unknown): CreditState {
  const fallback = defaultCredit();
  if (!raw || typeof raw !== 'object') return fallback;
  const item = raw as Record<string, unknown>;
  const rating = RATING_STEPS.includes(item.rating as CreditRating) ? (item.rating as CreditRating) : fallback.rating;
  return {
    rating,
    onTimeDays: Math.max(0, Math.floor(num(item.onTimeDays))),
    missed: Math.max(0, Math.floor(num(item.missed))),
    arrears: Math.max(0, num(item.arrears)),
  };
}

export function loansToSave(world: TerrainWorld): LoanRecord[] {
  return world.economy.loans.map((loan) => ({ ...loan }));
}
