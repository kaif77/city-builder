import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { defaultFunding } from '../engine/funding';
import { loansReport, planLoan, takeLoanCommand } from '../engine/loans';
import { policiesReport, useDecree } from '../engine/policies';
import { budgetOverview, closeDay, type DayRecord, type MonthRecord } from '../engine/budget';
import { failureReport } from '../engine/ladder';
import { flatWorld } from '../test/worlds';
import { createI18n } from '../i18n';
import { budgetLines, type BudgetGroup } from '../engine/budgetLines';
import { BudgetPanel } from './BudgetPanel';

/**
 * The Budget panel, taxes tab (P-5.2). The panel only reports the picked rate; the engine owns the
 * money and the mood, so these cases check that it reads them and passes the change on.
 */

const i18n = createI18n();
beforeAll(async () => {
  await i18n.init();
});

const rates = { homes: 5, shops: 5, offices: 5, industry: 5 };
const income = { homes: 10.5, shops: 5.04, offices: 0, industry: 11.55 };
const funding = defaultFunding();
const costs = {
  utilities: { base: 30, cost: 30 },
  roads: { base: 2.5, cost: 2.5 },
  police: { base: 0, cost: 0 },
  fire: { base: 0, cost: 0 },
  health: { base: 0, cost: 0 },
  education: { base: 0, cost: 0 },
  parks: { base: 0, cost: 0 },
};

const baseProps = {
  lines: budgetLines(flatWorld({ size: 16, mode: 'classic' })),
  onShowGroup: () => undefined,
  income,
  funding,
  costs,
  loans: loansReport(flatWorld({ size: 16, mode: 'classic' })),
  policies: policiesReport(flatWorld({ size: 16, mode: 'classic' }), 1),
  overview: budgetOverview(flatWorld({ size: 16, mode: 'classic' })),
  history: [] as DayRecord[],
  months: [] as MonthRecord[],
  failure: failureReport(flatWorld({ size: 16, mode: 'classic' })),
  mode: 'classic' as const,
  money: 100_000,
  formatMoney: (value: number) => `◉ ${value}`,
  onRate: () => undefined,
  onFunding: () => undefined,
  onTakeLoan: () => undefined,
  onPayOff: () => undefined,
  onTogglePolicy: () => undefined,
  onUseDecree: () => undefined,
  onClose: () => undefined,
};

describe('the Budget panel taxes tab (P-5.2)', () => {
  it('shows four sliders at the starting rate with what each earns and what it does to approval', () => {
    render(<BudgetPanel {...baseProps} rates={rates} />);
    fireEvent.click(screen.getByTestId('budget-tab-taxes'));
    expect(screen.getAllByRole('slider')).toHaveLength(4);
    expect(screen.getByTestId('tax-rate-homes').textContent).toBe('5%');
    expect(screen.getByTestId('tax-income-homes').textContent).toContain('◉ 10.5');
    expect(screen.getByTestId('tax-income-industry').textContent).toContain('◉ 11.55');
    // 5 % is the friendly point of the curve: +4 approval.
    expect(screen.getByTestId('tax-approval-homes').textContent).toBe('Approval +4');
    expect(screen.queryByTestId('tax-angry')).toBeNull();
  });

  it('reports a moved slider and refuses to promise anything past the range', () => {
    const onRate = vi.fn();
    render(<BudgetPanel {...baseProps} rates={rates} onRate={onRate} />);
    fireEvent.click(screen.getByTestId('budget-tab-taxes'));
    const slider = screen.getByTestId('tax-slider-homes') as HTMLInputElement;
    expect(slider.min).toBe('0');
    expect(slider.max).toBe('30');
    fireEvent.change(slider, { target: { value: '12' } });
    expect(onRate).toHaveBeenCalledWith('homes', 12);
  });

  it('shows what a work tax costs in demand, and never calls it angry residents (play-test 20k: 115)', () => {
    render(<BudgetPanel {...baseProps} rates={{ ...rates, homes: 5, shops: 18, offices: 5 }} />);
    fireEvent.click(screen.getByTestId('budget-tab-taxes'));
    expect(screen.queryByTestId('tax-angry')).toBeNull();
    expect(screen.queryByTestId('tax-approval-shops')).toBeNull();
    expect(screen.getByTestId('tax-demand-shops').textContent).toBe('Demand −39');
    expect(screen.getByTestId('tax-demand-offices').textContent).toBe('Demand 0');
  });

  it('warns once a slider is over the anger line, and shows a negative mood', () => {
    render(<BudgetPanel {...baseProps} rates={{ ...rates, homes: 18 }} />);
    fireEvent.click(screen.getByTestId('budget-tab-taxes'));
    expect(screen.getByTestId('tax-angry')).toBeTruthy();
    expect(screen.getByTestId('tax-approval-homes').textContent).toBe('Approval -23');
    expect(screen.getByTestId('tax-row-homes').className).toContain('angry');
  });

  it('says the money is free in Sandbox', () => {
    render(<BudgetPanel {...baseProps} rates={rates} mode="sandbox" money={null} />);
    expect(screen.getByTestId('tax-income-homes').textContent).toBe('Free in Sandbox');
  });
});

describe('the Budget panel funding tab (P-5.3)', () => {
  it('opens on Taxes and swaps to a row per service, all at 100 %', () => {
    render(<BudgetPanel {...baseProps} rates={rates} />);
    expect(screen.queryByTestId('funding-row-utilities')).toBeNull();
    fireEvent.click(screen.getByTestId('budget-tab-funding'));
    expect(screen.getByTestId('funding-level-utilities').textContent).toBe('100%');
    expect(screen.getByTestId('funding-cost-utilities').textContent).toContain('◉ 30');
    expect(screen.getByTestId('funding-cost-roads').textContent).toContain('◉ 2.5');
    expect(screen.queryByTestId('funding-grumble')).toBeNull();
  });

  it('reports a moved funding slider and warns under the grumble line', () => {
    const onFunding = vi.fn();
    render(
      <BudgetPanel {...baseProps} rates={rates} funding={{ ...funding, utilities: 50 }} onFunding={onFunding} />,
    );
    fireEvent.click(screen.getByTestId('budget-tab-funding'));
    expect(screen.getByTestId('funding-level-utilities').textContent).toBe('50%');
    // The row's charge is the engine's own number, never re-derived in the panel.
    expect(screen.getByTestId('funding-cost-utilities').textContent).toContain('◉ 30');
    expect(screen.getByTestId('funding-grumble')).toBeTruthy();
    expect(screen.getByTestId('funding-row-utilities').className).toContain('grumble');

    const slider = screen.getByTestId('funding-slider-utilities') as HTMLInputElement;
    expect(slider.max).toBe('100');
    fireEvent.change(slider, { target: { value: '75' } });
    expect(onFunding).toHaveBeenCalledWith('utilities', 75);
  });

  it('lets every Phase 6 service be funded, even before its first building stands', () => {
    render(<BudgetPanel {...baseProps} rates={rates} />);
    fireEvent.click(screen.getByTestId('budget-tab-funding'));
    // The cost of a service with no buildings is zero, and the slider still moves (P-6.2).
    expect((screen.getByTestId('funding-slider-police') as HTMLInputElement).disabled).toBe(false);
    expect(screen.getByTestId('funding-cost-police').textContent).toContain('◉ 0');
  });

  it('says the funding is free in Sandbox', () => {
    render(<BudgetPanel {...baseProps} rates={rates} mode="sandbox" money={null} />);
    fireEvent.click(screen.getByTestId('budget-tab-funding'));
    expect(screen.getByTestId('funding-cost-utilities').textContent).toBe('Free in Sandbox');
  });
});

describe('the Budget panel loans tab (P-5.5)', () => {
  it('has no bank in Sandbox (loans-credit §9)', () => {
    render(<BudgetPanel {...baseProps} rates={rates} mode="sandbox" money={null} />);
    expect(screen.queryByTestId('budget-tab-overview')).toBeNull();
  });

  it('shows the rating, the four offers and what blocks the locked ones', () => {
    render(<BudgetPanel {...baseProps} rates={rates} />);
    fireEvent.click(screen.getByTestId('budget-tab-overview'));
    expect(screen.getByTestId('credit-rating-value').textContent).toBe('A');
    expect(screen.getByTestId('credit-rating-word').textContent).toBe('Good');
    expect(screen.getByTestId('loan-count').textContent).toBe('0 of 3 loans');
    expect(screen.getByTestId('loans-empty')).toBeTruthy();
    expect(screen.getByTestId('loan-terms-small').textContent).toBe('5% interest, 20 days');
    expect(screen.getByTestId('loan-daily-small').textContent).toContain('◉ 1312.5');
    expect((screen.getByTestId('loan-take-small') as HTMLButtonElement).disabled).toBe(false);
    // Medium needs 2,000 residents, so it cannot be taken yet.
    expect((screen.getByTestId('loan-take-medium') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('loan-locked-medium').textContent).toContain('Unlocks at');
    expect(screen.getByTestId('loan-locked-bond').textContent).toContain('Unlocks at');
  });

  it('reports the picked loan', () => {
    const onTakeLoan = vi.fn();
    render(<BudgetPanel {...baseProps} rates={rates} onTakeLoan={onTakeLoan} />);
    fireEvent.click(screen.getByTestId('budget-tab-overview'));
    fireEvent.click(screen.getByTestId('loan-take-small'));
    expect(onTakeLoan).toHaveBeenCalledWith('small');
  });

  it('shows an active loan, its payoff price and says when the city is short', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    const plan = planLoan(world, 'small');
    takeLoanCommand(world, plan, 1).do();
    const report = loansReport(world);
    const onPayOff = vi.fn();
    render(<BudgetPanel {...baseProps} rates={rates} loans={report} onPayOff={onPayOff} />);
    fireEvent.click(screen.getByTestId('budget-tab-overview'));
    expect(screen.getByTestId('loan-count').textContent).toBe('1 of 3 loans');
    expect(screen.getByTestId('loan-owed-loan-1').textContent).toContain('◉ 26250');
    fireEvent.click(screen.getByTestId('loan-payoff-loan-1'));
    expect(onPayOff).toHaveBeenCalledWith('loan-1');

    // With 100 coins in the treasury the fee cannot be paid: the button waits and says how short.
    render(<BudgetPanel {...baseProps} rates={rates} loans={report} money={100} />);
    fireEvent.click(screen.getAllByTestId('budget-tab-overview')[1]);
    expect((screen.getAllByTestId('loan-payoff-loan-1')[1] as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getAllByTestId('loan-short-loan-1')[0].textContent).toContain("You're");
  });
});

describe('the Budget panel policies tab (P-5.6)', () => {
  it('has no policies in Sandbox: it is free and unpoliced (policies.md §9)', () => {
    render(<BudgetPanel {...baseProps} rates={rates} mode="sandbox" money={null} />);
    expect(screen.queryByTestId('budget-tab-policies')).toBeNull();
  });

  it('lists the city policies with their money and says what each one does', () => {
    render(<BudgetPanel {...baseProps} rates={rates} />);
    fireEvent.click(screen.getByTestId('budget-tab-policies'));
    expect(screen.getByTestId('policy-cost-recycling').textContent).toContain('◉ 200');
    expect((screen.getByTestId('policy-toggle-recycling') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('policy-locked-recycling').textContent).toBe('Unlocks at 2000 residents.');
    // Every row says its effect and its catch in plain numbers, and none waits for an update.
    expect(screen.queryByTestId('policy-later-smokeDetectors')).toBeNull();
    expect(screen.getByTestId('policy-effect-smokeDetectors').textContent).toBe('30 % fewer fires start.');
    expect(screen.getByTestId('decree-effect-cleanupDay').textContent).toContain('until midnight');
    expect(screen.getByTestId('policy-district-note')).toBeTruthy();
  });

  it('reports a switched policy and a used decree', () => {
    const onTogglePolicy = vi.fn();
    const onUseDecree = vi.fn();
    const world = flatWorld({ size: 16, mode: 'classic' });
    world.population = 2500;
    render(
      <BudgetPanel
        {...baseProps}
        rates={rates}
        policies={policiesReport(world, 1)}
        onTogglePolicy={onTogglePolicy}
        onUseDecree={onUseDecree}
      />,
    );
    fireEvent.click(screen.getByTestId('budget-tab-policies'));
    fireEvent.click(screen.getByTestId('policy-toggle-recycling'));
    expect(onTogglePolicy).toHaveBeenCalledWith('recycling');
    fireEvent.click(screen.getByTestId('decree-use-cleanupDay'));
    expect(onUseDecree).toHaveBeenCalledWith('cleanupDay');
  });

  it('shows a used decree on cooldown with the days it has left', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    useDecree(world, 'cleanupDay', 1);
    // The close ends its one day, so what is left on the row is the cooldown.
    closeDay(world, 1);
    render(<BudgetPanel {...baseProps} rates={rates} policies={policiesReport(world, 10)} />);
    fireEvent.click(screen.getByTestId('budget-tab-policies'));
    expect(screen.getByTestId('decree-cooldown-cleanupDay').textContent).toBe('Available again in 21 days.');
    expect((screen.getByTestId('decree-use-cleanupDay') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('decree-ready-taxHoliday').textContent).toBe('Ready to use');
    expect(screen.getByTestId('policies-daily').textContent).toContain('◉ 0');
  });
});

describe('the Budget panel overview tab (P-5.7)', () => {
  const world = flatWorld({ size: 16, mode: 'classic' });
  const overview = budgetOverview(world);
  const money = (value: number) => `◉ ${value}`;

  it('opens on the summary and reads the engine numbers, not its own', () => {
    render(<BudgetPanel {...baseProps} rates={rates} overview={overview} formatMoney={money} />);
    expect(screen.getByTestId('budget-tab-overview').getAttribute('aria-selected')).toBe('true');
    expect(screen.getByTestId('overview-income').textContent).toContain(money(overview.income.total));
    expect(screen.getByTestId('overview-expenses').textContent).toContain(money(overview.expenses.total));
    expect(screen.getByTestId('overview-net-value').textContent).toBe('+◉ 0');
    // Every approved income zone and every expense line has its own row.
    for (const zone of ['homes', 'shops', 'offices', 'industry']) {
      expect(screen.getByTestId(`overview-in-${zone}`)).toBeTruthy();
    }
    for (const line of ['buildings', 'utilities', 'roads', 'services', 'policies', 'loans']) {
      expect(screen.getByTestId(`overview-out-${line}`)).toBeTruthy();
    }
    expect(screen.getByTestId('overview-status').textContent).toBe('The treasury is growing.');
  });

  it('counts what is behind a line, opens the list, and sends the picked group to the map', () => {
    const onShowGroup = vi.fn();
    const spot = { id: 'a', x: 1, z: 1, cells: [{ x: 1, z: 1 }] };
    const group = (over: Partial<BudgetGroup>): BudgetGroup => ({ key: 'k', nameKey: 'utility.name.windTurbine', count: 2, amount: 50, note: null, spots: [spot, { ...spot, id: 'b' }], ...over });
    const lines = {
      ...baseProps.lines,
      utilities: { count: 3, people: 0, groups: [group({}), group({ key: 'w', count: 1, amount: 0, note: 'waitingRoad', spots: [spot] })] },
      homes: { count: 1, people: 1, groups: [group({ key: 'h', nameKey: 'building.name.house', count: 1, amount: 6 })] },
      loans: { count: 1, people: 0, groups: [group({ key: 'l', nameKey: 'bank.loans.size.small', count: 1, amount: 9, spots: [] })] },
    };
    render(<BudgetPanel {...baseProps} rates={rates} overview={overview} formatMoney={money} lines={lines} onShowGroup={onShowGroup} />);
    expect(screen.getByTestId('overview-out-utilities-count').textContent).toBe('3 plants');
    expect(screen.getByTestId('overview-in-homes-count').textContent).toBe('1 home · 1 resident');
    expect(screen.queryByTestId('overview-out-utilities-list')).toBeNull();
    const open = screen.getByTestId('overview-out-utilities-open');
    fireEvent.click(open);
    expect(open.getAttribute('aria-expanded')).toBe('true');
    const list = screen.getByTestId('overview-out-utilities-list');
    expect(list.textContent).toContain('Wind turbine × 2about ◉ 25 each−◉ 50');
    expect(list.textContent).toContain('no street beside it, not running');
    fireEvent.click(list.querySelectorAll('button')[0]);
    expect(onShowGroup).toHaveBeenCalledWith(lines.utilities.groups[0]);
    // One list at a time; a loan stands nowhere, so it has no Show; an empty line has nothing to open.
    fireEvent.click(screen.getByTestId('overview-out-loans-open'));
    expect(screen.queryByTestId('overview-out-utilities-list')).toBeNull();
    expect(screen.getByTestId('overview-out-loans-list').querySelector('button')).toBeNull();
    expect(screen.queryByTestId('overview-in-offices-open')).toBeNull();
    fireEvent.click(screen.getByTestId('overview-out-loans-open'));
    expect(screen.queryByTestId('overview-out-loans-list')).toBeNull();
  });

  it('says how many days a losing city has left', () => {
    const report = { ...overview, net: -50, status: 'lasts' as const, daysLeft: 12 };
    render(<BudgetPanel {...baseProps} rates={rates} overview={report} formatMoney={money} />);
    expect(screen.getByTestId('overview-status').textContent).toBe(
      'At this rate the treasury lasts 12 more days.',
    );
    expect(screen.getByTestId('overview-net-value').textContent).toBe('−◉ 50');
  });

  it('waits for seven closed days before drawing the week', () => {
    render(<BudgetPanel {...baseProps} rates={rates} />);
    expect(screen.queryByTestId('chart-7')).toBeNull();
    expect(screen.getByTestId('chart-waiting').textContent).toBe(
      'A chart needs seven closed days. 0 of 7 so far.',
    );
    expect(screen.queryByTestId('chart-months')).toBeNull();
    expect(screen.getByTestId('months-waiting')).toBeTruthy();
  });

  it('draws the week and the months once the close has recorded them', () => {
    const history: DayRecord[] = Array.from({ length: 9 }, (_, index) => ({
      day: index + 1,
      income: 100 + index,
      expenses: 80,
      net: 20 + index,
      treasury: 1000 + index,
    }));
    const months: MonthRecord[] = [{ month: 1, net: 120, days: 9 }];
    render(<BudgetPanel {...baseProps} rates={rates} history={history} months={months} />);
    expect(screen.getByTestId('chart-7')).toBeTruthy();
    expect(screen.queryByTestId('chart-waiting')).toBeNull();
    expect(screen.getByTestId('chart-months')).toBeTruthy();
  });

  it('carries the bank on the summary instead of a fifth tab', () => {
    render(<BudgetPanel {...baseProps} rates={rates} />);
    expect(screen.queryByTestId('budget-tab-loans')).toBeNull();
    expect(screen.getByTestId('credit-rating')).toBeTruthy();
    expect(screen.getByTestId('loan-offer-small')).toBeTruthy();
  });

  it('has no overview in Sandbox: there is no money to summarise', () => {
    render(<BudgetPanel {...baseProps} rates={rates} mode="sandbox" money={null} />);
    expect(screen.queryByTestId('budget-tab-overview')).toBeNull();
    expect(screen.queryByTestId('overview-income')).toBeNull();
    expect(screen.queryByTestId('chart-7')).toBeNull();
  });
});

describe('the failure ladder\'s banner (P-5.8)', () => {
  const first = { stage: 'first' as const, days: 3, needDays: 10, approval: -3, credit: -1 };
  const second = { ...first, stage: 'second' as const, days: 12 };

  it('says which day of the first warning the city is on', () => {
    render(<BudgetPanel {...baseProps} rates={rates} failure={first} />);
    const banner = screen.getByTestId('budget-failure');
    expect(banner.textContent).toContain('in the red');
    expect(banner.textContent).toContain('Day 3 of 10');
  });

  it('shows the sterner second step, with the approval and credit cost', () => {
    render(<BudgetPanel {...baseProps} rates={rates} failure={second} />);
    const banner = screen.getByTestId('budget-failure');
    expect(banner.className).toContain('second');
    expect(banner.textContent).toContain('after 12 days');
    expect(banner.textContent).toContain('Approval is 3 lower');
  });

  it('stays on every tab, so the step is never out of sight', () => {
    render(<BudgetPanel {...baseProps} rates={rates} failure={second} />);
    fireEvent.click(screen.getByTestId('budget-tab-taxes'));
    expect(screen.getByTestId('budget-failure')).toBeTruthy();
    fireEvent.click(screen.getByTestId('budget-tab-funding'));
    expect(screen.getByTestId('budget-failure')).toBeTruthy();
  });

  it('shows nothing while the treasury is fine', () => {
    render(<BudgetPanel {...baseProps} rates={rates} />);
    expect(screen.queryByTestId('budget-failure')).toBeNull();
  });
});
