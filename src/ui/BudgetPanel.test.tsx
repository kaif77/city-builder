import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { defaultFunding } from '../engine/funding';
import { createI18n } from '../i18n';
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
  income,
  funding,
  costs,
  mode: 'classic' as const,
  money: 100_000,
  formatMoney: (value: number) => `◉ ${value}`,
  onRate: () => undefined,
  onFunding: () => undefined,
  onClose: () => undefined,
};

describe('the Budget panel taxes tab (P-5.2)', () => {
  it('shows four sliders at the starting rate with what each earns and what it does to approval', () => {
    render(<BudgetPanel {...baseProps} rates={rates} />);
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
    const slider = screen.getByTestId('tax-slider-homes') as HTMLInputElement;
    expect(slider.min).toBe('0');
    expect(slider.max).toBe('30');
    fireEvent.change(slider, { target: { value: '12' } });
    expect(onRate).toHaveBeenCalledWith('homes', 12);
  });

  it('warns once a slider is over the anger line, and shows a negative mood', () => {
    render(<BudgetPanel {...baseProps} rates={{ ...rates, homes: 18 }} />);
    expect(screen.getByTestId('tax-angry')).toBeTruthy();
    expect(screen.getByTestId('tax-approval-homes').textContent).toBe('Approval -11');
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

  it('greys out a service whose buildings do not exist yet', () => {
    render(<BudgetPanel {...baseProps} rates={rates} />);
    fireEvent.click(screen.getByTestId('budget-tab-funding'));
    expect((screen.getByTestId('funding-slider-police') as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByTestId('funding-cost-police').textContent).toBe('Not built yet');
  });

  it('says the funding is free in Sandbox', () => {
    render(<BudgetPanel {...baseProps} rates={rates} mode="sandbox" money={null} />);
    fireEvent.click(screen.getByTestId('budget-tab-funding'));
    expect(screen.getByTestId('funding-cost-utilities').textContent).toBe('Free in Sandbox');
  });
});
