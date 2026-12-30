import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { applySavedEconomy, closeDay, economyToSave } from './budget';
import {
  LOANS,
  closeLoans,
  defaultCredit,
  interestFor,
  loanSize,
  loansReport,
  payOffLoan,
  paymentOf,
  payoffQuote,
  planLoan,
  ratingStep,
  takeLoanCommand,
  totalOf,
  type CreditRating,
} from './loans';

/**
 * Loans and credit (P-5.5), one case per rule, variant and lifecycle transition in the approved
 * loans-credit spec: every size, every rating, the refusals, the daily payment, the early payoff, the
 * missed payment, the rating ladder and the save.
 */

type World = ReturnType<typeof flatWorld>;

function world(options: { mode?: 'classic' | 'sandbox' | 'tough'; residents?: number } = {}): World {
  const created = flatWorld({ size: 16, mode: options.mode ?? 'classic' });
  created.population = options.residents ?? 0;
  return created;
}

function take(target: World, sizeId: string, day = 1) {
  const plan = planLoan(target, sizeId);
  if (!plan.allowed) throw new Error(`refused: ${plan.reasonKey}`);
  const command = takeLoanCommand(target, plan, day);
  command.do();
  return { plan, command };
}

/** Closed days with this much income each, oldest first: what the City bond is worked out from. */
function earn(target: World, ...incomes: number[]): void {
  target.economy.history = incomes.map((income, index) => ({ day: index + 1, income, expenses: 0, net: income, treasury: 0 }));
}

function addHomes(target: World, residents: number): void {
  target.buildings.push({
    id: 'h1',
    typeId: 'homes',
    densityId: 'low',
    nameKey: 'building.name.homes',
    form: 'house',
    zoneValue: 0,
    x0: 4,
    z0: 4,
    x1: 4,
    z1: 4,
    cells: [{ x: 4, z: 4 }],
    floors: 1,
    level: 1,
    state: 'built',
    builtDay: 1,
    daysLeft: 0,
    moveInLeft: 0,
    capacity: residents,
    residents,
    jobs: 0,
    placedBy: 'growth',
    cardId: null,
    variant: 0,
    front: 'S',
    paid: 0,
    placedDay: 0,
    noSewageDays: 0,
  });
}

describe('taking a loan (P-5.5)', () => {
  it('credits the treasury once and promises the spec\'s daily payment, for every size', () => {
    // Three sizes at once (a fourth is refused, see below); the bond needs its own city.
    for (const group of [LOANS.sizes.slice(0, 3), [LOANS.sizes[3]]]) {
      const target = world({ residents: 10000 });
      earn(target, 50_000);
      for (const size of group) {
        const before = target.treasury as number;
        const { plan } = take(target, size.id);
        expect(plan.amount).toBe(size.amount);
        expect(plan.interestPct).toBe(size.interestPct);
        expect(plan.total).toBe(totalOf(size.amount, size.interestPct));
        expect(plan.daily).toBe(Math.round((plan.total / size.termDays) * 100) / 100);
        expect(target.treasury).toBe(Math.round((before + size.amount) * 100) / 100);
      }
      expect(target.economy.loans).toHaveLength(group.length);
    }

    const target = world();
    take(target, 'small');
    expect(target.economy.loans[0]).toMatchObject({
      sizeId: 'small',
      principal: 25000,
      interestPct: 5,
      termDays: 20,
      remaining: 26250,
      daysLeft: 20,
      takenDay: 1,
    });
  });

  it('refuses a fourth loan', () => {
    const target = world();
    take(target, 'small');
    take(target, 'small');
    take(target, 'small');
    expect(planLoan(target, 'small')).toMatchObject({ allowed: false, reasonKey: 'msg.loans.max' });
  });

  it('refuses every product at rating D', () => {
    const target = world({ residents: 6000 });
    target.economy.credit.rating = 'D';
    expect(planLoan(target, 'small')).toMatchObject({ allowed: false, reasonKey: 'msg.loans.rating' });
    expect(planLoan(target, 'bond')).toMatchObject({ allowed: false, reasonKey: 'msg.loans.rating' });
  });

  it('locks a size until the city is big enough, and the bond until 10,000 residents', () => {
    const small = world();
    expect(planLoan(small, 'medium')).toMatchObject({
      allowed: false,
      reasonKey: 'msg.lock.population',
      reasonVars: { n: 2000 },
    });
    expect(planLoan(small, 'bond').reasonVars).toEqual({ n: 10000 });

    const big = world({ residents: 9999 });
    earn(big, 20_000);
    expect(planLoan(big, 'bond')).toMatchObject({ allowed: false, reasonKey: 'msg.lock.population' });
    big.population = 10000;
    expect(planLoan(big, 'bond').allowed).toBe(true);
  });

  it('stops selling the bigger products at rating B and C', () => {
    const target = world({ residents: 6000 });
    target.economy.credit.rating = 'B';
    expect(planLoan(target, 'medium').allowed).toBe(true);
    expect(planLoan(target, 'large').allowed).toBe(false);
    expect(planLoan(target, 'large').reasonKey).toBe('msg.loans.rating');
    target.economy.credit.rating = 'C';
    expect(planLoan(target, 'small').allowed).toBe(true);
    expect(planLoan(target, 'medium').allowed).toBe(false);
  });

  it('has no bank at all in Sandbox', () => {
    const target = world({ mode: 'sandbox' });
    expect(target.treasury).toBeNull();
    expect(planLoan(target, 'small')).toMatchObject({ allowed: false, reasonKey: 'msg.loans.sandbox' });
  });
});

describe('the credit rating moves the interest (P-5.5)', () => {
  const small = loanSize('small')!;

  it('moves two points each way along the ladder, and holds at the ends', () => {
    const table: Array<[CreditRating, number]> = [
      ['AAA', 3],
      ['AA', 4],
      ['A', 5],
      ['B', 7],
      ['C', 9],
    ];
    for (const [rating, rate] of table) expect(interestFor(small, rating, 'classic')).toBe(rate);
    expect(ratingStep('AAA', 1)).toBe('AAA');
    expect(ratingStep('D', -1)).toBe('D');
    expect(ratingStep('A', 1)).toBe('AA');
    expect(ratingStep('A', -1)).toBe('B');
  });

  it('adds two points in Tough (loans-credit §9)', () => {
    expect(interestFor(small, 'A', 'tough')).toBe(7);
    expect(interestFor(small, 'AAA', 'tough')).toBe(5);
  });
});

describe('paying a loan off early (P-5.5)', () => {
  it('charges the principal left plus the 2 % fee and saves the interest', () => {
    const target = world();
    take(target, 'small');
    const loan = target.economy.loans[0];
    const quote = payoffQuote(loan);
    expect(quote.amount).toBe(25500);
    expect(quote.saved).toBe(1250);

    const result = payOffLoan(target, loan.id);
    expect(result).toMatchObject({ ok: true, amount: 25500, saved: 1250 });
    expect(target.economy.loans).toHaveLength(0);
    expect(target.treasury).toBe(99500);
  });

  it('has less to save once a payment has been made', () => {
    const target = world();
    take(target, 'small');
    target.treasury = 500000;
    closeDay(target, 2);
    const loan = target.economy.loans[0];
    const quote = payoffQuote(loan);
    // One day of twenty paid: a twentieth of the interest is already the bank's.
    expect(quote.amount).toBeLessThan(25500);
    expect(quote.saved).toBeLessThan(1250);
  });

  it('refuses with the amount the city is short', () => {
    const target = world();
    take(target, 'small');
    target.treasury = 100;
    expect(payOffLoan(target, target.economy.loans[0].id)).toMatchObject({
      ok: false,
      reasonKey: 'msg.loans.short',
      reasonVars: { amount: 25400 },
    });
    expect(target.economy.loans).toHaveLength(1);
  });

  it('charges the fee even on the day the loan was taken', () => {
    const target = world();
    take(target, 'small');
    // No day has closed, so no interest has been charged: the fee is on the whole principal.
    expect(payoffQuote(target.economy.loans[0]).amount).toBe(25500);
  });
});

describe('the daily payment (P-5.5)', () => {
  it('clears the loan on its last day and never charges a day too many', () => {
    const target = world();
    target.treasury = 1_000_000;
    take(target, 'small');
    const loan = target.economy.loans[0];
    const before = target.treasury as number;
    const daily = paymentOf(loan);

    for (let day = 0; day < 19; day += 1) closeDay(target, day + 2);
    expect(target.economy.loans).toHaveLength(1);
    expect(target.economy.loans[0].daysLeft).toBe(1);
    expect(target.economy.loans[0].remaining).toBe(1312.5);

    const last = closeDay(target, 21);
    expect(last!.loans?.repaid).toEqual([loan.id]);
    expect(target.economy.loans).toHaveLength(0);
    // Twenty payments of the same size add up to exactly the flat total.
    expect(target.treasury).toBe(Math.round((before - daily * 20) * 100) / 100);
    expect(Math.round((before - (target.treasury as number)) * 100) / 100).toBe(26250);
  });

  it('takes a payment it cannot afford and counts the miss (loans-credit §4)', () => {
    const target = world();
    take(target, 'small');
    target.treasury = 100;
    const day = closeDay(target, 2);
    expect(target.treasury).toBe(-1212.5);
    expect(day!.loans!.missed).toBe(1);
    expect(day!.loans!.ratingBefore).toBe('A');
    expect(day!.loans!.ratingAfter).toBe('B');
    expect(target.economy.credit.missed).toBe(1);
    expect(target.economy.credit.arrears).toBe(1212.5);
  });

  it('raises the rating after thirty days of on-time payments', () => {
    const target = world({ residents: 10000 });
    target.treasury = 5_000_000;
    earn(target, 20_000);
    take(target, 'bond');
    for (let day = 0; day < LOANS.rating.onTimeDaysToRise; day += 1) closeDay(target, day + 2);
    expect(target.economy.credit.rating).toBe('AA');
    expect(target.economy.credit.onTimeDays).toBe(0);
  });

  it('lowers the rating for debt worth more than three years of income', () => {
    const target = world({ residents: 2000 });
    addHomes(target, 10);
    target.treasury = 10_000_000;
    take(target, 'medium');
    closeDay(target, 2);
    expect(target.economy.credit.rating).toBe('B');
    // A heavy borrower is not a missed payer: the money was there.
    expect(target.economy.credit.missed).toBe(0);
    expect(target.treasury as number).toBeGreaterThan(0);
  });

  it('moves the rating at most one step a day', () => {
    const target = world();
    take(target, 'small');
    target.treasury = -5000;
    closeDay(target, 2);
    closeDay(target, 3);
    expect(target.economy.credit.rating).toBe('C');
  });

  it('does nothing on a day with no loans', () => {
    const target = world();
    expect(closeLoans(target, 10)).toBeNull();
    expect(closeDay(target, 2)!.loans).toBeNull();
    expect(defaultCredit()).toEqual({ rating: 'A', onTimeDays: 0, missed: 0, arrears: 0 });
  });
});

describe('undoing a loan (P-5.5)', () => {
  it('takes the money back while the hour is undisturbed', () => {
    const target = world();
    const { command } = take(target, 'small');
    expect(target.treasury).toBe(125000);
    expect(command.canUndo?.()).toEqual({ ok: true });
    command.undo();
    expect(target.economy.loans).toHaveLength(0);
    expect(target.treasury).toBe(100000);
  });

  it('refuses once anything has been paid for since', () => {
    const target = world();
    const { command } = take(target, 'small');
    target.treasury = 124000;
    expect(command.canUndo?.()).toMatchObject({ ok: false, reasonKey: 'msg.undo.blockedByLater' });
  });

  it('brings the same loan back on redo, not a second one', () => {
    const target = world();
    const { command } = take(target, 'small');
    command.undo();
    command.do();
    expect(target.economy.loans).toHaveLength(1);
    expect(target.treasury).toBe(125000);
  });
});

describe('loans in a save (P-5.5)', () => {
  it('round-trips the loans and the rating', () => {
    const target = world({ residents: 6000 });
    take(target, 'medium');
    target.economy.credit = { rating: 'AA', onTimeDays: 7, missed: 0, arrears: 0 };
    const saved = economyToSave(target);
    expect(saved.loans).toHaveLength(1);
    expect(saved.credit.rating).toBe('AA');

    const loaded = world();
    applySavedEconomy(loaded, saved);
    expect(loaded.economy.loans).toHaveLength(1);
    expect(loaded.economy.loans[0]).toMatchObject({ sizeId: 'medium', principal: 100000, daysLeft: 40 });
    expect(loaded.economy.credit).toMatchObject({ rating: 'AA', onTimeDays: 7 });
  });

  it('loads an older single-loan record as one active loan (loans-credit §4)', () => {
    const loaded = world();
    applySavedEconomy(loaded, { loans: [{ amount: 25000, days: 20 }] });
    expect(loaded.economy.loans).toHaveLength(1);
    expect(loaded.economy.loans[0]).toMatchObject({ principal: 25000, daysLeft: 20, remaining: 26250 });
  });

  it('loads a save with neither field as debt-free at the starting rating', () => {
    const loaded = world();
    applySavedEconomy(loaded, { taxRates: { homes: 5 } });
    expect(loaded.economy.loans).toEqual([]);
    expect(loaded.economy.credit.rating).toBe(LOANS.rating.start);
  });

  it('drops junk loan records instead of throwing', () => {
    const loaded = world();
    applySavedEconomy(loaded, { loans: [{ principal: 'x' }, null, { principal: 25000, termDays: 20 }], credit: 'junk' });
    expect(loaded.economy.loans).toHaveLength(1);
    expect(loaded.economy.credit.rating).toBe('A');
  });
});

describe('the Bank tab numbers (P-5.5)', () => {
  it('lists every offer with its own rate and what blocks it', () => {
    const report = loansReport(world());
    expect(report.max).toBe(3);
    expect(report.count).toBe(0);
    expect(report.rating).toBe('A');
    expect(report.labelKey).toBe('bank.rating.good');
    expect(report.offers.map((offer) => offer.id)).toEqual(['small', 'medium', 'large', 'bond']);
    expect(report.offers[0]).toMatchObject({ allowed: true, interestPct: 5, termDays: 20, daily: 1312.5 });
    expect(report.offers[1].reasonKey).toBe('msg.lock.population');
  });

  it('shows the active loan with its daily payment, days left and payoff price', () => {
    const target = world();
    take(target, 'small');
    const [loan] = loansReport(target).loans;
    expect(loan).toMatchObject({
      nameKey: 'bank.loans.size.small',
      remaining: 26250,
      daily: 1312.5,
      daysLeft: 20,
      payoff: 25500,
      interestSaved: 1250,
    });
    expect(loansReport(target).debt).toBe(26250);
  });
});

describe('a City bond that fits the city (play-test 20k: 66, 70, 71)', () => {
  const bond = (...incomes: number[]) => {
    const target = world({ residents: 10_000 });
    earn(target, ...incomes);
    return target;
  };

  it('lends 20 days of the 7-day average income, over 120 days at 6 %', () => {
    const plan = planLoan(bond(1, 1, 20_000, 20_000, 20_000, 20_000, 20_000, 20_000, 20_000), 'bond');
    expect(plan).toMatchObject({ allowed: true, amount: 400_000, interestPct: 6, termDays: 120, total: 424_000 });
    expect(plan.daily).toBeCloseTo(3533.33, 2);
  });

  it('does not let one lucky day buy a bigger bond, and never lends over 1,000,000', () => {
    expect(planLoan(bond(10_000, 10_000, 10_000, 10_000, 10_000, 10_000, 80_000), 'bond').amount).toBe(400_000);
    expect(planLoan(bond(50_000), 'bond').amount).toBe(1_000_000);
    expect(planLoan(bond(300_000), 'bond').amount).toBe(1_000_000);
  });

  it('is still offered, with its real size, when it is smaller than the large loan', () => {
    const offer = loansReport(bond(9_000)).offers.find((item) => item.bond)!;
    expect(offer).toMatchObject({ allowed: true, amount: 180_000, basis: { days: 20, income: 9_000, most: 1_000_000 } });
  });

  it('says what is missing when no day has earned anything yet', () => {
    expect(planLoan(bond(), 'bond')).toMatchObject({ allowed: false, reasonKey: 'msg.loans.noIncome' });
  });

  it('sells one at a time, and the three loans are untouched by it', () => {
    const target = bond(20_000);
    take(target, 'bond');
    expect(planLoan(target, 'bond')).toMatchObject({ allowed: false, reasonKey: 'msg.loans.oneBond' });
    expect(planLoan(target, 'large')).toMatchObject({ allowed: true, amount: 300_000, termDays: 80 });
    payOffLoan(target, target.economy.loans[0].id);
    expect(planLoan(target, 'bond').allowed).toBe(true);
  });

  it('keeps the terms of bonds an older save already holds, one or three', () => {
    const old = { sizeId: 'bond', principal: 1_000_000, interestPct: 6, termDays: 365, remaining: 1_000_000, daysLeft: 300 };
    for (const count of [1, 3]) {
      const loaded = bond(20_000);
      const history = loaded.economy.history;
      applySavedEconomy(loaded, { loans: Array.from({ length: count }, (_, index) => ({ ...old, id: `loan-${index + 1}` })), history });
      expect(loaded.economy.loans).toHaveLength(count);
      expect(loaded.economy.loans[0]).toMatchObject({ termDays: 365, daysLeft: 300, principal: 1_000_000 });
      expect(planLoan(loaded, 'bond').allowed).toBe(false);
    }
  });

  it('costs two points more on Tough', () => {
    const target = world({ residents: 10_000, mode: 'tough' });
    earn(target, 20_000);
    expect(planLoan(target, 'bond').interestPct).toBe(8);
  });
});
