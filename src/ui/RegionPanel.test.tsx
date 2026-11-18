import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { flatWorld } from '../test/worlds';
import { createI18n } from '../i18n';
import { industryReport } from '../engine/industry';
import { ensureTowns, ensureTrade, regionReport } from '../engine/region';
import { RegionPanel } from './RegionPanel';

/**
 * The Region panel (Phase 9): the town cards, the deal buttons, the player's contract steppers,
 * the industry report and the locked manager tab. Every number comes from the engine reports the
 * panel is handed, so these cases check it shows them and that each button calls its action.
 */

const i18n = createI18n();
beforeAll(async () => {
  await i18n.init();
});

function worldWithOffer() {
  const world = flatWorld({ size: 24, mode: 'classic' });
  ensureTowns(world);
  ensureTrade(world);
  ensureTowns(world).deals.push({
    id: 'deal1',
    townId: ensureTowns(world).towns[0].id,
    resource: 'power',
    amount: 2,
    price: 60,
    days: 10,
    daysLeft: 3,
    state: 'offered',
    offeredDay: 1,
  });
  return world;
}

function props(world: ReturnType<typeof worldWithOffer>) {
  return {
    report: regionReport(world),
    industry: industryReport(world, 1),
    mode: 'classic' as const,
    residents: 0,
    formatMoney: (value: number) => `◉ ${value}`,
    onAccept: vi.fn(),
    onDecline: vi.fn(),
    onChipIn: vi.fn(),
    onDeclineProject: vi.fn(),
    onContract: vi.fn(),
    onClose: vi.fn(),
  };
}

describe('the Region panel', () => {
  it('shows a card per town with its mood and score', () => {
    const world = worldWithOffer();
    const p = props(world);
    render(<RegionPanel {...p} />);
    expect(screen.getByTestId('tool-panel')).toBeTruthy();
    const towns = ensureTowns(world).towns;
    for (const town of towns) {
      expect(screen.getByTestId(`town-${town.id}`)).toBeTruthy();
      expect(screen.getByTestId(`town-mood-${town.id}`)).toBeTruthy();
    }
    expect(screen.getByTestId('town-score-' + towns[0].id).textContent).toContain('0');
  });

  it('offers Help and Decline on a deal and calls them', () => {
    const world = worldWithOffer();
    const p = props(world);
    render(<RegionPanel {...p} />);
    fireEvent.click(screen.getByTestId('deal-help-deal1'));
    expect(p.onAccept).toHaveBeenCalledWith('deal1');
    fireEvent.click(screen.getByTestId('deal-decline-deal1'));
    expect(p.onDecline).toHaveBeenCalledWith('deal1');
  });

  it('steps a contract by one and ten and shows the daily amount', () => {
    const world = worldWithOffer();
    ensureTrade(world).contracts.push({ resource: 'power', amount: 2 });
    const p = props(world);
    render(<RegionPanel {...p} />);
    fireEvent.click(screen.getByTestId('region-tab-deals'));
    expect(screen.getByTestId('contract-amount-power').textContent).toContain('◉');
    const buttons = screen.getByTestId('contract-power').querySelectorAll('button');
    // −10, −1, +1, +10, Sell, Hand over
    fireEvent.click(buttons[2]);
    expect(p.onContract).toHaveBeenCalledWith('power', 3);
    // The young city has no plant, so there is nothing to sell and the row says why.
    expect((buttons[4] as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('contract-power').textContent).toContain('Short 0');
  });

  it('reads the chain report and keeps the manager locked below six thousand people', () => {
    const world = worldWithOffer();
    const p = props(world);
    render(<RegionPanel {...p} />);
    fireEvent.click(screen.getByTestId('region-tab-industry'));
    expect(screen.getByTestId('industry-stock').textContent).toContain('0');
    expect(screen.getByTestId('chain-farming')).toBeTruthy();
    fireEvent.click(screen.getByTestId('region-tab-manager'));
    expect(screen.getByTestId('manager-locked').textContent).toContain('6,000');
  });
});
